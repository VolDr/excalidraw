import {
  WS_EVENTS, WS_SUBTYPES, getDefaultAppState, getSyncableElements,
  encodeCollaborationMessage, decodeCollaborationMessage, reconcileCollaborationScene,
  restoreElements, getCollaborationLink,
} from "@excalidraw/excalidraw/headless";
import type { SocketUpdateData, SocketUpdateDataSource } from "@excalidraw/excalidraw/headless";
import type { RemoteExcalidrawElement } from "@excalidraw/excalidraw/data/reconcile";
import type { AppState, BinaryFiles } from "@excalidraw/excalidraw/types";
import { newElementWith, isInitializedImageElement, syncInvalidIndices } from "@excalidraw/element";
import type { FileId, OrderedExcalidrawElement } from "@excalidraw/element/types";
import { io, type Socket } from "socket.io-client";
import { FileManager, encodeFilesForUpload } from "../../../../excalidraw-app/data/FileManager";
import { loadFromFirebase, saveToFirebase, loadFilesFromFirebase, saveFilesToFirebase } from "../../../../excalidraw-app/data/firebase";
import { FILE_UPLOAD_MAX_BYTES, FIREBASE_STORAGE_PREFIXES } from "../../../../excalidraw-app/data/storageConstants";
import { blankScene, type SceneFile } from "./scene";

export type RoomLinkData = { roomId: string; roomKey: string };
export type RoomState = "connecting" | "active" | "disconnected";
export type RoomCursor = SocketUpdateDataSource["MOUSE_LOCATION"]["payload"];

/**
 * Undo of an insertion must transmit a tombstone; undo of a property edit
 * must win over the old version. Use the original revision helper and
 * fractional index repair rather than a second versioning scheme.
 */
export function prepareRoomCommit(previous: SceneFile, next: SceneFile): SceneFile {
  const prior = new Map(previous.elements.map((element) => [element.id, element]));
  const ids = new Set(next.elements.map((element) => element.id));
  const previousFileIds = new Set(Object.keys(previous.files));
  const elements = next.elements.map((incoming) => {
    const element = isInitializedImageElement(incoming) && !previousFileIds.has(incoming.fileId) && incoming.status === "saved"
      ? newElementWith(incoming, { status: "pending" }) : incoming;
    const old = prior.get(element.id);
    if (!old || old === element || JSON.stringify(old) === JSON.stringify(element)) return element;
    return element.version > old.version ? element
      : newElementWith(element, { version: old.version + 1 }, true);
  });
  for (const element of previous.elements) {
    if (!ids.has(element.id)) {
      elements.push(element.isDeleted ? element : newElementWith(element, { isDeleted: true }));
    }
  }
  // Core index repair mutates its input, so pass private copies.
  const ordered = syncInvalidIndices(elements.map((element) => ({ ...element })));
  return { ...next, elements: ordered, files: { ...previous.files, ...next.files } };
}

export function createRoomScene(privateScene: SceneFile): SceneFile {
  const elements = restoreElements(privateScene.elements.filter((element) => !element.isDeleted), null);
  const files: SceneFile["files"] = {};
  for (const element of elements) {
    if (isInitializedImageElement(element) && privateScene.files[element.fileId]) {
      files[element.fileId] = privateScene.files[element.fileId];
    }
  }
  return {
    ...blankScene(),
    elements: elements.map((element) =>
      isInitializedImageElement(element) ? newElementWith(element, { status: "pending" }) : element),
    files,
    appState: { viewBackgroundColor: privateScene.appState.viewBackgroundColor ?? "#ffffff" },
  };
}

type Options = {
  link: RoomLinkData;
  creating: boolean;
  getScene: () => SceneFile;
  onScene: (scene: SceneFile, cancelPreview: boolean) => void;
  onState: (state: RoomState) => void;
  onError: (message: string) => void;
  onCursors: (cursors: RoomCursor[]) => void;
  username: string;
};

/** Native host for the existing Excalidraw room protocol and Firebase store. */
export class NativeRoom {
  readonly roomId: string;
  readonly roomKey: string;
  socket: Socket | null = null;
  private active = false;
  private initialized = false;
  private stopped = false;
  private queue: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setInterval> | null = null;
  private initializationTimer: ReturnType<typeof setTimeout> | null = null;
  private cursors = new Map<string, RoomCursor>();
  private sentVersions = new Map<string, number>();
  private cursorAt = 0;
  private dirty = false;
  private changeRevision = 0;
  private publishQueued = false;
  private publishTimer: ReturnType<typeof setTimeout> | null = null;
  private fileManager: FileManager;

  constructor(private readonly options: Options) {
    this.roomId = options.link.roomId;
    this.roomKey = options.link.roomKey;
    this.dirty = options.creating;
    const prefix = `${FIREBASE_STORAGE_PREFIXES.collabFiles}/${this.roomId}`;
    this.fileManager = new FileManager({
      getFiles: (ids) => loadFilesFromFirebase(prefix, this.roomKey, ids),
      saveFiles: async ({ addedFiles }) => {
        if (!addedFiles.size) return { savedFiles: new Map(), erroredFiles: new Map() };
        const encoded = await encodeFilesForUpload({
          files: addedFiles, maxBytes: FILE_UPLOAD_MAX_BYTES, encryptionKey: this.roomKey,
        });
        const result = await saveFilesToFirebase({ prefix, files: encoded });
        const map = (ids: FileId[]) => new Map(ids.map((id) => [id, addedFiles.get(id)!]));
        return { savedFiles: map(result.savedFiles), erroredFiles: map(result.erroredFiles) };
      },
    });
  }

  get link() { return getCollaborationLink(this.options.link); }
  get hasUnsavedChanges() { return this.dirty; }

  private enqueue(operation: () => Promise<void>): Promise<void> {
    const next = this.queue.catch(() => undefined).then(async () => {
      if (!this.stopped) await operation();
    });
    this.queue = next.catch((error) => {
      if (!this.stopped) this.options.onError(error instanceof Error ? error.message : String(error));
    });
    return next;
  }

  start() {
    const url = import.meta.env.VITE_APP_WS_SERVER_URL;
    if (!url || !import.meta.env.VITE_APP_FIREBASE_CONFIG) {
      throw new Error("Сервер совместного редактирования не настроен.");
    }
    const socket = io(url, { transports: ["websocket", "polling"], autoConnect: false });
    this.socket = socket;
    this.options.onState("connecting");
    socket.on("init-room", () => {
      if (this.stopped) return;
      socket.emit("join-room", this.roomId);
      this.sentVersions.clear();
      if (this.initializationTimer) clearTimeout(this.initializationTimer);
      this.initializationTimer = setTimeout(() => {
        if (!this.active) void this.enqueue(() => this.initialize()).catch(() => undefined);
      }, 5000);
    });
    socket.on("first-in-room", () => {
      void this.enqueue(() => this.initialize()).catch(() => undefined);
    });
    socket.on("new-user", () => {
      void this.enqueue(async () => {
        if (this.active) await this.broadcast(true, WS_SUBTYPES.INIT);
      }).catch(() => undefined);
    });
    socket.on("room-user-change", (ids: string[]) => {
      const current = new Set(ids);
      for (const id of this.cursors.keys()) if (!current.has(id)) this.cursors.delete(id);
      this.options.onCursors([...this.cursors.values()]);
    });
    socket.on("client-broadcast", (encrypted: ArrayBuffer, iv: Uint8Array<ArrayBuffer>) => {
      void this.enqueue(async () => {
        const data = await decodeCollaborationMessage(iv, encrypted, this.roomKey);
        if (this.stopped) return;
        if (data.type === WS_SUBTYPES.INIT || data.type === WS_SUBTYPES.UPDATE) {
          if (!Array.isArray(data.payload?.elements)) return;
          await this.merge(data.payload.elements as readonly RemoteExcalidrawElement[]);
          if (!this.active) await this.initialize();
         } else if (data.type === WS_SUBTYPES.MOUSE_LOCATION) {
          const cursor = data.payload;
          if (!cursor || typeof cursor.socketId !== "string" || cursor.socketId === socket.id ||
              typeof cursor.username !== "string" || !Number.isFinite(cursor.pointer?.x) ||
              !Number.isFinite(cursor.pointer?.y) ||
              (cursor.button !== "down" && cursor.button !== "up") ||
              !cursor.selectedElementIds || typeof cursor.selectedElementIds !== "object" ||
              Array.isArray(cursor.selectedElementIds)) return;
          this.cursors.set(cursor.socketId, cursor);
          this.options.onCursors([...this.cursors.values()]);
        }
      }).catch(() => undefined);
    });
    socket.on("connect", () => {
      if (!this.stopped && !this.active) this.options.onState("connecting");
    });
    socket.on("disconnect", () => {
      this.active = false;
      this.cursors.clear();
      this.options.onCursors([]);
      this.options.onState("disconnected");
    });
    socket.on("connect_error", () => this.options.onState("disconnected"));
    socket.connect();
    this.timer = setInterval(() => {
      if (this.active) this.requestPublish(true);
      else if (socket.connected) void this.enqueue(() => this.initialize()).catch(() => undefined);
    }, 20000);
  }

  private appState(): AppState {
    return getDefaultAppState() as AppState;
  }

  private async initialize() {
    if (this.stopped || this.active || !this.socket?.connected) return;
    if (this.initializationTimer) clearTimeout(this.initializationTimer);
    this.initializationTimer = null;
    // Never use the private workspace for a joined room. The host provides
    // either a clean new room or an empty scene before opening the socket.
    const socket = this.socket;
    const connectionId = socket.id;
    const loaded = await loadFromFirebase(this.roomId, this.roomKey, socket);
    if (this.stopped || this.socket !== socket || !socket.connected || socket.id !== connectionId) return;
    if (loaded) await this.merge(loaded as readonly RemoteExcalidrawElement[]);
    if (this.stopped || this.socket !== socket || !socket.connected || socket.id !== connectionId) return;
    this.active = true;
    const initialCreate = this.options.creating && !this.initialized;
    this.initialized = true;
    this.options.onState("active");
    if (initialCreate || this.dirty) await this.publish(true);
  }

  private async merge(remote: readonly RemoteExcalidrawElement[]) {
    if (this.stopped) return;
    const scene = this.options.getScene();
    const local = structuredClone(scene.elements) as OrderedExcalidrawElement[];
    const elements = reconcileCollaborationScene(local, structuredClone(remote), this.appState());
    if (JSON.stringify(elements) !== JSON.stringify(scene.elements)) {
      // Cancel stale pointer previews, but keep the original History stack.
      // The host updates the Store baseline with the reconciled document.
      this.options.onScene({ ...scene, elements }, true);
    }
    const current = this.options.getScene();
    const missing = current.elements.filter((element) =>
      !element.isDeleted && isInitializedImageElement(element) &&
      element.status === "saved" && !current.files[element.fileId] &&
      !this.fileManager.isFileTracked(element.fileId),
    ).map((element) => (element as { fileId: FileId }).fileId);
    if (missing.length) {
      const { loadedFiles, erroredFiles } = await this.fileManager.getFiles(missing);
      if (this.stopped) return;
      if (loadedFiles.length) {
        const latest = this.options.getScene();
        this.options.onScene({ ...latest, files: {
          ...latest.files, ...Object.fromEntries(loadedFiles.map((file) => [file.id, file])),
        } }, false);
      }
      if (erroredFiles.size) this.options.onError("Не все изображения комнаты удалось загрузить.");
    }
  }

  private async broadcast(all: boolean, type: WS_SUBTYPES.INIT | WS_SUBTYPES.UPDATE = WS_SUBTYPES.UPDATE) {
    const socket = this.socket;
    if (!this.active || !socket?.connected || this.stopped) return;
    const elements = getSyncableElements(this.options.getScene().elements as OrderedExcalidrawElement[])
      .filter((element) => all || element.version > (this.sentVersions.get(element.id) ?? -1));
    if (!all && !elements.length) return;
    const connectionId = socket.id;
    const data = { type, payload: { elements } } as SocketUpdateData;
    const { encryptedBuffer, iv } = await encodeCollaborationMessage(data, this.roomKey);
    if (!this.stopped && this.socket === socket && socket.connected && socket.id === connectionId) {
      socket.emit(WS_EVENTS.SERVER, this.roomId, encryptedBuffer, iv);
      for (const element of elements) this.sentVersions.set(element.id, element.version);
    }
  }

  changed() {
    this.dirty = true;
    this.changeRevision++;
    this.requestPublish(false);
  }

  /** Coalesce rapid local commits and keep at most one scheduled publish. */
  private requestPublish(all: boolean) {
    if (this.stopped || !this.active || this.publishQueued) return;
    if (this.publishTimer !== null) {
      if (!all) return;
      clearTimeout(this.publishTimer);
      this.publishTimer = null;
    }
    const schedule = () => {
      this.publishTimer = null;
      if (this.stopped || !this.active || this.publishQueued) return;
      this.publishQueued = true;
      const revision = this.changeRevision;
      void this.enqueue(() => this.publish(all)).then(() => {
        this.publishQueued = false;
        if (this.dirty && this.changeRevision !== revision) this.requestPublish(false);
      }, () => {
        // Retry on the periodic full sync, rather than a tight error loop.
        this.publishQueued = false;
      });
    };
    if (all) schedule();
    else this.publishTimer = setTimeout(schedule, 150);
  }

  private async publish(all: boolean) {
    if (this.stopped || !this.active || !this.socket?.connected) return;
    const revision = this.changeRevision;
    const socket = this.socket;
    const connectionId = socket.id;
    const scene = this.options.getScene();
    const activeElements = scene.elements.filter((element) => !element.isDeleted);
    const result = await this.fileManager.saveFiles({ elements: activeElements, files: scene.files as BinaryFiles });
    if (this.stopped || this.socket !== socket || !socket.connected || socket.id !== connectionId) return;
    if (result.erroredFiles.size) throw new Error("Не удалось сохранить изображения комнаты.");
    const latest = this.options.getScene();
    const elements = latest.elements.map((element) => this.fileManager.shouldUpdateImageElementStatus(element)
      ? newElementWith(element, { status: "saved" }) : element);
    if (elements.some((element, index) => element !== latest.elements[index])) {
      this.options.onScene({ ...latest, elements }, false);
    }
    const snapshot = this.options.getScene();
    await this.broadcast(all);
    if (this.stopped || this.socket !== socket || !socket.connected || socket.id !== connectionId) return;
    const persisted = await saveToFirebase(this, getSyncableElements(snapshot.elements as OrderedExcalidrawElement[]), this.appState());
    if (this.stopped || this.socket !== socket || !socket.connected || socket.id !== connectionId) return;
    const unchanged = this.options.getScene() === snapshot && this.changeRevision === revision;
    if (persisted) await this.merge(persisted);
    if (unchanged && this.changeRevision === revision) this.dirty = false;
  }

  cursor(pointer: RoomCursor["pointer"], button: RoomCursor["button"], selectedElementIds: RoomCursor["selectedElementIds"]) {
    const socket = this.socket;
    const now = performance.now();
    if (!this.active || !socket?.connected || !socket.id || now - this.cursorAt < 33) return;
    this.cursorAt = now;
    const connectionId = socket.id;
    const data = {
      type: WS_SUBTYPES.MOUSE_LOCATION,
      payload: { socketId: socket.id, pointer, button, selectedElementIds, username: this.options.username },
    } as SocketUpdateData;
    void encodeCollaborationMessage(data, this.roomKey).then(({ encryptedBuffer, iv }) => {
      if (!this.stopped && this.socket === socket && socket.connected && socket.id === connectionId) {
        socket.volatile.emit(WS_EVENTS.SERVER_VOLATILE, this.roomId, encryptedBuffer, iv);
      }
    }).catch(() => undefined);
  }

  async flush() {
    if (this.publishTimer !== null) clearTimeout(this.publishTimer);
    this.publishTimer = null;
    await this.enqueue(() => this.publish(true));
    if (this.dirty) throw new Error("Изменения комнаты ещё не сохранены. Сохраните файл или восстановите соединение.");
  }

  close() {
    this.stopped = true;
    this.active = false;
    if (this.timer) clearInterval(this.timer);
    if (this.publishTimer !== null) clearTimeout(this.publishTimer);
    this.publishTimer = null;
    if (this.initializationTimer) clearTimeout(this.initializationTimer);
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    this.fileManager.reset();
    this.cursors.clear();
  }
}

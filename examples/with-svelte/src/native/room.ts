import {
  WS_EVENTS, WS_SUBTYPES, getDefaultAppState, getSyncableElements,
  encodeCollaborationMessage, decodeCollaborationMessage, reconcileCollaborationScene,
  restoreElements, getCollaborationLink,
} from "@excalidraw/excalidraw/headless";
import type { SocketUpdateData, SocketUpdateDataSource } from "@excalidraw/excalidraw/headless";
import type { RemoteExcalidrawElement } from "@excalidraw/excalidraw/data/reconcile";
import type { AppState, BinaryFiles, OnUserFollowedPayload } from "@excalidraw/excalidraw/types";
import { newElementWith, isInitializedImageElement, syncInvalidIndicesImmutable } from "@excalidraw/element";
import type { FileId, OrderedExcalidrawElement } from "@excalidraw/element/types";
import { io, type Socket } from "socket.io-client";
import { ACTIVE_THRESHOLD, IDLE_THRESHOLD, UserIdleState } from "@excalidraw/common";
import { FileManager, encodeFilesForUpload } from "../../../../excalidraw-app/data/FileManager";
import { loadFromFirebase, saveToFirebase, loadFilesFromFirebase, saveFilesToFirebase } from "../../../../excalidraw-app/data/firebase";
import { FILE_UPLOAD_MAX_BYTES, FIREBASE_STORAGE_PREFIXES } from "../../../../excalidraw-app/data/storageConstants";
import { blankScene, type SceneFile } from "./scene";

export type RoomLinkData = { roomId: string; roomKey: string };
export type RoomState = "connecting" | "active" | "disconnected";
export type RoomCursor = SocketUpdateDataSource["MOUSE_LOCATION"]["payload"];
export type RoomPresence = { socketId: string; username?: string; userState?: UserIdleState };
export type RoomViewport = SocketUpdateDataSource["USER_VISIBLE_SCENE_BOUNDS"]["payload"]["sceneBounds"];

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
  // The original immutable reconciler revises only elements whose indices
  // actually need repair, preserving identities for untouched room objects.
  const indexed = syncInvalidIndicesImmutable(elements);
  const ordered = indexed ? elements.map(element => indexed.get(element.id) ?? element) : elements;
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
  onPresence?: (members: RoomPresence[]) => void;
  onFollow?: (id: string | null) => void;
  onViewport?: (bounds: RoomViewport) => void;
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
  private members = new Map<string, RoomPresence>();
  private following: OnUserFollowedPayload["userToFollow"] | null = null;
  private followedBy = new Set<string>();
  private viewportBounds: RoomViewport | null = null;
  private viewportTimer: ReturnType<typeof setTimeout> | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | null = null;
  private activeTimer: ReturnType<typeof setInterval> | null = null;
  private userState = UserIdleState.ACTIVE;
  private cursorButton: RoomCursor["button"] | null = null;
  private sentVersions = new Map<string, number>();
  private cursorAt = 0;
  private cursorRevision = 0;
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
    if (this.stopped || this.socket) return;
    const url = import.meta.env.VITE_APP_WS_SERVER_URL;
    if (!url || !import.meta.env.VITE_APP_FIREBASE_CONFIG) {
      throw new Error("Сервер совместного редактирования не настроен.");
    }
    const socket = io(url, { transports: ["websocket", "polling"], autoConnect: false });
    this.socket = socket;
    this.options.onState("connecting");
    document.addEventListener("pointermove", this.reportActivity);
    document.addEventListener("keydown", this.reportActivity);
    document.addEventListener("visibilitychange", this.visibilityChanged);
    this.visibilityChanged();
    socket.on("init-room", () => {
      if (this.stopped) return;
      socket.emit("join-room", this.roomId);
      this.sentVersions.clear();
      if (this.initializationTimer) clearTimeout(this.initializationTimer);
      const connectionId = socket.id;
      this.initializationTimer = setTimeout(() => {
        if (!this.active) void this.enqueue(async () => {
          if (socket.connected && socket.id === connectionId) await this.initialize();
        }).catch(() => undefined);
      }, 5000);
    });
    socket.on("first-in-room", () => {
      const connectionId = socket.id;
      void this.enqueue(async () => {
        if (socket.connected && socket.id === connectionId) await this.initialize();
      }).catch(() => undefined);
    });
    socket.on("new-user", () => {
      const connectionId = socket.id;
      void this.enqueue(async () => {
        if (this.active && socket.connected && socket.id === connectionId) await this.broadcast(true, WS_SUBTYPES.INIT);
      }).catch(() => undefined);
    });
    socket.on("room-user-change", (ids: string[]) => {
      const current = new Set(ids.filter(id => id !== socket.id));
      for (const id of this.cursors.keys()) if (!current.has(id)) this.cursors.delete(id);
      for (const id of this.members.keys()) if (!current.has(id)) this.members.delete(id);
      for (const id of current) if (!this.members.has(id)) this.members.set(id, { socketId: id });
      if (this.following && !current.has(this.following.socketId)) this.follow(null);
      for (const id of this.followedBy) if (!current.has(id)) this.followedBy.delete(id);
      this.options.onPresence?.([...this.members.values()]);
      this.options.onCursors([...this.cursors.values()]);
    });
    socket.on(WS_EVENTS.USER_FOLLOW_ROOM_CHANGE, (ids: string[]) => {
      if (!Array.isArray(ids)) return;
      this.followedBy = new Set(ids.filter(id => id !== socket.id && this.members.has(id)));
      this.scheduleViewport();
    });
    socket.on("client-broadcast", (encrypted: ArrayBuffer, iv: Uint8Array<ArrayBuffer>) => {
      const connectionId = socket.id;
      const isCurrent = () => !this.stopped && this.socket === socket && socket.connected && socket.id === connectionId;
      void this.enqueue(async () => {
        if (!isCurrent()) return;
        const data = await decodeCollaborationMessage(iv, encrypted, this.roomKey);
        if (!isCurrent()) return;
        if (data.type === WS_SUBTYPES.INIT || data.type === WS_SUBTYPES.UPDATE) {
          if (!Array.isArray(data.payload?.elements)) return;
          await this.merge(data.payload.elements as readonly RemoteExcalidrawElement[]);
          if (isCurrent() && !this.active) await this.initialize();
        } else if (data.type === WS_SUBTYPES.USER_VISIBLE_SCENE_BOUNDS) {
          const payload = data.payload;
          if (!payload || !this.following || payload.socketId !== this.following.socketId || this.followedBy.has(payload.socketId)) return;
          const bounds = payload.sceneBounds;
          if (!Array.isArray(bounds) || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
              bounds[2] <= bounds[0] || bounds[3] <= bounds[1] || !Number.isFinite(bounds[2] - bounds[0]) || !Number.isFinite(bounds[3] - bounds[1])) return;
          this.options.onViewport?.(bounds);
        } else if (data.type === WS_SUBTYPES.IDLE_STATUS) {
          const member = data.payload;
          if (!member || typeof member.socketId !== "string" || member.socketId === socket.id ||
              typeof member.username !== "string" || !Object.values(UserIdleState).includes(member.userState) ||
              !this.members.has(member.socketId)) return;
          this.members.set(member.socketId, { ...member, username: member.username.slice(0, 64) });
          this.options.onPresence?.([...this.members.values()]);
        } else if (data.type === WS_SUBTYPES.MOUSE_LOCATION) {
          const cursor = data.payload;
          if (!cursor || typeof cursor.socketId !== "string" || cursor.socketId === socket.id ||
              typeof cursor.username !== "string" || !Number.isFinite(cursor.pointer?.x) ||
              !Number.isFinite(cursor.pointer?.y) ||
              (cursor.button !== "down" && cursor.button !== "up") ||
              !cursor.selectedElementIds || typeof cursor.selectedElementIds !== "object" ||
              Array.isArray(cursor.selectedElementIds)) return;
          if (!this.members.has(cursor.socketId)) return;
          const member = this.members.get(cursor.socketId)!;
          const username = cursor.username.slice(0, 64);
          if (member.username !== username) {
            this.members.set(cursor.socketId, { ...member, username });
            this.options.onPresence?.([...this.members.values()]);
          }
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
      if (this.initializationTimer !== null) clearTimeout(this.initializationTimer);
      this.initializationTimer = null;
      if (this.viewportTimer !== null) clearTimeout(this.viewportTimer);
      this.viewportTimer = null;
      this.cursorRevision++;
      this.cursors.clear();
      this.members.clear();
      this.cursorButton = null;
      this.following = null;
      this.followedBy.clear();
      this.options.onFollow?.(null);
      this.options.onCursors([]);
      this.options.onPresence?.([]);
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
    this.fileManager.clearFetchErrors();
    // Retry missing room files even when the persisted scene is empty.
    await this.merge((loaded ?? []) as readonly RemoteExcalidrawElement[]);
    if (this.stopped || this.socket !== socket || !socket.connected || socket.id !== connectionId) return;
    this.active = true;
    const initialCreate = this.options.creating && !this.initialized;
    this.initialized = true;
    this.options.onState("active");
    this.broadcastPresence();
    this.scheduleViewport();
    if (initialCreate || this.dirty) await this.publish(true);
  }

  private async merge(remote: readonly RemoteExcalidrawElement[]) {
    if (this.stopped) return;
    const scene = this.options.getScene();
    const local = structuredClone(scene.elements) as OrderedExcalidrawElement[];
    const reconciled = reconcileCollaborationScene(local, structuredClone(remote), this.appState());
    // Reconciliation and restore are mutable core operations. Keep their
    // isolated copy, but preserve object identity for unchanged live elements
    // so one remote edit doesn't invalidate every shape and bitmap cache.
    const previousById = new Map(scene.elements.map(element => [element.id, element]));
    const elements = reconciled.map(element => {
      const previous = previousById.get(element.id);
      return previous && previous.version === element.version && previous.versionNonce === element.versionNonce &&
        previous.index === element.index && JSON.stringify(previous) === JSON.stringify(element) ? previous : element;
    });
    if (elements.length !== scene.elements.length || elements.some((el, i) => el !== scene.elements[i])) {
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
      const { loadedFiles, erroredFiles } = await this.fileManager.getFiles([...new Set(missing)]);
      if (this.stopped) return;
      if (loadedFiles.length) {
        const latest = this.options.getScene();
        // A load belongs to this encrypted room, not a particular socket.
        // On reconnect it can still complete, but never overwrite a file
        // installed by a newer local or remote operation while awaiting it.
        const newFiles = loadedFiles.filter(file => !latest.files[file.id]);
        if (newFiles.length) this.options.onScene({ ...latest, files: {
          ...latest.files, ...Object.fromEntries(newFiles.map((file) => [file.id, file])),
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
    if (unchanged && this.changeRevision === revision && !this.stopped && this.socket === socket && socket.connected && socket.id === connectionId) this.dirty = false;
  }

  follow(id: string | null) {
    const socket = this.socket;
    if (id === this.following?.socketId) return;
    if (this.following && socket?.connected) {
      socket.emit(WS_EVENTS.USER_FOLLOW_CHANGE, { userToFollow: this.following, action: "UNFOLLOW" } satisfies OnUserFollowedPayload);
    }
    this.following = null;
    const member = id ? this.members.get(id) : null;
    if (member && this.active && socket?.connected) {
      this.following = { socketId: member.socketId as OnUserFollowedPayload["userToFollow"]["socketId"], username: member.username ?? "" };
      socket.emit(WS_EVENTS.USER_FOLLOW_CHANGE, { userToFollow: this.following, action: "FOLLOW" } satisfies OnUserFollowedPayload);
    }
    this.options.onFollow?.(this.following?.socketId ?? null);
  }

  viewportChanged(bounds: RoomViewport) {
    this.viewportBounds = bounds;
    this.scheduleViewport();
  }

  private scheduleViewport() {
    if (this.viewportTimer !== null || !this.active || !this.followedBy.size || !this.viewportBounds) return;
    this.viewportTimer = setTimeout(() => {
      this.viewportTimer = null;
      const socket = this.socket;
      const bounds = this.viewportBounds;
      if (!this.active || !socket?.connected || !socket.id || !bounds || !this.followedBy.size) return;
      const connectionId = socket.id;
      const data = {
        type: WS_SUBTYPES.USER_VISIBLE_SCENE_BOUNDS,
        payload: { socketId: connectionId, username: this.options.username, sceneBounds: bounds },
      } as SocketUpdateData;
      void encodeCollaborationMessage(data, this.roomKey).then(({ encryptedBuffer, iv }) => {
        if (!this.stopped && this.socket === socket && socket.connected && socket.id === connectionId && this.followedBy.size && this.viewportBounds === bounds) {
          socket.emit(WS_EVENTS.SERVER_VOLATILE, `follow@${connectionId}`, encryptedBuffer, iv);
        }
      }).catch(() => undefined);
    }, 50);
  }

  private broadcastPresence() {
    const socket = this.socket;
    if (!this.active || !socket?.connected || !socket.id || this.stopped) return;
    const connectionId = socket.id;
    const state = this.userState;
    const data = {
      type: WS_SUBTYPES.IDLE_STATUS,
      payload: { socketId: connectionId, username: this.options.username, userState: state },
    } as SocketUpdateData;
    void encodeCollaborationMessage(data, this.roomKey).then(({ encryptedBuffer, iv }) => {
      if (!this.stopped && this.socket === socket && socket.connected && socket.id === connectionId && this.userState === state) {
        socket.volatile.emit(WS_EVENTS.SERVER_VOLATILE, this.roomId, encryptedBuffer, iv);
      }
    }).catch(() => undefined);
  }

  private clearPresenceTimers() {
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    if (this.activeTimer !== null) clearInterval(this.activeTimer);
    this.idleTimer = this.activeTimer = null;
  }

  private reportActivity = () => {
    if (document.hidden || this.stopped) return;
    if (this.userState !== UserIdleState.ACTIVE) {
      this.userState = UserIdleState.ACTIVE;
      this.broadcastPresence();
    }
    if (this.idleTimer !== null) clearTimeout(this.idleTimer);
    this.idleTimer = setTimeout(() => {
      this.clearPresenceTimers();
      this.userState = UserIdleState.IDLE;
      this.broadcastPresence();
    }, IDLE_THRESHOLD);
    if (this.activeTimer === null) this.activeTimer = setInterval(() => this.broadcastPresence(), ACTIVE_THRESHOLD);
  };

  private visibilityChanged = () => {
    if (document.hidden) {
      this.clearPresenceTimers();
      this.userState = UserIdleState.AWAY;
      this.broadcastPresence();
    } else {
      this.reportActivity();
    }
  };

  cursor(pointer: RoomCursor["pointer"], button: RoomCursor["button"], selectedElementIds: RoomCursor["selectedElementIds"]) {
    const socket = this.socket;
    const now = performance.now();
    if (!this.active || !socket?.connected || !socket.id || (button === this.cursorButton && now - this.cursorAt < 33)) return;
    this.cursorAt = now;
    this.cursorButton = button;
    const revision = ++this.cursorRevision;
    const connectionId = socket.id;
    const data = {
      type: WS_SUBTYPES.MOUSE_LOCATION,
      payload: { socketId: socket.id, pointer, button, selectedElementIds, username: this.options.username },
    } as SocketUpdateData;
    void encodeCollaborationMessage(data, this.roomKey).then(({ encryptedBuffer, iv }) => {
      // Encryption is asynchronous; an earlier pointer-down must not arrive
      // after a newer pointer-up or cursor position.
      if (!this.stopped && this.socket === socket && socket.connected && socket.id === connectionId && this.cursorRevision === revision) {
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
    this.clearPresenceTimers();
    if (this.viewportTimer !== null) clearTimeout(this.viewportTimer);
    this.viewportTimer = null;
    this.following = null;
    this.followedBy.clear();
    document.removeEventListener("pointermove", this.reportActivity);
    document.removeEventListener("keydown", this.reportActivity);
    document.removeEventListener("visibilitychange", this.visibilityChanged);
    if (this.timer) clearInterval(this.timer);
    if (this.publishTimer !== null) clearTimeout(this.publishTimer);
    this.publishTimer = null;
    if (this.initializationTimer) clearTimeout(this.initializationTimer);
    this.initializationTimer = null;
    this.timer = null;
    this.cursorRevision++;
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    this.fileManager.reset();
    this.cursors.clear();
    this.members.clear();
  }
}

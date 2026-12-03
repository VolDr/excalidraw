import { createStore, get, getMany, update } from "idb-keyval";

import type { LibraryItems } from "@excalidraw/excalidraw/types";
import { blankScene, parseScene, type SceneFile } from "./scene";

import { restoreLibraryItems, mergeLibraryItems } from "@excalidraw/excalidraw/headless";
import { STORAGE_KEYS, LOCAL_FILES_DB, LOCAL_FILES_STORE, LIBRARY_DATA_KEY } from "../../../../excalidraw-app/data/storageConstants";

export type Workspace = {
  scene: SceneFile;
  theme: "light" | "dark";
  library: LibraryItems;
};

type StoredWorkspace = Workspace & { schema: 1; revision: number };

// Use the same IndexedDB technology as the original app, but isolate this
// migration workspace from the production React user's existing databases.
const key = "workspace";

async function readOriginalWorkspace(): Promise<Workspace | null> {
  const keys = [
    STORAGE_KEYS.LOCAL_STORAGE_ELEMENTS,
    STORAGE_KEYS.LOCAL_STORAGE_APP_STATE,
    STORAGE_KEYS.LOCAL_STORAGE_THEME,
    STORAGE_KEYS.__LEGACY_LOCAL_STORAGE_LIBRARY,
    STORAGE_KEYS.VERSION_DATA_STATE,
    STORAGE_KEYS.VERSION_FILES,
  ] as const;
  const before = keys.map((name) => localStorage.getItem(name));
  const [elements, appState, theme, oldLibrary] = before;
  const libraryStore = createStore(
    STORAGE_KEYS.IDB_LIBRARY + "-db",
    STORAGE_KEYS.IDB_LIBRARY + "-store",
  );
  const storedLibrary = await get<{ libraryItems: LibraryItems }>(LIBRARY_DATA_KEY, libraryStore);
  if (elements === null && appState === null && theme === null &&
      oldLibrary === null && storedLibrary == null) return null;
  const scene = parseScene(JSON.stringify({
    ...blankScene(),
    elements: elements === null ? [] : JSON.parse(elements),
    appState: appState === null ? {} : JSON.parse(appState),
  }));
  const fileIds = [...new Set(scene.elements.flatMap((element) =>
    element.type === "image" && element.fileId && !element.isDeleted
      ? [element.fileId] : [],
  ))];
  const filesStore = createStore(LOCAL_FILES_DB, LOCAL_FILES_STORE);
  const files = await getMany<{ id: string; dataURL: string; mimeType: string }>(fileIds, filesStore);
  for (let i = 0; i < fileIds.length; i++) {
    const file = files[i];
    if (!file || file.id !== fileIds[i] || typeof file.dataURL !== "string" ||
        typeof file.mimeType !== "string") {
      throw new Error("Перенос отменён: отсутствуют файлы изображений исходного рисунка.");
    }
  }
  scene.files = Object.fromEntries(fileIds.map((id, i) => [id, files[i]]));
  const restore = (items: LibraryItems) => {
    if (!Array.isArray(items)) throw new Error("Некорректная исходная библиотека.");
    const restored = restoreLibraryItems(items, "unpublished");
    if (restored.length !== items.length) throw new Error("Перенос библиотеки отменён: не все элементы удалось восстановить.");
    return restored;
  };
  const library = mergeLibraryItems(
    storedLibrary == null ? [] : restore(storedLibrary.libraryItems),
    oldLibrary === null ? [] : restore(JSON.parse(oldLibrary)),
  );
  if (keys.some((name, i) => localStorage.getItem(name) !== before[i]) ||
      JSON.stringify(await get(LIBRARY_DATA_KEY, libraryStore)) !== JSON.stringify(storedLibrary)) {
    throw new Error("Исходная рабочая область изменилась во время переноса. Перезагрузите страницу.");
  }
  return {
    scene,
    library,
    theme: theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
      ? "dark" : "light",
  };
}

export class WorkspaceStorage {
  private store = createStore("excalidraw-svelte-workspace", "workspace");
  private revision: number | null = null;
  private pending: Promise<void> = Promise.resolve();
  private conflicted = false;

  async load(): Promise<Workspace | null> {
    const record = await get<StoredWorkspace>(key, this.store);
    if (!record) {
      this.revision = 0;
      const original = await readOriginalWorkspace();
      if (original) await this.save(original);
      return original;
    }
    if (record.schema !== 1 || !Number.isSafeInteger(record.revision) ||
        record.revision < 1 || !Array.isArray(record.library) ||
        (record.theme !== "light" && record.theme !== "dark")) {
      throw new Error("Сохранённая рабочая область имеет неизвестный формат.");
    }
    const scene = parseScene(JSON.stringify(record.scene));
    this.revision = record.revision;
    return { scene, theme: record.theme, library: record.library };
  }

  save(workspace: Workspace): Promise<void> {
    // All callers provide committed immutable document snapshots. The DB's
    // structured clone preserves embedded binary records and extension fields.
    const save = this.pending.catch(() => undefined).then(async () => {
      if (this.conflicted || this.revision === null) {
        throw new Error("Автосохранение недоступно. Сохраните файл вручную.");
      }
      const expected = this.revision;
      const next = expected + 1;
      await update<StoredWorkspace | undefined>(key, (previous) => {
        if ((previous?.revision ?? 0) !== expected) {
          this.conflicted = true;
          throw new Error("Рабочая область изменена в другой вкладке. Сохраните файл вручную.");
        }
        return { ...workspace, schema: 1, revision: next };
      }, this.store);
      this.revision = next;
    });
    this.pending = save;
    return save;
  }
}

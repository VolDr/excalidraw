import { restoreElements } from "@excalidraw/excalidraw/headless";
import { isInitializedImageElement } from "@excalidraw/element";
import type { AppState, BinaryFiles } from "@excalidraw/excalidraw/types";
import { exportToBackend, importFromBackend } from "../../../../excalidraw-app/data";
import { loadFilesFromFirebase } from "../../../../excalidraw-app/data/firebase";
import { FIREBASE_STORAGE_PREFIXES } from "../../../../excalidraw-app/data/storageConstants";
import { blankScene, type SceneFile } from "./scene";

export async function publishEncryptedSnapshot(scene: SceneFile): Promise<string> {
  if (!import.meta.env.VITE_APP_BACKEND_V2_POST_URL || !import.meta.env.VITE_APP_FIREBASE_CONFIG) {
    throw new Error("Сервис зашифрованных ссылок не настроен.");
  }
  // Explicit share of the visible committed scene only; never upload deleted
  // objects, their image files, local library or private workspace state.
  const elements = scene.elements.filter((element) => !element.isDeleted);
  const files = scene.files as BinaryFiles;
  if (elements.some((element) => isInitializedImageElement(element) && !files[element.fileId])) {
    throw new Error("Сначала дождитесь загрузки всех изображений.");
  }
  const result = await exportToBackend(elements, scene.appState as Partial<AppState>, files);
  if (!result.url) throw new Error(result.errorMessage);
  return result.url;
}

export async function openEncryptedSnapshot(link: string): Promise<SceneFile> {
  if (!import.meta.env.VITE_APP_BACKEND_V2_GET_URL || !import.meta.env.VITE_APP_FIREBASE_CONFIG) {
    throw new Error("Сервис зашифрованных ссылок не настроен.");
  }
  const match = new URL(link, location.href).hash.match(/^#json=([a-zA-Z0-9_-]+),([a-zA-Z0-9_-]+)$/);
  if (!match || match[2].length !== 22) throw new Error("Некорректная зашифрованная ссылка.");
  const [, id, key] = match;
  const data = await importFromBackend(id, key);
  if (!data.elements) throw new Error("Не удалось открыть зашифрованный рисунок.");
  const elements = restoreElements(data.elements, null);
  const ids = elements.flatMap((element) =>
    !element.isDeleted && isInitializedImageElement(element) ? [element.fileId] : []);
  const { loadedFiles, erroredFiles } = await loadFilesFromFirebase(
    `${FIREBASE_STORAGE_PREFIXES.shareLinkFiles}/${id}`, key, ids,
  );
  if (erroredFiles.size) throw new Error("Не все файлы снимка доступны. Личный рисунок не изменён.");
  return {
    ...blankScene(),
    elements,
    appState: { ...blankScene().appState, ...data.appState },
    files: Object.fromEntries(loadedFiles.map((file) => [file.id, file])),
  };
}

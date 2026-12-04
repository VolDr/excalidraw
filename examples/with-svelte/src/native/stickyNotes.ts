import { getEditableCaption, editDocumentCaption } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/element/types";
import type { SceneFile } from "./scene";

export const nativeCaptionTarget = getEditableCaption;
export const editNativeCaption = editDocumentCaption;

export function nativeStickyLabel(document: SceneFile, note: ExcalidrawElement) {
  return note.type === "stickynote" ? getEditableCaption(document, note) : undefined;
}

export function editNativeStickyLabel(document: SceneFile, id: string, value: string, state: AppState): SceneFile {
  return document.elements.some(el => el.id === id && el.type === "stickynote") ? editDocumentCaption(document, id, value, state) : document;
}

import { getEditableCaption, editDocumentCaption, previewEmptyDocumentCaption } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import { getTextElementWithAccuratePosition } from "@excalidraw/element";
import type { ElementsMap, ExcalidrawElement } from "@excalidraw/element/types";
import type { SceneFile } from "./scene";

export const nativeCaptionTarget = getEditableCaption;
export const editNativeCaption = editDocumentCaption;

export function nativeStickyLabel(document: SceneFile, note: ExcalidrawElement) {
  return note.type === "stickynote" ? getEditableCaption(document, note) : undefined;
}

export function editNativeStickyLabel(document: SceneFile, id: string, value: string, state: AppState): SceneFile {
  return document.elements.some(el => el.id === id && el.type === "stickynote") ? editDocumentCaption(document, id, value, state) : document;
}

/** Stage the original caption action without publishing or capturing history.
 * The renderer and eventual submit adopt the same layout/relationship graph. */
export function previewNativeCaption(document: SceneFile, id: string, value: string, state: AppState) {
  const owner = document.elements.find(el => el.id === id);
  if (!owner) return null;
  const before = getEditableCaption(document, owner);
  if (before === undefined) return null;
  const emptyDraft = !before && !value.trim();
  const next = emptyDraft
    ? previewEmptyDocumentCaption(document, id, state)
    : editDocumentCaption(document, id, value, state);
  const nextOwner = next.elements.find(el => el.id === id);
  if (!nextOwner) return null;
  const after = getEditableCaption(next, nextOwner);
  if (after === undefined) return null;
  // Empty input may stage deletion. Keep the old edit anchor for the empty
  // textarea, but never render a deleted label in the document preview.
  const label = after ?? before;
  const positioned = label ? getTextElementWithAccuratePosition(label,
    new Map((after ? next : document).elements.map(el => [el.id, el])) as ElementsMap) : null;
  return {
    source: document,
    // Empty new labels have a real layout but no document/history entry.
    document: emptyDraft ? document : next,
    value, label: positioned,
    hiddenId: emptyDraft ? null : after?.id ?? before?.id ?? null,
  };
}

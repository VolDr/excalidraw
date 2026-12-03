import {
  CaptureUpdateAction, newTextElement, normalizeText, normalizeStickyNoteFontSize,
  updateStickyNoteLayout, redrawTextBoundingBox, updateBoundElements,
  isValidTextContainer, DEFAULT_BOUND_TEXT_LABEL_POSITION, getCoreGraphDefects,
} from "@excalidraw/element";
import { DocumentActionTransaction } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawTextElement } from "@excalidraw/element/types";
import type { SceneFile } from "./scene";

/** undefined = unsafe graph; null = empty note; text = reciprocal caption. */
export function nativeCaptionTarget(document: SceneFile, note: ExcalidrawElement): ExcalidrawTextElement | null | undefined {
  if (!isValidTextContainer(note) || note.isDeleted || note.locked ||
      ![note.x, note.y, note.width, note.height, note.angle].every(Number.isFinite) ||
      (note.type !== "arrow" && (note.width <= 0 || note.height <= 0)) ||
      (note.type === "arrow" && note.points.length < 2)) return undefined;
  // Do not operate on a malformed owner or its existing broken edges.
  if ([...getCoreGraphDefects(document.elements)].some(defect => defect.split(":").slice(1).includes(note.id))) return undefined;
  const refs = note.boundElements?.filter(ref => ref.type === "text") ?? [];
  const labels = document.elements.filter((el): el is ExcalidrawTextElement =>
    el.type === "text" && !el.isDeleted && el.containerId === note.id);
  if (!refs.length && !labels.length) return null;
  if (refs.length !== 1 || labels.length !== 1) return undefined;
  const label = labels[0];
  if (label.id !== refs[0].id || label.locked || !label.autoResize ||
      label.frameId !== note.frameId || label.groupIds.length !== note.groupIds.length ||
      label.groupIds.some((id, i) => id !== note.groupIds[i]) || label.boundElements?.length ||
      document.elements.some(el => !el.isDeleted && el.id !== note.id && el.id !== label.id &&
        el.boundElements?.some(ref => ref.id === label.id))) return undefined;
  return label;
}

export function nativeStickyLabel(document: SceneFile, note: ExcalidrawElement): ExcalidrawTextElement | null | undefined {
  return note.type === "stickynote" ? nativeCaptionTarget(document, note) : undefined;
}

/** All note fit, baseHeight, ink and dependent-arrow geometry are owned by
 * the original sticky-note core. Insertion and deletion go through the same
 * action transaction guards as the other native document commands. */
export function editNativeCaption(document: SceneFile, id: string, value: string, state: AppState): SceneFile {
  const note = document.elements.find(el => el.id === id);
  if (!note || !isValidTextContainer(note)) return document;
  const label = nativeCaptionTarget(document, note);
  if (label === undefined) return document;
  const originalText = normalizeText(value.trimEnd());
  if ((!label && !originalText) || label?.originalText === originalText) return document;
  const tx = new DocumentActionTransaction(document.elements, state);
  try {
    const core = tx.scene;
    const owner = core.getNonDeletedElement(id);
    if (!owner || !isValidTextContainer(owner)) return document;
    let text = label ? core.getNonDeletedElement(label.id) : null;
    if (label && (!text || text.type !== "text")) return document;
    if (!originalText && text?.type === "text") {
      core.mutateElement(text, { isDeleted: true });
      core.mutateElement(owner, { boundElements: owner.boundElements?.filter(ref => ref.id !== text!.id) ?? null });
      if (owner.type === "stickynote") updateStickyNoteLayout(owner, core, { text: null });
    } else if (originalText) {
      if (!text) {
        const fontSize = owner.type === "stickynote" ? normalizeStickyNoteFontSize(state.currentItemFontSize) : state.currentItemFontSize;
        const created = newTextElement({
          x: owner.x, y: owner.y, text: originalText, originalText,
          containerId: owner.id, groupIds: [...owner.groupIds], frameId: owner.frameId,
          angle: owner.type === "arrow" ? 0 as ExcalidrawElement["angle"] : owner.angle,
          fontSize, baseFontSize: owner.type === "stickynote" ? fontSize : null,
          labelPosition: owner.type === "arrow" ? DEFAULT_BOUND_TEXT_LABEL_POSITION : null,
          fontFamily: state.currentItemFontFamily, strokeColor: owner.strokeColor,
          opacity: owner.opacity, textAlign: "center", verticalAlign: "middle",
        });
        core.insertElementsAtIndex([created], core.getElementIndex(owner.id) + 1);
        text = core.getNonDeletedElement(created.id);
        core.mutateElement(owner, { boundElements: [...(owner.boundElements ?? []), { type: "text", id: created.id }] });
      }
      if (!text || text.type !== "text") return document;
      core.mutateElement(text, { originalText, text: originalText });
      const { width, height } = owner;
      redrawTextBoundingBox(text, owner, core);
      if (owner.type !== "arrow" && owner.type !== "stickynote" && (owner.width !== width || owner.height !== height)) updateBoundElements(owner, core);
    }
    const elements = tx.adopt("bindText", { elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    return elements === document.elements ? document : { ...document, elements: [...elements] };
  } catch {
    return document;
  } finally { tx.destroy(); }
}

/** Backward-compatible sticky-note entry point. */
export function editNativeStickyLabel(document: SceneFile, id: string, value: string, state: AppState): SceneFile {
  return document.elements.some(el => el.id === id && el.type === "stickynote") ? editNativeCaption(document, id, value, state) : document;
}

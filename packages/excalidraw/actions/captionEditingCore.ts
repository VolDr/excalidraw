import {
  CaptureUpdateAction, newTextElement, normalizeText, normalizeStickyNoteFontSize,
  updateStickyNoteLayout, redrawTextBoundingBox, updateBoundElements,
  isValidTextContainer, DEFAULT_BOUND_TEXT_LABEL_POSITION, originalContainerCache,
} from "@excalidraw/element";
import { DocumentActionTransaction } from "./documentActionCore";
import type { AppState } from "../types";
import type { ExcalidrawElement, ExcalidrawTextElement } from "@excalidraw/element/types";
import type { CoreEditorDocumentLike } from "@excalidraw/element";

/** undefined = unsafe graph; null = empty note; text = reciprocal caption. */
export function getEditableCaption(document: CoreEditorDocumentLike, note: ExcalidrawElement): ExcalidrawTextElement | null | undefined {
  if (!isValidTextContainer(note) || note.isDeleted || note.locked ||
      ![note.x, note.y, note.width, note.height, note.angle].every(Number.isFinite) ||
      (note.type !== "arrow" && (note.width <= 0 || note.height <= 0)) ||
      (note.type === "arrow" && note.points.length < 2)) return undefined;
  // Validate actual reference IDs, rather than parsing diagnostic strings.
  // Existing malformed graphs are not repaired as a side effect of typing.
  const byId = new Map(document.elements.map(el => [el.id, el]));
  if (byId.size !== document.elements.length || byId.get(note.id) !== note) return undefined;
  const visited = new Set([note.id]);
  let frameId = note.frameId;
  while (frameId) {
    const frame = byId.get(frameId);
    if (!frame || frame.isDeleted || (frame.type !== "frame" && frame.type !== "magicframe") || visited.has(frameId)) return undefined;
    visited.add(frameId);
    frameId = frame.frameId;
  }
  if (note.type === "arrow") {
    if (!note.points.every(point => point.length === 2 && point.every(Number.isFinite))) return undefined;
    for (const binding of [note.startBinding, note.endBinding]) {
      if (!binding) continue;
      const target = byId.get(binding.elementId);
      if (!target || target.isDeleted || target.boundElements?.filter(ref => ref.type === "arrow" && ref.id === note.id).length !== 1) return undefined;
    }
  }
  const refIds = new Set<string>();
  for (const ref of note.boundElements ?? []) {
    const target = byId.get(ref.id);
    if (refIds.has(ref.id) || !target || target.isDeleted) return undefined;
    refIds.add(ref.id);
    if (ref.type === "arrow" && (target.type !== "arrow" || (target.startBinding?.elementId !== note.id && target.endBinding?.elementId !== note.id))) return undefined;
    if (ref.type === "text" && (target.type !== "text" || target.containerId !== note.id)) return undefined;
  }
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

/** Text layout, sticky-note fitting and dependent-arrow geometry are owned by
 * the original element core. Insertion and deletion go through the same
 * action transaction guards as the other native document commands. */
export function editDocumentCaption<TDoc extends CoreEditorDocumentLike>(document: TDoc, id: string, value: string, state: AppState): TDoc {
  return stageDocumentCaption(document, id, value, state, false);
}

/** Isolated, empty WYSIWYG seed: used only to compute a new caption's
 * actual text position before typing. Never submit this draft document. */
export function previewEmptyDocumentCaption<TDoc extends CoreEditorDocumentLike>(document: TDoc, id: string, state: AppState): TDoc {
  return stageDocumentCaption(document, id, "", state, true);
}

function stageDocumentCaption<TDoc extends CoreEditorDocumentLike>(document: TDoc, id: string, value: string, state: AppState, previewEmpty: boolean): TDoc {
  const note = document.elements.find(el => el.id === id);
  if (!note || !isValidTextContainer(note)) return document;
  const label = getEditableCaption(document, note);
  if (label === undefined) return document;
  const normalized = normalizeText(value);
  const originalText = normalized.trim() ? normalized : "";
  if (previewEmpty ? label !== null : ((!label && !originalText) || label?.originalText === originalText)) return document;
  const tx = new DocumentActionTransaction(document.elements, state);
  // redrawTextBoundingBox also maintains a React WYSIWYG container cache.
  // A speculative document transaction must not publish that host-side data.
  const priorCache = originalContainerCache[id];
  const savedHeight = priorCache?.height;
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
    } else if (originalText || previewEmpty) {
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
    return elements === document.elements ? document : { ...document, elements: [...elements] } as TDoc;
  } catch {
    return document;
  } finally {
    if (priorCache && savedHeight !== undefined) {
      priorCache.height = savedHeight;
      originalContainerCache[id] = priorCache;
    } else delete originalContainerCache[id];
    tx.destroy();
  }
}


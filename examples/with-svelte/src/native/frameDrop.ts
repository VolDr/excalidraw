import {
  applyFrameDropToSelection, canMutateCoreSelection, CaptureUpdateAction,
  getCommonFrameId, isBoundToContainer, isFrameLikeElement, getCoreGraphDefects,
} from "@excalidraw/element";
import { DocumentActionTransaction, getDefaultAppState } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/element/types";
import { frameAtNativePoint } from "./creation";
import type { Point, SceneFile } from "./scene";

const stable = (el: ExcalidrawElement) => {
  const { frameId, index, version, versionNonce, updated, ...rest } = el;
  return JSON.stringify(rest);
};

/** Original complete-selection drop semantics, including grouped elements and
 * attached captions. Geometry and relationships outside frame membership
 * must remain identical to the validated drag preview. */
export function reconcileNativeFrameDrop(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, editorState?: AppState): SceneFile {
  if (source === moved || !ids.length || ![pointer.x, pointer.y].every(Number.isFinite) ||
      source.elements.length !== moved.elements.length || editorState?.editingGroupId) return moved;
  const byId = new Map(moved.elements.map(el => [el.id, el]));
  const selected = new Set(ids);
  if (byId.size !== moved.elements.length || ids.some(id => {
    const el = byId.get(id);
    return !el || el.isDeleted || el.locked || isFrameLikeElement(el) || isBoundToContainer(el);
  })) return moved;

  // Without an active editing group, every outer group must be selected as
  // a complete unit. Do not silently detach a subset of a group.
  const groups = new Set(ids.flatMap(id => byId.get(id)!.groupIds.slice(-1)));
  const selectedGroupIds = Object.fromEntries([...groups].map(id => [id, true]));
  if (!canMutateCoreSelection(moved.elements, ids, selectedGroupIds)) return moved;
  const allowed = new Set(ids);
  for (const el of moved.elements) {
    if (!el.isDeleted && el.type === "text" && el.containerId && selected.has(el.containerId)) allowed.add(el.id);
  }
  const state = { ...(editorState ?? getDefaultAppState()),
    selectedElementIds: Object.fromEntries(ids.map(id => [id, true])),
    selectedGroupIds, editingGroupId: null, selectedElementsAreBeingDragged: true,
  } as AppState;
  const tx = new DocumentActionTransaction(moved.elements, state);
  try {
    const core = tx.scene;
    const roots = core.getSelectedElements(state);
    const target = frameAtNativePoint(core, pointer, state,
      Object.fromEntries([...allowed].map(id => [id,true])), getCommonFrameId(roots));
    if (target && selected.has(target.id)) return moved;
    applyFrameDropToSelection(core, { ...state, frameToHighlight: target }, target);
    const elements = tx.adopt("finalize", {
      elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    if (elements === moved.elements) return moved;
    const afterById = new Map(elements.map(el => [el.id, el]));
    for (const el of elements) {
      const old = byId.get(el.id);
      if (!old || stable(old) !== stable(el) || (old.frameId !== el.frameId && !allowed.has(el.id))) return moved;
      if (old.frameId !== el.frameId && ((old.frameId && byId.get(old.frameId)?.locked) ||
          (el.frameId && byId.get(el.frameId)?.locked))) return moved;
      if (old.locked && old.index !== el.index) return moved;
      if (el.type === "text" && el.containerId && allowed.has(el.id)) {
        const owner = afterById.get(el.containerId);
        if (!owner || owner.frameId !== el.frameId) return moved;
      }
    }
    const beforeDefects = getCoreGraphDefects(moved.elements);
    if ([...getCoreGraphDefects(elements)].some(key => !beforeDefects.has(key))) return moved;
    return { ...moved, elements: [...elements] };
  } catch { return moved; } finally { tx.destroy(); }
}

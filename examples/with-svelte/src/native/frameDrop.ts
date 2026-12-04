import {
  applyFrameDropToSelection, canMutateCoreSelection, CaptureUpdateAction,
  getCommonFrameId, isBoundToContainer, isFrameLikeElement, getCoreGraphDefects,
  isNonDeletedElement,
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

/** Prepare the same complete-selection policy for live feedback and final drop.
 * Frame roots and editing-group extraction are still deliberately excluded. */
function prepareFrameDrop(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, editorState?: AppState) {
  if (source === moved || !ids.length || ![pointer.x, pointer.y].every(Number.isFinite) ||
      source.elements.length !== moved.elements.length || editorState?.editingGroupId) return null;
  const byId = new Map(moved.elements.map(el => [el.id, el]));
  const selected = new Set(ids);
  if (byId.size !== moved.elements.length || ids.some(id => {
    const el = byId.get(id);
    return !el || el.isDeleted || el.locked || isFrameLikeElement(el) || isBoundToContainer(el);
  })) return null;

  // Without an active editing group, every outer group must be selected as
  // a complete unit. Do not silently detach a subset of a group.
  const groups = new Set(ids.flatMap(id => byId.get(id)!.groupIds.slice(-1)));
  const selectedGroupIds = Object.fromEntries([...groups].map(id => [id, true]));
  if (!canMutateCoreSelection(moved.elements, ids, selectedGroupIds)) return null;
  const allowed = new Set(ids);
  for (const el of moved.elements) {
    if (!el.isDeleted && el.type === "text" && el.containerId && selected.has(el.containerId)) allowed.add(el.id);
  }
  const state = { ...(editorState ?? getDefaultAppState()),
    selectedElementIds: Object.fromEntries(ids.map(id => [id, true])),
    selectedGroupIds, editingGroupId: null, selectedElementsAreBeingDragged: true,
  } as AppState;
  return { byId, selected, allowed, state };
}

/** A read-only snapshot view: no Scene allocation, version normalization or
 * history transaction on every pointer move. Target resolution is the same
 * original hit/occlusion rule used by creation and the eventual drop. */
function resolveFrameDropTarget(moved: SceneFile, pointer: Point,
  prepared: NonNullable<ReturnType<typeof prepareFrameDrop>>) {
  const elements = moved.elements.filter(isNonDeletedElement);
  const frames = elements.filter(el => isFrameLikeElement(el));
  if (!frames.length) return null;
  const map = new Map(elements.map(el => [el.id, el]));
  const indices = new Map(moved.elements.map((el, index) => [el.id, index]));
  const view = {
    getNonDeletedElements: () => elements,
    getNonDeletedFramesLikes: () => frames,
    getNonDeletedElementsMap: () => map,
    getElementIndex: (id: string) => indices.get(id) ?? -1,
  };
  return frameAtNativePoint(view, pointer, prepared.state,
    Object.fromEntries([...prepared.allowed].map(id => [id, true])),
    getCommonFrameId([...prepared.selected].map(id => prepared.byId.get(id)!)));
}

export function previewNativeFrameDrop(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, state: AppState): Pick<AppState, "frameToHighlight" | "selectedElementsAreBeingDragged"> {
  const inactive = { frameToHighlight: null, selectedElementsAreBeingDragged: false };
  try {
    const prepared = prepareFrameDrop(source, moved, ids, pointer, state);
    if (!prepared) return inactive;
    // A locked owning frame cannot release its child. Avoid visually suggesting
    // a transfer that final validation would reject.
    if ([...prepared.allowed].some(id => {
      const parent = prepared.byId.get(id)?.frameId;
      return parent && prepared.byId.get(parent)?.locked;
    })) return inactive;
    return {
      frameToHighlight: resolveFrameDropTarget(moved, pointer, prepared),
      selectedElementsAreBeingDragged: true,
    };
  } catch { return inactive; }
}

/** Original complete-selection drop semantics, including grouped elements and
 * attached captions. Geometry and relationships outside frame membership
 * must remain identical to the validated drag preview. */
export function reconcileNativeFrameDrop(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, editorState?: AppState): SceneFile {
  const prepared = prepareFrameDrop(source, moved, ids, pointer, editorState);
  if (!prepared) return moved;
  const { byId, allowed, state } = prepared;
  const tx = new DocumentActionTransaction(moved.elements, state);
  try {
    const core = tx.scene;
    const targetId = resolveFrameDropTarget(moved, pointer, prepared)?.id;
    const target = targetId ? core.getNonDeletedElement(targetId) : null;
    if (targetId && (!target || !isFrameLikeElement(target))) return moved;
    const frame = target && isFrameLikeElement(target) ? target : null;
    applyFrameDropToSelection(core, { ...state, frameToHighlight: frame }, frame);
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

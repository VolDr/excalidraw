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
  const { frameId, groupIds, index, version, versionNonce, updated, ...rest } = el;
  return JSON.stringify(rest);
};

/** Complete selection within the active scope, including nested child
 * groups. Frame roots are still deliberately excluded. */
function prepareFrameDrop(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, editorState?: AppState) {
  if (source === moved || !ids.length || ![pointer.x, pointer.y].every(Number.isFinite) ||
      source.elements.length !== moved.elements.length) return null;
  const byId = new Map(moved.elements.map(el => [el.id, el]));
  const selected = new Set(ids);
  if (byId.size !== moved.elements.length || ids.some(id => {
    const el = byId.get(id);
    return !el || el.isDeleted || el.locked || isFrameLikeElement(el) || isBoundToContainer(el);
  })) return null;

  const editingGroupId = editorState?.editingGroupId ?? null;
  if (editingGroupId && ids.some(id => !byId.get(id)!.groupIds.includes(editingGroupId))) return null;
  // Within the edited group the immediate child group is atomic. Outside
  // group editing the outermost group is atomic.
  const groups = new Set(ids.flatMap(id => {
    const ancestry = byId.get(id)!.groupIds;
    const scope = editingGroupId ? ancestry.indexOf(editingGroupId) : ancestry.length;
    return scope > 0 ? [ancestry[scope - 1]] : [];
  }));
  const selectedGroupIds = Object.fromEntries([...groups].map(id => [id, true]));
  if (!canMutateCoreSelection(moved.elements, ids, selectedGroupIds)) return null;
  const allowed = new Set(ids);
  for (const el of moved.elements) {
    if (!el.isDeleted && el.type === "text" && el.containerId && selected.has(el.containerId)) allowed.add(el.id);
  }
  const state = { ...(editorState ?? getDefaultAppState()),
    selectedElementIds: Object.fromEntries(ids.map(id => [id, true])),
    selectedGroupIds, editingGroupId, selectedElementsAreBeingDragged: true,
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
export function reconcileNativeFrameDropWithState(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, editorState?: AppState):
  { scene: SceneFile; editingGroupId: AppState["editingGroupId"] } {
  const unchanged = { scene: moved, editingGroupId: editorState?.editingGroupId ?? null };
  const prepared = prepareFrameDrop(source, moved, ids, pointer, editorState);
  if (!prepared) return unchanged;
  const { byId, allowed, state } = prepared;
  const tx = new DocumentActionTransaction(moved.elements, state);
  try {
    const core = tx.scene;
    const targetId = resolveFrameDropTarget(moved, pointer, prepared)?.id;
    const target = targetId ? core.getNonDeletedElement(targetId) : null;
    if (targetId && (!target || !isFrameLikeElement(target))) return unchanged;
    const frame = target && isFrameLikeElement(target) ? target : null;
    const editingGroupId = applyFrameDropToSelection(core, { ...state, frameToHighlight: frame }, frame);
    const elements = tx.adopt("finalize", {
      elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    if (elements === moved.elements) return unchanged;
    const afterById = new Map(elements.map(el => [el.id, el]));
    const affectedGroups = new Set<string>();
    if (state.editingGroupId && editingGroupId === null) {
      for (const id of allowed) {
        const old = byId.get(id);
        const next = afterById.get(id);
        if (!old || !next) continue;
        const scope = old.groupIds.indexOf(state.editingGroupId);
        if (scope >= 0 && !next.groupIds.includes(state.editingGroupId)) {
          old.groupIds.slice(scope).forEach(group => affectedGroups.add(group));
        }
      }
    }
    const survivingRoots = new Map<string, number>();
    for (const el of elements) {
      if (el.isDeleted || isBoundToContainer(el)) continue;
      for (const group of el.groupIds) survivingRoots.set(group, (survivingRoots.get(group) ?? 0) + 1);
    }
    for (const el of elements) {
      const old = byId.get(el.id);
      if (!old || stable(old) !== stable(el) || (old.frameId !== el.frameId && !allowed.has(el.id))) return unchanged;
      if (old.frameId !== el.frameId && ((old.frameId && byId.get(old.frameId)?.locked) ||
          (el.frameId && byId.get(el.frameId)?.locked))) return unchanged;
      if (old.locked && old.index !== el.index) return unchanged;
      if (JSON.stringify(old.groupIds) !== JSON.stringify(el.groupIds)) {
        if (old.isDeleted || old.locked || !state.editingGroupId || editingGroupId !== null) return unchanged;
        const scope = old.groupIds.indexOf(state.editingGroupId);
        const detached = allowed.has(el.id) && scope >= 0 && !el.groupIds.includes(state.editingGroupId);
        const retained = detached ? old.groupIds.slice(0, scope) : old.groupIds;
        const expected = retained.filter(group => !affectedGroups.has(group) || (survivingRoots.get(group) ?? 0) >= 2);
        if (JSON.stringify(expected) !== JSON.stringify(el.groupIds)) return unchanged;
      }
      if (el.type === "text" && el.containerId && allowed.has(el.id)) {
        const owner = afterById.get(el.containerId);
        if (!owner || owner.frameId !== el.frameId) return unchanged;
        const priorOwner = byId.get(el.containerId);
        if (priorOwner && JSON.stringify(priorOwner.groupIds) === JSON.stringify(old.groupIds) &&
            JSON.stringify(owner.groupIds) !== JSON.stringify(el.groupIds)) return unchanged;
      }
    }
    const beforeDefects = getCoreGraphDefects(moved.elements);
    if ([...getCoreGraphDefects(elements)].some(key => !beforeDefects.has(key))) return unchanged;
    return { scene: { ...moved, elements: [...elements] }, editingGroupId };
  } catch { return unchanged; } finally { tx.destroy(); }
}

export function reconcileNativeFrameDrop(source: SceneFile, moved: SceneFile,
  ids: readonly string[], pointer: Point, editorState?: AppState): SceneFile {
  return reconcileNativeFrameDropWithState(source, moved, ids, pointer, editorState).scene;
}

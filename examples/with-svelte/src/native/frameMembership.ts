import {
  addElementsToFrame, getElementsInResizingFrame, removeElementsFromFrame,
  isBoundToContainer, isFrameLikeElement, CaptureUpdateAction, finalizeResizeFrameMembership,
} from "@excalidraw/element";
import { DocumentActionTransaction, getDefaultAppState } from "@excalidraw/excalidraw/headless";
import type { ExcalidrawElement } from "@excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { SceneFile } from "./scene";

const stable = (el: ExcalidrawElement) => {
  const { frameId, index, version, versionNonce, updated, ...rest } = el;
  return JSON.stringify(rest);
};

/** Original membership solver, with atomic complete-group/caption transfer.
 * Geometry and bindings are already validated by the transform transaction. */
export function reconcileNativeResizedFrameMembership(
  source: SceneFile, resized: SceneFile, frameId: string, editorState?: AppState,
): SceneFile {
  if (resized === source || source.elements.length !== resized.elements.length) return source;
  const before = source.elements.find(el => el.id === frameId);
  const after = resized.elements.find(el => el.id === frameId);
  if (!before || !after || !isFrameLikeElement(before) || !isFrameLikeElement(after) ||
      before.isDeleted || after.isDeleted || after.locked || before.frameId !== after.frameId) return source;
  const state = { ...(editorState ?? getDefaultAppState()), editingGroupId: null,
    selectedElementIds: { [frameId]: true }, selectedGroupIds: {} } as AppState;
  const tx = new DocumentActionTransaction(resized.elements, state);
  try {
    const core = tx.scene;
    const frame = core.getNonDeletedElement(frameId);
    if (!frame || !isFrameLikeElement(frame)) return source;
    const live = core.getNonDeletedElements();
    const map = core.getNonDeletedElementsMap();
    const candidates = getElementsInResizingFrame(live, frame, state, map)
      .filter(el => !el.isDeleted && el.id !== frameId && !isBoundToContainer(el) &&
        (!isFrameLikeElement(el) || el.frameId === frameId));
    const desired = new Set(candidates.map(el => el.id));
    const old = live.filter(el => el.frameId === frameId && !isBoundToContainer(el));
    // Preserve imported nested frame ownership; resizing is not reparenting.
    for (const el of old) if (isFrameLikeElement(el)) desired.add(el.id);
    const removing = old.filter(el => !desired.has(el.id));
    const adding = candidates.filter(el => el.frameId !== frameId);
    const changed = [...removing, ...adding];
    if (!changed.length) return resized;
    if (changed.some(el => el.locked || isFrameLikeElement(el) ||
        (el.frameId !== null && el.frameId !== frameId))) return source;
    const changedIds = new Set(changed.map(el => el.id));
    const groups = new Set(changed.flatMap(el => el.groupIds));
    for (const group of groups) {
      const members = live.filter(el => el.groupIds.includes(group) && !isBoundToContainer(el));
      if (members.some(el => desired.has(el.id)) && members.some(el => !desired.has(el.id))) return source;
    }
    const allowed = new Set(changedIds);
    for (const el of live) {
      if (!isBoundToContainer(el) || !changedIds.has(el.containerId)) continue;
      const owner = map.get(el.containerId);
      if (el.locked || !owner || owner.frameId !== el.frameId ||
          owner.boundElements?.filter(ref => ref.type === "text" && ref.id === el.id).length !== 1) return source;
      allowed.add(el.id);
    }
    removeElementsFromFrame(new Set(removing), map);
    const merged = addElementsToFrame([...core.getElementsIncludingDeleted()], adding, frame);
    const adopted = tx.adopt("finalize", {
      elements: merged, captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    const originals = new Map(resized.elements.map(el => [el.id, el]));
    const final = new Map(adopted.map(el => [el.id, el]));
    for (const el of adopted) {
      const prior = originals.get(el.id);
      if (!prior || stable(prior) !== stable(el) ||
          ((prior.locked || prior.isDeleted) && prior.index !== el.index)) return source;
      if (prior.frameId !== el.frameId && !allowed.has(el.id)) return source;
      if (allowed.has(el.id)) {
        const ownerId = isBoundToContainer(el) ? el.containerId : el.id;
        const expected = desired.has(ownerId) ? frameId : null;
        if (el.frameId !== expected || (ownerId !== el.id && final.get(ownerId)?.frameId !== expected)) return source;
      }
    }
    return adopted === resized.elements ? resized : { ...resized, elements: [...adopted] };
  } catch { return source; } finally { tx.destroy(); }
}


/** Live resize finalization: the same pointer-up handler as React.
 * The existing document transaction protects the immutable preview and
 * retains document metadata. No independent membership calculation. */
export function finalizeNativeResizeMembership(
  resized: SceneFile, ids: readonly string[], editorState: AppState,
): SceneFile {
  if (!ids.length || !resized.elements.some(el => !el.isDeleted && isFrameLikeElement(el))) return resized;
  const state = {
    ...editorState,
    selectedElementIds: Object.fromEntries(ids.map(id => [id, true] as const)),
  };
  const tx = new DocumentActionTransaction(resized.elements, state);
  try {
    finalizeResizeFrameMembership(tx.scene, state);
    const elements = tx.adopt("finalize", {
      elements: tx.scene.getElementsIncludingDeleted(),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    return elements === resized.elements ? resized : { ...resized, elements: [...elements] };
  } catch {
    // The geometry preview is already validated. Do not lose that resize
    // because an imported relationship could not be adopted atomically.
    return resized;
  } finally { tx.destroy(); }
}

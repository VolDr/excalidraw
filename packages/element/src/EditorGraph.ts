import { validateElbowPoints } from "./elbowArrow";
import { isFrameLikeElement, isBoundToContainer, isBindableElement } from "./typeChecks";
import { isNonDeletedElement } from ".";
import type { ExcalidrawElement, NonDeletedExcalidrawElement } from "./types";

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

const finite = (element: ExcalidrawElement): boolean =>
  [element.x, element.y, element.width, element.height, element.angle]
    .every(Number.isFinite) &&
  (element.type !== "arrow" && element.type !== "line" && element.type !== "freedraw" ||
    element.points.every((point) =>
      point.length === 2 && point.every(Number.isFinite)
    ));

/**
 * Existing imported files can have missing reciprocal references. React
 * normally attempts to restore these during import. Preserve any existing
 * anomalies but never introduce NEW broken references as a side effect of
 * a native edit. This is a graph invariant, not a per-tool whitelist.
 */
export const getCoreGraphDefects = (
  elements: readonly ExcalidrawElement[],
): ReadonlySet<string> => {
  const defects = new Set<string>();
  // Tombstones also reserve IDs, otherwise a later reconciliation can
  // silently collapse a live element and its deleted predecessor.
  const seenIds = new Set<string>();
  for (const element of elements) {
    if (seenIds.has(element.id)) defects.add(`duplicate-id:${element.id}`);
    seenIds.add(element.id);
  }
  const byId = new Map(elements.filter((el) => !el.isDeleted)
    .map((el) => [el.id, el]));

  for (const element of byId.values()) {
    if (element.type === "line" && element.polygon) {
      const first = element.points[0], last = element.points.at(-1);
      if (element.points.length < 4 || !first || !last || first[0] !== last[0] || first[1] !== last[1]) {
        defects.add(`polygon-closure:${element.id}`);
      }
    }
    if (element.frameId) {
      const frame = byId.get(element.frameId);
      if (!frame || (frame.type !== "frame" && frame.type !== "magicframe")) {
        defects.add(`frame:${element.id}:${element.frameId}`);
      }
    }
    if (element.type === "arrow") {
      for (const end of ["start", "end"] as const) {
        const binding = element[end === "start" ? "startBinding" : "endBinding"];
        if (!binding) continue;
        const target = byId.get(binding.elementId);
        if (
          !isBindableElement(target) ||
          !target.boundElements?.some((ref) =>
            ref.type === "arrow" && ref.id === element.id
          )
        ) {
          defects.add(`arrow:${element.id}:${end}:${binding.elementId}`);
        }
        if (!Array.isArray(binding.fixedPoint) || binding.fixedPoint.length !== 2 ||
            !binding.fixedPoint.every(Number.isFinite) ||
            !["inside", "orbit"].includes(binding.mode)) {
          defects.add(`arrow-binding-data:${element.id}:${end}`);
        }
      }
    }
    if (element.type === "text" && element.containerId) {
      const owner = byId.get(element.containerId);
      if (!owner?.boundElements?.some((ref) =>
        ref.type === "text" && ref.id === element.id
      )) {
        defects.add(`caption:${element.id}:${element.containerId}`);
      }
      if (owner && owner.frameId !== element.frameId) defects.add(`caption-frame:${element.id}:${owner.id}`);
      if (owner && !same(owner.groupIds, element.groupIds)) defects.add(`caption-group:${element.id}:${owner.id}`);
    }
    const refIds = new Set<string>();
    for (const ref of element.boundElements ?? []) {
      if (refIds.has(ref.id)) {
        defects.add(`duplicate:${element.id}:${ref.id}`);
      }
      refIds.add(ref.id);
      const target = byId.get(ref.id);
      if (ref.type === "arrow" && (
        target?.type !== "arrow" ||
        target.startBinding?.elementId !== element.id &&
        target.endBinding?.elementId !== element.id
      )) {
        defects.add(`reverse-arrow:${element.id}:${ref.id}`);
      } else if (ref.type === "text" && (
        target?.type !== "text" ||
        target.containerId !== element.id
      )) {
        defects.add(`reverse-text:${element.id}:${ref.id}`);
      }
    }
  }
  // Frame membership must be acyclic. Walk each chain only once, keeping
  // defect keys stable for existing imported cycles even when reordered.
  const visited = new Set<string>();
  for (const element of byId.values()) {
    const path: string[] = [];
    const positions = new Map<string, number>();
    let current: ExcalidrawElement | undefined = element;
    while (current && !visited.has(current.id)) {
      const start = positions.get(current.id);
      if (start !== undefined) {
        for (const id of path.slice(start)) {
          defects.add(`frame-cycle:${id}:${byId.get(id)?.frameId}`);
        }
        break;
      }
      positions.set(current.id, path.length);
      path.push(current.id);
      current = current.frameId ? byId.get(current.frameId) : undefined;
    }
    for (const id of path) visited.add(id);
  }
  return defects;
};

/**
 * Accept an original Excalidraw core operation, including graphs imported
 * with elbows, frames and unusual bindings, if it retains element identity,
 * does not change immutable grouping metadata and does not worsen any
 * reciprocal-reference defects already present in the source file.
 *
 * No arrow/shape type is specially authorized or prohibited here.
 */
export const isCoreGraphTransitionValid = (
  before: readonly ExcalidrawElement[],
  after: readonly ExcalidrawElement[],
): boolean => {
  if (before.length !== after.length) return false;
  const prior = getCoreGraphDefects(before);
  const result = getCoreGraphDefects(after);
  if ([...result].some((defect) => !prior.has(defect))) return false;

  for (let i = 0; i < before.length; i++) {
    const old = before[i];
    const updated = after[i];
    if (old === updated) continue;
    if (!updated || old.id !== updated.id ||
        old.type !== updated.type ||
        old.index !== updated.index ||
        old.isDeleted !== updated.isDeleted ||
        old.locked !== updated.locked ||
        old.frameId !== updated.frameId ||
        !same(old.groupIds, updated.groupIds) ||
        !same(old.customData, updated.customData)) return false;
    if (same(old, updated)) continue;
    if (old.locked || !finite(updated)) return false;
    if (
      old.type === "arrow" && updated.type === "arrow" &&
      old.elbowed && updated.elbowed &&
      validateElbowPoints(old.points) &&
      !validateElbowPoints(updated.points)
    ) return false;
  }
  return true;
};


/** Resolve the selected groups and implicit frame/caption descendants once.
 * The action solver still owns actual mutations; this preflight prevents a
 * partial or locked selection from becoming a duplicate/delete operation. */
export function canMutateCoreSelection(
  elements: readonly ExcalidrawElement[],
  selectedIds: readonly string[],
  selectedGroupIds: Readonly<Record<string, boolean>>,
): boolean {
  const live = elements.filter(el => !el.isDeleted);
  const byId = new Map(live.map(el => [el.id, el]));
  const selected = new Set(selectedIds);
  if (!selected.size || selected.size !== selectedIds.length || byId.size !== live.length) return false;
  const isCaption = (el: ExcalidrawElement) => el.type === "text" && !!el.containerId;
  if (selectedIds.some(id => { const el = byId.get(id); return !el || el.locked || isCaption(el); })) return false;
  const children = new Map<string, string[]>();
  const addChild = (owner: string, id: string) => {
    const list = children.get(owner);
    if (list) list.push(id); else children.set(owner, [id]);
  };
  for (const el of live) {
    if (el.frameId) addChild(el.frameId, el.id);
    if (el.type === "text" && el.containerId) addChild(el.containerId, el.id);
    if (el.groupIds.some(id => selectedGroupIds[id])) {
      if (!isCaption(el) && !selected.has(el.id)) return false;
      selected.add(el.id);
    }
  }
  const pending = [...selected];
  for (let i = 0; i < pending.length; i++) {
    const id = pending[i];
    if (byId.get(id)?.locked) return false;
    for (const child of children.get(id) ?? []) if (!selected.has(child)) {
      selected.add(child); pending.push(child);
    }
  }
  return true;
}

/** Resolve complete logical roots in the active group scope. External arrow
 * links, captions, nested groups and frame membership are not selection
 * eligibility restrictions. The original action still decides its operation
 * and validates the resulting graph before adoption. */
export function resolveCoreMutationSelection(
  elements: readonly ExcalidrawElement[],
  selectedIds: readonly string[],
  editingGroupId: string | null = null,
): { roots: NonDeletedExcalidrawElement[]; selectedGroupIds: Record<string, boolean> } | null {
  const ids = new Set(selectedIds);
  if (!ids.size || ids.size !== selectedIds.length ||
      new Set(elements.map(el => el.id)).size !== elements.length) return null;
  const live = elements.filter(isNonDeletedElement);
  const byId = new Map(live.map(el => [el.id, el]));
  const roots = live.filter(el => ids.has(el.id));
  if (roots.length !== ids.size || roots.some(el => el.locked || isBoundToContainer(el))) return null;
  const selectedGroupIds: Record<string, boolean> = Object.create(null);
  for (const root of roots) {
    const ancestry = root.groupIds;
    if (new Set(ancestry).size !== ancestry.length) return null;
    const scope = editingGroupId ? ancestry.indexOf(editingGroupId) : ancestry.length;
    if (scope < 0) return null;
    if (scope > 0) selectedGroupIds[ancestry[scope - 1]] = true;
  }
  // Imported group members must agree about the selected group's ancestry.
  for (const groupId of Object.keys(selectedGroupIds)) {
    const members = live.filter(el => el.groupIds.includes(groupId));
    if (members.filter(el => !isBoundToContainer(el)).length < 2) return null;
    const outer = members[0].groupIds.slice(members[0].groupIds.indexOf(groupId) + 1);
    if (members.some(el => new Set(el.groupIds).size !== el.groupIds.length ||
        !same(outer, el.groupIds.slice(el.groupIds.indexOf(groupId) + 1)))) return null;
  }
  if (!canMutateCoreSelection(elements, selectedIds, selectedGroupIds)) return null;
  // Frame children are implicit members of geometry actions; selecting both
  // a frame and one of its descendants does not produce two logical roots.
  const logical = roots.filter(root => {
    const visited = new Set([root.id]);
    let owner = root.frameId;
    while (owner) {
      if (visited.has(owner)) return true;
      visited.add(owner);
      const frame = byId.get(owner);
      if (!frame || !isFrameLikeElement(frame)) break;
      if (ids.has(owner)) return false;
      owner = frame.frameId;
    }
    return true;
  });
  return { roots: logical, selectedGroupIds };
}

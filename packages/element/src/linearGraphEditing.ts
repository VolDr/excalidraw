import { pointFrom, type GlobalPoint } from "@excalidraw/math";
import { LinearElementEditor } from "./linearElementEditor";
import { isBindableElement, isLinearElement, isElbowArrow } from "./typeChecks";
import { handleBindTextResize } from "./textElement";
import { bindOrUnbindBindingElement } from "./binding";
import type { AppState, NullableGridSize } from "../../excalidraw/types";
import type { Scene } from "./Scene";
import type { ExcalidrawElement, ExcalidrawLinearElement } from "./types";

/** Ordinary line/arrow topology is independent of group/frame membership.
 * Only well-formed reciprocal relationships are eligible. Elbows use their
 * own routing editor, and a bound endpoint must use the binding solver. */
export function canEditCoreLinearGraph<T extends ExcalidrawElement>(
  elements: readonly ExcalidrawElement[], element: T,
): element is T & ExcalidrawLinearElement {
  if (!isLinearElement(element) || isElbowArrow(element) || element.isDeleted || element.locked ||
      element.points.length < 2 || element.points.length > 128 ||
      ![element.x, element.y, element.width, element.height, element.angle].every(Number.isFinite) ||
      element.width < 0 || element.height < 0 ||
      !element.points.every(p => p.length === 2 && p.every(Number.isFinite))) return false;
  if (element.type === "arrow" && "fixedSegments" in element && element.fixedSegments != null) return false;
  if (element.type === "line" && element.polygon) {
    const first = element.points[0], last = element.points.at(-1)!;
    if (element.points.length < 4 || first[0] !== last[0] || first[1] !== last[1]) return false;
  }
  const live = elements.filter(el => !el.isDeleted);
  const byId = new Map(live.map(el => [el.id, el]));
  if (byId.size !== live.length) return false;
  if (element.type === "line" && (element.startBinding || element.endBinding)) return false;
  const refs = element.boundElements ?? [];
  if (refs.length > 1 || refs.some(ref => ref.type !== "text")) return false;
  const captions = live.filter(el => el.type === "text" && el.containerId === element.id);
  if (captions.length !== refs.length) return false;
  if (captions.length) {
    const text = captions[0];
    if (text.type !== "text" || text.id !== refs[0].id || text.locked || text.boundElements?.length ||
        text.frameId !== element.frameId || text.groupIds.length !== element.groupIds.length ||
        text.groupIds.some((id, i) => id !== element.groupIds[i])) return false;
  }
  const targets = new Set<string>();
  if (element.type === "arrow") {
    for (const binding of [element.startBinding, element.endBinding]) {
      if (!binding) continue;
      const target = byId.get(binding.elementId);
      if (!isBindableElement(target) || !binding.fixedPoint || !["inside", "orbit"].includes(binding.mode) ||
          binding.fixedPoint.length !== 2 || !binding.fixedPoint.every(Number.isFinite) ||
          target.boundElements?.filter(ref => ref.type === "arrow" && ref.id === element.id).length !== 1) return false;
      targets.add(target.id);
    }
  }
  return !live.some(el => el.id !== element.id &&
    el.boundElements?.some(ref => ref.id === element.id && (ref.type !== "arrow" || !targets.has(el.id))));
}

export function canEditCoreLinearIndices(element: ExcalidrawLinearElement, indices: readonly number[]) {
  return indices.length > 0 && indices.every(i => Number.isInteger(i) && i >= 0 && i < element.points.length &&
    !(element.type === "arrow" && ((i === 0 && element.startBinding) ||
      (i === element.points.length - 1 && element.endBinding))));
}

type Point = { x: number; y: number };
export type CoreLinearEdit =
  | { kind: "move"; targets: ReadonlyMap<number, Point> }
  | { kind: "endpoint"; index: number; target: Point; pointer: Point; bindingEnabled: boolean; angleLocked: boolean; altKey: boolean; gridSize: NullableGridSize }
  | { kind: "insert"; segment: number }
  | { kind: "remove"; index: number };

/** Mutate an isolated core Scene. The caller adopts only validated changes.
 * Preserve every other world-space vertex and both existing binding records. */
export function editCoreLinearGraph(scene: Scene, id: string, edit: CoreLinearEdit, state: AppState): boolean {
  const element = scene.getNonDeletedElement(id);
  if (!element || !canEditCoreLinearGraph(scene.getElementsIncludingDeleted(), element)) return false;
  const map = scene.getNonDeletedElementsMap();
  const before = LinearElementEditor.getPointsGlobalCoordinates(element, map);
  if (!before.every(p => p.every(Number.isFinite))) return false;
  if (Math.abs(element.points[0][0]) > 1e-8 || Math.abs(element.points[0][1]) > 1e-8) {
    scene.mutateElement(element, LinearElementEditor.getNormalizeElementPointsAndCoords(element));
    const normalized = LinearElementEditor.getPointsGlobalCoordinates(element, map);
    if (normalized.length !== before.length || normalized.some((p,i) => !p.every(Number.isFinite) || Math.hypot(p[0]-before[i][0],p[1]-before[i][1]) > 0.01)) return false;
  }
  const start = JSON.stringify(element.startBinding), end = JSON.stringify(element.endBinding);
  let expected: readonly GlobalPoint[] = before;
  if (edit.kind === "endpoint") {
    if (element.type !== "arrow" || (edit.index !== 0 && edit.index !== before.length - 1) ||
        ![edit.target.x, edit.target.y, edit.pointer.x, edit.pointer.y].every(Number.isFinite)) return false;
    const point = LinearElementEditor.createPointAt(element, map, edit.target.x, edit.target.y, null);
    LinearElementEditor.movePoints(element, scene, new Map([[edit.index, { point }]]));
    const local = element.points[edit.index];
    const bindingState = { ...state, isBindingEnabled: edit.bindingEnabled };
    bindOrUnbindBindingElement(element, new Map([[edit.index, { point: local }]]),
      edit.pointer.x, edit.pointer.y, scene, bindingState, {
        angleLocked: edit.angleLocked, altKey: edit.altKey, gridSize: edit.gridSize,
      });
    if (element.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(element, scene, false);
    const after = LinearElementEditor.getPointsGlobalCoordinates(element, scene.getNonDeletedElementsMap());
    // Orbit snapping can move either endpoint; interior vertices must not drift.
    return canEditCoreLinearGraph(scene.getElementsIncludingDeleted(), element) &&
      after.length === before.length && after.every((p,i) => p.every(Number.isFinite) &&
        (i === 0 || i === after.length - 1 || Math.hypot(p[0]-before[i][0],p[1]-before[i][1]) < 0.01));
  }
  if (edit.kind === "move") {
    if (!canEditCoreLinearIndices(element, [...edit.targets.keys()]) ||
        [...edit.targets.values()].some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
    const targets = new Map(edit.targets);
    if (element.type === "line" && element.polygon) {
      const last = element.points.length - 1;
      const closure = targets.get(0) ?? targets.get(last);
      if (closure) { targets.set(0, closure); targets.set(last, closure); }
    }
    expected = before.map((p, i) => {
      const target = targets.get(i);
      return target ? pointFrom<GlobalPoint>(target.x, target.y) : p;
    });
    if (expected.every((p,i) => Math.hypot(p[0]-before[i][0],p[1]-before[i][1]) < 1e-8)) return false;
    LinearElementEditor.movePoints(element, scene, new Map([...targets].map(([i,p]) => [i, {
      point: LinearElementEditor.createPointAt(element, map, p.x, p.y, null),
    }])));
  } else if (edit.kind === "insert") {
    if (!Number.isInteger(edit.segment) || edit.segment < 0 || edit.segment >= before.length - 1 || before.length >= 128) return false;
    const middle = LinearElementEditor.getSegmentMidPoint(element, edit.segment + 1, map);
    expected = [...before.slice(0, edit.segment + 1), middle, ...before.slice(edit.segment + 1)];
    LinearElementEditor.insertPointAtSegment(element, scene, edit.segment + 1, middle, null);
  } else {
    if (!Number.isInteger(edit.index) || edit.index <= 0 || edit.index >= before.length - 1 ||
        before.length <= (element.type === "line" && element.polygon ? 4 : 2)) return false;
    expected = before.filter((_,i) => i !== edit.index);
    LinearElementEditor.deletePoints(element, { scene, state: { selectedLinearElement: null } } as Parameters<typeof LinearElementEditor.deletePoints>[1], [edit.index]);
  }
  if (element.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(element, scene, false);
  const after = LinearElementEditor.getPointsGlobalCoordinates(element, scene.getNonDeletedElementsMap());
  return JSON.stringify(element.startBinding) === start && JSON.stringify(element.endBinding) === end &&
    after.length === expected.length && after.every((p,i) => p.every(Number.isFinite) &&
      Math.hypot(p[0]-expected[i][0],p[1]-expected[i][1]) < 0.01);
}

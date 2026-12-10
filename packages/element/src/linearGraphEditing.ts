import { pointFrom, type GlobalPoint } from "@excalidraw/math";
import { LinearElementEditor } from "./linearElementEditor";
import { isBindableElement, isLinearElement, isElbowArrow } from "./typeChecks";
import { getBoundTextElement, handleBindTextResize } from "./textElement";
import { bindOrUnbindBindingElement, unbindBindingElement, bindBindingElement, updateBoundPoint } from "./binding";
import { getHoveredElementForBinding } from "./collision";
import { validateElbowPoints } from "./elbowArrow";
import { handleFocusPointDrag, handleFocusPointPointerUp } from "./arrows/focus";
import type { AppState, NullableGridSize } from "../../excalidraw/types";
import type { Scene } from "./Scene";
import type { ExcalidrawElement, ExcalidrawLinearElement, ExcalidrawElbowArrowElement, NonDeleted } from "./types";

/** Ordinary line/arrow topology is independent of group/frame membership.
 * Only well-formed reciprocal relationships are eligible. Elbows use their
 * own routing editor, and a bound endpoint must use the binding solver. */
export function canEditCoreLinearGraph<T extends ExcalidrawElement>(
  elements: readonly ExcalidrawElement[], element: T,
): element is T & ExcalidrawLinearElement {
  if (!isLinearElement(element) || isElbowArrow(element) || element.isDeleted || element.locked ||
      element.points.length < 2 ||
      ![element.x, element.y, element.width, element.height, element.angle].every(Number.isFinite) ||
      element.width < 0 || element.height < 0 ||
      !element.points.every(p => p.length === 2 && p.every(Number.isFinite))) return false;
  if (element.type === "arrow" && "fixedSegments" in element && element.fixedSegments != null) return false;
  if (element.type === "line" && element.polygon) {
    const first = element.points[0], last = element.points.at(-1)!;
    if (element.points.length < 4 || first[0] !== last[0] || first[1] !== last[1]) return false;
  }
  return hasReciprocalLinearGraph(elements, element);
}

function hasReciprocalLinearGraph(elements: readonly ExcalidrawElement[], element: ExcalidrawLinearElement): boolean {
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

/** Orthogonal routes use the original router, not ordinary vertex geometry.
 * Group/frame membership is not itself a reason to reject an elbow. */
export function canEditCoreElbowGraph<T extends ExcalidrawElement>(
  elements: readonly ExcalidrawElement[], element: T,
): element is T & ExcalidrawElbowArrowElement {
  if (!isElbowArrow(element) || element.isDeleted || element.locked || element.angle !== 0 ||
      element.points.length < 2 ||
      ![element.x, element.y, element.width, element.height].every(Number.isFinite) ||
      element.width < 0 || element.height < 0 ||
      !element.points.every(p => p.length === 2 && p.every(Number.isFinite)) ||
      !validateElbowPoints(element.points)) return false;
  const fixed = element.fixedSegments ?? [];
  if (!Array.isArray(fixed) || new Set(fixed.map(s => s.index)).size !== fixed.length ||
      fixed.some(s => !Number.isInteger(s.index) || s.index <= 0 || s.index >= element.points.length ||
        s.start.length !== 2 || s.end.length !== 2 || !s.start.every(Number.isFinite) || !s.end.every(Number.isFinite) ||
        (s.start[0] !== s.end[0] && s.start[1] !== s.end[1]))) return false;
  return hasReciprocalLinearGraph(elements, element);
}

export function canDragCoreLinearIndices(element: ExcalidrawLinearElement, indices: readonly number[]) {
  return indices.length > 0 && new Set(indices).size === indices.length && indices.every(i => Number.isInteger(i) && i >= 0 && i < element.points.length);
}

export function canEditCoreLinearIndices(element: ExcalidrawLinearElement, indices: readonly number[]) {
  return canDragCoreLinearIndices(element, indices) && indices.every(i =>
    !(element.type === "arrow" && ((i === 0 && element.startBinding) ||
      (i === element.points.length - 1 && element.endBinding))));
}

/** Closure aliases are a single polygon vertex, not two editable nodes. */
export function getCoreLinearVertexSelection(element: ExcalidrawLinearElement, indices: readonly number[]) {
  if (!canDragCoreLinearIndices(element, indices) || isElbowArrow(element)) return null;
  const polygon = element.type === "line" && element.polygon;
  const count = element.points.length - (polygon ? 1 : 0);
  const selected = new Set(indices.map(i => polygon && i === count ? 0 : i));
  return { selected, count, minimum: polygon ? 3 : 2, all: selected.size === count };
}

export function canDeleteCoreLinearVertices(element: ExcalidrawLinearElement, indices: readonly number[]): boolean {
  const selection = getCoreLinearVertexSelection(element, indices);
  return !!selection && (selection.all || selection.count - selection.selected.size >= selection.minimum);
}

/** Reroute the orbit endpoints after the adjacent path topology changes,
 * using exactly the original binding geometry, not an independent solver. */
export function refreshCoreLinearBindings(scene: Scene, element: NonDeleted<ExcalidrawLinearElement>) {
  if (element.type === "arrow" && !element.elbowed) {
    const map = scene.getNonDeletedElementsMap();
    const updates = new Map<number, { point: NonNullable<ReturnType<typeof updateBoundPoint>> }>();
    for (const [field, index] of [["startBinding", 0], ["endBinding", element.points.length - 1]] as const) {
      const binding = element[field];
      const target = binding ? map.get(binding.elementId) : null;
      if (binding?.mode !== "orbit" || !isBindableElement(target)) continue;
      const point = updateBoundPoint(element, field, binding, target, map);
      if (point) updates.set(index, { point });
    }
    if (updates.size) LinearElementEditor.movePoints(element, scene, updates);
  }
  if (element.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(element, scene, false);
}

type Point = { x: number; y: number };
export type CoreLinearEdit =
  | { kind: "move"; targets: ReadonlyMap<number, Point> }
  | { kind: "label-drag"; pointer: Point; pointerOffset: Point }
  | { kind: "focus-drag"; end: "start" | "end"; pointer: Point; pointerOffset: Point; bindingEnabled: boolean; inside: boolean; gridSize: NullableGridSize }
  | { kind: "arrow-drag"; targets: ReadonlyMap<number, Point>; pointer: Point; bindingEnabled: boolean; angleLocked: boolean; altKey: boolean; gridSize: NullableGridSize }
  | { kind: "elbow-segment"; index: number; pointer: Point | null }
  | { kind: "elbow-endpoint"; end: "start" | "end"; pointer: Point; bindingEnabled: boolean; midpoint: boolean }
  | { kind: "insert"; segment: number }
  | { kind: "remove"; index: number };

/** Mutate an isolated core Scene. The caller adopts only validated changes.
 * Preserve every other world-space vertex and both existing binding records. */
export function editCoreLinearGraph(scene: Scene, id: string, edit: CoreLinearEdit, state: AppState): boolean {
  const element = scene.getNonDeletedElement(id);
  if (!element) return false;
  if (edit.kind === "label-drag") {
    if (element.type !== "arrow" ||
        !(isElbowArrow(element) ? canEditCoreElbowGraph(scene.getElementsIncludingDeleted(), element) :
          canEditCoreLinearGraph(scene.getElementsIncludingDeleted(), element)) ||
        ![edit.pointer.x, edit.pointer.y, edit.pointerOffset.x, edit.pointerOffset.y].every(Number.isFinite)) return false;
    const map = scene.getNonDeletedElementsMap();
    const label = getBoundTextElement(element, map);
    if (!label || label.locked) return false;
    const before = JSON.stringify(element);
    const editor = { ...new LinearElementEditor(element, map), pointerOffset: edit.pointerOffset };
    const updated = LinearElementEditor.handleBoundTextDragging(editor, scene, edit.pointer.x, edit.pointer.y);
    return !!updated && JSON.stringify(element) === before &&
      typeof label.labelPosition === "number" && Number.isFinite(label.labelPosition) &&
      label.labelPosition >= 0 && label.labelPosition <= 1;
  }
  if (edit.kind === "elbow-segment" || edit.kind === "elbow-endpoint") {
    return canEditCoreElbowGraph(scene.getElementsIncludingDeleted(), element) && editCoreElbowGraph(scene, element, edit, state);
  }
  if (!canEditCoreLinearGraph(scene.getElementsIncludingDeleted(), element)) return false;
  const map = scene.getNonDeletedElementsMap();
  const before = LinearElementEditor.getPointsGlobalCoordinates(element, map);
  if (!before.every(p => p.every(Number.isFinite))) return false;
  if (Math.abs(element.points[0][0]) > 1e-8 || Math.abs(element.points[0][1]) > 1e-8) {
    scene.mutateElement(element, LinearElementEditor.getNormalizeElementPointsAndCoords(element));
    const normalized = LinearElementEditor.getPointsGlobalCoordinates(element, map);
    if (normalized.length !== before.length || normalized.some((p,i) => !p.every(Number.isFinite) || Math.hypot(p[0]-before[i][0],p[1]-before[i][1]) > 0.01)) return false;
  }
  let start = JSON.stringify(element.startBinding), end = JSON.stringify(element.endBinding);
  let expected: readonly GlobalPoint[] = before;
  if (edit.kind === "focus-drag") {
    if (element.type !== "arrow" || element.points.length !== 2 ||
        ![edit.pointer.x, edit.pointer.y, edit.pointerOffset.x, edit.pointerOffset.y].every(Number.isFinite)) return false;
    const binding = edit.end === "start" ? element.startBinding : element.endBinding;
    if (!binding || scene.getNonDeletedElement(binding.elementId)?.locked) return false;
    const editor = new LinearElementEditor(element, map);
    const focusEditor = {
      ...editor,
      hoveredFocusPointBinding: edit.end,
      draggedFocusPointBinding: edit.end,
      pointerOffset: edit.pointerOffset,
      initialState: { ...editor.initialState, arrowOtherEndpointInitialBinding:
        edit.end === "start" ? element.endBinding : element.startBinding },
    };
    const focusState = { ...state, selectedLinearElement: focusEditor, isBindingEnabled: edit.bindingEnabled, newElement: null };
    // Geometry and reciprocal bindings are validated before any independent order change.
    handleFocusPointDrag(focusEditor, map, edit.pointer, scene, focusState, edit.gridSize, edit.inside, { reorder: false });
    handleFocusPointPointerUp(focusEditor, scene);
    if (element.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(element, scene, false);
    return canEditCoreLinearGraph(scene.getElementsIncludingDeleted(), element) &&
      element.points.length === 2 && LinearElementEditor.getPointsGlobalCoordinates(element, map).every(p => p.every(Number.isFinite));
  }
  if (edit.kind === "arrow-drag") {
    if (element.type !== "arrow" || !canDragCoreLinearIndices(element, [...edit.targets.keys()]) ||
        ![edit.pointer.x, edit.pointer.y].every(Number.isFinite) ||
        [...edit.targets.values()].some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return false;
    const last = before.length - 1;
    const startMoved = edit.targets.has(0), endMoved = edit.targets.has(last);
    if (!startMoved && !endMoved) return false;
    const positions = new Map([...edit.targets].map(([i,p]) => [i, {
      point: LinearElementEditor.createPointAt(element, map, p.x, p.y, null),
    }]));
    LinearElementEditor.movePoints(element, scene, positions);
    const bindingState = { ...state, isBindingEnabled: edit.bindingEnabled, newElement: null };
    // The original solver defines the two-endpoint case (detach both),
    // single-endpoint binding and the opposite endpoint's adjustment.
    const dragged = new Map([...edit.targets.keys()].map(i => [i, { point: element.points[i] }]));
    bindOrUnbindBindingElement(element, dragged, edit.pointer.x, edit.pointer.y, scene, bindingState, {
      angleLocked: edit.angleLocked, altKey: edit.altKey, gridSize: edit.gridSize,
    });
    if (element.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(element, scene, false);
    const after = LinearElementEditor.getPointsGlobalCoordinates(element, scene.getNonDeletedElementsMap());
    return canEditCoreLinearGraph(scene.getElementsIncludingDeleted(), element) &&
      after.length === before.length && after.every((p,i) => {
        if (!p.every(Number.isFinite)) return false;
        // Only attached endpoint geometry is allowed to be solved/snapped.
        if (i === 0 || i === last) return true;
        const target = edit.targets.get(i);
        return Math.hypot(p[0]-(target?.x ?? before[i][0]),p[1]-(target?.y ?? before[i][1])) < 0.01;
      });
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
    if (!Number.isInteger(edit.segment) || edit.segment < 0 || edit.segment >= before.length - 1) return false;
    const middle = LinearElementEditor.getSegmentMidPoint(element, edit.segment + 1, map);
    expected = [...before.slice(0, edit.segment + 1), middle, ...before.slice(edit.segment + 1)];
    LinearElementEditor.insertPointAtSegment(element, scene, edit.segment + 1, middle, null);
  } else {
    const selection = getCoreLinearVertexSelection(element, [edit.index]);
    if (!selection || selection.all || selection.count - selection.selected.size < selection.minimum) return false;
    if (element.type === "arrow") {
      if (edit.index === 0 && element.startBinding) unbindBindingElement(element, "start", scene);
      if (edit.index === before.length - 1 && element.endBinding) unbindBindingElement(element, "end", scene);
      start = JSON.stringify(element.startBinding); end = JSON.stringify(element.endBinding);
    }
    if (element.type === "line" && element.polygon) {
      const vertices = before.slice(0, -1).filter((_,i) => !selection.selected.has(i));
      expected = [...vertices, vertices[0]];
    } else expected = before.filter((_,i) => i !== edit.index);
    LinearElementEditor.deletePoints(element, { scene, state: { selectedLinearElement: null } } as Parameters<typeof LinearElementEditor.deletePoints>[1], [edit.index]);
  }
  if (element.type === "arrow") {
    const updates = new Map<number, { point: NonNullable<ReturnType<typeof updateBoundPoint>> }>();
    const currentMap = scene.getNonDeletedElementsMap();
    for (const [field, index] of [["startBinding", 0], ["endBinding", element.points.length-1]] as const) {
      const binding = element[field];
      const target = binding ? currentMap.get(binding.elementId) : null;
      if (binding?.mode !== "orbit" || !isBindableElement(target)) continue;
      const point = updateBoundPoint(element, field, binding, target, currentMap);
      if (point) updates.set(index, { point });
    }
    if (updates.size) {
      LinearElementEditor.movePoints(element, scene, updates);
      const routed = LinearElementEditor.getPointsGlobalCoordinates(element, currentMap);
      expected = expected.map((p,i) => updates.has(i) ? routed[i] : p);
    }
  }
  if (element.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(element, scene, false);
  const after = LinearElementEditor.getPointsGlobalCoordinates(element, scene.getNonDeletedElementsMap());
  return JSON.stringify(element.startBinding) === start && JSON.stringify(element.endBinding) === end &&
    after.length === expected.length && after.every((p,i) => p.every(Number.isFinite) &&
      Math.hypot(p[0]-expected[i][0],p[1]-expected[i][1]) < 0.01);
}


/** Both fixed-segment changes and endpoint reconnection are one isolated
 * original Scene transaction. No host-specific route construction. */
function editCoreElbowGraph(
  scene: Scene, arrow: NonDeleted<ExcalidrawElbowArrowElement>,
  edit: Extract<CoreLinearEdit, { kind: "elbow-segment" | "elbow-endpoint" }>,
  state: AppState,
): boolean {
  const start = JSON.stringify(arrow.startBinding);
  const end = JSON.stringify(arrow.endBinding);
  if (edit.kind === "elbow-segment") {
    if (!Number.isInteger(edit.index) || edit.index <= 1 || edit.index >= arrow.points.length - 1) return false;
    if (edit.pointer) {
      if (![edit.pointer.x, edit.pointer.y].every(Number.isFinite)) return false;
      const editor = new LinearElementEditor(arrow, scene.getNonDeletedElementsMap());
      LinearElementEditor.moveFixedSegment(editor, edit.index, edit.pointer.x, edit.pointer.y, scene);
    } else {
      if (!arrow.fixedSegments?.some(s => s.index === edit.index)) return false;
      LinearElementEditor.deleteFixedSegment(arrow, scene, edit.index);
    }
    if (JSON.stringify(arrow.startBinding) !== start || JSON.stringify(arrow.endBinding) !== end) return false;
  } else {
    if (![edit.pointer.x, edit.pointer.y].every(Number.isFinite)) return false;
    const target = edit.bindingEnabled ? getHoveredElementForBinding(
      pointFrom<GlobalPoint>(edit.pointer.x, edit.pointer.y), scene.getNonDeletedElements(),
      scene.getNonDeletedElementsMap(), state.zoom,
    ) : null;
    // Do not mutate locked targets, or accidentally drop a protected old binding.
    if (target?.locked) return false;
    const previous = arrow[edit.end === "start" ? "startBinding" : "endBinding"];
    if (previous && scene.getNonDeletedElement(previous.elementId)?.locked) return false;
    const otherField = edit.end === "start" ? "endBinding" : "startBinding";
    const opposite = JSON.stringify(arrow[otherField]);
    // Both endpoints may attach to the same element. The original binding
    // primitives deduplicate the reciprocal arrow reference; accept only
    // the orthogonal, finite result validated by canEditCoreElbowGraph.
    if (previous) unbindBindingElement(arrow, edit.end, scene);
    const index = edit.end === "start" ? 0 : arrow.points.length - 1;
    const point = LinearElementEditor.createPointAt(
      arrow, scene.getNonDeletedElementsMap(), edit.pointer.x, edit.pointer.y, null,
    );
    LinearElementEditor.movePoints(arrow, scene, new Map([[index, { point }]]),
      undefined, { isBindingEnabled: false });
    if (target) bindBindingElement(arrow, target, "orbit", edit.end, scene, state.zoom, undefined, true, edit.midpoint);
    scene.mutateElement(arrow, { points: [...arrow.points] }, { informMutation: true, isDragging: false, isBindingEnabled: false });
    if (JSON.stringify(arrow[otherField]) !== opposite ||
        arrow[edit.end === "start" ? "startBinding" : "endBinding"]?.elementId !== target?.id) return false;
  }
  if (arrow.boundElements?.some(ref => ref.type === "text")) handleBindTextResize(arrow, scene, false);
  return canEditCoreElbowGraph(scene.getElementsIncludingDeleted(), arrow);
}

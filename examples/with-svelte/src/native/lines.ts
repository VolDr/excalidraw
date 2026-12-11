import { LinearElementEditor, isInvisiblySmallElement, isNonDeletedElement, canEditCoreLinearGraph, canEditCoreElbowGraph, canDragCoreLinearIndices, canEditCoreLinearIndices, type CoreEditorSession } from "@excalidraw/element";
import { DRAGGING_THRESHOLD, getSizeFromPoints } from "@excalidraw/common";
import { pointFrom } from "@excalidraw/math";
import type { LocalPoint, GlobalPoint } from "@excalidraw/math";
import { finalizePathGeometry } from "@excalidraw/excalidraw/headless";
import type { AppState, NullableGridSize } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawLinearElement } from "@excalidraw/element/types";

import {
  canEditNativeLinearPoints,
  canEditNativeElbowArrow,
  convertNativeArrowToElbowWithCore,
  moveNativeElbowEndpointWithCore,
  deleteNativeLinearMidpointWithCore,
  insertNativeLinearMidpointWithCore,
  moveNativeLinearEndpointWithCore,
  moveNativeLinearPointWithCore,
  moveNativeLinearPointsWithCore,
  nativeElementsMap,
  updateNativeElement,
  withNativeCoreScene,
} from "./coreAdapter";

import { blankScene } from "./scene";

import type { Point, SceneFile } from "./scene";

export type Endpoint = "start" | "end";

/** Preview a new, unbound click-built path using the core size helper.
 * The first local point is always the element origin, including reversed
 * segments. The stable template owns ID/style and is never mutated. */
export function buildLinearDraft(
  template: ExcalidrawElement,
  points: readonly Point[],
): ExcalidrawElement | null {
  if ((template.type !== "line" && template.type !== "arrow") ||
      (template.type === "arrow" && template.elbowed) ||
      !points.length ||
      points.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))) return null;
  const first = points[0];
  const local = points.map(p => pointFrom<LocalPoint>(p.x - first.x, p.y - first.y));
  const size = getSizeFromPoints(local);
  if (!Number.isFinite(size.width) || !Number.isFinite(size.height)) return null;
  return updateNativeElement(template, { x: first.x, y: first.y, ...size, points: local });
}

/** Only committed vertices enter the document, through the original polygon
 * closure/validity rules. The isolated draft never enters history on cancel. */
export function finalizeLinearDraft(
  template: ExcalidrawElement,
  points: readonly Point[],
  zoom: AppState["zoom"]["value"],
): ExcalidrawElement | null {
  if (points.length < 2) return null;
  const draft = buildLinearDraft(template, points);
  if (!draft || isInvisiblySmallElement(draft)) return null;
  const scene = { ...blankScene(), elements: [draft] };
  const finalized = withNativeCoreScene(scene, core => {
    const element = core.getNonDeletedElement(draft.id);
    if (element && isNonDeletedElement(element)) finalizePathGeometry(element, core, zoom);
  }).elements[0];
  return finalized && !finalized.isDeleted && !isInvisiblySmallElement(finalized) ? finalized : null;
}


/**
 * Index-based handles for every vertex of an open polyline or simple arrow.
 * Bound arrows and elbow routes remain outside native point editing.
 */
export const canEditLinearPoints = canEditNativeLinearPoints;

/** Production editor uses graph-aware eligibility; legacy independent helpers remain compatible. */
export const canEditLinearInDocument = <T extends ExcalidrawElement>(scene: Pick<SceneFile, "elements">, element: T): element is T & ExcalidrawLinearElement => canEditCoreLinearGraph(scene.elements, element);

export function linearPointLocations(
  element: ExcalidrawElement,
  document?: Pick<SceneFile, "elements">,
): Point[] | null {
  if (!(document ? canEditCoreLinearGraph(document.elements, element) : canEditLinearPoints(element)) || (element.type !== "line" && element.type !== "arrow")) return null;
  try {
    const map = nativeElementsMap(document ?? { elements: [element] });
    const points = LinearElementEditor.getPointsGlobalCoordinates(element, map);
    return points.every((point) => point.every(Number.isFinite)) ? points.map(([x, y]) => ({ x, y })) : null;
  } catch { return null; }
}

/** Prefer the last (topmost) vertex if handles overlap. */
export function pickLinearPoint(
  element: ExcalidrawElement,
  location: Point,
  tolerance = 9,
  document?: Pick<SceneFile, "elements">,
): number | null {
  if (!Number.isFinite(location.x) || !Number.isFinite(location.y) ||
      !Number.isFinite(tolerance) || tolerance < 0) {
    return null;
  }
  const points = linearPointLocations(element, document);
  if (!points) {
    return null;
  }
  for (let i = points.length - 1; i >= 0; --i) {
    const point = points[i];
    if (Math.hypot(point.x - location.x, point.y - location.y) <= tolerance) {
      return i;
    }
  }
  return null;
}

/** Move a selected polyline vertex through the original core point editor. */
export function updateLinearPoint(
  scene: SceneFile,
  id: string,
  index: number,
  target: Point,
): SceneFile {
  const element = scene.elements.find((item) => item.id === id);
  return element && canEditLinearPoints(element)
    ? moveNativeLinearPointWithCore(scene, id, index, target)
    : scene;
}

/** Translate selected vertices from the immutable gesture baseline. */
export function translateLinearPoints(
  scene: SceneFile,
  id: string,
  indices: readonly number[],
  delta: Point,
  session?: CoreEditorSession<SceneFile>,
  binding?: { enabled: boolean; altKey: boolean; gridSize: NullableGridSize },
): SceneFile {
  const element = scene.elements.find((item) => item.id === id);
  const points = element && linearPointLocations(element, session ? scene : undefined);
  if (!points || !indices.length || indices.some(i => !Number.isInteger(i) || i < 0 || i >= points.length)) return scene;
  const targets = new Map(indices.map(i => [i, { x: points[i].x + delta.x, y: points[i].y + delta.y }] as const));
  if (session && binding && element?.type === "arrow" &&
      (targets.has(0) || targets.has(element.points.length - 1))) {
    const pointer = targets.get(0) ?? targets.get(element.points.length - 1)!;
    return session.previewLinearDocument(scene, id, { kind: "arrow-drag", targets, pointer,
      bindingEnabled: binding.enabled, altKey: binding.altKey, angleLocked: false, gridSize: binding.gridSize });
  }
  return session ? session.previewLinearDocument(scene, id, { kind: "move", targets }) : moveNativeLinearPointsWithCore(scene, id, targets);
}

/** Translate a selected vertex set using the original pointer drag modifiers. */
export function dragLinearPoints(
  scene: SceneFile, id: string, indices: readonly number[], referenceIndex: number,
  start: Point, pointer: Point, gridSize: NullableGridSize, angleLocked: boolean,
  session?: CoreEditorSession<SceneFile>,
  binding?: { enabled: boolean; altKey: boolean },
): SceneFile {
  const element = scene.elements.find(el => el.id === id);
  if (!element || !(session ? canEditCoreLinearGraph(scene.elements, element) : canEditLinearPoints(element)) ||
      (element.type !== "line" && element.type !== "arrow") || !indices.includes(referenceIndex)) return scene;
  const endpoints = !!session && !!binding && element.type === "arrow" && indices.some(i => i === 0 || i === element.points.length - 1);
  if (endpoints ? !canDragCoreLinearIndices(element, indices) : !canEditCoreLinearIndices(element, indices)) return scene;
  try {
    const map = nativeElementsMap(scene);
    const reference = LinearElementEditor.getPointAtIndexGlobalCoordinates(element, referenceIndex, map);
    const delta = LinearElementEditor.getPointDragDelta(
      element, map, referenceIndex, pointFrom<GlobalPoint>(pointer.x, pointer.y),
      { x: start.x - reference[0], y: start.y - reference[1] }, gridSize,
      angleLocked && indices.length === 1,
    );
    const local = element.points[referenceIndex];
    const target = LinearElementEditor.getPointGlobalCoordinates(element, pointFrom<LocalPoint>(local[0] + delta[0], local[1] + delta[1]), map);
    if (endpoints && session && binding) {
      const points = linearPointLocations(element, scene);
      if (!points) return scene;
      const targets = new Map(indices.map(i => [i, { x: points[i].x + target[0] - reference[0], y: points[i].y + target[1] - reference[1] }] as const));
      return session.previewLinearDocument(scene, id, { kind: "arrow-drag", targets, pointer, bindingEnabled: binding.enabled, altKey: binding.altKey, angleLocked: angleLocked && indices.length === 1, gridSize });
    }
    return translateLinearPoints(scene, id, indices, { x: target[0] - reference[0], y: target[1] - reference[1] }, session);
  } catch { return scene; }
}

/** Midpoints are provided by Excalidraw's original segment geometry. */
export function linearSegmentMidpoints(element: ExcalidrawElement): Point[] | null;
export function linearSegmentMidpoints(element: ExcalidrawElement, document: Pick<SceneFile, "elements"> | undefined, state?: AppState): (Point | null)[] | null;
export function linearSegmentMidpoints(
  element: ExcalidrawElement,
  document?: Pick<SceneFile, "elements">,
  state?: AppState,
): (Point | null)[] | null {
  if (!(document ? canEditCoreLinearGraph(document.elements, element) : canEditLinearPoints(element)) ||
      (element.type !== "line" && element.type !== "arrow")) return null;
  const map = nativeElementsMap(document ?? { elements: [element] });
  try {
    const midpoints = state ? LinearElementEditor.getEditorMidPoints(element, map, state) : Array.from(
      { length: element.points.length - 1 },
      (_, i) => LinearElementEditor.getSegmentMidPoint(element, i + 1, map),
    );
    const result = midpoints.map(p => p && p.every(Number.isFinite) ? { x: p[0], y: p[1] } : null);
    return !state && result.some(p => !p) ? null : result;
  } catch {
    // An unsupported imported path must never break pointer hit-testing.
    return null;
  }
}

/** Locate the nearest midpoint handle; return its left segment index. */
export function pickLinearSegmentMidpoint(
  element: ExcalidrawElement,
  location: Point,
  tolerance = 9,
  document?: Pick<SceneFile, "elements">,
  state?: AppState,
): number | null {
  if (
    ![location.x, location.y, tolerance].every(Number.isFinite) ||
    tolerance < 0
  ) {
    return null;
  }
  const midpoints = linearSegmentMidpoints(element, document, state);
  if (!midpoints) {
    return null;
  }
  let closest: number | null = null;
  let distance = tolerance;
  for (const [i, point] of midpoints.entries()) {
    if (!point) continue;
    const current = Math.hypot(point.x - location.x, point.y - location.y);
    if (current <= distance) {
      closest = i;
      distance = current;
    }
  }
  return closest;
}

/**
 * Hit-test ordinary midpoint handles with the original editor's visibility,
 * zoom tolerance, vertex precedence and hovered-midpoint retention.
 * The legacy nearest-midpoint helper remains available for explicit
 * topology commands and headless geometry consumers.
 */
export function pickNativeOrdinaryMidpoint(
  scene: SceneFile, element: ExcalidrawElement, pointer: Point, state: AppState,
): number | null {
  const editor = state.selectedLinearElement;
  if (!editor || editor.elementId !== element.id ||
      !canEditCoreLinearGraph(scene.elements, element) ||
      ![pointer.x, pointer.y, state.zoom.value].every(Number.isFinite) ||
      state.zoom.value <= 0) return null;
  try {
    const map = nativeElementsMap({ elements: scene.elements.filter(isNonDeletedElement) });
    const midpoint = LinearElementEditor.getSegmentMidpointHitCoords(editor, pointer, state, map);
    if (!midpoint) return null;
    const index = LinearElementEditor.getSegmentMidPointIndex(editor, state, midpoint, map);
    return index > 0 && index < element.points.length ? index - 1 : null;
  } catch { return null; }
}

export function insertLinearMidpoint(
  scene: SceneFile,
  id: string,
  segmentIndex: number,
  session?: CoreEditorSession<SceneFile>,
): SceneFile {
  return session ? session.previewLinearDocument(scene, id, { kind: "insert", segment: segmentIndex }) : insertNativeLinearMidpointWithCore(scene, id, segmentIndex);
}

/**
 * Outside point-editing mode, an ordinary midpoint is a drag handle, not
 * a click-to-insert command. Use the original screen-space drag threshold.
 * Return a private insertion baseline only once the gesture is admitted.
 * The caller keeps that baseline for subsequent core vertex-drag previews.
 */
export function stageNativeMidpointDrag(
  scene: SceneFile,
  id: string,
  segmentIndex: number,
  start: Point,
  pointer: Point,
  zoom: number,
  session: CoreEditorSession<SceneFile>,
): SceneFile {
  if (![start.x, start.y, pointer.x, pointer.y, zoom].every(Number.isFinite) ||
      zoom <= 0 ||
      Math.hypot(pointer.x - start.x, pointer.y - start.y) < DRAGGING_THRESHOLD / zoom) {
    return scene;
  }
  return insertLinearMidpoint(scene, id, segmentIndex, session);
}

/** The shared graph transaction also supports deleting terminal vertices. */
export function deleteLinearMidpoint(
  scene: SceneFile,
  id: string,
  pointIndex: number,
  session?: CoreEditorSession<SceneFile>,
): SceneFile {
  return session ? session.previewLinearDocument(scene, id, { kind: "remove", index: pointIndex }) : deleteNativeLinearMidpointWithCore(scene, id, pointIndex);
}

/** Native elbow endpoint handles, never intermediate route-bend handles. */
export const canEditElbowEndpoints = canEditNativeElbowArrow;

export function elbowEndpointLocations(
  element: ExcalidrawElement,
): { start: Point; end: Point } | null {
  if (!canEditElbowEndpoints(element)) {
    return null;
  }
  const map = nativeElementsMap({ elements: [element] });
  const start = LinearElementEditor.getPointAtIndexGlobalCoordinates(
    element, 0, map,
  );
  const end = LinearElementEditor.getPointAtIndexGlobalCoordinates(
    element, -1, map,
  );
  return [...start, ...end].every(Number.isFinite)
    ? {
        start: { x: start[0], y: start[1] },
        end: { x: end[0], y: end[1] },
      }
    : null;
}

export function pickElbowEndpoint(
  element: ExcalidrawElement,
  pointer: Point,
  tolerance = 9,
): Endpoint | null {
  if (![pointer.x, pointer.y, tolerance].every(Number.isFinite) ||
      tolerance < 0) {
    return null;
  }
  const coords = elbowEndpointLocations(element);
  if (!coords) {
    return null;
  }
  for (const endpoint of ["end", "start"] as const) {
    if (Math.hypot(
      pointer.x - coords[endpoint].x,
      pointer.y - coords[endpoint].y,
    ) <= tolerance) {
      return endpoint;
    }
  }
  return null;
}

export const convertArrowToElbow = convertNativeArrowToElbowWithCore;

export function updateElbowEndpoint(
  scene: SceneFile,
  id: string,
  endpoint: Endpoint,
  pointer: Point,
): SceneFile {
  return moveNativeElbowEndpointWithCore(scene, id, endpoint, pointer);
}

/** Limit native line editing to two-point, unbound, ungrouped straight lines. */
export function canEditEndpoints(element: ExcalidrawElement): boolean {
  return (
    canEditLinearPoints(element) &&
    element.points.length === 2
  );
}

export function endpointLocations(
  element: ExcalidrawElement,
): { start: Point; end: Point } | null {
  if (!canEditEndpoints(element)) {
    return null;
  }
  if (element.type !== "line" && element.type !== "arrow") {
    return null;
  }
  const map = nativeElementsMap({ elements: [element] });
  const [startX, startY] = LinearElementEditor.getPointAtIndexGlobalCoordinates(
    element,
    0,
    map,
  );
  const [endX, endY] = LinearElementEditor.getPointAtIndexGlobalCoordinates(
    element,
    -1,
    map,
  );
  return {
    start: { x: startX, y: startY },
    end: { x: endX, y: endY },
  };
}

export function pickEndpoint(
  element: ExcalidrawElement,
  location: Point,
  tolerance = 9,
): Endpoint | null {
  const p = endpointLocations(element);
  if (!p) {
    return null;
  }
  if (Math.hypot(location.x - p.start.x, location.y - p.start.y) <= tolerance) {
    return "start";
  }
  if (Math.hypot(location.x - p.end.x, location.y - p.end.y) <= tolerance) {
    return "end";
  }
  return null;
}

/**
 * Framework-neutral compatibility wrapper around the core Scene point
 * editor. Direct callers still receive an element; scene callers preserve
 * all unrelated objects, index metadata and the original snapshot.
 */
export function moveEndpoint(
  element: ExcalidrawElement,
  endpoint: Endpoint,
  target: Point,
): ExcalidrawElement {
  if (!canEditEndpoints(element)) {
    return element;
  }
  const source = { ...blankScene(), elements: [element] };
  const updated = moveNativeLinearEndpointWithCore(
    source,
    element.id,
    endpoint,
    target,
  );
  return updated.elements[0];
}

/** Edit the selected line inside an isolated original Excalidraw Scene. */
export function updateLineEndpoint(
  scene: SceneFile,
  id: string,
  endpoint: Endpoint,
  target: Point,
): SceneFile {
  const item = scene.elements.find((element) => element.id === id);
  return item && canEditEndpoints(item)
    ? moveNativeLinearEndpointWithCore(scene, id, endpoint, target)
    : scene;
}


/** Live elbow handles use the same graph eligibility as the shared session. */
export function coreElbowEndpoints(scene: SceneFile, element: ExcalidrawElement): { start: Point; end: Point } | null {
  if (!canEditCoreElbowGraph(scene.elements, element)) return null;
  try {
    const map = nativeElementsMap(scene);
    const start = LinearElementEditor.getPointAtIndexGlobalCoordinates(element, 0, map);
    const end = LinearElementEditor.getPointAtIndexGlobalCoordinates(element, -1, map);
    return [...start, ...end].every(Number.isFinite) ? { start: { x: start[0], y: start[1] }, end: { x: end[0], y: end[1] } } : null;
  } catch { return null; }
}

export function pickCoreElbowEndpoint(scene: SceneFile, element: ExcalidrawElement, pointer: Point, tolerance: number): Endpoint | null {
  const handles = coreElbowEndpoints(scene, element);
  if (!handles) return null;
  for (const end of ["end", "start"] as const) {
    if (Math.hypot(handles[end].x-pointer.x, handles[end].y-pointer.y) <= tolerance) return end;
  }
  return null;
}

export function coreElbowSegmentHandles(scene: SceneFile, element: ExcalidrawElement, state: AppState): { index: number; point: Point; fixed: boolean }[] {
  if (!canEditCoreElbowGraph(scene.elements, element)) return [];
  try {
    const points = LinearElementEditor.getEditorMidPoints(element, nativeElementsMap(scene), state);
    const fixed = new Set((element.fixedSegments ?? []).map(segment => segment.index));
    return points.flatMap((p,i) => p && i > 0 && i < element.points.length-2 && p.every(Number.isFinite)
      ? [{ index: i+1, point: { x: p[0], y: p[1] }, fixed: fixed.has(i+1) }] : []);
  } catch { return []; }
}

export function pickCoreElbowSegment(scene: SceneFile, element: ExcalidrawElement, pointer: Point, tolerance: number, state: AppState): number | null {
  let index: number | null = null;
  let distance = tolerance;
  for (const handle of coreElbowSegmentHandles(scene, element, state)) {
    const d = Math.hypot(handle.point.x-pointer.x, handle.point.y-pointer.y);
    if (d <= distance) { index = handle.index; distance = d; }
  }
  return index;
}

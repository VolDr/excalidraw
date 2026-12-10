import {
  hitElementItself,
  getElementBounds,
  isFrameLikeElement,
  isUsingAdaptiveRadius,
  newEmbeddableElement,
  newStickyNoteElement,
  newArrowElement,
  newElement,
  newFreeDrawElement,
  newLinearElement,
  newTextElement,
  normalizeText,
  updateBoundElements,
  isArrowElement,
  isCoreGraphTransitionValid,
  deleteCoreDocumentElements,
} from "@excalidraw/element";
import { getEditableCaption } from "@excalidraw/excalidraw/headless";
import { DEFAULT_STROKE_STREAMLINE, DEFAULT_STROKE_STREAMLINE_PRECISE, getStrokeWidthByKey, ROUNDNESS } from "@excalidraw/common";
import { pointFrom } from "@excalidraw/math";

import type {
  ElementsMap,
  ExcalidrawElement,
  ExcalidrawTextElement,
} from "@excalidraw/element/types";
import type { GlobalPoint, LocalPoint } from "@excalidraw/math";
import type { AppState } from "@excalidraw/excalidraw/types";

import { nativeElementsMap, updateNativeElement, withNativeCoreScene } from "./coreAdapter";
import { nativeImageSource } from "./images";
import { nativeLabelBox } from "./boundText";
import { nativeTextLayout, type NativeTextLayout } from "./textLayout";

/**
 * A serializable scene boundary shared by the native Svelte editor and
 * the legacy React adapter. Unknown but valid Excalidraw elements are
 * preserved byte-for-byte at the property level (unless edited elsewhere).
 */
export interface SceneFile {
  type: "excalidraw";
  version: number;
  source: string;
  elements: ExcalidrawElement[];
  appState: Record<string, unknown>;
  files: Record<string, unknown>;
}

export type NativeTool =
  | "selection"
  | "lasso"
  | "laser"
  | "rectangle"
  | "ellipse"
  | "diamond"
  | "line"
  | "arrow"
  | "elbow"
  | "text"
  | "freedraw"
  | "eraser"
  | "frame"
  | "embeddable"
  | "stickynote"
  | "bucketfill"
  | "autoshape"
  | "hand";

export type NativeShape = Exclude<
  NativeTool,
  "selection" | "lasso" | "laser" | "hand" | "text" | "freedraw" | "eraser" | "frame" | "elbow" | "bucketfill" | "autoshape"
>;
export type Point = { x: number; y: number };

const SOURCE = "https://github.com/VolDr/excalidraw";
const SUPPORTED_TYPES = new Set<string>([
  "rectangle",
  "ellipse",
  "diamond",
  "line",
  "arrow",
  "text",
  "freedraw",
  "image",
  "frame",
  "embeddable",
  "stickynote",
]);

export const blankScene = (): SceneFile => ({
  type: "excalidraw",
  version: 2,
  source: SOURCE,
  elements: [],
  appState: { viewBackgroundColor: "#ffffff" },
  files: {},
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Imported Excalidraw elements may contain unknown extension fields, but
 * drawing and editing still require valid common geometry and group IDs.
 * Reject malformed files at the boundary rather than crashing in hit-tests.
 */
const validImportedElement = (value: unknown): boolean => {
  if (!isRecord(value)) {
    return false;
  }
  if (
    typeof value.id !== "string" ||
    typeof value.type !== "string" ||
    !["x", "y", "width", "height", "angle"].every((key) => {
      const number = value[key];
      return typeof number === "number" && Number.isFinite(number);
    }) ||
    !Array.isArray(value.groupIds) ||
    !value.groupIds.every((id: unknown) => typeof id === "string") ||
    (value.boundElements != null &&
      (!Array.isArray(value.boundElements) ||
        !value.boundElements.every(
          (ref: unknown) =>
            isRecord(ref) &&
            typeof ref.id === "string" &&
            typeof ref.type === "string",
        )))
  ) {
    return false;
  }
  if (
    value.type === "line" ||
    value.type === "arrow" ||
    value.type === "freedraw"
  ) {
    return (
      Array.isArray(value.points) &&
      value.points.every(
        (p: unknown) =>
          Array.isArray(p) &&
          p.length === 2 &&
          Number.isFinite(p[0]) &&
          Number.isFinite(p[1]),
      )
    );
  }
  return true;
};

export function parseScene(input: string): SceneFile {
  const data: unknown = JSON.parse(input);
  if (
    !isRecord(data) ||
    data.type !== "excalidraw" ||
    !Array.isArray(data.elements) ||
    (data.appState != null && !isRecord(data.appState)) ||
    (data.files != null && !isRecord(data.files))
  ) {
    throw new Error("Это не файл .excalidraw.");
  }
  if (
    !data.elements.every(validImportedElement) ||
    new Set(
      data.elements.map((element: { id: string }) => element.id),
    ).size !== data.elements.length
  ) {
    throw new Error("Файл содержит некорректные элементы.");
  }
  return {
    // Preserve top-level extension fields from imported Excalidraw scenes.
    ...data,
    type: "excalidraw",
    version: typeof data.version === "number" ? data.version : 2,
    source: typeof data.source === "string" ? data.source : SOURCE,
    elements: data.elements as ExcalidrawElement[],
    appState: isRecord(data.appState) ? data.appState : {},
    files: isRecord(data.files) ? data.files : {},
  };
}

export const serializeScene = (scene: SceneFile): string =>
  JSON.stringify(scene, null, 2);

export const unsupportedCount = (scene: SceneFile): number =>
  scene.elements.filter(
    (element) =>
      !element.isDeleted &&
      ((!isNativeShape(element) && !nativeLabelBox(scene, element)) ||
        (element.type === "image" && !nativeImageSource(scene, element))),
  ).length;

/**
 * Excalidraw's original constructors own the element schema, metadata,
 * defaults and seeds. Svelte only supplies pointer geometry and chosen style.
 */
function creationStyle(type: ExcalidrawElement["type"], state?: AppState) {
  return state ? {
    strokeColor: type === "stickynote" ? state.currentItemStickynoteStrokeColor : state.currentItemStrokeColor,
    backgroundColor: type === "stickynote" ? state.currentItemStickynoteBackgroundColor : state.currentItemBackgroundColor,
    fillStyle: state.currentItemFillStyle,
    strokeWidth: getStrokeWidthByKey(type, state.currentItemStrokeWidthKey),
    strokeStyle: state.currentItemStrokeStyle,
    roughness: state.currentItemRoughness,
    opacity: state.currentItemOpacity,
  } : {};
}

export function createShape(
  tool: NativeShape,
  start: Point,
  end: Point,
  state?: AppState,
): ExcalidrawElement {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  const width = Math.abs(end.x - start.x);
  const height = Math.abs(end.y - start.y);
  const style = {
    x,
    y,
    width,
    height,
    strokeColor: "#1e1e1e",
    backgroundColor: "transparent",
    fillStyle: "hachure" as const,
    strokeWidth: 2,
    strokeStyle: "solid" as const,
    roughness: 1,
    ...creationStyle(tool, state),
  };
  if (tool === "line" || tool === "arrow") {
    const points = [
      pointFrom<LocalPoint>(0, 0),
      pointFrom<LocalPoint>(end.x - start.x, end.y - start.y),
    ];
    return tool === "arrow"
      ? newArrowElement({
          ...style,
          x: start.x, y: start.y,
          type: "arrow",
          points,
          roundness: state?.currentItemArrowType === "round" ? { type: ROUNDNESS.PROPORTIONAL_RADIUS } : null,
          startArrowhead: state?.currentItemStartArrowhead ?? null,
          endArrowhead: state ? state.currentItemEndArrowhead : "arrow",
          elbowed: false,
        })
      : newLinearElement({
          ...style,
          x: start.x, y: start.y,
          type: "line",
          points,
          roundness: state?.currentItemRoundness === "round" ? { type: ROUNDNESS.PROPORTIONAL_RADIUS } : null,
          polygon: false,
        });
  }
  const roundness = state?.currentItemRoundness === "round"
    ? { type: isUsingAdaptiveRadius(tool) ? ROUNDNESS.ADAPTIVE_RADIUS : ROUNDNESS.PROPORTIONAL_RADIUS }
    : null;
  if (tool === "embeddable") return newEmbeddableElement({ ...style, type: tool, roundness });
  if (tool === "stickynote") return newStickyNoteElement({ ...style, type: tool, roundness });
  return newElement({ ...style, type: tool, roundness });
}

/** Create canonical Excalidraw text with the element package's own metrics. */
export const createText = (
  point: Point,
  value: string,
  state?: AppState,
  alignment?: Pick<ExcalidrawTextElement, "textAlign" | "verticalAlign">,
): ExcalidrawTextElement =>
  newTextElement({ ...creationStyle("text", state), x: point.x, y: point.y, text: value,
    fontSize: state?.currentItemFontSize ?? 20, fontFamily: state?.currentItemFontFamily,
    textAlign: state?.currentItemTextAlign, ...alignment });

/** Resolve the original direct text-to-arrow relationships. A text which
 * serves as an arrow endpoint remains standalone (not a container caption).
 * Validate every inbound reference before asking the core to resize it. */
function standaloneTextArrowIds(scene: SceneFile, element: ExcalidrawTextElement): Set<string> | null {
  const refs = element.boundElements ?? [];
  const ids = new Set(refs.map(ref => ref.id));
  if (ids.size !== refs.length || refs.some(ref => ref.type !== "arrow")) return null;
  const affected = new Set<string>([element.id]);
  for (const other of scene.elements) {
    if (other.id === element.id || other.isDeleted) continue;
    if (other.boundElements?.some(ref => ref.id === element.id) ||
        (other.type === "text" && other.containerId === element.id)) return null;
    if (isArrowElement(other) && (other.startBinding?.elementId === element.id || other.endBinding?.elementId === element.id)) {
      if (!ids.has(other.id) || other.locked || other.points.length < 2 ||
          !other.points.every(p => p.length === 2 && p.every(Number.isFinite))) return null;
      const caption = getEditableCaption(scene, other);
      if (caption === undefined) return null;
      affected.add(other.id);
      if (caption) affected.add(caption.id);
      ids.delete(other.id);
    }
  }
  return ids.size === 0 ? affected : null;
}

export function canEditNativeStandaloneText(
  scene: SceneFile,
  element: ExcalidrawElement,
): element is ExcalidrawTextElement {
  return element.type === "text" && element.containerId === null &&
    !element.isDeleted && !element.locked &&
    [element.x, element.y, element.width, element.height, element.angle, element.fontSize, element.lineHeight].every(Number.isFinite) &&
    element.width > 0 && element.height > 0 && element.fontSize > 0 && element.lineHeight > 0 &&
    scene.elements.filter(other => other.id === element.id).length === 1 &&
    scene.elements.includes(element) &&
    standaloneTextArrowIds(scene, element) !== null;
}

/** Original React text editing also calls refreshTextDimensions. Reuse its
 * wrapped-text metrics and rotation-aware alignment anchors for the live
 * Svelte editor and committed document, without mutating the source. */
export function getNativeStandaloneTextLayout(
  scene: SceneFile,
  element: ExcalidrawElement,
  value: string,
  maxWidth?: number,
  wrappedBase?: NativeTextLayout,
) {
  if (!canEditNativeStandaloneText(scene, element)) return null;
  return nativeTextLayout(scene, element, value, maxWidth, wrappedBase);
}

/** Preserve identity, metadata and source snapshots with one core revision. */
export function replaceText(scene: SceneFile, id: string, value: string, maxWidth?: number, wrappedBase?: NativeTextLayout): SceneFile {
  const element = scene.elements.find(el => el.id === id);
  if (!element || !canEditNativeStandaloneText(scene, element)) return scene;
  if (normalizeText(value) === (element.originalText ?? element.text) && !(element.autoResize && wrappedBase && !wrappedBase.autoResize)) return scene;
  const layout = getNativeStandaloneTextLayout(scene, element, value, maxWidth, wrappedBase);
  if (!layout) return scene;
  if (!element.boundElements?.length) {
    const updated = updateNativeElement(element, layout);
    return updated === element ? scene : { ...scene, elements: scene.elements.map(el => el === element ? updated : el) };
  }
  // Like AppText's onChange, update the resized text and let the existing
  // binding engine update the arrows (and their captions) in one transaction.
  const allowed = standaloneTextArrowIds(scene, element);
  if (!allowed) return scene;
  try {
    const next = withNativeCoreScene(scene, core => {
      const current = core.getNonDeletedElement(id);
      if (!current || current.type !== "text") return;
      core.mutateElement(current, layout);
      updateBoundElements(current, core);
    });
    if (next === scene || !isCoreGraphTransitionValid(scene.elements, next.elements) ||
        next.elements.some((el, index) => !allowed.has(el.id) && el !== scene.elements[index])) return scene;
    const updated = next.elements.find(el => el.id === id);
    if (!updated || updated.type !== "text" || updated.originalText !== layout.originalText ||
        JSON.stringify(updated.boundElements) !== JSON.stringify(element.boundElements)) return scene;
    for (const before of scene.elements) {
      if (before.type !== "arrow" || !allowed.has(before.id)) continue;
      const after = next.elements.find(el => el.id === before.id);
      if (!after || after.type !== "arrow" ||
          JSON.stringify(before.startBinding) !== JSON.stringify(after.startBinding) ||
          JSON.stringify(before.endBinding) !== JSON.stringify(after.endBinding)) return scene;
    }
    return next;
  } catch { return scene; }
}

export function deleteNativeStandaloneText(scene: SceneFile, id: string): SceneFile {
  const element = scene.elements.find(el => el.id === id);
  if (!element || !canEditNativeStandaloneText(scene, element)) return scene;
  const next = deleteCoreDocumentElements(scene, new Set([id]));
  return next.elements.some((el, index) => scene.elements[index]?.locked && el !== scene.elements[index])
    ? scene : next;
}

/**
 * Svelte pointer samples become an official Excalidraw freedraw element.
 * Coordinates are normalized while pressure samples retain their order.
 */
export function createFreeDraw(
  points: readonly Point[],
  pressures: readonly number[],
  input?: { simulatePressure: boolean; pointerType: string },
  state?: AppState,
) {
  if (!points.length) {
    throw new Error("Freehand drawing needs at least one point.");
  }
  // Long strokes must not exceed the engine argument limit of Math.min(...xs).
  let x = points[0].x, y = points[0].y, maxX = x, maxY = y;
  for (const point of points) {
    x = Math.min(x, point.x); y = Math.min(y, point.y);
    maxX = Math.max(maxX, point.x); maxY = Math.max(maxY, point.y);
  }
  return newFreeDrawElement({
    ...creationStyle("freedraw", state),
    type: "freedraw",
    x: points[0].x,
    y: points[0].y,
    width: maxX - x,
    height: maxY - y,
    points: points.map((p) => pointFrom<LocalPoint>(p.x - points[0].x, p.y - points[0].y)),
    pressures: input?.simulatePressure ? [] : [...pressures],
    simulatePressure: input?.simulatePressure ?? false,
    ...(input ? { strokeOptions: { variability: state?.currentItemStrokeVariability ?? "variable", streamline: input.pointerType === "mouse" ? DEFAULT_STROKE_STREAMLINE : DEFAULT_STROKE_STREAMLINE_PRECISE } } : {}),
  });
}

export function moveElement(
  element: ExcalidrawElement,
  dx: number,
  dy: number,
): ExcalidrawElement {
  if (!dx && !dy) {
    return element;
  }
  return updateNativeElement(element, {
    x: element.x + dx,
    y: element.y + dy,
  });
}

export function moveById(
  scene: SceneFile,
  id: string,
  dx: number,
  dy: number,
): SceneFile {
  return {
    ...scene,
    elements: scene.elements.map((element) =>
      element.id === id && !element.locked && !element.isDeleted
        ? moveElement(element, dx, dy)
        : element,
    ),
  };
}

/** Soft-delete to retain scene identity for undo/redo and file compatibility. */
export function deleteById(scene: SceneFile, id: string): SceneFile {
  return {
    ...scene,
    elements: scene.elements.map((element) =>
      element.id === id && !element.locked
        ? updateNativeElement(element, { isDeleted: true })
        : element,
    ),
  };
}

export function isNativeShape(element: ExcalidrawElement): boolean {
  if (element.isDeleted || !SUPPORTED_TYPES.has(element.type)) {
    return false;
  }
  // Bound text needs layout/binding support before it can be edited safely.
  return element.type !== "text" || element.containerId === null;
}

export function elementBounds(element: ExcalidrawElement) {
  return {
    x: element.x,
    y: element.y,
    width: Math.abs(element.width),
    height: Math.abs(element.height),
  };
}

/**
 * Delegate precise shape, linear-path and rotation hit-testing to the
 * Excalidraw core. The native editor intentionally allows picking inside
 * transparent boxes, so use the explicit inside-test override.
 */
export function hitTest(
  element: ExcalidrawElement,
  point: Point,
  tolerance = 7,
  elementsMap?: ElementsMap,
): boolean {
  if (!isNativeShape(element) || element.locked) {
    return false;
  }
  const map = elementsMap ?? new Map([[element.id, element]]) as ElementsMap;
  if (!isNativePointVisibleInFrames(element, point, map)) return false;
  return hitElementItself({
    point: pointFrom<GlobalPoint>(point.x, point.y),
    element,
    threshold: tolerance,
    elementsMap: map,
    overrideShouldTestInside: element.type !== "frame",
  });
}

/** Clip picking to every enclosing frame, including imported nested frames. */
function isNativePointVisibleInFrames(element: ExcalidrawElement, point: Point, map: ElementsMap): boolean {
  const visited = new Set([element.id]);
  let frameId = element.frameId;
  while (frameId) {
    if (visited.has(frameId)) return false;
    visited.add(frameId);
    const frame = map.get(frameId);
    if (!frame || frame.isDeleted || !isFrameLikeElement(frame)) break;
    const [x1, y1, x2, y2] = getElementBounds(frame, map);
    if (point.x < x1 || point.x > x2 || point.y < y1 || point.y > y2) return false;
    frameId = frame.frameId;
  }
  return true;
}

export function pickElement(
  elements: readonly ExcalidrawElement[],
  point: Point,
  tolerance = 7,
): ExcalidrawElement | null {
  const elementsMap = nativeElementsMap({ elements });
  for (let i = elements.length - 1; i >= 0; i--) {
    const element = elements[i];
    // Bound text is selected via its owner but occupies its own render slot.
    // In particular, the label of an arrow need not overlap its stroke.
    if (!element.isDeleted && element.type === "text" && element.containerId &&
        !element.locked && isNativePointVisibleInFrames(element, point, elementsMap)) {
      const owner = elementsMap.get(element.containerId);
      if (owner && isNativeShape(owner) && !owner.locked &&
          owner.boundElements?.some(ref => ref.type === "text" && ref.id === element.id) &&
          isNativePointVisibleInFrames(owner, point, elementsMap) &&
          hitElementItself({ point: pointFrom<GlobalPoint>(point.x, point.y), element,
            threshold: tolerance, elementsMap, overrideShouldTestInside: true })) return owner;
    }
    if (hitTest(element, point, tolerance, elementsMap)) {
      return element;
    }
  }
  return null;
}

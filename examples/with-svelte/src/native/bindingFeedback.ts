import { getBindingHoverSuggestion, getSnapOutlineMidPoint, isBindableElement, isNonDeletedElement, canEditCoreLinearGraph, canEditCoreElbowGraph, getBoundTextElement, hitElementBoundText, hitElementItself, LinearElementEditor, handleFocusPointPointerDown } from "@excalidraw/element";
import { getFeatureFlag } from "@excalidraw/common";
import { pointFrom, type GlobalPoint } from "@excalidraw/math";
import type { AppState, NullableGridSize } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, NonDeletedSceneElementsMap, NonDeletedExcalidrawElement, Ordered } from "@excalidraw/element/types";
import { insertNativeCreatedElement } from "./creation";
import { convertArrowToElbow } from "./lines";
import type { Point, SceneFile } from "./scene";

const snapshots = new WeakMap<readonly ExcalidrawElement[], {
  elements: readonly Ordered<NonDeletedExcalidrawElement>[];
  map: NonDeletedSceneElementsMap;
  focusEditors: Map<string, LinearElementEditor | null>;
}>();
function bindingView(source: SceneFile) {
  let view = snapshots.get(source.elements);
  if (!view) {
    const elements = source.elements.filter(isNonDeletedElement) as readonly Ordered<NonDeletedExcalidrawElement>[];
    view = { elements, map: new Map(elements.map(el => [el.id, el])) as NonDeletedSceneElementsMap, focusEditors: new Map() };
    snapshots.set(source.elements, view);
  }
  return view;
}
/** The original renderer receives an editor only for a valid bound arrow. */
export function nativeFocusEditor(source: SceneFile, id: string): LinearElementEditor | null {
  const { map, focusEditors } = bindingView(source);
  if (focusEditors.has(id)) return focusEditors.get(id) ?? null;
  const arrow = map.get(id);
  let editor: LinearElementEditor | null = null;
  if (arrow?.type === "arrow" && !arrow.elbowed && arrow.points.length === 2 &&
      (arrow.startBinding || arrow.endBinding) && arrow.points[0][0] === 0 && arrow.points[0][1] === 0 &&
      canEditCoreLinearGraph(source.elements, arrow)) {
    editor = new LinearElementEditor(arrow, map);
  }
  focusEditors.set(id, editor);
  return editor;
}

export function nativeFocusPointHit(source: SceneFile, id: string, at: Point, state: AppState):
  { end: "start" | "end"; offset: Point } | null {
  if (!state.isBindingEnabled || ![at.x, at.y].every(Number.isFinite) || !nativeFocusEditor(source, id)) return null;
  const { map } = bindingView(source);
  const arrow = map.get(id);
  if (arrow?.type !== "arrow") return null;
  try {
    const hit = handleFocusPointPointerDown(arrow, { origin: at }, map, state);
    if (!hit.hitFocusPoint) return null;
    const binding = hit.hitFocusPoint === "start" ? arrow.startBinding : arrow.endBinding;
    if (!binding || !isBindableElement(map.get(binding.elementId), false)) return null;
    return { end: hit.hitFocusPoint, offset: hit.pointerOffset };
  } catch { return null; }
}

export function nativeBindingHover(source: SceneFile, at: Point, state: AppState, elbowed: boolean, midpoint: boolean): AppState["suggestedBinding"] {
  if (![at.x, at.y].every(Number.isFinite)) return null;
  try {
    const { elements, map } = bindingView(source);
    return getBindingHoverSuggestion(pointFrom<GlobalPoint>(at.x, at.y), elements, map, state.zoom, { elbowed }, midpoint);
  } catch { return null; }
}

/** Show only an endpoint accepted by the guarded core transaction, not an
 * independently guessed target. This also suppresses inside-mode outlines
 * under the original complex binding flag. */
export function nativeBoundEndpointFeedback(source: SceneFile, id: string, end: "start" | "end",
  at: Point, state: AppState, midpoint: boolean): AppState["suggestedBinding"] {
  try {
    const { map } = bindingView(source);
    const arrow = map.get(id);
    if (arrow?.type !== "arrow") return null;
    const binding = end === "start" ? arrow.startBinding : arrow.endBinding;
    if (!binding || (!arrow.elbowed && binding.mode === "inside" && getFeatureFlag("COMPLEX_BINDINGS"))) return null;
    const element = map.get(binding.elementId);
    if (!isBindableElement(element, false)) return null;
    return { element, midPoint: midpoint ? getSnapOutlineMidPoint(pointFrom<GlobalPoint>(at.x, at.y), element, map, state.zoom, arrow) : undefined };
  } catch { return null; }
}

type DraftOptions = { start: Point; end: Point; elbowed: boolean; bindingEnabled: boolean; angleLocked: boolean; altKey: boolean; gridSize: NullableGridSize };

/** Use the exact creation transaction for bound drafts and orthogonal routes.
 * The source remains untouched, and pointer-up may adopt the already solved
 * document. Unbound ordinary arrows use their cheap raw geometry until drop. */
export function stageNativeArrowDraft(source: SceneFile, raw: ExcalidrawElement, state: AppState, opts: DraftOptions):
  { document: SceneFile; suggestion: AppState["suggestedBinding"] } {
  const empty = { document: source, suggestion: null };
  if (raw.type !== "arrow" || Math.max(raw.width, raw.height) < 3 / state.zoom.value) return empty;
  const midpoint = state.isMidpointSnappingEnabled && !state.gridModeEnabled && !opts.angleLocked;
  if (!opts.elbowed && (!opts.bindingEnabled ||
      (!nativeBindingHover(source, opts.start, state, false, false) && !nativeBindingHover(source, opts.end, state, false, false)))) return empty;
  let element = raw;
  if (opts.elbowed) {
    const plain = { ...source, elements: [...source.elements, raw] };
    const routed = convertArrowToElbow(plain, raw.id);
    const arrow = routed !== plain && routed.elements.find(el => el.id === raw.id);
    if (!arrow || arrow.type !== "arrow") return empty;
    element = arrow;
  }
  const document = insertNativeCreatedElement(source, element, state, opts);
  if (document === source) return empty;
  return { document, suggestion: opts.bindingEnabled
    ? nativeBoundEndpointFeedback(document, element.id, "end", opts.end, state, midpoint) : null };
}

/** A label grab belongs to the selected arrow, unless a higher element
 * owns the hit. Vertex and segment handles retain precedence in the host. */
export function nativeArrowLabelGrab(source: SceneFile, id: string, at: Point, state: AppState): Point | null {
  const { map, elements } = bindingView(source);
  const arrow = map.get(id);
  if (arrow?.type !== "arrow" ||
      !(arrow.elbowed ? canEditCoreElbowGraph(source.elements, arrow) : canEditCoreLinearGraph(source.elements, arrow))) return null;
  try {
    const point = pointFrom<GlobalPoint>(at.x, at.y);
    const label = getBoundTextElement(arrow, map);
    if (!label || label.locked || !hitElementBoundText(point, arrow, map)) return null;
    const index = elements.findIndex(el => el.id === arrow.id);
    if (elements.slice(index + 1).some(el => el.id !== label.id &&
        (hitElementItself({ point, element: el, elementsMap: map, threshold: 8 / state.zoom.value }) ||
         hitElementBoundText(point, el, map)))) return null;
    const { x, y } = LinearElementEditor.getBoundTextElementPosition(arrow, label, map);
    return { x: at.x - x - label.width / 2, y: at.y - y - label.height / 2 };
  } catch { return null; }
}

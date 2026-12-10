import { getStrokeWidthByKey } from "@excalidraw/common";
import {
  CaptureUpdateAction, bindBindingElementToFixedPoint,
  getTextBindingForArrowEndpoint, getUnboundArrowEndpointAtPoint,
  hitElementItself, insertElementsWithFrameOrder, isArrowElement,
  isNonDeletedElement, LinearElementEditor, normalizeText, refreshTextDimensions,
} from "@excalidraw/element";
import { pointFrom, type GlobalPoint } from "@excalidraw/math";
import { DocumentActionTransaction } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawTextElement } from "@excalidraw/element/types";
import { nativeElementsMap } from "./coreAdapter";
import { frameAtNativePoint } from "./creation";
import { createText, type Point, type SceneFile } from "./scene";

export type NativeEndpointTextDraft = {
  arrowId: string;
  version: number;
  nonce: number;
  end: "start" | "end";
  seed: ExcalidrawTextElement;
};

/** The original arrow endpoint scan determines the candidate and the
 * original endpoint placement solver owns the alignment and anchor. */
export function beginNativeEndpointText(
  scene: SceneFile, at: Point, state: AppState,
): NativeEndpointTextDraft | null {
  if (state.viewModeEnabled || !state.isBindingEnabled) return null;
  try {
    const elements = scene.elements.filter(isNonDeletedElement);
    const map = nativeElementsMap({ elements });
    const point = pointFrom<GlobalPoint>(at.x, at.y);
    const endpoint = getUnboundArrowEndpointAtPoint(point, elements, map, state.zoom);
    if (!endpoint || scene.elements.filter(el => el.id === endpoint.arrow.id).length !== 1) return null;
    const hit = elements.findLast(el => hitElementItself({
      point, element: el, elementsMap: map, threshold: 8 / state.zoom.value,
    }));
    if (hit && hit.id !== endpoint.arrow.id &&
        elements.indexOf(hit) > elements.indexOf(endpoint.arrow)) return null;
    const binding = getTextBindingForArrowEndpoint(endpoint.arrow, endpoint.startOrEnd, map,
      getStrokeWidthByKey("text", state.currentItemStrokeWidthKey));
    if (!binding) return null;
    const seed = createText({ x: binding.anchor[0], y: binding.anchor[1] }, "", state,
      { textAlign: binding.textAlign, verticalAlign: binding.verticalAlign });
    return { arrowId: endpoint.arrow.id, version: endpoint.arrow.version, nonce: endpoint.arrow.versionNonce,
      end: endpoint.startOrEnd, seed };
  } catch { return null; }
}

export function previewNativeEndpointText(scene: SceneFile, draft: NativeEndpointTextDraft, value: string) {
  const originalText = normalizeText(value);
  try {
    const layout = refreshTextDimensions(draft.seed, null, nativeElementsMap(scene), originalText);
    if (!layout || ![layout.x, layout.y, layout.width, layout.height].every(Number.isFinite) ||
        layout.width < 0 || layout.height <= 0) return null;
    return { ...draft.seed, ...layout, originalText, autoResize: layout.autoResize ?? draft.seed.autoResize };
  } catch { return null; }
}

/** Insert and bind in a single guarded original Scene transaction. No
 * partial insertion, no moving the existing arrow to fit the new text. */
export function commitNativeEndpointText(
  source: SceneFile, draft: NativeEndpointTextDraft, value: string, state: AppState,
): SceneFile {
  if (state.viewModeEnabled || !value.trim() || source.elements.some(el => el.id === draft.seed.id)) return source;
  const sourceArrow = source.elements.find(el => el.id === draft.arrowId);
  if (!isArrowElement(sourceArrow) || sourceArrow.isDeleted || sourceArrow.locked ||
      sourceArrow.version !== draft.version || sourceArrow.versionNonce !== draft.nonce) return source;
  const text = previewNativeEndpointText(source, draft, value);
  if (!text) return source;
  const tx = new DocumentActionTransaction(source.elements, state);
  try {
    const core = tx.scene;
    const arrow = core.getNonDeletedElement(draft.arrowId);
    if (!isArrowElement(arrow) || arrow.locked ||
        arrow[draft.end === "start" ? "startBinding" : "endBinding"]) return source;
    const map = core.getNonDeletedElementsMap();
    const beforePoints = arrow.points.map((_, i) => LinearElementEditor.getPointAtIndexGlobalCoordinates(arrow, i, map));
    const binding = getTextBindingForArrowEndpoint(arrow, draft.end, map, text.strokeWidth);
    if (!binding) return source;
    const frame = frameAtNativePoint(core, { x: binding.anchor[0], y: binding.anchor[1] }, state);
    insertElementsWithFrameOrder(core, [{ ...text, frameId: frame?.id ?? null, isDeleted: false }]);
    const inserted = core.getNonDeletedElement(draft.seed.id);
    if (!inserted || inserted.type !== "text") return source;
    bindBindingElementToFixedPoint(arrow, inserted, draft.end, binding.fixedPoint, core);
    const afterArrow = core.getNonDeletedElement(draft.arrowId);
    if (!isArrowElement(afterArrow) || afterArrow.points.length !== beforePoints.length ||
        afterArrow.points.some((_, i) => {
          const point = LinearElementEditor.getPointAtIndexGlobalCoordinates(afterArrow, i, core.getNonDeletedElementsMap());
          return Math.hypot(point[0] - beforePoints[i][0], point[1] - beforePoints[i][1]) > 1e-4;
        })) return source;
    const attached = afterArrow[draft.end === "start" ? "startBinding" : "endBinding"];
    if (attached?.elementId !== inserted.id || attached.mode !== "orbit" ||
        inserted.boundElements?.filter(ref => ref.id === afterArrow.id && ref.type === "arrow").length !== 1) return source;
    const elements = tx.adopt("bindText", { elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
    return elements === source.elements ? source : { ...source, elements: [...elements] };
  } catch { return source; } finally { tx.destroy(); }
}

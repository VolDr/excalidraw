import { getFontString, TEXT_VIEWPORT_PADDING } from "@excalidraw/common";
import {
  dragNewTextElement, getEndpointBoundTextDragAnchor, getMinTextElementWidth,
  normalizeText, refreshTextDimensions, Scene,
} from "@excalidraw/element";
import { getTextMaxWrapWidth } from "@excalidraw/excalidraw/headless";
import type { ExcalidrawTextElement } from "@excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";
import { nativeElementsMap } from "./coreAdapter";
import { createText, type Point, type SceneFile } from "./scene";

export type NativeTextDraft = {
  seed: ExcalidrawTextElement;
  start: Point;
};

export function nativeTextWrapWidth(viewWidth: number, zoom: number) {
  return getTextMaxWrapWidth(viewWidth - 2 * TEXT_VIEWPORT_PADDING, zoom);
}

export function beginNativeFreeText(at: Point, state: AppState, grid: number | null): NativeTextDraft {
  const start = grid && grid > 0 ? { x: Math.floor(at.x / grid) * grid, y: Math.floor(at.y / grid) * grid } : at;
  const seed = createText(start, "", state);
  if (!grid) seed.y -= seed.fontSize * seed.lineHeight / 2;
  return { seed, start };
}

/** The original drag solver chooses fixed-width mode and minimum size. Only
 * the isolated draft participates; a cancelled gesture cannot touch the scene. */
export function resizeNativeTextDraft(draft: NativeTextDraft, pointerX: number,
  state: AppState, endpointBound: boolean): NativeTextDraft {
  const seed = structuredClone(draft.seed);
  const scene = new Scene([seed], { skipValidation: true });
  try {
    const current = scene.getNonDeletedElement(seed.id);
    if (!current || current.type !== "text") return draft;
    const anchor = endpointBound ? getEndpointBoundTextDragAnchor(current) :
      { anchorX: draft.start.x, anchorRatio: pointerX < draft.start.x ? 1 : 0 };
    dragNewTextElement({
      newElement: current, ...anchor, pointerX, zoom: state.zoom.value, scene,
      ...(endpointBound ? {} : { nextY: draft.start.y }),
    });
    const resized = scene.getNonDeletedElement(seed.id);
    if (!resized || resized.type !== "text" || ![resized.x, resized.y, resized.width, resized.height].every(Number.isFinite) ||
        resized.width <= 0 || resized.height <= 0 || resized.autoResize) return draft;
    return { ...draft, seed: { ...draft.seed, x: resized.x, y: resized.y, width: resized.width, height: resized.height, autoResize: false } };
  } catch { return draft; } finally { scene.destroy(); }
}

export function layoutNativeTextDraft(scene: SceneFile, seed: ExcalidrawTextElement, value: string, maxWidth?: number) {
  const originalText = normalizeText(value);
  try {
    const layout = refreshTextDimensions(seed, null, nativeElementsMap(scene), originalText, maxWidth);
    if (!layout || ![layout.x, layout.y, layout.width, layout.height].every(Number.isFinite) ||
        layout.width < 0 || layout.height <= 0) return null;
    return { ...seed, ...layout, originalText, autoResize: layout.autoResize ?? seed.autoResize };
  } catch { return null; }
}

export function nativeTextEditorMinWidth(element: Pick<ExcalidrawTextElement, "fontFamily" | "fontSize" | "lineHeight">) {
  return getMinTextElementWidth(getFontString(element), element.lineHeight);
}

import { normalizeText, refreshTextDimensions } from "@excalidraw/element";
import type { ExcalidrawTextElement } from "@excalidraw/element/types";
import { nativeElementsMap } from "./coreAdapter";
import type { SceneFile } from "./scene";

export type NativeTextLayout = Pick<ExcalidrawTextElement,
  "x" | "y" | "width" | "height" | "text" | "originalText" | "autoResize">;

/** Capture only geometry and content, never a document element or a reactive proxy. */
export function captureNativeWrappedBase(layout: NativeTextLayout): NativeTextLayout {
  const { x, y, width, height, text, originalText, autoResize } = layout;
  return { x, y, width, height, text, originalText, autoResize };
}

/** A text that reached the wrap limit remains fixed-width for the rest of the
 * editing session, even if its content is subsequently shortened. */
export function nativeTextLayout(scene: SceneFile, seed: ExcalidrawTextElement,
  value: string, maxWidth?: number, wrappedBase?: NativeTextLayout): NativeTextLayout | null {
  const base = seed.autoResize && wrappedBase && !wrappedBase.autoResize &&
    [wrappedBase.x, wrappedBase.y, wrappedBase.width, wrappedBase.height].every(Number.isFinite) &&
    wrappedBase.width > 0 && wrappedBase.height > 0
    ? { ...seed, ...wrappedBase } : seed;
  const originalText = normalizeText(value);
  try {
    const layout = refreshTextDimensions(base, null, nativeElementsMap(scene), originalText, maxWidth);
    if (!layout || ![layout.x, layout.y, layout.width, layout.height].every(Number.isFinite) ||
        layout.width < 0 || layout.height <= 0) return null;
    return { ...layout, originalText, autoResize: layout.autoResize ?? base.autoResize };
  } catch { return null; }
}

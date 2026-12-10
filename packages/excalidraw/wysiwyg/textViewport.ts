import { TEXT_MAX_WRAP_WIDTH } from "@excalidraw/common";

/** Shared maximum free-text width in scene units. Hosts supply their actual
 * available viewport width after side-panel insets and padding. */
export function getTextMaxWrapWidth(viewWidth: number, zoom: number): number {
  return Math.min(
    viewWidth > 0 && zoom > 0 ? viewWidth / zoom : Infinity,
    TEXT_MAX_WRAP_WIDTH,
  );
}

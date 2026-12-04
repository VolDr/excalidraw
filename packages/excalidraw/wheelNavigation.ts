import { MIN_ZOOM, ZOOM_STEP } from "@excalidraw/common";
import { resolveInputDevice } from "./appState";
import { getNormalizedZoom } from "./scene/normalize";
import { getViewportForZoomWithScrollConstraints } from "./viewport";
import type { AppState } from "./types";

export const WHEEL_BUTTON_MASK = 4;
type WheelInput = Pick<WheelEvent, "deltaX" | "deltaY" | "buttons" | "ctrlKey" | "metaKey" | "shiftKey">;
export type WheelNavigation =
  | { kind: "zoom"; deltaY: number }
  | { kind: "pan"; deltaX: number; deltaY: number };

/** Original mouse/trackpad and modifier mappings; no framework or DOM mutation. */
export function resolveWheelNavigation(event: WheelInput, inputDevice: AppState["inputDevice"]): WheelNavigation | null {
  const { deltaX, deltaY } = event;
  if (![deltaX, deltaY].every(Number.isFinite) || (!deltaX && !deltaY)) return null;
  const hasZoomModifier = event.metaKey || event.ctrlKey;
  const wheelHeld = !!(event.buttons & WHEEL_BUTTON_MASK);
  if (deltaY !== 0 && (wheelHeld || (!event.shiftKey &&
      (hasZoomModifier || resolveInputDevice(inputDevice) === "mouse")))) {
    return { kind: "zoom", deltaY };
  }
  if (event.shiftKey) {
    const delta = deltaY || deltaX;
    return { kind: "pan", deltaX: hasZoomModifier ? 0 : delta, deltaY: hasZoomModifier ? delta : 0 };
  }
  return { kind: "pan", deltaX, deltaY };
}

/** The original wheel zoom curve, bounds and pointer anchoring. */
export function wheelZoomViewport(state: AppState, viewportX: number, viewportY: number, deltaY: number) {
  if (![viewportX, viewportY, deltaY].every(Number.isFinite) || !deltaY) return null;
  const sign = Math.sign(deltaY);
  const absDelta = Math.abs(deltaY);
  const maxStep = ZOOM_STEP * 100;
  const delta = absDelta > maxStep ? maxStep * sign : deltaY;
  let newZoom = state.zoom.value - delta / 100;
  newZoom += Math.log10(Math.max(1, state.zoom.value)) * -sign * Math.min(1, absDelta / 20);
  const minZoom = state.scrollConstraints?.lockZoom ? state.scrollConstraints.zoom : MIN_ZOOM;
  const nextZoom = getNormalizedZoom(Math.max(newZoom, minZoom));
  if (nextZoom === state.zoom.value) return null;
  return getViewportForZoomWithScrollConstraints({ viewportX, viewportY, nextZoom }, state);
}

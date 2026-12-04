import { describe, expect, it } from "vitest";
import { getDefaultAppState, resolveWheelNavigation, wheelZoomViewport } from "@excalidraw/excalidraw/headless";
const event = { deltaX: 0, deltaY: 10, buttons: 0, ctrlKey: false, metaKey: false, shiftKey: false };
describe("shared wheel navigation", () => {
  it("uses mouse/trackpad and modifier mappings from the original host", () => {
    expect(resolveWheelNavigation(event, "mouse")).toEqual({ kind: "zoom", deltaY: 10 });
    expect(resolveWheelNavigation(event, "trackpad")).toEqual({ kind: "pan", deltaX: 0, deltaY: 10 });
    expect(resolveWheelNavigation(event, "auto")).toEqual({ kind: "pan", deltaX: 0, deltaY: 10 });
    expect(resolveWheelNavigation({ ...event, ctrlKey: true }, "trackpad")?.kind).toBe("zoom");
    expect(resolveWheelNavigation({ ...event, shiftKey: true }, "mouse")).toEqual({ kind: "pan", deltaX: 10, deltaY: 0 });
    expect(resolveWheelNavigation({ ...event, shiftKey: true, ctrlKey: true }, "mouse")).toEqual({ kind: "pan", deltaX: 0, deltaY: 10 });
    expect(resolveWheelNavigation({ ...event, buttons: 4, shiftKey: true }, "trackpad")?.kind).toBe("zoom");
  });
  it("keeps the cursor anchored across zoom", () => {
    const state = { ...getDefaultAppState(), width: 800, height: 600, scrollX: 25, scrollY: -10, offsetLeft: 0, offsetTop: 0 };
    const x = 340, y = 200;
    const next = wheelZoomViewport(state, x, y, -10)!;
    expect(next.zoom.value).toBeGreaterThan(state.zoom.value);
    expect(x / next.zoom.value - next.scrollX).toBeCloseTo(x / state.zoom.value - state.scrollX);
    expect(y / next.zoom.value - next.scrollY).toBeCloseTo(y / state.zoom.value - state.scrollY);
  });
});

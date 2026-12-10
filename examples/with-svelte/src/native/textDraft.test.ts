import { describe, expect, it } from "vitest";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { blankScene, replaceText } from "./scene";
import { captureNativeWrappedBase } from "./textLayout";
import { beginNativeFreeText, layoutNativeTextDraft, nativeTextWrapWidth, resizeNativeTextDraft } from "./textDraft";

describe("native text draft", () => {
  const state = getDefaultAppState();
  it("uses the original fixed-width drag solver in both directions", () => {
    const initial = beginNativeFreeText({ x: 200, y: 120 }, state, null);
    const right = resizeNativeTextDraft(initial, 340, state, false);
    const left = resizeNativeTextDraft(initial, 60, state, false);
    expect(right.seed).toMatchObject({ x: 200, y: 120, width: 140, autoResize: false });
    expect(left.seed).toMatchObject({ x: 60, y: 120, width: 140, autoResize: false });
    expect(initial.seed.autoResize).toBe(true);
    expect(resizeNativeTextDraft(initial, 201, state, false)).toBe(initial);
    const text = layoutNativeTextDraft(blankScene(), right.seed, "A very long line of text that must wrap within its rectangle.");
    expect(text?.width).toBe(140);
    expect(text?.autoResize).toBe(false);
  });
  it("uses the native viewport width and the original wrap limit", () => {
    expect(nativeTextWrapWidth(1000, 1)).toBe(800);
    expect(nativeTextWrapWidth(400, 2)).toBe(180);
    const initial = beginNativeFreeText({ x: 200, y: 120 }, state, null);
    const result = layoutNativeTextDraft(blankScene(), initial.seed, "Repeated text ".repeat(20), 100);
    expect(result?.autoResize).toBe(false);
    expect(result?.width).toBe(100);
  });
  it("keeps the wrap width when text is shortened again during one edit", () => {
    const initial = beginNativeFreeText({ x: 200, y: 120 }, state, null);
    const original = layoutNativeTextDraft(blankScene(), initial.seed, "Short")!;
    const scene = { ...blankScene(), elements: [original] };
    const wrapped = layoutNativeTextDraft(scene, original, "Repeated text ".repeat(20), 100)!;
    expect(wrapped.autoResize).toBe(false);
    const base = captureNativeWrappedBase(wrapped);
    const shortened = layoutNativeTextDraft(scene, original, "Short", 200, base)!;
    expect(shortened.width).toBe(100);
    expect(shortened.autoResize).toBe(false);
    const committed = replaceText(scene, original.id, "Short", 200, base);
    expect(committed.elements[0]).toMatchObject({ width: 100, autoResize: false, originalText: "Short" });
    expect(scene.elements[0]).toBe(original);
    expect(original.autoResize).toBe(true);
  });
  it("uses grid origin rather than caret centering for a snapped draft", () => {
    const initial = beginNativeFreeText({ x: 109, y: 131 }, state, 20);
    expect(initial.start).toEqual({ x: 100, y: 120 });
    expect(initial.seed.y).toBe(120);
  });
});

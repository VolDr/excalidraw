import { describe, expect, it } from "vitest";
import { normalizeTextInputSelection, getCaretPanelPanX, getCaretViewportPan } from "./textCaret";

describe("shared WYSIWYG caret helpers", () => {
  it("normalizes pasted tabs without dropping the selected range", () => {
    expect(normalizeTextInputSelection({ value: "a\tb", selectionStart: 2, selectionEnd: 3 }))
      .toEqual({ value: "a        b", selectionStart: 9, selectionEnd: 10 });
  });
  it("only pans when the caret is outside the visible viewport", () => {
    expect(getCaretViewportPan({ left: 10, right: 12, top: 20, bottom: 40 }, 100, 100, 5)).toEqual({ x: 0, y: 0 });
    expect(getCaretViewportPan({ left: 110, right: 112, top: -10, bottom: 10 }, 100, 100, 5)).toEqual({ x: -17, y: 15 });
  });
  it("does not oscillate when a rotated caret exceeds viewport height", () => {
    expect(getCaretViewportPan({ left: 20, right: 21, top: -25, bottom: 125 }, 100, 100, 5)).toEqual({ x: 0, y: 0 });
  });
  it("follows a caret covered by a side panel, not one outside its vertical range", () => {
    const panel = { left: 70, right: 100, top: 20, bottom: 80 };
    expect(getCaretPanelPanX({ left: 80, right: 81, top: 40, bottom: 60 }, panel, 100, 5)).toBe(-16);
    expect(getCaretPanelPanX({ left: 80, right: 81, top: 0, bottom: 10 }, panel, 100, 5)).toBe(0);
  });
});

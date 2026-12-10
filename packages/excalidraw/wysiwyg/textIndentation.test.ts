import { describe, expect, it } from "vitest";
import { changeTextIndentation } from "./textIndentation";

describe("shared text indentation", () => {
  it("indents all selected lines and preserves selection offsets", () => {
    expect(changeTextIndentation({ value: "a\nb", selectionStart: 0, selectionEnd: 3 }, false))
      .toEqual({ value: "    a\n    b", selectionStart: 4, selectionEnd: 11 });
  });
  it("outdents partial indentation without shifting selection too far", () => {
    expect(changeTextIndentation({ value: " a\n  b", selectionStart: 1, selectionEnd: 6 }, true))
      .toEqual({ value: "a\nb", selectionStart: 0, selectionEnd: 3 });
  });
  it("retains a caret within the removed whitespace at the line start", () => {
    expect(changeTextIndentation({ value: "    text", selectionStart: 2, selectionEnd: 2 }, true))
      .toEqual({ value: "text", selectionStart: 0, selectionEnd: 0 });
  });
  it("preserves indentation on unselected lines and no-op outdents", () => {
    const state = { value: "    a\nb", selectionStart: 6, selectionEnd: 7 };
    expect(changeTextIndentation(state, true)).toEqual(state);
    expect(changeTextIndentation({ value: "a\nb", selectionStart: 2, selectionEnd: 2 }, false))
      .toEqual({ value: "a\n    b", selectionStart: 6, selectionEnd: 6 });
  });
  it("handles an empty text and a selection ending at the start of a line", () => {
    expect(changeTextIndentation({ value: "", selectionStart: 0, selectionEnd: 0 }, false))
      .toEqual({ value: "    ", selectionStart: 4, selectionEnd: 4 });
    expect(changeTextIndentation({ value: "a\nb", selectionStart: 0, selectionEnd: 2 }, false))
      .toEqual({ value: "    a\n    b", selectionStart: 4, selectionEnd: 10 });
  });
});

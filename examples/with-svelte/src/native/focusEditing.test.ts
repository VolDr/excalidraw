import { describe, expect, it } from "vitest";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { getCoreArrowRaiseTarget } from "@excalidraw/element";
import { blankScene, createShape } from "./scene";
import { insertNativeCreatedElement } from "./creation";
import { nativeFocusEditor } from "./bindingFeedback";

describe("native focus editing eligibility", () => {
  const state = getDefaultAppState();
  it("uses a bound arrow editor without mutating its document", () => {
    const box = createShape("rectangle", { x: 100, y: 100 }, { x: 200, y: 180 });
    const scene = { ...blankScene(), elements: [box] };
    const start = { x: 260, y: 140 }, end = { x: 205, y: 140 };
    const raw = createShape("arrow", start, end, state);
    const document = insertNativeCreatedElement(scene, raw, state, {
      start, end, elbowed: false, bindingEnabled: true, angleLocked: false, altKey: false, gridSize: null,
    });
    const snapshot = JSON.stringify(document);
    const arrow = document.elements.find(el => el.id === raw.id);
    expect(arrow?.type).toBe("arrow");
    if (arrow?.type !== "arrow") throw Error("Expected arrow");
    expect(arrow.endBinding?.elementId).toBe(box.id);
    expect(nativeFocusEditor(document, arrow.id)?.elementId).toBe(arrow.id);
    expect(nativeFocusEditor(scene, box.id)).toBeNull();
    expect(JSON.stringify(document)).toBe(snapshot);
    const target = document.elements.find(el => el.id === box.id)!;
    expect(getCoreArrowRaiseTarget([arrow, target], arrow.id, "end")).toBe(target.id);
    expect(getCoreArrowRaiseTarget([target, arrow], arrow.id, "end")).toBeNull();
    expect(getCoreArrowRaiseTarget([arrow, { ...target, locked: true }], arrow.id, "end")).toBeNull();
  });
});

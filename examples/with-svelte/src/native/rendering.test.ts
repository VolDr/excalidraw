import { describe, expect, it } from "vitest";
import { getDefaultAppState, getRenderableElementsMap, getVisibleCanvasElements, getStaticCanvasAppState } from "@excalidraw/excalidraw/headless";
import { isNonDeletedElement } from "@excalidraw/element";
import { createShape, createText } from "./scene";

describe("shared native render-list policy", () => {
  it("culls off-screen objects while retaining the full relationship map", () => {
    const near = createShape("rectangle", { x: 10, y: 10 }, { x: 60, y: 60 });
    const far = createShape("rectangle", { x: 10000, y: 10000 }, { x: 10100, y: 10100 });
    const { elementsMap } = getRenderableElementsMap({
      elements: [near, far].filter(isNonDeletedElement), editingTextElement: null, newElement: null,
    });
    const state = { ...getDefaultAppState(), width: 800, height: 600, scrollX: 0, scrollY: 0, offsetLeft: 0, offsetTop: 0 };
    expect(getVisibleCanvasElements({ ...state, elementsMap }).map(el => el.id)).toEqual([near.id]);
    expect(elementsMap.has(far.id)).toBe(true);
    expect(getVisibleCanvasElements({ ...state, scrollX: -10000, scrollY: -10000, elementsMap }).map(el => el.id)).toEqual([far.id]);
  });
  it("hides the locally edited text only from the render map", () => {
    const text = createText({ x: 20, y: 20 }, "example");
    const box = createShape("rectangle", { x: 0, y: 0 }, { x: 80, y: 80 });
    if (!isNonDeletedElement(text)) throw Error("Expected live text");
    const elements = [box, text].filter(isNonDeletedElement);
    const { elementsMap } = getRenderableElementsMap({ elements, editingTextElement: text, newElement: null });
    expect(elementsMap.has(text.id)).toBe(false);
    expect(elementsMap.has(box.id)).toBe(true);
    expect(elements).toHaveLength(2);
  });
  it("does not invalidate the static-state projection for interactive-only search", () => {
    const state = getDefaultAppState();
    expect(getStaticCanvasAppState({ ...state, searchMatches: { focusedId: null, matches: [] } })).toEqual(getStaticCanvasAppState(state));
  });
});

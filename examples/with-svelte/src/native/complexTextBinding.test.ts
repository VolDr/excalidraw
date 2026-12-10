import { describe, expect, it } from "vitest";
import { getCoreTextBindingPair } from "@excalidraw/excalidraw/headless";
import { createShape, createText } from "./scene";
import type { ExcalidrawArrowElement } from "@excalidraw/element/types";

describe("shared caption binding preflight", () => {
  it("allows an incoming arrow to transfer to a grouped bindable owner", () => {
    const owner = {...createShape("rectangle", {x: 0, y: 0}, {x: 180, y: 80}), groupIds: ["group"]};
    const text = {...createText({x: 220, y: 30}, "Caption"), groupIds: ["group"]};
    const arrow = {...createShape("arrow", {x: 300, y: 30}, {x: 400, y: 80}), endBinding: { elementId: text.id, mode: "orbit", fixedPoint: [0.5, 0.5] }} as ExcalidrawArrowElement;
    const source = {...text, boundElements: [{id: arrow.id, type: "arrow" as const}]};
    expect(getCoreTextBindingPair([owner, source, arrow], [owner.id, source.id])).toEqual({text: source, container: owner});
    expect(getCoreTextBindingPair([owner, source, {...arrow, locked: true}], [owner.id, source.id])).toBeNull();
    expect(getCoreTextBindingPair([owner, source], [owner.id, source.id])).toBeNull();
    expect(getCoreTextBindingPair([owner, {...source, groupIds: ["other"]}, arrow], [owner.id, source.id])).toBeNull();
  });
});

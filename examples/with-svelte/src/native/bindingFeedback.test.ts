import { describe, expect, it } from "vitest";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { blankScene, createShape } from "./scene";
import { nativeBindingHover, stageNativeArrowDraft } from "./bindingFeedback";
import { insertNativeCreatedElement } from "./creation";

describe("native arrow binding feedback", () => {
  const state = getDefaultAppState();
  it("uses the core hover target and excludes a locked target", () => {
    const box = createShape("rectangle", { x: 100, y: 100 }, { x: 200, y: 180 });
    const scene = { ...blankScene(), elements: [box] };
    const point = { x: 205, y: 140 };
    expect(nativeBindingHover(scene, point, state, false, true)?.element.id).toBe(box.id);
    expect(nativeBindingHover({ ...scene, elements: [{ ...box, locked: true }] }, point, state, false, true)).toBeNull();
    expect(nativeBindingHover(scene, point, state, false, false)?.midPoint).toBeUndefined();
  });

  it("stages the same document content as creation and does not mutate the source", () => {
    const box = createShape("rectangle", { x: 100, y: 100 }, { x: 200, y: 180 });
    const scene = { ...blankScene(), elements: [box] };
    const start = { x: 260, y: 140 }, end = { x: 205, y: 140 };
    const arrow = createShape("arrow", start, end, state);
    const opts = { start, end, elbowed: false, bindingEnabled: true, angleLocked: false, altKey: false, gridSize: null };
    const snapshot = JSON.stringify(scene);
    const staged = stageNativeArrowDraft(scene, arrow, state, opts);
    const committed = insertNativeCreatedElement(scene, arrow, state, opts);
    const content = (document: typeof scene) => document.elements.map(({ version, versionNonce, updated, ...el }) => el);
    expect(staged.document).not.toBe(scene);
    expect(content(staged.document)).toEqual(content(committed));
    expect(JSON.stringify(scene)).toBe(snapshot);
    expect(stageNativeArrowDraft(scene, arrow, state, { ...opts, bindingEnabled: false }).document).toBe(scene);
  });

  it("routes an unbound elbow before committing", () => {
    const scene = blankScene();
    const start = { x: 0, y: 0 }, end = { x: 160, y: 90 };
    const arrow = createShape("arrow", start, end, state);
    const staged = stageNativeArrowDraft(scene, arrow, state, {
      start, end, elbowed: true, bindingEnabled: false, angleLocked: false, altKey: false, gridSize: null,
    });
    const result = staged.document.elements.find(el => el.id === arrow.id);
    expect(result?.type).toBe("arrow");
    if (result?.type !== "arrow") throw Error("Expected routed arrow");
    expect(result.elbowed).toBe(true);
    expect(result.points.every((p, i) => !i || p[0] === result.points[i-1][0] || p[1] === result.points[i-1][1])).toBe(true);
    expect(staged.suggestion).toBeNull();
  });
});

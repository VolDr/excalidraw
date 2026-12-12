import { describe, expect, it } from "vitest";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { originalContainerCache } from "@excalidraw/element";
import { blankScene, createShape } from "./scene";
import { previewNativeCaption } from "./stickyNotes";

describe("native live caption staging", () => {
  it("stages a real caption graph without mutating source or leaking the layout cache", () => {
    const owner = createShape("rectangle", { x: 10, y: 10 }, { x: 140, y: 70 });
    const scene = { ...blankScene(), elements: [owner] };
    const prior = { height: owner.height };
    originalContainerCache[owner.id] = prior;
    try {
      const stage = previewNativeCaption(scene, owner.id, "Long text\n".repeat(12), getDefaultAppState());
      expect(stage?.document).not.toBe(scene);
      expect(stage?.label?.containerId).toBe(owner.id);
      expect(stage?.hiddenId).toBe(stage?.label?.id);
      expect(stage?.document.elements.find(el => el.id === owner.id)?.height).toBeGreaterThan(owner.height);
      expect(scene.elements).toEqual([owner]);
      expect(originalContainerCache[owner.id]).toBe(prior);
      expect(prior.height).toBe(owner.height);
      const deleted = previewNativeCaption(stage!.document, owner.id, "", getDefaultAppState());
      expect(deleted?.document.elements.find(el => el.id === stage?.label?.id)?.isDeleted).toBe(true);
      expect(deleted?.label?.id).toBe(stage?.label?.id);
    } finally { delete originalContainerCache[owner.id]; }
  });
});


it("lays out an empty new caption before typing without committing a label", () => {
  const owner = createShape("rectangle", { x: 10, y: 10 }, { x: 250, y: 170 });
  const scene = { ...blankScene(), elements: [owner] };
  const state = { ...getDefaultAppState(), width: 800, height: 600, offsetTop: 0, offsetLeft: 0 };
  const empty = previewNativeCaption(scene, owner.id, "", state);
  expect(empty?.document).toBe(scene);
  expect(empty?.hiddenId).toBeNull();
  expect(empty?.label).toMatchObject({ containerId: owner.id, originalText: "", text: "" });
  expect(Number.isFinite(empty?.label?.x)).toBe(true);
  expect(Number.isFinite(empty?.label?.y)).toBe(true);
  expect(empty?.label?.height).toBeGreaterThan(0);
  expect(scene.elements).toEqual([owner]);
  const typed = previewNativeCaption(scene, owner.id, "Caption", state);
  expect(typed?.document).not.toBe(scene);
  expect(typed?.label?.originalText).toBe("Caption");
});

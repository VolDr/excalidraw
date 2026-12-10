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

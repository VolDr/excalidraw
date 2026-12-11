import { describe, expect, it } from "vitest";
import { CoreEditorSession, getSelectionTransformHandleAt, getTransformHandles, isNonDeletedElement } from "@excalidraw/element";
import { createUserAgentDescriptor, getFormFactor } from "@excalidraw/common";
import { blankScene, createShape } from "./scene";
import { coreHandleLocations, pickHandle } from "./transforms";

describe("native handles use the core zoom geometry", () => {
  it("locates corner and rotation handles exactly where Excalidraw reports them", () => {
    const box = createShape("rectangle", { x: 50, y: 20 }, { x: 170, y: 130 });
    const scene = { ...blankScene(), elements: [box] };
    const locations = coreHandleLocations(box, 2, scene);
    const original = getTransformHandles(
      box,
      { value: 2 } as Parameters<typeof getTransformHandles>[1],
      new Map([[box.id, box]]) as Parameters<typeof getTransformHandles>[2],
    );
    expect(locations).not.toBeNull();
    expect(locations!.nw.x).toBeCloseTo(original.nw![0] + original.nw![2] / 2);
    expect(locations!.rotate.y).toBeCloseTo(original.rotation![1] + original.rotation![3] / 2);
    expect(pickHandle(box, locations!.nw, 4, scene, 2)).toBe("nw");
    expect(pickHandle(box, locations!.rotate, 4, scene, 2)).toBe("rotate");
  });

  it("rejects invalid zoom and locked selections", () => {
    const box = createShape("diamond", { x: 0, y: 0 }, { x: 100, y: 100 });
    const scene = { ...blankScene(), elements: [box] };
    expect(coreHandleLocations(box, 0, scene)).toBeNull();
    expect(coreHandleLocations({ ...box, locked: true }, 1, scene)).toBeNull();
  });
});


describe("shared selection-tool handle admission", () => {
  it("uses the same single-element hit testing and excludes the link selector", () => {
    const box = createShape("rectangle", { x: 30, y: 40 }, { x: 230, y: 160 });
    if (!isNonDeletedElement(box)) throw Error("Expected live shape");
    const scene = { ...blankScene(), elements: [box] };
    const session = new CoreEditorSession(scene);
    try {
      const state = { ...session.controller.getAppState(), selectedElementIds: { [box.id]: true } };
      const map = new Map([[box.id, box]]);
      const editorInterface = {
        formFactor: getFormFactor(1200, 900),
        desktopUIMode: "full" as const,
        userAgent: createUserAgentDescriptor("Mozilla/5.0"),
        isTouchScreen: false, canFitSidebar: true, isLandscape: true,
      };
      const corner = getTransformHandles(box, state.zoom, map, "mouse").se!;
      const x = corner[0] + corner[2] / 2, y = corner[1] + corner[3] / 2;
      expect(getSelectionTransformHandleAt([box], [box], state, map, x, y, "mouse", editorInterface)?.transformHandleType).toBe("se");
      expect(getSelectionTransformHandleAt([box], [box], {
        ...state, openDialog: { name: "elementLinkSelector" },
      } as typeof state, map, x, y, "mouse", editorInterface)).toBeNull();
      const line = createShape("line", { x: 30, y: 40 }, { x: 230, y: 160 });
      if (!isNonDeletedElement(line)) throw Error("Expected live line");
      expect(getSelectionTransformHandleAt([line], [line], {
        ...state, selectedElementIds: { [line.id]: true },
      }, new Map([[line.id, line]]), x, y, "mouse", editorInterface)).toBeNull();
    } finally { session.destroy(); }
  });
});

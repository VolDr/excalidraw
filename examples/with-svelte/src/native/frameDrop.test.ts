import { describe, expect, it } from "vitest";
import { blankScene, createShape } from "./scene";
import { createNativeFrameWithCore } from "./frames";
import { moveSelection } from "./transforms";
import { previewNativeFrameDrop, reconcileNativeFrameDrop, reconcileNativeFrameDropWithState } from "./frameDrop";
import { groupSelection } from "./groups";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { CoreEditorSession } from "@excalidraw/element";

describe("original Excalidraw frame membership on pointer drop", () => {
  it("adopts a dragged independent shape when dropped inside a frame", () => {
    const box = createShape("rectangle", { x: 250, y: 55 }, { x: 315, y: 110 });
    const created = createNativeFrameWithCore(
      { ...blankScene(), elements: [box] },
      { x: 10, y: 10 }, { x: 170, y: 165 },
    );
    if (!created) throw Error("Core frame fixture failed");
    const moved = moveSelection(created.scene, [box.id], -200, 0);
    const pointer = { x: 70, y: 75 };
    const feedback = previewNativeFrameDrop(created.scene, moved, [box.id], pointer, getDefaultAppState());
    expect(feedback.selectedElementsAreBeingDragged).toBe(true);
    expect(feedback.frameToHighlight?.id).toBe(created.frame.id);
    const dropped = reconcileNativeFrameDrop(
      created.scene, moved, [box.id], pointer,
    );
    expect(dropped.elements.find((el) => el.id === box.id)?.frameId)
      .toBe(created.frame.id);
    expect(created.scene.elements.find((el) => el.id === box.id)?.frameId)
      .toBeNull();
  });

  it("releases a framed independent shape after dropping fully outside", () => {
    const box = createShape("rectangle", { x: 50, y: 40 }, { x: 120, y: 100 });
    const created = createNativeFrameWithCore(
      { ...blankScene(), elements: [box] },
      { x: 10, y: 10 }, { x: 165, y: 150 },
    );
    if (!created) throw Error("Core frame fixture failed");
    const moved = moveSelection(created.scene, [box.id], 250, 0);
    const dropped = reconcileNativeFrameDrop(
      created.scene, moved, [box.id], { x: 360, y: 70 },
    );
    expect(dropped.elements.find((el) => el.id === box.id)?.frameId).toBeNull();
    expect(created.scene.elements.find((el) => el.id === box.id)?.frameId)
      .toBe(created.frame.id);
  });
});

describe("transient frame feedback", () => {
  it("does not alter the document and clears on return to origin", () => {
    const box = createShape("rectangle", { x: 250, y: 55 }, { x: 315, y: 110 });
    const created = createNativeFrameWithCore({ ...blankScene(), elements: [box] },
      { x: 10, y: 10 }, { x: 170, y: 165 });
    if (!created) throw Error("Expected frame");
    const moved = moveSelection(created.scene, [box.id], -200, 0);
    const state = getDefaultAppState();
    const before = JSON.stringify(moved);
    expect(previewNativeFrameDrop(created.scene, moved, [box.id], { x: 70, y: 75 }, state).frameToHighlight?.id).toBe(created.frame.id);
    expect(JSON.stringify(moved)).toBe(before);
    expect(previewNativeFrameDrop(created.scene, created.scene, [box.id], { x: 70, y: 75 }, state)).toEqual({
      frameToHighlight: null, selectedElementsAreBeingDragged: false,
    });
    expect(previewNativeFrameDrop(created.scene, moved, [box.id], { x: 70, y: 75 }, { ...state, editingGroupId: "unrelated-group" })).toEqual({
      frameToHighlight: null, selectedElementsAreBeingDragged: false,
    });
  });
  it("does not highlight a locked target frame", () => {
    const box = createShape("rectangle", { x: 250, y: 55 }, { x: 315, y: 110 });
    const created = createNativeFrameWithCore({ ...blankScene(), elements: [box] },
      { x: 10, y: 10 }, { x: 170, y: 165 });
    if (!created) throw Error("Expected frame");
    const source = { ...created.scene, elements: created.scene.elements.map(el => el.id === created.frame.id ? { ...el, locked: true } : el) };
    const moved = moveSelection(source, [box.id], -200, 0);
    expect(previewNativeFrameDrop(source, moved, [box.id], { x: 70, y: 75 }, getDefaultAppState()).frameToHighlight).toBeNull();
  });
});

describe("edited group frame transfer", () => {
  it("extracts a complete nested child group, dissolves its singleton parent and preserves unrelated groups", () => {
    const a = createShape("rectangle", { x: 250, y: 40 }, { x: 290, y: 80 });
    const b = createShape("ellipse", { x: 305, y: 40 }, { x: 345, y: 80 });
    const c = createShape("diamond", { x: 375, y: 40 }, { x: 415, y: 80 });
    const independent = { ...createShape("rectangle", { x: 500, y: 30 }, { x: 540, y: 80 }), groupIds: ["unrelated-imported-group"] };
    const inner = groupSelection({ ...blankScene(), elements: [a,b,c,independent] }, [a.id,b.id]);
    const outer = groupSelection(inner.scene, [a.id,b.id,c.id]);
    if (!inner.groupId || !outer.groupId) throw Error("Expected nested groups");
    const created = createNativeFrameWithCore(outer.scene, { x: 10, y: 10 }, { x: 200, y: 180 });
    if (!created) throw Error("Expected frame");
    const state = { ...getDefaultAppState(), editingGroupId: outer.groupId };
    const moved = moveSelection(created.scene, [a.id,b.id], -220, 0, outer.groupId);
    const pointer = { x: 55, y: 60 };
    expect(previewNativeFrameDrop(created.scene, moved, [a.id,b.id], pointer, state).frameToHighlight?.id).toBe(created.frame.id);
    const result = reconcileNativeFrameDropWithState(created.scene, moved, [a.id,b.id], pointer, state);
    expect(result.editingGroupId).toBeNull();
    for (const id of [a.id,b.id]) {
      const item = result.scene.elements.find(el => el.id === id);
      expect(item?.frameId).toBe(created.frame.id);
      expect(item?.groupIds).toEqual([inner.groupId]);
    }
    expect(result.scene.elements.find(el => el.id === c.id)?.groupIds).toEqual([]);
    expect(result.scene.elements.find(el => el.id === independent.id)?.groupIds).toEqual(independent.groupIds);
    expect(created.scene.elements.find(el => el.id === a.id)?.groupIds).toEqual([inner.groupId,outer.groupId]);
    expect(reconcileNativeFrameDropWithState(created.scene, moved, [a.id], pointer, state).scene).toBe(moved);
  });
});

describe("mixed frame-root and independent shape drop", () => {
  it("transfers only the independent root, not the selected frame or its child", () => {
    const child = createShape("rectangle", { x: 410, y: 40 }, { x: 450, y: 80 });
    const outside = createShape("diamond", { x: 250, y: 40 }, { x: 290, y: 80 });
    const from = createNativeFrameWithCore({ ...blankScene(), elements: [child, outside] }, { x: 380,y: 10 }, { x: 500,y: 130 });
    if (!from) throw Error("Expected source frame");
    const target = createNativeFrameWithCore(from.scene, { x: 10,y: 10 }, { x: 160,y: 130 });
    if (!target) throw Error("Expected target frame");
    const ids = [from.frame.id, outside.id];
    const session = new CoreEditorSession(target.scene);
    try {
      const moved = session.previewDragDocument(target.scene, ids, -220, 0);
      expect(moved).not.toBe(target.scene);
      const pointer = { x: 55, y: 60 };
      expect(previewNativeFrameDrop(target.scene, moved, ids, pointer, getDefaultAppState()).frameToHighlight?.id).toBe(target.frame.id);
      const dropped = reconcileNativeFrameDrop(target.scene, moved, ids, pointer);
      expect(dropped.elements.find(el => el.id === outside.id)?.frameId).toBe(target.frame.id);
      expect(dropped.elements.find(el => el.id === from.frame.id)?.frameId).toBeNull();
      expect(dropped.elements.find(el => el.id === child.id)?.frameId).toBe(from.frame.id);
    } finally { session.destroy(); }
  });
});

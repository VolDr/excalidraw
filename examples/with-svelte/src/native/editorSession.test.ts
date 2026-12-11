import { getCommonBounds, CoreEditorSession, changeCoreDocumentGroups, deleteCoreDocumentElements, validateFractionalIndices, getCoreLinearVertexSelection, canDeleteCoreLinearVertices } from "@excalidraw/element";
import { describe, expect, it } from "vitest";
import type { NullableGridSize } from "@excalidraw/excalidraw/types";

import { blankScene, createShape } from "./scene";
import { createNativeFrameWithCore } from "./frames";
import { convertArrowToElbow } from "./lines";
import { editDocumentCaption, getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { indexInsertedNativeElements } from "./ordering";

describe("framework-independent editor session commands", () => {
  it("previews core dragging from the original pointer-down scene without mutating it", () => {
    const first = createShape("rectangle", { x: 10, y: 20 }, { x: 80, y: 90 });
    const second = createShape("ellipse", { x: 130, y: 40 }, { x: 220, y: 130 });
    const original = {
      ...blankScene(),
      elements: [first, second],
      appState: { viewBackgroundColor: "#fdfaf3", gridSize: 16 },
      files: { ignored: { data: "metadata" } },
    };
    const session = new CoreEditorSession(original);
    try {
      const preview = session.previewDragDocument(original, [first.id], 12, -7);
      expect(preview).not.toBe(original);
      expect(preview.elements[0].x).toBe(first.x + 12);
      expect(preview.elements[0].y).toBe(first.y - 7);
      expect(preview.elements[1]).toBe(second);
      expect(preview.appState).toBe(original.appState);
      expect(preview.files).toBe(original.files);
      expect(original.elements[0].x).toBe(10);
      expect(session.document).toBe(original);

      const nextPreview = session.previewDragDocument(original, [first.id], 24, -7);
      expect(nextPreview.elements[0].x).toBe(first.x + 24);
      session.commit(original, preview);
      expect(session.undo().elements[0].x).toBe(first.x);
      expect(session.redo().elements[0].x).toBe(first.x + 12);
    } finally {
      session.destroy();
    }
  });

  it("refuses duplicate, locked and unknown selected IDs before drag or transform", () => {
    const first = createShape("rectangle", { x: 10, y: 20 }, { x: 80, y: 90 });
    const locked = { ...createShape("ellipse", { x: 90, y: 20 }, { x: 150, y: 80 }), locked: true };
    const original = { ...blankScene(), elements: [first, locked] };
    const session = new CoreEditorSession(original);
    try {
      expect(session.previewDragDocument(original, [first.id, first.id], 20, 0)).toBe(original);
      expect(session.previewDragDocument(original, [locked.id], 20, 0)).toBe(original);
      expect(session.previewDragDocument(original, ["missing"], 20, 0)).toBe(original);
      expect(session.previewTransformDocument(original, [locked.id], "se", { x: 180, y: 90 })).toBe(original);
      expect(session.previewTransformDocument(original, [first.id], "se", { x: NaN, y: 90 })).toBe(original);
    } finally {
      session.destroy();
    }
  });

  it("deletes with core reciprocal-cleanup semantics and keeps external metadata", () => {
    const first = createShape("rectangle", { x: 12, y: 30 }, { x: 102, y: 120 });
    const second = createShape("diamond", { x: 150, y: 30 }, { x: 210, y: 90 });
    const original = { ...blankScene(), elements: [first, second], files: { keep: 1 } };
    const session = new CoreEditorSession(original);
    try {
      const deleted = session.previewDeleteDocument(original, new Set([first.id]));
      expect(deleted.elements[0].isDeleted).toBe(true);
      expect(deleted.elements[1]).toBe(second);
      expect(deleted.files).toBe(original.files);
      expect(original.elements[0].isDeleted).toBe(false);
      expect(session.previewDeleteDocument(original, new Set(["missing"]))).toBe(original);
      expect(deleteCoreDocumentElements(original, new Set([first.id])).elements[0].isDeleted).toBe(true);
    } finally {
      session.destroy();
    }
  });
  it("moves layers using core fractional-index repair and retains unrelated objects", () => {
    const empty = blankScene();
    const elements = [
      createShape("rectangle", { x: 0, y: 0 }, { x: 50, y: 50 }),
      createShape("ellipse", { x: 80, y: 0 }, { x: 130, y: 50 }),
      createShape("diamond", { x: 150, y: 0 }, { x: 200, y: 50 }),
    ];
    const source = indexInsertedNativeElements(empty, { ...empty, elements });
    const session = new CoreEditorSession(source);
    try {
      const next = session.previewReorderDocument(source, [elements[0].id], "forward");
      expect(next.elements.map((element) => element.id)).toEqual([
        elements[1].id, elements[0].id, elements[2].id,
      ]);
      validateFractionalIndices(next.elements, {
        includeBoundTextValidation: false, shouldThrow: true, ignoreLogs: true,
      });
      expect(next.elements[2]).toBe(source.elements[2]);
      expect(source.elements[0].id).toBe(elements[0].id);
      expect(session.previewReorderDocument(source, [elements[0].id, elements[0].id], "top")).toBe(source);
      session.commit(source, next);
      expect(session.undo().elements.map((element) => element.id)).toEqual(
        source.elements.map((element) => element.id),
      );
      expect(session.redo().elements.map((element) => element.id)).toEqual(
        next.elements.map((element) => element.id),
      );
    } finally {
      session.destroy();
    }
  });

  it("aligns via original core and keeps a consistent document transaction", () => {
    const left = createShape("rectangle", { x: 10, y: 20 }, { x: 60, y: 70 });
    const right = createShape("ellipse", { x: 100, y: 90 }, { x: 150, y: 140 });
    const source = { ...blankScene(), elements: [left, right] };
    const session = new CoreEditorSession(source);
    try {
      const aligned = session.previewLayoutDocument(source, [left.id, right.id], {
        kind: "align", alignment: { axis: "x", position: "start" },
      });
      expect(aligned.elements[0].x).toBe(10);
      expect(aligned.elements[1].x).toBe(10);
      expect(session.previewLayoutDocument(source, [left.id], {
        kind: "align", alignment: { axis: "x", position: "center" },
      })).toBe(source);
      expect(source.elements[1].x).toBe(100);
    } finally {
      session.destroy();
    }
  });

  it("groups and ungroups nested members in one core operation without geometry rewrites", () => {
    const first = createShape("rectangle", { x: 10, y: 10 }, { x: 60, y: 60 });
    const second = createShape("ellipse", { x: 80, y: 10 }, { x: 130, y: 60 });
    const unrelated = createShape("diamond", { x: 160, y: 10 }, { x: 210, y: 60 });
    const source = {
      ...blankScene(),
      elements: [
        { ...first, groupIds: ["inner"] },
        { ...second, groupIds: ["inner"] },
        unrelated,
      ],
      files: { marker: { id: "keep" } },
    };
    const session = new CoreEditorSession(source);
    try {
      const ids = new Set([first.id, second.id, unrelated.id]);
      const grouped = session.previewGroupMembershipDocument(source, ids, {
        kind: "add", groupIds: ["outer"],
      });
      expect(grouped).not.toBe(source);
      expect(grouped.elements[0].groupIds).toEqual(["inner", "outer"]);
      expect(grouped.elements[1].groupIds).toEqual(["inner", "outer"]);
      expect(grouped.elements[2].groupIds).toEqual(["outer"]);
      expect(grouped.elements.map((element) => element.x)).toEqual(source.elements.map((element) => element.x));
      expect(grouped.files).toBe(source.files);
      expect(source.elements[0].groupIds).toEqual(["inner"]);
      expect(changeCoreDocumentGroups(grouped, ids, {
        kind: "remove", groupIds: ["outer"],
      }).elements.map((element) => element.groupIds)).toEqual([
        ["inner"], ["inner"], [],
      ]);
      expect(session.previewGroupMembershipDocument(grouped, ids, {
        kind: "add", groupIds: ["outer"],
      })).toBe(grouped);
    } finally {
      session.destroy();
    }
  });

  it("assigns Excalidraw fractional indices on session commits, not in Svelte", () => {
    const empty = blankScene();
    const first = createShape("rectangle", { x: 0, y: 0 }, { x: 40, y: 40 });
    const baseline = indexInsertedNativeElements(empty, {
      ...empty, elements: [first],
    });
    const second = createShape("ellipse", { x: 70, y: 0 }, { x: 110, y: 40 });
    const pending = { ...baseline, elements: [...baseline.elements, second] };
    const session = new CoreEditorSession(baseline);
    try {
      const committed = session.commit(baseline, pending);
      validateFractionalIndices(committed.elements, {
        includeBoundTextValidation: false, shouldThrow: true, ignoreLogs: true,
      });
      expect(committed.elements[0]).toBe(baseline.elements[0]);
      expect(committed.elements[1].id).toBe(second.id);
      expect(committed.elements[1].index).not.toBeNull();
      expect(session.undo().elements).toEqual(baseline.elements);
      expect(session.redo().elements).toEqual(committed.elements);
    } finally {
      session.destroy();
    }
  });

  it("duplicates a complete nested group through original duplicateElements", () => {
    const empty = blankScene();
    const first = createShape("rectangle", { x: 0, y: 10 }, { x: 50, y: 70 });
    const second = createShape("diamond", { x: 100, y: 20 }, { x: 160, y: 80 });
    const source = indexInsertedNativeElements(empty, {
      ...empty,
      elements: [
        { ...first, groupIds: ["old-group"] },
        { ...second, groupIds: ["old-group"] },
      ],
      files: { asset: { data: "keep" } },
    });
    const session = new CoreEditorSession(source);
    try {
      const duplicated = session.previewDuplicateDocument(
        source, [first.id, second.id], 24,
      );
      expect(duplicated.document).not.toBe(source);
      expect(duplicated.ids.length).toBe(2);
      expect(duplicated.document.elements.length).toBe(4);
      const copied = duplicated.ids.map((id) =>
        duplicated.document.elements.find((element) => element.id === id),
      );
      expect(copied.every((element) => element)).toBe(true);
      expect(copied[0]!.x).toBe(first.x + 24);
      expect(copied[1]!.x).toBe(second.x + 24);
      expect(copied[0]!.groupIds).toEqual(copied[1]!.groupIds);
      expect(copied[0]!.groupIds).not.toEqual(["old-group"]);
      expect(duplicated.document.files).toBe(source.files);
      expect(source.elements.length).toBe(2);
      const committed = session.commit(source, duplicated.document);
      expect(session.undo().elements.length).toBe(2);
      expect(session.redo().elements.length).toBe(committed.elements.length);
    } finally {
      session.destroy();
    }
  });

});


describe("shared collaboration-aware history", () => {
  it("undoes and redoes local movement without rolling back another participant's edits", () => {
    const empty = blankScene();
    const first = createShape("rectangle", { x: 10, y: 20 }, { x: 80, y: 90 });
    const second = createShape("ellipse", { x: 130, y: 40 }, { x: 220, y: 130 });
    const original = indexInsertedNativeElements(empty, { ...empty, elements: [first, second] });
    const session = new CoreEditorSession(original, {}, { collaborative: true });
    try {
      const local = session.commit(original, session.previewDragDocument(original, [first.id], 12, 0));
      const remote = session.previewDragDocument(local, [second.id], 0, 25);
      session.replaceDocument(remote);
      session.synchronizeCollaborativeDocument(remote);
      expect(session.canUndo).toBe(true);
      const undone = session.undo();
      expect(undone.elements.find((el) => el.id === first.id)?.x).toBe(first.x);
      expect(undone.elements.find((el) => el.id === second.id)?.y).toBe(second.y + 25);
      expect(session.canRedo).toBe(true);
      const redone = session.redo();
      expect(redone.elements.find((el) => el.id === first.id)?.x).toBe(first.x + 12);
      expect(redone.elements.find((el) => el.id === second.id)?.y).toBe(second.y + 25);
    } finally {
      session.destroy();
    }
  });
});

describe("shared grid drag", () => {
  it("snaps a gesture through the original drag engine without mutating its baseline", () => {
    const first = createShape("rectangle", { x: 0, y: 0 }, { x: 80, y: 60 });
    const original = { ...blankScene(), elements: [first] };
    const session = new CoreEditorSession(original);
    try {
      const snapped = session.previewDragDocument(original, [first.id], 26, 34, 20 as NonNullable<NullableGridSize>);
      expect(snapped.elements[0].x).toBeCloseTo(20);
      expect(snapped.elements[0].y).toBeCloseTo(40);
      const unsnapped = session.previewDragDocument(original, [first.id], 26, 34);
      expect(unsnapped.elements[0].x).toBeCloseTo(26);
      expect(unsnapped.elements[0].y).toBeCloseTo(34);
      expect(first.x).toBe(0);
      expect(first.y).toBe(0);
      expect(session.document).toBe(original);
    } finally {
      session.destroy();
    }
  });
});

describe("bounded editor session history", () => {
  for (const collaborative of [false, true]) {
    it(`limits both history modes without discarding the newest edit (room=${collaborative})`, () => {
      const empty = blankScene();
      const shape = createShape("rectangle", { x: 0, y: 0 }, { x: 80, y: 60 });
      const original = indexInsertedNativeElements(empty, { ...empty, elements: [shape] });
      const session = new CoreEditorSession(original, {}, { collaborative });
      try {
        for (let i = 0; i < 102; i++) {
          const prior = session.document;
          session.commit(prior, session.previewDragDocument(prior, [shape.id], 1, 0));
        }
        let count = 0;
        while (session.canUndo && count < 105) { session.undo(); count++; }
        expect(count).toBe(100);
        expect(session.document.elements.find(el => el.id === shape.id)?.x).toBe(2);
        expect(session.canUndo).toBe(false);
        expect(session.canRedo).toBe(true);
      } finally { session.destroy(); }
    });
  }
});

describe("complex arrow caption drag", () => {
  it("moves only the caption along its original arrow path and undoes atomically", () => {
    const arrow = createShape("arrow", { x: 10, y: 30 }, { x: 310, y: 30 });
    const scene = { ...blankScene(), elements: [arrow] };
    const original = editDocumentCaption(scene, arrow.id, "Caption", getDefaultAppState());
    const label = original.elements.find(el => el.type === "text");
    expect(label).toBeDefined();
    const session = new CoreEditorSession(original);
    try {
      const next = session.previewLinearDocument(original, arrow.id, {
        kind: "label-drag", pointer: { x: 235, y: 30 }, pointerOffset: { x: 0, y: 0 },
      });
      expect(next).not.toBe(original);
      expect(next.elements.find(el => el.id === arrow.id)).toBe(original.elements.find(el => el.id === arrow.id));
      expect(next.elements.find(el => el.id === label!.id)).toMatchObject({ labelPosition: 0.75 });
      expect(session.document).toBe(original);
      session.commit(original, next);
      expect(session.undo().elements.find(el => el.id === label!.id)).toMatchObject({ labelPosition: label!.type === "text" ? label!.labelPosition : null });
      expect(session.redo().elements.find(el => el.id === label!.id)).toMatchObject({ labelPosition: 0.75 });
    } finally { session.destroy(); }
  });
});

describe("imported nested frame geometry", () => {
  it("moves each descendant exactly once and leaves unrelated geometry untouched", () => {
    const child = createShape("rectangle", {x: 40,y: 40}, {x: 80,y: 80});
    const inner = createNativeFrameWithCore({ ...blankScene(), elements: [child] }, {x: 20,y: 20}, {x: 100,y: 100});
    if (!inner) throw Error("Expected inner frame");
    const outer = createNativeFrameWithCore(blankScene(), {x: 0,y: 0}, {x: 180,y: 180});
    if (!outer) throw Error("Expected outer frame");
    const other = createShape("ellipse", {x: 300,y: 30}, {x: 360,y: 90});
    const original = { ...blankScene(), elements: [...inner.scene.elements.map(el => el.id === inner.frame.id ? { ...el, frameId: outer.frame.id } : el), outer.frame, other] };
    const session = new CoreEditorSession(original);
    try {
      const next = session.previewDragDocument(original, [outer.frame.id], 25, 30);
      for (const id of [outer.frame.id, inner.frame.id, child.id]) {
        const before = original.elements.find(el => el.id === id)!;
        const after = next.elements.find(el => el.id === id)!;
        expect(after.x).toBe(before.x + 25);
        expect(after.y).toBe(before.y + 30);
        expect(after.frameId).toBe(before.frameId);
      }
      expect(next.elements.find(el => el.id === other.id)).toBe(other);
      const mixed = session.previewDragDocument(original, [outer.frame.id, child.id], 25, 30);
      expect(mixed.elements.find(el => el.id === child.id)?.x).toBe(child.x + 25);
    } finally { session.destroy(); }
  });
});

 describe("shared same-target elbow bindings", () => {
  it("uses one reciprocal reference for two endpoints and preserves it when one end detaches", () => {
    const target = createShape("rectangle", { x: 100, y: 100 }, { x: 260, y: 240 });
    const arrow = createShape("arrow", { x: 40, y: 120 }, { x: 330, y: 220 });
    const original = convertArrowToElbow({ ...blankScene(), elements: [target, arrow] }, arrow.id);
    const session = new CoreEditorSession(original);
    try {
      const start = session.previewLinearDocument(original, arrow.id, { kind: "elbow-endpoint", end: "start", pointer: { x: 100, y: 140 }, bindingEnabled: true, midpoint: false });
      const both = session.previewLinearDocument(start, arrow.id, { kind: "elbow-endpoint", end: "end", pointer: { x: 260, y: 210 }, bindingEnabled: true, midpoint: false });
      expect(both).not.toBe(start);
      const linked = both.elements.find(el => el.id === arrow.id);
      expect(linked).toMatchObject({ startBinding: { elementId: target.id }, endBinding: { elementId: target.id } });
      expect(both.elements.find(el => el.id === target.id)?.boundElements).toEqual([{ id: arrow.id, type: "arrow" }]);
      const detached = session.previewLinearDocument(both, arrow.id, { kind: "elbow-endpoint", end: "end", pointer: { x: 350, y: 300 }, bindingEnabled: false, midpoint: false });
      expect(detached.elements.find(el => el.id === arrow.id)).toMatchObject({ startBinding: { elementId: target.id }, endBinding: null });
      expect(detached.elements.find(el => el.id === target.id)?.boundElements).toEqual([{ id: arrow.id, type: "arrow" }]);
    } finally { session.destroy(); }
  });
});

describe("terminal vertex topology", () => {
  it("removes a bound initial vertex and keeps the remaining arrow and label valid", () => {
    const box = createShape("rectangle", {x: 0,y:0}, {x:100,y:100});
    const raw = createShape("arrow", {x:100,y:50}, {x:400,y:150});
    if (raw.type !== "arrow") throw Error("Expected arrow");
    const arrow = {...raw, points: [[0,0],[150,50],[300,100]] as typeof raw.points,
      startBinding: { elementId: box.id, mode: "orbit" as const, fixedPoint: [1,0.5] as [number,number] }};
    const initial = {...blankScene(), elements: [{...box,boundElements:[{id:arrow.id,type:"arrow" as const}]},arrow]};
    const session = new CoreEditorSession(initial);
    try {
      expect(canDeleteCoreLinearVertices(arrow,[0])).toBe(true);
      const next = session.previewLinearDocument(initial, arrow.id,{kind:"remove",index:0});
      expect(next).not.toBe(initial);
      expect(next.elements.find(el=>el.id===arrow.id)).toMatchObject({startBinding:null,points:[[0,0],[150,50]]});
      expect(next.elements.find(el=>el.id===box.id)?.boundElements ?? []).toEqual([]);
      expect(initial.elements[1]).toBe(arrow);
    } finally {session.destroy();}
  });
  it("treats a polygon closing point as its first vertex", () => {
    const raw = createShape("line", {x:0,y:0}, {x:100,y:100});
    if (raw.type !== "line") throw Error("Expected line");
    const polygon = {...raw,polygon:true,points:[[0,0],[100,0],[100,100],[0,100],[0,0]] as typeof raw.points};
    const selected = getCoreLinearVertexSelection(polygon,[0,4]);
    expect(selected?.selected.size).toBe(1);
    expect(canDeleteCoreLinearVertices(polygon,[0,4])).toBe(true);
    expect(canDeleteCoreLinearVertices(polygon,[0,1,4])).toBe(false);
    expect(getCoreLinearVertexSelection(polygon,[0,1,2,3])?.all).toBe(true);
  });
});


describe("original selection rotation center", () => {
  it.each(["horizontal", "vertical"] as const)("rotates collinear %s lines through the original solver", (direction) => {
    const horizontal = direction === "horizontal";
    const a = createShape("line", { x: 10, y: 10 }, horizontal ? { x: 110, y: 10 } : { x: 10, y: 110 });
    const b = createShape("line", horizontal ? { x: 150, y: 10 } : { x: 10, y: 150 },
      horizontal ? { x: 250, y: 10 } : { x: 10, y: 250 });
    const source = { ...blankScene(), elements: [a, b] };
    const [left, top, right, bottom] = getCommonBounds(source.elements);
    const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
    const pointer = { x: center.x + 120, y: center.y };
    const ids = [a.id, b.id];
    const session = new CoreEditorSession(source);
    try {
      const expected = session.controller.previewTransformSelection(source.elements, new Set(ids),
        "rotation", pointer, center, false);
      const next = session.previewTransformDocument(source, ids, "rotate", pointer, false);
      expect(next).not.toBe(source);
      for (const element of next.elements) {
        const original = expected.elements.find(el => el.id === element.id)!;
        expect([element.x, element.y, element.angle]).toEqual([original.x, original.y, original.angle]);
      }
      expect(source.elements[0]).toBe(a);
      expect(source.elements[1]).toBe(b);
    } finally { session.destroy(); }
  });
});

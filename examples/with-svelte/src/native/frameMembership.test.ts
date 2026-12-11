import { describe, expect, it } from "vitest";
import { CoreEditorSession, getResizingFrameHighlights, isNonDeletedElement, isFrameLikeElement } from "@excalidraw/element";
import { finalizeNativeResizeMembership } from "./frameMembership";
import { blankScene, createShape } from "./scene";
import { createNativeFrameWithCore } from "./frames";
import { resizeNativeFrameWithCore } from "./frameResize";
import { editDocumentCaption, getDefaultAppState } from "@excalidraw/excalidraw/headless";

describe("frame resize membership uses original Excalidraw frame APIs", () => {
  it("captures an independently editable rectangle as the frame grows", () => {
    const inside = createShape("rectangle", { x: 50, y: 40 }, { x: 100, y: 100 });
    const outside = createShape("rectangle", { x: 255, y: 40 }, { x: 300, y: 100 });
    const source = {
      ...blankScene(), elements: [inside, outside],
    };
    const created = createNativeFrameWithCore(
      source, { x: 20, y: 20 }, { x: 200, y: 160 },
    );
    if (!created) throw Error("Expected frame");
    expect(created.scene.elements.find((el) => el.id === outside.id)?.frameId)
      .toBeNull();

    const next = resizeNativeFrameWithCore(
      created.scene, created.frame.id, "se", { x: 350, y: 180 },
    );
    expect(next).not.toBe(created.scene);
    expect(next.elements.find((el) => el.id === outside.id)?.frameId)
      .toBe(created.frame.id);
    expect(next.elements.find((el) => el.id === inside.id)?.frameId)
      .toBe(created.frame.id);
    expect(source.elements.find((el) => el.id === outside.id)?.frameId)
      .toBeNull();
  });

  it("releases a simple root if completely outside shrunken frame", () => {
    const box = createShape("rectangle", { x: 160, y: 80 }, { x: 225, y: 145 });
    const created = createNativeFrameWithCore(
      { ...blankScene(), elements: [box] },
      { x: 20, y: 20 }, { x: 245, y: 175 },
    );
    if (!created) throw Error("Expected frame");
    const result = resizeNativeFrameWithCore(
      created.scene, created.frame.id, "se", { x: 100, y: 65 },
    );
    expect(result.elements.find((el) => el.id === box.id)?.frameId)
      .toBeNull();
    expect(result.elements.find((el) => el.id === box.id)?.x).toBe(box.x);
  });
});

describe("complex frame resize membership", () => {
  it("adopts and releases a whole nested captioned group without changing graph geometry", () => {
    const a = { ...createShape("rectangle", {x: 240, y: 40}, {x: 320,y: 100}), groupIds: ["inner","outer"] };
    const b = { ...createShape("ellipse", {x: 340,y:40}, {x:420,y:100}), groupIds: ["inner","outer"] };
    const c = { ...createShape("diamond", {x:440,y:40}, {x:520,y:100}), groupIds: ["outer"] };
    const initial = editDocumentCaption({...blankScene(), elements:[a,b,c]}, a.id, "Caption", { ...getDefaultAppState(), offsetTop: 0, offsetLeft: 0, width: 800, height: 600, });
    const framed = createNativeFrameWithCore(initial, {x: 10,y:10}, {x:180,y:170});
    if (!framed) throw Error("Expected frame");
    const grown = resizeNativeFrameWithCore(framed.scene, framed.frame.id, "se", {x:550,y:180});
    expect(grown).not.toBe(framed.scene);
    for (const el of grown.elements.filter(el => el.id !== framed.frame.id)) {
      expect(el.frameId).toBe(framed.frame.id);
      expect(el.groupIds).toEqual(initial.elements.find(old=>old.id===el.id)?.groupIds);
    }
    const shrunk = resizeNativeFrameWithCore(grown, framed.frame.id, "se", {x:180,y:170});
    expect(shrunk).not.toBe(grown);
    for (const el of shrunk.elements.filter(el=>el.id!==framed.frame.id)) expect(el.frameId).toBeNull();
  });
});


describe("shared live frame-resize lifecycle", () => {
  it("previews only geometry, highlights future children, and finalizes membership once on release", () => {
    const inside = createShape("rectangle", { x: 40, y: 40 }, { x: 90, y: 90 });
    const outside = createShape("ellipse", { x: 240, y: 40 }, { x: 290, y: 90 });
    const created = createNativeFrameWithCore({ ...blankScene(), elements: [inside, outside] },
      { x: 20, y: 20 }, { x: 180, y: 150 });
    if (!created) throw Error("Expected frame");
    const { scene, frame } = created;
    const source = JSON.stringify(scene);
    const state = { ...getDefaultAppState(), offsetTop: 0, offsetLeft: 0, width: 800, height: 600, selectedElementIds: { [frame.id]: true } };
    const session = new CoreEditorSession(scene);
    try {
      const preview = session.previewTransformDocument(scene, [frame.id], "se", { x: 330, y: 170 }, false);
      expect(preview).not.toBe(scene);
      expect(preview.elements.find(el => el.id === outside.id)?.frameId).toBeNull();
      const live = preview.elements.filter(isNonDeletedElement);
      const resizedFrame = live.filter(isFrameLikeElement).filter(el => el.id === frame.id);
      const highlights = getResizingFrameHighlights(live, resizedFrame, state,
        new Map(live.map(el => [el.id, el])));
      expect(highlights.map(el => el.id)).toContain(outside.id);
      expect(preview.elements.find(el => el.id === outside.id)?.frameId).toBeNull();
      const final = finalizeNativeResizeMembership(preview, [frame.id], state);
      expect(final.elements.find(el => el.id === outside.id)?.frameId).toBe(frame.id);
      expect(final.elements.find(el => el.id === inside.id)?.frameId).toBe(frame.id);
      expect(final.elements.find(el => el.id === outside.id)?.x).toBe(outside.x);
      expect(JSON.stringify(scene)).toBe(source);
      session.commit(scene, final);
      expect(session.undo().elements.find(el => el.id === outside.id)?.frameId).toBeNull();
      expect(session.redo().elements.find(el => el.id === outside.id)?.frameId).toBe(frame.id);
    } finally { session.destroy(); }
  });
});

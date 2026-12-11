import { describe, expect, it } from "vitest";
import { CoreEditorSession } from "@excalidraw/element";
import { blankScene, createShape } from "./scene";
import { createNativeFrameWithCore } from "./frames";
import {
  nativeFrameHandleLocations,
  resizeNativeFrameWithCore,
} from "./frameResize";

describe("frame resize uses original geometry and membership calculations", () => {
  it("resizes a frame without moving or recapturing the existing child", () => {
    const box = createShape("rectangle", { x: 55, y: 55 }, { x: 125, y: 115 });
    const created = createNativeFrameWithCore(
      { ...blankScene(), elements: [box] },
      { x: 20, y: 20 }, { x: 220, y: 180 },
    );
    expect(created).not.toBeNull();
    const { scene, frame } = created!;
    expect(Object.keys(nativeFrameHandleLocations(scene, frame.id, 1)).length)
      .toBeGreaterThan(0);
    const changed = resizeNativeFrameWithCore(
      scene, frame.id, "se",
      { x: frame.x + frame.width + 60, y: frame.y + frame.height + 60 },
    );
    expect(changed).not.toBe(scene);
    expect(changed.elements.find((el) => el.id === frame.id)?.width)
      .toBeGreaterThan(frame.width);
    expect(changed.elements.find((el) => el.id === box.id))
      .toBe(scene.elements.find((el) => el.id === box.id));
  });

  it("releases an existing child when the frame shrinks past it", () => {
    const box = createShape("rectangle", { x: 130, y: 100 }, { x: 195, y: 175 });
    const created = createNativeFrameWithCore(
      { ...blankScene(), elements: [box] },
      { x: 20, y: 20 }, { x: 220, y: 200 },
    );
    if (!created) throw Error("Core frame fixture not created");
    const result = resizeNativeFrameWithCore(
      created.scene, created.frame.id, "se", { x: 75, y: 65 },
    );
    expect(result).not.toBe(created.scene);
    expect(result.elements.find(el => el.id === box.id)?.frameId).toBeNull();
    expect(result.elements.find(el => el.id === box.id)?.x).toBe(box.x);
  });
});


describe("frame resize modifier parity", () => {
  it.each(["se", "e"] as const)("uses the original constrained/centered resize solver for %s", (handle) => {
    const created = createNativeFrameWithCore(blankScene(), { x: 20, y: 20 }, { x: 220, y: 120 });
    if (!created) throw Error("Core frame fixture not created");
    const { scene, frame } = created;
    const source = JSON.stringify(scene);
    const session = new CoreEditorSession(scene);
    try {
      const pointer = { x: frame.x + frame.width + 75, y: frame.y + frame.height + 30 };
      const options = { shouldMaintainAspectRatio: true, shouldResizeFromCenter: true };
      const expected = session.previewTransformDocument(scene, [frame.id], handle, pointer, true,
        { shouldResizeFromCenter: true });
      const result = resizeNativeFrameWithCore(scene, frame.id, handle, pointer, session, options);
      expect(expected).not.toBe(scene);
      expect(result).not.toBe(scene);
      const a = expected.elements.find(el => el.id === frame.id)!;
      const b = result.elements.find(el => el.id === frame.id)!;
      expect([b.x, b.y, b.width, b.height]).toEqual([a.x, a.y, a.width, a.height]);
      expect(b.x + b.width / 2).toBeCloseTo(frame.x + frame.width / 2);
      expect(b.y + b.height / 2).toBeCloseTo(frame.y + frame.height / 2);
      expect(JSON.stringify(scene)).toBe(source);
    } finally { session.destroy(); }
  });
});

import { describe, expect, it } from "vitest";
import { addNativeImage } from "./images";
import { blankScene } from "./scene";
import { applyNativeCropGesture, cropNativeImageCenter, resetNativeImageCrop } from "./imageCrop";

const makeScene = () =>
  addNativeImage(
    blankScene(),
    { mimeType: "image/png", dataURL: "data:image/png;base64,aGVsbG8=" },
    { width: 800, height: 600 },
    { x: 200, y: 200 },
  );

describe("native center cropping uses Excalidraw core", () => {
  it("retains the image center and aspect ratio", () => {
    const { scene, element } = makeScene();
    const next = cropNativeImageCenter(scene, element.id, { width: 800, height: 600 });
    expect(next).not.toBe(scene);
    const image = next.elements[0];
    expect(image.type).toBe("image");
    if (image.type !== "image") return;
    expect(image.crop).not.toBeNull();
    expect(image.width).toBeCloseTo(element.width * 0.8);
    expect(image.height).toBeCloseTo(element.height * 0.8);
    expect(image.x + image.width / 2).toBeCloseTo(element.x + element.width / 2);
    expect(image.y + image.height / 2).toBeCloseTo(element.y + element.height / 2);
    expect(scene.elements[0]).toBe(element);
    const uncropped = resetNativeImageCrop(next, element.id);
    expect(uncropped.elements[0].type).toBe("image");
    if (uncropped.elements[0].type === "image") {
      expect(uncropped.elements[0].crop).toBeNull();
    }
  });

  it("rejects unsupported or invalid dimensions", () => {
    const { scene, element } = makeScene();
    expect(cropNativeImageCenter(scene, element.id, { width: 0, height: 600 })).toBe(scene);
    const locked = { ...scene, elements: [{ ...element, locked: true }] };
    expect(cropNativeImageCenter(locked, element.id, { width: 800, height: 600 })).toBe(locked);
  });
});

describe("interactive crop gestures share the original geometry", () => {
  const size = { width: 800, height: 600 };

  it("crops a side without moving the opposite edge, then uncrops that side", () => {
    const { scene, element } = makeScene();
    const cropped = applyNativeCropGesture(scene, element.id, {
      kind: "handle", handle: "e", ...size,
      point: { x: element.x + element.width * 0.75, y: element.y + element.height / 2 },
    }, size);
    const image = cropped.elements[0];
    expect(image.type).toBe("image");
    if (image.type !== "image") throw new Error("expected an image");
    expect(image.x).toBeCloseTo(element.x);
    expect(image.width).toBeCloseTo(element.width * 0.75);
    expect(image.height).toBeCloseTo(element.height);
    expect(image.crop).not.toBeNull();
    const restored = applyNativeCropGesture(cropped, element.id, { kind: "uncrop", handle: "e" }, size);
    const result = restored.elements[0];
    if (result.type !== "image") throw new Error("expected an image");
    expect(result.width).toBeCloseTo(element.width);
    expect(result.crop).toBeNull();
    expect(scene.elements[0]).toBe(element);
    expect(element.crop).toBeNull();
  });

  it("moves source pixels inside a fixed crop window and clamps the edges", () => {
    const { scene, element } = makeScene();
    const cropped = cropNativeImageCenter(scene, element.id, size);
    const initial = cropped.elements[0];
    if (initial.type !== "image" || !initial.crop) throw new Error("expected a cropped image");
    const moved = applyNativeCropGesture(cropped, element.id, {
      kind: "move", ...size, offset: { x: 10000, y: 0 },
    }, size);
    const image = moved.elements[0];
    if (image.type !== "image" || !image.crop) throw new Error("expected a cropped image");
    expect(image.crop.x).toBeCloseTo(0);
    expect(image.crop.y).toBeCloseTo(initial.crop.y);
    expect([image.x, image.y, image.width, image.height]).toEqual([initial.x, initial.y, initial.width, initial.height]);
    const reversed = applyNativeCropGesture(moved, element.id, {
      kind: "move", ...size, offset: { x: -5, y: 0 },
    }, size);
    const result = reversed.elements[0];
    if (result.type !== "image" || !result.crop) throw new Error("expected a cropped image");
    expect(result.crop.x).toBeGreaterThan(0);
    expect(initial.crop.x).toBeGreaterThan(0);
  });
});

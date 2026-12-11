import { describe, expect, it, vi } from "vitest";

import type { ExcalidrawImageElement, FileId } from "@excalidraw/element/types";
import { CoreEditorSession, getImageNaturalDimensions, positionElementsOnGrid } from "@excalidraw/element";

import {
  addNativeImage,
  insertNativeImageBatch,
  imageSourceRect,
  NativeImageCache,
  nativeImageSource,
  paintNativeImage,
} from "./images";
import {
  blankScene,
  createShape,
  parseScene,
  serializeScene,
  unsupportedCount,
} from "./scene";
import {
  deleteSelection,
  flipNativeImage,
  handleLocations,
  isBoxTransformable,
  moveSelection,
  pickHandle,
  resizeElement,
  rotateElement,
  transformSelected,
} from "./transforms";
import { duplicateSelection } from "./selection";
import { resizeNativeImageWithCore, rotateNativeImageWithCore } from "./coreAdapter";
import { SceneHistory } from "./history";

const sample = "data:image/png;base64,AAAA";
const setup = () =>
  addNativeImage(
    blankScene(),
    { mimeType: "image/png", dataURL: sample },
    { width: 1200, height: 600 },
    { x: 300, y: 200 },
  );

describe("native Excalidraw raster images", () => {
  it("inserts image and matching binary file, preserving both through JSON save", () => {
    const { scene, element } = setup();
    expect(element.type).toBe("image");
    expect(element.width).toBe(520);
    expect(element.height).toBe(260);
    expect(element.x).toBe(40);
    expect(element.y).toBe(70);
    expect(element.scale).toEqual([1, 1]);
    expect(element.crop).toBeNull();
    expect(scene.files[element.fileId!]).toMatchObject({
      id: element.fileId,
      mimeType: "image/png",
      dataURL: sample,
    });
    expect(unsupportedCount(scene)).toBe(0);
    expect(parseScene(serializeScene(scene))).toEqual(scene);
    expect(nativeImageSource(scene, element)?.dataURL).toBe(sample);
  });

  it("moves, duplicates and deletes image element without dropping binary data", () => {
    const { scene, element } = setup();
    const moved = moveSelection(scene, [element.id], 20, 10);
    expect(moved.elements[0].x).toBe(60);
    const copied = duplicateSelection(moved, [element.id]);
    expect(copied.scene.elements).toHaveLength(2);
    expect(copied.scene.elements[1].id).not.toBe(element.id);
    const duplicate = copied.scene.elements[1];
    expect(duplicate.type).toBe("image");
    if (duplicate.type === "image") {
      expect(duplicate.fileId).toBe(element.fileId);
    }
    expect(copied.scene.files).toEqual(scene.files);
    const deleted = deleteSelection(copied.scene, [element.id]);
    expect(deleted.elements[0].isDeleted).toBe(true);
    expect(deleted.elements[1].isDeleted).toBe(false);
    expect(deleted.files).toEqual(scene.files);
  });

  it("refuses remote URLs, mismatched MIME and missing images, but accepts embedded SVG", () => {
    const { scene, element } = setup();
    const remote = {
      ...scene,
      files: {
        [element.fileId!]: {
          mimeType: "image/png",
          dataURL: "https://example.com/photo.png",
        },
      },
    };
    expect(nativeImageSource(remote, element)).toBeNull();
    expect(unsupportedCount(remote)).toBe(1);
    const svg = {
      ...scene,
      files: {
        [element.fileId!]: {
          mimeType: "image/svg+xml",
          dataURL: "data:image/svg+xml;base64,PHN2Zy8+",
        },
      },
    };
    expect(nativeImageSource(svg, element)?.mimeType).toBe("image/svg+xml");
    expect(unsupportedCount(svg)).toBe(0);
    expect(nativeImageSource({ ...scene, files: {} }, element)).toBeNull();
    expect(() =>
      addNativeImage(scene,
        { mimeType: "image/svg+xml", dataURL: sample },
        { width: 100, height: 100 }, { x: 0, y: 0 }),
    ).toThrow();
    expect(() =>
      addNativeImage(
        scene,
        { mimeType: "image/png", dataURL: sample },
        { width: 0, height: 100 },
        { x: 0, y: 0 },
      ),
    ).toThrow();
  });

  it("uses core aspect-locked resize for uncropped embedded images", () => {
    const { scene, element } = setup();
    const flipped = {
      ...element,
      scale: [-1, 1] as [number, number],
    };
    const unrelated = {
      ...flipped,
      id: "unrelated-imported-image",
      x: 900,
      customData: { preserve: "opaque" },
    };
    const source = { ...scene, elements: [flipped, unrelated] };
    const original = structuredClone(source);
    const corners = handleLocations(flipped);
    const next = transformSelected(source, flipped.id, "se", {
      x: corners.se.x + 110,
      y: corners.se.y + 55,
    });
    expect(next).not.toBe(source);
    const image = next.elements[0];
    expect(image.type).toBe("image");
    if (image.type !== "image") {
      throw new Error("Expected image element");
    }
    expect(image.width / image.height).toBeCloseTo(2);
    expect(image.width).toBeGreaterThan(flipped.width);
    expect(image.scale).toEqual([-1, 1]);
    expect(image.crop).toBeNull();
    expect(image.fileId).toBe(flipped.fileId);
    expect(image.index).toBe(flipped.index);
    expect(image.version).toBeGreaterThan(flipped.version);
    expect(handleLocations(image).nw.x).toBeCloseTo(corners.nw.x);
    expect(handleLocations(image).nw.y).toBeCloseTo(corners.nw.y);
    expect(next.elements[1]).toBe(unrelated);
    expect(next.files).toBe(source.files);
    expect(source).toEqual(original);
    const history = new SceneHistory();
    history.commit(source);
    expect(history.undo(next)).toEqual(source);
    expect(history.redo(source)).toEqual(next);
  });

  it("uses original core rotation for an uncropped image without changing pixels", () => {
    const { scene, element } = setup();
    const before = structuredClone(scene);
    const center = {
      x: element.x + element.width / 2,
      y: element.y + element.height / 2,
    };
    const next = transformSelected(scene, element.id, "rotate", {
      x: center.x + 150,
      y: center.y,
    });
    expect(next).not.toBe(scene);
    expect(next.elements[0].angle).toBeCloseTo(Math.PI / 2);
    expect(next.elements[0].type).toBe("image");
    if (next.elements[0].type !== "image") {
      throw new Error("Expected image");
    }
    expect(next.elements[0].scale).toEqual(element.scale);
    expect(next.elements[0].fileId).toBe(element.fileId);
    expect(next.elements[0].crop).toBeNull();
    expect(next.files).toBe(scene.files);
    expect(scene).toEqual(before);
  });

  it("keeps cropped, locked, externally referenced and unsupported images away from core", () => {
    const { scene, element } = setup();
    const crop = {
      x: 0, y: 0, width: 80, height: 60,
      naturalWidth: 100, naturalHeight: 100,
    };
    const cropped = { ...scene, elements: [{ ...element, crop }] };
    const pointer = { x: element.x + element.width + 30, y: element.y + element.height + 20 };
    expect(resizeNativeImageWithCore(cropped, element.id, "se", pointer))
      .toBe(cropped);
    expect(rotateNativeImageWithCore(cropped, element.id, pointer)).toBe(cropped);
    const locked = { ...scene, elements: [{ ...element, locked: true }] };
    expect(resizeNativeImageWithCore(locked, element.id, "se", pointer))
      .toBe(locked);
    const missing = { ...scene, files: {} };
    expect(rotateNativeImageWithCore(missing, element.id, pointer)).toBe(missing);
    const arrow = {
      ...createShape("arrow", { x: 600, y: 100 }, { x: 700, y: 120 }),
      startBinding: {
        elementId: element.id,
        mode: "inside" as const,
        fixedPoint: [1, 0.5] as [number, number],
      },
    };
    const orphan = { ...scene, elements: [element, arrow] };
    expect(resizeNativeImageWithCore(orphan, element.id, "se", pointer))
      .toBe(orphan);
    expect(rotateNativeImageWithCore(orphan, element.id, pointer))
      .toBe(orphan);
    expect(resizeNativeImageWithCore(scene, element.id, "se", { x: NaN, y: 0 }))
      .toBe(scene);
  });

  it("resizes images proportionally, preserving file, crop and flips", () => {
    const { scene, element } = setup();
    const cropped: ExcalidrawImageElement = {
      ...element,
      scale: [-1, 1],
      crop: {
        x: 10,
        y: 15,
        width: 80,
        height: 50,
        naturalWidth: 100,
        naturalHeight: 100,
      },
    };
    const input = { ...scene, elements: [cropped] };
    const handles = handleLocations(cropped);
    expect(isBoxTransformable(cropped, input)).toBe(true);
    expect(isBoxTransformable(cropped)).toBe(false);
    expect(pickHandle(cropped, handles.se, 9, input)).toBe("se");
    const changed = transformSelected(input, cropped.id, "se", {
      x: handles.se.x + 120,
      y: handles.se.y + 60,
    });
    const result = changed.elements[0];
    expect(result.type).toBe("image");
    if (result.type !== "image") {
      return;
    }
    expect(result.width / result.height).toBeCloseTo(2);
    expect(result.width).toBeGreaterThan(element.width);
    expect(handleLocations(result).nw).toEqual(handles.nw);
    expect(result.crop).toEqual(cropped.crop);
    expect(result.scale).toEqual([-1, 1]);
    expect(result.fileId).toBe(element.fileId);
    expect(changed.files).toBe(input.files);
    expect(parseScene(serializeScene(changed)).elements[0]).toEqual(result);
    const clamped = resizeElement(cropped, "nw", { x: 1e6, y: 1e6 }, input);
    expect(clamped.width).toBeGreaterThanOrEqual(8);
    expect(clamped.height).toBeGreaterThanOrEqual(8);
    expect(clamped.width / clamped.height).toBeCloseTo(2);
    expect(handleLocations(clamped).se).toEqual(handles.se);
  });

  it("resizes rotated images around the opposite world-space corner", () => {
    const { scene, element } = setup();
    const rotated = rotateElement(element, { x: 300, y: 200 }, scene);
    expect(rotated.angle).toBeCloseTo(Math.PI / 2);
    const input = { ...scene, elements: [rotated] };
    const handles = handleLocations(rotated);
    const resized = resizeElement(
      rotated,
      "se",
      {
        x: handles.se.x - 40,
        y: handles.se.y + 80,
      },
      input,
    );
    expect(handleLocations(resized).nw.x).toBeCloseTo(handles.nw.x);
    expect(handleLocations(resized).nw.y).toBeCloseTo(handles.nw.y);
    expect(resized.width / resized.height).toBeCloseTo(2);
    expect(resized.angle).toBe(rotated.angle);
  });

  it("flips images without rewriting their binary or crop records", () => {
    const { scene, element } = setup();
    const horizontal = flipNativeImage(scene, element.id, "horizontal");
    const flipped = horizontal.elements[0];
    expect(flipped.type).toBe("image");
    if (flipped.type !== "image") {
      return;
    }
    expect(flipped.scale).toEqual([-1, 1]);
    expect(flipped.version).toBe(element.version + 1);
    expect(flipped.fileId).toBe(element.fileId);
    const vertical = flipNativeImage(horizontal, element.id, "vertical");
    expect((vertical.elements[0] as ExcalidrawImageElement).scale).toEqual([
      -1, -1,
    ]);
    const restored = flipNativeImage(vertical, element.id, "horizontal");
    expect((restored.elements[0] as ExcalidrawImageElement).scale).toEqual([
      1, -1,
    ]);
    expect(restored.files).toBe(scene.files);
    const locked = { ...scene, elements: [{ ...element, locked: true }] };
    expect(flipNativeImage(locked, element.id, "horizontal")).toBe(locked);
    const grouped = { ...scene, elements: [{ ...element, groupIds: ["g"] }] };
    expect(
      resizeElement(grouped.elements[0], "se", { x: 500, y: 300 }, grouped),
    ).toBe(grouped.elements[0]);
  });

  it("refuses transforms when the image file is unsupported", () => {
    const { scene, element } = setup();
    const unsupported = {
      ...scene,
      files: { [element.fileId!]: { mimeType: "image/svg+xml", dataURL: "" } },
    };
    expect(isBoxTransformable(element, unsupported)).toBe(false);
    expect(rotateElement(element, { x: 100, y: 100 }, unsupported)).toBe(
      element,
    );
    expect(flipNativeImage(unsupported, element.id, "vertical")).toBe(
      unsupported,
    );
  });

  it("converts crop coordinates from the saved natural dimensions", () => {
    const { element } = setup();
    const cropped: ExcalidrawImageElement = {
      ...element,
      crop: {
        x: 25,
        y: 20,
        width: 50,
        height: 60,
        naturalWidth: 100,
        naturalHeight: 100,
      },
    };
    expect(imageSourceRect(cropped, 800, 600)).toEqual({
      sx: 200,
      sy: 120,
      sw: 400,
      sh: 360,
    });
    expect(
      imageSourceRect(
        {
          ...cropped,
          crop: {
            ...cropped.crop!,
            x: -10,
          },
        },
        800,
        600,
      ),
    ).toBeNull();
    expect(imageSourceRect(element, 800, 600)).toEqual({
      sx: 0,
      sy: 0,
      sw: 800,
      sh: 600,
    });
  });

  it("draws cropped, flipped, rotated image with element opacity", () => {
    const { element } = setup();
    const flipped = {
      ...element,
      scale: [-1, 1] as [number, number],
      opacity: 70,
      angle: (Math.PI / 2) as typeof element.angle,
    };
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d")!;
    const image = new Image();
    Object.defineProperty(image, "naturalWidth", { value: 500 });
    Object.defineProperty(image, "naturalHeight", { value: 200 });
    const draw = vi.spyOn(ctx, "drawImage");
    const flip = vi.spyOn(ctx, "scale");
    const rotate = vi.spyOn(ctx, "rotate");
    expect(paintNativeImage(ctx, flipped, image)).toBe(true);
    expect(draw).toHaveBeenCalledWith(
      image,
      0,
      0,
      500,
      200,
      -260,
      -130,
      520,
      260,
    );
    expect(flip).toHaveBeenCalledWith(-1, 1);
    expect(rotate).toHaveBeenCalledWith(Math.PI / 2);
    expect(paintNativeImage(ctx, flipped, null)).toBe(false);
  });

  it("caches decoded bitmaps and ignores stale asynchronous completions", () => {
    const { scene, element } = setup();
    const created: HTMLImageElement[] = [];
    const factory = () => {
      const image = {
        src: "",
        onload: null,
        onerror: null,
      } as unknown as HTMLImageElement;
      created.push(image);
      return image;
    };
    const onReady = vi.fn();
    const cache = new NativeImageCache(factory);
    cache.sync(scene, onReady);
    cache.sync(scene, onReady);
    expect(created).toHaveLength(1);
    expect(cache.get(element.fileId)).toBeNull();
    created[0].onload?.(new Event("load"));
    expect(cache.get(element.fileId)).toBe(created[0]);
    expect(onReady).toHaveBeenCalledTimes(1);
    const different = {
      ...scene,
      files: {
        ...scene.files,
        [element.fileId!]: {
          mimeType: "image/png",
          dataURL: "data:image/png;base64,BBBB",
        },
      },
    };
    cache.sync(different, onReady);
    expect(created).toHaveLength(2);
    created[0].onload?.(new Event("load"));
    expect(onReady).toHaveBeenCalledTimes(1);
    created[1].onerror?.(new Event("error"));
    expect(onReady).toHaveBeenCalledTimes(2);
    expect(cache.get(element.fileId)).toBeNull();
    cache.clear();
  });
});


describe("shared image import geometry and file identity", () => {
  it("uses original viewport dimensions and deduplicates files by original ID", () => {
    const viewport = { height: 600, zoom: { value: 1 } } as Parameters<typeof getImageNaturalDimensions>[2];
    const center = { x: 300, y: 200 };
    const dimensions = { width: 1200, height: 600 };
    const file = { mimeType: "image/png", dataURL: sample, fileId: "canonical-file-id" as FileId };
    const a = addNativeImage(blankScene(), file, dimensions, center, viewport);
    const expected = getImageNaturalDimensions({ ...center, width: 0, height: 0 },
      { naturalWidth: 1200, naturalHeight: 600 }, viewport);
    expect(a.element).toMatchObject(expected);
    const b = addNativeImage(a.scene, file, dimensions, { x: 100, y: 100 }, viewport);
    expect(b.element.fileId).toBe(a.element.fileId);
    expect(b.element.id).not.toBe(a.element.id);
    expect(b.scene.files).toBe(a.scene.files);
    expect(Object.keys(b.scene.files)).toHaveLength(1);
  });
});


it("inserts multiple images using the original centered grid, shared files and one history entry", () => {
  const source = blankScene();
  const session = new CoreEditorSession(source);
  const state = { ...session.controller.getAppState(), height: 600, width: 800, currentItemOpacity: 70 };
  const center = { x: 400, y: 300 };
  const file = { mimeType: "image/png", dataURL: sample, fileId: "shared" as FileId };
  try {
    const result = insertNativeImageBatch(source, [
      { file, dimensions: { width: 1200, height: 600 } },
      { file, dimensions: { width: 1200, height: 600 } },
      { file: { ...file, fileId: "other" as FileId }, dimensions: { width: 300, height: 500 } },
    ], center, state);
    expect(result.ids).toHaveLength(3);
    expect(Object.keys(result.scene.files)).toHaveLength(2);
    expect(source.elements).toHaveLength(0);
    const inserted = result.scene.elements.filter(el => result.ids.includes(el.id));
    expect(inserted.every(el => el.opacity === 70)).toBe(true);
    const expected = positionElementsOnGrid(inserted.map(el => ({ ...el, x: 0, y: 0 })),
      center.x, center.y, 50 / state.zoom.value);
    expect(inserted.map(el => [el.x, el.y, el.width, el.height])).toEqual(
      expected.map(el => [el.x, el.y, el.width, el.height]));
    session.commit(source, result.scene);
    expect(session.undo().elements).toHaveLength(0);
    expect(session.redo().elements).toHaveLength(3);
  } finally { session.destroy(); }
});

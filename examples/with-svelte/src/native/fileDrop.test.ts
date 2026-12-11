import { describe, expect, it } from "vitest";
import { blankScene, createShape, serializeScene } from "./scene";
import { readNativeDroppedFile } from "./fileDrop";

describe("original dropped-file classification", () => {
  it("recognizes Excalidraw scene JSON and does not treat malformed JSON as an image", async () => {
    const scene = { ...blankScene(), elements: [createShape("rectangle", { x: 10, y: 20 }, { x: 110, y: 120 })] };
    const dropped = await readNativeDroppedFile(new File([serializeScene(scene)], "drawing.excalidraw"));
    expect(dropped.kind).toBe("document");
    if (dropped.kind !== "document") throw Error("Expected document");
    expect(dropped.scene).toEqual(scene);
    await expect(readNativeDroppedFile(new File(["broken"], "drawing.excalidraw"))).rejects.toThrow();
  });

  it("recognizes library files without interpreting them as scene JSON", async () => {
    const result = await readNativeDroppedFile(new File(["{}"], "items.excalidrawlib"));
    expect(result.kind).toBe("library");
  });

  it("falls back to image insertion for ordinary SVG without embedded scene data", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><rect width="100" height="100"/></svg>';
    const result = await readNativeDroppedFile(new File([svg], "image.svg", { type: "image/svg+xml" }));
    expect(result.kind).toBe("image");
  });
});

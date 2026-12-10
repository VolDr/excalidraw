import { describe, expect, it } from "vitest";
import { blankScene, createShape, createText } from "./scene";
import { nativeGraphSelection, nativeGraphLayoutUnits, nativeGraphStyleTargets, nativeGraphTypographyTargets } from "./graphSelection";

describe("native shared graph selection policy", () => {
  it("allows nested frame members and respects editing scope", () => {
    const a = { ...createShape("rectangle", {x: 0, y: 0}, {x: 100, y: 80}), groupIds: ["inner", "outer"] };
    const b = { ...createShape("ellipse", {x: 120, y: 0}, {x: 220, y: 80}), groupIds: ["inner", "outer"] };
    const c = { ...createShape("diamond", {x: 240, y: 0}, {x: 340, y: 80}), groupIds: ["outer"] };
    const scene = { ...blankScene(), elements: [a,b,c] };
    expect(nativeGraphSelection(scene, [a.id])).toBeNull();
    expect(nativeGraphSelection(scene, [a.id,b.id], "outer")?.selectedGroupIds.inner).toBe(true);
    expect(nativeGraphSelection(scene, [a.id], "inner")?.roots).toEqual([a]);
    expect(nativeGraphStyleTargets(scene, [a.id,b.id,c.id])).toEqual([a,b,c]);
    expect(nativeGraphLayoutUnits(scene, [a.id,b.id,c.id])).toBe(2);
    expect(nativeGraphSelection({ ...scene, elements: [a,{...b,locked:true},c] }, [a.id,b.id,c.id])).toBeNull();
  });
  it("exposes rotated and fixed-width text without requiring independent unrotated geometry", () => {
    const a = { ...createText({x: 0,y:0}, "Text"), angle: Math.PI / 4 as ReturnType<typeof createText>["angle"], autoResize: false };
    const scene = { ...blankScene(), elements: [a] };
    expect(nativeGraphTypographyTargets(scene, [a.id])).toEqual([a]);
  });
});

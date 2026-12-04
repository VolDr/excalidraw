import { describe, expect, it } from "vitest";
import { ARROWHEAD_CHOICES, getArrowheadForPicker } from "@excalidraw/element";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { blankScene, createShape } from "./scene";
import { nativeArrowheadTargets } from "./styles";

describe("native arrowhead controls", () => {
  it("lists all canonical values and normalizes legacy picker values", () => {
    expect(new Set(ARROWHEAD_CHOICES).size).toBe(15);
    expect(getArrowheadForPicker("crowfoot_many")).toBe("cardinality_many");
    expect(getArrowheadForPicker("dot")).toBe("circle");
  });
  it("offers a valid arrow but not a locked or mixed selection", () => {
    const arrow = createShape("arrow", { x: 0, y: 0 }, { x: 100, y: 100 }, getDefaultAppState());
    const box = createShape("rectangle", { x: 120, y: 120 }, { x: 180, y: 180 });
    const scene = { ...blankScene(), elements: [arrow, box] };
    expect(nativeArrowheadTargets(scene, [arrow.id], {})).toEqual([arrow]);
    expect(nativeArrowheadTargets(scene, [arrow.id, box.id], {})).toEqual([]);
    expect(nativeArrowheadTargets({ ...scene, elements: [{ ...arrow, locked: true }, box] }, [arrow.id], {})).toEqual([]);
  });
});

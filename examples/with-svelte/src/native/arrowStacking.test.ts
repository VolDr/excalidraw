import { describe, it, expect } from "vitest";
import { getCoreArrowRaisePlan } from "@excalidraw/element";
import { createShape, createText } from "./scene";
const box = (x: number) => createShape("rectangle", { x, y: 0 }, { x: x + 80, y: 80 });
describe("shared arrow stacking blocks", () => {
  it("raises an entire arrow-caption unit above a complete target group", () => {
    const arrow = createShape("arrow", { x: 0, y: 100 }, { x: 150, y: 100 });
    const label = { ...createText({ x: 30, y: 80 }, "Caption"), containerId: arrow.id };
    const a = { ...box(100), groupIds: ["target"] };
    const b = { ...box(200), groupIds: ["target"] };
    const other = box(300);
    const plan = getCoreArrowRaisePlan([arrow, label, other, a, b], arrow.id, a.id);
    expect(plan?.ordered.map(el => el.id)).toEqual([other.id, a.id, b.id, arrow.id, label.id]);
    expect([...plan!.movingIds]).toEqual([arrow.id, label.id]);
  });
  it("raises sibling units within a common group but never splits a locked or malformed unit", () => {
    const arrow = { ...createShape("arrow", { x: 0, y: 100 }, { x: 150, y: 100 }), groupIds: ["inner", "outer"] };
    const sibling = { ...box(0), groupIds: ["inner", "outer"] };
    const target = { ...box(200), groupIds: ["outer"] };
    const other = box(400);
    expect(getCoreArrowRaisePlan([arrow, sibling, target, other], arrow.id, target.id)?.ordered.map(el => el.id)).toEqual([target.id, arrow.id, sibling.id, other.id]);
    expect(getCoreArrowRaisePlan([arrow, { ...sibling, locked: true }, target, other], arrow.id, target.id)).toBeNull();
    expect(getCoreArrowRaisePlan([arrow, other, sibling, target], arrow.id, target.id)).toBeNull();
  });
});

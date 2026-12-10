import { describe, expect, it } from "vitest";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { blankScene } from "./scene";
import { nativeFrameFromDrag } from "./frames";
import { canActivateNativeEmbed, canEditNativeEmbed, commitNativeEmbed, getNativeActiveEmbedElement, nativeEmbedClip, nativeEmbedDraft } from "./embeds";

const link = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const frameFixture = () => {
  const frame = nativeFrameFromDrag({ x: 0, y: 0 }, { x: 300, y: 200 });
  if (!frame) throw new Error("Expected frame");
  const draft = nativeEmbedDraft({ x: 50, y: 50 }, { x: 350, y: 150 });
  return { frame, draft, source: { ...blankScene(), elements: [frame] } };
};
describe("native framed embeds", () => {
  it("inserts through core frame ownership and edits the existing child", () => {
    const { frame, draft, source } = frameFixture();
    const next = commitNativeEmbed(source, draft, link, false, {
      state: getDefaultAppState(), start: { x: 50, y: 50 },
    });
    const embed = next.elements.find(el => el.id === draft.id);
    if (!embed || embed.type !== "embeddable") throw new Error("Expected embed");
    expect(embed.frameId).toBe(frame.id);
    expect(source.elements).toHaveLength(1);
    expect(canEditNativeEmbed(next, embed)).toBe(true);
    expect(canActivateNativeEmbed(next, embed)).toBe(true);
    const edited = commitNativeEmbed(next, embed, "https://www.youtube.com/watch?v=aqz-KE-bpKQ", true);
    expect(edited).not.toBe(next);
    expect(edited.elements.find(el => el.id === embed.id)?.frameId).toBe(frame.id);
  });
  it("resolves an explicit activation only against an unambiguous current embed", () => {
    const { frame, draft, source } = frameFixture();
    const embed = { ...draft, frameId: frame.id, link };
    const scene = { ...source, elements: [frame, embed] };
    expect(getNativeActiveEmbedElement(scene, embed.id, link)).toBe(embed);
    const moved = { ...embed, x: embed.x + 10 };
    expect(getNativeActiveEmbedElement({ ...scene, elements: [frame, moved] }, embed.id, link)).toBe(moved);
    for (const elements of [
      [frame],
      [embed],
      [frame, embed, { ...embed, isDeleted: true }],
      [frame, { ...embed, isDeleted: true }],
      [frame, { ...embed, link: "https://example.com" }],
      [frame, { ...embed, width: Number.NaN }],
    ]) {
      expect(getNativeActiveEmbedElement({ ...scene, elements }, embed.id, link)).toBeUndefined();
    }
  });

  it("uses stable frame clipping only when both original flags are enabled", () => {
    const { frame, draft, source } = frameFixture();
    const embed = { ...draft, frameId: frame.id, angle: Math.PI / 4 };
    const scene = { ...source, elements: [embed, frame] };
    const defaults = getDefaultAppState().frameRendering;
    for (const enabled of [true, false]) for (const clip of [true, false]) {
      expect(nativeEmbedClip(scene, embed, { frameRendering: { ...defaults, enabled, clip } }))
        .toBe(enabled && clip ? frame : null);
    }
    expect(canActivateNativeEmbed(scene, { ...embed, width: Number.NaN })).toBe(false);
    expect(canActivateNativeEmbed({ ...scene, elements: [embed] }, embed)).toBe(false);
    expect(canActivateNativeEmbed({ ...scene, elements: [embed, { ...frame, isDeleted: true }] }, embed)).toBe(false);
    expect(canActivateNativeEmbed({ ...scene, elements: [embed, frame, frame] }, embed)).toBe(false);
  });
});

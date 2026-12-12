import { describe, expect, it } from "vitest";
import { createPastedTextElements, getPastedSVGFile, resolvePastedMixedContent } from "@excalidraw/excalidraw/headless";
import { CoreEditorSession } from "@excalidraw/element";
import { blankScene } from "./scene";

describe("shared original clipboard insertion", () => {
  it("recognizes SVG source only in ordinary paste", () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>';
    expect(getPastedSVGFile(svg, false)?.type).toBe("image/svg+xml");
    expect(getPastedSVGFile(svg, true)).toBeNull();
    expect(getPastedSVGFile("ordinary text", false)).toBeNull();
  });
  it("joins mixed-content text when image insertion is disabled", async () => {
    const result = await resolvePastedMixedContent([
      { type: "text", value: "One" }, { type: "imageUrl", value: "https://example.com/image.png" },
      { type: "text", value: "Two" },
    ], false, false);
    expect(result).toEqual({ files: [], text: "One\n\nTwo" });
  });
  it("splits normal multiline paste and preserves one element for plain paste", () => {
    const session = new CoreEditorSession(blankScene());
    try {
      const state = { ...session.controller.getAppState(), width: 1000, height: 800 };
      const at = { x: 400, y: 200 };
      const offsets = { left: 10, right: 10, top: 10, bottom: 10 };
      const regular = createPastedTextElements("One\nTwo", false, at, state, offsets, () => null);
      const plain = createPastedTextElements("One\nTwo", true, at, state, offsets, () => null);
      expect(regular.map(el => el.originalText)).toEqual(["One", "Two"]);
      expect(regular[1].y).toBeGreaterThan(regular[0].y);
      expect(plain).toHaveLength(1);
      expect(plain[0].originalText).toBe("One\nTwo");
    } finally { session.destroy(); }
  });
});


it("uses the original spreadsheet parsing and chart geometry", async () => {
  const { tryParseSpreadsheet, renderSpreadsheet, isSpreadsheetValidForChartType, isMaybeMermaidDefinition } = await import("@excalidraw/excalidraw/headless");
  const parsed = tryParseSpreadsheet("Month\tSales\nJan\t12\nFeb\t20\nMar\t15");
  expect(parsed.ok).toBe(true);
  if (!parsed.ok) throw Error("Expected spreadsheet");
  expect(isSpreadsheetValidForChartType(parsed.data, "bar")).toBe(true);
  const elements = renderSpreadsheet("bar", parsed.data, 0, 0, 0.25);
  expect(elements?.length).toBeGreaterThan(0);
  expect(isMaybeMermaidDefinition("flowchart TD\nA-->B")).toBe(true);
  expect(isMaybeMermaidDefinition("plain text")).toBe(false);
});


it("shares the original embed URL admission without interpreting mixed prose as embeds", async () => {
  const { getPastedEmbeddableURLs, createPastedEmbeddable } = await import("@excalidraw/excalidraw/headless");
  const { getEmbedLink } = await import("@excalidraw/element");
  const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  expect(getPastedEmbeddableURLs(url)).toEqual([url]);
  expect(getPastedEmbeddableURLs(url + "\nordinary prose")).toEqual([]);
  const data = getEmbedLink(url);
  if (!data) throw Error("Expected supported provider");
  const session = new CoreEditorSession(blankScene());
  try {
    const element = createPastedEmbeddable(20, 40, url, data, session.controller.getAppState());
    expect(element).toMatchObject({ type: "embeddable", x: 20, y: 40, link: url, width: data.intrinsicSize.w, height: data.intrinsicSize.h });
  } finally { session.destroy(); }
});

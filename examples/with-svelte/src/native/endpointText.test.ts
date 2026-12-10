import { describe, expect, it } from "vitest";
import { getDefaultAppState } from "@excalidraw/excalidraw/headless";
import { blankScene, createShape, canEditNativeStandaloneText, replaceText, deleteNativeStandaloneText } from "./scene";
import { beginNativeEndpointText, commitNativeEndpointText, previewNativeEndpointText } from "./endpointText";

describe("native arrow endpoint text", () => {
  const fixture = () => {
    const arrow = createShape("arrow", { x: 20, y: 30 }, { x: 120, y: 30 });
    if (arrow.type !== "arrow") throw new Error("Expected arrow");
    const scene = { ...blankScene(), elements: [arrow] };
    const state = { ...getDefaultAppState(), isBindingEnabled: true };
    return { arrow, scene, state };
  };
  it("uses original endpoint placement and reciprocal binding without moving the arrow", () => {
    const { arrow, scene, state } = fixture();
    const draft = beginNativeEndpointText(scene, { x: 120, y: 30 }, state);
    expect(draft?.end).toBe("end");
    if (!draft) throw new Error("Expected endpoint draft");
    const preview = previewNativeEndpointText(scene, draft, "Longer text");
    expect(preview?.textAlign).toBe("left");
    const next = commitNativeEndpointText(scene, draft, "Longer text", state);
    expect(next).not.toBe(scene);
    const updated = next.elements.find(el => el.id === arrow.id);
    const text = next.elements.find(el => el.id === draft.seed.id);
    expect(updated).toMatchObject({ endBinding: { elementId: draft.seed.id, mode: "orbit" }, points: arrow.points });
    expect(text).toMatchObject({ type: "text", originalText: "Longer text", containerId: null, boundElements: [{ id: arrow.id, type: "arrow" }] });
    expect(scene.elements[0]).toBe(arrow);
    expect(arrow.endBinding).toBeNull();
    expect(commitNativeEndpointText(scene, draft, "   ", state)).toBe(scene);
  });
  it("edits and deletes an endpoint text through the original binding lifecycle", () => {
    const { arrow, scene, state } = fixture();
    const draft = beginNativeEndpointText(scene, { x: 120, y: 30 }, state)!;
    const attached = commitNativeEndpointText(scene, draft, "Text", state);
    const text = attached.elements.find(el => el.id === draft.seed.id)!;
    expect(canEditNativeStandaloneText(attached, text)).toBe(true);
    const edited = replaceText(attached, text.id, "Much longer text\nsecond line");
    expect(edited).not.toBe(attached);
    expect(edited.elements.find(el => el.id === text.id)).toMatchObject({ originalText: "Much longer text\nsecond line", boundElements: [{ id: arrow.id, type: "arrow" }] });
    expect(edited.elements.find(el => el.id === arrow.id)).toMatchObject({ endBinding: { elementId: text.id, mode: "orbit" } });
    expect(attached.elements.find(el => el.id === text.id)).toBe(text);
    const deleted = deleteNativeStandaloneText(edited, text.id);
    expect(deleted.elements.find(el => el.id === text.id)?.isDeleted).toBe(true);
    expect(deleted.elements.find(el => el.id === arrow.id)).toMatchObject({ endBinding: null });
    const locked = { ...attached, elements: attached.elements.map(el => el.id === arrow.id ? { ...el, locked: true } : el) };
    expect(replaceText(locked, text.id, "Forbidden")).toBe(locked);
    expect(deleteNativeStandaloneText(locked, text.id)).toBe(locked);
  });

  it("does not bind hidden, stale or disabled endpoints", () => {
    const { arrow, scene, state } = fixture();
    expect(beginNativeEndpointText(scene, { x: 120, y: 30 }, { ...state, isBindingEnabled: false })).toBeNull();
    const draft = beginNativeEndpointText(scene, { x: 120, y: 30 }, state)!;
    expect(draft).toBeTruthy();
    const changed = { ...scene, elements: [{ ...arrow, version: arrow.version + 1 }] };
    expect(commitNativeEndpointText(changed, draft, "Text", state)).toBe(changed);
    const front = createShape("rectangle", { x: 100, y: 10 }, { x: 140, y: 50 }, { ...state, currentItemBackgroundColor: "#ffffff" });
    expect(beginNativeEndpointText({ ...scene, elements: [arrow, front] }, { x: 120, y: 30 }, state)).toBeNull();
  });
});

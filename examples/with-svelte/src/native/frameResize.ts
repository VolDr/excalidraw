import { CoreEditorSession, getTransformHandles } from "@excalidraw/element";

import type { ExcalidrawFrameLikeElement } from "@excalidraw/element/types";
import type { AppState } from "@excalidraw/excalidraw/types";

import { nativeElementsMap } from "./coreAdapter";
import { reconcileNativeResizedFrameMembership } from "./frameMembership";

import type { Point, SceneFile } from "./scene";

export type NativeFrameHandle = "nw" | "ne" | "sw" | "se" | "n" | "s" | "e" | "w";
const cornerHandles: NativeFrameHandle[] = ["nw", "ne", "sw", "se", "n", "s", "e", "w"];

const eligibleFrame = (
  scene: SceneFile, id: string,
): ExcalidrawFrameLikeElement | null => {
  const item = scene.elements.find((e) => e.id === id);
  if (!item || (item.type !== "frame" && item.type !== "magicframe") || item.isDeleted || item.locked ||
      item.angle !== 0 ||
      ![item.x, item.y, item.width, item.height].every(Number.isFinite) ||
      item.width <= 0 || item.height <= 0) return null;
  const byId = new Map(scene.elements.map(el => [el.id, el]));
  if (byId.size !== scene.elements.length) return null;
  const seen = new Set([id]);
  let parent = item.frameId;
  while (parent) {
    const frame = byId.get(parent);
    if (!frame || frame.isDeleted || (frame.type !== "frame" && frame.type !== "magicframe") || seen.has(parent)) return null;
    seen.add(parent); parent = frame.frameId;
  }
  return item;
};

/** Excalidraw core handle coordinates, without rotation: frames cannot rotate. */
export const nativeFrameHandleLocations = (
  scene: SceneFile,
  id: string,
  zoom: number,
): Partial<Record<NativeFrameHandle, Point>> => {
  const frame = eligibleFrame(scene, id);
  if (!frame || !Number.isFinite(zoom) || zoom <= 0) return {};
  try {
    const handles = getTransformHandles(
      frame, { value: zoom } as Parameters<typeof getTransformHandles>[1],
      nativeElementsMap(scene), "mouse",
    );
    const result: Partial<Record<NativeFrameHandle, Point>> = {};
    for (const key of cornerHandles) {
      const box = handles[key];
      if (box) result[key] = {
        x: box[0] + box[2] / 2,
        y: box[1] + box[3] / 2,
      };
    }
    return result;
  } catch {
    return {};
  }
};

export const pickNativeFrameHandle = (
  scene: SceneFile,
  id: string,
  at: Point,
  zoom: number,
  tolerance = 9,
): NativeFrameHandle | null => {
  for (const key of cornerHandles) {
    const point = nativeFrameHandleLocations(scene, id, zoom)[key];
    if (point && Math.hypot(at.x - point.x, at.y - point.y) <= tolerance) {
      return key;
    }
  }
  return null;
};

/**
 * Resize an original frame with original transformElements.
 *
 * Preserve the full original frame-membership algorithm: original
 * getElementsInResizingFrame proposes adoption/release of eligible roots.
 * Changes to reciprocal bound graphs or imported group ancestry are
 * rejected by frameMembership, without making a Svelte geometry fork.
 */
export const resizeNativeFrameWithCore = (
  scene: SceneFile,
  id: string,
  handle: NativeFrameHandle,
  pointer: Point,
  session?: CoreEditorSession<SceneFile>,
  options: {
    shouldMaintainAspectRatio?: boolean;
    shouldResizeFromCenter?: boolean;
    editorState?: AppState;
  } = {},
): SceneFile => {
  const before = eligibleFrame(scene, id);
  if (!before || !cornerHandles.includes(handle) ||
      !Number.isFinite(pointer.x) || !Number.isFinite(pointer.y)) return scene;
  // Headless consumers use the same original Scene command as live Svelte.
  const temporary = session ? null : new CoreEditorSession(scene);
  try {
    const next = (session ?? temporary!).previewTransformDocument(
      scene, [id], handle, pointer, options.shouldMaintainAspectRatio ?? false,
      { shouldResizeFromCenter: options.shouldResizeFromCenter },
    );
    const after = eligibleFrame(next, id);
    if (!after || next === scene ||
        after.width <= 0 || after.height <= 0 ||
        after.name !== before.name ||
        after.frameId !== before.frameId ||
        after.index !== before.index) return scene;

    return reconcileNativeResizedFrameMembership(scene, next, id, options.editorState);
  } catch {
    return scene;
  } finally {
    temporary?.destroy();
  }
};

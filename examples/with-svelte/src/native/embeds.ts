import { embeddableURLValidator, getEmbedLink, maybeParseEmbedSrc, newEmbeddableElement, newElementWith, isCoreGraphTransitionValid, getCoreGraphDefects, isFrameLikeElement } from "@excalidraw/element";
import { normalizeLink } from "@excalidraw/common";
import type { ExcalidrawElement, ExcalidrawEmbeddableElement } from "@excalidraw/element/types";
import type { Point, SceneFile } from "./scene";
import type { AppState } from "@excalidraw/excalidraw/types";
import { insertNativeCreatedElement } from "./creation";

/** User input and imported links share the original provider allowlist.
 * Never execute arbitrary iframe markup or allow same-origin privileges.
 * The caller must explicitly activate an embed before mounting its frame. */
export function resolveNativeEmbed(input: string | null | undefined) {
  if (!input || input.length > 8192) return null;
  try {
    const link = normalizeLink(maybeParseEmbedSrc(input.trim()));
    if (!link) return null;
    const url = new URL(link);
    if (url.protocol !== "https:" || url.username || url.password ||
        !embeddableURLValidator(url.href, undefined)) return null;
    const data = getEmbedLink(url.href);
    if (!data || data.error) return null;
    if (data.type !== "document") {
      const resolved = new URL(data.link);
      if (resolved.protocol !== "https:" || resolved.username || resolved.password) return null;
    }
    return { link: url.href, data };
  } catch { return null; }
}

export function nativeEmbedDraft(start: Point, end: Point): ExcalidrawEmbeddableElement {
  return newEmbeddableElement({
    type: "embeddable", x: Math.min(start.x, end.x), y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x), height: Math.abs(end.y - start.y),
    strokeColor: "#1e1e1e", backgroundColor: "transparent", roughness: 0,
  });
}

/** Resolve direct frame ownership without silently exposing a malformed import.
 * Original canvas frames are axis-aligned, including their clipping region. */
export function nativeEmbedFrame(scene: SceneFile, el: ExcalidrawElement) {
  if (!el.frameId) return null;
  const matches = scene.elements.filter(other => other.id === el.frameId);
  const frame = matches[0];
  return matches.length === 1 && frame && isFrameLikeElement(frame) && !frame.isDeleted &&
    !frame.frameId && frame.id !== el.id &&
    [frame.x, frame.y, frame.width, frame.height].every(Number.isFinite) &&
    frame.width > 0 && frame.height > 0 ? frame : undefined;
}

export function canActivateNativeEmbed(scene: SceneFile, el: ExcalidrawElement): boolean {
  return el.type === "embeddable" && !el.isDeleted &&
    [el.x, el.y, el.width, el.height, el.angle].every(Number.isFinite) &&
    el.width > 0 && el.height > 0 && nativeEmbedFrame(scene, el) !== undefined;
}

/** Resolve an explicit activation against the current document, not a stale
 * element object. An ambiguous ID or changed link must not activate remote
 * content (including after a collaborative replacement or undo). */
export function getNativeActiveEmbedElement(scene: SceneFile, id: string, link: string) {
  const matches = scene.elements.filter(el => el.id === id);
  const el = matches[0];
  return matches.length === 1 && el && el.link === link && canActivateNativeEmbed(scene, el)
    ? el : undefined;
}

/** Active embeds are not dragged; the original renderer clips their stable
 * frame membership only when both frame rendering and clipping are enabled. */
export function nativeEmbedClip(scene: SceneFile, el: ExcalidrawElement,
  state: Pick<AppState, "frameRendering">) {
  return state.frameRendering.enabled && state.frameRendering.clip
    ? nativeEmbedFrame(scene, el) ?? null : null;
}

export function canEditNativeEmbed(scene: SceneFile, el: ExcalidrawElement): el is ExcalidrawEmbeddableElement {
  return el.type === "embeddable" && !el.isDeleted && !el.locked && nativeEmbedFrame(scene, el) !== undefined &&
    !el.groupIds.length && !el.boundElements?.length &&
    [el.x, el.y, el.width, el.height, el.angle].every(Number.isFinite) &&
    !scene.elements.some(other => other.id !== el.id && !other.isDeleted &&
      (other.boundElements?.some(ref => ref.id === el.id) ||
        (other.type === "text" && other.containerId === el.id) ||
        (other.type === "arrow" && (other.startBinding?.elementId === el.id || other.endBinding?.elementId === el.id))));
}

export function commitNativeEmbed(scene: SceneFile, draft: ExcalidrawEmbeddableElement, raw: string, editing: boolean,
  creation?: { state: AppState; start: Point }): SceneFile {
  const resolved = resolveNativeEmbed(raw);
  if (!resolved) throw new Error("Unsupported or invalid embed URL");
  const existing = scene.elements.find(el => el.id === draft.id);
  if (editing ? (!existing || !canEditNativeEmbed(scene, existing) || existing.version !== draft.version || existing.versionNonce !== draft.versionNonce) : !!existing) return scene;
  const { w, h } = resolved.data.intrinsicSize;
  const width = draft.width >= 8 && draft.height >= 8 ? draft.width : 320;
  const height = draft.width >= 8 && draft.height >= 8 ? draft.height : 320 * (h / w);
  const updated = newElementWith(draft, { link: resolved.link, width, height });
  if (!editing && creation) return insertNativeCreatedElement(scene, updated, creation.state, { start: creation.start });
  const elements = editing ? scene.elements.map(el => el.id === draft.id ? updated : el) : [...scene.elements, updated];
  if (editing) return isCoreGraphTransitionValid(scene.elements, elements) ? { ...scene, elements } : scene;
  // Insertion is deliberately outside the same-ID geometry transition contract.
  const prior = getCoreGraphDefects(scene.elements);
  return [...getCoreGraphDefects(elements)].every(defect => prior.has(defect)) &&
    [updated.x, updated.y, updated.width, updated.height, updated.angle].every(Number.isFinite)
    ? { ...scene, elements } : scene;
}

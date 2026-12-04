import { CoreEditorSession, canEditCoreLinearGraph, canEditCoreElbowGraph, canMutateCoreSelection, type CoreEditorStyleChange } from "@excalidraw/element";

import type { ExcalidrawElement, ExcalidrawArrowElement } from "@excalidraw/element/types";

import { editableNativeGroupSelection } from "./groupEditing";
import { canEditIndependently, editableSelection } from "./groups";
import { isNativeShape } from "./scene";
import { nativeStickyLabel } from "./stickyNotes";

import type { SceneFile } from "./scene";

/**
 * The Svelte property panel is deliberately a UI adapter for Excalidraw's
 * immutable element update mechanism, not another drawing/style engine.
 *
 * Outside group editing, only independent native roots are editable.
 * Inside a validated editingGroupId we can style a single independent
 * child without touching group ancestry or reciprocal external bindings.
 * Excalidraw's newElementWith still owns update and version semantics.
 */
export type NativeStyleChange = CoreEditorStyleChange;

export function nativeStyleTarget(
  scene: SceneFile,
  id: string | null,
  editingGroupId: string | null = null,
): ExcalidrawElement | null {
  if (!id) {
    return null;
  }
  const element = scene.elements.find((candidate) => candidate.id === id);
  if (!element || !isNativeShape(element) || element.type === "frame") return null;
  if (element.type === "stickynote" && !editingGroupId && !element.groupIds.length && !element.frameId &&
      !element.boundElements?.some(ref => ref.type !== "text") && nativeStickyLabel(scene, element) !== undefined) return element;
  if (editingGroupId) {
    if (
      editableNativeGroupSelection(scene, [id], editingGroupId).length !== 1 ||
      element.isDeleted ||
      element.locked ||
      !!element.frameId ||
      !!element.boundElements?.length ||
      (element.type === "text" && element.containerId !== null) ||
      (element.type === "arrow" &&
        !!(element.startBinding || element.endBinding))
    ) return null;
  } else if (
    !canEditIndependently(element) ||
    editableSelection(scene, [id]).length !== 1
  ) {
    return null;
  }
  return element;
}

export function applyNativeStyle(
  scene: SceneFile,
  id: string,
  change: NativeStyleChange,
  editingGroupId: string | null = null,
  session?: CoreEditorSession<SceneFile>,
): SceneFile {
  if (!nativeStyleTarget(scene, id, editingGroupId)) return scene;
  const core = session ?? new CoreEditorSession(scene);
  try {
    return core.previewStyleDocument(scene, id, change);
  } finally {
    if (!session) core.destroy();
  }
}

/** A complete, safe selection; never apply an action to only half a group. */
export function nativeStyleTargets(scene: SceneFile, ids: readonly string[], editingGroupId: string | null = null): ExcalidrawElement[] {
  if (ids.length === 1) {
    const target = nativeStyleTarget(scene, ids[0], editingGroupId);
    return target ? [target] : [];
  }
  if (!ids.length || editingGroupId || editableSelection(scene, ids).length !== ids.length) return [];
  const roots = scene.elements.filter(el => ids.includes(el.id));
  return roots.length === ids.length && roots.every(el => isNativeShape(el) && !el.isDeleted && !el.locked && el.type !== "frame" && !el.frameId &&
    !el.boundElements?.length && (el.type !== "text" || !el.containerId) &&
    (el.type !== "arrow" || (!el.startBinding && !el.endBinding))) ? roots : [];
}

/** Arrowhead changes use the shared property action; do not require independent
 * geometry when reciprocal arrow relationships are already well-formed. */
export function nativeArrowheadTargets(scene: SceneFile, ids: readonly string[], selectedGroupIds: Record<string, boolean>): ExcalidrawArrowElement[] {
  if (!ids.length || !canMutateCoreSelection(scene.elements, ids, selectedGroupIds)) return [];
  const selected = new Set(ids);
  const targets = scene.elements.filter(el => selected.has(el.id) && !el.isDeleted && !el.locked);
  if (targets.length !== ids.length || !targets.every(el => el.type === "arrow" &&
      (el.elbowed ? canEditCoreElbowGraph(scene.elements, el) : canEditCoreLinearGraph(scene.elements, el)))) return [];
  return targets as ExcalidrawArrowElement[];
}

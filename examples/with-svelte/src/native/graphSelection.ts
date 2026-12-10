import {
  resolveCoreMutationSelection, getSelectedElementsByGroup, isFrameLikeElement,
  isNonDeletedElement, canEditCoreLinearGraph, canEditCoreElbowGraph,
} from "@excalidraw/element";
import { getEditableCaption } from "@excalidraw/excalidraw/headless";
import type { ExcalidrawElement, ElementsMap, ExcalidrawTextElement } from "@excalidraw/element/types";
import { isNativeShape, canEditNativeStandaloneText, type SceneFile } from "./scene";

export const nativeGraphSelection = (scene: SceneFile, ids: readonly string[], scope: string | null = null) =>
  resolveCoreMutationSelection(scene.elements, ids, scope);

/** Use exactly the original alignment/distribution grouping rules, including
 * subgroups of a single selected group. Frame roots are excluded by React too. */
export function nativeGraphLayoutUnits(scene: SceneFile, ids: readonly string[], scope: string | null = null): number {
  const selected = nativeGraphSelection(scene, ids, scope);
  if (!selected || selected.roots.some(isFrameLikeElement)) return 0;
  const map = new Map(scene.elements.filter(isNonDeletedElement).map(el => [el.id, el])) as ElementsMap;
  return getSelectedElementsByGroup(selected.roots, map, {
    editingGroupId: scope, selectedGroupIds: selected.selectedGroupIds,
  }).length;
}

export function nativeGraphStyleTargets(scene: SceneFile, ids: readonly string[], scope: string | null = null): ExcalidrawElement[] {
  const selection = nativeGraphSelection(scene, ids, scope);
  if (!selection || !selection.roots.every(el => isNativeShape(el) && !isFrameLikeElement(el) &&
      (el.type !== "arrow" || (el.elbowed ? canEditCoreElbowGraph(scene.elements, el) : canEditCoreLinearGraph(scene.elements, el))))) return [];
  return selection.roots;
}

export function nativeGraphTypographyTargets(scene: SceneFile, ids: readonly string[], scope: string | null = null): ExcalidrawTextElement[] {
  const selection = nativeGraphSelection(scene, ids, scope);
  if (!selection) return [];
  const targets: ExcalidrawTextElement[] = [];
  for (const root of selection.roots) {
    if (root.type === "text") {
      if (canEditNativeStandaloneText(scene, root)) targets.push(root);
      continue;
    }
    const label = getEditableCaption(scene, root);
    if (label) targets.push(label);
  }
  return targets;
}

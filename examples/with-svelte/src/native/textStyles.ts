import { FONT_FAMILY } from "@excalidraw/common";
import { CoreEditorSession, type CoreEditorTypographyChange } from "@excalidraw/element";

import type {
  ExcalidrawTextElement,
  FontFamilyValues,
} from "@excalidraw/element/types";

import { nativeEditableLabel } from "./boundText";
import { nativeStickyLabel } from "./stickyNotes";
import { isSafeBoundBox } from "./bindings";
import { nativeStyleTarget, nativeStyleTargets } from "./styles";

import type { SceneFile } from "./scene";

/**
 * Svelte exposes typography for standalone text and validated reciprocal
 * box captions. The original Excalidraw Scene owns immutable transactions,
 * wrapping, font metrics and growing bound-text containers. Never implement
 * a second text layout pipeline or mutate imported source elements.
 */
export type NativeTypographyChange = CoreEditorTypographyChange;

const ALLOWED_FONT_FAMILIES: readonly FontFamilyValues[] = [
  FONT_FAMILY.Virgil,
  FONT_FAMILY.Helvetica,
  FONT_FAMILY.Cascadia,
  FONT_FAMILY.Excalifont,
  FONT_FAMILY.Nunito,
];
const ALLOWED_FONT_SIZES = [12, 16, 20, 24, 28, 36, 48, 64, 72];

export const nativeTypographyTarget = (
  scene: SceneFile,
  id: string | null,
  editingGroupId: string | null = null,
): ExcalidrawTextElement | null => {
  if (!id) {
    return null;
  }
  const selected = scene.elements.find((element) => element.id === id);
  if (!selected || selected.isDeleted || selected.locked) {
    return null;
  }

  if (selected.type === "stickynote" && nativeStyleTarget(scene, selected.id, editingGroupId)) {
    return nativeStickyLabel(scene, selected) ?? null;
  }

  // Standalone typography: preserve the existing conservative policy.
  if (selected.type === "text") {
    const element = nativeStyleTarget(scene, id, editingGroupId);
    return element?.type === "text" &&
      element.containerId === null &&
      !element.boundElements?.length &&
      element.angle === 0 &&
      element.autoResize
      ? element
      : null;
  }

  // A selected box owns its reciprocal label. The core redraw below can
  // change both label metrics and container dimensions atomically.
  // Do not expose arbitrary arrow-bound, nested or grouped containers.
  if (
    selected.groupIds.length ||
    !isSafeBoundBox(scene, selected) ||
    selected.boundElements?.length !== 1 ||
    selected.boundElements[0].type !== "text"
  ) {
    return null;
  }
  return nativeEditableLabel(scene, selected) ?? null;
};

export const applyNativeTypography = (
  scene: SceneFile,
  id: string,
  change: NativeTypographyChange,
  editingGroupId: string | null = null,
  session?: CoreEditorSession<SceneFile>,
): SceneFile => {
  const initial = nativeTypographyTarget(scene, id, editingGroupId);
  if (!initial) return scene;
  if (change.key === "fontFamily" && !ALLOWED_FONT_FAMILIES.includes(change.value)) return scene;
  if (change.key === "fontSize" && !ALLOWED_FONT_SIZES.includes(change.value)) return scene;
  const core = session ?? new CoreEditorSession(scene);
  try {
    return core.previewTypographyDocument(scene, initial.id, change);
  } finally {
    if (!session) core.destroy();
  }
};

export function nativeTypographyTargets(scene: SceneFile, ids: readonly string[], editingGroupId: string | null = null): ExcalidrawTextElement[] {
  if (ids.length === 1) {
    const target = nativeTypographyTarget(scene, ids[0], editingGroupId);
    return target ? [target] : [];
  }
  const roots = nativeStyleTargets(scene, ids, editingGroupId);
  return roots.length && roots.every(el => el.type === "text" && !el.containerId && el.angle === 0 && el.autoResize)
    ? roots as ExcalidrawTextElement[] : [];
}

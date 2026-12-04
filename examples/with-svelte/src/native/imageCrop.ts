import { CoreEditorSession } from "@excalidraw/element";

import { imageSourceRect, nativeImageSource } from "./images";
import { nativeStyleTarget } from "./styles";
import type { SceneFile } from "./scene";

/** Svelte validates its raster source; the shared session owns crop geometry. */
export const resetNativeImageCrop = (
  scene: SceneFile,
  id: string,
  session?: CoreEditorSession<SceneFile>,
): SceneFile => {
  const element = nativeStyleTarget(scene, id);
  if (element?.type !== "image" || !element.crop ||
      !nativeImageSource(scene, element) ||
      !imageSourceRect(element, element.crop.naturalWidth, element.crop.naturalHeight)) {
    return scene;
  }
  const core = session ?? new CoreEditorSession(scene);
  try {
    return core.previewImageCropDocument(scene, id, { kind: "reset" });
  } finally {
    if (!session) core.destroy();
  }
};

export function cropNativeImageCenter(
  scene: SceneFile,
  id: string,
  naturalSize: { width: number; height: number },
  session?: CoreEditorSession<SceneFile>,
): SceneFile {
  const element = nativeStyleTarget(scene, id);
  if (element?.type !== "image" ||
      !nativeImageSource(scene, element) ||
      ![naturalSize.width, naturalSize.height].every((n) => Number.isFinite(n) && n > 0) ||
      !imageSourceRect(element, naturalSize.width, naturalSize.height) ||
      element.width <= 0 || element.height <= 0) return scene;
  const core = session ?? new CoreEditorSession(scene);
  try {
    const next = core.previewImageCropDocument(scene, id, { kind: "center", ...naturalSize });
    const candidate = next.elements.find((item) => item.id === id);
    return candidate?.type === "image" &&
      imageSourceRect(candidate, naturalSize.width, naturalSize.height) ? next : scene;
  } finally {
    if (!session) core.destroy();
  }
}


/** Keep the same import/graph eligibility for interactive and one-shot cropping. */
export function applyNativeCropGesture(
  scene: SceneFile,
  id: string,
  intent: Extract<Parameters<CoreEditorSession<SceneFile>["previewImageCropDocument"]>[2], { kind: "handle" | "uncrop" | "move" }>,
  naturalSize: { width: number; height: number },
  session?: CoreEditorSession<SceneFile>,
): SceneFile {
  const element = nativeStyleTarget(scene, id);
  if (element?.type !== "image" || !nativeImageSource(scene, element) ||
      ![naturalSize.width, naturalSize.height].every((n) => Number.isFinite(n) && n > 0) ||
      !imageSourceRect(element, naturalSize.width, naturalSize.height)) return scene;
  const core = session ?? new CoreEditorSession(scene);
  try {
    const next = core.previewImageCropDocument(scene, id, intent);
    const candidate = next.elements.find((item) => item.id === id);
    return candidate?.type === "image" &&
      imageSourceRect(candidate, naturalSize.width, naturalSize.height) ? next : scene;
  } finally {
    if (!session) core.destroy();
  }
}

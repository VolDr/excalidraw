import { CaptureUpdateAction, createImagePlaceholder, getImageNaturalDimensions, insertElementsWithFrameOrder, newImageElement, positionElementsOnGrid } from "@excalidraw/element";
import { IMAGE_MIME_TYPES } from "@excalidraw/common";
import { DocumentActionTransaction, normalizeSVGDataURL } from "@excalidraw/excalidraw/headless";
import { frameAtNativePoint } from "./creation";
import type { AppState, DataURL } from "@excalidraw/excalidraw/types";

import type {
  ExcalidrawElement,
  ExcalidrawImageElement,
  FileId,
} from "@excalidraw/element/types";

import type { Point, SceneFile } from "./scene";

export const NATIVE_IMAGE_TYPES = Object.values(IMAGE_MIME_TYPES);

type ImageMime = typeof NATIVE_IMAGE_TYPES[number];
type ImageFile = { id: string; mimeType: ImageMime; dataURL: DataURL };

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isMime = (value: unknown): value is ImageMime =>
  NATIVE_IMAGE_TYPES.some((mime) => mime === value);

/** Only decode embedded image data URLs, never arbitrary remote URLs. */
export function nativeImageSource(
  scene: SceneFile,
  element: ExcalidrawElement,
): ImageFile | null {
  if (element.type !== "image" || !element.fileId || element.isDeleted) {
    return null;
  }
  return getNativeImageFile(scene, element.fileId);
}

export function getNativeImageFile(scene: SceneFile, id: string): ImageFile | null {
  const record: unknown = scene.files[id];
  if (
    !isRecord(record) ||
    !isMime(record.mimeType) ||
    typeof record.dataURL !== "string"
  ) {
    return null;
  }
  const prefix = `data:${record.mimeType};base64,`;
  if (
    !record.dataURL.startsWith(prefix) ||
    record.dataURL.length <= prefix.length
  ) {
    return null;
  }
  return {
    id,
    mimeType: record.mimeType,
    dataURL: record.dataURL as DataURL,
  };
}

export function addNativeImage(
  scene: SceneFile,
  file: { mimeType: string; dataURL: string; fileId?: FileId },
  dimensions: { width: number; height: number },
  center: Point,
  viewport?: Pick<AppState, "height" | "zoom">,
): { scene: SceneFile; element: ExcalidrawImageElement } {
  if (
    !isMime(file.mimeType) ||
    !file.dataURL.startsWith(`data:${file.mimeType};base64,`) ||
    !Number.isFinite(dimensions.width) ||
    !Number.isFinite(dimensions.height) ||
    dimensions.width <= 0 ||
    dimensions.height <= 0
  ) {
    throw new Error("Неподдерживаемое или некорректное изображение.");
  }
  const scale = Math.min(
    1,
    520 / Math.max(dimensions.width, dimensions.height),
  );
  const width = Math.max(1, dimensions.width * scale);
  const height = Math.max(1, dimensions.height * scale);
  const fileId = file.fileId ?? crypto.randomUUID() as FileId;
  const bounds = viewport ? getImageNaturalDimensions(
    { x: center.x, y: center.y, width: 0, height: 0 },
    { naturalWidth: dimensions.width, naturalHeight: dimensions.height },
    viewport,
  ) : { x: center.x - width / 2, y: center.y - height / 2, width, height };
  if (![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite) ||
      bounds.width <= 0 || bounds.height <= 0) {
    throw new Error("Invalid image dimensions");
  }
  const existing = getNativeImageFile(scene, fileId);
  if (scene.files[fileId] && (!existing || existing.mimeType !== file.mimeType ||
      existing.dataURL !== file.dataURL)) {
    throw new Error("Image file ID conflict");
  }
  const image = newImageElement({
    type: "image",
    ...bounds,
    fileId,
    status: "saved",
  });
  const now = Date.now();
  return {
    element: image,
    scene: {
      ...scene,
      elements: [...scene.elements, image],
      files: existing ? scene.files : {
        ...scene.files,
        [fileId]: {
          id: fileId,
          mimeType: file.mimeType,
          dataURL: file.dataURL,
          created: now,
          lastRetrieved: now,
        },
      },
    },
  };
}

type PreparedNativeImage = {
  file: { mimeType: string; dataURL: string; fileId: FileId };
  dimensions: { width: number; height: number };
};

/** One native document transaction for the original multi-image grid.
 * Decoding and normalization have already completed; the source stays immutable. */
export function insertNativeImageBatch(
  source: SceneFile, prepared: readonly PreparedNativeImage[], center: Point, state: AppState,
): { scene: SceneFile; ids: string[] } {
  if (!prepared.length || ![center.x, center.y, state.height, state.zoom.value].every(Number.isFinite) ||
      state.height <= 0 || state.zoom.value <= 0) return { scene: source, ids: [] };
  const tx = new DocumentActionTransaction(source.elements, state);
  try {
    const frame = frameAtNativePoint(tx.scene, center, state);
    let withFiles = source;
    const elements: ExcalidrawImageElement[] = [];
    for (const { file, dimensions } of prepared) {
      // Reuse the original file record/deduplication path. Only the original
      // placeholder determines live element styling and natural geometry.
      const added = addNativeImage(withFiles, file, dimensions, center, state);
      withFiles = { ...withFiles, files: added.scene.files };
      const placeholder = createImagePlaceholder(center.x, center.y, frame?.id ?? null, state);
      const bounds = getImageNaturalDimensions(placeholder, {
        naturalWidth: dimensions.width, naturalHeight: dimensions.height,
      }, state);
      elements.push({ ...placeholder, ...bounds, fileId: file.fileId, status: "saved" });
    }
    const positioned = positionElementsOnGrid(elements, center.x, center.y, 50 / state.zoom.value);
    insertElementsWithFrameOrder(tx.scene, positioned);
    const adopted = tx.adopt("finalize", {
      elements: tx.scene.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    });
    const ids = positioned.map(el => el.id);
    if (adopted === source.elements || ids.some(id => !adopted.some(el => el.id === id && !el.isDeleted))) {
      return { scene: source, ids: [] };
    }
    return { scene: { ...withFiles, elements: [...adopted] }, ids };
  } catch {
    return { scene: source, ids: [] };
  } finally { tx.destroy(); }
}

export function imageSourceRect(
  element: ExcalidrawImageElement,
  naturalWidth: number,
  naturalHeight: number,
): { sx: number; sy: number; sw: number; sh: number } | null {
  if (naturalWidth <= 0 || naturalHeight <= 0) {
    return null;
  }
  const c = element.crop;
  if (!c) {
    return { sx: 0, sy: 0, sw: naturalWidth, sh: naturalHeight };
  }
  if (
    ![c.x, c.y, c.width, c.height, c.naturalWidth, c.naturalHeight].every(
      (value) => Number.isFinite(value),
    ) ||
    c.width <= 0 ||
    c.height <= 0 ||
    c.naturalWidth <= 0 ||
    c.naturalHeight <= 0 ||
    c.x < 0 ||
    c.y < 0 ||
    c.x + c.width > c.naturalWidth ||
    c.y + c.height > c.naturalHeight
  ) {
    return null;
  }
  return {
    sx: (c.x / c.naturalWidth) * naturalWidth,
    sy: (c.y / c.naturalHeight) * naturalHeight,
    sw: (c.width / c.naturalWidth) * naturalWidth,
    sh: (c.height / c.naturalHeight) * naturalHeight,
  };
}

export function paintNativeImage(
  ctx: CanvasRenderingContext2D,
  element: ExcalidrawImageElement,
  image: HTMLImageElement | null,
): boolean {
  if (
    !image ||
    element.isDeleted ||
    element.width <= 0 ||
    element.height <= 0
  ) {
    return false;
  }
  const rect = imageSourceRect(
    element,
    image.naturalWidth,
    image.naturalHeight,
  );
  if (!rect) {
    return false;
  }
  ctx.save();
  ctx.globalAlpha = element.opacity / 100;
  ctx.translate(element.x + element.width / 2, element.y + element.height / 2);
  ctx.rotate(element.angle);
  ctx.scale(
    element.scale?.[0] === -1 ? -1 : 1,
    element.scale?.[1] === -1 ? -1 : 1,
  );
  ctx.drawImage(
    image,
    rect.sx,
    rect.sy,
    rect.sw,
    rect.sh,
    -element.width / 2,
    -element.height / 2,
    element.width,
    element.height,
  );
  ctx.restore();
  return true;
}

type CachedImage = {
  source: string;
  image: HTMLImageElement;
  status: "loading" | "ready" | "error";
};

/** Scene-scoped image cache: reuse decoded images, invalidate on file change. */
export class NativeImageCache {
  private readonly cache = new Map<string, CachedImage>();

  constructor(
    private readonly createImage: () => HTMLImageElement = () => new Image(),
  ) {}

  sync(scene: SceneFile, onReady: () => void): void {
    const used = new Set<string>();
    for (const element of scene.elements) {
      const source = nativeImageSource(scene, element);
      if (!source) {
        continue;
      }
      used.add(source.id);
      const old = this.cache.get(source.id);
      if (old?.source === source.dataURL) {
        continue;
      }
      const image = this.createImage();
      const cached: CachedImage = {
        source: source.dataURL,
        image,
        status: "loading",
      };
      this.cache.set(source.id, cached);
      image.onload = () => {
        if (this.cache.get(source.id) === cached) {
          cached.status = "ready";
          onReady();
        }
      };
      image.onerror = () => {
        if (this.cache.get(source.id) === cached) {
          cached.status = "error";
          onReady();
        }
      };
      try {
        image.src = source.mimeType === IMAGE_MIME_TYPES.svg
          ? normalizeSVGDataURL(source.dataURL) : source.dataURL;
      } catch {
        cached.status = "error";
        onReady();
      }
    }
    for (const id of this.cache.keys()) {
      if (!used.has(id)) {
        this.cache.delete(id);
      }
    }
  }

  get(id: string | null): HTMLImageElement | null {
    if (!id) {
      return null;
    }
    const entry = this.cache.get(id);
    return entry?.status === "ready" ? entry.image : null;
  }

  clear(): void {
    this.cache.clear();
  }
}

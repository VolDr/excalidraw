import { DEFAULT_IMAGE_OPTIONS, MIME_TYPES } from "@excalidraw/common";
import { normalizeSVG } from "@excalidraw/element";
import type { FileId } from "@excalidraw/element/types";
import type { DataURL, ImageOptions } from "../types";
import { t } from "../i18nCore";
import {
  dataURLToString, generateIdFromFile, getDataURL, getDataURL_sync,
  isSupportedImageFile, resizeImageFile, SVGStringToFile,
} from "./blob";

/** The original App.initializeImage file preparation, shared by both hosts.
 * File identity is computed before compression; existing data is reused. */
export async function prepareImageFile(
  imageFile: File,
  options: ImageOptions = DEFAULT_IMAGE_OPTIONS!,
  getExistingDataURL: (fileId: FileId) => DataURL | undefined = () => undefined,
  generateIdForFile?: (file: File) => string | Promise<string>,
) {
  if (!isSupportedImageFile(imageFile)) {
    throw new Error(t("errors.unsupportedFileType"));
  }
  const mimeType = imageFile.type;
  if (mimeType === MIME_TYPES.svg) {
    try {
      imageFile = SVGStringToFile(normalizeSVG(await imageFile.text()), imageFile.name);
    } catch (error) {
      console.warn(error);
      throw new Error(t("errors.svgImageInsertError"));
    }
  }

  const fileId = await ((generateIdForFile?.(imageFile) as Promise<FileId>) ||
    generateIdFromFile(imageFile));
  if (!fileId) {
    console.warn("Couldn't generate file id or the supplied generateIdForFile didn't resolve to one.");
    throw new Error(t("errors.imageInsertError"));
  }

  const existingDataURL = getExistingDataURL(fileId);
  if (!existingDataURL) {
    const maxWidthOrHeight = options.maxWidthOrHeight ?? DEFAULT_IMAGE_OPTIONS!.maxWidthOrHeight!;
    const maxFileSizeBytes = options.maxFileSizeBytes ?? DEFAULT_IMAGE_OPTIONS!.maxFileSizeBytes!;
    try {
      imageFile = await resizeImageFile(imageFile, { maxWidthOrHeight });
    } catch (error) {
      console.error("Error trying to resizing image file on insertion", error);
    }
    if (imageFile.size > maxFileSizeBytes) {
      throw new Error(t("errors.fileTooBig", {
        maxSize: `${Math.trunc(maxFileSizeBytes / 1024 / 1024)}MB`,
      }));
    }
  }
  return { mimeType, fileId, dataURL: existingDataURL || await getDataURL(imageFile) };
}

/** Original imported-SVG normalization; SVG is decoded only as an image. */
export const normalizeSVGDataURL = (dataURL: DataURL): DataURL =>
  getDataURL_sync(normalizeSVG(dataURLToString(dataURL)), MIME_TYPES.svg);

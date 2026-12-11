import { MIME_TYPES } from "@excalidraw/common";
import { isSupportedImageFileType, normalizeFile, parseFileContents } from "@excalidraw/excalidraw/headless";
import { parseScene, type SceneFile } from "./scene";

export type NativeDroppedFile =
  | { kind: "document"; file: File; scene: SceneFile }
  | { kind: "library"; file: File }
  | { kind: "image"; file: File }
  | { kind: "unsupported"; file: File };

/** Same classification as the original drop handler: PNG/SVG scene data
 * takes precedence over ordinary image insertion. EncodingError falls
 * through to image insertion; a malformed document is not inserted as text. */
export async function readNativeDroppedFile(input: File): Promise<NativeDroppedFile> {
  const file = await normalizeFile(input);
  if (file.type === MIME_TYPES.excalidrawlib || /\.excalidrawlib$/i.test(file.name)) {
    return { kind: "library", file };
  }
  if (file.type === MIME_TYPES.png || file.type === MIME_TYPES.svg) {
    try {
      const scene = parseScene(await parseFileContents(file));
      return { kind: "document", file, scene };
    } catch (error) {
      if (!(error instanceof Error) || error.name !== "EncodingError") throw error;
      return { kind: "image", file };
    }
  }
  if (isSupportedImageFileType(file.type)) return { kind: "image", file };
  if (file.type === MIME_TYPES.json || file.type === MIME_TYPES.excalidraw ||
      /\.(excalidraw|json)$/i.test(file.name)) {
    return { kind: "document", file, scene: parseScene(await parseFileContents(file)) };
  }
  return { kind: "unsupported", file };
}

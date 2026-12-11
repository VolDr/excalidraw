// -----------------------------------------------------------------------------
// ExcalidrawImageElement & related helpers
// -----------------------------------------------------------------------------

import { MIME_TYPES, SVG_NS, getStrokeWidthByKey } from "@excalidraw/common";
import { newImageElement } from "./newElement";

import type {
  AppClassProperties,
  AppState,
  DataURL,
  BinaryFiles,
} from "@excalidraw/excalidraw/types";

import { getRenderEnvironment } from "./renderEnvironment";
import { isInitializedImageElement } from "./typeChecks";

import type {
  ExcalidrawElement,
  ExcalidrawImageElement,
  FileId,
  InitializedExcalidrawImageElement,
} from "./types";

export const loadHTMLImageElement = (
  dataURL: DataURL,
  createImage: () => HTMLImageElement = () =>
    getRenderEnvironment().createImage(),
) => {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = createImage();
    image.onload = () => {
      resolve(image);
    };
    image.onerror = (error) => {
      reject(error);
    };
    image.src = dataURL;
  });
};

/** NOTE: updates cache even if already populated with given image. Thus,
 * you should filter out the images upstream if you want to optimize this. */
export const updateImageCache = async ({
  fileIds,
  files,
  imageCache,
  createImage,
}: {
  fileIds: FileId[];
  files: BinaryFiles;
  imageCache: AppClassProperties["imageCache"];
  /** creates images in the owner window so cross-document scenes keep
   * runtime ownership of their HTMLImageElements */
  createImage?: () => HTMLImageElement;
}) => {
  const updatedFiles = new Map<FileId, true>();
  const erroredFiles = new Map<FileId, true>();

  await Promise.all(
    fileIds.reduce((promises, fileId) => {
      const fileData = files[fileId as string];
      if (fileData && !updatedFiles.has(fileId)) {
        updatedFiles.set(fileId, true);
        return promises.concat(
          (async () => {
            try {
              if (fileData.mimeType === MIME_TYPES.binary) {
                throw new Error("Only images can be added to ImageCache");
              }

              const imagePromise = loadHTMLImageElement(
                fileData.dataURL,
                createImage,
              );
              const data = {
                image: imagePromise,
                mimeType: fileData.mimeType,
              } as const;
              // store the promise immediately to indicate there's an in-progress
              // initialization
              imageCache.set(fileId, data);

              const image = await imagePromise;

              imageCache.set(fileId, { ...data, image });
            } catch (error: any) {
              erroredFiles.set(fileId, true);
            }
          })(),
        );
      }
      return promises;
    }, [] as Promise<any>[]),
  );

  return {
    imageCache,
    /** includes errored files because they cache was updated nonetheless */
    updatedFiles,
    /** files that failed when creating HTMLImageElement */
    erroredFiles,
  };
};

export const getInitializedImageElements = (
  elements: readonly ExcalidrawElement[],
) =>
  elements.filter((element) =>
    isInitializedImageElement(element),
  ) as InitializedExcalidrawImageElement[];

export const isHTMLSVGElement = (node: Node | null): node is SVGElement => {
  // lower-casing due to XML/HTML convention differences
  // https://johnresig.com/blog/nodename-case-sensitivity
  return node?.nodeName.toLowerCase() === "svg";
};

export const normalizeSVG = (SVGString: string) => {
  const doc = new DOMParser().parseFromString(SVGString, MIME_TYPES.svg);
  const svg = doc.querySelector("svg");
  const errorNode = doc.querySelector("parsererror");
  if (errorNode || !isHTMLSVGElement(svg)) {
    throw new Error("Invalid SVG");
  } else {
    if (!svg.hasAttribute("xmlns")) {
      svg.setAttribute("xmlns", SVG_NS);
    }

    let width = svg.getAttribute("width");
    let height = svg.getAttribute("height");

    // Do not use % or auto values for width/height
    // to avoid scaling issues when rendering at different sizes/zoom levels
    if (width?.includes("%") || width === "auto") {
      width = null;
    }
    if (height?.includes("%") || height === "auto") {
      height = null;
    }

    const viewBox = svg.getAttribute("viewBox");

    if (!width || !height) {
      width = width || "50";
      height = height || "50";

      if (viewBox) {
        const match = viewBox.match(
          /\d+ +\d+ +(\d+(?:\.\d+)?) +(\d+(?:\.\d+)?)/,
        );
        if (match) {
          [, width, height] = match;
        }
      }

      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
    }

    // Make sure viewBox is set
    if (!viewBox) {
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    }

    return svg.outerHTML;
  }
};


/** Original viewport-relative image insertion geometry. */
export const getImageNaturalDimensions = (
  imageElement: Pick<ExcalidrawImageElement, "x" | "y" | "width" | "height">,
  imageHTML: Pick<HTMLImageElement, "naturalWidth" | "naturalHeight">,
  state: Pick<AppState, "height" | "zoom">,
) => {
  const minHeight = Math.max(state.height - 120, 160);
  // max 65% of canvas height, clamped to <300px, vh - 120px>
  const maxHeight = Math.min(
    minHeight,
    Math.floor(state.height * 0.5) / state.zoom.value,
  );

  const height = Math.min(imageHTML.naturalHeight, maxHeight);
  const width = height * (imageHTML.naturalWidth / imageHTML.naturalHeight);

  // add current imageElement width/height to account for previous centering
  // of the placeholder image
  const x = imageElement.x + imageElement.width / 2 - width / 2;
  const y = imageElement.y + imageElement.height / 2 - height / 2;

  return {
    x,
    y,
    width,
    height,
    crop: null,
  };
};


/** Original image placeholder construction, independent of host pointer state. */
export function createImagePlaceholder(
  sceneX: number, sceneY: number, frameId: string | null, state: AppState,
) {
  const placeholderSize = 100 / state.zoom.value;
  return newImageElement({
    type: "image",
    strokeColor: state.currentItemStrokeColor,
    backgroundColor: state.currentItemBackgroundColor,
    fillStyle: state.currentItemFillStyle,
    strokeWidth: getStrokeWidthByKey("image", state.currentItemStrokeWidthKey),
    strokeStyle: state.currentItemStrokeStyle,
    roughness: state.currentItemRoughness,
    roundness: null,
    opacity: state.currentItemOpacity,
    locked: false,
    frameId,
    x: sceneX - placeholderSize / 2,
    y: sceneY - placeholderSize / 2,
    width: placeholderSize,
    height: placeholderSize,
  });
}

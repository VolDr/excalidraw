import { DEFAULT_TEXT_ALIGN, DEFAULT_VERTICAL_ALIGN, ROUNDNESS, getFontString, getLineHeight, getStrokeWidthByKey, normalizeEOL } from "@excalidraw/common";
import { embeddableURLValidator, getEmbedLink, maybeParseEmbedSrc, newEmbeddableElement, isUsingAdaptiveRadius, getCommonBounds, getLineHeightInPx, measureText, newElementWith, newTextElement, normalizeText, wrapText } from "@excalidraw/element";
import type { ExcalidrawFrameLikeElement, ExcalidrawTextElement } from "@excalidraw/element/types";
import type { AppState, ExcalidrawProps, Offsets } from "./types";
import { scrollBoundsIntoView } from "./viewport";
import { getTextMaxWrapWidth } from "./wysiwyg/textViewport";
import { ImageURLToFile, SVGStringToFile } from "./data/blob";
import type { PastedMixedContent } from "./clipboard";
import { t } from "./i18nCore";

/** Original pasted-text layout, shared across framework hosts. */
export function createPastedTextElements(
  text: string, isPlainPaste: boolean, { x, y }: { x: number; y: number },
  state: AppState, offsets: Required<Offsets>,
  getFrameAt: (point: { x: number; y: number }) => ExcalidrawFrameLikeElement | null | undefined,
  renderEnvironment?: Parameters<typeof measureText>[3],
): ExcalidrawTextElement[] {
  const textElementProps = {
    x,
    y,
    strokeColor: state.currentItemStrokeColor,
    backgroundColor: state.currentItemBackgroundColor,
    fillStyle: state.currentItemFillStyle,
    strokeWidth: getStrokeWidthByKey("text", state.currentItemStrokeWidthKey),
    strokeStyle: state.currentItemStrokeStyle,
    roundness: null,
    roughness: state.currentItemRoughness,
    opacity: state.currentItemOpacity,
    text,
    fontSize: state.currentItemFontSize,
    fontFamily: state.currentItemFontFamily,
    textAlign: DEFAULT_TEXT_ALIGN,
    verticalAlign: DEFAULT_VERTICAL_ALIGN,
    locked: false,
  };
  const fontString = getFontString({
    fontSize: textElementProps.fontSize,
    fontFamily: textElementProps.fontFamily,
  });
  const lineHeight = getLineHeight(textElementProps.fontFamily);
  const LINE_GAP = 10;

  const lines = isPlainPaste ? [text] : text.split("\n");
  const createTextElements = (maxTextWidth: number) => {
    let currentY = y;
    return lines.reduce((acc: ExcalidrawTextElement[], line, idx) => {
      const originalText = normalizeText(line).trim();
      if (originalText.length) {
        const topLayerFrame = getFrameAt({
          x,
          y: currentY,
        });

        let metrics = measureText(
          originalText,
          fontString,
          lineHeight,
          renderEnvironment,
        );
        const isTextUnwrapped = metrics.width > maxTextWidth;

        const text = isTextUnwrapped
          ? wrapText(
              originalText,
              fontString,
              maxTextWidth,
              renderEnvironment,
            )
          : originalText;

        metrics = isTextUnwrapped
          ? measureText(
              text,
              fontString,
              lineHeight,
              renderEnvironment,
            )
          : metrics;

        const startX = x - metrics.width / 2;
        const startY = currentY - metrics.height / 2;

        const element = newTextElement({
          ...textElementProps,
          x: startX,
          y: startY,
          text,
          originalText,
          lineHeight,
          autoResize: !isTextUnwrapped,
          frameId: topLayerFrame ? topLayerFrame.id : null,
          renderEnvironment: renderEnvironment,
        });
        acc.push(element);
        currentY += element.height + LINE_GAP;
      } else {
        const prevLine = lines[idx - 1]?.trim();
        // add paragraph only if previous line was not empty, IOW don't add
        // more than one empty line
        if (prevLine) {
          currentY +=
            getLineHeightInPx(textElementProps.fontSize, lineHeight) +
            LINE_GAP;
        }
      }

      return acc;
    }, []);
  };

  // long texts wrap as a typed one does; wrapped to fit the view, all of
  // it is brought in view, too — by moving it there (as far as the view
  // would have to scroll), not the view
  const pasteWithin = (offsets: Required<Offsets>) => {
    const textElements = createTextElements(
      getTextMaxWrapWidth(state.width - offsets.left - offsets.right, state.zoom.value),
    );
    const scroll =
      textElements.length && textElements.some((el) => !el.autoResize)
        ? scrollBoundsIntoView({
            bounds: getCommonBounds(textElements),
            appState: state,
            offsets,
          })
        : null;
    if (!scroll) {
      return textElements;
    }
    const dx = scroll.scrollX - state.scrollX;
    const dy = scroll.scrollY - state.scrollY;
    return textElements.map((element) => {
      const nextX = element.x + dx;
      const nextY = element.y + dy;
      // at the point it's pasted at: its center
      const topLayerFrame = getFrameAt({
        x: nextX + element.width / 2,
        y: nextY + element.height / 2,
      });
      return newElementWith(element, {
        x: nextX,
        y: nextY,
        frameId: topLayerFrame ? topLayerFrame.id : null,
      });
    });
  };
  return pasteWithin(offsets);
}

/** Original SVG-code recognition; normalization/validation occurs on image import. */
export function getPastedSVGFile(text: string | undefined, isPlainPaste: boolean): File | null {
  if (!text || isPlainPaste) return null;
  const trimmedText = text.trim();
  return trimmedText.startsWith("<svg") && trimmedText.endsWith("</svg>")
    ? SVGStringToFile(trimmedText) : null;
}

/** Preserve the original mixed-content rule: if there are image URLs,
 * insert their decoded files; otherwise join the text nodes. */
export async function resolvePastedMixedContent(
  mixedContent: PastedMixedContent, isPlainPaste: boolean, imageToolEnabled: boolean,
): Promise<{ files: File[]; text: string; errorMessage?: string }> {
  if (!isPlainPaste && mixedContent.some(node => node.type === "imageUrl") && imageToolEnabled) {
    const responses = await Promise.all(mixedContent.filter(node => node.type === "imageUrl").map(async node => {
      try {
        return { file: await ImageURLToFile(node.value) };
      } catch (error: any) {
        let errorMessage = error.message;
        if (error.cause === "FETCH_ERROR") errorMessage = t("errors.failedToFetchImage");
        else if (error.cause === "UNSUPPORTED") errorMessage = t("errors.unsupportedFileType");
        return { errorMessage };
      }
    }));
    return {
      files: responses.flatMap(response => response.file ? [response.file] : []),
      text: "",
      errorMessage: responses.find(response => response.errorMessage)?.errorMessage,
    };
  }
  return { files: [], text: mixedContent.filter(node => node.type === "text").map(node => node.value).join("\n\n") };
}


/** Original clipboard provider recognition. Mixed text remains text. */
export function getPastedEmbeddableURLs(text: string, validateEmbeddable?: ExcalidrawProps["validateEmbeddable"]): string[] {
  const nonEmptyLines = normalizeEOL(text)
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    // some embed codes (e.g. Instagram) put the provider's loader <script>
    // on a separate line, which isn't an embed by itself
    .filter(
      (s) =>
        !/^<script\b[^>]*>\s*<\/script\b[^>]*>\s*$/i.test(s) ||
        maybeParseEmbedSrc(s) !== s,
    );
  const embbeddableUrls = nonEmptyLines
    .map((str) => maybeParseEmbedSrc(str))
    .filter(
      (string) =>
        embeddableURLValidator(string, validateEmbeddable) &&
        (/^(http|https):\/\/[^\s/$.?#].[^\s]*$/.test(string) ||
          getEmbedLink(string)?.type === "video"),
    );
  return embbeddableUrls.length > 0 && embbeddableUrls.length === nonEmptyLines.length ? embbeddableUrls : [];
}

/** Original intrinsic embed geometry and current-item styles. The host
 * retains control of validation, grid origin, insertion and activation. */
export function createPastedEmbeddable(
  gridX: number, gridY: number, link: string, embedLink: NonNullable<ReturnType<typeof getEmbedLink>>, state: AppState,
) {
  return newEmbeddableElement({
    type: "embeddable",
    x: gridX,
    y: gridY,
    strokeColor: "transparent",
    backgroundColor: "transparent",
    fillStyle: state.currentItemFillStyle,
    strokeWidth: getStrokeWidthByKey("embeddable", state.currentItemStrokeWidthKey),
    strokeStyle: state.currentItemStrokeStyle,
    roughness: state.currentItemRoughness,
    roundness: state.currentItemRoundness === "round" ? { type: isUsingAdaptiveRadius("embeddable") ? ROUNDNESS.ADAPTIVE_RADIUS : ROUNDNESS.PROPORTIONAL_RADIUS } : null,
    opacity: state.currentItemOpacity,
    locked: false,
    width: embedLink.intrinsicSize.w,
    height: embedLink.intrinsicSize.h,
    link,
  });
}

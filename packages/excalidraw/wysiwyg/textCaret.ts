import { getFontString, hasRTLChars, isRTL } from "@excalidraw/common";
import { getLineWidth, getWrappedTextLines, normalizeText, type RenderEnvironment } from "@excalidraw/element";
import { pointFrom, pointRotateRads, type Radians } from "@excalidraw/math";
import type { ExcalidrawTextElement } from "@excalidraw/element/types";

export type TextCaretLayout = {
  angle: Radians;
  font: ReturnType<typeof getFontString>;
  height: number;
  lineHeightPx: number;
  textAlign: ExcalidrawTextElement["textAlign"];
  width: number;
  x: number;
  y: number;
};

export type TextCaretBounds = { left: number; right: number; top: number; bottom: number };

const getLineDirection = (text: string, offset: number) => {
  const hardLineStart = text.lastIndexOf("\n", Math.max(0, offset - 1)) + 1;
  const hardLineEnd = text.indexOf("\n", offset);
  const hardLineText = text.slice(
    hardLineStart,
    hardLineEnd === -1 ? text.length : hardLineEnd,
  );

  return isRTL(hardLineText) ? "rtl" : "ltr";
};

const getCaretBoundaryOffsets = (text: string) => {
  const offsets = [0];
  let offset = 0;

  for (const char of Array.from(text)) {
    offset += char.length;
    offsets.push(offset);
  }

  return offsets;
};

type NativeLineLayout = {
  text: string;
  font: ReturnType<typeof getFontString>;
  lineHeightPx: number;
  direction: "ltr" | "rtl";
  ownerDocument: Document;
};

/**
 * Where the caret shows at each of `offsets` into a line of text, as the
 * browser lays the line out, bidirectionally: the x of each (px, from the
 * viewport's left), and of the line's left edge. Null where it can't tell.
 */
const measureNativeLineCaretPositions = ({
  text,
  font,
  lineHeightPx,
  direction,
  ownerDocument,
  offsets,
}: NativeLineLayout & { offsets: readonly number[] }) => {
  if (
    !text ||
    !ownerDocument.body ||
    typeof ownerDocument.createRange !== "function"
  ) {
    return null;
  }

  const mirror = ownerDocument.createElement("div");
  const textNode = ownerDocument.createTextNode(text);
  const range = ownerDocument.createRange();
  const positions: number[] = [];

  mirror.dir = direction;
  Object.assign(mirror.style, {
    position: "fixed",
    top: "0",
    left: "0",
    margin: 0,
    padding: 0,
    border: 0,
    opacity: "0",
    pointerEvents: "none",
    whiteSpace: "pre",
    font,
    lineHeight: `${lineHeightPx}px`,
  });
  mirror.append(textNode);
  ownerDocument.body.append(mirror);

  try {
    range.selectNodeContents(textNode);
    const { left } = range.getBoundingClientRect();
    for (const offset of offsets) {
      range.setStart(textNode, offset);
      range.setEnd(textNode, offset);
      const caretRect = range.getBoundingClientRect();

      if (!Number.isFinite(caretRect.left)) {
        return null;
      }

      positions.push(caretRect.left);
    }
    return { left, positions };
  } catch {
    return null;
  } finally {
    mirror.remove();
  }
};

const getLineCaretOffsetFromNativeLayout = ({
  targetX,
  ...layout
}: NativeLineLayout & { targetX: number }) => {
  const offsets = getCaretBoundaryOffsets(layout.text);
  const positions = measureNativeLineCaretPositions({
    ...layout,
    offsets,
  })?.positions;
  if (!positions) {
    return null;
  }

  const leftEdge = Math.min(...positions);
  let closestOffset = offsets[0];
  let closestDistance = Infinity;

  for (let index = 0; index < offsets.length; index++) {
    const distance = Math.abs(positions[index] - leftEdge - targetX);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestOffset = offsets[index];
    }
  }

  return closestOffset;
};

/**
 * Where the caret shows at `offset` into a line of text, as the browser lays
 * the line out, bidirectionally: px from the line's left edge; null where it
 * can't tell.
 */
const getLineCaretXFromNativeLayout = ({
  offset,
  ...layout
}: NativeLineLayout & { offset: number }) => {
  const measured = measureNativeLineCaretPositions({
    ...layout,
    offsets: [offset],
  });
  return measured ? measured.positions[0] - measured.left : null;
};


export function normalizeTextInputSelection(input: { value: string; selectionStart: number; selectionEnd: number }) {
  const value = normalizeText(input.value);
  if (value === input.value) return { value, selectionStart: input.selectionStart, selectionEnd: input.selectionEnd };
  return {
    value,
    selectionStart: normalizeText(input.value.slice(0, input.selectionStart)).length,
    selectionEnd: normalizeText(input.value.slice(0, input.selectionEnd)).length,
  };
}

export function getTextCaretIndexAtScenePoint(
  layout: TextCaretLayout, value: string, initialPoint: { x: number; y: number },
  wrap: boolean, ownerDocument: Document, env?: RenderEnvironment,
) {
  const center = pointFrom(layout.x + layout.width / 2, layout.y + layout.height / 2);
  const [unrotatedX, unrotatedY] = pointRotateRads(pointFrom(initialPoint.x, initialPoint.y), center, -layout.angle as Radians);
  const localX = unrotatedX - layout.x;
  const localY = unrotatedY - layout.y;
  const lines = getWrappedTextLines(value, layout.font, wrap ? layout.width : Infinity, env);
  if (!lines.length || layout.lineHeightPx <= 0) return null;
  const lineIndex = Math.max(0, Math.min(lines.length - 1, Math.floor(localY / layout.lineHeightPx)));
  const line = lines[lineIndex];
  const direction = getLineDirection(value, line.start);
  const lineWidth = getLineWidth(line.text, layout.font, env);
  const lineStartX = layout.textAlign === "center" ? (layout.width - lineWidth) / 2 :
    layout.textAlign === "right" ? layout.width - lineWidth : 0;
  if (!line.text) return line.start;
  const offset = getLineCaretOffsetFromNativeLayout({
    text: line.text, font: layout.font, lineHeightPx: layout.lineHeightPx,
    direction, targetX: localX - lineStartX, ownerDocument,
  });
  return line.start + (offset || 0);
}

/** Original visual-line and native bidi measurements, converted by the
 * host's camera. Coordinates are relative to the canvas viewport. */
export function getTextCaretViewportBounds(
  layout: TextCaretLayout, value: string, caret: number, wrap: boolean,
  ownerDocument: Document, getViewportCoords: (x: number, y: number) => [number, number],
  env?: RenderEnvironment,
): TextCaretBounds | null {
  const lines = getWrappedTextLines(value, layout.font, wrap ? layout.width : Infinity, env);
  if (!lines.length || layout.lineHeightPx <= 0) return null;
  const lineIndex = Math.max(0, lines.findLastIndex(line => line.start <= caret));
  const line = lines[lineIndex];
  const lineWidth = getLineWidth(line.text, layout.font, env);
  const lineStartX = layout.textAlign === "center" ? (layout.width - lineWidth) / 2 :
    layout.textAlign === "right" ? layout.width - lineWidth : 0;
  const lineText = value.slice(line.start, line.end);
  const offset = Math.max(0, Math.min(caret, line.end) - line.start);
  const widthBefore = getLineWidth(lineText.slice(0, offset), layout.font, env);
  const direction = getLineDirection(value, line.start);
  const nativeX = hasRTLChars(lineText) ? getLineCaretXFromNativeLayout({
    text: lineText, font: layout.font, lineHeightPx: layout.lineHeightPx, direction, ownerDocument, offset,
  }) : null;
  const caretX = lineStartX + (nativeX ?? (direction === "rtl" ? lineWidth - widthBefore : widthBefore));
  const center = pointFrom(layout.x + layout.width / 2, layout.y + layout.height / 2);
  const [[x1, y1], [x2, y2]] = [lineIndex, lineIndex + 1].map(index => {
    const [x, y] = pointRotateRads(pointFrom(layout.x + caretX, layout.y + index * layout.lineHeightPx), center, layout.angle);
    return getViewportCoords(x, y);
  });
  if (![x1,y1,x2,y2].every(Number.isFinite)) return null;
  return { left: Math.min(x1,x2), right: Math.max(x1,x2), top: Math.min(y1,y2), bottom: Math.max(y1,y2) };
}

export function getCaretPanelPanX(caret: TextCaretBounds, panel: TextCaretBounds, viewWidth: number, padding: number) {
  if (caret.right < panel.left || caret.left > panel.right ||
      caret.bottom <= panel.top || caret.top >= panel.bottom) return 0;
  return panel.left + panel.right < viewWidth
    ? panel.right + padding - caret.left : panel.left - padding - caret.right;
}

export function getCaretViewportPan(caret: TextCaretBounds, width: number, height: number, padding: number) {
  const axis = (start: number, end: number, size: number) => {
    if (!Number.isFinite(size) || size <= 2 * padding) return 0;
    if (end - start > size - 2 * padding) return size / 2 - (start + end) / 2;
    return start < padding ? padding - start : end > size - padding ? size - padding - end : 0;
  };
  return { x: axis(caret.left, caret.right, width), y: axis(caret.top, caret.bottom, height) };
}

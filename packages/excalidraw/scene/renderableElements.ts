import { getFrameChildrenInsertionIndex, isElementInViewport } from "@excalidraw/element";
import { arrayToMap, toBrandedType } from "@excalidraw/common";
import type { ExcalidrawElement, ExcalidrawFrameLikeElement, NonDeleted, NonDeletedElementsMap, NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { RenderableElementsMap } from "./types";
import type { AppState } from "../types";

/** Original render-list policies, independent of the framework or Scene owner. */
export function getVisibleCanvasElements({
  elementsMap,
  zoom,
  offsetLeft,
  offsetTop,
  scrollX,
  scrollY,
  height,
  width,
}: {
  elementsMap: NonDeletedElementsMap;
  zoom: AppState["zoom"];
  offsetLeft: AppState["offsetLeft"];
  offsetTop: AppState["offsetTop"];
  scrollX: AppState["scrollX"];
  scrollY: AppState["scrollY"];
  height: AppState["height"];
  width: AppState["width"];
}): readonly NonDeletedExcalidrawElement[] {
  const visibleElements: NonDeletedExcalidrawElement[] = [];
  for (const element of elementsMap.values()) {
    if (
      isElementInViewport(
        element,
        width,
        height,
        {
          zoom,
          offsetLeft,
          offsetTop,
          scrollX,
          scrollY,
        },
        elementsMap,
      )
    ) {
      visibleElements.push(element);
    }
  }
  return visibleElements;
}

export function getRenderableElementsMap({
  elements,
  editingTextElement,
  newElement,
}: {
  elements: readonly NonDeletedExcalidrawElement[];
  editingTextElement: AppState["editingTextElement"];
  newElement: AppState["newElement"];
}) {
  const elementsMap = toBrandedType<RenderableElementsMap>(new Map());
  const newElementCanvasElement = newElement?.frameId ? null : newElement;

  for (const element of elements) {
    if (newElementCanvasElement?.id === element.id) {
      continue;
    }

    // we don't want to render text element that's being currently edited
    // (it's rendered on remote only)
    if (
      !editingTextElement ||
      editingTextElement.type !== "text" ||
      element.id !== editingTextElement.id
    ) {
      elementsMap.set(element.id, element);
    }
  }
  return { elementsMap, newElementCanvasElement };
}

export function sortSelectedElementsIntoHighlightedFrame<
  T extends ExcalidrawElement,
>({
  visibleElements,
  selectedElements,
  frameToHighlight,
}: {
  selectedElements: readonly NonDeletedExcalidrawElement[];
  visibleElements: readonly T[];
  frameToHighlight: NonDeleted<ExcalidrawFrameLikeElement>;
}): readonly T[] {
  if (!selectedElements.length) {
    return visibleElements;
  }

  // we assume all selected elements are eligible frame children if
  // frameToHighlight is defined
  const selectedElementsMap = arrayToMap(selectedElements);

  // thus, all deselected elements are the ones we won't reorder
  const deselectedElements = visibleElements.filter(
    (element) => !selectedElementsMap.has(element.id),
  );

  const insertionIndex = getFrameChildrenInsertionIndex(
    deselectedElements,
    frameToHighlight.id,
  );

  if (insertionIndex === null) {
    return visibleElements;
  }

  return [
    ...deselectedElements.slice(0, insertionIndex),
    ...selectedElements,
    ...deselectedElements.slice(insertionIndex),
  ] as readonly T[];
}


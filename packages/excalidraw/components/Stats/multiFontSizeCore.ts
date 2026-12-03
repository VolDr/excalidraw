import { getBoundTextElement, getBaseFontSize, getBaseFontSizeUpdate, redrawTextBoundingBox, hasBoundTextElement, isTextElement, isInGroup } from "@excalidraw/element";
import type { ExcalidrawElement, ExcalidrawTextElement, NonDeletedSceneElementsMap } from "@excalidraw/element/types";
import { getStepSizedValue } from "./utils";
import type { StatsChangeCallback } from "./statsChangeTypes";

const MIN_FONT_SIZE = 4;
const STEP_SIZE = 4;

export const getApplicableTextElements = (
  elements: readonly (ExcalidrawElement | undefined)[],
  elementsMap: NonDeletedSceneElementsMap,
) =>
  elements.reduce(
    (acc: ExcalidrawTextElement[], el) => {
      if (!el || isInGroup(el)) {
        return acc;
      }
      if (isTextElement(el)) {
        acc.push(el);
        return acc;
      }
      if (hasBoundTextElement(el)) {
        const boundTextElement = getBoundTextElement(el, elementsMap);
        if (boundTextElement) {
          acc.push(boundTextElement);
          return acc;
        }
      }

      return acc;
    },

    [],
  );

export const handleMultiFontSizeChange: StatsChangeCallback<
  "fontSize",
  ExcalidrawTextElement
> = ({
  accumulatedChange,
  originalElements,
  shouldChangeByStepSize,
  nextValue,
  scene,
  app,
}) => {
  const elementsMap = scene.getNonDeletedElementsMap();
  const latestTextElements = originalElements.map((el) =>
    elementsMap.get(el.id),
  ) as ExcalidrawTextElement[];

  let nextFontSize;

  if (nextValue !== undefined) {
    nextFontSize = Math.max(Math.round(nextValue), MIN_FONT_SIZE);

    for (const textElement of latestTextElements) {
      scene.mutateElement(
        textElement,
        getBaseFontSizeUpdate(textElement, nextFontSize, elementsMap),
      );

      redrawTextBoundingBox(
        textElement,
        scene.getContainerElement(textElement),
        scene,
        app.renderEnvironment,
      );
    }

    scene.triggerUpdate();
  } else {
    const originalTextElements = originalElements as ExcalidrawTextElement[];

    for (let i = 0; i < latestTextElements.length; i++) {
      const latestElement = latestTextElements[i];
      const originalElement = originalTextElements[i];

      const originalFontSize = Math.round(
        getBaseFontSize(originalElement, elementsMap),
      );
      const changeInFontSize = Math.round(accumulatedChange);
      let nextFontSize = Math.max(
        originalFontSize + changeInFontSize,
        MIN_FONT_SIZE,
      );
      if (shouldChangeByStepSize) {
        nextFontSize = getStepSizedValue(nextFontSize, STEP_SIZE);
      }
      scene.mutateElement(
        latestElement,
        getBaseFontSizeUpdate(latestElement, nextFontSize, elementsMap),
      );

      redrawTextBoundingBox(
        latestElement,
        scene.getContainerElement(latestElement),
        scene,
        app.renderEnvironment,
      );
    }

    scene.triggerUpdate();
  }
};


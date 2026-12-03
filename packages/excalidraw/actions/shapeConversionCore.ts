import { bumpVersion, isUsingAdaptiveRadius, newArrowElement, newElement, newLinearElement, ShapeCache, isNonDeletedElement, CaptureUpdateAction } from "@excalidraw/element";
import { assertNever, isProdEnv, ROUNDNESS } from "@excalidraw/common";
import type { ConvertibleGenericTypes, ConvertibleLinearTypes, ConvertibleTypes, NonDeletedExcalidrawElement, ExcalidrawSelectionElement, ExcalidrawElement } from "@excalidraw/element/types";
import type { AppState } from "../types";
import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

// indicates order of switching
export const GENERIC_TYPES = ["rectangle", "diamond", "ellipse"] as const;
// indicates order of switching
export const LINEAR_TYPES = [
  "line",
  "sharpArrow",
  "curvedArrow",
  "elbowArrow",
] as const;

const CONVERTIBLE_GENERIC_TYPES: ReadonlySet<ConvertibleGenericTypes> = new Set(
  GENERIC_TYPES,
);

const CONVERTIBLE_LINEAR_TYPES: ReadonlySet<ConvertibleLinearTypes> = new Set(
  LINEAR_TYPES,
);

export const isConvertibleGenericType = (
  elementType: string,
): elementType is ConvertibleGenericTypes =>
  CONVERTIBLE_GENERIC_TYPES.has(elementType as ConvertibleGenericTypes);

export const isConvertibleLinearType = (
  elementType: string,
): elementType is ConvertibleLinearTypes =>
  elementType === "arrow" ||
  CONVERTIBLE_LINEAR_TYPES.has(elementType as ConvertibleLinearTypes);

export const convertElementType = <
  TElement extends Exclude<
    NonDeletedExcalidrawElement,
    ExcalidrawSelectionElement
  >,
>(
  element: TElement,
  targetType: ConvertibleTypes,
  app: { state: Pick<AppState, "currentItemStartArrowhead" | "currentItemEndArrowhead"> },
): NonDeletedExcalidrawElement => {
  if (!isValidConversion(element.type, targetType)) {
    if (!isProdEnv()) {
      throw Error(`Invalid conversion from ${element.type} to ${targetType}.`);
    }
    return element;
  }

  if (element.type === targetType) {
    return element;
  }

  ShapeCache.delete(element);

  if (isConvertibleGenericType(targetType)) {
    const nextElement = bumpVersion(
      newElement({
        ...element,
        type: targetType,
        roundness: element.roundness
          ? {
              type: isUsingAdaptiveRadius(targetType)
                ? ROUNDNESS.ADAPTIVE_RADIUS
                : ROUNDNESS.PROPORTIONAL_RADIUS,
            }
          : element.roundness,
      }),
    ) as typeof element;

    return nextElement;
  }

  if (isConvertibleLinearType(targetType)) {
    switch (targetType) {
      case "line": {
        return bumpVersion(
          newLinearElement({
            ...element,
            type: "line",
          }),
        );
      }
      case "sharpArrow": {
        return bumpVersion(
          newArrowElement({
            ...element,
            type: "arrow",
            elbowed: false,
            roundness: null,
            startArrowhead: app.state.currentItemStartArrowhead,
            endArrowhead: app.state.currentItemEndArrowhead,
          }),
        );
      }
      case "curvedArrow": {
        return bumpVersion(
          newArrowElement({
            ...element,
            type: "arrow",
            elbowed: false,
            roundness: {
              type: ROUNDNESS.PROPORTIONAL_RADIUS,
            },
            startArrowhead: app.state.currentItemStartArrowhead,
            endArrowhead: app.state.currentItemEndArrowhead,
          }),
        );
      }
      case "elbowArrow": {
        return bumpVersion(
          newArrowElement({
            ...element,
            type: "arrow",
            elbowed: true,
            fixedSegments: null,
            roundness: null,
          }),
        );
      }
    }
  }

  assertNever(targetType, `unhandled conversion type: ${targetType}`);

  return element;
};

const isValidConversion = (
  startType: string,
  targetType: ConvertibleTypes,
): startType is ConvertibleTypes => {
  if (
    isConvertibleGenericType(startType) &&
    isConvertibleGenericType(targetType)
  ) {
    return true;
  }

  if (
    isConvertibleLinearType(startType) &&
    isConvertibleLinearType(targetType)
  ) {
    return true;
  }

  // NOTE: add more conversions when needed

  return false;
};


/** Shape constructor is shared with React. This bounded native action excludes
 * linked/labelled/locked shapes and elbows until the full conversion session
 * (including its original reversible linear cache) is integrated. */
export const canConvertIndependentShape = (el: ExcalidrawElement) =>
  !el.isDeleted && !el.locked && !el.frameId && !el.groupIds.length && !el.boundElements?.length &&
  (isConvertibleGenericType(el.type) || (el.type === "line" && !el.polygon) ||
    (el.type === "arrow" && !el.elbowed && !el.startBinding && !el.endBinding));

export const shapeSwitchMetadata = {
  name: "toggleShapeSwitch",
  label: "labels.shapeSwitch",
  trackEvent: { category: "shape_switch", action: "toggle" },
  keywords: ["change", "switch", "swap"],
} satisfies Pick<Action, "name" | "label" | "trackEvent" | "keywords">;

export const actionConvertIndependentShapeCore = {
  ...shapeSwitchMetadata,
  perform: (elements, appState, target: ConvertibleTypes | undefined, app) => {
    if (!target || target === "elbowArrow") return false;
    const selected = app.scene.getSelectedElements(appState);
    if (!selected.length || !selected.every(el => canConvertIndependentShape(el) && isValidConversion(el.type, target))) return false;
    const ids = new Set(selected.map(el => el.id));
    return {
      elements: elements.map(el => ids.has(el.id) && isNonDeletedElement(el) && el.type !== "selection"
        ? convertElementType(el, target, app) : el),
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    };
  },
  predicate: (_elements, appState, _props, app) => {
    const selected = app.scene.getSelectedElements(appState);
    return selected.length > 0 && selected.every(canConvertIndependentShape) &&
      (selected.every(el => isConvertibleGenericType(el.type)) || selected.every(el => isConvertibleLinearType(el.type)));
  },
} satisfies Action<ConvertibleTypes, SceneActionHost>;

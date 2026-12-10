import {
  BOUND_TEXT_PADDING,
  ROUNDNESS,
  TEXT_ALIGN,
  VERTICAL_ALIGN,
  arrayToMap,
  isTransparent,
} from "@excalidraw/common";
import {
  getOriginalContainerHeightFromCache,
  isBoundToContainer,
  resetOriginalContainerCache,
  updateOriginalContainerCache,
} from "@excalidraw/element";

import {
  DEFAULT_BOUND_TEXT_LABEL_POSITION,
  computeBoundTextPosition,
  computeContainerDimensionForBoundText,
  getBoundTextElement,
  normalizeStickyNoteFontSize,
  redrawTextBoundingBox,
  updateStickyNoteLayout, updateBoundElements, isBindableElement,
  bindBindingElement, unbindBindingElement, LinearElementEditor, isNonDeletedElement,
} from "@excalidraw/element";

import {
  hasBoundTextElement,
  isArrowElement,
  isStickyNoteElement,
  isTextBindableContainer,
  isTextElement,
  isUsingAdaptiveRadius,
} from "@excalidraw/element";

import { getNonDeletedElements } from "@excalidraw/element";

import { syncMovedIndices } from "@excalidraw/element";

import { newElement } from "@excalidraw/element";

import { CaptureUpdateAction } from "@excalidraw/element";

import type { Scene } from "@excalidraw/element";

import type {
  ExcalidrawElement,
  ExcalidrawLinearElement,
  ExcalidrawTextContainer,
  ExcalidrawTextElement,
  ExcalidrawTextElementWithContainer,
  NonDeleted,
  NonDeletedExcalidrawElement,
} from "@excalidraw/element/types";

import type { Mutable } from "@excalidraw/common/utility-types";

import type { Radians } from "@excalidraw/math";

import { getDefaultAppState } from "../appState";
import { getEditableCaption } from "./captionEditingCore";
import { getSelectionStateForElements } from "../components/App.selection";

import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

import type { ActionResult } from "./types";
import type { AppState } from "../types";

/**
 * Frees the container's text as it rendered: wrapped the same, at a fixed
 * width.
 */
export const unbindTextFromContainer = (
  container: ExcalidrawElement,
  boundTextElement: ExcalidrawTextElementWithContainer,
  scene: Scene,
) => {
  const { x, y } = computeBoundTextPosition(
    container,
    boundTextElement,
    scene.getNonDeletedElementsMap(),
  );
  scene.mutateElement(boundTextElement as ExcalidrawTextElement, {
    containerId: null,
    autoResize: false,
    baseFontSize: null,
    x,
    y,
    labelPosition: null,
  });
  scene.mutateElement(container, {
    boundElements: container.boundElements?.filter(
      (ele) => ele.id !== boundTextElement.id,
    ),
  });
};

export const actionUnbindTextCore = {
  name: "unbindText",
  label: "labels.unbindText",
  trackEvent: { category: "element" },
  predicate: (elements, appState, _, app) => {
    const selectedElements = app.scene.getSelectedElements(appState);

    return selectedElements.some((element) => hasBoundTextElement(element));
  },
  perform: (elements, appState, _, app) => {
    const selectedElements = app.scene.getSelectedElements(appState);
    const elementsMap = app.scene.getNonDeletedElementsMap();
    const freedTextElements: NonDeletedExcalidrawElement[] = [];
    selectedElements.forEach((element) => {
      const boundTextElement = getBoundTextElement(element, elementsMap);
      if (boundTextElement) {
        freedTextElements.push(boundTextElement);
        const originalContainerHeight = getOriginalContainerHeightFromCache(
          element.id,
        );
        resetOriginalContainerCache(element.id);
        unbindTextFromContainer(element, boundTextElement, app.scene);
        if (isStickyNoteElement(element)) {
          // an empty note sits at its base height; bound arrows follow
          updateStickyNoteLayout(element, app.scene, {
            renderEnvironment: app.renderEnvironment,
          });
        } else {
          app.scene.mutateElement(element, {
            height: originalContainerHeight
              ? originalContainerHeight
              : element.height,
          });
          updateBoundElements(element, app.scene);
        }
      }
    });
    return {
      elements,
      appState: {
        ...appState,
        // the freed texts stay selected along with their former containers
        ...getSelectionStateForElements(
          [...selectedElements, ...freedTextElements],
          getNonDeletedElements(elements),
          appState,
        ),
      },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    };
  },
} satisfies Action<any, SceneActionHost>;

/** Validate a binding pair against the live graph. A text becoming a caption
 * inherits its owner's scope. Existing incoming arrow bindings can transfer
 * to a bindable shape, never to an arrow (arrows are not bindable targets). */
export function getCoreTextBindingPair(elements: readonly ExcalidrawElement[], ids: readonly string[]) {
  if (ids.length !== 2 || new Set(ids).size !== 2) return null;
  const live = elements.filter(isNonDeletedElement);
  const byId = new Map(live.map(el => [el.id, el]));
  if (byId.size !== live.length) return null;
  const selected = ids.map(id => byId.get(id));
  const text = selected.find(el => el?.type === "text");
  const container = selected.find(el => el && isTextBindableContainer(el, false));
  if (!text || text.type !== "text" || text.locked || text.containerId || !container ||
      !isTextBindableContainer(container, false) || getEditableCaption({ elements }, container) !== null) return null;
  if (text.groupIds.length && JSON.stringify(text.groupIds) !== JSON.stringify(container.groupIds)) return null;
  if (text.frameId !== container.frameId &&
      ((text.frameId && byId.get(text.frameId)?.locked) || (container.frameId && byId.get(container.frameId)?.locked))) return null;
  const refs = text.boundElements ?? [];
  if (new Set(refs.map(ref => ref.id)).size !== refs.length || refs.some(ref => ref.type !== "arrow")) return null;
  const incoming = live.filter(el => el.type === "arrow" &&
    (el.startBinding?.elementId === text.id || el.endBinding?.elementId === text.id));
  if (incoming.length !== refs.length ||
      incoming.some(arrow => arrow.locked || !refs.some(ref => ref.id === arrow.id)) ||
      (incoming.length && !isBindableElement(container, false))) return null;
  return { text, container };
}

export const actionBindTextCore = {
  name: "bindText",
  label: "labels.bindText",
  trackEvent: { category: "element" },
  predicate: (elements, appState, _, app) =>
    !!getCoreTextBindingPair(elements, app.scene.getSelectedElements(appState).map(el => el.id)),
  perform: (elements, appState, _, app) => {
    const pair = getCoreTextBindingPair(elements, app.scene.getSelectedElements(appState).map(el => el.id));
    if (!pair) return false;
    return bindTextToContainer(elements, appState, pair.text, pair.container, app);
  },
} satisfies Action<any, SceneActionHost>;

/**
 * A note and its label share one ink: the text the user styled wins, unless it
 * is transparent (a note's label never is).
 */
export const getStickyNoteInk = (
  textElement: ExcalidrawTextElement,
  container: ExcalidrawElement,
) =>
  isStickyNoteElement(container)
    ? isTransparent(textElement.strokeColor)
      ? container.strokeColor
      : textElement.strokeColor
    : null;

/** binds the text to the (label-less) container, selecting the container */
export const bindTextToContainer = (
  elements: readonly ExcalidrawElement[],
  appState: Readonly<AppState>,
  textElement: ExcalidrawTextElement,
  container: NonDeleted<ExcalidrawTextContainer>,
  app: SceneActionHost,
): ActionResult => {
  if (!getCoreTextBindingPair(elements, [textElement.id, container.id])) return false;
  const stickyInk = getStickyNoteInk(textElement, container);
  const map = app.scene.getNonDeletedElementsMap();
  const incoming = [...(textElement.boundElements ?? [])];
  if (incoming.length && !isBindableElement(container, false)) return false;
  // Preserve the actual endpoint focus and mode. The shared binding
  // primitives own reciprocal references, including same-target endpoints.
  for (const ref of incoming) {
    const arrow = map.get(ref.id);
    if (!arrow || !isArrowElement(arrow) || arrow.locked || !isBindableElement(container, false)) return false;
    for (const end of ["start", "end"] as const) {
      const field = end === "start" ? "startBinding" : "endBinding";
      const binding = arrow[field];
      if (binding?.elementId !== textElement.id) continue;
      const focus = LinearElementEditor.getPointAtIndexGlobalCoordinates(arrow, end === "start" ? 0 : -1, map);
      unbindBindingElement(arrow, end, app.scene);
      bindBindingElement(arrow, container, binding.mode, end, app.scene, appState.zoom, focus);
    }
  }
  app.scene.mutateElement(textElement, {
    frameId: container.frameId,
    groupIds: [...container.groupIds],
    containerId: container.id,
    verticalAlign: VERTICAL_ALIGN.MIDDLE,
    textAlign: TEXT_ALIGN.CENTER,
    autoResize: true,
    angle: (isArrowElement(container) ? 0 : container?.angle ?? 0) as Radians,
    labelPosition: isArrowElement(container)
      ? DEFAULT_BOUND_TEXT_LABEL_POSITION
      : null,
    ...(stickyInk
      ? {
          baseFontSize: normalizeStickyNoteFontSize(
            textElement.baseFontSize ?? textElement.fontSize,
          ),
          strokeColor: stickyInk,
        }
      : null),
  });
  app.scene.mutateElement(container, {
    boundElements: (container.boundElements || []).concat({
      type: "text",
      id: textElement.id,
    }),
    // the footer paints with the note's ink
    ...(stickyInk ? { strokeColor: stickyInk } : null),
  });
  const originalContainerHeight = container.height;
  redrawTextBoundingBox(
    textElement,
    container,
    app.scene,
    app.renderEnvironment,
  );
  updateBoundElements(container, app.scene);
  // overwritting the cache with original container height so
  // it can be restored when unbind
  updateOriginalContainerCache(container.id, originalContainerHeight);

  const nextElements = pushTextAboveContainer(elements, container, textElement);

  return {
    elements: nextElements,
    appState: {
      ...appState,
      // with the line editor of an arrow
      ...getSelectionStateForElements(
        [container],
        getNonDeletedElements(nextElements),
        appState,
      ),
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  };
};

const pushTextAboveContainer = (
  elements: readonly ExcalidrawElement[],
  container: ExcalidrawElement,
  textElement: ExcalidrawTextElement,
) => {
  const updatedElements = elements.slice();
  const textElementIndex = updatedElements.findIndex(
    (ele) => ele.id === textElement.id,
  );
  updatedElements.splice(textElementIndex, 1);

  const containerIndex = updatedElements.findIndex(
    (ele) => ele.id === container.id,
  );
  updatedElements.splice(containerIndex + 1, 0, textElement);
  syncMovedIndices(updatedElements, arrayToMap([container, textElement]));

  return updatedElements;
};

export const pushContainerBelowText = (
  elements: readonly ExcalidrawElement[],
  container: ExcalidrawElement,
  textElement: ExcalidrawTextElement,
) => {
  const updatedElements = elements.slice();
  const containerIndex = updatedElements.findIndex(
    (ele) => ele.id === container.id,
  );
  updatedElements.splice(containerIndex, 1);

  const textElementIndex = updatedElements.findIndex(
    (ele) => ele.id === textElement.id,
  );
  updatedElements.splice(textElementIndex, 0, container);
  syncMovedIndices(updatedElements, arrayToMap([container, textElement]));

  return updatedElements;
};

export const actionWrapTextInContainerCore = {
  name: "wrapTextInContainer",
  label: "labels.createContainerFromText",
  trackEvent: { category: "element" },
  predicate: (elements, appState, _, app) => {
    const selectedElements = app.scene.getSelectedElements(appState);
    const someTextElements = selectedElements.some(
      (el) => isTextElement(el) && !isBoundToContainer(el),
    );
    return selectedElements.length > 0 && someTextElements;
  },
  perform: (elements, appState, _, app) =>
    wrapTextsInContainers(
      elements,
      appState,
      app.scene
        .getSelectedElements(appState)
        .filter(
          (element): element is NonDeleted<ExcalidrawTextElement> =>
            isTextElement(element) && !isBoundToContainer(element),
        ),
      app,
    ),
} satisfies Action<any, SceneActionHost>;

/** wraps each (unbound) text in a new container, selecting the containers */
export const wrapTextsInContainers = (
  elements: readonly ExcalidrawElement[],
  appState: Readonly<AppState>,
  textElements: readonly ExcalidrawTextElement[],
  app: SceneActionHost,
): ActionResult => {
  let updatedElements: readonly ExcalidrawElement[] = elements.slice();
  const containerIds: Mutable<AppState["selectedElementIds"]> = {};

  for (const textElement of textElements) {
    // a default rectangle (not the current item's style), drawn in the
    // text's color
    const container = newElement({
      type: "rectangle",
      boundElements: [
        ...(textElement.boundElements || []),
        { id: textElement.id, type: "text" },
      ],
      angle: textElement.angle,
      strokeColor: textElement.strokeColor,
      roundness:
        getDefaultAppState().currentItemRoundness === "round"
          ? {
              type: isUsingAdaptiveRadius("rectangle")
                ? ROUNDNESS.ADAPTIVE_RADIUS
                : ROUNDNESS.PROPORTIONAL_RADIUS,
            }
          : null,
      x: textElement.x - BOUND_TEXT_PADDING,
      y: textElement.y - BOUND_TEXT_PADDING,
      width: computeContainerDimensionForBoundText(
        textElement.width,
        "rectangle",
      ),
      height: computeContainerDimensionForBoundText(
        textElement.height,
        "rectangle",
      ),
      groupIds: textElement.groupIds,
      frameId: textElement.frameId,
    });

    // update bindings
    if (textElement.boundElements?.length) {
      const linearElementIds = textElement.boundElements
        .filter((ele) => ele.type === "arrow")
        .map((el) => el.id);
      const linearElements = updatedElements.filter((ele) =>
        linearElementIds.includes(ele.id),
      ) as ExcalidrawLinearElement[];
      linearElements.forEach((ele) => {
        let startBinding = ele.startBinding;
        let endBinding = ele.endBinding;

        if (startBinding?.elementId === textElement.id) {
          startBinding = {
            ...startBinding,
            elementId: container.id,
          };
        }

        if (endBinding?.elementId === textElement.id) {
          endBinding = { ...endBinding, elementId: container.id };
        }

        if (startBinding || endBinding) {
          app.scene.mutateElement(ele, {
            startBinding,
            endBinding,
          });
        }
      });
    }

    app.scene.mutateElement(textElement, {
      containerId: container.id,
      verticalAlign: VERTICAL_ALIGN.MIDDLE,
      boundElements: null,
      textAlign: TEXT_ALIGN.CENTER,
      autoResize: true,
    });

    redrawTextBoundingBox(
      textElement,
      container,
      app.scene,
      app.renderEnvironment,
    );

    updatedElements = pushContainerBelowText(
      [...updatedElements, container],
      container,
      textElement,
    );

    containerIds[container.id] = true;
  }

  return {
    elements: updatedElements,
    appState: {
      ...appState,
      selectedElementIds: containerIds,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  };
};

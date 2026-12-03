import { isElbowArrow, isLinearElement, LinearElementEditor, CaptureUpdateAction } from "@excalidraw/element";
import { invariant } from "@excalidraw/common";
import type { ExcalidrawLinearElement } from "@excalidraw/element/types";
import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

export const actionToggleLinearEditorCore = {
  name: "toggleLinearEditor",
  label: (elements, appState, app) => {
    const selectedElement = app.scene.getSelectedElements({
      selectedElementIds: appState.selectedElementIds,
    })[0] as ExcalidrawLinearElement | undefined;

    return selectedElement?.type === "arrow"
      ? "labels.lineEditor.editArrow"
      : "labels.lineEditor.edit";
  },
  keywords: ["line"],
  trackEvent: {
    category: "element",
  },
  predicate: (elements, appState, _, app) => {
    const selectedElements = app.scene.getSelectedElements(appState);
    if (
      !appState.selectedLinearElement?.isEditing &&
      selectedElements.length === 1 &&
      isLinearElement(selectedElements[0]) &&
      !isElbowArrow(selectedElements[0])
    ) {
      return true;
    }
    return false;
  },
  perform(elements, appState, _, app) {
    const target = app.scene.getSelectedElements(appState)[0];
    if (!target || !isLinearElement(target) || isElbowArrow(target)) return false;
    const editor = appState.selectedLinearElement?.elementId === target.id ? appState.selectedLinearElement : new LinearElementEditor(target, app.scene.getNonDeletedElementsMap());

    const selectedElement = app.scene.getElement(
      editor.elementId,
    ) as ExcalidrawLinearElement | null;

    invariant(selectedElement, "No selected element found");

    const selectedLinearElement = {
      ...editor,
      isEditing: !editor.isEditing,
    };

    return {
      elements: app.scene.getElementsIncludingDeleted(),
      appState: {
        ...appState,
        selectedLinearElement,
      },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    };
  },
} satisfies Action<any, SceneActionHost>;

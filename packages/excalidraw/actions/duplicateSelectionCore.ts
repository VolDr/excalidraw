import { DEFAULT_GRID_SIZE, KEYS, arrayToMap } from "@excalidraw/common";
import { CaptureUpdateAction, getNonDeletedElements, LinearElementEditor, refreshCoreLinearBindings, getCoreLinearVertexSelection, isLinearElement, getSelectedElements, syncMovedIndices, duplicateElements } from "@excalidraw/element";
import { getSelectionStateForElements } from "../components/App.selection";
import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

export const actionDuplicateSelectionCore = {
  name: "duplicateSelection",
  label: "labels.duplicateSelection",
  trackEvent: { category: "element" },
  perform: (elements, appState, formData, app) => {
    if (appState.selectedElementsAreBeingDragged) {
      return false;
    }

    // duplicate selected point(s) if editing a line
    if (appState.selectedLinearElement?.isEditing) {
      // TODO: Invariants should be checked here instead of duplicateSelectedPoints()
      try {
        const selected = appState.selectedLinearElement;
        const line = app.scene.getNonDeletedElement(selected.elementId);
        if (!line || !isLinearElement(line) || !selected.selectedPointsIndices ||
            !getCoreLinearVertexSelection(line, selected.selectedPointsIndices)) return false;
        const newAppState = LinearElementEditor.duplicateSelectedPoints(
          appState,
          app.scene,
        );
        refreshCoreLinearBindings(app.scene, line);

        return {
          elements,
          appState: newAppState,
          captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        };
      } catch {
        return false;
      }
    }

    const duplication = duplicateElements({
      type: "in-place",
      elements,
      idsOfElementsToDuplicate: arrayToMap(
        getSelectedElements(elements, appState, {
          includeBoundTextElement: true,
          includeElementsInFrames: true,
        }),
      ),
      appState,
      randomizeSeed: true,
      overrides: ({ origElement, origIdToDuplicateId }) => {
        const duplicateFrameId =
          origElement.frameId && origIdToDuplicateId.get(origElement.frameId);
        return {
          x: origElement.x + DEFAULT_GRID_SIZE / 2,
          y: origElement.y + DEFAULT_GRID_SIZE / 2,
          frameId: duplicateFrameId ?? origElement.frameId,
        };
      },
    });

    let { duplicatedElements, elementsWithDuplicates } = duplication;

    if (app.props.onDuplicate) {
      if (!app.duplicate?.runOnDuplicate) return false;
      ({ elements: elementsWithDuplicates, duplicatedElements } =
        app.duplicate.runOnDuplicate(
          duplication,
          elementsWithDuplicates,
          elements,
        ));

      // host vetoed the duplication
      if (!duplicatedElements.length) {
        return false;
      }
    }

    app.duplicate?.advanceListMarkers?.(duplicatedElements);

    return {
      elements: syncMovedIndices(
        elementsWithDuplicates,
        arrayToMap(duplicatedElements),
      ),
      appState: {
        ...appState,
        ...getSelectionStateForElements(
          duplicatedElements,
          getNonDeletedElements(elementsWithDuplicates),
          appState,
        ),
      },
      captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    };
  },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.D,
} satisfies Action<any, SceneActionHost>;

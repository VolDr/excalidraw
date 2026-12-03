import { randomInteger } from "@excalidraw/common";
import { bindBindingElement, convertToShape, getHoveredElementForBinding, isBindingElement, isLineElement, LinearElementEditor, newArrowElement, updateBoundPoint, type Scene } from "@excalidraw/element";
import type { ExcalidrawArrowElement, ExcalidrawLineElement, NonDeleted, NonDeletedExcalidrawElement, PointsPositionUpdates } from "@excalidraw/element/types";
import type { GlobalPoint } from "@excalidraw/math";
import type { AppState } from "../types";

function bindRecognizedArrow(scene: Scene, state: AppState, arrow: NonDeleted<ExcalidrawArrowElement>) {
    const elementsMap = scene.getNonDeletedElementsMap();
    const elements = scene.getNonDeletedElements();

    const endpoints = (["start", "end"] as const).map((startOrEnd) => {
      const globalPoint = LinearElementEditor.getPointAtIndexGlobalCoordinates(
        arrow,
        startOrEnd === "start" ? 0 : -1,
        elementsMap,
      );
      return {
        startOrEnd,
        globalPoint,
        target: getHoveredElementForBinding(
          globalPoint,
          elements,
          elementsMap,
          state.zoom,
        ),
      };
    });

    const sameTarget =
      !!endpoints[0].target && endpoints[0].target === endpoints[1].target;
    const isMidpointSnappingEnabled =
      state.isMidpointSnappingEnabled && !state.gridModeEnabled;

    for (const { startOrEnd, globalPoint, target } of endpoints) {
      if (target) {
        bindBindingElement(
          arrow,
          target,
          sameTarget ? "inside" : "orbit",
          startOrEnd,
          scene,
          state.zoom,
          globalPoint,
          state.isBindingEnabled,
          isMidpointSnappingEnabled,
        );
      }
    }

    if (sameTarget) {
      return;
    }

    // pull the orbit-bound endpoints onto the target outlines; both bindings
    // exist by now, so each endpoint clips the segment between the two focus
    // points (mirrors the focusPoint branch of bindOrUnbindBindingElement)
    const updates: PointsPositionUpdates = new Map();
    for (const { startOrEnd, target } of endpoints) {
      if (!target) {
        continue;
      }
      const point = updateBoundPoint(
        arrow,
        startOrEnd === "start" ? "startBinding" : "endBinding",
        startOrEnd === "start" ? arrow.startBinding : arrow.endBinding,
        target,
        elementsMap,
      );
      if (point) {
        updates.set(startOrEnd === "start" ? 0 : arrow.points.length - 1, {
          point,
        });
      }
    }
    if (updates.size) {
      LinearElementEditor.movePoints(arrow, scene, updates);
    }
}

function maybeUpgradeLineToArrow(scene: Scene, state: AppState, line: NonDeleted<ExcalidrawLineElement>): NonDeleted<ExcalidrawArrowElement> | null {
    const elementsMap = scene.getNonDeletedElementsMap();
    const elements = scene.getNonDeletedElements();

    const [startTarget, endTarget] = ([0, -1] as const).map((index) =>
      getHoveredElementForBinding(
        LinearElementEditor.getPointAtIndexGlobalCoordinates(
          line,
          index,
          elementsMap,
        ),
        elements,
        elementsMap,
        state.zoom,
      ),
    );
    if ((!startTarget && !endTarget) || startTarget === endTarget) {
      return null;
    }

    return newArrowElement({
      type: "arrow",
      x: line.x,
      y: line.y,
      width: line.width,
      height: line.height,
      startArrowhead: null,
      endArrowhead: state.currentItemEndArrowhead,
      points: line.points,
      groupIds: line.groupIds,
      frameId: line.frameId,
      locked: false,
      angle: line.angle,
      strokeColor: line.strokeColor,
      backgroundColor: line.backgroundColor,
      fillStyle: line.fillStyle,
      roughness: line.roughness,
      opacity: line.opacity,
      strokeStyle: line.strokeStyle,
      strokeWidth: line.strokeWidth,
    });
}

/** Finalize the same recognized shape in either framework. The host supplies
 * its original frame-aware insertion operation; recognition, arrow upgrade
 * and endpoint binding are shared. */
export function finalizeRecognizedShape(
  points: GlobalPoint[],
  scene: Scene,
  state: AppState,
  preview: NonDeletedExcalidrawElement | null,
  insert: (element: NonDeletedExcalidrawElement) => void,
): NonDeletedExcalidrawElement | null {
  if (points.length < 3) return null;
  const detected = preview ?? convertToShape(points, state, scene.getNonDeletedElementsMap(), null, scene.getNonDeletedFramesLikes());
  if (!detected) return null;
  let element: NonDeletedExcalidrawElement = { ...detected, seed: randomInteger(), opacity: state.currentItemOpacity };
  if (state.isBindingEnabled && isLineElement(element)) element = maybeUpgradeLineToArrow(scene, state, element) ?? element;
  insert(element);
  // Insertion can normalize index/replace an object; always bind the current
  // Scene instance instead of a stale preview reference.
  const inserted = scene.getNonDeletedElement(element.id);
  if (!inserted) return null;
  if (state.isBindingEnabled && isBindingElement(inserted)) bindRecognizedArrow(scene, state, inserted);
  return inserted;
}

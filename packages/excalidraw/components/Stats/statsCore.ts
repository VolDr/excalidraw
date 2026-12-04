import { pointFrom, pointRotateRads, radiansToDegrees, round } from "@excalidraw/math";
import {
  CaptureUpdateAction, getCommonBounds, getSelectedElements, isNonDeletedElement,
  isElbowArrow, isFrameLikeElement, isImageElement, isInGroup, isTextElement,
  getBoundTextElement, getBaseFontSize, getFlipAdjustedCropPosition,
  getUncroppedWidthAndHeight, frameAndChildrenSelectedTogether, getRenderEnvironment,
  getElementsInResizingFrame, replaceAllElementsInFrame, isBoundToContainer,
} from "@excalidraw/element";
import type { ElementsMap, ExcalidrawElement, NonDeletedSceneElementsMap } from "@excalidraw/element/types";
import type { AppState } from "../../types";
import { DocumentActionTransaction } from "../../actions/documentActionCore";
import { getNormalizedGridStep } from "../../scene/normalize";
import { getAtomicUnits, getElementsInAtomicUnit, getStepSizedValue, isPropertyEditable } from "./utils";
import type { StatsInputProperty } from "./utils";
import { handlePositionChange } from "./positionCore";
import { handleDimensionChange } from "./dimensionCore";
import { handleDegreeChange } from "./angleCore";
import { handleFontSizeChange } from "./fontSizeCore";
import { handleMultiPositionChange } from "./multiPositionCore";
import { handleMultiDimensionChange } from "./multiDimensionCore";
import { handleMultiDegreeChange } from "./multiAngleCore";
import { getApplicableTextElements, handleMultiFontSizeChange } from "./multiFontSizeCore";

export type NumericStatsProperty = StatsInputProperty;
export type NumericStatsField = { property: NumericStatsProperty; value: number | "Mixed"; editable: boolean };

const common = (values: number[]): number | "Mixed" =>
  values.length && values.every(value => value === values[0]) ? values[0] : "Mixed";

const position = (element: ExcalidrawElement) => pointRotateRads(
  pointFrom(element.x, element.y),
  pointFrom(element.x + element.width / 2, element.y + element.height / 2),
  element.angle,
);

const roots = (elements: readonly ExcalidrawElement[], state: AppState) =>
  getSelectedElements(elements.filter(isNonDeletedElement), state, { includeBoundTextElement: false }).filter(el => !isBoundToContainer(el));

export function getNumericStatsFields(elements: readonly ExcalidrawElement[], state: AppState): NumericStatsField[] {
  const selected = roots(elements, state);
  const map = new Map(elements.filter(isNonDeletedElement).map(el => [el.id, el])) as NonDeletedSceneElementsMap;
  const fields: NumericStatsField[] = [];
  if (state.gridModeEnabled) fields.push({ property: "gridStep", value: state.gridStep, editable: !state.viewModeEnabled });
  if (!selected.length || frameAndChildrenSelectedTogether(selected)) return fields;
  const editable = !state.viewModeEnabled && !state.selectedLinearElement?.isEditing && selected.every(el => !el.locked);
  const single = selected.length === 1 ? selected[0] : null;
  const push = (property: NumericStatsProperty, values: number[], allowed = true) => {
    if (!values.length) return;
    fields.push({ property, value: common(values.map(value => round(value, 2))), editable: editable && allowed && values.every(Number.isFinite) });
  };
  if (single) {
    const crop = state.croppingElementId === single.id && isImageElement(single) && single.crop ? single.crop : null;
    const at = position(single);
    const cropAt = crop && isImageElement(single) ? getFlipAdjustedCropPosition(single) : null;
    const uncropped = crop && isImageElement(single) ? getUncroppedWidthAndHeight(single) : null;
    push("x", [cropAt?.x ?? at[0]]);
    push("y", [cropAt?.y ?? at[1]]);
    push("width", [crop && uncropped ? crop.width * uncropped.width / crop.naturalWidth : single.width]);
    push("height", [crop && uncropped ? crop.height * uncropped.height / crop.naturalHeight : single.height]);
    push("angle", [radiansToDegrees(single.angle) % 360], !isFrameLikeElement(single) && !isElbowArrow(single) && !crop);
    const label = isTextElement(single) ? single : getBoundTextElement(single, map);
    if (label) push("fontSize", [getBaseFontSize(label, map)], !label.locked && !crop);
  } else {
    const units = getAtomicUnits(selected, state).map(unit => getElementsInAtomicUnit(unit, map).map(el => el.latest)).filter(unit => unit.length);
    // In a partially selected group, the original atomic unit model can omit
    // selected children. Do not silently apply a partial numeric operation.
    const complete = selected.every(el => units.some(unit => unit.some(item => item.id === el.id)));
    for (const property of ["x", "y", "width", "height"] as const) {
      push(property, units.map(unit => {
        if (unit.length > 1) {
          const [x1, y1, x2, y2] = getCommonBounds(unit, map);
          return property === "x" ? x1 : property === "y" ? y1 : property === "width" ? x2 - x1 : y2 - y1;
        }
        const el = unit[0];
        return property === "x" ? position(el)[0] : property === "y" ? position(el)[1] : el[property];
      }), complete);
    }
    const angles = selected.filter(el => !isInGroup(el) && !isElbowArrow(el) && isPropertyEditable(el, "angle"));
    push("angle", angles.map(el => radiansToDegrees(el.angle) % 360));
    const text = getApplicableTextElements(selected, map);
    push("fontSize", text.map(el => getBaseFontSize(el, map)), text.every(el => !el.locked));
  }
  return fields;
}

/** Execute the original typed-value handlers in isolation. No React host is
 * constructed, and no document result is adopted before graph validation. */
export function applyNumericStats(
  elements: readonly ExcalidrawElement[],
  state: AppState,
  property: NumericStatsProperty,
  change: number | { delta: number; step: boolean; finalize: boolean },
): { elements: readonly ExcalidrawElement[]; gridStep?: number; highlights?: AppState["elementsToHighlight"] } {
  const relative = typeof change !== "number";
  const value = Number((relative ? change.delta : change).toFixed(2));
  if (!Number.isFinite(value)) throw new Error("Invalid statistics value");
  const field = getNumericStatsFields(elements, state).find(item => item.property === property);
  if (!field?.editable) return { elements };
  if (relative ? Math.abs(value) < 0.01 : field.value !== "Mixed" && Math.abs(field.value - value) < 0.01) return { elements };
  if (property === "gridStep") {
    const next = relative ? state.gridStep + value : value;
    return { elements, gridStep: getNormalizedGridStep(relative && change.step ? getStepSizedValue(next, 5) : next) };
  }

  const tx = new DocumentActionTransaction(elements, state);
  try {
    const scene = tx.scene;
    const originalElementsMap = new Map(scene.getNonDeletedElements().map(el => [el.id, structuredClone(el)])) as ElementsMap;
    const selected = roots(scene.getElementsIncludingDeleted(), state);
    const originalElements = selected.map(el => structuredClone(el));
    let highlights: AppState["elementsToHighlight"] = null;
    const commonArgs = {
      // Each preview starts from the immutable gesture baseline, so even
      // incremental crop handlers receive the entire delta exactly once.
      accumulatedChange: relative ? value : 0, instantChange: relative ? value : 0, originalElements, originalElementsMap,
      shouldKeepAspectRatio: false, shouldChangeByStepSize: relative && change.step, scene,
      nextValue: relative ? undefined : value, originalAppState: state, setInputValue: (_value: number) => {},
      app: { state, renderEnvironment: getRenderEnvironment() },
      setAppState: (patch: Partial<AppState>) => {
        if (patch.elementsToHighlight !== undefined) highlights = patch.elementsToHighlight;
      },
    };
    const single = selected.length === 1;
    switch (property) {
      case "x":
      case "y":
        (single ? handlePositionChange : handleMultiPositionChange)({ ...commonArgs, property }); break;
      case "width":
      case "height":
        (single ? handleDimensionChange : handleMultiDimensionChange)({ ...commonArgs, property }); break;
      case "angle":
        (single ? handleDegreeChange : handleMultiDegreeChange)({ ...commonArgs, property }); break;
      case "fontSize": {
        const map = scene.getNonDeletedElementsMap();
        const text = single
          ? [isTextElement(selected[0]) ? selected[0] : getBoundTextElement(selected[0], map)].filter((element) => element != null && isTextElement(element))
          : getApplicableTextElements(selected, map);
        const args = { ...commonArgs, property: "fontSize" as const, originalElements: text.map(el => structuredClone(el)) };
        (single ? handleFontSizeChange : handleMultiFontSizeChange)(args);
        break;
      }
    }
    if (relative && change.finalize && (property === "width" || property === "height")) {
      // Match the original resize drag-finished lifecycle: preview geometry
      // alone never changes frame membership. Adopt membership only on release.
      for (const original of selected) {
        const latest = scene.getNonDeletedElement(original.id);
        if (!latest || !isFrameLikeElement(latest) || (latest.width === original.width && latest.height === original.height)) continue;
        const children = getElementsInResizingFrame(scene.getElementsIncludingDeleted(), latest, state, scene.getNonDeletedElementsMap());
        scene.replaceAllElements(replaceAllElementsInFrame(scene.getElementsIncludingDeleted(), children, latest));
      }
    }
    return { elements: tx.adopt("stats", { elements: scene.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY }), highlights: relative && !change.finalize ? highlights : null };
  } finally { tx.destroy(); }
}

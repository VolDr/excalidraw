import { radiansToDegrees } from "@excalidraw/math";
import { isInGroup, isElbowArrow } from "@excalidraw/element";
import type { NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { Scene } from "@excalidraw/element";
import { angleIcon } from "../icons";
import DragInput from "./DragInput";
import { isPropertyEditable } from "./utils";
import { handleMultiDegreeChange as handleDegreeChange } from "./multiAngleCore";
import type { AppState } from "../../types";

interface MultiAngleProps {
  elements: readonly NonDeletedExcalidrawElement[];
  scene: Scene;
  appState: AppState;
  property: "angle";
}

const MultiAngle = ({
  elements,
  scene,
  appState,
  property,
}: MultiAngleProps) => {
  const editableLatestIndividualElements = elements.filter(
    (el) => !isInGroup(el) && !isElbowArrow(el) && isPropertyEditable(el, "angle"),
  );
  const angles = editableLatestIndividualElements.map(
    (el) => Math.round((radiansToDegrees(el.angle) % 360) * 100) / 100,
  );
  const value = new Set(angles).size === 1 ? angles[0] : "Mixed";

  const editable = editableLatestIndividualElements.some((el) =>
    isPropertyEditable(el, "angle"),
  );

  return (
    <DragInput
      label="A"
      icon={angleIcon}
      value={value}
      elements={elements}
      dragInputCallback={handleDegreeChange}
      editable={editable}
      appState={appState}
      scene={scene}
      property={property}
    />
  );
};

export default MultiAngle;

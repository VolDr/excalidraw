import { getBaseFontSize } from "@excalidraw/element";
import type { ExcalidrawElement, NonDeletedSceneElementsMap } from "@excalidraw/element/types";
import type { Scene } from "@excalidraw/element";
import { fontSizeIcon } from "../icons";
import StatsDragInput from "./DragInput";
import { getApplicableTextElements, handleMultiFontSizeChange as handleFontSizeChange } from "./multiFontSizeCore";
import type { AppState } from "../../types";

interface MultiFontSizeProps {
  elements: readonly ExcalidrawElement[];
  scene: Scene;
  elementsMap: NonDeletedSceneElementsMap;
  appState: AppState;
  property: "fontSize";
}

const MultiFontSize = ({
  elements,
  scene,
  appState,
  property,
  elementsMap,
}: MultiFontSizeProps) => {
  const latestTextElements = getApplicableTextElements(elements, elementsMap);

  if (!latestTextElements.length) {
    return null;
  }

  const fontSizes = latestTextElements.map(
    (textEl) => Math.round(getBaseFontSize(textEl, elementsMap) * 10) / 10,
  );
  const value = new Set(fontSizes).size === 1 ? fontSizes[0] : "Mixed";
  const editable = fontSizes.length > 0;

  return (
    <StatsDragInput
      label="F"
      icon={fontSizeIcon}
      elements={latestTextElements}
      dragInputCallback={handleFontSizeChange}
      value={value}
      editable={editable}
      scene={scene}
      property={property}
      appState={appState}
    />
  );
};

export default MultiFontSize;

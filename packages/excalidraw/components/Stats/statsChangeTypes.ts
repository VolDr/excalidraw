import type { ElementsMap, NonDeletedExcalidrawElement } from "@excalidraw/element/types";
import type { Scene } from "@excalidraw/element";
import type { AppClassProperties, AppState } from "../../types";
import type { StatsInputProperty } from "./utils";

export type StatsChangeCallback<P extends StatsInputProperty, E = NonDeletedExcalidrawElement> = (props: {
  accumulatedChange: number;
  instantChange: number;
  originalElements: readonly E[];
  originalElementsMap: ElementsMap;
  shouldKeepAspectRatio: boolean;
  shouldChangeByStepSize: boolean;
  scene: Scene;
  nextValue?: number;
  property: P;
  originalAppState: AppState;
  setInputValue: (value: number) => void;
  app: Pick<AppClassProperties, "state" | "renderEnvironment">;
  setAppState: (patch: Partial<AppState>) => void;
}) => void;

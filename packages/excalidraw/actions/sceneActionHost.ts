import type { AppClassProperties } from "../types";
import type { ActionDispatchHost } from "./managerCore";

/** Only capabilities used by the shared scene actions. No React editor instance. */
export type SceneActionHost = ActionDispatchHost & Pick<AppClassProperties, "scene" | "state"> & Partial<Pick<AppClassProperties, "renderEnvironment" | "fonts" | "dismissLinearEditor" | "cursor" | "imageCache" | "wrap" | "sessionExportThemeOverride" | "focusContainer" | "drawShape" | "getEffectiveGridSize" | "isToolLocked">> & {
  requestUnfollow?: AppClassProperties["requestUnfollow"];
  viewport: ActionDispatchHost["viewport"] & Partial<Pick<AppClassProperties["viewport"], "getOffsets">>;
  duplicate?: Partial<Pick<AppClassProperties["duplicate"], "runOnDuplicate" | "advanceListMarkers">>;
};

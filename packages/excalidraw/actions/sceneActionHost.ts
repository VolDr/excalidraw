import type { AppClassProperties } from "../types";
import type { ActionDispatchHost } from "./managerCore";

/** Only capabilities used by the shared scene actions. No React editor instance. */
export type SceneActionHost = ActionDispatchHost & Pick<AppClassProperties, "scene" | "state"> & Partial<Pick<AppClassProperties, "renderEnvironment" | "fonts" | "dismissLinearEditor">>;

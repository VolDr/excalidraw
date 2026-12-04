import { KEYS, updateActiveTool } from "@excalidraw/common";
import type { AppState } from "../types";

/** Framework-neutral tool metadata shared by the toolbar and both hosts. */
export type ToolShortcutConfig = {
  letterKey?: string | readonly string[];
  shiftKey?: boolean;
  numericKey?: string;
  fillable?: boolean;
  toggle?: boolean;
};

const defineTools = <T extends Record<string, ToolShortcutConfig>>(tools: T) =>
  tools as { [K in keyof T]: ToolShortcutConfig };

export const TOOL_CONFIG = defineTools({
  hand: {
    letterKey: KEYS.H,
    toggle: true,
  },
  selection: {
    letterKey: KEYS.V,
    numericKey: KEYS["1"],
    fillable: true,
  },
  rectangle: {
    letterKey: KEYS.R,
    numericKey: KEYS["2"],
    fillable: true,
  },
  diamond: {
    letterKey: KEYS.D,
    numericKey: KEYS["3"],
    fillable: true,
  },
  ellipse: {
    letterKey: KEYS.O,
    numericKey: KEYS["4"],
    fillable: true,
  },
  arrow: {
    letterKey: KEYS.A,
    numericKey: KEYS["5"],
    fillable: true,
  },
  line: {
    letterKey: KEYS.L,
    numericKey: KEYS["6"],
    fillable: true,
  },
  freedraw: {
    letterKey: [KEYS.P, KEYS.X],
    numericKey: KEYS["7"],
  },
  text: {
    letterKey: KEYS.T,
    numericKey: KEYS["8"],
  },
  stickynote: {
    letterKey: KEYS.N,
  },
  image: {
    numericKey: KEYS["9"],
  },
  eraser: {
    letterKey: KEYS.E,
    numericKey: KEYS["0"],
    toggle: true,
  },
  frame: {
    letterKey: KEYS.F,
  },
  autoshape: {
    letterKey: KEYS.X,
    shiftKey: true,
    fillable: false,
  },
  embeddable: {
  },
  laser: {
    letterKey: KEYS.K,
  },
  bucketfill: {
    letterKey: KEYS.B,
  },
  lasso: {
    fillable: false,
  },
});

export type ToolbarToolType = keyof typeof TOOL_CONFIG;

export const findToolByKey = (
  key: string,
  preferredSelection: AppState["preferredSelectionTool"]["type"],
  shiftKey = false,
): ToolbarToolType | null => {
  const lowerKey = key.toLowerCase();
  for (const type of Object.keys(TOOL_CONFIG) as ToolbarToolType[]) {
    const { letterKey, numericKey, shiftKey: requiresShift } = TOOL_CONFIG[type];
    if (shiftKey !== Boolean(requiresShift)) continue;
    if (
      (numericKey != null && key === numericKey) ||
      (letterKey && (typeof letterKey === "string" ? letterKey === lowerKey : letterKey.includes(lowerKey)))
    ) {
      return type === "selection" ? preferredSelection : type;
    }
  }
  return null;
};

/** Original toggle-tool transition, shared by React and native hosts. */
export function resolveToolActivation(
  state: Pick<AppState, "activeTool" | "preferredSelectionTool">,
  tool: Parameters<typeof updateActiveTool>[1],
  toggle = false,
): AppState["activeTool"] {
  const isToggle = tool.type in TOOL_CONFIG && TOOL_CONFIG[tool.type as ToolbarToolType].toggle === true;
  if (isToggle && toggle && state.activeTool.type === tool.type) {
    return updateActiveTool(state, {
      ...(state.activeTool.lastActiveTool || { type: state.preferredSelectionTool.type }),
      lastActiveTool: null,
    });
  }
  if (isToggle && state.activeTool.type !== tool.type) {
    return updateActiveTool(state, { ...tool, lastActiveTool: state.activeTool });
  }
  return updateActiveTool(state, tool);
}

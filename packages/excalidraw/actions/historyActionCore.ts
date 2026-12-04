import { KEYS, matchKey } from "@excalidraw/common";
import type { Action } from "./types";

export const undoActionMetadata = {
  name: "undo",
  label: "buttons.undo",
  trackEvent: { category: "history" },
  viewMode: false,
  keyTest: (event) =>
    event[KEYS.CTRL_OR_CMD] && matchKey(event, KEYS.Z) && !event.shiftKey,
} satisfies Omit<Action, "perform">;

export const redoActionMetadata = {
  name: "redo",
  label: "buttons.redo",
  trackEvent: { category: "history" },
  viewMode: false,
  keyTest: (event) =>
    (event[KEYS.CTRL_OR_CMD] && event.shiftKey && matchKey(event, KEYS.Z)) ||
    (event[KEYS.CTRL_OR_CMD] && !event.shiftKey && matchKey(event, KEYS.Y)),
} satisfies Omit<Action, "perform">;

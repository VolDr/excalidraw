import { KEYS } from "@excalidraw/common";
import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";
type HostMetadata = Pick<Action<any, SceneActionHost>, "name" | "label" | "trackEvent" | "viewMode" | "keyTest">;

export const actionCopyMetadata = {
  name: "copy",
  label: "labels.copy",
  trackEvent: { category: "element" },
  keyTest: undefined,
} satisfies HostMetadata;

export const actionCutMetadata = {
  name: "cut",
  label: "labels.cut",
  trackEvent: { category: "element" },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.X,
} satisfies HostMetadata;

export const actionPasteMetadata = {
  name: "paste",
  label: "labels.paste",
  trackEvent: { category: "element" },
  keyTest: undefined,
} satisfies HostMetadata;

export const actionSaveFileToDiskMetadata = {
  name: "saveFileToDisk",
  label: "exportDialog.disk_title",
  viewMode: true,
  trackEvent: { category: "export" },
  keyTest: (event) =>
    event.key.toLowerCase() === KEYS.S &&
    event.shiftKey &&
    event[KEYS.CTRL_OR_CMD],
} satisfies HostMetadata;

export const actionLoadSceneMetadata = {
  name: "loadScene",
  label: "buttons.load",
  trackEvent: { category: "export" },

    return (
      !!app.props.UIOptions.canvasActions.loadScene && !appState.viewModeEnabled
    );
  },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.O,
} satisfies HostMetadata;

export const actionAddToLibraryMetadata = {
  name: "addToLibrary",
  trackEvent: { category: "element" },
  label: "labels.addToLibrary",
} satisfies HostMetadata;

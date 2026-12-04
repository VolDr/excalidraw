import { KEYS, CODES } from "@excalidraw/common";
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

export const actionSaveToActiveFileMetadata = {
  name: "saveToActiveFile",
  label: "buttons.save",
  trackEvent: { category: "export" },
  keyTest: (event) => event.key.toLowerCase() === KEYS.S && event[KEYS.CTRL_OR_CMD] && !event.shiftKey,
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

  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.O,
} satisfies HostMetadata;

export const actionAddToLibraryMetadata = {
  name: "addToLibrary",
  trackEvent: { category: "element" },
  label: "labels.addToLibrary",
} satisfies HostMetadata;

export const actionCopyAsPngMetadata = {
  name: "copyAsPng",
  label: "labels.copyAsPng",
  trackEvent: { category: "element" },
  keyTest: (event) => event.code === CODES.C && event.altKey && event.shiftKey,
} satisfies HostMetadata;

export const actionCopyAsSvgMetadata = {
  name: "copyAsSvg",
  label: "labels.copyAsSvg",
  trackEvent: { category: "element" },
} satisfies HostMetadata;

export const copyTextMetadata = {
  name: "copyText",
  label: "labels.copyText",
  trackEvent: { category: "element" },
} satisfies HostMetadata;

export const isCommandPaletteToggleShortcut = (event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "key">) => {
  return (
    !event.altKey &&
    event[KEYS.CTRL_OR_CMD] &&
    ((event.shiftKey && event.key.toLowerCase() === KEYS.P) ||
      event.key === KEYS.SLASH)
  );
};

export const commandPaletteMetadata = {
  name: "commandPalette",
  label: "commandPalette.title",
  viewMode: true,
  trackEvent: false,
  keyTest: isCommandPaletteToggleShortcut,
} satisfies HostMetadata;

export const searchMenuMetadata = {
  name: "searchMenu",
  keywords: ["search", "find"],
  label: "search.title",
  viewMode: true,
  trackEvent: {
    category: "search_menu",
    action: "toggle",
    predicate: (appState) => appState.gridModeEnabled,
  },
  keyTest: (event) => event[KEYS.CTRL_OR_CMD] && event.key === KEYS.F,
} satisfies HostMetadata;

export const actionShortcutsMetadata = {
  name: "toggleShortcuts",
  label: "welcomeScreen.defaults.helpHint",
  viewMode: true,
  trackEvent: { category: "menu", action: "toggleHelpDialog" },
  keyTest: (event) => event.key === KEYS.QUESTION_MARK,
} satisfies HostMetadata;

export const actionCopyElementLinkMetadata = {
  name: "copyElementLink",
  label: "labels.copyElementLink",
  trackEvent: { category: "element" },
} satisfies HostMetadata;

export const actionLinkToElementMetadata = {
  name: "linkToElement",
  label: "labels.linkToElement",
  trackEvent: false,
} satisfies HostMetadata;

import { THEME } from "@excalidraw/common";
import { CaptureUpdateAction } from "@excalidraw/element";
import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";
import type { AppState } from "../types";

export const actionChangeProjectNameCore = {
  name: "changeProjectName",
  label: "labels.fileTitle",
  trackEvent: false,
  perform: (_elements, appState, value) => {
    return {
      appState: { ...appState, name: value },
      captureUpdate: CaptureUpdateAction.EVENTUALLY,
    };
  },
} satisfies Action<AppState["name"], SceneActionHost>;

export const actionChangeExportScaleCore = {
  name: "changeExportScale",
  label: "imageExportDialog.scale",
  trackEvent: { category: "export", action: "scale" },
  perform: (_elements, appState, value) => {
    return {
      appState: { ...appState, exportScale: value },
      captureUpdate: CaptureUpdateAction.EVENTUALLY,
    };
  },
} satisfies Action<AppState["exportScale"], SceneActionHost>;

export const actionChangeExportBackgroundCore = {
  name: "changeExportBackground",
  label: "imageExportDialog.label.withBackground",
  trackEvent: { category: "export", action: "toggleBackground" },
  perform: (_elements, appState, value) => {
    return {
      appState: { ...appState, exportBackground: value },
      captureUpdate: CaptureUpdateAction.EVENTUALLY,
    };
  },
} satisfies Action<AppState["exportBackground"], SceneActionHost>;

export const actionChangeExportEmbedSceneCore = {
  name: "changeExportEmbedScene",
  label: "imageExportDialog.tooltip.embedScene",
  trackEvent: { category: "export", action: "embedScene" },
  perform: (_elements, appState, value) => {
    return {
      appState: { ...appState, exportEmbedScene: value },
      captureUpdate: CaptureUpdateAction.EVENTUALLY,
    };
  },
} satisfies Action<AppState["exportEmbedScene"], SceneActionHost>;

export const actionExportWithDarkModeCore = {
  name: "exportWithDarkMode",
  label: "imageExportDialog.label.darkMode",
  trackEvent: { category: "export", action: "toggleTheme" },
  perform: (_elements, appState, value, app) => {
    app.sessionExportThemeOverride = value ? THEME.DARK : THEME.LIGHT;
    return {
      appState: { ...appState, exportWithDarkMode: value },
      captureUpdate: CaptureUpdateAction.EVENTUALLY,
    };
  },
} satisfies Action<AppState["exportWithDarkMode"], SceneActionHost>;

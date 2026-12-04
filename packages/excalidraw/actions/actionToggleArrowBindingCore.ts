import { CaptureUpdateAction } from "@excalidraw/element";

import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

export const actionToggleArrowBindingCore = {
  name: "arrowBinding",
  label: "labels.arrowBinding",
  viewMode: false,
  trackEvent: {
    category: "canvas",
    predicate: (appState) => appState.bindingPreference === "disabled",
  },
  perform(elements, appState) {
    const newPreference =
      appState.bindingPreference === "enabled" ? "disabled" : "enabled";
    return {
      appState: {
        ...appState,
        bindingPreference: newPreference,
        isBindingEnabled: newPreference === "enabled",
      },
      captureUpdate: CaptureUpdateAction.NEVER,
    };
  },
  checked: (appState) => appState.bindingPreference === "enabled",
} satisfies Action<any, SceneActionHost>;

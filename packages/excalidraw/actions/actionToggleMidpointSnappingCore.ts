import { CaptureUpdateAction } from "@excalidraw/element";

import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

export const actionToggleMidpointSnappingCore = {
  name: "midpointSnapping",
  label: "labels.midpointSnapping",
  viewMode: false,
  trackEvent: {
    category: "canvas",
    predicate: (appState) => !appState.isMidpointSnappingEnabled,
  },
  perform(elements, appState) {
    return {
      appState: {
        ...appState,
        isMidpointSnappingEnabled: !this.checked!(appState),
      },
      captureUpdate: CaptureUpdateAction.NEVER,
    };
  },
  checked: (appState) => appState.isMidpointSnappingEnabled,
} satisfies Action<any, SceneActionHost>;

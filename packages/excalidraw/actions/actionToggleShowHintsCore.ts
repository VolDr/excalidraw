import { CaptureUpdateAction } from "@excalidraw/element";


import type { Action } from "./types";
import type { SceneActionHost } from "./sceneActionHost";

export const actionToggleShowHintsCore = {
  name: "showHints",
  label: "labels.showHints",
  keywords: ["hint", "hints", "tip", "tips"],
  // hints live in the toolbar, which view mode hides entirely
  viewMode: false,
  trackEvent: {
    category: "canvas",
    predicate: (appState) => !appState.showHints,
  },
  perform(elements, appState) {
    return {
      appState: {
        ...appState,
        showHints: !this.checked!(appState),
      },
      captureUpdate: CaptureUpdateAction.NEVER,
    };
  },
  checked: (appState) => appState.showHints,
} satisfies Action<any, SceneActionHost>;

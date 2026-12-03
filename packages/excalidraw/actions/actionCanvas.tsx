import {
  DEFAULT_CANVAS_BACKGROUND_PICKS,
  MAX_ZOOM,
  MIN_ZOOM,
  THEME,
} from "@excalidraw/common";




import { ColorPicker } from "../components/ColorPicker/ColorPicker";
import { IconButton } from "../components/IconButton";
import { Tooltip } from "../components/Tooltip";
import {
  MoonIcon,
  SunIcon,
  TrashIcon,
  zoomAreaIcon,
  ZoomInIcon,
  ZoomOutIcon,
  ZoomResetIcon,
} from "../components/icons";
import { useAppStateValue } from "../hooks/useAppStateValue";

import { t } from "../i18n";
import { getShortcutKey } from "../shortcut";

import { register } from "./register";
import { actionChangeViewBackgroundColorCore, actionClearCanvasCore, actionToggleThemeCore } from "./canvasActionsCore";
import { actionZoomInCore, actionZoomOutCore, actionResetZoomCore, actionZoomToFitSelectionInViewportCore, actionZoomToFitSelectionCore, actionZoomToFitCore } from "./navigationCore";

import type { AppState } from "../types";

export const actionChangeViewBackgroundColor = register<Partial<AppState>>({
  ...actionChangeViewBackgroundColorCore,
  PanelComponent: ({ elements, appState, updateData, appProps, data }) => {
    // FIXME move me to src/components/mainMenu/DefaultItems.tsx
    return (
      <ColorPicker
        palette={null}
        topPicks={DEFAULT_CANVAS_BACKGROUND_PICKS}
        label={t("labels.canvasBackground")}
        type="canvasBackground"
        color={appState.viewBackgroundColor}
        onChange={(color) => updateData({ viewBackgroundColor: color })}
        data-testid="canvas-background-picker"
        elements={elements}
        appState={appState}
        updateData={updateData}
      />
    );
  },
});

export const actionClearCanvas = register({
  ...actionClearCanvasCore,
  icon: TrashIcon,

});

export const actionZoomIn = register({
  ...actionZoomInCore,
  icon: ZoomInIcon,
  PanelComponent: ({ updateData }) => {
    const zoomValue = useAppStateValue((appState) => appState.zoom.value);
    return (
      <Tooltip
        label={`${t("buttons.zoomIn")} — ${getShortcutKey("CtrlOrCmd++")}`}
        className="zoom-in-button-wrapper"
        delay
      >
        <IconButton
          type="button"
          className="zoom-in-button zoom-button"
          icon={ZoomInIcon}
          aria-label={t("buttons.zoomIn")}
          // the shortcut used to reach AT via the (now removed) native title
          aria-keyshortcuts={getShortcutKey("CtrlOrCmd++")}
          disabled={zoomValue >= MAX_ZOOM}
          onClick={() => {
            updateData(null);
          }}
        />
      </Tooltip>
    );
  },
});

export const actionZoomOut = register({
  ...actionZoomOutCore,
  icon: ZoomOutIcon,
  PanelComponent: ({ updateData }) => {
    const zoomValue = useAppStateValue((appState) => appState.zoom.value);
    return (
      <Tooltip
        label={`${t("buttons.zoomOut")} — ${getShortcutKey("CtrlOrCmd+-")}`}
        className="zoom-out-button-wrapper"
        delay
      >
        <IconButton
          type="button"
          className="zoom-out-button zoom-button"
          icon={ZoomOutIcon}
          aria-label={t("buttons.zoomOut")}
          // the shortcut used to reach AT via the (now removed) native title
          aria-keyshortcuts={getShortcutKey("CtrlOrCmd+-")}
          disabled={zoomValue <= MIN_ZOOM}
          onClick={() => {
            updateData(null);
          }}
        />
      </Tooltip>
    );
  },
});

export const actionResetZoom = register({
  ...actionResetZoomCore,
  icon: ZoomResetIcon,
  PanelComponent: ({ updateData }) => {
    const zoomValue = useAppStateValue((appState) => appState.zoom.value);
    return (
      <Tooltip
        label={t("buttons.resetZoom")}
        style={{ height: "100%" }}
        className="reset-zoom-button-wrapper"
        delay
      >
        <IconButton
          type="button"
          className="reset-zoom-button zoom-button"
          aria-label={t("buttons.resetZoom")}
          onClick={() => {
            updateData(null);
          }}
        >
          {(zoomValue * 100).toFixed(0)}%
        </IconButton>
      </Tooltip>
    );
  },
});

export const actionZoomToFitSelectionInViewport = register({
  ...actionZoomToFitSelectionInViewportCore,
  icon: zoomAreaIcon,
});

export const actionZoomToFitSelection = register({
  ...actionZoomToFitSelectionCore,
  icon: zoomAreaIcon,
});

export const actionZoomToFit = register({
  ...actionZoomToFitCore,
  icon: zoomAreaIcon,
});

export const actionToggleTheme = register<AppState["theme"]>({
  ...actionToggleThemeCore,
  icon: (appState, elements) =>
    appState.theme === THEME.LIGHT ? MoonIcon : SunIcon,

});

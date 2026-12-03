import {
  AppWrap, actionToggleWrapCore, actionToggleArrowBindingCore, actionToggleMidpointSnappingCore, actionToggleLinearEditorCore, actionFinalizeCore, actionToggleStatsCore, actionToggleShowHintsCore, actionChangeProjectNameCore, actionChangeExportScaleCore, actionChangeExportBackgroundCore, actionChangeExportEmbedSceneCore, actionExportWithDarkModeCore, ActionManagerCore, DocumentActionTransaction, actionChangeViewBackgroundColorCore, actionClearCanvasCore, actionToggleThemeCore, actionConvertIndependentShapeCore, actionLinkCore, gridModeActionCore, actionToggleObjectsSnapModeCore,
  actionCopyMetadata, actionCutMetadata, actionPasteMetadata, actionSaveFileToDiskMetadata, actionSaveToActiveFileMetadata, actionLoadSceneMetadata, actionAddToLibraryMetadata,
  actionCopyAsPngMetadata, actionCopyAsSvgMetadata, copyTextMetadata, commandPaletteMetadata, searchMenuMetadata, actionShortcutsMetadata, actionCopyElementLinkMetadata, actionLinkToElementMetadata, t,
  actionToggleViewModeCore, actionToggleZenModeCore, actionDeselectCore,
  actionSelectAllElementsInFrameCore, actionRemoveAllElementsFromFrameCore, actionupdateFrameRenderingCore, actionWrapSelectionInFrameCore, actionUnbindTextCore, actionBindTextCore, actionWrapTextInContainerCore, actionTextAutoResizeCore, actionCopyStylesCore, actionPasteStylesCore, actionToggleCropEditorCore, actionTogglePolygonCore,
  actionFlipHorizontalCore, actionFlipVerticalCore, actionDuplicateSelectionCore, actionDeleteSelectedCore, actionZoomInCore, actionZoomOutCore, actionResetZoomCore, actionZoomToFitSelectionInViewportCore, actionZoomToFitSelectionCore, actionZoomToFitCore, undoActionMetadata, redoActionMetadata,
  actionSelectAllCore, actionGroupCore, actionUngroupCore,
  actionSendBackwardCore, actionBringForwardCore, actionSendToBackCore, actionBringToFrontCore,
  actionAlignTopCore, actionAlignBottomCore, actionAlignLeftCore, actionAlignRightCore,
  actionAlignVerticallyCenteredCore, actionAlignHorizontallyCenteredCore,
  distributeHorizontallyCore, distributeVerticallyCore,
  actionToggleElementLockCore, actionUnlockAllElementsCore,
  actionChangeStrokeColorCore, actionChangeBackgroundColorCore, actionChangeBucketFillBackgroundColorCore, actionChangeFillStyleCore, actionChangeStrokeWidthCore, actionChangeSloppinessCore, actionChangeFreedrawModeCore, actionChangeStrokeStyleCore, actionChangeOpacityCore, actionChangeFontSizeCore, actionDecreaseFontSizeCore, actionIncreaseFontSizeCore, actionChangeFontFamilyCore, actionChangeTextAlignCore, actionChangeVerticalAlignCore, actionChangeRoundnessCore, actionChangeArrowheadCore, actionChangeArrowTypeCore,
} from "@excalidraw/excalidraw/headless";
import type { Action, ActionName, ActionResult, ActionSource, SceneActionHost } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { EditorInterface } from "@excalidraw/common";
import type { SceneFile } from "./scene";
import type { ExcalidrawElement } from "@excalidraw/element/types";
import { advanceDuplicatedListMarkers } from "@excalidraw/element";

type NativeAction = Omit<Action<any, SceneActionHost>, "perform"> & {
  perform: (...args: Parameters<Action<any, SceneActionHost>["perform"]>) => ActionResult;
};

/** The actual shared definitions, not a second registry of implementations. */
export const nativeActions = [
  actionToggleArrowBindingCore, actionToggleMidpointSnappingCore,
  actionToggleLinearEditorCore, actionFinalizeCore,
  actionToggleStatsCore, actionToggleShowHintsCore, actionChangeProjectNameCore, actionChangeExportScaleCore, actionChangeExportBackgroundCore, actionChangeExportEmbedSceneCore, actionExportWithDarkModeCore,
  actionToggleWrapCore,
  actionChangeViewBackgroundColorCore, actionClearCanvasCore, actionToggleThemeCore,
  actionConvertIndependentShapeCore, actionLinkCore,
  actionToggleObjectsSnapModeCore,
  actionToggleViewModeCore, actionToggleZenModeCore, actionDeselectCore,
  actionSelectAllElementsInFrameCore, actionRemoveAllElementsFromFrameCore, actionupdateFrameRenderingCore, actionWrapSelectionInFrameCore, actionUnbindTextCore, actionBindTextCore, actionWrapTextInContainerCore, actionTextAutoResizeCore, actionCopyStylesCore, actionPasteStylesCore, actionToggleCropEditorCore, actionTogglePolygonCore,
  actionFlipHorizontalCore, actionFlipVerticalCore, actionDuplicateSelectionCore, actionDeleteSelectedCore, actionZoomInCore, actionZoomOutCore, actionResetZoomCore, actionZoomToFitSelectionInViewportCore, actionZoomToFitSelectionCore, actionZoomToFitCore,
  gridModeActionCore, actionSelectAllCore, actionGroupCore, actionUngroupCore,
  actionSendBackwardCore, actionBringForwardCore, actionSendToBackCore, actionBringToFrontCore,
  actionAlignTopCore, actionAlignBottomCore, actionAlignLeftCore, actionAlignRightCore,
  actionAlignVerticallyCenteredCore, actionAlignHorizontallyCenteredCore,
  distributeHorizontallyCore, distributeVerticallyCore,
  actionToggleElementLockCore, actionUnlockAllElementsCore,
  actionChangeStrokeColorCore, actionChangeBackgroundColorCore, actionChangeBucketFillBackgroundColorCore, actionChangeFillStyleCore, actionChangeStrokeWidthCore, actionChangeSloppinessCore, actionChangeFreedrawModeCore, actionChangeStrokeStyleCore, actionChangeOpacityCore, actionChangeFontSizeCore, actionDecreaseFontSizeCore, actionIncreaseFontSizeCore, actionChangeFontFamilyCore, actionChangeTextAlignCore, actionChangeVerticalAlignCore, actionChangeRoundnessCore, actionChangeArrowheadCore, actionChangeArrowTypeCore,
] satisfies readonly NativeAction[];

type Options = {
  getDocument: () => SceneFile;
  getState: () => AppState;
  getInterface: () => EditorInterface;
  canInteract: () => boolean;
  canExecute: (name: ActionName, doc: SceneFile, state: AppState) => boolean;
  apply: (name: ActionName, previous: SceneFile, elements: readonly ExcalidrawElement[], result: Exclude<ActionResult, false>, before: AppState) => void;
  onError: (message: string) => void;
  history: (direction: "undo" | "redo") => void;
  confirmClear: () => boolean;
  changeTheme: (theme: AppState["theme"]) => void;
  hostCommand: (name: ActionName, value: unknown) => void;
  duplicateComplex?: (document: SceneFile, state: AppState) => ActionResult | undefined;
};

/**
 * The original manager executes synchronous scene actions against one draft
 * per dispatch. Nothing is adopted before the action and graph validation
 * succeed. Do not register asynchronous App/DOM-specific commands here:
 * they require a separate explicit host capability and lifetime handling.
 */
export function createNativeActionRuntime(options: Options) {
  let context: { source: SceneFile; tx: DocumentActionTransaction; name?: ActionName; duplicatedIds?: string[]; restorableIds?: ReadonlySet<string> } | null = null;
  const current = () => {
    if (!context) throw new Error("Action outside its document transaction");
    return context;
  };
  const host: SceneActionHost = {
    get state() { return current().tx.state; },
    get scene() { return current().tx.scene; },
    get wrap() { return wrap; },
    get editorInterface() { return options.getInterface(); },
    props: { UIOptions: { canvasActions: { changeViewBackgroundColor: true, clearCanvas: true, toggleTheme: true } }, onThemeChange: options.changeTheme },
    // The native host currently has no animated locked viewport transitions.
    viewport: { isLockedTransitionPending: false, getOffsets: () => ({ top: 24, bottom: 24, left: 24, right: 24 }) },
    duplicate: { advanceListMarkers: elements => { current().duplicatedIds = elements.map(el => el.id); } },
    isInteractionEnabled: options.canInteract,
    isNavigationEnabled: options.canInteract,
  };
  const wrap: AppWrap = new AppWrap(host, (a, b) => {
    const ids = Object.keys(a).filter(id => a[id]);
    return ids.length === Object.keys(b).filter(id => b[id]).length && ids.every(id => b[id]);
  });
  const canExecute = (action: Action<any, SceneActionHost>) => {
    const { source, tx } = current();
    return (!tx.state.viewModeEnabled || action.viewMode === true && action.name !== "cropEditor") && options.canExecute(action.name, source, tx.state) &&
      (!action.predicate || action.predicate(tx.scene.getElementsIncludingDeleted(), tx.state, host.props, host));
  };
  const manager = new ActionManagerCore<SceneActionHost>(
    (result) => {
      if (!result) return;
      const { source, tx, name } = current();
      if (!name || source !== options.getDocument()) throw new Error("Stale action result");
      if (result.files || result.replaceFiles) throw new Error("File actions require the native file host");
      let finalResult = result;
      if (name === "duplicateSelection" && result.elements && current().duplicatedIds?.length) {
        const ids = new Set(current().duplicatedIds);
        tx.scene.replaceAllElements([...result.elements], { skipValidation: true });
        const duplicated = tx.scene.getElementsIncludingDeleted().filter(el => ids.has(el.id));
        advanceDuplicatedListMarkers(duplicated, tx.scene);
        finalResult = { ...result, elements: tx.scene.getElementsIncludingDeleted() };
      }
      options.apply(name, source, tx.adopt(name, finalResult, current().restorableIds), finalResult, tx.state);
    },
    () => current().tx.state,
    () => current().tx.scene.getElementsIncludingDeleted(),
    host,
    canExecute,
  );
  for (const action of nativeActions) {
    // The dispatcher handles metadata, keyboard priority and telemetry.
    // The wrapper only identifies the running transaction for its updater.
    manager.registerAction({
      ...action,
      perform: (elements, state, value, app) => {
        current().name = action.name;
        if (action.name === "toggleWrap") current().restorableIds = wrap.restorableIds(elements, state);
        if (action.name === "clearCanvas" && !options.confirmClear()) return false;
        if (action.name === "duplicateSelection" && !state.selectedLinearElement?.isEditing) {
          const result = options.duplicateComplex?.(current().source, state);
          if (result !== undefined) {
            if (result && result.elements) {
              const existing = new Set(current().source.elements.map(el => el.id));
              current().duplicatedIds = result.elements.filter(el => !existing.has(el.id)).map(el => el.id);
            }
            return result;
          }
        }
        return (action as NativeAction).perform.call(action, elements, state, value, app);
      },
    });
  }

  manager.registerAction({ ...undoActionMetadata, perform: () => { options.history("undo"); return false; } });
  manager.registerAction({ ...redoActionMetadata, perform: () => { options.history("redo"); return false; } });

  // Browser actions delegate to real native host capabilities. No async
  // document transaction is retained across a file picker or clipboard read.
  for (const metadata of [
    actionCopyMetadata, actionCutMetadata, actionPasteMetadata,
    actionSaveFileToDiskMetadata, actionSaveToActiveFileMetadata, actionLoadSceneMetadata, actionAddToLibraryMetadata,
    actionCopyAsPngMetadata, actionCopyAsSvgMetadata, copyTextMetadata, commandPaletteMetadata, searchMenuMetadata, actionShortcutsMetadata, actionCopyElementLinkMetadata, actionLinkToElementMetadata,
  ]) {
    manager.registerAction({
      ...metadata,
      // Native browser cut/paste events already supply the data transfer.
      keyTest: metadata.name === "cut" ? undefined :
        ("keyTest" in metadata ? metadata.keyTest : undefined),
      perform: (_elements, _state, value) => { options.hostCommand(metadata.name, value); return false; },
    });
  }

  function dispatch<T>(run: () => T, fallback: T): T {
    if (context || !options.canInteract()) return fallback;
    const checkpoint = wrap.checkpoint();
    try {
      const source = options.getDocument();
      context = { source, tx: new DocumentActionTransaction(source.elements, options.getState()) };
      return run();
    } catch (error) {
      wrap.restore(checkpoint);
      options.onError(error instanceof Error ? error.message : String(error));
      return fallback;
    } finally {
      context?.tx.destroy();
      context = null;
    }
  }

  // Only no-argument commands are exposed in a palette. Parameterized
  // property actions stay in their typed controls.
  const paletteCommands = new Set<ActionName>([
    "selectAll", "deselect", "group", "ungroup", "sendBackward", "bringForward", "sendToBack", "bringToFront",
    "alignTop", "alignBottom", "alignLeft", "alignRight", "alignVerticallyCentered", "alignHorizontallyCentered",
    "distributeHorizontally", "distributeVertically", "toggleElementLock", "unlockAllElements", "gridMode", "objectsSnapMode", "arrowBinding", "midpointSnapping",
    "copyStyles", "pasteStyles", "copyAsPng", "copyAsSvg", "copyText", "duplicateSelection", "deleteSelectedElements",
    "flipHorizontal", "flipVertical", "undo", "redo", "zoomIn", "zoomOut", "resetZoom", "zoomToFit", "zoomToFitSelection",
    "viewMode", "zenMode", "toggleWrap", "updateFrameRendering", "wrapSelectionInFrame", "selectAllElementsInFrame", "removeAllElementsFromFrame",
    "bindText", "unbindText", "wrapTextInContainer", "autoResize", "togglePolygon", "cropEditor", "toggleLinearEditor", "increaseFontSize", "decreaseFontSize",
    "saveToActiveFile", "saveFileToDisk", "loadScene", "addToLibrary", "hyperlink", "clearCanvas", "toggleTheme", "searchMenu", "stats", "showHints", "toggleShortcuts", "copyElementLink", "linkToElement",
  ]);
  return {
    resetWrap() { wrap.reset(); },
    retainWrapAfterRemoteUpdate(elements: readonly ExcalidrawElement[], state: AppState) { wrap.retainAfterRemoteUpdate(elements, state); },
    retainWrapSelection(ids: AppState["selectedElementIds"]) { wrap.retainSelection(ids); },
    listCommands() {
      return dispatch(() => Object.values(manager.actions).flatMap(action => {
        if (!paletteCommands.has(action.name) || !canExecute(action)) return [];
        const { tx } = current();
        const key = typeof action.label === "function" ? action.label(tx.scene.getElementsIncludingDeleted(), tx.state, host) : action.label;
        if (!key) return [];
        let label: string;
        try { label = t(key as Parameters<typeof t>[0], null, key) || key; } catch { label = key; }
        return [{ name: action.name, label, keywords: action.keywords ?? [] }];
      }), [] as { name: ActionName; label: string; keywords: string[] }[]);
    },
    execute(name: ActionName, value?: unknown, source: ActionSource = "ui") {
      return dispatch(() => {
        const action = manager.actions[name];
        if (!action || !canExecute(action)) return false;
        manager.executeAction(action, source, value);
        return true;
      }, false);
    },
    handleKeyDown(event: KeyboardEvent) {
      // Unmodified tool hotkeys are not in this registered action set.
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey &&
          event.key !== "Backspace" && event.key !== "Delete" && event.key !== "Escape" && event.key !== "Enter" && event.key !== "?" && event.key.toLowerCase() !== "w") return false;
      return dispatch(() => manager.handleKeyDown(event), false);
    },
  };
}

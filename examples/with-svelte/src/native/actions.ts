import {
  ActionManagerCore, DocumentActionTransaction, gridModeActionCore, actionToggleObjectsSnapModeCore,
  actionCopyMetadata, actionCutMetadata, actionPasteMetadata, actionSaveFileToDiskMetadata, actionLoadSceneMetadata, actionAddToLibraryMetadata,
  actionToggleViewModeCore, actionToggleZenModeCore, actionDeselectCore,
  actionSelectAllElementsInFrameCore, actionRemoveAllElementsFromFrameCore, actionupdateFrameRenderingCore, actionWrapSelectionInFrameCore, actionUnbindTextCore, actionBindTextCore, actionWrapTextInContainerCore, actionTextAutoResizeCore, actionCopyStylesCore, actionPasteStylesCore, actionToggleCropEditorCore, actionTogglePolygonCore,
  actionFlipHorizontalCore, actionFlipVerticalCore, actionDuplicateSelectionCore, actionDeleteSelectedCore, actionZoomInCore, actionZoomOutCore, actionResetZoomCore, actionZoomToFitSelectionInViewportCore, actionZoomToFitSelectionCore, actionZoomToFitCore, undoActionMetadata, redoActionMetadata,
  actionSelectAllCore, actionGroupCore, actionUngroupCore,
  actionSendBackwardCore, actionBringForwardCore, actionSendToBackCore, actionBringToFrontCore,
  actionAlignTopCore, actionAlignBottomCore, actionAlignLeftCore, actionAlignRightCore,
  actionAlignVerticallyCenteredCore, actionAlignHorizontallyCenteredCore,
  distributeHorizontallyCore, distributeVerticallyCore,
  actionToggleElementLockCore, actionUnlockAllElementsCore,
  actionChangeStrokeColorCore, actionChangeBackgroundColorCore, actionChangeFillStyleCore, actionChangeStrokeWidthCore, actionChangeSloppinessCore, actionChangeFreedrawModeCore, actionChangeStrokeStyleCore, actionChangeOpacityCore, actionChangeFontSizeCore, actionDecreaseFontSizeCore, actionIncreaseFontSizeCore, actionChangeFontFamilyCore, actionChangeTextAlignCore, actionChangeVerticalAlignCore, actionChangeRoundnessCore, actionChangeArrowheadCore, actionChangeArrowTypeCore,
} from "@excalidraw/excalidraw/headless";
import type { Action, ActionName, ActionResult, ActionSource, SceneActionHost } from "@excalidraw/excalidraw/headless";
import type { AppState } from "@excalidraw/excalidraw/types";
import type { EditorInterface } from "@excalidraw/common";
import type { SceneFile } from "./scene";
import type { ExcalidrawElement } from "@excalidraw/element/types";

type NativeAction = Omit<Action<any, SceneActionHost>, "perform"> & {
  perform: (...args: Parameters<Action<any, SceneActionHost>["perform"]>) => ActionResult;
};

/** The actual shared definitions, not a second registry of implementations. */
export const nativeActions = [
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
  actionChangeStrokeColorCore, actionChangeBackgroundColorCore, actionChangeFillStyleCore, actionChangeStrokeWidthCore, actionChangeSloppinessCore, actionChangeFreedrawModeCore, actionChangeStrokeStyleCore, actionChangeOpacityCore, actionChangeFontSizeCore, actionDecreaseFontSizeCore, actionIncreaseFontSizeCore, actionChangeFontFamilyCore, actionChangeTextAlignCore, actionChangeVerticalAlignCore, actionChangeRoundnessCore, actionChangeArrowheadCore, actionChangeArrowTypeCore,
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
  afterDuplicate: (ids: readonly string[]) => void;
  hostCommand: (name: ActionName, value: unknown) => void;
};

/**
 * The original manager executes synchronous scene actions against one draft
 * per dispatch. Nothing is adopted before the action and graph validation
 * succeed. Do not register asynchronous App/DOM-specific commands here:
 * they require a separate explicit host capability and lifetime handling.
 */
export function createNativeActionRuntime(options: Options) {
  let context: { source: SceneFile; tx: DocumentActionTransaction; name?: ActionName; duplicatedIds?: string[] } | null = null;
  const current = () => {
    if (!context) throw new Error("Action outside its document transaction");
    return context;
  };
  const host: SceneActionHost = {
    get state() { return current().tx.state; },
    get scene() { return current().tx.scene; },
    get editorInterface() { return options.getInterface(); },
    props: { UIOptions: { canvasActions: {} } },
    // The native host currently has no animated locked viewport transitions.
    viewport: { isLockedTransitionPending: false, getOffsets: () => ({ top: 24, bottom: 24, left: 24, right: 24 }) },
    duplicate: { advanceListMarkers: elements => { current().duplicatedIds = elements.map(el => el.id); } },
    isInteractionEnabled: options.canInteract,
    isNavigationEnabled: options.canInteract,
  };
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
      options.apply(name, source, tx.adopt(name, result), result, tx.state);
      if (name === "duplicateSelection" && current().duplicatedIds?.length) options.afterDuplicate(current().duplicatedIds!);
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
    actionSaveFileToDiskMetadata, actionLoadSceneMetadata, actionAddToLibraryMetadata,
  ]) {
    manager.registerAction({
      ...metadata,
      // Native browser cut/paste events already supply the data transfer.
      keyTest: metadata.name === "cut" ? undefined :
        metadata.name === "saveFileToDisk" ? (event) => (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s" :
        ("keyTest" in metadata ? metadata.keyTest : undefined),
      perform: (_elements, _state, value) => { options.hostCommand(metadata.name, value); return false; },
    });
  }

  function dispatch<T>(run: () => T, fallback: T): T {
    if (context || !options.canInteract()) return fallback;
    try {
      const source = options.getDocument();
      context = { source, tx: new DocumentActionTransaction(source.elements, options.getState()) };
      return run();
    } catch (error) {
      options.onError(error instanceof Error ? error.message : String(error));
      return fallback;
    } finally {
      context?.tx.destroy();
      context = null;
    }
  }

  return {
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
          event.key !== "Backspace" && event.key !== "Delete" && event.key !== "Escape") return false;
      return dispatch(() => manager.handleKeyDown(event), false);
    },
  };
}

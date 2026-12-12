/**
 * Framework host boundary. Import these existing core operations without
 * importing the React editor entry point or mounting an editor component.
 */
export { renderStaticScene, cancelStaticSceneThrottle } from "./renderer/staticScene";
export { getStaticCanvasAppState } from "./renderer/staticCanvasState";
export { getVisibleCanvasElements, getRenderableElementsMap, sortSelectedElementsIntoHighlightedFrame } from "./scene/renderableElements";
export { renderSelectionBorder, renderTransformHandles, renderInteractiveScene } from "./renderer/interactiveScene";
export { snapScrollToDevicePixels } from "./renderer/helpers";
export { renderRemoteCursors, getClientColor } from "./clients";
export { zoomToFitBounds, DEFAULT_OVERSCROLL, getViewportForZoomWithScrollConstraints } from "./viewport";
export { resolveWheelNavigation, wheelZoomViewport, WHEEL_BUTTON_MASK } from "./wheelNavigation";
export { exportScene } from "./scene/export";
export { parseFileContents, loadLibraryFromBlob, getFileHandleType, isImageFileHandle } from "./data/blob";
export { fileOpen, fileSave, nativeFileSystemSupported } from "./data/filesystem";
export { prepareImageFile, normalizeSVGDataURL } from "./data/imageFileCore";
export { isSupportedImageFileType, normalizeFile } from "./data/blob";
export { resaveAsImageWithScene } from "./data/resave";
export { serializeAsJSON, serializeLibraryAsJSON } from "./data/json";
export { restoreElements, restoreLibraryItems } from "./data/restore";
export { mergeLibraryItems } from "./data/libraryMerge";

export { WS_EVENTS, WS_SUBTYPES, getSyncableElements, isSyncableElement, isCollaborationLink, getCollaborationLink, getCollaborationLinkData, generateCollaborationLinkData, encodeCollaborationMessage, decodeCollaborationMessage, reconcileCollaborationScene } from "./data/collaboration";
export type { SocketUpdateData, SocketUpdateDataIncoming, SocketUpdateDataSource, SyncableExcalidrawElement, EncryptedData } from "./data/collaboration";

export { compressData, decompressData } from "./data/encode";
export { encryptData, decryptData, generateEncryptionKey, IV_LENGTH_BYTES } from "./data/encryption";
export { reconcileElements } from "./data/reconcile";
export { bumpElementVersions } from "./data/restore";
export { getDefaultAppState } from "./appState";
export { t, setLanguage, getLanguage, languages, defaultLang, subscribeLanguage } from "./i18nCore";

export { Fonts } from "./fonts";

export { gridModeActionCore } from "./actions/gridModeCore";

export { ActionManagerCore } from "./actions/managerCore";
export type { ActionDispatchHost } from "./actions/managerCore";
export type { SceneActionHost } from "./actions/sceneActionHost";
export * from "./actions/zindexCore";
export * from "./actions/alignCore";
export { distributeHorizontallyCore, distributeVerticallyCore } from "./actions/distributeCore";
export { actionGroupCore, actionUngroupCore } from "./actions/groupCore";
export { actionSelectAllCore } from "./actions/selectAllCore";
export { actionToggleElementLockCore, actionUnlockAllElementsCore } from "./actions/elementLockCore";

export { DocumentActionTransaction } from "./actions/documentActionCore";
export type { Action, ActionName, ActionResult, ActionSource } from "./actions/types";

export { actionChangeStrokeColorCore, actionChangeBackgroundColorCore, actionChangeBucketFillBackgroundColorCore, actionChangeFillStyleCore, actionChangeStrokeWidthCore, actionChangeSloppinessCore, actionChangeFreedrawModeCore, actionChangeStrokeStyleCore, actionChangeOpacityCore, actionChangeFontSizeCore, actionDecreaseFontSizeCore, actionIncreaseFontSizeCore, actionChangeFontFamilyCore, actionChangeTextAlignCore, actionChangeVerticalAlignCore, actionChangeRoundnessCore, actionChangeArrowheadCore, actionChangeArrowTypeCore } from "./actions/propertyActionsCore";

export { actionFlipHorizontalCore, actionFlipVerticalCore } from "./actions/flipCore";
export { actionDuplicateSelectionCore } from "./actions/duplicateSelectionCore";
export { actionDeleteSelectedCore } from "./actions/deleteSelectedCore";
export { actionZoomInCore, actionZoomOutCore, actionResetZoomCore, actionZoomToFitSelectionInViewportCore, actionZoomToFitSelectionCore, actionZoomToFitCore } from "./actions/navigationCore";
export { undoActionMetadata, redoActionMetadata } from "./actions/historyActionCore";

export * from "./actions/frameActionsCore";
export * from "./actions/boundTextActionsCore";
export * from "./actions/textAutoResizeCore";
export * from "./actions/styleClipboardCore";
export * from "./actions/cropActionCore";
export * from "./actions/polygonActionCore";

export { actionToggleViewModeCore } from "./actions/actionToggleViewModeCore";
export { actionToggleZenModeCore } from "./actions/actionToggleZenModeCore";
export { actionToggleShowHintsCore } from "./actions/actionToggleShowHintsCore";
export { actionToggleStatsCore } from "./actions/actionToggleStatsCore";
export { actionToggleArrowBindingCore } from "./actions/actionToggleArrowBindingCore";
export { actionToggleMidpointSnappingCore } from "./actions/actionToggleMidpointSnappingCore";
export { actionToggleObjectsSnapModeCore } from "./actions/actionToggleObjectsSnapModeCore";
export { actionDeselectCore } from "./actions/deselectCore";

export * from "./actions/hostActionMetadata";

export { getReferenceSnapPoints, getVisibleGaps, getSnapLinesAtPointer, isSnappingEnabled, snapDraggedElements, snapResizingElements, snapNewElement } from "./snapping";
export type { SnapHost, SnapLine } from "./snapping";

export { prepareElementsForExport, exportCanvas } from "./data/index";
export { copyTextToSystemClipboard, probablySupportsClipboardBlob, probablySupportsClipboardWriteText, parseDataTransferEvent, parseClipboard } from "./clipboard";
export { createPastedTextElements, getPastedSVGFile, resolvePastedMixedContent, getPastedEmbeddableURLs, createPastedEmbeddable } from "./clipboardInsertionCore";

export { actionConvertIndependentShapeCore, canConvertIndependentShape } from "./actions/shapeConversionCore";
export { actionLinkCore, isSafeNativeLink } from "./actions/hyperlinkCore";

export { actionChangeViewBackgroundColorCore, actionClearCanvasCore, actionToggleThemeCore } from "./actions/canvasActionsCore";

export { AppWrap } from "./actions/wrapCore";
export { actionToggleWrapCore } from "./actions/toggleWrapCore";

export { searchScene } from "./scene/searchCore";
export type { SearchMatchItem } from "./scene/searchCore";

export { actionChangeProjectNameCore, actionChangeExportScaleCore, actionChangeExportBackgroundCore, actionChangeExportEmbedSceneCore, actionExportWithDarkModeCore } from "./actions/exportPreferencesCore";

export { actionToggleLinearEditorCore } from "./actions/linearEditorActionCore";
export { actionFinalizeCore, finalizePathGeometry } from "./actions/finalizeActionCore";

export { getNumericStatsFields, applyNumericStats } from "./components/Stats/statsCore";
export type { NumericStatsField, NumericStatsProperty } from "./components/Stats/statsCore";

export { TOOL_CONFIG, findToolByKey } from "./components/toolShortcuts";

export { getShortcutKey } from "./shortcut";

export { fillBucketRegion, getBucketFillBackgroundColor, cycleBucketFillColor } from "./components/bucketFillCore";

export { finalizeRecognizedShape } from "./components/drawShapeCore";

export { getEditableCaption, editDocumentCaption, previewEmptyDocumentCaption } from "./actions/captionEditingCore";

export { changeTextIndentation } from "./wysiwyg/textIndentation";

export { getTextMaxWrapWidth } from "./wysiwyg/textViewport";

export { getTextCaretIndexAtScenePoint, getTextCaretViewportBounds, getCaretViewportPan, getCaretPanelPanX, normalizeTextInputSelection } from "./wysiwyg/textCaret";
export type { TextCaretLayout } from "./wysiwyg/textCaret";

export { parseMermaidClipboard, isMaybeMermaidDefinition } from "./mermaid";
export { tryParseSpreadsheet, renderSpreadsheet, isSpreadsheetValidForChartType } from "./charts";
export type { Spreadsheet, ChartElements } from "./charts";

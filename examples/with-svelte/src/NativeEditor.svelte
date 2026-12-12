<script lang="ts">
  import { onMount, tick, untrack } from "svelte";
  import StatsNumberInput from "./StatsNumberInput.svelte";
  import EmbedLinkDialog from "./EmbedLinkDialog.svelte";
  import NativeModal from "./NativeModal.svelte";
  import NativePasteChartDialog from "./NativePasteChartDialog.svelte";
  import { convertToExcalidrawElements, type ExcalidrawElementSkeleton } from "@excalidraw/element";
  import { parseMermaidClipboard, isMaybeMermaidDefinition, tryParseSpreadsheet, getPastedEmbeddableURLs, createPastedEmbeddable, type Spreadsheet } from "@excalidraw/excalidraw/headless";
  import NativeContextMenu from "./NativeContextMenu.svelte";
  import { canEditNativeEmbed, canActivateNativeEmbed, getNativeActiveEmbedElement, nativeEmbedClip, commitNativeEmbed, resolveNativeEmbed } from "./native/embeds";
  import type { ExcalidrawEmbeddableElement } from "@excalidraw/element/types";
  import rough from "roughjs/bin/rough";
  import { pointFrom, type GlobalPoint } from "@excalidraw/math";

  import { TEXT_VIEWPORT_PADDING, MIN_ZOOM, MAX_ZOOM, FRAME_STYLE, DRAGGING_THRESHOLD, shouldRotateWithDiscreteAngle, ELEMENT_PENDING_DRAW_SHAPE_OPACITY, ELEMENT_TRANSLATE_AMOUNT, ELEMENT_SHIFT_TRANSLATE_AMOUNT, FONT_FAMILY, getFontFamilyString, getFontString, getLineHeight, getGridPoint, getStrokeWidthByKey, STROKE_WIDTH_KEYS, applyDarkModeFilter, removeDarkModeFilter, rgbToHex, getFormFactor, createUserAgentDescriptor, loadDesktopUIModePreference, MQ_RIGHT_SIDEBAR_MIN_WIDTH, shouldMaintainAspectRatio, shouldResizeFromCenter } from "@excalidraw/common";

  import { ARROWHEAD_CHOICES, getArrowheadForPicker, getCommonFrameId, resolveResizeAspectRatio, getResizingFrameHighlights, loadHTMLImageElement } from "@excalidraw/element";
  import type { Arrowhead, ElementsMap, ExcalidrawElement, ExcalidrawFrameElement, ExcalidrawTextElement, FontFamilyValues } from "@excalidraw/element/types";
  import { getTextFromElements, getSelectedElements, getStickyNoteCreationGeometry, getTextElementWithAccuratePosition, LinearElementEditor, canDeleteCoreLinearVertices, canDragCoreLinearIndices, canMutateCoreSelection, getBoundTextMaxWidth, canEditCoreElbowGraph, getSelectionTransformHandleAt, isFrameLikeElement, newElementWith, convertToShape, insertElementsWithFrameOrder, CaptureUpdateAction, CoreEditorSession, type CoreHistoryStateTransition, elementWithCanvasCache, getCommonBounds, renderSelectionElement, getResizeOffsetXY, resizeTest, isNonDeletedElement, isBoundToContainer, ShapeCache, charWidth, getVisibleSceneBounds, isPathALoop, isElementLink, parseElementLinkFromURL, getElementsInGroup, selectGroupsFromGivenElements, getLinkIdAndTypeFromSelection, defaultGetElementLinkFromSelection } from "@excalidraw/element";
  import { getCoreTextBindingPair, getTextCaretIndexAtScenePoint, getTextCaretViewportBounds, getCaretViewportPan, getCaretPanelPanX, normalizeTextInputSelection, type TextCaretLayout, changeTextIndentation, resolveWheelNavigation, wheelZoomViewport, WHEEL_BUTTON_MASK, getStaticCanvasAppState, getVisibleCanvasElements, getRenderableElementsMap, sortSelectedElementsIntoHighlightedFrame, DocumentActionTransaction, finalizeRecognizedShape, fillBucketRegion, getBucketFillBackgroundColor, cycleBucketFillColor, TOOL_CONFIG, findToolByKey, getShortcutKey, searchScene, type SearchMatchItem, canConvertIndependentShape, isSafeNativeLink, prepareElementsForExport, exportCanvas, copyTextToSystemClipboard, probablySupportsClipboardBlob, probablySupportsClipboardWriteText, t as translate, subscribeLanguage, Fonts, renderStaticScene, renderInteractiveScene, snapScrollToDevicePixels, loadLibraryFromBlob, serializeLibraryAsJSON, mergeLibraryItems, getViewportForZoomWithScrollConstraints, zoomToFitBounds } from "@excalidraw/excalidraw/headless";
  import type { AppState, BinaryFiles, LibraryItem, LibraryItems, NullableGridSize } from "@excalidraw/excalidraw/types";
  import type { TransformHandleDirection } from "@excalidraw/element";
  import type { EditorInterface } from "@excalidraw/common";
  import type { StaticSceneRenderConfig, InteractiveCanvasRenderConfig } from "@excalidraw/excalidraw/scene/types";
  import type { RoomCursor, RoomViewport } from "./native/room";
  import { createNativeActionRuntime } from "./native/actions";
  import { NativeSnapSession } from "./native/snapping";
  import type { SnapLine } from "@excalidraw/excalidraw/headless";
  import { parseClipboard, parseDataTransferEvent, createPastedTextElements, getPastedSVGFile, resolvePastedMixedContent, prepareImageFile, isSupportedImageFileType, normalizeFile, getNumericStatsFields, applyNumericStats, type NumericStatsProperty, type ActionName } from "@excalidraw/excalidraw/headless";
  import { nativeEraserHit, eraseNativeHits } from "./native/eraser";
  import { beginNativeEndpointText, previewNativeEndpointText, commitNativeEndpointText, type NativeEndpointTextDraft } from "./native/endpointText";
  import { beginNativeFreeText, resizeNativeTextDraft, layoutNativeTextDraft, nativeTextWrapWidth, nativeTextEditorMinWidth, type NativeTextDraft } from "./native/textDraft";
  import { captureNativeWrappedBase, type NativeTextLayout } from "./native/textLayout";
  import { elementsInNativeLasso, type NativeLassoMode } from "./native/lasso";
  import { NativeLaserStroke } from "./native/laser";
  import { previewNativeFrameDrop, reconcileNativeFrameDropWithState } from "./native/frameDrop";
  import { finalizeNativeResizeMembership } from "./native/frameMembership";
  import { insertNativeCreatedElement, frameAtNativePoint } from "./native/creation";
  import { nativeBindingHover, nativeBoundEndpointFeedback, stageNativeArrowDraft, nativeFocusEditor, nativeFocusPointHit, nativeArrowLabelGrab } from "./native/bindingFeedback";
  import {
    createNativeFrameWithCore,
    nativeFrameFromDrag,
    renameNativeFrame,
  } from "./native/frames";
  import { missingNativeImportedBindings, repairNativeImportedBindings } from "./native/importedBindings";
  import {
    missingNativeImportedOrbitBindings,
    repairNativeImportedOrbitBindings,
  } from "./native/importedOrbitRepair";
  import type { NativeLayerMove } from "./native/zOrder";
  import { nativeGraphSelection, nativeGraphLayoutUnits, nativeGraphStyleTargets, nativeGraphTypographyTargets } from "./native/graphSelection";
  import { type NativeViewportFit } from "./native/viewport";
  import type { NativeLayoutAction } from "./native/layout";
  import { editNativeCaption, nativeCaptionTarget, previewNativeCaption } from "./native/stickyNotes";
  import { nativeArrowheadTargets, type NativeStyleChange } from "./native/styles";
  import type { NativeTypographyChange } from "./native/textStyles";
  import { applyNativeCropGesture, resetNativeImageCrop } from "./native/imageCrop";
  import {
    insertNativeImageBatch,
    NativeImageCache,
    nativeImageSource,
    getNativeImageFile,
    NATIVE_IMAGE_TYPES,
  } from "./native/images";
  import {
    createShape,
    createFreeDraw,
    createText,
    canEditNativeStandaloneText,
    getNativeStandaloneTextLayout,
    replaceText,
    deleteNativeStandaloneText,
    isNativeShape,
    pickElement,
    unsupportedCount,
    type NativeShape,
    type NativeTool,
    type Point,
    type SceneFile,
  } from "./native/scene";
  import {
    type CoreHandle,
  } from "./native/transforms";
  import {
    coreElbowEndpoints,
    pickCoreElbowEndpoint,
    coreElbowSegmentHandles,
    pickCoreElbowSegment,
    canEditLinearPoints,
    canEditLinearInDocument,
    convertArrowToElbow,
    deleteLinearMidpoint,
    insertLinearMidpoint,
    stageNativeMidpointDrag,
    pickLinearPoint,
    pickLinearSegmentMidpoint,
    pickNativeOrdinaryMidpoint,
    translateLinearPoints,
    dragLinearPoints,
    buildLinearDraft,
    finalizeLinearDraft,
    type Endpoint,
  } from "./native/lines";
  import {
    elementsInMarquee,
    rectangleBetween,
  } from "./native/selection";
  import { copyNativeSelection, cutNativeSelection, insertNativeExternalElements } from "./native/clipboard";
  import { readNativeDroppedFile } from "./native/fileDrop";


  type Props = {
    scene: SceneFile;
    theme: "light" | "dark";
    documentEpoch: number;
    interactionEpoch?: number;
    committedDocument?: SceneFile;
    collaborative?: boolean;
    compatibilityEditorAvailable?: boolean;
    onChange: (scene: SceneFile) => void;
    onCommit?: (scene: SceneFile) => void;
    onSaveDocument?: (name?: string, saveAs?: boolean) => void;
    onOpenDocument?: () => void;
    onImportDocument?: (imported: SceneFile, file: File, expected: SceneFile, epoch: number) => boolean;
    onThemeChange?: (theme: AppState["theme"]) => void;
    library?: LibraryItems;
    onLibraryChange?: (items: LibraryItems) => void;
    roomCursors?: readonly RoomCursor[];
    followedId?: string | null;
    followedViewport?: RoomViewport | null;
    onUnfollow?: () => void;
    onViewportChange?: (bounds: RoomViewport) => void;
    onRoomCursor?: (pointer: RoomCursor["pointer"], button: RoomCursor["button"], selected: RoomCursor["selectedElementIds"]) => void;
  };

  let { scene, theme, documentEpoch, interactionEpoch = 0, committedDocument, collaborative = false, compatibilityEditorAvailable = false, onChange, onCommit, onSaveDocument, onOpenDocument, onImportDocument, onThemeChange, library = [], onLibraryChange, roomCursors = [], onRoomCursor, followedId = null, followedViewport = null, onUnfollow, onViewportChange }: Props = $props();
  const durableScene = $derived(committedDocument ?? scene);
  let libraryOpen = $state(false);
  let canvasActionsOpen = $state(false);
  let contextMenu = $state.raw<{ x: number; y: number; source: SceneFile; selection: string; commands: { name: ActionName; label: string }[] } | null>(null);
  function closeContextMenu(focus = true) {
    contextMenu = null;
    if (focus) viewport?.focus({ preventScroll: true });
  }
  function showContextMenu(x: number, y: number, at?: Point) {
    if (gesture || textEditor || multiDraft || paletteOpen || exportOpen || embedDraft || linkPicker) return;
    activeEmbed = null;
    if (at && !appState.viewModeEnabled && !appState.selectedLinearElement?.isEditing) {
      const hit = pickElement(durableScene.elements, at, 8 / zoom);
      if (hit && !selectedIds.includes(hit.id)) setSelectedIds(coreController.getSelectionUnit(hit.id));
      else if (!hit) setSelectedIds([]);
    }
    const names: ActionName[] = selectedIds.length ? [
      "copyAsPng", "copyAsSvg", "copyText", "duplicateSelection", "deleteSelectedElements",
      "copyStyles", "pasteStyles", "group", "ungroup", "toggleWrap", "bindText", "unbindText",
      "wrapSelectionInFrame", "selectAllElementsInFrame", "removeAllElementsFromFrame",
      "flipHorizontal", "flipVertical", "sendBackward", "bringForward", "sendToBack", "bringToFront",
      "toggleElementLock", "hyperlink", "linkToElement", "copyElementLink", "addToLibrary", "zoomToFitSelection",
    ] : [
      "undo", "redo", "selectAll", "zoomToFit", "resetZoom", "gridMode", "objectsSnapMode",
      "arrowBinding", "midpointSnapping", "viewMode", "zenMode", "stats", "searchMenu", "toggleTheme", "clearCanvas",
    ];
    const available = new Map(actions.listCommands().map(command => [command.name, command]));
    const commands = names.flatMap(name => {
      const item = available.get(name);
      return item ? [item] : [];
    });
    if (commands.length) contextMenu = { x, y, source: durableScene, selection: selectedIds.join("\\0"), commands };
  }
  function canvasContextMenu(event: MouseEvent) {
    if (gesture || textEditor || multiDraft || embedDraft) return;
    event.preventDefault();
    showContextMenu(event.clientX, event.clientY, getPoint(event));
  }
  function runContextCommand(name: ActionName) {
    const menu = contextMenu;
    closeContextMenu();
    if (menu?.source !== durableScene || menu.selection !== selectedIds.join("\\0")) return;
    if (name === "hyperlink" && selectedEmbed?.type === "embeddable") openEmbedEditor(selectedEmbed, true);
    else actions.execute(name, undefined, "contextMenu");
  }
  let selectionPanelOpen = $state(true);
  let frameNameInput = $state<HTMLInputElement>();
  let libraryError = $state("");
  let libraryInput: HTMLInputElement;

  let canvas: HTMLCanvasElement;
  let overlayCanvas: HTMLCanvasElement;
  let viewport: HTMLDivElement;
  let textInput = $state<HTMLTextAreaElement>();
  let imageInput: HTMLInputElement;

  // The original Excalidraw Scene and selection state now outlive pointer
  // events. Svelte observes the controller instead of maintaining a second
  // independent selection/group-editing state.
  const editorSession = new CoreEditorSession<SceneFile>(scene, {
    theme,
    viewBackgroundColor: typeof scene.appState.viewBackgroundColor === "string"
      ? scene.appState.viewBackgroundColor : "#ffffff",
  }, { collaborative });
  const coreController = editorSession.controller;
  // All durable editor state comes from the same core AppState, including
  // selection, tool, zoom and scroll. No parallel Svelte camera stores.
  let appState = $state.raw(coreController.getAppState());
  let tool = $derived(
    (appState.activeTool.type === "arrow" &&
     appState.currentItemArrowType === "elbow"
      ? "elbow" : appState.activeTool.type) as NativeTool
  );
  let selectedIds = $derived(Object.keys(appState.selectedElementIds)
    .filter((id) => appState.selectedElementIds[id]));
  let editingGroupId = $derived(appState.editingGroupId);
  let selectedId = $derived(selectedIds.length === 1 ? selectedIds[0] : null);
  let zoom = $derived(appState.zoom.value);
  let pan = $derived<Point>({
    x: appState.scrollX * zoom,
    y: appState.scrollY * zoom,
  });
  let applyingFollowViewport = false;
  const unsubscribeCore = coreController.onUpdate(() => {
    const next = coreController.getAppState();
    if (!applyingFollowViewport && followedId &&
        (next.scrollX !== appState.scrollX || next.scrollY !== appState.scrollY || next.zoom.value !== appState.zoom.value)) {
      onUnfollow?.();
    }
    appState = next;
  });

  // Relay only camera changes, not every selection/scene subscription update.
  let lastViewportKey = "";
  $effect(() => {
    const bounds = getVisibleSceneBounds(appState);
    const key = bounds.join(",");
    if (appState.width <= 0 || appState.height <= 0 || key === lastViewportKey) return;
    lastViewportKey = key;
    untrack(() => onViewportChange?.(bounds));
  });
  $effect(() => {
    const bounds = followedViewport;
    const id = followedId;
    const width = appState.width, height = appState.height;
    if (!bounds || !id || width <= 0 || height <= 0) return;
    untrack(() => {
      if (gesture || textEditor) { onUnfollow?.(); return; }
      const current = coreController.getAppState();
      const target = zoomToFitBounds({ appState: current, bounds, fit: "contain" }).appState;
      if (![target.scrollX, target.scrollY, target.zoom.value].every(Number.isFinite) ||
          (current.scrollX === target.scrollX && current.scrollY === target.scrollY && current.zoom.value === target.zoom.value)) return;
      applyingFollowViewport = true;
      try {
        coreController.setAppState({ scrollX: target.scrollX, scrollY: target.scrollY, zoom: target.zoom });
      } finally { applyingFollowViewport = false; }
    });
  });

  function lockedGroups(document: SceneFile): AppState["lockedMultiSelections"] {
    const value = document.appState.lockedMultiSelections;
    return value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).filter(([id, locked]) => locked === true && document.elements.some(el => !el.isDeleted && el.locked && el.groupIds.includes(id))))
      : {};
  }
  function gridPreferences(document: SceneFile) {
    const { gridModeEnabled, gridSize, gridStep, objectsSnapModeEnabled, isMidpointSnappingEnabled } = document.appState;
    return {
      gridModeEnabled: gridModeEnabled === true,
      objectsSnapModeEnabled: gridModeEnabled !== true && objectsSnapModeEnabled === true,
      isMidpointSnappingEnabled: isMidpointSnappingEnabled !== false,
      lockedMultiSelections: lockedGroups(document),
      ...(typeof gridSize === "number" && Number.isFinite(gridSize) && gridSize >= 1 ? { gridSize } : {}),
      ...(typeof gridStep === "number" && Number.isFinite(gridStep) && gridStep >= 1 ? { gridStep } : {}),
    };
  }

  function bindingEnabled(event: Pick<PointerEvent, "ctrlKey" | "metaKey">) {
    return appState.bindingPreference !== "disabled" && !event.ctrlKey && !event.metaKey;
  }
  function bindingSnapping(event?: Pick<PointerEvent, "shiftKey">) {
    return { zoom: appState.zoom, midpoint: appState.isMidpointSnappingEnabled && !appState.gridModeEnabled && !event?.shiftKey };
  }
  function effectiveGrid(event: Pick<PointerEvent, "ctrlKey" | "metaKey">): NullableGridSize {
    return appState.gridModeEnabled && !event.ctrlKey && !event.metaKey
      ? appState.gridSize as NullableGridSize : null;
  }
  function snapPoint(point: Point, event: PointerEvent): Point {
    const [x, y] = getGridPoint(point.x, point.y, effectiveGrid(event));
    return { x, y };
  }
  function toggleGrid() { actions.execute("gridMode"); }

  function finishCropMode() {
    if (coreController.getAppState().croppingElementId) {
      coreController.setAppState({ croppingElementId: null, isCropping: false });
    }
  }
  const drawingTools = new Set(["rectangle", "diamond", "ellipse", "line", "arrow", "freedraw", "text", "embeddable", "stickynote", "bucketfill", "autoshape"]);
  function chooseTool(nextTool: NativeTool) {
    if (nextTool === "selection" || nextTool === "lasso") {
      coreController.setAppState({ preferredSelectionTool: { type: nextTool, initialized: true } });
    }
    setTool(nextTool, nextTool === "hand" || nextTool === "eraser");
  }
  function toolShortcut(nextTool: string) {
    void localeRevision;
    if (nextTool === "elbow") return getShortcutKey("Shift+A");
    const config = TOOL_CONFIG[nextTool as keyof typeof TOOL_CONFIG];
    if (!config) return "";
    const letters = typeof config.letterKey === "string" ? [config.letterKey] : config.letterKey ?? [];
    return [...letters.map(key => getShortcutKey(config.shiftKey ? `Shift+${key.toUpperCase()}` : key.toUpperCase())), ...(config.numericKey ? [config.numericKey] : [])].join(` ${t("helpDialog.or")} `);
  }
  function setTool(nextTool: NativeTool, toggle = false, arrowType?: AppState["currentItemArrowType"]) {
    if (statsDrag) return;
    closeBucketPicker();
    const state = coreController.getAppState();
    if (state.viewModeEnabled && nextTool !== "hand" && nextTool !== "laser") return;
    if (multiDraft && nextTool !== tool) finishMultiDraft(false);
    clearBindingFeedback();
    const nextType = nextTool === "elbow" ? "arrow" : nextTool;
    // Switching away from an arrow must not reset its current routing mode.
    const routing = arrowType ?? (nextTool === "elbow" ? "elbow" : nextTool === "arrow" && !toggle && state.currentItemArrowType === "elbow" ? "round" : state.currentItemArrowType);
    coreController.activateTool({ type: nextType }, { toggle, arrowType: routing });
    const active = coreController.getAppState().activeTool.type;
    if (active !== "selection" && active !== "lasso") {
      activeEmbed = null; finishCropMode(); coreController.setAppState({ selectedLinearElement: null });
      if (drawingTools.has(active)) setSelectedIds([]);
    }
  }
  function finishDrawing() {
    const state = coreController.getAppState();
    if (!state.activeTool.locked) {
      // Finalization runs before pointer-up releases the host gesture.
      coreController.activateTool({ type: state.preferredSelectionTool.type, locked: false, lastActiveTool: null });
    } else {
      setSelectedIds([]);
    }
  }
  function toggleToolLock() {
    if (gesture || statsDrag || textEditor || multiDraft || appState.viewModeEnabled) return;
    const state = coreController.getAppState();
    coreController.activateTool(state.activeTool.locked
      ? { type: state.preferredSelectionTool.type, locked: false, lastActiveTool: null }
      : { ...state.activeTool, locked: true });
  }

  function setSelectedIds(ids: readonly string[]) {
    actions.retainWrapSelection(Object.fromEntries(ids.map(id => [id, true])));
    if (activeEmbed && (ids.length !== 1 || ids[0] !== activeEmbed.id)) activeEmbed = null;
    const linear = coreController.getAppState().selectedLinearElement;
    if (linear && (ids.length !== 1 || ids[0] !== linear.elementId)) coreController.setAppState({ selectedLinearElement: null });
    if (linkTarget && (ids.length !== 1 || ids[0] !== linkTarget.id)) closeLinkEditor();
    if (linkPicker && (ids.length !== 1 || ids[0] !== linkPicker.id)) closeLinkPicker(false);
    const crop = coreController.getAppState().croppingElementId;
    if (crop && (ids.length !== 1 || ids[0] !== crop)) finishCropMode();
    coreController.setSelection(ids, editingGroupId);
  }
  function setEditingGroupId(id: string | null) {
    coreController.setSelection(selectedIds, id);
  }
  function syncCoreScene(next: SceneFile) {
    editorSession.replaceDocument(next);
  }

  // Changes from the React fallback or the parent document loader must
  // refresh the same controller, not spawn a new controller per gesture.
  $effect(() => {
    // Gesture previews are rendered separately; only durable changes enter the live core Scene.
    syncCoreScene(durableScene);
    const background = typeof durableScene.appState.viewBackgroundColor === "string"
      ? durableScene.appState.viewBackgroundColor : "#ffffff";
    if (coreController.getAppState().viewBackgroundColor !== background) {
      coreController.setAppState({ viewBackgroundColor: background });
    }
  });
  $effect(() => {
    if (coreController.getAppState().theme !== theme) {
      coreController.setAppState({ theme });
    }
  });

  let selectedFrame = $derived(
    scene.elements.find((element) =>
      element.id === selectedId && element.type === "frame" && !element.isDeleted
    ) as ExcalidrawFrameElement | undefined
  );
  let graphSelection = $derived(nativeGraphSelection(durableScene, selectedIds, editingGroupId));
  let layoutUnits = $derived(nativeGraphLayoutUnits(durableScene, selectedIds, editingGroupId));
  let layoutAvailable = $derived(layoutUnits >= 2);
  let layerAvailable = $derived(!!graphSelection);
  let styleTargets = $derived(nativeGraphStyleTargets(durableScene, selectedIds, editingGroupId));
  let styleTarget = $derived(styleTargets[0] ?? null);
  let arrowheadTargets = $derived(nativeArrowheadTargets(durableScene, selectedIds, appState.selectedGroupIds));
  let typographyTargets = $derived(nativeGraphTypographyTargets(durableScene, selectedIds, editingGroupId));
  let typographyTarget = $derived(typographyTargets[0] ?? null);
  function commonValue<T, V>(targets: readonly T[], get: (target: T) => V): V | undefined {
    const first = targets[0];
    if (!first) return undefined;
    const value = get(first);
    return targets.every(target => Object.is(get(target), value)) ? value : undefined;
  }
  let commonStrokeWidth = $derived(commonValue(styleTargets, el => STROKE_WIDTH_KEYS.find(key => getStrokeWidthByKey(el.type, key) === el.strokeWidth)));
  let selectedRaster = $derived(
    scene.elements.find(
      (element) =>
        element.id === selectedId &&
        element.type === "image" &&
        !!graphSelection && !!nativeImageSource(scene, element),
    ),
  );
  let preview = $state.raw<ExcalidrawElement | null>(null);
  let bindingFeedback = $state.raw<AppState["suggestedBinding"]>(null);
  let focusHover = $state<"start" | "end" | null>(null);
  let stagedArrow = $state.raw<{ raw: ExcalidrawElement; source: SceneFile; document: SceneFile } | null>(null);
  function setBindingFeedback(next: AppState["suggestedBinding"]) {
    if (bindingFeedback?.element === next?.element &&
        bindingFeedback?.midPoint?.[0] === next?.midPoint?.[0] &&
        bindingFeedback?.midPoint?.[1] === next?.midPoint?.[1]) return;
    bindingFeedback = next;
  }
  function clearBindingFeedback() {
    focusHover = null;
    setBindingFeedback(null);
    stagedArrow = null;
  }
  function updateArrowDraftFeedback(source: SceneFile, raw: ExcalidrawElement, start: Point,
    end: Point, event: PointerEvent, enabled = bindingEnabled(event)) {
    if (raw.type !== "arrow") { clearBindingFeedback(); return; }
    const state = coreController.getAppState();
    const result = stageNativeArrowDraft(source, raw, state, {
      start, end, elbowed: tool === "elbow", bindingEnabled: enabled,
      angleLocked: shouldRotateWithDiscreteAngle(event), altKey: event.altKey, gridSize: effectiveGrid(event),
    });
    stagedArrow = result.document === source ? null : { raw, source, document: result.document };
    setBindingFeedback(result.suggestion);
  }
  type MultiDraft = { original: SceneFile; template: ExcalidrawElement; points: Point[]; binding: boolean };
  let multiDraft = $state.raw<MultiDraft | null>(null);
  let multiFinishedAt = -Infinity;

  function cancelMultiDraft() {
    if (!multiDraft) return;
    multiDraft = null;
    preview = null;
    clearBindingFeedback();
  }

  function finishMultiDraft(returnToSelection = true) {
    const draft = multiDraft;
    if (!draft) return;
    multiDraft = null;
    preview = null;
    multiFinishedAt = performance.now();
    clearBindingFeedback();
    if (draft.original === durableScene) {
      const element = finalizeLinearDraft(draft.template, draft.points, appState.zoom.value);
      if (element) {
        const next = insertNativeCreatedElement(draft.original, element, coreController.getAppState(), { start: draft.points[0], end: draft.points.at(-1), bindingEnabled: draft.binding });
        if (next !== draft.original) {
          commitWithSelection(draft.original, next, [element.id], returnToSelection && appState.activeTool.locked ? [] : [element.id]);
        }
      }
    }
    if (returnToSelection) finishDrawing();
  }

  function previewMultiDraft(point?: Point, event?: PointerEvent) {
    const draft = multiDraft;
    if (!draft) return;
    const points = point ? [...draft.points, point] : draft.points;
    preview = buildLinearDraft(draft.template, points);
    if (preview?.type === "arrow" && point && event) {
      updateArrowDraftFeedback(draft.original, preview, points[0], point, event, draft.binding && bindingEnabled(event));
    } else clearBindingFeedback();
  }

  function addMultiPoint(point: Point, binding: boolean) {
    const draft = multiDraft;
    if (!draft) return;
    if (draft.original !== durableScene) { cancelMultiDraft(); return; }
    const last = draft.points[draft.points.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 3 / zoom) {
      if (draft.points.length >= 2) finishMultiDraft();
      return;
    }
    const points = [...draft.points, point];
    multiDraft = { ...draft, points, binding: draft.binding && binding };
    const candidate = buildLinearDraft(draft.template, points);
    if (candidate?.type === "line" && points.length >= 4 && isPathALoop(candidate.points, zoom)) {
      finishMultiDraft();
    } else {
      preview = candidate;
      clearBindingFeedback();
    }
  }
  let marquee = $state<{ start: Point; end: Point } | null>(null);
  let lassoPoints = $state<Point[]>([]);
  let autoShapeTrail = $state.raw<Point[]>([]);
  let lassoMode = $state<NativeLassoMode>("contain");
  let laserOutline = $state<Point[]>([]);
  let laserStroke: NativeLaserStroke | null = null;
  let laserClearTimer: ReturnType<typeof setTimeout> | null = null;
  let viewSize = $state<Point>({ x: 0, y: 0 });
  let undoAvailable = $state(false);
  let redoAvailable = $state(false);
  let imageError = $state("");
  let actionError = $state("");
  let embedDraft = $state.raw<{ source: SceneFile; draft: ExcalidrawEmbeddableElement; editing: boolean; epoch: number; start?: Point } | null>(null);
  let activeEmbed = $state.raw<{ id: string; link: string; epoch: number } | null>(null);
  let selectedEmbed = $derived(durableScene.elements.find(el => el.id === selectedId && el.type === "embeddable" && !el.isDeleted));
  let activeEmbedElement = $derived(activeEmbed && activeEmbed.epoch === documentEpoch
    ? getNativeActiveEmbedElement(durableScene, activeEmbed.id, activeEmbed.link) : undefined);
  let activeEmbedData = $derived(activeEmbedElement ? resolveNativeEmbed(activeEmbedElement.link) : null);

  let activeEmbedClip = $derived(activeEmbedElement ? nativeEmbedClip(durableScene, activeEmbedElement, appState) : null);

  // Losing the current target revokes the explicit activation. Restoring an
  // old scene through undo or a later room update must not reopen an iframe.
  $effect(() => {
    if (activeEmbed && (!activeEmbedElement || !activeEmbedData)) activeEmbed = null;
  });

  function openEmbedEditor(draft: ExcalidrawEmbeddableElement, editing: boolean, source = durableScene, start?: Point) {
    if (source !== durableScene || appState.viewModeEnabled || textEditor || (editing && !canEditNativeEmbed(source, draft))) return;
    activeEmbed = null;
    embedDraft = { source, draft, editing, epoch: documentEpoch, start };
  }
  function saveEmbedLink(raw: string): boolean {
    const pending = embedDraft;
    if (!pending || pending.epoch !== documentEpoch || pending.source !== durableScene || appState.viewModeEnabled) {
      embedDraft = null;
      return false;
    }
    try {
      const next = commitNativeEmbed(pending.source, pending.draft, raw, pending.editing, {
        state: coreController.getAppState(), start: pending.start ?? { x: pending.draft.x, y: pending.draft.y },
      });
      if (next === pending.source) return false;
      embedDraft = null;
      commitWithSelection(pending.source, next, [pending.draft.id]);
      setTool("selection");
      return true;
    } catch { return false; }
  }
  function activateEmbed(element: ExcalidrawElement) {
    if (!element.link || !getNativeActiveEmbedElement(durableScene, element.id, element.link) ||
        gesture || multiDraft || textEditor || embedDraft || !resolveNativeEmbed(element.link)) return;
    activeEmbed = { id: element.id, link: element.link, epoch: documentEpoch };
  }
  function closeActiveEmbed() {
    activeEmbed = null;
    viewport?.focus({ preventScroll: true });
  }

  let linkDraft = $state("");
  let linkTarget = $state<{ id: string; version: number; epoch: number } | null>(null);
  let linkInput: HTMLInputElement;
  let linkPicker = $state<{ id: string; version: number; nonce: number; epoch: number; interaction: number } | null>(null);
  let linkPickerDraft = $state("");
  let exportOpen = $state(false);
  let helpOpen = $state(false);
  let exportSelection = $state(true);
  let exportingNative = $state(false);
  let exportError = $state("");
  let projectNameDraft = $state("");
  let exportNameInput: HTMLInputElement;
  function openExport() {
    if (multiDraft || gesture || textEditor || statsDrag) return;
    exportSelection = selectedIds.length > 0;
    projectNameDraft = appState.name ?? "";
    exportError = "";
    exportOpen = true;
    void tick().then(() => exportNameInput?.focus());
  }
  async function saveImage(format: "png" | "svg" | "clipboard") {
    if (exportingNative || gesture || textEditor) return;
    exportingNative = true;
    exportError = "";
    const source = durableScene;
    const state = coreController.getAppState();
    const epoch = documentEpoch;
    try {
      const { exportingFrame, exportedElements } = prepareElementsForExport(source.elements, state, exportSelection);
      await exportCanvas(format, exportedElements, state, source.files as unknown as BinaryFiles, { exportingFrame });
      if (editorAlive && epoch === documentEpoch) exportOpen = false;
    } catch (error) {
      if (editorAlive && epoch === documentEpoch && (error as Error)?.name !== "AbortError") exportError = error instanceof Error ? error.message : String(error);
    } finally { exportingNative = false; }
  }
  let statsSummary = $derived.by(() => {
    if (!appState.stats.open) return null;
    const elements = durableScene.elements.filter(isNonDeletedElement);
    const ids = new Set(selectedIds);
    const selected = elements.filter(el => ids.has(el.id));
    const map = new Map(elements.map(el => [el.id, el])) as ElementsMap;
    const bounds = (items: typeof elements) => {
      if (!items.length) return { width: 0, height: 0 };
      const [x1, y1, x2, y2] = getCommonBounds(items, map);
      return { width: Math.round(x2) - Math.round(x1), height: Math.round(y2) - Math.round(y1) };
    };
    return { count: elements.length, selected: selected.length, all: bounds(elements), selection: bounds(selected) };
  });
  type StatsDrag = { property: NumericStatsProperty; source: SceneFile; key: string; state: AppState; latest: SceneFile; gridStep?: number };
  let statsDrag = $state.raw<StatsDrag | null>(null);
  let statsFields = $derived(appState.stats.open
    ? getNumericStatsFields(statsDrag?.latest.elements ?? durableScene.elements,
        statsDrag?.gridStep === undefined ? appState : { ...appState, gridStep: statsDrag.gridStep })
    : []);
  function startStatsDrag(property: NumericStatsProperty, source: SceneFile, key: string): boolean {
    if (statsDrag || source !== durableScene || key !== statsSelectionKey || gesture || multiDraft || textEditor || embedDraft || paletteOpen || exportOpen || appState.viewModeEnabled) return false;
    statsDrag = { property, source, key, state: coreController.getAppState(), latest: source };
    return true;
  }
  function cancelStatsDrag(restore = true) {
    const drag = statsDrag;
    if (!drag) return;
    statsDrag = null;
    coreController.setAppState({ elementsToHighlight: null });
    // A remote replacement already supplied the new durable scene. Never
    // restore an older baseline over it.
    if (restore && drag.source === durableScene && drag.latest !== drag.source) onChange(drag.source);
  }
  function moveStatsDrag(property: NumericStatsProperty, delta: number, step: boolean, finalize: boolean) {
    const drag = statsDrag;
    if (!drag || drag.property !== property) return;
    if (drag.source !== durableScene || drag.key !== statsSelectionKey || !appState.stats.open || appState.viewModeEnabled) {
      cancelStatsDrag();
      return;
    }
    try {
      const result = applyNumericStats(drag.source.elements, drag.state, property, { delta, step, finalize });
      const next = result.elements === drag.source.elements ? drag.source : { ...drag.source, elements: [...result.elements] };
      if (finalize) {
        statsDrag = null;
        coreController.setAppState({ elementsToHighlight: null });
        if (next !== drag.source) commit(drag.source, next);
        else {
          if (drag.latest !== drag.source) onChange(drag.source);
          if (result.gridStep !== undefined) applyStats(property, result.gridStep, drag.source, drag.key);
        }
      } else {
        statsDrag = { ...drag, latest: next, gridStep: result.gridStep ?? drag.state.gridStep };
        coreController.setAppState({ elementsToHighlight: result.highlights ?? null });
        if (next !== drag.latest) onChange(next);
      }
      actionError = "";
    } catch (error) {
      if (statsDrag) cancelStatsDrag();
      else if (drag.source === durableScene && drag.latest !== drag.source) onChange(drag.source);
      actionError = error instanceof Error ? error.message : String(error);
    }
  }
  $effect(() => {
    const drag = statsDrag;
    if (drag && (drag.source !== durableScene || drag.key !== statsSelectionKey || !appState.stats.open || appState.viewModeEnabled)) {
      untrack(() => cancelStatsDrag());
    }
  });
  let statsSelectionKey = $derived(JSON.stringify([selectedIds, editingGroupId, appState.croppingElementId, documentEpoch, interactionEpoch]));
  function statsLabel(property: NumericStatsProperty) {
    switch (property) {
      case "x": return "X";
      case "y": return "Y";
      case "width": return t("stats.width");
      case "height": return t("stats.height");
      case "angle": return "°";
      case "fontSize": return t("labels.fontSize");
      case "gridStep": return "Grid step";
    }
  }
  function applyStats(property: NumericStatsProperty, value: number, source: SceneFile, key: string) {
    if (statsDrag || source !== durableScene || key !== statsSelectionKey || gesture || multiDraft || textEditor || appState.viewModeEnabled) return;
    try {
      const result = applyNumericStats(source.elements, coreController.getAppState(), property, value);
      if (result.elements !== source.elements) {
        commit(source, { ...source, elements: [...result.elements] });
      } else if (result.gridStep !== undefined && result.gridStep !== appState.gridStep) {
        coreController.setAppState({ gridStep: result.gridStep });
        if (!collaborative) {
          const next = { ...source, appState: { ...source.appState, gridStep: result.gridStep } };
          editorSession.replaceDocument(next);
          onChange(next);
          onCommit?.(next);
        }
      }
      actionError = "";
    } catch (error) {
      actionError = error instanceof Error ? error.message : String(error);
    }
  }
  let currentHint = $derived.by(() => {
    if (!appState.showHints || appState.viewModeEnabled || appState.zenModeEnabled) return "";
    if (appState.croppingElementId) return t("hints.leaveCropEditor", { shortcut_1: "Enter", shortcut_2: "Esc" });
    if (tool === "embeddable") return t("hints.embeddable");
    if (tool === "freedraw") return t("hints.freeDraw");
    if (tool === "text") return t("native.textHint");
    if (tool === "selection" && selectedIds.length === 0) return t("native.panHint") ;
    return "";
  });
  let searchOpen = $state(false);
  let searchQuery = $state("");
  let searchInput: HTMLInputElement;
  let searchItems = $state.raw<SearchMatchItem[]>([]);
  let searchIndex = $state(-1);
  let searchPending = $state(false);
  async function openSearch() {
    searchOpen = true;
    await tick();
    searchInput?.focus();
    searchInput?.select();
  }
  function closeSearch() {
    searchOpen = false;
    searchItems = [];
    searchIndex = -1;
    searchPending = false;
    coreController.setAppState({ searchMatches: null });
    viewport?.focus({ preventScroll: true });
  }
  function highlightSearch(index: number, center = false) {
    searchIndex = index;
    coreController.setAppState({ searchMatches: searchItems.length ? {
      focusedId: searchItems[index]?.element.id ?? null,
      matches: searchItems.map((match, i) => ({ id: match.element.id, focus: i === index, matchedLines: match.matchedLines })),
    } : null });
    if (center && searchItems[index]) {
      const match = searchItems[index];
      const line = match.matchedLines[0];
      const x = match.element.x + (line?.offsetX ?? 0) + (line?.width ?? match.element.width) / 2;
      const y = match.element.y + (line?.offsetY ?? 0) + (line?.height ?? match.element.height) / 2;
      const nextZoom = Math.max(zoom, Math.min(1, 14 / Math.max(1, line?.height ?? 14)));
      coreController.setViewport(nextZoom, { x: viewSize.x / 2 - x * nextZoom, y: viewSize.y / 2 - y * nextZoom });
      void tick().then(() => document.getElementById("native-search-" + index)?.scrollIntoView({ block: "nearest" }));
    }
  }
  function stepSearch(delta: number) {
    if (!searchItems.length || searchPending) return;
    highlightSearch((searchIndex < 0 ? (delta > 0 ? 0 : searchItems.length - 1) : (searchIndex + delta + searchItems.length) % searchItems.length), true);
  }
  $effect(() => {
    const source = durableScene;
    const query = searchQuery;
    if (!searchOpen) return;
    untrack(() => {
      searchPending = true;
      searchItems = [];
      searchIndex = -1;
      coreController.setAppState({ searchMatches: null });
    });
    const timer = setTimeout(() => {
      if (!editorAlive || !searchOpen || source !== durableScene || query !== searchQuery) return;
      const result = searchScene(query, source.elements.filter(isNonDeletedElement), visibleElements, zoom);
      searchItems = result.items;
      searchPending = false;
      highlightSearch(result.focusIndex ?? (result.items.length ? 0 : -1));
    }, 350);
    return () => clearTimeout(timer);
  });
  let paletteOpen = $state(false);
  let paletteQuery = $state("");
  let paletteIndex = $state(0);
  let paletteInput: HTMLInputElement;
  let paletteCommands = $state<{ name: ActionName; label: string; keywords: string[] }[]>([]);
  let paletteResults = $derived(paletteCommands.filter(command =>
    [command.label, command.name, ...command.keywords].join(" ").toLocaleLowerCase().includes(paletteQuery.trim().toLocaleLowerCase())));
  async function togglePalette() {
    if (paletteOpen) { closePalette(); return; }
    // Snapshot once, revalidate eligibility on dispatch. No scene clones per keystroke.
    paletteCommands = actions.listCommands();
    paletteQuery = "";
    paletteIndex = 0;
    paletteOpen = true;
    await tick();
    paletteInput?.focus();
  }
  function isCurrentDocumentLink(link: string) {
    if (!isSafeNativeLink(link) || !isElementLink(link)) return false;
    try {
      const url = new URL(link);
      const current = new URL(window.location.href);
      return url.origin === current.origin && url.pathname === current.pathname &&
        url.hash === current.hash;
    } catch { return false; }
  }

  function navigateElementLink(link: string) {
    if (!isCurrentDocumentLink(link) || gesture || multiDraft || textEditor) return false;
    const id = parseElementLinkFromURL(link);
    if (!id) return false;
    const map = new Map(durableScene.elements.filter(isNonDeletedElement).map(el => [el.id, el])) as import("@excalidraw/element/types").NonDeletedSceneElementsMap;
    const element = map.get(id);
    const targets = element ? [element] : getElementsInGroup(map, id);
    if (!targets.length) { actionError = t("elementLink.notFound"); return false; }
    const bounds = getCommonBounds(targets, map);
    if (!bounds.every(Number.isFinite) || viewSize.x <= 0 || viewSize.y <= 0) return false;
    const state = coreController.getAppState();
    const next = zoomToFitBounds({ appState: state, bounds, fit: "scale-down" }).appState;
    if (followedId) onUnfollow?.();
    coreController.setAppState({ zoom: next.zoom, scrollX: next.scrollX, scrollY: next.scrollY });
    actionError = "";
    return true;
  }

  let linkSelection = $derived.by(() => getLinkIdAndTypeFromSelection(
    durableScene.elements.filter(el => !el.isDeleted && selectedIds.includes(el.id) && !isBoundToContainer(el)),
    appState,
  ));
  async function copySelectionLink() {
    if (!linkSelection || gesture || multiDraft || textEditor) return;
    try {
      await copyTextToSystemClipboard(defaultGetElementLinkFromSelection(linkSelection.id, linkSelection.type));
      actionError = "";
    } catch (error) {
      actionError = error instanceof Error ? error.message : String(error);
    }
  }

  function closeLinkPicker(focus = true) {
    linkPicker = null;
    linkPickerDraft = "";
    if (focus) viewport?.focus({ preventScroll: true });
  }
  function openLinkPicker() {
    const state = coreController.getAppState();
    const ids = Object.keys(state.selectedElementIds).filter(id => state.selectedElementIds[id]);
    const source = ids.length === 1 ? durableScene.elements.find(el => el.id === ids[0]) : undefined;
    if (!source || source.isDeleted || source.locked || source.type === "embeddable" || isBoundToContainer(source)) return;
    closeLinkEditor();
    linkPicker = { id: source.id, version: source.version, nonce: source.versionNonce, epoch: documentEpoch, interaction: interactionEpoch };
    linkPickerDraft = "";
    viewport?.focus({ preventScroll: true });
  }
  function finishLinkPicker(link: string) {
    const pending = linkPicker;
    if (!pending) return;
    const state = coreController.getAppState();
    const source = durableScene.elements.find(el => el.id === pending.id);
    if (pending.epoch !== documentEpoch || pending.interaction !== interactionEpoch || !source || source.isDeleted || source.locked ||
        source.version !== pending.version || source.versionNonce !== pending.nonce ||
        (Object.keys(state.selectedElementIds).filter(id => state.selectedElementIds[id]).length !== 1 || !state.selectedElementIds[pending.id])) { closeLinkPicker(); return; }
    if (!isCurrentDocumentLink(link)) { actionError = t("elementLink.notFound"); return; }
    const targetId = parseElementLinkFromURL(link);
    if (!targetId || targetId === source.id || source.groupIds.includes(targetId) || !durableScene.elements.some(el => !el.isDeleted && (el.id === targetId || el.groupIds.includes(targetId)))) {
      actionError = t("elementLink.notFound"); return;
    }
    closeLinkPicker();
    actions.execute("hyperlink", { link });
  }
  function pickLinkTarget(at: Point) {
    const hit = pickElement(durableScene.elements, at, 8 / zoom);
    if (!hit) return;
    const root = hit.type === "text" && hit.containerId ? durableScene.elements.find(el => el.id === hit.containerId && !el.isDeleted) : hit;
    if (!root || root.id === linkPicker?.id) return;
    const group = root.groupIds.at(-1);
    const groupMembers = group ? durableScene.elements.filter(el => !el.isDeleted && !isBoundToContainer(el) && el.groupIds.includes(group)) : [];
    const target = group && groupMembers.length > 1 ? { id: group, type: "group" as const } : { id: root.id, type: "element" as const };
    finishLinkPicker(defaultGetElementLinkFromSelection(target.id, target.type));
  }
  function closeLinkEditor() { linkTarget = null; coreController.setAppState({ showHyperlinkPopup: false }); }
  function saveLink() {
    const target = linkTarget;
    if (!target || target.epoch !== documentEpoch || selectedIds.length !== 1 || selectedIds[0] !== target.id ||
        durableScene.elements.find(el => el.id === target.id)?.version !== target.version) { closeLinkEditor(); return; }
    actions.execute("hyperlink", { link: linkDraft });
    if (!coreController.getAppState().showHyperlinkPopup) viewport?.focus({ preventScroll: true });
  }
  function closePalette() { paletteOpen = false; }
  function runPalette(name: ActionName) { closePalette(); actions.execute(name, undefined, "commandPalette"); }
  function paletteKeys(event: KeyboardEvent) {
    if (event.key === "Escape") { event.preventDefault(); closePalette(); }
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      paletteIndex = Math.max(0, Math.min(paletteResults.length - 1, paletteIndex + (event.key === "ArrowDown" ? 1 : -1)));
      document.getElementById("native-command-" + paletteIndex)?.scrollIntoView({ block: "nearest" });
    } else if (event.key === "Enter" && event.target === paletteInput) {
      event.preventDefault();
      if (paletteResults[paletteIndex]) runPalette(paletteResults[paletteIndex].name);
    } else return;
    event.stopPropagation();
  }
  let clipboardBusy = false;
  async function copyRendered(format: "png" | "svg" | "text") {
    if (clipboardBusy) return;
    clipboardBusy = true;
    const source = durableScene;
    const state = coreController.getAppState();
    const epoch = documentEpoch;
    try {
      if (format === "text") {
        await copyTextToSystemClipboard(getTextFromElements(getSelectedElements(source.elements, state, { includeBoundTextElement: true })));
      } else {
        const { exportingFrame, exportedElements } = prepareElementsForExport(source.elements, state, true);
        await exportCanvas(format === "png" ? "clipboard" : "clipboard-svg", exportedElements, state, source.files as unknown as BinaryFiles, { exportingFrame });
      }
      if (editorAlive && epoch === documentEpoch) actionError = "";
    } catch (error) {
      if (editorAlive && epoch === documentEpoch) actionError = error instanceof Error ? error.message : String(error);
    } finally { clipboardBusy = false; }
  }
  let unsupported = $derived(unsupportedCount(durableScene));
  let recoverableLinks = $derived(missingNativeImportedBindings(durableScene).length + missingNativeImportedOrbitBindings(durableScene).length);
  let textEditor = $state<{
    id: string | null;
    boxId: string | null;
    endpoint?: NativeEndpointTextDraft;
    draft?: NativeTextDraft;
    wrappedBase?: NativeTextLayout;
    epoch: number;
    interaction: number;
    sourceVersion: number | null;
    sourceNonce: number | null;
    ownerVersion: number | null;
    ownerNonce: number | null;
    angle: number;
    at: Point;
    value: string;
    width: number | null;
    fontSize: number;
    fontFamily: FontFamilyValues;
    lineHeight: number;
    textAlign: ExcalidrawTextElement["textAlign"];
    strokeColor: string;
    opacity: number;
  } | null>(null);

  // A standalone editing overlay follows the same rotation-aware core
  // dimensions that will be adopted on submit. No document mutation on typing.
  let textWrapWidth = $derived(nativeTextWrapWidth(viewSize.x, zoom));
  let captionPreview = $derived.by(() => {
    if (!textEditor?.boxId || textEditor.epoch !== documentEpoch || textEditor.interaction !== interactionEpoch) return null;
    const owner = durableScene.elements.find(el => el.id === textEditor?.boxId && !el.isDeleted && !el.locked);
    if (!owner || owner.version !== textEditor.ownerVersion || owner.versionNonce !== textEditor.ownerNonce) return null;
    const label = nativeCaptionTarget(durableScene, owner);
    if (label === undefined || (label?.id ?? null) !== textEditor.id ||
        (label && (label.version !== textEditor.sourceVersion || label.versionNonce !== textEditor.sourceNonce))) return null;
    return previewNativeCaption(durableScene, textEditor.boxId, textEditor.value, untrack(() => coreController.getAppState()));
  });
  let boundStandalonePreview = $derived.by(() => {
    if (!textEditor?.id || textEditor.boxId || !textEditor.value.trim() || textEditor.epoch !== documentEpoch || textEditor.interaction !== interactionEpoch) return null;
    const source = durableScene;
    const element = source.elements.find(el => el.id === textEditor?.id);
    if (!element || element.type !== "text" || !element.boundElements?.length ||
        element.version !== textEditor.sourceVersion || element.versionNonce !== textEditor.sourceNonce) return null;
    return { source, document: replaceText(source, element.id, textEditor.value, textWrapWidth, textEditor.wrappedBase), value: textEditor.value };
  });
  let standaloneTextLayout = $derived.by(() => {
    if (textEditor?.boxId) return captionPreview?.label ? { ...captionPreview.label, autoResize: false } : null;
    if (textEditor?.endpoint) return previewNativeEndpointText(durableScene, textEditor.endpoint, textEditor.value, textWrapWidth, textEditor.wrappedBase);
    if (textEditor?.draft) return layoutNativeTextDraft(durableScene, textEditor.draft.seed, textEditor.value, textWrapWidth, textEditor.wrappedBase);
    if (!textEditor?.id) return null;
    const element = durableScene.elements.find(el => el.id === textEditor?.id);
    const staged = boundStandalonePreview?.document.elements.find(el => el.id === textEditor?.id);
    if (staged?.type === "text" && boundStandalonePreview?.document !== durableScene) return staged;
    if (element?.type !== "text") return null;
    const layout = getNativeStandaloneTextLayout(durableScene, element, textEditor.value, textWrapWidth, textEditor.wrappedBase);
    return layout ? { ...element, ...layout } : null;
  });

  function nativeCaretLayout(): TextCaretLayout | null {
    if (!textEditor || !standaloneTextLayout) return null;
    return {
      x: standaloneTextLayout.x, y: standaloneTextLayout.y,
      width: standaloneTextLayout.width, height: standaloneTextLayout.height,
      angle: standaloneTextLayout.angle,
      font: getFontString(standaloneTextLayout),
      lineHeightPx: standaloneTextLayout.fontSize * standaloneTextLayout.lineHeight,
      textAlign: standaloneTextLayout.textAlign,
    };
  }
  async function followNativeCaret() {
    const session = textEditor;
    await tick();
    if (!session || textEditor !== session || !textInput || textInput.ownerDocument.activeElement !== textInput || !standaloneTextLayout) return;
    const layout = nativeCaretLayout();
    if (!layout) return;
    const caret = textInput.selectionDirection === "backward" ? textInput.selectionStart : textInput.selectionEnd;
    const bounds = getTextCaretViewportBounds(layout, session.value, caret, !standaloneTextLayout.autoResize,
      textInput.ownerDocument, (x, y) => [x * zoom + pan.x, y * zoom + pan.y]);
    if (!bounds) return;
    const delta = getCaretViewportPan(bounds, viewSize.x, viewSize.y, 5);
    // Native panels outside the viewport need no adjustment. Stats is the
    // one overlay which may cover a text caret within the canvas.
    const stats = viewport.parentElement?.querySelector(".native-stats")?.getBoundingClientRect();
    const view = viewport.getBoundingClientRect();
    if (stats) {
      const covered = getCaretPanelPanX(
        { left: bounds.left + delta.x, right: bounds.right + delta.x, top: bounds.top + delta.y, bottom: bounds.bottom + delta.y },
        { left: stats.left - view.left, right: stats.right - view.left, top: stats.top - view.top, bottom: stats.bottom - view.top },
        viewSize.x, 5);
      delta.x += covered;
    }
    if (Math.abs(delta.x) > .25 || Math.abs(delta.y) > .25) {
      if (followedId) onUnfollow?.();
      coreController.setViewport(zoom, { x: pan.x + delta.x, y: pan.y + delta.y });
    }
  }
  function latchNativeTextWrap() {
    if (!textEditor || textEditor.boxId || textEditor.wrappedBase) return;
    const seed = textEditor.endpoint?.seed ?? textEditor.draft?.seed ??
      durableScene.elements.find(el => el.id === textEditor?.id);
    const layout = standaloneTextLayout;
    if (seed?.type === "text" && seed.autoResize && layout && !layout.autoResize && layout.width > 0) {
      textEditor.wrappedBase = captureNativeWrappedBase(layout);
    }
  }

  function handleNativeTextInput(event: Event) {
    if (!textEditor) return;
    const input = event.currentTarget as HTMLTextAreaElement;
    // Do not change DOM input while an IME candidate is still composing.
    if ("isComposing" in event && event.isComposing) {
      textEditor.value = input.value;
      return;
    }
    const normalized = normalizeTextInputSelection(input);
    if (normalized.value !== input.value) {
      const direction = input.selectionDirection;
      input.value = normalized.value;
      input.setSelectionRange(normalized.selectionStart, normalized.selectionEnd, direction);
    }
    textEditor.value = normalized.value;
    latchNativeTextWrap();
    void followNativeCaret();
  }

  const imageCache = new NativeImageCache();

  // Imported and newly inserted files are decoded lazily and cached by fileId.
  $effect(() => {
    imageCache.sync(durableScene, invalidateStatic);
  });

  async function importImage(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = "";
    if (files.length) await insertImageFiles(files);
  }

  let editorAlive = true;
  async function insertImageFiles(files: readonly File[], at?: Point) {
    if (!files.length || appState.viewModeEnabled || gesture || multiDraft || textEditor) return;
    const epoch = documentEpoch;
    const interaction = interactionEpoch;
    const sourceAtStart = durableScene;
    const center = at ?? {
      x: (viewSize.x / 2 - pan.x) / zoom,
      y: (viewSize.y / 2 - pan.y) / zoom,
    };
    imageError = "";
    const prepared = await Promise.allSettled(files.map(async file => {
      const normalized = await normalizeFile(file);
      const data = await prepareImageFile(normalized, undefined,
        (id) => getNativeImageFile(sourceAtStart, id)?.dataURL);
      const decoded = await loadHTMLImageElement(data.dataURL);
      return { file: data, dimensions: { width: decoded.naturalWidth, height: decoded.naturalHeight } };
    }));
    if (!editorAlive || epoch !== documentEpoch || interaction !== interactionEpoch ||
        appState.viewModeEnabled || gesture || multiDraft || textEditor) return;
    const successful = prepared.flatMap(result => {
      if (result.status === "fulfilled") return [result.value];
      imageError = result.reason instanceof Error ? result.reason.message : t("native.imageLoadFailed");
      return [];
    });
    if (!successful.length) return;
    const source = durableScene;
    const next = insertNativeImageBatch(source, successful, center, coreController.getAppState());
    if (!next.ids.length) {
      imageError = t("native.imageInsertFailed");
      return;
    }
    commitWithSelection(source, next.scene, next.ids);
    setTool("selection");
  }

  type Gesture = {
    pointerId: number;
    action: "label-drag" | "text-draft" | "draw" | "multi" | "move" | "pan" | "free" | "transform" | "frame-transform" | "group-transform" | "select" | "endpoint" | "focus" | "elbow-segment" | "erase" | "lasso" | "laser" | "crop" | "crop-move" | "bucketfill" | "bucket-pick" | "autoshape" | "point-select";
    start: Point;
    original: SceneFile;
    latest: SceneFile;
    initialPan: Point;
    initialZoom?: number;
    panAnchor?: { screen: Point; pan: Point };
    id: string | null;
    ids: string[];
    handle: CoreHandle | null;
    resizeOffset?: Point;
    crop?: { handle: TransformHandleDirection; offset: Point; width: number; height: number };
    cropPan?: { width: number; height: number; lastOffset: Point };
    endpoint: Endpoint | null;
    focus?: { end: "start" | "end"; offset: Point };
    labelOffset?: Point;
    pointIndex: number | null;
    pointIndices?: readonly number[];
    pointBaseline?: SceneFile;
    pendingMidpoint?: number;
    recognitionMap?: ElementsMap;
    priorLinearSelection?: AppState["selectedLinearElement"];
    initialSelection: string[];
    draft: ExcalidrawElement | null;
    textDraft?: NativeTextDraft;
    textEndpoint?: NativeEndpointTextDraft;
    resizedTextDraft?: NativeTextDraft;
    changed: boolean;
    points: Point[];
    pressures: number[];
  };
  let gesture = $state.raw<Gesture | null>(null);
  let spacePan = $state(false);
  let bucketPickerActive = $state(false);
  let bucketPickerPreview = $state<{ color: string; x: number; y: number } | null>(null);

  function closeBucketPicker() {
    bucketPickerActive = false;
    bucketPickerPreview = null;
    if (gesture?.action === "bucket-pick") cancelActiveGesture();
  }

  // Read the original static renderer, not the selection/cursor overlay.
  // Backing-store dimensions include the actual (possibly fractional) DPR.
  function sampleBucketColor(event: Pick<MouseEvent, "clientX" | "clientY">) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (!rect.width || !rect.height || !canvas.width || !canvas.height ||
        x < 0 || y < 0 || x >= rect.width || y >= rect.height ||
        !Number.isFinite(x) || !Number.isFinite(y)) return null;
    try {
      // A pending viewport or document redraw must precede a pixel read.
      if (frameRequest !== null) paint();
      const px = Math.min(canvas.width - 1, Math.floor(x * canvas.width / rect.width));
      const py = Math.min(canvas.height - 1, Math.floor(y * canvas.height / rect.height));
      const pixel = canvas.getContext("2d")?.getImageData(px, py, 1, 1).data;
      if (!pixel || !pixel[3]) return null;
      return { color: rgbToHex(pixel[0], pixel[1], pixel[2]), x, y };
    } catch {
      // A tainted or unavailable canvas must not arm a fill or change color.
      return null;
    }
  }
  function previewBucketColor(event: Pick<MouseEvent, "clientX" | "clientY">) {
    bucketPickerPreview = sampleBucketColor(event);
  }
  let snapSession: NativeSnapSession | null = null;
  let snapLines: SnapLine[] = [];
  function showSnapLines(lines: SnapLine[]) { if (!lines.length && !snapLines.length) return; snapLines = lines; redraw(); }
  function clearTransformState() {
    const state = coreController.getAppState();
    if (state.isResizing || state.isRotating) {
      coreController.setAppState({ isResizing: false, isRotating: false, elementsToHighlight: null });
    }
  }
  function clearSnapping() { snapSession = null; showSnapLines([]); clearBindingFeedback(); clearTransformState(); }
  function clearFrameDrag() {
    if (appState.frameToHighlight || appState.selectedElementsAreBeingDragged) {
      coreController.setAppState({ frameToHighlight: null, selectedElementsAreBeingDragged: false });
    }
  }
  function drawingPoint(point: Point, event: PointerEvent) {
    if (!["rectangle", "ellipse", "diamond", "frame", "stickynote"].includes(tool)) return tool === "elbow" ? point : snapPoint(point, event);
    if (effectiveGrid(event)) { showSnapLines([]); return snapPoint(point, event); }
    if (!appState.objectsSnapModeEnabled && !event.ctrlKey && !event.metaKey) { showSnapLines([]); return point; }
    const result = (snapSession ??= new NativeSnapSession(gesture?.original ?? scene, [])).pointer(appState, event, point);
    showSnapLines(result.snapLines);
    return { x: point.x + result.originOffset.x, y: point.y + result.originOffset.y };
  }

  // Room updates advance the original Store baseline without capturing a
  // local change. Only document replacement (not a peer update) clears history.
  $effect(() => {
    if (collaborative && committedDocument) {
      const committed = committedDocument;
      untrack(() => {
        editorSession.synchronizeCollaborativeDocument(committed);
        refreshHistory();
      });
    }
  });
  $effect(() => {
    documentEpoch;
    untrack(() => {
      editorSession.reset(scene);
      finishCropMode();
      coreController.setAppState(gridPreferences(scene));
      refreshHistory();
    });
  });
  let wrapDocumentEpoch = -1;
  $effect(() => {
    const epoch = documentEpoch;
    interactionEpoch;
    untrack(() => {
      const activePointer = gesture?.pointerId;
      cancelStatsDrag(false);
      clearSnapping();
      clearFrameDrag();
      paletteOpen = false;
      exportOpen = false;
      helpOpen = false;
      contextMenu = null;
      embedDraft = null;
      chartDraft = null;
      activeEmbed = null;
      searchOpen = false;
      searchItems = [];
      searchIndex = -1;
      searchPending = false;
      coreController.setAppState({ searchMatches: null });
      if (epoch !== wrapDocumentEpoch || !collaborative) actions.resetWrap();
      else actions.retainWrapAfterRemoteUpdate(durableScene.elements, coreController.getAppState());
      wrapDocumentEpoch = epoch;
      coreController.setAppState({ selectedLinearElement: null });
      closeLinkEditor();
      closeLinkPicker(false);
      gesture = null;
      finishCropMode();
      if (activePointer !== undefined && viewport?.hasPointerCapture(activePointer)) viewport.releasePointerCapture(activePointer);
      for (const id of touchPoints.keys()) {
        if (viewport?.hasPointerCapture(id)) viewport.releasePointerCapture(id);
      }
      touchPoints.clear();
      closeBucketPicker();
      spacePan = false;
      multiTouch = false;
      pinch = null;
      multiDraft = null;
      preview = null;
      textEditor = null;
      marquee = null;
      lassoPoints = [];
      autoShapeTrail = [];
      laserOutline = [];
      laserStroke = null;
      if (laserClearTimer !== null) {
        clearTimeout(laserClearTimer);
        laserClearTimer = null;
      }
    });
  });

  function refreshHistory() {
    undoAvailable = editorSession.canUndo;
    redoAvailable = editorSession.canRedo;
  }

  const actions = createNativeActionRuntime({
    getDocument: () => durableScene,
    getState: () => coreController.getAppState(),
    getInterface: currentEditorInterface,
    canInteract: () => !gesture && !textEditor && !multiDraft && !embedDraft && !chartDraft && !statsDrag && !helpOpen && !linkPicker && !multiTouch,
    history: direction => direction === "undo" ? undo() : redo(),
    hostCommand: (name, value) => {
      switch (name) {
        case "copy": if (value instanceof ClipboardEvent) copySelected(value); break;
        case "cut": if (value instanceof ClipboardEvent) cutSelected(value); break;
        case "paste": if (value instanceof ClipboardEvent) pasteSelected(value); break;
        case "saveFileToDisk": onSaveDocument?.(coreController.getAppState().name ?? undefined, true); break;
        case "saveToActiveFile": onSaveDocument?.(coreController.getAppState().name ?? undefined, false); break;
        case "loadScene": onOpenDocument?.(); break;
        case "addToLibrary": saveSelectionToLibrary(); break;
        case "searchMenu": void openSearch(); break;
        case "toggleShortcuts": helpOpen = true; break;
        case "copyElementLink": void copySelectionLink(); break;
        case "linkToElement": openLinkPicker(); break;
        case "commandPalette": queueMicrotask(() => { if (editorAlive) void togglePalette(); }); break;
        case "copyAsPng": void copyRendered("png"); break;
        case "copyAsSvg": void copyRendered("svg"); break;
        case "copyText": void copyRendered("text"); break;
      }
    },
    confirmClear: () => window.confirm(t("alerts.clearReset")),
    changeTheme: next => onThemeChange?.(next),
    canExecute: (name, document, state) => {
      const ids = Object.keys(state.selectedElementIds).filter((id) => state.selectedElementIds[id]);
      const selectedSet = new Set(ids);
      const roots = document.elements.filter((el) => selectedSet.has(el.id) && !el.isDeleted && !isBoundToContainer(el));
      const linear = state.selectedLinearElement;
      if (name === "toggleShortcuts") return true;
      if (name === "changeBucketFillBackgroundColor") return state.activeTool.type === "bucketfill" && !ids.length;
      if (name === "copyElementLink") return !linear?.isEditing && !!getLinkIdAndTypeFromSelection(roots, state);
      if (name === "toggleLinearEditor") return roots.length === 1 && ids.length === 1 && canEditLinearInDocument(document, roots[0]) && !linear?.isEditing;
      if (name === "finalize") return !!linear?.isEditing && roots.length === 1 && canEditLinearInDocument(document, roots[0]);
      if (linear?.isEditing && (name === "duplicateSelection" || name === "deleteSelectedElements")) {
        const el = roots[0]; const points = linear.selectedPointsIndices;
        if (roots.length !== 1 || !el || !canEditLinearInDocument(document, el) || !points?.length || !canDragCoreLinearIndices(el, points)) return false;
        return name === "duplicateSelection" || canDeleteCoreLinearVertices(el, points);
      }
      if (linear?.isEditing && !["deselect", "undo", "redo", "zoomIn", "zoomOut", "resetZoom", "zoomToFit", "zoomToFitSelection", "zoomToFitSelectionInViewport", "commandPalette"].includes(name)) return false;
      if (name === "deselect") return true;
      if (name === "toggleWrap") return !state.editingGroupId && roots.length > 0 && roots.length === ids.length && roots.every(el => !el.locked && !el.groupIds.length && isNativeShape(el) && !document.elements.some(child => !child.isDeleted && child.locked && (child.frameId === el.id || el.boundElements?.some(ref => ref.id === child.id))));
      if (name === "clearCanvas") return !collaborative && document.elements.some(el => !el.isDeleted);
      if (name === "toggleTheme") return !!onThemeChange;
      if (name === "changeViewBackgroundColor") return !collaborative;
      if (name === "toggleShapeSwitch") return roots.length > 0 && roots.length === ids.length && roots.every(canConvertIndependentShape);
      if (name === "hyperlink" || name === "linkToElement") return roots.length === 1 && ids.length === 1 && !roots[0].locked &&
        (roots[0].type === "embeddable" ? name === "hyperlink" && canEditNativeEmbed(document, roots[0]) : isNativeShape(roots[0]));
      if (name === "loadScene") return !collaborative && !!onOpenDocument;
      if (name === "saveFileToDisk" || name === "saveToActiveFile") return !!onSaveDocument;
      if (name === "copy" || name === "cut" || name === "addToLibrary") return ids.length > 0;
      if (name === "paste") return true;
      if (name === "copyAsPng") return probablySupportsClipboardBlob && document.elements.some(el => !el.isDeleted);
      if (name === "copyAsSvg") return probablySupportsClipboardWriteText && document.elements.some(el => !el.isDeleted);
      if (name === "copyText") return probablySupportsClipboardWriteText && roots.some(el => el.type === "text" || el.boundElements?.some(ref => ref.type === "text"));
      if (name === "selectAllElementsInFrame" || name === "removeAllElementsFromFrame") return roots.length === 1 && roots[0].type === "frame" && !roots[0].locked &&
        (name !== "removeAllElementsFromFrame" || !document.elements.some(el => !el.isDeleted && el.frameId === roots[0].id && el.locked));
      if (name === "wrapSelectionInFrame") return !state.editingGroupId && !!nativeGraphSelection(document, ids) &&
        roots.every(el => !el.frameId && el.type !== "frame" && el.type !== "magicframe");
      if (name === "bindText") return !!nativeGraphSelection(document, ids, state.editingGroupId) && !!getCoreTextBindingPair(document.elements, ids);
      if (name === "unbindText") return !!nativeGraphSelection(document, ids, state.editingGroupId) && roots.some(el => !!nativeCaptionTarget(document, el));
      if (name === "wrapTextInContainer") return roots.length > 0 && nativeGraphStyleTargets(document, ids, state.editingGroupId).length === ids.length && roots.every(el => el.type === "text" && !el.containerId);
      if (name === "autoResize") return roots.length === 1 && roots[0].type === "text" && !roots[0].autoResize && nativeGraphStyleTargets(document, ids, state.editingGroupId).length === 1;
      if (name === "togglePolygon") return roots.length > 0 && nativeGraphStyleTargets(document, ids, state.editingGroupId).length === ids.length && roots.every(el => el.type === "line");
      if (name === "cropEditor") return roots.length === 1 && roots[0].type === "image" && nativeGraphStyleTargets(document, ids, state.editingGroupId).length === 1 && !!roots[0].fileId && !!imageCache.get(roots[0].fileId);
      if (name === "copyStyles") return roots.length === 1;
      if (name === "pasteStyles") return nativeGraphStyleTargets(document, ids, state.editingGroupId).length === ids.length && ids.length > 0;
      if (name === "undo") return undoAvailable;
      if (name === "redo") return redoAvailable;
      if (["zoomIn", "zoomOut", "resetZoom", "zoomToFit", "zoomToFitSelection", "zoomToFitSelectionInViewport"].includes(name)) {
        return viewSize.x > 0 && viewSize.y > 0 && (!name.startsWith("zoomToFit") || document.elements.some(el => !el.isDeleted));
      }
      if (name === "duplicateSelection" || name === "deleteSelectedElements") return canMutateCoreSelection(document.elements, ids, state.selectedGroupIds);
      if (name === "flipHorizontal" || name === "flipVertical") return nativeGraphStyleTargets(document, ids, state.editingGroupId).length === ids.length && ids.length > 0;
      if (name === "group" || name === "ungroup") {
        const scope = nativeGraphSelection(document, ids, state.editingGroupId);
        if (!scope) return false;
        // The original action owns regrouping, z-order and frame membership.
        return name === "group" ? scope.roots.length >= 2 :
          Object.keys(scope.selectedGroupIds).length > 0;
      }
      if (["changeFontFamily", "changeFontSize", "increaseFontSize", "decreaseFontSize", "changeTextAlign", "changeVerticalAlign"].includes(name)) {
        if (!ids.length && state.activeTool.type === "text") return ["changeFontFamily", "changeFontSize", "changeTextAlign"].includes(name);
        return nativeGraphTypographyTargets(document, ids, state.editingGroupId).length > 0;
      }
      if (["changeStrokeColor", "changeBackgroundColor", "changeFillStyle", "changeStrokeWidth", "changeSloppiness", "changeStrokeStyle", "changeOpacity", "changeRoundness", "changeArrowhead", "changeArrowType", "changeFreedrawMode"].includes(name)) {
        if (!ids.length && drawingTools.has(state.activeTool.type)) {
          if (name === "changeArrowhead" || name === "changeArrowType") return state.activeTool.type === "arrow";
          if (name === "changeFreedrawMode") return state.activeTool.type === "freedraw";
          return true;
        }
        if (name === "changeArrowhead") return nativeArrowheadTargets(document, ids, state.selectedGroupIds).length > 0;
        const targets = nativeGraphStyleTargets(document, ids, state.editingGroupId);
        if (!targets.length) return false;
        if (name === "changeArrowType") return targets.every(el => el.type === "arrow");
        if (name === "changeFreedrawMode") return targets.every(el => el.type === "freedraw");
        return true;
      }
      if (["sendBackward", "bringForward", "sendToBack", "bringToFront"].includes(name)) return !!nativeGraphSelection(document, ids, state.editingGroupId);
      if (name.startsWith("align")) return nativeGraphLayoutUnits(document, ids, state.editingGroupId) >= 2;
      if (name.startsWith("distribute")) return nativeGraphLayoutUnits(document, ids, state.editingGroupId) >= 3;
      if (name === "toggleElementLock") {
        // Room wire messages do not currently synchronize temporary lock
        // group metadata. Keep locking there to a single independent root.
        return roots.length > 0 && !state.editingGroupId &&
          (!collaborative || (roots.length === 1 && !roots[0].groupIds.length && roots[0].type !== "frame")) &&
          !!nativeGraphSelection(document, ids, state.editingGroupId);
      }
      if (name === "unlockAllElements") return !ids.length && document.elements.some((el) => !el.isDeleted && el.locked);
      return true;
    },
    apply: (name, previous, elements, result, before) => {
      const patch: Partial<AppState> = {};
      // Actions generally return the entire AppState. Adopt only changed
      // fields, never overwrite unrelated state with a stale snapshot.
      for (const key of Object.keys(result.appState ?? {}) as (keyof AppState)[]) {
        if (!Object.is(result.appState![key], before[key])) {
          Object.assign(patch, { [key]: result.appState![key] });
        }
      }
      // Only an explicitly supported line editor may retain selected points.
      if (patch.selectedLinearElement) {
        const linear = patch.selectedLinearElement;
        const el = elements.find(candidate => candidate.id === linear.elementId);
        if (!linear.isEditing || !el || !canEditLinearInDocument({ elements: [...elements] }, el) || name === "finalize") patch.selectedLinearElement = null;
      }
      if ((patch.zoom && (!Number.isFinite(patch.zoom.value) || patch.zoom.value <= 0)) ||
          (patch.scrollX !== undefined && !Number.isFinite(patch.scrollX)) ||
          (patch.scrollY !== undefined && !Number.isFinite(patch.scrollY))) throw new Error("Action produced invalid viewport");
      if (patch.selectedElementIds) {
        const allowed = new Set(elements.filter((el) => !el.isDeleted && !el.locked && !isBoundToContainer(el)).map((el) => el.id));
        patch.selectedElementIds = Object.fromEntries(Object.entries(patch.selectedElementIds).filter(([id, selected]) => selected && allowed.has(id)));
      }
      // Clear resets document content, not host dimensions or local preferences.
      if (name === "clearCanvas") {
        for (const key of Object.keys(patch) as (keyof AppState)[]) {
          if (!["selectedElementIds", "selectedGroupIds", "editingGroupId", "activeTool", "viewBackgroundColor", "lockedMultiSelections", "croppingElementId", "isCropping", "showHyperlinkPopup"].includes(key)) delete patch[key];
        }
      }
      const metadata: Record<string, unknown> = {};
      if (!collaborative && patch.viewBackgroundColor !== undefined) metadata.viewBackgroundColor = patch.viewBackgroundColor;
      if (!collaborative && patch.gridModeEnabled !== undefined) metadata.gridModeEnabled = patch.gridModeEnabled;
      if (!collaborative && patch.objectsSnapModeEnabled !== undefined) metadata.objectsSnapModeEnabled = patch.objectsSnapModeEnabled;
      if (!collaborative && patch.isMidpointSnappingEnabled !== undefined) metadata.isMidpointSnappingEnabled = patch.isMidpointSnappingEnabled;
      if (patch.lockedMultiSelections !== undefined) metadata.lockedMultiSelections = patch.lockedMultiSelections;
      const metadataChanged = Object.keys(metadata).some((key) => previous.appState[key] !== metadata[key]);
      const next = elements === previous.elements && !metadataChanged ? previous : {
        ...previous, elements: elements === previous.elements ? previous.elements : [...elements],
        appState: metadataChanged ? { ...previous.appState, ...metadata } : previous.appState,
      };
      // Original immediate document actions produce one undo entry. Grid
      // and other editor-only preferences never create a scene history step.
      if (next !== previous) {
        if (result.captureUpdate === CaptureUpdateAction.IMMEDIATELY) {
          commit(previous, next, { before, after: { ...before, ...patch } });
        } else {
          editorSession.replaceDocument(next);
          onChange(next);
          onCommit?.(next);
        }
      }
      coreController.setAppState(patch);
      if (name !== "toggleWrap" && patch.selectedElementIds) actions.retainWrapSelection(patch.selectedElementIds);
      if (name === "hyperlink" && patch.showHyperlinkPopup === "editor") {
        const el = previous.elements.find(el => before.selectedElementIds[el.id] && !el.isDeleted);
        if (el?.type === "embeddable") {
          closeLinkEditor();
          openEmbedEditor(el, true, previous);
        } else if (el) {
          linkTarget = { id: el.id, version: el.version, epoch: documentEpoch };
          linkDraft = el.link ?? "";
          void tick().then(() => linkInput?.focus());
        }
      } else if (name === "hyperlink" && patch.showHyperlinkPopup === false) linkTarget = null;
      if (patch.viewModeEnabled === true || name === "deselect" || name === "clearCanvas") {
        closeLinkEditor();
        finishCropMode();
        preview = null;
        if (patch.viewModeEnabled === true) { coreController.setSelection([], null); setTool("hand"); }
      } else if (patch.viewModeEnabled === false) {
        setTool("selection");
      }
      if (patch.selectedElementIds) {
        const currentLinear = coreController.getAppState().selectedLinearElement;
        if (currentLinear && !patch.selectedElementIds[currentLinear.elementId]) coreController.setAppState({ selectedLinearElement: null });
        const crop = coreController.getAppState().croppingElementId;
        if (crop && !patch.selectedElementIds[crop]) finishCropMode();
      }
      actionError = "";
    },
    onError: (message) => { actionError = message; },
  });

  function commit(previous: SceneFile, next: SceneFile, transition?: CoreHistoryStateTransition) {
    if (previous === next) {
      return;
    }
    const committed = editorSession.commit(previous, next, transition);
    onChange(committed);
    onCommit?.(committed);
    refreshHistory();
    return committed;
  }

  /** Capture the post-operation selection in the same history entry as insertion/deletion. */
  function commitWithSelection(previous: SceneFile, next: SceneFile, ids: readonly string[], finalIds = ids) {
    if (previous === next) return;
    const before = coreController.getAppState();
    const selected = new Set(finalIds);
    const roots = next.elements.filter(isNonDeletedElement).filter(el => selected.has(el.id) && !el.locked && !isBoundToContainer(el));
    const selectedElementIds = Object.fromEntries(roots.map(el => [el.id, true] as const));
    const after = { ...before, selectedElementIds, selectedGroupIds: {}, selectedLinearElement: null };
    after.selectedGroupIds = selectGroupsFromGivenElements(roots, after);
    commit(previous, next, { before, after });
    setSelectedIds(ids);
  }

  function copySelected(event: ClipboardEvent) {
    if (event.target instanceof HTMLElement && event.target.closest("input,textarea,[contenteditable=true]")) return;
    if (gesture || multiDraft || textEditor || !event.clipboardData) {
      return;
    }
    const payload = copyNativeSelection(scene, selectedIds, editorSession);
    if (payload) {
      event.clipboardData.setData("text/plain", payload);
      event.clipboardData.setData("application/vnd.excalidraw.clipboard+json", payload);
      event.preventDefault();
    }
  }

  function cutSelected(event: ClipboardEvent) {
    if (event.target instanceof HTMLElement && event.target.closest("input,textarea,[contenteditable=true]")) return;
    if (appState.viewModeEnabled || gesture || multiDraft || textEditor || !event.clipboardData) {
      return;
    }
    const result = cutNativeSelection(scene, selectedIds, editorSession);
    if (result.text) {
      event.clipboardData.setData("text/plain", result.text);
      event.clipboardData.setData("application/vnd.excalidraw.clipboard+json", result.text);
      event.preventDefault();
      commitWithSelection(scene, result.scene, []);
    }
  }

  let chartDraft = $state.raw<{ data: Spreadsheet; rawText: string; epoch: number; interaction: number } | null>(null);
  function insertPastedChart(elements: readonly ExcalidrawElement[]) {
    const pending = chartDraft;
    chartDraft = null;
    if (!pending || pending.epoch !== documentEpoch || pending.interaction !== interactionEpoch ||
        appState.viewModeEnabled || gesture || multiDraft || textEditor) return;
    const source = durableScene;
    const center = { x: (viewSize.x / 2 - pan.x) / zoom, y: (viewSize.y / 2 - pan.y) / zoom };
    const result = insertNativeExternalElements(source, elements, {}, center, coreController.getAppState());
    if (result.ids.length) {
      commitWithSelection(source, result.scene, result.ids);
      setTool("selection");
    }
  }

  let plainPasteUntil = 0;
  async function pasteSelected(event: ClipboardEvent) {
    if (event.target instanceof HTMLElement && event.target.closest("input,textarea,[contenteditable=true]")) return;
    if (appState.viewModeEnabled || gesture || multiDraft || textEditor || !event.clipboardData) return;
    const isPlainPaste = performance.now() < plainPasteUntil;
    plainPasteUntil = 0;
    const epoch = documentEpoch;
    const interaction = interactionEpoch;
    const center = { x: (viewSize.x / 2 - pan.x) / zoom, y: (viewSize.y / 2 - pan.y) / zoom };
    const cursor = lastPointerMoveCoords ?? center;
    const at = currentEditorInterface().formFactor === "desktop" ? cursor : center;
    const canonical = event.clipboardData.getData("application/vnd.excalidraw.clipboard+json");
    event.preventDefault();
    const stillCurrent = () => editorAlive && epoch === documentEpoch && interaction === interactionEpoch &&
      !appState.viewModeEnabled && !gesture && !multiDraft && !textEditor;
    try {
      // Capture original event data before awaiting; Firefox may clear it.
      const transfer = await parseDataTransferEvent(event);
      const data = await parseClipboard(transfer, isPlainPaste);
      if (!stillCurrent()) return;
      if (data.errorMessage) throw Error(data.errorMessage);
      let images = transfer.getFiles().map(item => item.file).filter(file => isSupportedImageFileType(file.type));
      let pastedText = data.text;
      if (!images.length && !isPlainPaste && data.mixedContent) {
        const mixed = await resolvePastedMixedContent(data.mixedContent, false, true);
        if (!stillCurrent()) return;
        images = mixed.files;
        pastedText = mixed.text;
        if (mixed.errorMessage) imageError = mixed.errorMessage;
      }
      if (!isPlainPaste && pastedText && !data.mixedContent) {
        const spreadsheet = tryParseSpreadsheet(pastedText);
        if (spreadsheet.ok) {
          chartDraft = { data: spreadsheet.data, rawText: pastedText, epoch, interaction };
          return;
        }
      }
      if (!images.length) {
        const svg = getPastedSVGFile(pastedText, isPlainPaste);
        if (svg) images.push(svg);
      }
      if (images.length) {
        await insertImageFiles(images, cursor);
        return;
      }
      // Canonical clipboard MIME is supported even when text/plain is absent.
      let elements = data.elements;
      let binary = data.files;
      if (!elements && canonical && !isPlainPaste) {
        const payload = JSON.parse(canonical);
        if (payload?.type === "excalidraw/clipboard" && Array.isArray(payload.elements)) {
          elements = payload.elements;
          binary = payload.files;
        }
      }
      if (elements) {
        const source = durableScene;
        const restored = data.programmaticAPI
          ? convertToExcalidrawElements(elements as ExcalidrawElementSkeleton[])
          : elements;
        const result = insertNativeExternalElements(source, restored, binary ?? {}, at,
          coreController.getAppState(), { retainSeed: isPlainPaste, preserveFrameChildrenOrder: true });
        if (result.ids.length) {
          commitWithSelection(source, result.scene, result.ids);
          setTool("selection");
        }
        return;
      }
      if (!pastedText || canonical) return;
      if (!isPlainPaste && isMaybeMermaidDefinition(pastedText)) {
        const converted = await parseMermaidClipboard(pastedText);
        if (!stillCurrent()) return;
        if (converted) {
          const source = durableScene;
          const result = insertNativeExternalElements(source, converted.elements, converted.files, at, coreController.getAppState());
          if (result.ids.length) {
            commitWithSelection(source, result.scene, result.ids);
            setTool("selection");
            return;
          }
        }
      }
      if (!isPlainPaste) {
        const links = getPastedEmbeddableURLs(pastedText).map(link => resolveNativeEmbed(link));
        // Retain native HTTPS/provider admission; no pasted link activates a frame.
        if (links.length && links.every(link => !!link)) {
          const source = durableScene;
          const state = coreController.getAppState();
          const tx = new DocumentActionTransaction(source.elements, state);
          try {
            const elements: ExcalidrawEmbeddableElement[] = [];
            for (const resolved of links) {
              if (!resolved) continue;
              const previous = elements.at(-1);
              const [x, y] = getGridPoint(previous ? previous.x + previous.width + 20 : cursor.x,
                cursor.y, state.gridModeEnabled ? state.gridSize as NullableGridSize : null);
              elements.push(createPastedEmbeddable(x, y, resolved.link, resolved.data, state));
            }
            insertElementsWithFrameOrder(tx.scene, elements);
            const adopted = tx.adopt("finalize", {
              elements: tx.scene.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
            });
            if (elements.every(el => adopted.some(item => item.id === el.id && !item.isDeleted))) {
              commitWithSelection(source, { ...source, elements: [...adopted] }, elements.map(el => el.id));
              setTool("selection");
            }
          } finally { tx.destroy(); }
          return;
        }
      }
      try {
        const parsed = JSON.parse(pastedText);
        if (typeof parsed?.type === "string" && parsed.type.startsWith("excalidraw")) return;
      } catch { /* ordinary text */ }
      const source = durableScene;
      const state = coreController.getAppState();
      const tx = new DocumentActionTransaction(source.elements, state);
      try {
        const padding = TEXT_VIEWPORT_PADDING;
        const elements = createPastedTextElements(pastedText, isPlainPaste, cursor, state,
          { top: padding, right: padding, bottom: padding, left: padding },
          point => frameAtNativePoint(tx.scene, point, state));
        if (!elements.length) return;
        insertElementsWithFrameOrder(tx.scene, elements);
        const adopted = tx.adopt("finalize", {
          elements: tx.scene.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY,
        });
        commitWithSelection(source, { ...source, elements: [...adopted] }, elements.map(el => el.id));
        setTool("selection");
      } finally { tx.destroy(); }
    } catch (error) {
      if (stillCurrent()) imageError = error instanceof Error ? error.message : t("native.importFailed");
    }
  }

  function dragOver(event: DragEvent) {
    if (event.dataTransfer?.types.includes("Files")) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    }
  }

  async function dropFile(event: DragEvent) {
    if (!event.dataTransfer?.files.length) return;
    event.preventDefault();
    if (appState.viewModeEnabled || gesture || multiDraft || textEditor) return;
    const files = Array.from(event.dataTransfer.files);
    const rect = viewport.getBoundingClientRect();
    const at = { x: (event.clientX - rect.left - pan.x) / zoom,
      y: (event.clientY - rect.top - pan.y) / zoom };
    const shift = event.shiftKey;
    const epoch = documentEpoch;
    const interaction = interactionEpoch;
    const expected = durableScene;
    imageError = "";
    try {
      if (files.length === 1) {
        const dropped = await readNativeDroppedFile(files[0]);
        if (!editorAlive || epoch !== documentEpoch || interaction !== interactionEpoch ||
            appState.viewModeEnabled || gesture || multiDraft || textEditor) return;
        if (dropped.kind === "document") {
          if (shift) {
            const source = durableScene;
            const result = insertNativeExternalElements(source, dropped.scene.elements,
              dropped.scene.files, at, coreController.getAppState(),
              { retainSeed: true, preserveFrameChildrenOrder: true });
            if (!result.ids.length) throw Error(t("native.importFailed"));
            commitWithSelection(source, result.scene, result.ids);
            setTool("selection");
          } else if (!onImportDocument?.(dropped.scene, dropped.file, expected, epoch)) {
            throw Error(t("native.importChanged"));
          }
          return;
        }
        if (dropped.kind === "library") {
          await importLibraryFile(dropped.file);
          return;
        }
        if (dropped.kind === "image") {
          await insertImageFiles([dropped.file], at);
          return;
        }
        throw Error(t("errors.unsupportedFileType"));
      }
      const normalized = await Promise.all(files.map(file => normalizeFile(file)));
      if (!editorAlive || epoch !== documentEpoch || interaction !== interactionEpoch ||
          appState.viewModeEnabled || gesture || multiDraft || textEditor) return;
      const images = normalized.filter(file => isSupportedImageFileType(file.type));
      if (!images.length) throw Error(t("errors.unsupportedFileType"));
      await insertImageFiles(images, at);
    } catch (error) {
      if (editorAlive && epoch === documentEpoch && interaction === interactionEpoch) {
        imageError = error instanceof Error ? error.message : t("native.importFailed");
      }
    }
  }

  async function importLibrary(event: Event) {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (file) await importLibraryFile(file);
  }

  async function importLibraryFile(file: File) {
    if (!onLibraryChange) return;
    const epoch = documentEpoch;
    const interaction = interactionEpoch;
    try {
      const incoming = await loadLibraryFromBlob(file);
      if (!editorAlive || epoch !== documentEpoch || interaction !== interactionEpoch) return;
      const merged = mergeLibraryItems(library, incoming);
      // A repeated ID may refer to a changed version. Keep both versions
      // addressable rather than deleting an existing library item.
      const ids = new Set<string>();
      onLibraryChange(merged.map((item) => {
        const id = ids.has(item.id) ? crypto.randomUUID() : item.id;
        ids.add(id);
        return id === item.id ? item : { ...item, id };
      }));
      libraryError = "";
    } catch (error) {
      libraryError = error instanceof Error ? error.message : t("errors.importLibraryError");
    }
  }

  function exportLibrary() {
    const blob = new Blob([serializeLibraryAsJSON(library)], {
      type: "application/vnd.excalidrawlib+json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "library.excalidrawlib";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function saveSelectionToLibrary() {
    if (!onLibraryChange || gesture || textEditor) return;
    const payload = copyNativeSelection(scene, selectedIds, editorSession);
    if (!payload) {
      libraryError = t("native.librarySelectionUnsupported");
      return;
    }
    const items = (JSON.parse(payload) as { elements: ExcalidrawElement[] }).elements;
    // The original library file format has no embedded image file store.
    if (items.some((element) => element.type === "embeddable" || element.type === "iframe")) {
      libraryError = t(items.some(el => el.type === "embeddable") ? "errors.libraryElementTypeError.embeddable" : "errors.libraryElementTypeError.iframe");
      return;
    }
    if (items.some((element) => element.type === "image" || element.isDeleted)) {
      libraryError = t("native.libraryImagesUnsupported");
      return;
    }
    const item: LibraryItem = {
      id: crypto.randomUUID(),
      status: "unpublished",
      created: Date.now(),
      elements: items.filter(isNonDeletedElement),
    };
    onLibraryChange([item, ...library]);
    libraryError = "";
  }

  function insertLibraryItem(item: LibraryItem) {
    if (appState.viewModeEnabled || gesture || textEditor) return;
    const center = { x: (viewSize.x / 2 - pan.x) / zoom, y: (viewSize.y / 2 - pan.y) / zoom };
    const source = durableScene;
    const result = insertNativeExternalElements(source, item.elements, {}, center, coreController.getAppState());
    if (!result.ids.length) {
      libraryError = t("native.libraryItemUnsupported");
      return;
    }
    commitWithSelection(source, result.scene, result.ids);
    setTool("selection");
    libraryError = "";
    viewport.focus({ preventScroll: true });
  }

  function duplicate() {
    actions.execute("duplicateSelection");
  }

  function layoutSelection(action: NativeLayoutAction) {
    const name: ActionName = action.kind === "distribute"
      ? action.distribution.axis === "x" ? "distributeHorizontally" : "distributeVertically"
      : action.alignment.axis === "x"
        ? action.alignment.position === "start" ? "alignLeft" : action.alignment.position === "end" ? "alignRight" : "alignHorizontallyCentered"
        : action.alignment.position === "start" ? "alignTop" : action.alignment.position === "end" ? "alignBottom" : "alignVerticallyCentered";
    actions.execute(name);
  }

  function moveLayer(direction: NativeLayerMove) {
    actions.execute(({ back: "sendBackward", forward: "bringForward", bottom: "sendToBack", top: "bringToFront" } as const)[direction]);
  }

  function fitView(mode: NativeViewportFit) {
    if (gesture || textEditor) {
      return;
    }
    actions.execute(mode === "all" ? "zoomToFit" : "zoomToFitSelectionInViewport");
  }

  let typographyRequest = 0;
  async function changeTypography(change: NativeTypographyChange) {
    if ((!typographyTargets.length && (selectedIds.length || tool !== "text")) || gesture || textEditor) return;
    const request = ++typographyRequest;
    if (change.key === "fontFamily") {
      const source = durableScene;
      const selection = selectedIds.join("\0");
      const activeTool = tool;
      const epoch = documentEpoch;
      const interaction = interactionEpoch;
      try {
        await Fonts.loadElementsFonts(typographyTargets.map(el => ({ ...el, fontFamily: change.value })));
      } catch {
        if (request === typographyRequest) actionError = t("native.fontFailed");
        return;
      }
      if (!editorAlive || request !== typographyRequest || source !== durableScene || selection !== selectedIds.join("\0") ||
          epoch !== documentEpoch || interaction !== interactionEpoch || activeTool !== tool || gesture || textEditor) return;
      actions.execute("changeFontFamily", { currentItemFontFamily: change.value });
    } else {
      actions.execute(change.key === "fontSize" ? "changeFontSize" : "changeTextAlign", change.value);
    }
  }

  function changeStyle(change: NativeStyleChange) {
    if ((!styleTargets.length && (selectedIds.length || !drawingTools.has(appState.activeTool.type))) || gesture || textEditor) return;
    switch (change.key) {
      case "strokeColor": actions.execute("changeStrokeColor", { color: change.value }); break;
      case "backgroundColor": actions.execute("changeBackgroundColor", { color: change.value }); break;
      case "strokeWidth": actions.execute("changeStrokeWidth", ({ 1: "thin", 2: "medium", 4: "bold" } as const)[change.value]); break;
      case "strokeStyle": actions.execute("changeStrokeStyle", change.value); break;
      case "fillStyle": actions.execute("changeFillStyle", change.value); break;
      case "roughness": actions.execute("changeSloppiness", change.value); break;
      case "roundness": actions.execute("changeRoundness", change.value); break;
      case "opacity": actions.execute("changeOpacity", change.value); break;
      case "startArrowhead": case "endArrowhead":
        actions.execute("changeArrowhead", { position: change.key === "startArrowhead" ? "start" : "end", type: change.value }); break;
    }
  }

  function changeArrowhead(position: "start" | "end", value: string) {
    const type = value === "none" ? null : value as Arrowhead;
    if (ARROWHEAD_CHOICES.includes(type)) actions.execute("changeArrowhead", { position, type });
  }
  function arrowheadValue(position: "start" | "end") {
    if (!selectedIds.length) return getArrowheadForPicker(position === "start" ? appState.currentItemStartArrowhead : appState.currentItemEndArrowhead) ?? "none";
    const value = commonValue(arrowheadTargets, el => getArrowheadForPicker(position === "start" ? el.startArrowhead : el.endArrowhead));
    return value === undefined ? "" : value ?? "none";
  }

  function colorForInput(value: string): string {
    return /^#[0-9a-f]{6}$/i.test(value) ? value : "#1e1e1e";
  }

  function fillForInput(value: string): string {
    return /^#[0-9a-f]{6}$/i.test(value) ? value : "#ffffff";
  }

  function cropSelectedImage() {
    if (gesture || textEditor) return;
    if (appState.croppingElementId) {
      finishCropMode();
      return;
    }
    const element = selectedId ? nativeGraphStyleTargets(scene, [selectedId], editingGroupId)[0] : null;
    if (element?.type !== "image" || !element.fileId || !imageCache.get(element.fileId)) return;
    actions.execute("cropEditor");
    viewport.focus({ preventScroll: true });
  }
  function cropHandleAt(point: Point, pointerType: string) {
    const element = scene.elements.find((item) => item.id === appState.croppingElementId);
    if (!element || element.type !== "image" || !isNonDeletedElement(element) || element.locked || !element.fileId) return null;
    const image = imageCache.get(element.fileId);
    if (!image) return null;
    const elementsMap = new Map(scene.elements.map((item) => [item.id, item])) as ElementsMap;
    const handle = resizeTest(element, elementsMap, appState, point.x, point.y, appState.zoom,
      pointerType === "pen" || pointerType === "touch" ? pointerType : "mouse", currentEditorInterface());
    if (!handle || handle === "rotation") return null;
    const [x, y] = getResizeOffsetXY(handle, [element], elementsMap, point.x, point.y);
    return { element, handle, offset: { x, y }, width: image.naturalWidth, height: image.naturalHeight };
  }

  function resetSelectedCrop() {
    if (!selectedRaster || !selectedId || gesture || textEditor) {
      return;
    }
    const next = resetNativeImageCrop(scene, selectedId, editorSession);
    if (next !== scene) {
      commit(scene, next);
    }
  }

  function flipSelectedImage(axis: "horizontal" | "vertical") {
    if (!selectedId || !selectedRaster || gesture || textEditor) {
      return;
    }
    actions.execute(axis === "horizontal" ? "flipHorizontal" : "flipVertical");
  }

  function repairImportedBindings() {
    if (gesture || textEditor || !recoverableLinks) return;
    const inside = repairNativeImportedBindings(scene);
    const next = repairNativeImportedOrbitBindings(inside);
    if (next !== scene) commit(scene, next);
  }

  function wrapSelectedInFrame() { actions.execute("wrapSelectionInFrame"); }
  function removeSelectedFrame() { actions.execute("deleteSelectedElements", { withFrameChildren: false }); }

  function groupSelected() { actions.execute("group"); }
  function ungroupSelected() { actions.execute("ungroup"); }

  // Grid is an editor preference, not an element-history operation.
  function preserveGridPreferences(document: SceneFile): SceneFile {
    if (collaborative || (document.appState.gridModeEnabled === appState.gridModeEnabled && document.appState.objectsSnapModeEnabled === appState.objectsSnapModeEnabled && document.appState.gridStep === appState.gridStep && document.appState.isMidpointSnappingEnabled === appState.isMidpointSnappingEnabled)) return document;
    const next = { ...document, appState: { ...document.appState, gridModeEnabled: appState.gridModeEnabled, objectsSnapModeEnabled: appState.objectsSnapModeEnabled, gridStep: appState.gridStep, isMidpointSnappingEnabled: appState.isMidpointSnappingEnabled } };
    editorSession.replaceDocument(next);
    return next;
  }

  function applyHistory(direction: "undo" | "redo") {
    if (gesture || multiDraft || textEditor || statsDrag || embedDraft || linkPicker) return;
    if (direction === "undo" ? !editorSession.canUndo : !editorSession.canRedo) return;
    actions.resetWrap();
    closeLinkEditor();
    finishCropMode();
    activeEmbed = null;
    const next = preserveGridPreferences(editorSession[direction](durableScene));
    const state = coreController.getAppState();
    const ids = Object.keys(state.selectedElementIds).filter(id => state.selectedElementIds[id] &&
      next.elements.some(el => el.id === id && !el.isDeleted && !el.locked && !isBoundToContainer(el)));
    coreController.setSelection(ids, state.editingGroupId);
    const linear = state.selectedLinearElement;
    if (linear) {
      const element = next.elements.find(el => el.id === linear.elementId);
      if (!element || !ids.includes(element.id) || !canEditLinearInDocument(next, element)) {
        coreController.setAppState({ selectedLinearElement: null });
      } else {
        const points = (linear.selectedPointsIndices ?? []).filter(i => canDragCoreLinearIndices(element, [i]));
        coreController.setAppState({ selectedLinearElement: { ...linear, selectedPointsIndices: points.length ? points : null } });
      }
    }
    coreController.setAppState({ lockedMultiSelections: lockedGroups(next) });
    editorSession.replaceDocument(next);
    onChange(next);
    onCommit?.(next);
    refreshHistory();
  }

  function undo() { applyHistory("undo"); }
  function redo() { applyHistory("redo"); }

  async function beginText(
    at: Point,
    existing?: ExcalidrawElement,
    boxId: string | null = null,
    endpoint?: NativeEndpointTextDraft,
    draft?: NativeTextDraft,
    caretPoint?: Point,
  ) {
    if (
      existing &&
      (existing.type !== "text" ||
        (existing.containerId !== null &&
          existing.containerId !== boxId) ||
        existing.locked ||
        existing.isDeleted ||
        (!boxId && !canEditNativeStandaloneText(editorSession.document, existing)))
    ) {
      return;
    }
    if (textEditor) {
      finishText();
    }
    const owner = boxId ? editorSession.document.elements.find(el => el.id === boxId && !el.isDeleted) : null;
    if (boxId) {
      const target = owner ? nativeCaptionTarget(editorSession.document, owner) : undefined;
      if (target === undefined || (target?.id ?? null) !== (existing?.id ?? null)) return;
    }
    textEditor = {
      id: existing?.id ?? null,
      boxId,
      endpoint,
      draft: !existing && !boxId && !endpoint ? draft ?? beginNativeFreeText(at, appState, null) : undefined,
      epoch: documentEpoch,
      interaction: interactionEpoch,
      sourceVersion: existing?.version ?? null,
      sourceNonce: existing?.versionNonce ?? null,
      ownerVersion: owner?.version ?? null,
      ownerNonce: owner?.versionNonce ?? null,
      angle: existing?.angle ?? (owner?.type === "arrow" ? 0 : owner?.angle ?? 0),
      at: boxId ? at : existing ? { x: existing.x, y: existing.y } : at,
      value:
        existing?.type === "text"
          ? (existing.originalText ?? existing.text)
          : "",
      width: owner ? Math.max(40, getBoundTextMaxWidth(owner, existing?.type === "text" ? existing : null))
        : existing?.type === "text" && !existing.autoResize ? existing.width : null,
      fontSize: endpoint?.seed.fontSize ?? draft?.seed.fontSize ?? (existing?.type === "text" ? existing.fontSize : appState.currentItemFontSize),
      fontFamily: endpoint?.seed.fontFamily ?? draft?.seed.fontFamily ?? (existing?.type === "text" ? existing.fontFamily : appState.currentItemFontFamily),
      lineHeight: endpoint?.seed.lineHeight ?? draft?.seed.lineHeight ?? (existing?.type === "text" ? existing.lineHeight : getLineHeight(appState.currentItemFontFamily)),
      textAlign: endpoint?.seed.textAlign ?? draft?.seed.textAlign ?? (existing?.type === "text" ? existing.textAlign : boxId ? "center" : appState.currentItemTextAlign),
      strokeColor: existing?.strokeColor ?? endpoint?.seed.strokeColor ?? draft?.seed.strokeColor ?? owner?.strokeColor ?? appState.currentItemStrokeColor,
      opacity: existing?.opacity ?? endpoint?.seed.opacity ?? draft?.seed.opacity ?? owner?.opacity ?? appState.currentItemOpacity,
    };
    const session = textEditor;
    await tick();
    if (textEditor !== session) return;
    textInput?.focus({ preventScroll: true });
    const layout = nativeCaretLayout();
    if (textInput && layout && caretPoint && standaloneTextLayout) {
      const index = getTextCaretIndexAtScenePoint(layout, session.value, caretPoint, !standaloneTextLayout.autoResize, textInput.ownerDocument);
      if (index !== null) textInput.setSelectionRange(index, index);
      else textInput.select();
    } else textInput?.select();
    void followNativeCaret();
  }

  function finishText() {
    const editor = textEditor;
    if (!editor) {
      return;
    }
    const stagedCaption = editor.boxId ? captionPreview : null;
    const stagedStandalone = boundStandalonePreview;
    textEditor = null;
    const value = editor.value;
    if (editor.epoch !== documentEpoch || editor.interaction !== interactionEpoch || appState.viewModeEnabled) return;
    const source = editor.id ? durableScene.elements.find(el => el.id === editor.id && !el.isDeleted && !el.locked) : null;
    if (editor.id && (!source || source.version !== editor.sourceVersion || source.versionNonce !== editor.sourceNonce)) return;
    if (editor.endpoint) {
      const next = commitNativeEndpointText(durableScene, $state.snapshot(editor.endpoint) as NativeEndpointTextDraft, value, coreController.getAppState(), textWrapWidth, editor.wrappedBase);
      if (next !== durableScene) commitWithSelection(durableScene, next, [editor.endpoint.seed.id]);
    } else if (editor.boxId) {
      const owner = durableScene.elements.find(el => el.id === editor.boxId && !el.isDeleted && !el.locked);
      if (!owner || owner.version !== editor.ownerVersion || owner.versionNonce !== editor.ownerNonce) return;
      const next = stagedCaption?.source === durableScene && stagedCaption.value === value
        ? stagedCaption.document : editNativeCaption(durableScene, editor.boxId, value, coreController.getAppState());
      if (next !== durableScene) commit(durableScene, next);
      setSelectedIds(coreController.getSelectionUnit(editor.boxId, editingGroupId));
    } else if (!value.trim()) {
      if (editor.id) {
        const next = deleteNativeStandaloneText(durableScene, editor.id);
        if (next !== durableScene) commitWithSelection(durableScene, next, []);
      }
    } else if (editor.id) {
      const existing = scene.elements.find((element) => element.id === editor.id);
      if (
        existing && canEditNativeStandaloneText(durableScene, existing) &&
        (value !== (existing.originalText ?? existing.text) || (existing.autoResize && !!editor.wrappedBase))
      ) {
        const next = stagedStandalone?.source === durableScene && stagedStandalone.value === value
          ? stagedStandalone.document : replaceText(durableScene, editor.id, value, textWrapWidth, editor.wrappedBase);
        if (next !== durableScene) commit(durableScene, next);
        setSelectedIds(coreController.getSelectionUnit(editor.id, editingGroupId));
      }
    } else {
      const draft = editor.draft ? $state.snapshot(editor.draft) as NativeTextDraft : beginNativeFreeText(editor.at, coreController.getAppState(), null);
      const element = layoutNativeTextDraft(durableScene, draft.seed, value, textWrapWidth, editor.wrappedBase);
      if (!element) return;
      const next = insertNativeCreatedElement(durableScene, element, coreController.getAppState(), { start: draft.start });
      if (next !== durableScene) commitWithSelection(durableScene, next, [element.id], tool === "autoshape" || appState.activeTool.locked ? [] : [element.id]);
    }
    if (tool === "autoshape") setSelectedIds([]);
    else finishDrawing();
  }

  function textKeyDown(event: KeyboardEvent) {
    event.stopPropagation();
    // IME candidate selection must never submit the document or insert tabs.
    if (event.isComposing || event.keyCode === 229 || !textEditor) return;
    const cmd = event.ctrlKey || event.metaKey;
    if (event.key === "Escape" || (event.key === "Enter" && cmd)) {
      event.preventDefault();
      finishText();
      viewport?.focus({ preventScroll: true });
    } else if (event.key === "Tab" || (cmd && (event.code === "BracketLeft" || event.code === "BracketRight"))) {
      event.preventDefault();
      const input = event.currentTarget as HTMLTextAreaElement;
      const next = changeTextIndentation(input, event.shiftKey || event.code === "BracketLeft");
      textEditor.value = next.value;
      latchNativeTextWrap();
      input.value = next.value;
      input.setSelectionRange(next.selectionStart, next.selectionEnd);
      void followNativeCaret();
    } else if (cmd && !event.altKey && event.key.toLowerCase() === "s") {
      event.preventDefault();
      finishText();
      onSaveDocument?.(coreController.getAppState().name ?? undefined, event.shiftKey);
      viewport?.focus({ preventScroll: true });
    }
  }

  async function beginCaption(owner: ExcalidrawElement, caretPoint?: Point) {
    const label = nativeCaptionTarget(durableScene, owner);
    if (label === undefined) return;
    const map = new Map(durableScene.elements.filter(isNonDeletedElement).map(el => [el.id, el])) as ElementsMap;
    const positioned = label ? getTextElementWithAccuratePosition(label, map) : null;
    const width = Math.max(40, getBoundTextMaxWidth(owner, label));
    const at = positioned ? { x: positioned.x, y: positioned.y }
      : { x: owner.x + (owner.width - width) / 2, y: owner.y + owner.height / 2 - appState.currentItemFontSize / 2 };
    await beginText(at, label ?? undefined, owner.id, undefined, undefined, label ? caretPoint : undefined);
  }

  function doubleClick(event: MouseEvent) {
    if (multiDraft) { event.preventDefault(); finishMultiDraft(); return; }
    if (performance.now() - multiFinishedAt < 400) return;
    if (embedDraft || linkPicker) return;
    if (appState.viewModeEnabled) {
      const hit = pickElement(scene.elements, getPoint(event), 8 / zoom);
      if (hit?.type === "embeddable") activateEmbed(hit);
      return;
    }
    if (tool === "autoshape") {
      const at = getPoint(event);
      const hit = event.altKey ? null : pickElement(scene.elements, at, 8 / zoom);
      if (!hit) void beginText(at);
      else if (canEditNativeStandaloneText(durableScene, hit)) void beginText({ x: hit.x, y: hit.y }, hit, null, undefined, undefined, at);
      else if (!hit.locked) void beginCaption(hit, at);
      return;
    }
    if (tool !== "selection") return;
    if (appState.croppingElementId) {
      const crop = cropHandleAt(getPoint(event), "mouse");
      if (crop) {
        const next = applyNativeCropGesture(scene, crop.element.id, { kind: "uncrop", handle: crop.handle, mirrored: event.altKey }, crop, editorSession);
        if (next !== scene) commit(scene, next);
      }
      return;
    }
    const hit = pickElement(scene.elements, getPoint(event), 8 / zoom);
    if (!hit) {
      return;
    }
    const nextGroupId = coreController.enterGroupForElement(hit.id);
    if (nextGroupId) {
      setEditingGroupId(nextGroupId);
      setSelectedIds(coreController.getSelectionUnit(hit.id, nextGroupId));
      return;
    }
    if (hit.type === "embeddable" && canActivateNativeEmbed(durableScene, hit)) {
      const unit = coreController.getSelectionUnit(hit.id, editingGroupId);
      if (unit.length !== 1 || unit[0] !== hit.id) return;
      setSelectedIds(unit);
      if (resolveNativeEmbed(hit.link)) activateEmbed(hit);
      else if (canEditNativeEmbed(durableScene, hit)) openEmbedEditor(hit, true);
      return;
    }
    if (hit.type === "image") {
      setSelectedIds([hit.id]);
      const element = nativeGraphStyleTargets(scene, [hit.id], editingGroupId)[0];
      if (element?.type === "image" && element.fileId && imageCache.get(element.fileId)) {
        coreController.setAppState({ croppingElementId: element.id, isCropping: false });
      }
      return;
    }
    if (canEditLinearInDocument(scene, hit) && (hit.type === "line" || event.ctrlKey || event.metaKey)) {
      setSelectedIds([hit.id]);
      actions.execute("toggleLinearEditor");
      return;
    }
    if (canEditNativeStandaloneText(durableScene, hit)) {
      void beginText({ x: hit.x, y: hit.y }, hit, null, undefined, undefined, getPoint(event));
      return;
    }
    void beginCaption(hit, getPoint(event));
  }

  function getPoint(event: Pick<PointerEvent, "clientX" | "clientY">): Point {
    const rect = viewport.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - pan.x) / zoom,
      y: (event.clientY - rect.top - pan.y) / zoom,
    };
  }

  function getScreenPoint(event: Pick<MouseEvent, "clientX" | "clientY">): Point {
    const rect = viewport.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  const renderedImageSources = new WeakMap<ExcalidrawElement, HTMLImageElement | null>();

  let loadedFontSignature = "";
  let fontLoadSequence = 0;
  $effect(() => {
    const texts = durableScene.elements.filter((element): element is ExcalidrawTextElement =>
      element.type === "text" && !element.isDeleted);
    const signature = JSON.stringify(texts.map((element) => [element.fontFamily, element.text]));
    if (signature === loadedFontSignature) return;
    loadedFontSignature = signature;
    const sequence = ++fontLoadSequence;
    const prewarm = createText({ x: 0, y: 0 }, "Excalidraw");
    void Fonts.loadElementsFonts([...texts, prewarm]).then(() => {
      if (!editorAlive || sequence !== fontLoadSequence) return;
      for (const element of scene.elements) {
        if (element.type === "text") charWidth.clearCache(getFontString(element));
        ShapeCache.delete(element);
        elementWithCanvasCache.delete(element);
      }
      invalidateStatic();
    }).catch(() => undefined);
  });

  let lastPointerMoveEvent: PointerEvent | null = null;
  let lastPointerMoveCoords: Point | null = null;
  const userAgent = createUserAgentDescriptor(navigator.userAgent);
  const desktopUIMode = loadDesktopUIModePreference() ?? "full";
  function currentEditorInterface(): EditorInterface {
    const { x: w, y: h } = viewSize;
    return {
      formFactor: getFormFactor(w, h), desktopUIMode, userAgent,
      isTouchScreen: navigator.maxTouchPoints > 0,
      canFitSidebar: w >= MQ_RIGHT_SIDEBAR_MIN_WIDTH, isLandscape: w > h,
    };
  }
  let frameRequest: number | null = null;
  let staticInvalidation = 0;
  let staticKey: readonly unknown[] | null = null;
  let roughCanvas: ReturnType<typeof rough.canvas> | null = null;
  let mapElements: readonly ExcalidrawElement[] | null = null;
  let mapPreview: ExcalidrawElement | null = null;
  let mapEditingTextId: string | null = null;
  let visibilityKey: readonly unknown[] | null = null;
  let renderableMap = new Map() as StaticSceneRenderConfig["elementsMap"];
  const sameRenderKey = (previous: readonly unknown[] | null, next: readonly unknown[]) =>
    previous !== null && previous.length === next.length && next.every((value, i) => Object.is(value, previous[i]));
  let visibleElements: StaticSceneRenderConfig["visibleElements"] = [];
  let allElementsMap = new Map() as StaticSceneRenderConfig["allElementsMap"];

  function invalidateStatic() {
    staticInvalidation++;
    redraw();
  }
  function redraw() {
    if (!editorAlive || frameRequest !== null) return;
    frameRequest = requestAnimationFrame(() => {
      frameRequest = null;
      if (editorAlive) paint();
    });
  }
  function paint() {
    if (!canvas || !overlayCanvas || viewSize.x <= 0 || viewSize.y <= 0) {
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    const w = viewSize.x;
    const h = viewSize.y;
    const ctx = overlayCanvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const pixelWidth = Math.round(w * dpr);
    const pixelHeight = Math.round(h * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      staticKey = null;
    }
    if (overlayCanvas.width !== pixelWidth || overlayCanvas.height !== pixelHeight) {
      overlayCanvas.width = pixelWidth;
      overlayCanvas.height = pixelHeight;
    }
    const staged = stagedArrow && stagedArrow.raw === preview && stagedArrow.source.elements === scene.elements
      ? stagedArrow.document : null;
    const textStage = captionPreview?.source === durableScene ? captionPreview.document
      : boundStandalonePreview?.source === durableScene ? boundStandalonePreview.document : null;
    const renderElements = textStage?.elements ?? staged?.elements ?? scene.elements;
    const rawPreview = staged || textStage ? null : preview;
    const editingTextId = captionPreview?.hiddenId ?? textEditor?.id ?? null;
    const elementsChanged = mapElements !== renderElements || mapPreview !== rawPreview;
    if (elementsChanged) {
      mapElements = renderElements;
      mapPreview = rawPreview;
      const all = [...renderElements, ...(rawPreview ? [rawPreview] : [])].filter(isNonDeletedElement);
      allElementsMap = new Map(all.map(element => [element.id, element])) as StaticSceneRenderConfig["allElementsMap"];
    }
    if (elementsChanged || mapEditingTextId !== editingTextId) {
      mapEditingTextId = editingTextId;
      const editing = editingTextId ? allElementsMap.get(editingTextId) : null;
      renderableMap = getRenderableElementsMap({
        elements: [...allElementsMap.values()],
        editingTextElement: editing?.type === "text" ? editing : null,
        // The native draft is in this canvas, not React's separate new-element canvas.
        newElement: null,
      }).elementsMap;
    }
    const selectedElements = selectedIds.flatMap(id => {
      const element = allElementsMap.get(id);
      return element ? [element] : [];
    });
    const target = appState.selectedElementsAreBeingDragged ? appState.frameToHighlight : null;
    const nextVisibilityKey = [renderableMap, appState.zoom, appState.scrollX, appState.scrollY,
      appState.offsetLeft, appState.offsetTop, w, h, target, target ? appState.selectedElementIds : null];
    if (!sameRenderKey(visibilityKey, nextVisibilityKey)) {
      try {
        visibleElements = getVisibleCanvasElements({ ...appState, width: w, height: h, elementsMap: renderableMap });
        if (target && getCommonFrameId(selectedElements) !== target.id) {
          visibleElements = sortSelectedElementsIntoHighlightedFrame({ visibleElements, selectedElements, frameToHighlight: target });
        }
      } catch {
        // Imported malformed geometry must not blank otherwise renderable data.
        visibleElements = [...renderableMap.values()];
      }
      visibilityKey = nextVisibilityKey;
    }
    const staticState = getStaticCanvasAppState(appState);
    const nextKey = [renderableMap, allElementsMap, visibleElements, scene.files,
      ...Object.values(staticState), appState.gridModeEnabled, theme, pixelWidth, pixelHeight, dpr, staticInvalidation];
    if (!sameRenderKey(staticKey, nextKey)) {
      const renderImages: StaticSceneRenderConfig["renderConfig"]["imageCache"] = new Map();
      for (const element of visibleElements) {
        if (element.type !== "image" || !element.fileId) continue;
        const file = nativeImageSource(scene, element);
        const decoded = file ? imageCache.get(file.id) : null;
        // Original canvas bitmaps are cached by element identity. Image decoding
        // changes pixels without changing the document or its element revisions.
        if (renderedImageSources.get(element) !== decoded) {
          elementWithCanvasCache.delete(element);
          renderedImageSources.set(element, decoded);
        }
        if (decoded && file) {
          renderImages.set(element.fileId, { image: decoded, mimeType: file.mimeType });
        }
      }

      // The original static renderer owns backgrounds, grids, shape caches,
      // frame clipping/opacity, bound text order, arrow-label holes and images.
      // Svelte draws only its interaction overlays afterwards.
      renderStaticScene({
        canvas,
        rc: roughCanvas ??= rough.canvas(canvas),
        elementsMap: renderableMap,
        allElementsMap,
        visibleElements,
        scale: dpr,
        appState: staticState,
        renderConfig: {
          canvasBackgroundColor: appState.viewBackgroundColor,
          scale: dpr,
          imageCache: renderImages,
          renderGrid: appState.gridModeEnabled,
          isExporting: false,
          embedsValidationStatus: new Map(),
          elementsPendingErasure: new Set(),
          pendingFlowchartNodes: null,
          theme,
        },
      });
      staticKey = nextKey;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pixelWidth, pixelHeight);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * pan.x, dpr * pan.y);
    const snappedState = snapScrollToDevicePixels(appState, dpr);
    const overlayState = { ...snappedState, scrollX: 0, scrollY: 0 };
    const remoteConfig: InteractiveCanvasRenderConfig = {
      remoteSelectedElementIds: new Map(),
      remotePointerViewportCoords: new Map(),
      remotePointerUserStates: new Map(),
      remotePointerUsernames: new Map(),
      remotePointerButton: new Map(),
      selectionColor: "#6965db",
      renderLocalTransformHandles: !appState.viewModeEnabled && !textEditor && !appState.editingTextElement && !!nativeGraphSelection(scene, selectedIds, editingGroupId),
      lastViewportPosition: { x: 0, y: 0 },
    };
    for (const cursor of roomCursors) {
      if (!Number.isFinite(cursor.pointer?.x) || !Number.isFinite(cursor.pointer?.y)) continue;
      remoteConfig.remotePointerViewportCoords.set(cursor.socketId, {
        x: cursor.pointer.x * zoom + pan.x + appState.offsetLeft,
        y: cursor.pointer.y * zoom + pan.y + appState.offsetTop,
      });
      remoteConfig.remotePointerUsernames.set(cursor.socketId, cursor.username?.slice(0, 64) ?? "");
      remoteConfig.remotePointerButton.set(cursor.socketId, cursor.button);
      for (const [id, selected] of Object.entries(cursor.selectedElementIds ?? {})) {
        if (!selected) continue;
        const clients = remoteConfig.remoteSelectedElementIds.get(id) ?? [];
        clients.push(cursor.socketId);
        remoteConfig.remoteSelectedElementIds.set(id, clients);
      }
    }
    const editorInterface = currentEditorInterface();
    const linearTarget = selectedElements.length === 1 ? selectedElements[0] : null;
    const linearState = appState.selectedLinearElement ??
      (tool === "selection" && selectedId && !appState.viewModeEnabled && linearTarget &&
        (canEditLinearInDocument(scene, linearTarget) || canEditCoreElbowGraph(scene.elements, linearTarget)) &&
        linearTarget.points[0]?.[0] === 0 && linearTarget.points[0]?.[1] === 0
        ? nativeFocusEditor(scene, selectedId) ?? new LinearElementEditor(linearTarget, allElementsMap) : null);
    const interactiveState = { ...appState, snapLines, suggestedBinding: bindingFeedback,
      selectedLinearElement: linearState ? { ...linearState,
        hoveredFocusPointBinding: focusHover, draggedFocusPointBinding: gesture?.focus?.end ?? null } : null,
      isBindingEnabled: appState.bindingPreference !== "disabled" && (bindingFeedback ? true : appState.isBindingEnabled) };
    renderInteractiveScene({
      app: { state: interactiveState, bindModeHandler: null, lastPointerMoveEvent, lastPointerMoveCoords },
      canvas: overlayCanvas,
      elementsMap: renderableMap,
      visibleElements,
      selectedElements,
      allElementsMap,
      scale: dpr,
      appState: interactiveState,
      renderConfig: remoteConfig,
      editorInterface,
      callback: () => undefined,
      deltaTime: 0,
    });
    // The original interactive renderer draws selection boxes, resize handles,
    // linear vertices, midpoint handles, and crop controls for both hosts.
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom,
      dpr * zoom * snappedState.scrollX, dpr * zoom * snappedState.scrollY);
    if (autoShapeTrail.length > 1) {
      ctx.save();
      ctx.strokeStyle = theme === "dark" ? "rgba(255,255,255,.25)" : "rgba(0,0,0,.25)";
      ctx.lineWidth = Math.max(1.25, Math.min(4, getStrokeWidthByKey("line", appState.currentItemStrokeWidthKey) * .65 * zoom)) / zoom;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath(); ctx.moveTo(autoShapeTrail[0].x, autoShapeTrail[0].y);
      for (const p of autoShapeTrail.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.stroke(); ctx.restore();
    }
    if (laserOutline.length > 2) {
      ctx.save();
      ctx.fillStyle = theme === "dark" ? "#ff8585" : "#eb3d54";
      ctx.beginPath();
      ctx.moveTo(laserOutline[0].x, laserOutline[0].y);
      for (const p of laserOutline.slice(1)) ctx.lineTo(p.x, p.y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    if (lassoPoints.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(lassoPoints[0].x, lassoPoints[0].y);
      for (const p of lassoPoints.slice(1)) ctx.lineTo(p.x, p.y);
      if (lassoPoints.length > 2) ctx.closePath();
      ctx.fillStyle = "rgba(105, 101, 219, 0.06)";
      ctx.strokeStyle = "#6965db";
      ctx.lineWidth = 1.5 / zoom;
      ctx.setLineDash([5 / zoom, 3 / zoom]);
      if (lassoPoints.length > 2) ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    if (marquee) {
      renderSelectionElement(rectangleBetween(marquee.start, marquee.end), ctx, overlayState, remoteConfig.selectionColor);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  $effect(() => {
    // Re-render only when native document/view state changes.
    scene;
    theme;
    appState;
    roomCursors;
    preview;
    stagedArrow;
    bindingFeedback;
    focusHover;
    textEditor?.id;
    captionPreview;
    boundStandalonePreview;
    selectedIds;
    marquee;
    lassoPoints;
    autoShapeTrail;
    laserOutline;
    zoom;
    pan;
    viewSize;
    redraw();
  });

  function eraseAt(point: Point) {
    const g = gesture;
    if (!g || g.action !== "erase" || editingGroupId) return;
    const hits = nativeEraserHit(g.original, point, 8 / zoom);
    if (!hits.length || hits.every((id) => g.ids.includes(id))) return;
    const ids = [...new Set([...g.ids, ...hits])];
    const next = eraseNativeHits(g.original, ids, editorSession);
    if (next === g.original) return;
    g.ids = ids;
    g.changed = true;
    g.latest = next;
    onChange(next);
  }

  const touchPoints = new Map<number, Point>();
  let multiTouch = false;
  let pinch: { distance: number; center: Point; state: ReturnType<typeof coreController.getAppState> } | null = null;

  function beginPinch() {
    const [a, b] = [...touchPoints.values()];
    if (!a || !b) { pinch = null; return; }
    pinch = {
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      state: { ...coreController.getAppState(), offsetLeft: 0, offsetTop: 0 },
    };
  }

  function trackTouchDown(event: PointerEvent): boolean {
    if (event.pointerType !== "touch" || textEditor) return false;
    // Do not turn a pen/mouse gesture into a touch gesture because of a palm.
    if (gesture && !touchPoints.has(gesture.pointerId)) return true;
    touchPoints.set(event.pointerId, getScreenPoint(event));
    if (touchPoints.size < 2 && !multiTouch) {
      viewport.setPointerCapture(event.pointerId);
      return false;
    }
    event.preventDefault();
    if (!multiTouch) {
      if (gesture) publishRoomCursor(event, "up");
      cancelActiveGesture();
      multiTouch = true;
    }
    // Cancelling the single-pointer gesture releases its capture. Both
    // fingers must be captured again before the pinch starts.
    for (const id of touchPoints.keys()) {
      if (!viewport.hasPointerCapture(id)) viewport.setPointerCapture(id);
    }
    beginPinch();
    return true;
  }

  function trackTouchMove(event: PointerEvent): boolean {
    if (event.pointerType !== "touch" || !touchPoints.has(event.pointerId)) return false;
    touchPoints.set(event.pointerId, getScreenPoint(event));
    if (!multiTouch) return false;
    const [a, b] = [...touchPoints.values()];
    if (!pinch || !a || !b) return true;
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const nextZoom = tool === "freedraw" && appState.penMode ? pinch.state.zoom.value : Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, pinch.state.zoom.value * distance / pinch.distance));
    const next = getViewportForZoomWithScrollConstraints({
      viewportX: pinch.center.x,
      viewportY: pinch.center.y,
      nextZoom: nextZoom as typeof pinch.state.zoom.value,
    }, pinch.state);
    coreController.setViewport(next.zoom.value, {
      x: next.scrollX * next.zoom.value + center.x - pinch.center.x,
      y: next.scrollY * next.zoom.value + center.y - pinch.center.y,
    });
    return true;
  }

  function trackTouchEnd(event: PointerEvent): boolean {
    if (event.pointerType !== "touch" || !touchPoints.delete(event.pointerId)) return false;
    if (!multiTouch) {
      if (gesture?.pointerId !== event.pointerId && viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
      return false;
    }
    if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
    if (!touchPoints.size) multiTouch = false;
    beginPinch();
    return true;
  }

  function pointerDown(event: PointerEvent) {
    if (statsDrag || helpOpen) return;
    if (linkPicker) { if (event.button === 0) { event.preventDefault(); pickLinkTarget(getPoint(event)); } return; }
    if (event.pointerType === "pen" && !appState.penDetected) {
      coreController.setAppState({ penDetected: true, penMode: true, currentItemStrokeVariability: "variable" });
    }
    if (followedId && (event.button === 0 || event.button === 1)) onUnfollow?.();
    if (trackTouchDown(event) || multiTouch) return;
    if (event.pointerType === "touch" && appState.penMode && !["selection", "lasso", "text", "hand"].includes(tool)) return;
    if (gesture || textEditor || (event.button !== 0 && event.button !== 1)) {
      return;
    }
    viewport.focus({ preventScroll: true });
    let start = getPoint(event);
    if (paletteOpen || exportOpen || embedDraft) return;
    // View mode is read-only, not navigation-disabled. Temporary pan never
    // changes the selected tool, or starts a document mutation.
    if (spacePan || event.button === 1 || tool === "hand" || appState.viewModeEnabled) {
      event.preventDefault();
      viewport.setPointerCapture(event.pointerId);
      gesture = {
        pointerId: event.pointerId, action: "pan", start, original: scene, latest: scene,
        initialPan: { ...pan }, initialZoom: zoom, panAnchor: { screen: getScreenPoint(event), pan: { ...pan } },
        id: null, ids: [], handle: null, endpoint: null, pointIndex: null,
        initialSelection: [...selectedIds], draft: null, changed: false, points: [start], pressures: [],
      };
      return;
    }
    if (tool === "bucketfill" && event.button === 0 && event.altKey) {
      event.preventDefault();
      bucketPickerActive = true;
      viewport.setPointerCapture(event.pointerId);
      gesture = {
        pointerId: event.pointerId, action: "bucket-pick", start, original: durableScene, latest: durableScene,
        initialPan: { ...pan }, id: null, ids: [], handle: null, endpoint: null, pointIndex: null,
        initialSelection: [...selectedIds], draft: null, changed: false, points: [start], pressures: [],
      };
      previewBucketColor(event);
      return;
    }
    activeEmbed = null;
    clearSnapping();
    if (multiDraft && event.button === 0) {
      if (multiDraft.original !== durableScene) { cancelMultiDraft(); return; }
      viewport.setPointerCapture(event.pointerId);
      gesture = {
        pointerId: event.pointerId, action: "multi", start, original: scene, latest: scene,
        initialPan: { ...pan }, id: null, ids: [], handle: null, endpoint: null, pointIndex: null,
        initialSelection: [...selectedIds], draft: null, changed: false, points: [start], pressures: [],
      };
      return;
    }
    if (tool === "selection" && event.button === 0 && appState.croppingElementId) {
      const crop = cropHandleAt(start, event.pointerType);
      if (crop) {
        viewport.setPointerCapture(event.pointerId);
        gesture = {
          pointerId: event.pointerId, action: "crop", start, original: scene, latest: scene,
          initialPan: { ...pan }, id: crop.element.id, ids: [crop.element.id], handle: null,
          crop, endpoint: null, pointIndex: null, initialSelection: [...selectedIds],
          draft: null, changed: false, points: [start], pressures: [],
        };
        return;
      }
      const hit = pickElement(scene.elements, start, 8 / zoom);
      if (hit && hit.id === appState.croppingElementId) {
        const image = hit.type === "image" && hit.fileId ? imageCache.get(hit.fileId) : null;
        if (hit.type === "image" && hit.crop && image) {
          viewport.setPointerCapture(event.pointerId);
          gesture = {
            pointerId: event.pointerId, action: "crop-move", start, original: scene, latest: scene,
            initialPan: { ...pan }, id: hit.id, ids: [hit.id], handle: null,
            cropPan: { width: image.naturalWidth, height: image.naturalHeight, lastOffset: { x: 0, y: 0 } },
            endpoint: null, pointIndex: null, initialSelection: [...selectedIds],
            draft: null, changed: false, points: [start], pressures: [],
          };
        }
        return;
      }
      finishCropMode();
    }
    const lineEditor = appState.selectedLinearElement;
    if (tool === "selection" && event.button === 0 && !event.shiftKey && selectedId && bindingEnabled(event)) {
      const selected = scene.elements.find(el => el.id === selectedId);
      const hit = selected && pickLinearPoint(selected, start, 9 / zoom, scene) === null
        ? nativeFocusPointHit(scene, selectedId, start, { ...appState, isBindingEnabled: true }) : null;
      if (hit) {
        event.preventDefault();
        viewport.setPointerCapture(event.pointerId);
        focusHover = hit.end;
        gesture = {
          pointerId: event.pointerId, action: "focus", start, original: scene, latest: scene,
          initialPan: { ...pan }, id: selectedId, ids: [selectedId], handle: null,
          endpoint: null, focus: hit, pointIndex: null, priorLinearSelection: lineEditor,
          initialSelection: [...selectedIds], draft: null, changed: false, points: [start], pressures: [],
        };
        return;
      }
    }
    if (tool === "selection" && event.button === 0 && selectedId && !event.shiftKey && !event.altKey) {
      const selected = scene.elements.find(el => el.id === selectedId);
      if (selected?.type === "arrow" &&
          !pickCoreElbowEndpoint(scene, selected, start, 9 / zoom) &&
          pickLinearPoint(selected, start, 9 / zoom, scene) === null &&
          pickCoreElbowSegment(scene, selected, start, 9 / zoom, appState) === null &&
          pickNativeOrdinaryMidpoint(scene, selected, start, appState) === null) {
        const offset = nativeArrowLabelGrab(scene, selectedId, start, appState);
        if (offset) {
          event.preventDefault();
          viewport.setPointerCapture(event.pointerId);
          gesture = {
            pointerId: event.pointerId, action: "label-drag", start, original: scene, latest: scene,
            initialPan: { ...pan }, id: selectedId, ids: [selectedId], handle: null,
            endpoint: null, pointIndex: null, labelOffset: offset, priorLinearSelection: lineEditor,
            initialSelection: [...selectedIds], draft: null, changed: false, points: [start], pressures: [],
          };
          return;
        }
      }
    }
    if (tool === "selection" && event.button === 0 && lineEditor?.isEditing) {
      const el = scene.elements.find(item => item.id === lineEditor.elementId);
      if (el && canEditLinearInDocument(scene, el)) {
        const index = pickLinearPoint(el, start, 9 / zoom, scene);
        if (index !== null && !event.altKey) {
          const indices = (lineEditor.selectedPointsIndices ?? []).filter(i => canDragCoreLinearIndices(el, [i]));
          const next = event.shiftKey
            ? (indices.includes(index) ? indices.filter(i => i !== index) : [...indices, index].sort((a,b) => a-b))
            : indices.includes(index) ? [...indices] : [index];
          coreController.setAppState({ selectedLinearElement: { ...lineEditor, selectedPointsIndices: next.length ? next : null } });
          event.preventDefault();
          if (!next.includes(index)) return;
          viewport.setPointerCapture(event.pointerId);
          gesture = {
            pointerId: event.pointerId, action: "endpoint", start, original: scene, latest: scene,
            initialPan: { ...pan }, id: el.id, ids: [el.id], handle: null,
            endpoint: null, pointIndex: index, pointIndices: next, priorLinearSelection: lineEditor, initialSelection: [...selectedIds],
            draft: null, changed: false, points: [start], pressures: [],
          };
          return;
        } else if (index === null && !event.altKey) {
          const segment = pickNativeOrdinaryMidpoint(scene, el, start, appState);
          if (segment !== null) {
            event.preventDefault();
            const next = insertLinearMidpoint(scene, el.id, segment, editorSession);
            if (next !== scene) {
              // A midpoint insertion and its drag are one undoable operation.
              viewport.setPointerCapture(event.pointerId);
              gesture = {
                pointerId: event.pointerId, action: "endpoint", start, original: scene, latest: next,
                initialPan: { ...pan }, id: el.id, ids: [el.id], handle: null,
                endpoint: null, pointIndex: segment + 1, pointIndices: [segment + 1],
                pointBaseline: next, priorLinearSelection: lineEditor,
                initialSelection: [...selectedIds], draft: null, changed: true, points: [start], pressures: [],
              };
              onChange(next);
              coreController.setAppState({ selectedLinearElement: { ...lineEditor, selectedPointsIndices: [segment + 1] } });
            }
            return;
          }
          // In point-editing mode an empty-space drag selects vertices, not
          // document elements. A click clears the vertex selection.
          event.preventDefault();
          viewport.setPointerCapture(event.pointerId);
          gesture = {
            pointerId: event.pointerId, action: "point-select", start, original: scene, latest: scene,
            initialPan: { ...pan }, id: el.id, ids: [el.id], handle: null,
            endpoint: null, pointIndex: null, priorLinearSelection: lineEditor,
            initialSelection: [...selectedIds], draft: null, changed: false, points: [start], pressures: [],
          };
          return;
        }
      }
    }
    // The original editor also exposes segment midpoint drags outside
    // point-editing mode. A click alone must not change the path or history.
    // Keep vertices and elbow handles ahead of ordinary midpoint handles.
    if (tool === "selection" && event.button === 0 && !event.altKey &&
        !event.shiftKey && selectedId && lineEditor?.elementId === selectedId &&
        !lineEditor.isEditing) {
      const el = scene.elements.find(item => item.id === selectedId);
      if (el && canEditLinearInDocument(scene, el) &&
          pickLinearPoint(el, start, 9 / zoom, scene) === null) {
        const segment = pickNativeOrdinaryMidpoint(scene, el, start, appState);
        if (segment !== null) {
          event.preventDefault();
          viewport.setPointerCapture(event.pointerId);
          gesture = {
            pointerId: event.pointerId, action: "endpoint", start, original: scene, latest: scene,
            initialPan: { ...pan }, id: el.id, ids: [el.id], handle: null,
            endpoint: null, pointIndex: segment + 1, pointIndices: [segment + 1],
            pendingMidpoint: segment, priorLinearSelection: lineEditor,
            initialSelection: [...selectedIds], draft: null, changed: false,
            points: [start], pressures: [],
          };
          return;
        }
      }
    }
    // Alt-click on a selected internal point removes it; Alt-click on a
    // visible segment midpoint inserts a point. Both are atomic history
    // operations, not drag gestures, and are implemented by core Scene APIs.
    if (
      tool === "selection" &&
      event.button === 0 &&
      event.altKey &&
      !event.shiftKey &&
      selectedId
    ) {
      const selected = scene.elements.find((element) => element.id === selectedId);
      if (selected) {
        const segment = pickCoreElbowSegment(scene, selected, start, 9 / zoom, appState);
        if (segment !== null) {
          event.preventDefault();
          const next = editorSession.previewLinearDocument(scene, selected.id, { kind: "elbow-segment", index: segment, pointer: null });
          if (next !== scene) commit(scene, next);
          return;
        }
      }
      if (selected && canEditLinearInDocument(scene, selected)) {
        const vertex = pickLinearPoint(selected, start, 9 / zoom, scene);
        if (vertex !== null) {
          event.preventDefault();
          const next = deleteLinearMidpoint(scene, selectedId, vertex, editorSession);
          if (next !== scene) {
            commit(scene, next);
            if (lineEditor?.isEditing) coreController.setAppState({ selectedLinearElement: { ...lineEditor, selectedPointsIndices: null } });
          }
          return;
        }
        const segment = pickLinearSegmentMidpoint(selected, start, 9 / zoom, scene, appState);
        if (segment !== null) {
          event.preventDefault();
          const next = insertLinearMidpoint(scene, selectedId, segment, editorSession);
          if (next !== scene) {
            commit(scene, next);
            if (lineEditor?.isEditing) coreController.setAppState({ selectedLinearElement: { ...lineEditor, selectedPointsIndices: [segment + 1] } });
          }
          return;
        }
      }
    }
    if (tool === "text" && event.button === 0) {
      // A click normally shifts focus back to the viewport after pointerdown,
      // immediately blurring (and committing) the newly mounted textarea.
      event.preventDefault();
      const endpoint = bindingEnabled(event) ? beginNativeEndpointText(durableScene, start, { ...appState, isBindingEnabled: true }) : null;
      const hit = !endpoint && !event.altKey ? pickElement(durableScene.elements, start, 8 / zoom) : null;
      if (hit && canEditNativeStandaloneText(durableScene, hit)) {
        void beginText(start, hit, null, undefined, undefined, start);
        return;
      }
      const textDraft = endpoint ? { seed: endpoint.seed, start } : beginNativeFreeText(start, appState, effectiveGrid(event));
      viewport.setPointerCapture(event.pointerId);
      gesture = {
        pointerId: event.pointerId, action: "text-draft", start, original: durableScene, latest: durableScene,
        initialPan: { ...pan }, id: null, ids: [], handle: null, endpoint: null, pointIndex: null,
        initialSelection: [...selectedIds], draft: null, textDraft, textEndpoint: endpoint ?? undefined,
        changed: false, points: [start], pressures: [],
      };
      return;
    }
    viewport.setPointerCapture(event.pointerId);
    let action: Gesture["action"] =
      tool === "hand" || event.button === 1
        ? "pan"
        : tool === "selection"
          ? "move"
          : tool === "lasso"
            ? "lasso"
            : tool === "laser"
              ? "laser"
              : tool === "eraser"
              ? "erase"
            : tool === "freedraw"
              ? "free"
              : tool === "bucketfill" ? "bucketfill" : tool === "autoshape" ? "autoshape" : "draw";
    let id: string | null = null;
    let ids: string[] = [];
    let handle: CoreHandle | null = null;
    let endpoint: Endpoint | null = null;
    let pointIndex: number | null = null;
    const initialSelection = [...selectedIds];
    let draft: ExcalidrawElement | null = null;

    if (action === "move") {
      const live = scene.elements.filter(isNonDeletedElement);
      const selection = live.filter(el => selectedIds.includes(el.id));
      const pointerType = event.pointerType === "pen" || event.pointerType === "touch" ? event.pointerType : "mouse";
      const editorInterface = currentEditorInterface();
      const selected = selection.length === 1 ? selection[0] : undefined;
      const map = new Map(live.map(el => [el.id, el])) as ElementsMap;
      const hitHandle = nativeGraphSelection(scene, selectedIds, editingGroupId)
        ? getSelectionTransformHandleAt(selection, live, appState, map,
            start.x, start.y, pointerType, editorInterface)
        : null;
      const handleType = hitHandle?.transformHandleType ?? false;
      const groupHandleRaw = selection.length > 1 ? handleType : false;
      const groupHandle = groupHandleRaw === "rotation" && selection.some(isFrameLikeElement) ? null
        : groupHandleRaw === "rotation" ? "rotate" : groupHandleRaw || null;
      const rawHandle = selected ? handleType : false;
      const frameHandle = selected && isFrameLikeElement(selected) && rawHandle !== "rotation" ? rawHandle || null : null;
      endpoint = !event.shiftKey && selected ? pickCoreElbowEndpoint(scene, selected, start, 9 / zoom) : null;
      pointIndex = !event.shiftKey && selected && !endpoint
        ? pickLinearPoint(selected, start, 9 / zoom, scene) : null;
      const elbowSegment = !event.shiftKey && selected && !endpoint
        ? pickCoreElbowSegment(scene, selected, start, 9 / zoom, appState)
        : null;
      handle = rawHandle === "rotation" ? "rotate" : rawHandle || null;
      if (frameHandle && selectedId) {
        action = "frame-transform";
        id = selectedId;
        handle = frameHandle;
        ids = [selectedId];
      } else if (groupHandle) {
        action = "group-transform";
        id = selectedIds[0];
        handle = groupHandle;
        ids = [...selectedIds];
      } else if (elbowSegment !== null && selectedId) {
        action = "elbow-segment";
        id = selectedId;
        pointIndex = elbowSegment;
        ids = [selectedId];
      } else if ((endpoint || pointIndex !== null) && selectedId) {
        action = "endpoint";
        id = selectedId;
        ids = [selectedId];
      } else if (handle && selectedId) {
        action = "transform";
        id = selectedId;
        ids = [selectedId];
      } else {
        const target = pickElement(scene.elements, start, 8 / zoom);
        const unit = target ? coreController.getSelectionUnit(target.id) : [];
        if (event.shiftKey) {
          if (unit.length) {
            const fullySelected = unit.every((item) => selectedIds.includes(item));
            setSelectedIds(fullySelected
              ? selectedIds.filter((item) => !unit.includes(item))
              : [...new Set([...selectedIds, ...unit])]);
          }
          action = "select";
        } else if (unit.length) {
          ids = unit.every((item) => selectedIds.includes(item))
            ? [...selectedIds] : unit;
          setSelectedIds(ids);
          id = target!.id;
        } else {
          setSelectedIds([]);
          action = "select";
        }
      }
    } else if (action === "lasso") {
      lassoPoints = [start];
      if (!event.shiftKey) setSelectedIds([]);
    } else if (action === "laser") {
      if (laserClearTimer !== null) clearTimeout(laserClearTimer);
      laserClearTimer = null;
      laserStroke = new NativeLaserStroke(zoom);
      laserOutline = laserStroke.add(start, event.pressure || 0.5);
    } else if (action === "autoshape") {
      autoShapeTrail = [start];
      setSelectedIds([]);
    } else if (action === "bucketfill") {
      setSelectedIds([]);
    } else if (action === "draw" && tool === "frame") {
      start = drawingPoint(start, event);
      setSelectedIds([]);
    } else if (action === "draw" || action === "free") {
      if (action === "draw") start = drawingPoint(start, event);
      setSelectedIds([]);
      draft = action === "free"
        ? createFreeDraw([start], [event.pressure], { simulatePressure: event.pressure === 0.5, pointerType: event.pointerType }, appState)
        : createShape((tool === "elbow" ? "arrow" : tool) as NativeShape, start, start, appState);
      preview = draft;
    }
    let resizeOffset: Point | undefined;
    if (handle && handle !== "rotate" && ["transform", "group-transform", "frame-transform"].includes(action)) {
      const roots = scene.elements.filter(isNonDeletedElement).filter(el => ids.includes(el.id));
      if (roots.length) {
        const [x, y] = getResizeOffsetXY(handle, roots, new Map(scene.elements.map(el => [el.id, el])) as ElementsMap, start.x, start.y);
        resizeOffset = { x, y };
      }
    }
    gesture = {
      pointerId: event.pointerId,
      action,
      start,
      original: scene,
      latest: scene,
      initialPan: { ...pan },
      id,
      ids,
      handle,
      resizeOffset,
      endpoint,
      pointIndex,
      initialSelection,
      draft,
      changed: false,
      points: [start],
      pressures: [event.pressure],
    };
    if (action === "erase") {
      setSelectedIds([]);
      eraseAt(start);
    }
  }

  function publishRoomCursor(event: PointerEvent, button: RoomCursor["button"]) {
    if (!onRoomCursor) return;
    const point = getPoint(event);
    onRoomCursor({ ...point, tool: tool === "laser" ? "laser" : "pointer" }, button, appState.selectedElementIds);
  }

  function applyGesturePreview(g: Gesture, next: SceneFile) {
    if (g.latest === next) return;
    g.latest = next;
    g.changed = next !== g.original;
    onChange(next);
  }

  function resizeAspectRatio(g: Gesture, event: PointerEvent) {
    return resolveResizeAspectRatio(
      getSelectedElements(g.original.elements, {
        selectedElementIds: Object.fromEntries(g.ids.map(id => [id, true] as const)),
      }),
      g.handle === "rotate" ? "rotation" : g.handle ?? false,
      shouldMaintainAspectRatio(event),
    );
  }

  function resizePoint(g: Gesture, point: Point, event: PointerEvent, latest?: SceneFile) {
    if (!g.handle || g.handle === "rotate") return point;
    const adjusted = { x: point.x - (g.resizeOffset?.x ?? 0), y: point.y - (g.resizeOffset?.y ?? 0) };
    if (effectiveGrid(event)) { showSnapLines([]); return snapPoint(adjusted, event); }
    if (!appState.objectsSnapModeEnabled && !event.ctrlKey && !event.metaKey) { showSnapLines([]); return adjusted; }
    const session = snapSession ??= new NativeSnapSession(g.original, g.ids);
    const snap = session.resize(appState, event, { x: point.x - g.start.x, y: point.y - g.start.y }, g.handle, latest);
    showSnapLines(snap.snapLines);
    return { x: adjusted.x + snap.snapOffset.x, y: adjusted.y + snap.snapOffset.y };
  }

  function pointerMove(event: PointerEvent, publish = true) {
    lastPointerMoveEvent = event;
    lastPointerMoveCoords = getPoint(event);
    if (publish && (trackTouchMove(event) || multiTouch)) return;
    if (publish && (!gesture || gesture.pointerId === event.pointerId)) publishRoomCursor(event, event.buttons ? "down" : "up");
    const g = gesture;
    if (g?.action === "bucket-pick") {
      if (g.pointerId === event.pointerId) previewBucketColor(event);
      return;
    }
    if (!g && bucketPickerActive) {
      if (tool === "bucketfill" && !appState.viewModeEnabled && event.altKey && !spacePan) {
        previewBucketColor(event);
        return;
      }
      closeBucketPicker();
    }
    if (!g || g.pointerId !== event.pointerId) {
      if (!g && multiDraft) previewMultiDraft(drawingPoint(getPoint(event), event), event);
      else if (!g && (tool === "arrow" || tool === "elbow") && !appState.viewModeEnabled && bindingEnabled(event)) {
        setBindingFeedback(nativeBindingHover(scene, getPoint(event), appState, tool === "elbow", bindingSnapping(event).midpoint));
      } else if (!g && tool === "selection" && selectedId && !appState.viewModeEnabled && bindingEnabled(event)) {
        setBindingFeedback(null);
        stagedArrow = null;
        focusHover = nativeFocusPointHit(scene, selectedId, getPoint(event), { ...appState, isBindingEnabled: true })?.end ?? null;
      } else if (!g) clearBindingFeedback();
      return;
    }
    if (g.action === "multi") {
      previewMultiDraft(drawingPoint(getPoint(event), event), event);
      return;
    }
    if (g.action === "pan") {
      const current = getScreenPoint(event);
      const anchor = g.panAnchor ?? { screen: {
        x: g.start.x * zoom + g.initialPan.x,
        y: g.start.y * zoom + g.initialPan.y,
      }, pan: g.initialPan };
      coreController.setViewport(zoom, {
        x: anchor.pan.x + current.x - anchor.screen.x,
        y: anchor.pan.y + current.y - anchor.screen.y,
      });
      return;
    }
    const point = getPoint(event);
    const dx = point.x - g.start.x;
    const dy = point.y - g.start.y;
    // Returning to the gesture origin must restore the original scene,
    // not accidentally commit the previous non-zero preview.
    if (Math.hypot(dx, dy) <= 0.2 && ["move", "transform", "group-transform", "frame-transform", "endpoint", "focus", "label-drag", "elbow-segment", "crop"].includes(g.action)) {
      applyGesturePreview(g, g.pointBaseline ?? g.original);
      if (g.action === "move") clearFrameDrag();
      if (["transform", "group-transform", "frame-transform"].includes(g.action)) {
        coreController.setAppState({ elementsToHighlight: null });
      }
      if (g.action === "endpoint" || g.action === "focus") clearBindingFeedback();
      showSnapLines([]);
      return;
    }
    if (g.action === "text-draft" && g.textDraft) {
      const resized = resizeNativeTextDraft(g.textDraft, snapPoint(point, event).x, appState, !!g.textEndpoint);
      g.resizedTextDraft = resized;
      g.changed = resized !== g.textDraft;
      marquee = g.changed ? {
        start: { x: resized.seed.x, y: resized.seed.y },
        end: { x: resized.seed.x + resized.seed.width, y: resized.seed.y + resized.seed.height },
      } : null;
      return;
    }
    if (g.action === "crop" && g.crop && g.id) {
      const crop = g.crop;
      const at = snapPoint({ x: point.x - crop.offset.x, y: point.y - crop.offset.y }, event);
      const next = applyNativeCropGesture(g.original, g.id, {
        kind: "handle", handle: crop.handle, width: crop.width, height: crop.height, point: at,
        shouldMaintainAspectRatio: shouldMaintainAspectRatio(event), shouldResizeFromCenter: shouldResizeFromCenter(event),
      }, crop, editorSession);
      coreController.setAppState({ isCropping: next !== g.original });
      applyGesturePreview(g, next);
    } else if (g.action === "crop-move" && g.cropPan && g.id) {
      const crop = g.cropPan;
      const offset = {
        x: event.shiftKey && Math.abs(dx) < Math.abs(dy) ? 0 : dx,
        y: event.shiftKey && Math.abs(dy) < Math.abs(dx) ? 0 : dy,
      };
      const delta = { x: offset.x - crop.lastOffset.x, y: offset.y - crop.lastOffset.y };
      crop.lastOffset = offset;
      if (!delta.x && !delta.y) return;
      const next = applyNativeCropGesture(g.latest, g.id, {
        kind: "move", width: crop.width, height: crop.height, offset: delta,
      }, crop, editorSession);
      applyGesturePreview(g, next);
    } else if (g.action === "autoshape") {
      const last = g.points.at(-1)!;
      if (g.points.length < 4096 && Math.hypot(point.x - last.x, point.y - last.y) >= 1 / zoom) {
        g.points.push(point);
        autoShapeTrail = [...g.points];
        if (g.points.length >= 3) {
          const map = g.recognitionMap ??= new Map(g.original.elements.filter(isNonDeletedElement).map(el => [el.id, el]));
          const recognized = convertToShape(g.points.map(p => pointFrom<GlobalPoint>(p.x,p.y)), appState, map, preview);
          if (recognized && recognized.type !== "line") {
            preview = { ...recognized, id: preview?.type === recognized.type ? preview.id : recognized.id, seed: 1, opacity: ELEMENT_PENDING_DRAW_SHAPE_OPACITY };
          } else preview = null;
        }
      }
    } else if (g.action === "erase") {
      eraseAt(point);
    } else if (g.action === "laser") {
      if (laserStroke) {
        laserOutline = laserStroke.add(point, event.pressure || 0.5);
      }
    } else if (g.action === "lasso") {
      if (g.points.length < 4096) {
        const last = g.points[g.points.length - 1];
        if (Math.hypot(point.x - last.x, point.y - last.y) >= 2 / zoom) {
          g.points.push(point);
          lassoPoints = [...g.points];
        }
      }
    } else if (g.action === "move" && g.id) {
      if (Math.hypot(dx, dy) > 0.2 && g.ids.length) {
        // Original Scene alone computes the drag and updates bindings.
        // Rejected imports are no-ops, never custom geometry fallbacks.
        const grid = effectiveGrid(event);
        const snap = grid || (!appState.objectsSnapModeEnabled && !event.ctrlKey && !event.metaKey) ? { snapOffset: { x: 0, y: 0 }, snapLines: [] } :
          (snapSession ??= new NativeSnapSession(g.original, g.ids)).move(appState, event, { x: dx, y: dy });
        const next = editorSession.previewDragDocument(
          g.original, g.ids, dx + snap.snapOffset.x, dy + snap.snapOffset.y, grid,
        );
        showSnapLines(next === g.original ? [] : snap.snapLines);
        applyGesturePreview(g, next);
        const frameDrag = previewNativeFrameDrop(g.original, next, g.ids, point, coreController.getAppState());
        if (frameDrag.frameToHighlight !== appState.frameToHighlight ||
            frameDrag.selectedElementsAreBeingDragged !== appState.selectedElementsAreBeingDragged) {
          coreController.setAppState(frameDrag);
        }
      }
    } else if ((g.action === "transform" || g.action === "frame-transform" || g.action === "group-transform") && g.id && g.handle) {
      if (Math.hypot(dx, dy) > 0.2) {
        // Match the original selection tool: Alt-resize starts only after
        // a deliberate drag, and frame membership is finalized on release.
        const rotating = g.handle === "rotate";
        if (event.altKey && !rotating && !appState.isResizing &&
            Math.hypot(dx, dy) * zoom < DRAGGING_THRESHOLD) return;
        coreController.setAppState({ isResizing: !rotating, isRotating: rotating, activeEmbeddable: null });
        const next = editorSession.previewTransformDocument(
          g.original, g.ids, g.handle, resizePoint(g, point, event, g.latest), resizeAspectRatio(g, event),
          { shouldRotateWithDiscreteAngle: shouldRotateWithDiscreteAngle(event), shouldResizeFromCenter: shouldResizeFromCenter(event) },
        );
        applyGesturePreview(g, next);
        const live = next.elements.filter(isNonDeletedElement);
        const frames = live.filter(isFrameLikeElement).filter(el => g.ids.includes(el.id));
        coreController.setAppState({
          elementsToHighlight: next !== g.original && frames.length && !rotating
            ? getResizingFrameHighlights(live, frames, coreController.getAppState(),
                new Map(live.map(el => [el.id, el])) as ElementsMap)
            : null,
        });
      }
    } else if (g.action === "elbow-segment" && g.id &&
               g.pointIndex !== null) {
      if (Math.hypot(dx, dy) > 0.2) {
        const next = editorSession.previewLinearDocument(g.original, g.id, { kind: "elbow-segment", index: g.pointIndex, pointer: point });
        applyGesturePreview(g, next);
      }
    } else if (g.action === "label-drag" && g.id && g.labelOffset) {
      if (Math.hypot(dx, dy) > 3 / zoom || g.changed) {
        applyGesturePreview(g, editorSession.previewLinearDocument(g.original, g.id, {
          kind: "label-drag", pointer: point, pointerOffset: g.labelOffset,
        }));
      }
    } else if (g.action === "focus" && g.id && g.focus) {
      const next = editorSession.previewLinearDocument(g.original, g.id, {
        kind: "focus-drag", end: g.focus.end, pointer: point, pointerOffset: g.focus.offset,
        bindingEnabled: bindingEnabled(event), inside: event.altKey, gridSize: effectiveGrid(event),
      });
      applyGesturePreview(g, next);
      focusHover = g.focus.end;
      setBindingFeedback(next !== g.original && bindingEnabled(event)
        ? nativeBoundEndpointFeedback(next, g.id, g.focus.end, point, appState, false) : null);
    } else if (g.action === "endpoint" && g.id &&
               (g.endpoint || g.pointIndex !== null)) {
      if (Math.hypot(dx, dy) > 0.2) {
        if (g.pendingMidpoint !== undefined && !g.pointBaseline) {
          const baseline = stageNativeMidpointDrag(
            g.original, g.id, g.pendingMidpoint, g.start, point, zoom, editorSession,
          );
          if (baseline === g.original) return;
          g.pointBaseline = baseline;
          const current = coreController.getAppState().selectedLinearElement;
          if (current?.elementId === g.id) {
            coreController.setAppState({ selectedLinearElement: { ...current, selectedPointsIndices: [g.pendingMidpoint + 1] } });
          }
        }
        // Inserting a vertex shifts the old final endpoint index. Classify
        // binding feedback against the same topology used by the drag solver.
        const element = (g.pointBaseline ?? g.original).elements.find((item) => item.id === g.id);
        const next = g.endpoint && element
          ? editorSession.previewLinearDocument(g.original, g.id, { kind: "elbow-endpoint", end: g.endpoint, pointer: point, bindingEnabled: bindingEnabled(event), midpoint: bindingSnapping(event).midpoint })
          : g.pointIndex !== null
            ? dragLinearPoints(g.pointBaseline ?? g.original, g.id, g.pointIndices ?? [g.pointIndex], g.pointIndex, g.start, point, effectiveGrid(event), shouldRotateWithDiscreteAngle(event), editorSession, { enabled: bindingEnabled(event), altKey: event.altKey })
            : g.original;
        applyGesturePreview(g, next);
        const indices = g.pointIndices ?? (g.pointIndex === null ? [] : [g.pointIndex]);
        const startMoved = g.endpoint === "start" || (!g.endpoint && indices.includes(0));
        const endMoved = g.endpoint === "end" || (!g.endpoint && element?.type === "arrow" && indices.includes(element.points.length - 1));
        setBindingFeedback(next !== g.original && bindingEnabled(event) && startMoved !== endMoved
          ? nativeBoundEndpointFeedback(next, g.id, startMoved ? "start" : "end", point, appState, bindingSnapping(event).midpoint)
          : null);
      }
    } else if (g.action === "point-select") {
      const prior = g.priorLinearSelection;
      const element = g.original.elements.find(el => el.id === g.id);
      if (!prior || !element || !canEditLinearInDocument(g.original, element)) return;
      const drag = Math.hypot(dx, dy) > 4 / zoom;
      marquee = drag ? { start: g.start, end: point } : null;
      const map = g.recognitionMap ??= new Map(g.original.elements.filter(isNonDeletedElement).map(el => [el.id, el])) as ElementsMap;
      const bounds: [number, number, number, number] = [Math.min(g.start.x, point.x), Math.min(g.start.y, point.y), Math.max(g.start.x, point.x), Math.max(g.start.y, point.y)];
      const points = (drag ? LinearElementEditor.getPointsInSelection(element, map, bounds, prior.selectedPointsIndices, event.shiftKey)
        : event.shiftKey ? prior.selectedPointsIndices ?? [] : []).filter(i => canDragCoreLinearIndices(element, [i]));
      const current = coreController.getAppState().selectedLinearElement;
      if (current?.elementId === element.id) coreController.setAppState({ selectedLinearElement: { ...current, selectedPointsIndices: points.length ? points : null } });
    } else if (g.action === "select") {
      if (Math.hypot(dx, dy) > 4 / zoom) {
        g.changed = true;
        marquee = { start: g.start, end: point };
      } else {
        g.changed = false;
        marquee = null;
      }
    } else if (g.action === "free" && g.draft?.type === "freedraw") {
      // Preserve high-frequency pen samples when supplied by the browser.
      // Pointer-up reports zero pressure even when the last ink sample was nonzero.
      const coalesced = event.type === "pointermove" ? event.getCoalescedEvents?.() ?? [] : [];
      const samples = coalesced.length ? coalesced : [event];
      let added = false;
      for (const sample of samples) {
        const at = getPoint(sample);
        const last = g.points[g.points.length - 1];
        if (Math.hypot(at.x - last.x, at.y - last.y) < 0.5 / zoom) continue;
        g.points.push(at);
        g.pressures.push(sample.type === "pointerup" && sample.pressure === 0 ? g.pressures[g.pressures.length - 1] : sample.pressure);
        added = true;
      }
      if (!added) return;
      const shape = createFreeDraw(g.points, g.pressures, { simulatePressure: g.draft.simulatePressure, pointerType: event.pointerType }, appState);
      preview = {
        ...shape,
        id: g.draft.id,
        seed: g.draft.seed,
        versionNonce: g.draft.versionNonce,
      };
    } else if (g.action === "draw" && tool === "frame") {
      preview = nativeFrameFromDrag(g.start, drawingPoint(point, event));
    } else if (g.action === "draw" && g.draft) {
      let end = drawingPoint(point, event);
      if (tool === "stickynote" && !shouldMaintainAspectRatio(event)) {
        const size = Math.max(Math.abs(end.x - g.start.x), Math.abs(end.y - g.start.y));
        end = { x: g.start.x + (end.x < g.start.x ? -size : size), y: g.start.y + (end.y < g.start.y ? -size : size) };
      }
      const shape = createShape((tool === "elbow" ? "arrow" : tool) as NativeShape, g.start, end, appState);
      preview = {
        ...shape,
        id: g.draft.id,
        seed: g.draft.seed,
        versionNonce: g.draft.versionNonce,
      };
      if (preview.type === "arrow") updateArrowDraftFeedback(g.original, preview, g.start, point, event);
    }
  }

  function applyAutoShape(g: Gesture, event: PointerEvent) {
    if (g.original !== durableScene || appState.viewModeEnabled || g.points.length < 3) return;
    const tx = new DocumentActionTransaction(g.original.elements, { ...coreController.getAppState(), isBindingEnabled: bindingEnabled(event) });
    try {
      const core = tx.scene;
      const element = finalizeRecognizedShape(g.points.map(p => pointFrom<GlobalPoint>(p.x,p.y)), core, tx.state,
        preview && isNonDeletedElement(preview) ? preview : null, item => {
          insertElementsWithFrameOrder(core, [item]);
        });
      if (!element) return;
      const elements = tx.adopt("finalize", { elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
      if (elements !== g.original.elements) commit(g.original, { ...g.original, elements: [...elements] });
      actionError = "";
    } catch (error) { actionError = error instanceof Error ? error.message : String(error); }
    finally { tx.destroy(); }
  }

  function applyBucketFill(source: SceneFile, point: Point) {
    if (source !== durableScene || appState.viewModeEnabled) return;
    const tx = new DocumentActionTransaction(source.elements, coreController.getAppState());
    try {
      const core = tx.scene;
      const hit = pickElement(source.elements, point, 8 / zoom);
      const coreHit = hit ? core.getNonDeletedElement(hit.id) ?? null : null;
      const outcome = fillBucketRegion(core, tx.state, point, coreHit, () => frameAtNativePoint(core, point, tx.state)?.id ?? null);
      if (outcome === "changed") {
        const elements = tx.adopt("changeBucketFillBackgroundColor", { elements: core.getElementsIncludingDeleted(), captureUpdate: CaptureUpdateAction.IMMEDIATELY });
        if (elements !== source.elements) commit(source, { ...source, elements: [...elements] });
        actionError = "";
      } else if (outcome === "tooComplex" || outcome === "noRegion") {
        actionError = t(outcome === "tooComplex" ? "bucketfill.tooComplex" : "bucketfill.noRegion");
      }
    } catch (error) { actionError = error instanceof Error ? error.message : String(error); }
    finally { tx.destroy(); }
  }

  function pointerUp(event: PointerEvent) {
    if (trackTouchEnd(event) || multiTouch) return;
    const g = gesture;
    if (!g || g.pointerId === event.pointerId) publishRoomCursor(event, "up");
    if (!g || g.pointerId !== event.pointerId) {
      return;
    }
    if (g.action === "bucket-pick") {
      const picked = bucketPickerActive && event.altKey && tool === "bucketfill" &&
        !appState.viewModeEnabled && g.original === durableScene ? sampleBucketColor(event) : null;
      gesture = null;
      if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
      bucketPickerPreview = picked;
      if (picked) actions.execute("changeBucketFillBackgroundColor", {
        currentItemBackgroundColor: theme === "dark" ? removeDarkModeFilter(picked.color) : picked.color,
      });
      return;
    }
    // Pointer-up may be delivered without a final move, e.g. on touch/pen.
    pointerMove(event, false);
    // Transient drag state must never be part of the durable history entry.
    if (g.action === "move") clearFrameDrag();
    clearTransformState();
    if (viewport.hasPointerCapture(event.pointerId)) {
      viewport.releasePointerCapture(event.pointerId);
    }
    if (g.action === "text-draft") {
      const draft = g.resizedTextDraft ?? g.textDraft;
      gesture = null;
      marquee = null;
      clearSnapping();
      if (draft && g.original === durableScene && !appState.viewModeEnabled && tool === "text") {
        const endpoint = g.textEndpoint ? { ...g.textEndpoint, seed: draft.seed } : undefined;
        void beginText({ x: draft.seed.x, y: draft.seed.y }, undefined, null, endpoint, endpoint ? undefined : draft);
      }
      return;
    }
    if (g.action === "multi") {
      gesture = null;
      addMultiPoint(drawingPoint(getPoint(event), event), bindingEnabled(event));
      clearSnapping();
      return;
    }
    if (g.action === "crop") coreController.setAppState({ isCropping: false });
    if (
      (g.action === "move" || g.action === "transform" || g.action === "group-transform" || g.action === "endpoint" || g.action === "focus" || g.action === "label-drag" || g.action === "elbow-segment" || g.action === "erase" || g.action === "frame-transform" || g.action === "crop" || g.action === "crop-move") &&
      g.changed
    ) {
      // The move was previewed in-place; record the *original* scene once.
      const state = coreController.getAppState();
      const drop = g.action === "move"
        ? reconcileNativeFrameDropWithState(g.original, g.latest, g.ids, getPoint(event), state)
        : { scene: g.latest, editingGroupId: state.editingGroupId };
      const resizing = (g.action === "transform" || g.action === "frame-transform" || g.action === "group-transform") && g.handle !== "rotate";
      const next = resizing ? finalizeNativeResizeMembership(drop.scene, g.ids, state) : drop.scene;
      const before = { ...state, selectedElementIds: Object.fromEntries(g.initialSelection.map(id => [id, true] as const)), selectedLinearElement: g.priorLinearSelection ?? state.selectedLinearElement };
      const after = drop.editingGroupId === state.editingGroupId ? state : {
        ...state, editingGroupId: drop.editingGroupId,
        selectedGroupIds: selectGroupsFromGivenElements(
          next.elements.filter(el => isNonDeletedElement(el) && !!state.selectedElementIds[el.id]).filter(isNonDeletedElement),
          { ...state, editingGroupId: drop.editingGroupId },
        ),
      };
      const committed = editorSession.commit(g.original, next, { before, after });
      if (drop.editingGroupId !== state.editingGroupId) {
        coreController.setSelection(g.ids, drop.editingGroupId, after.selectedGroupIds);
      }
      if (committed !== g.latest) onChange(committed);
      if (committed !== g.original) onCommit?.(committed);
      refreshHistory();
    } else if (g.action === "autoshape") {
      applyAutoShape(g, event);
      autoShapeTrail = [];
    } else if (g.action === "bucketfill") {
      applyBucketFill(g.original, g.start);
    } else if (g.action === "laser") {
      if (laserStroke) {
        laserOutline = laserStroke.close();
        laserStroke = null;
      }
      laserClearTimer = setTimeout(() => {
        laserOutline = [];
        laserClearTimer = null;
      }, 750);
    } else if (g.action === "lasso") {
      const hits = elementsInNativeLasso(g.original, g.points, lassoMode, zoom, id => coreController.getSelectionUnit(id));
      setSelectedIds(event.shiftKey
        ? [...new Set([...g.initialSelection, ...hits])]
        : hits);
    } else if (g.action === "select" && g.changed && marquee) {
      const hits = elementsInMarquee(g.original, marquee.start, marquee.end, id => coreController.getSelectionUnit(id));
      setSelectedIds(event.shiftKey
        ? [...new Set([...g.initialSelection, ...hits])]
        : hits);
    } else if (g.action === "free" && preview) {
      if (g.points.length > 1) {
        const next = insertNativeCreatedElement(g.original, preview, coreController.getAppState(), { start: g.start });
        if (next !== g.original) commitWithSelection(g.original, next, [preview.id], appState.activeTool.locked ? [] : [preview.id]);
        finishDrawing();
      }
    } else if (g.action === "draw" && tool === "frame" && preview) {
      const created = createNativeFrameWithCore(
        g.original, g.start, drawingPoint(getPoint(event), event),
      );
      if (created) {
        commitWithSelection(g.original, created.scene, [created.frame.id], appState.activeTool.locked ? [] : [created.frame.id]);
        finishDrawing();
      }
    } else if (g.action === "draw" && preview?.type === "stickynote") {
      const note = newElementWith(preview, getStickyNoteCreationGeometry(preview, {
        origin: g.start, originInGrid: g.start, zoom, gridSize: effectiveGrid(event),
        freeAspect: shouldMaintainAspectRatio(event), fontSize: appState.currentItemFontSize,
        fontFamily: appState.currentItemFontFamily,
      }));
      const locked = appState.activeTool.locked;
      const next = insertNativeCreatedElement(g.original, note, coreController.getAppState(), { start: g.start });
      if (next !== g.original) commitWithSelection(g.original, next, [note.id], locked ? [] : [note.id]);
      finishDrawing();
      if (next !== g.original && !locked) void beginText({ x: note.x + 16, y: note.y + 16 }, undefined, note.id);
    } else if (g.action === "draw" && preview?.type === "embeddable") {
      openEmbedEditor(preview, false, g.original, g.start);
      setTool("selection");
    } else if (g.action === "draw" && preview) {
      if ((tool === "line" || tool === "arrow") && g.draft &&
          Math.max(preview.width, preview.height) < 3 / zoom) {
        multiDraft = { original: g.original, template: g.draft, points: [g.start], binding: bindingEnabled(event) };
        previewMultiDraft();
        clearSnapping();
        gesture = null;
        return;
      }
      if (Math.max(preview.width, preview.height) >= 3 / zoom) {
        let element = preview;
        const staged = stagedArrow?.raw === preview && stagedArrow.source === g.original ? stagedArrow.document : null;
        if (tool === "elbow" && !staged) {
          const plain = { ...g.original, elements: [...g.original.elements, preview] };
          const routed = convertArrowToElbow(plain, preview.id);
          const arrow = routed !== plain && routed.elements.find(el => el.id === preview!.id);
          if (!arrow) { clearSnapping(); preview = null; gesture = null; return; }
          element = arrow;
        }
        const next = staged ?? insertNativeCreatedElement(g.original, element, coreController.getAppState(), {
          start: g.start, end: getPoint(event), bindingEnabled: bindingEnabled(event),
          angleLocked: shouldRotateWithDiscreteAngle(event), altKey: event.altKey, gridSize: effectiveGrid(event),
        });
        if (next !== g.original) commitWithSelection(g.original, next, [element.id], appState.activeTool.locked ? [] : [element.id]);
        finishDrawing();
      }
    }
    clearSnapping();
    if (multiDraft) previewMultiDraft();
    else preview = null;
    marquee = null;
    lassoPoints = [];
    gesture = null;
  }

  function pointerCancel(event: PointerEvent) {
    if (trackTouchEnd(event)) return;
    if (gesture?.pointerId !== event.pointerId) return;
    publishRoomCursor(event, "up");
    cancelActiveGesture();
  }

  function cancelActiveGesture() {
    cancelMultiDraft();
    clearSnapping();
    clearFrameDrag();
    const g = gesture;
    if (!g) return;
    if (
      (g.action === "move" || g.action === "transform" || g.action === "group-transform" || g.action === "endpoint" || g.action === "focus" || g.action === "label-drag" || g.action === "elbow-segment" || g.action === "erase" || g.action === "frame-transform" || g.action === "crop" || g.action === "crop-move") &&
      g.changed
    ) {
      onChange(g.original);
    }
    if (g.action === "bucket-pick") bucketPickerPreview = null;
    if (g.priorLinearSelection) coreController.setAppState({ selectedLinearElement: g.priorLinearSelection });
    if (g.action === "crop") coreController.setAppState({ isCropping: false });
    if (g.action === "pan") coreController.setViewport(g.initialZoom ?? zoom, g.initialPan);
    if (g.action === "select" || g.action === "lasso") {
      setSelectedIds(g.initialSelection);
    }
    lassoPoints = [];
    autoShapeTrail = [];
    if (g.action === "laser") {
      laserOutline = [];
      laserStroke = null;
      if (laserClearTimer !== null) {
        clearTimeout(laserClearTimer);
        laserClearTimer = null;
      }
    }
    marquee = null;
    preview = null;
    gesture = null;
    if (viewport.hasPointerCapture(g.pointerId)) viewport.releasePointerCapture(g.pointerId);
  }

  function handleKeys(event: KeyboardEvent) {
    if (statsDrag) { if (event.key === "Escape") { event.preventDefault(); cancelStatsDrag(); } return; }
    const target = event.target as HTMLElement;
    if (linkPicker) { if (event.key === "Escape") { event.preventDefault(); closeLinkPicker(); } return; }
    if (paletteOpen || exportOpen || helpOpen || embedDraft || target.closest("input,textarea,[contenteditable=true]")) {
      return;
    }
    // A focused DOM control owns its native keyboard activation. In
    // particular Space must not start a canvas pan instead of closing an embed.
    if (target.closest("button,a[href],select,iframe")) {
      if (activeEmbed && event.key === "Escape") { event.preventDefault(); closeActiveEmbed(); }
      return;
    }
    if (event.key === "PageUp" || event.key === "PageDown") {
      // Like the original editor, page navigation is a viewport action.
      // Consume the browser key even if an isolated document gesture blocks it.
      event.preventDefault();
      if (gesture || textEditor || multiDraft || multiTouch) return;
      closeBucketPicker();
      const state = coreController.getAppState();
      const direction = event.key === "PageUp" ? 1 : -1;
      if (followedId) onUnfollow?.();
      coreController.setViewport(state.zoom.value, {
        x: state.scrollX * state.zoom.value + (event.shiftKey ? direction * viewSize.x : 0),
        y: state.scrollY * state.zoom.value + (event.shiftKey ? 0 : direction * viewSize.y),
      });
      return;
    }
    if (bucketPickerActive && event.key === "Escape") {
      event.preventDefault();
      closeBucketPicker();
      return;
    }
    if (event.key === "Alt" && !gesture && !textEditor && tool === "bucketfill" && !appState.viewModeEnabled) {
      event.preventDefault();
      if (!event.repeat) {
        bucketPickerActive = true;
        if (lastPointerMoveEvent) previewBucketColor(lastPointerMoveEvent);
      }
      return;
    }
    if ((event.code === "Space" || event.key === " ") && !event.ctrlKey && !event.metaKey && !event.altKey && !gesture) {
      event.preventDefault();
      spacePan = true;
      return;
    }
    if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
      event.preventDefault();
      const rect = viewport.getBoundingClientRect();
      showContextMenu(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return;
    }
    if (activeEmbed && event.key === "Escape") { event.preventDefault(); closeActiveEmbed(); return; }
    if (followedId && event.key === "Escape") {
      event.preventDefault();
      onUnfollow?.();
      return;
    }
    if (gesture) {
      if (event.key === "Escape") {
        event.preventDefault();
        cancelActiveGesture();
      }
      return;
    }
    const cmd = event.ctrlKey || event.metaKey;
    if (cmd && event.key.toLowerCase() === "v") {
      plainPasteUntil = event.shiftKey ? performance.now() + 100 : 0;
    }
    if (multiDraft) {
      if (event.key === "Escape" || event.key === "Enter") {
        event.preventDefault();
        finishMultiDraft();
      } else if (event.key === "Backspace" || (cmd && event.key.toLowerCase() === "z")) {
        event.preventDefault();
        if (multiDraft.points.length <= 1) { cancelMultiDraft(); setTool("selection"); }
        else { multiDraft = { ...multiDraft, points: multiDraft.points.slice(0, -1) }; previewMultiDraft(); }
      }
      return;
    }
    if (cmd && event.shiftKey && event.key.toLowerCase() === "e") { event.preventDefault(); openExport(); return; }
    if ((event.key === "Escape" || event.key === "Enter") && appState.croppingElementId) {
      event.preventDefault();
      finishCropMode();
      return;
    }
    if (appState.selectedLinearElement?.isEditing && (event.key === "Escape" || event.key === "Enter")) {
      event.preventDefault(); actions.execute("finalize"); return;
    }
    if (appState.selectedLinearElement?.isEditing && cmd && event.key.toLowerCase() === "a") {
      const editor = appState.selectedLinearElement;
      const element = durableScene.elements.find(el => el.id === editor.elementId);
      if (element && canEditLinearInDocument(durableScene, element)) {
        event.preventDefault();
        coreController.setAppState({ selectedLinearElement: { ...editor, selectedPointsIndices: element.points.map((_, i) => i).filter(i => canDragCoreLinearIndices(element, [i])) } });
      }
      return;
    }
    if (actions.handleKeyDown(event) || event.defaultPrevented) return;
    if (appState.selectedLinearElement?.isEditing) {
      const editor = appState.selectedLinearElement;
      const delta = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[event.key];
      if (!appState.viewModeEnabled && !cmd && !event.altKey && delta && editor.selectedPointsIndices?.length) {
        event.preventDefault();
        const step = event.shiftKey ? 10 : effectiveGrid(event) ?? 1;
        const next = translateLinearPoints(scene, editor.elementId, editor.selectedPointsIndices, { x: delta[0] * step, y: delta[1] * step }, editorSession, {
          enabled: bindingEnabled(event), altKey: event.altKey, gridSize: effectiveGrid(event),
        });
        if (next !== scene) commit(scene, next);
      }
      return;
    }
    if (appState.viewModeEnabled) return;
    // Match the original Enter gesture without bypassing native mutation
    // eligibility, including reciprocal labels and complete selection units.
    if (event.key === "Enter" && !event.altKey && selectedId && tool === "selection") {
      const source = durableScene;
      const hit = source.elements.find(el => el.id === selectedId && !el.isDeleted && !el.locked);
      if (hit) {
        if (!cmd && hit.type === "embeddable" && canActivateNativeEmbed(source, hit)) {
          if (resolveNativeEmbed(hit.link)) {
            event.preventDefault();
            activateEmbed(hit);
            return;
          }
          if (canEditNativeEmbed(source, hit)) {
            event.preventDefault();
            openEmbedEditor(hit, true);
            return;
          }
        }
        if (cmd || hit.type === "line") {
          if ((hit.type === "line" || hit.type === "arrow" && !hit.elbowed) &&
              canEditLinearInDocument(source, hit)) {
            event.preventDefault();
            actions.execute("toggleLinearEditor");
            return;
          }
        } else if (canEditNativeStandaloneText(source, hit)) {
          event.preventDefault();
          void beginText({ x: hit.x, y: hit.y }, hit);
          return;
        } else if (selectedFrame?.id === hit.id && !appState.zenModeEnabled) {
          event.preventDefault();
          selectionPanelOpen = true;
          void tick().then(() => {
            if (durableScene === source && selectedId === hit.id && !appState.viewModeEnabled) {
              frameNameInput?.focus();
              frameNameInput?.select();
            }
          });
          return;
        } else if (nativeCaptionTarget(source, hit) !== undefined) {
          event.preventDefault();
          void beginCaption(hit);
          return;
        }
      }
    }
    if (cmd && event.key.toLowerCase() === "d") {
      event.preventDefault();
      // Consume the browser shortcut even when the shared action declined it.
      return;
    }
    if (!cmd && (event.key === "Delete" || event.key === "Backspace") && selectedIds.length) {
      event.preventDefault();
      // The shared action declined this selection; never bypass its graph guard.
      return;
    }
    if ((event.key === "Escape" || event.key === "Enter") && appState.croppingElementId) {
      event.preventDefault();
      finishCropMode();
      return;
    }
    if (event.key === "Escape") {
      if (editingGroupId) {
        const parent = coreController.exitEditingGroup(editingGroupId);
        setEditingGroupId(parent.editingGroupId);
        setSelectedIds(parent.selectedIds);
      } else {
        setSelectedIds([]);
      }
      preview = null;
      const state = coreController.getAppState();
      if (state.activeTool.type === "hand" || state.activeTool.type === "eraser") setTool(state.activeTool.type, true);
      else coreController.activateTool({ type: state.preferredSelectionTool.type, locked: false, lastActiveTool: null });
      return;
    }
    const nudges: Record<string, Point> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
    };
    if (!cmd && !event.altKey && selectedIds.length && nudges[event.key]) {
      event.preventDefault();
      const grid = effectiveGrid(event);
      // Original keyboard nudge: grid step by default, one unit with Shift
      // on a grid; otherwise the original normal/large translate amounts.
      const multiplier = grid
        ? event.shiftKey ? ELEMENT_TRANSLATE_AMOUNT : grid
        : event.shiftKey ? ELEMENT_SHIFT_TRANSLATE_AMOUNT : ELEMENT_TRANSLATE_AMOUNT;
      const offset = nudges[event.key];
      const next = editorSession.previewDragDocument(
        scene, selectedIds,
        offset.x * multiplier,
        offset.y * multiplier,
      );
      if (next !== scene && next.elements.some((el, i) => el !== scene.elements[i])) {
        commit(scene, next);
      }
      return;
    }
    if (cmd || event.altKey) {
      return;
    }
    if (event.key.toLowerCase() === "q" && !event.shiftKey) { event.preventDefault(); if (!event.repeat) toggleToolLock(); return; }
    const nextTool = event.shiftKey && event.key.toLowerCase() === "a" ? "elbow" : findToolByKey(event.key, appState.preferredSelectionTool.type, event.shiftKey);
    if (nextTool === "image") { event.preventDefault(); imageInput?.click(); return; }
    if (!nextTool) return;
    if (editingGroupId && (nextTool === "eraser" || nextTool === "frame")) return;
    event.preventDefault();
    if (event.repeat) return;
    if (nextTool === "bucketfill" && tool === "bucketfill") {
      actions.execute("changeBucketFillBackgroundColor", { currentItemBackgroundColor: cycleBucketFillColor(appState.currentItemBackgroundColor) });
    } else if (nextTool === "arrow" && appState.activeTool.type === "arrow") {
      const routing = appState.currentItemArrowType === "sharp" ? "round" : appState.currentItemArrowType === "round" ? "elbow" : "sharp";
      setTool("arrow", true, routing);
    } else setTool(nextTool as NativeTool, true);
  }

  onMount(() => {
    const unsubscribeLanguage = subscribeLanguage(() => {
      localeRevision++;
      if (paletteOpen) paletteCommands = actions.listCommands();
      closeContextMenu(false);
    });
    const resizeViewport = () => {
      viewSize = { x: viewport.clientWidth, y: viewport.clientHeight };
      coreController.setAppState({
        width: viewSize.x,
        height: viewSize.y,
      });
    };
    const observer = new ResizeObserver(resizeViewport);
    observer.observe(viewport);
    resizeViewport();
    // Initial links are resolved against the loaded scene, not an empty
    // transient preview or another room's document.
    if (isCurrentDocumentLink(window.location.href)) navigateElementLink(window.location.href);

    try {
      const device = localStorage.getItem("excalidraw-svelte-input-device");
      if (device === "mouse" || device === "trackpad") coreController.setAppState({ inputDevice: device });
    } catch { /* optional preference */ }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const panGesture = gesture?.action === "pan" ? gesture : null;
      const wheelHeld = !!(event.buttons & WHEEL_BUTTON_MASK);
      // A camera change during a document gesture invalidates its coordinate
      // baseline. Middle-button pan/zoom instead explicitly rebases its anchor.
      if ((gesture && (!panGesture || !wheelHeld)) || multiTouch || statsDrag || textEditor) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? Math.max(1, viewport.clientHeight) : 1;
      const state = coreController.getAppState();
      const intent = resolveWheelNavigation({
        deltaX: event.deltaX * unit, deltaY: event.deltaY * unit,
        buttons: event.buttons, ctrlKey: event.ctrlKey, metaKey: event.metaKey, shiftKey: event.shiftKey,
      }, state.inputDevice);
      if (!intent) return;
      if (followedId) onUnfollow?.();
      if (intent.kind === "zoom") {
        const at = getScreenPoint(event);
        const next = wheelZoomViewport({ ...state, offsetLeft: 0, offsetTop: 0 }, at.x, at.y, intent.deltaY);
        if (!next) return;
        const nextPan = { x: next.scrollX * next.zoom.value, y: next.scrollY * next.zoom.value };
        coreController.setViewport(next.zoom.value, nextPan);
        if (panGesture) panGesture.panAnchor = { screen: at, pan: nextPan };
      } else {
        const nextPan = { x: state.scrollX * state.zoom.value - intent.deltaX, y: state.scrollY * state.zoom.value - intent.deltaY };
        coreController.setViewport(state.zoom.value, nextPan);
        if (panGesture) panGesture.panAnchor = { screen: getScreenPoint(event), pan: nextPan };
      }
    };
    const releaseSpace = (event: KeyboardEvent) => {
      if (event.code === "Space" || event.key === " ") spacePan = false;
      if (event.key === "Alt") closeBucketPicker();
    };
    const loseWindowFocus = () => {
      closeBucketPicker();
      spacePan = false;
      if (gesture) cancelActiveGesture();
      for (const id of touchPoints.keys()) {
        if (viewport.hasPointerCapture(id)) viewport.releasePointerCapture(id);
      }
      touchPoints.clear();
      multiTouch = false;
      pinch = null;
    };
    window.addEventListener("keyup", releaseSpace);
    window.addEventListener("blur", loseWindowFocus);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      unsubscribeLanguage();
      observer.disconnect();
      viewport.removeEventListener("wheel", onWheel);
      window.removeEventListener("keyup", releaseSpace);
      window.removeEventListener("blur", loseWindowFocus);
      if (laserClearTimer !== null) clearTimeout(laserClearTimer);
      laserClearTimer = null;
      laserStroke = null;
      editorAlive = false;
      if (frameRequest !== null) cancelAnimationFrame(frameRequest);
      frameRequest = null;
      imageCache.clear();
      touchPoints.clear();
      unsubscribeCore();
      editorSession.destroy();
    };
  });
  let localeRevision = $state(0);
  function t(...args: Parameters<typeof translate>) { void localeRevision; return translate(...args); }
</script>

<div class="native-shell">
  <div class="native-toolbar native-main-toolbar" inert={!!gesture || !!statsDrag || !!linkPicker} aria-label={t("headings.shapes")}>
    <div class="native-tool-strip" role="toolbar" aria-label={t("headings.shapes")}>
    <button aria-label={t("buttons.menu")} onclick={(event) => { const rect = event.currentTarget.getBoundingClientRect(); showContextMenu(rect.left, rect.bottom); }}>{t("buttons.menu")}</button>
    {#if multiDraft}
      <button onclick={() => finishMultiDraft()} disabled={multiDraft.points.length < 2}>{t("buttons.done")}</button>
      <button onclick={() => { cancelMultiDraft(); setTool("selection"); }}>{t("buttons.cancel")}</button>
    {/if}
    {#if appState.viewModeEnabled || appState.zenModeEnabled}
      <button onclick={() => actions.execute(appState.viewModeEnabled ? "viewMode" : "zenMode")}>{t(appState.viewModeEnabled ? "native.exitViewMode" : "buttons.exitZenMode")}</button>
      <button onclick={() => actions.execute("zoomOut")}>−</button>
      <button onclick={() => actions.execute("zoomIn")}>+</button>
      <button onclick={() => actions.execute("zoomToFit")}>{t("helpDialog.zoomToFit")}</button>
    {:else}
    {#each [
      ["selection", t("toolBar.selection")],
      ["lasso", t("toolBar.lasso")],
      ["laser", t("toolBar.laser")],
      ["rectangle", t("toolBar.rectangle")],
      ["ellipse", t("toolBar.ellipse")],
      ["diamond", t("toolBar.diamond")],
      ["line", t("toolBar.line")],
      ["arrow", t("toolBar.arrow")],
      ["elbow", t("labels.arrowtype_elbowed")],
      ["freedraw", t("toolBar.freedraw")],
      ["eraser", t("toolBar.eraser")],
      ["frame", t("toolBar.frame")],
      ["text", t("toolBar.text")],
      ["stickynote", t("toolBar.stickynote")],
      ["bucketfill", t("toolBar.bucketfill")],
      ["autoshape", t("toolBar.autoshape")],
      ["embeddable", t("toolBar.embeddable")],
      ["hand", t("toolBar.hand")],
    ] as item}
      <button
        class:active={tool === item[0]}
        onclick={() => { chooseTool(item[0] as NativeTool); setSelectedIds([]); }}
        title={toolShortcut(item[0]) ? `${item[1]} (${toolShortcut(item[0])})` : item[1]}
        aria-pressed={tool === item[0]}
      >
        {item[1]}
      </button>
    {/each}
    {#if tool === "lasso"}
      <button
        title={t("labels.boxSelectionMode")}
        onclick={() => { lassoMode = lassoMode === "contain" ? "overlap" : "contain"; }}
      >{t(lassoMode === "contain" ? "native.lassoContain" : "native.lassoOverlap")}</button>
    {/if}
    <input
      class="file-input"
      type="file"
      accept={NATIVE_IMAGE_TYPES.join(",")}
      multiple
      bind:this={imageInput}
      onchange={importImage}
      aria-label={t("toolBar.image")}
    />
    <button onclick={() => imageInput.click()} title={`${t("toolBar.image")} (${toolShortcut("image")})`}>{t("toolBar.image")}</button>
    <button aria-pressed={appState.activeTool.locked} title={`${t("labels.preferences_toolLock")} (Q)`} onclick={toggleToolLock}>{t("labels.preferences_toolLock")}</button>
    <button aria-pressed={appState.penMode} onclick={() => coreController.setAppState({ penMode: !appState.penMode, penDetected: true })}>{t("toolBar.penMode")}</button>
    <button onclick={() => actions.execute("toggleShortcuts")} title={`${t("helpDialog.shortcuts")} (?)`}>{t("helpDialog.title")}</button>
    <button aria-pressed={libraryOpen} onclick={() => libraryOpen = !libraryOpen}>{t("toolBar.library")} ({library.length})</button>
    <button disabled={!undoAvailable} onclick={() => actions.execute("undo")} aria-label={t("buttons.undo")} title={t("buttons.undo") + " (Ctrl+Z)"}>↶</button>
    <button disabled={!redoAvailable} onclick={() => actions.execute("redo")} aria-label={t("buttons.redo")} title={t("buttons.redo") + " (Ctrl+Shift+Z)"}>↷</button>
    <button aria-pressed={canvasActionsOpen} aria-expanded={canvasActionsOpen} aria-controls="native-canvas-actions" onclick={() => canvasActionsOpen = !canvasActionsOpen}>{t("headings.canvasActions")}</button>
    {#if selectedIds.length || editingGroupId}
      <button aria-expanded={selectionPanelOpen} aria-controls="native-selection-actions" onclick={() => selectionPanelOpen = !selectionPanelOpen}>{t("headings.selectedShapeActions")} ({selectedIds.length})</button>
    {/if}
    <button onclick={() => actions.execute("zoomOut")} aria-label={t("buttons.zoomOut")}>−</button>
    <button onclick={() => actions.execute("resetZoom")} title={t("buttons.resetZoom")}>{Math.round(zoom * 100)}%</button>
    <button onclick={() => actions.execute("zoomIn")} aria-label={t("buttons.zoomIn")}>+</button>
    {/if}
    </div>
    {#if !appState.viewModeEnabled && !appState.zenModeEnabled}
    {#if tool === "bucketfill"}
      <div class="native-action-strip" role="group" aria-label={t("toolBar.bucketfill")}>
        <label>{t("labels.background")} <input type="color" value={fillForInput(getBucketFillBackgroundColor(appState.currentItemBackgroundColor))} onchange={(event) => actions.execute("changeBucketFillBackgroundColor", { currentItemBackgroundColor: event.currentTarget.value })} /></label>
        <label>{t("labels.fill")} <select value={appState.currentItemFillStyle} onchange={(event) => actions.execute("changeFillStyle", event.currentTarget.value)}><option value="hachure">{t("labels.hachure")}</option><option value="cross-hatch">{t("labels.crossHatch")}</option><option value="solid">{t("labels.solid")}</option><option value="zigzag">{t("labels.zigzag")}</option></select></label>
        <label>{t("labels.opacity")} <input type="range" min="0" max="100" step="10" value={appState.currentItemOpacity} onchange={(event) => actions.execute("changeOpacity", Number(event.currentTarget.value))} /></label>
      </div>
    {:else if !selectedIds.length && drawingTools.has(appState.activeTool.type)}
      <div class="native-action-strip" role="group" aria-label={t("headings.selectedShapeActions")}>
        <label>{t("labels.stroke")} <input type="color" value={colorForInput(tool === "stickynote" ? appState.currentItemStickynoteStrokeColor : appState.currentItemStrokeColor)} onchange={(event) => changeStyle({ key: "strokeColor", value: event.currentTarget.value })} /></label>
        {#if ["rectangle", "diamond", "ellipse", "line", "stickynote"].includes(tool)}
          <label>{t("labels.background")} <input type="color" value={fillForInput(tool === "stickynote" ? appState.currentItemStickynoteBackgroundColor : appState.currentItemBackgroundColor)} onchange={(event) => changeStyle({ key: "backgroundColor", value: event.currentTarget.value })} /></label>
          {#if tool !== "stickynote"}<button onclick={() => changeStyle({ key: "backgroundColor", value: "transparent" })}>{t("colors.transparent")}</button>{/if}
        {/if}
        {#if tool !== "text"}
          <label>{t("labels.strokeWidth")} <select value={appState.currentItemStrokeWidthKey} onchange={(event) => actions.execute("changeStrokeWidth", event.currentTarget.value)}><option value="thin">1</option><option value="medium">2</option><option value="bold">4</option></select></label>
        {:else}
          <label>{t("labels.fontSize")} <select value={appState.currentItemFontSize} onchange={(event) => changeTypography({ key: "fontSize", value: Number(event.currentTarget.value) })}>{#each [12,16,20,24,28,36,48,64,72] as size}<option value={size}>{size}</option>{/each}</select></label>
          <label>{t("labels.fontFamily")} <select value={appState.currentItemFontFamily} onchange={(event) => changeTypography({ key: "fontFamily", value: Number(event.currentTarget.value) as FontFamilyValues })}>{#each [FONT_FAMILY.Excalifont, FONT_FAMILY.Virgil, FONT_FAMILY.Helvetica, FONT_FAMILY.Cascadia, FONT_FAMILY.Nunito] as family}<option value={family}>{getFontFamilyString({ fontFamily: family })}</option>{/each}</select></label>
        {/if}
        {#if tool === "arrow" || tool === "elbow"}
        <fieldset class="native-arrowheads">
          <legend>{t("labels.arrowheads")}</legend>
          {#each ["start", "end"] as position}
            <label>{t(position === "start" ? "native.arrowheadStart" : "native.arrowheadEnd")}
              <select aria-label={t(position === "start" ? "native.arrowheadStart" : "native.arrowheadEnd")}
                value={arrowheadValue(position as "start" | "end")}
                onchange={(event) => changeArrowhead(position as "start" | "end", event.currentTarget.value)}>
                <option value="" disabled>{t("native.mixed")}</option>
                {#each ARROWHEAD_CHOICES as choice}
                  <option value={choice ?? "none"}>{t(`labels.arrowhead_${choice ?? "none"}` as Parameters<typeof t>[0])}</option>
                {/each}
              </select>
            </label>
          {/each}
        </fieldset>
        {/if}
        <label>{t("labels.opacity")} <input type="range" min="0" max="100" step="10" value={appState.currentItemOpacity} onchange={(event) => changeStyle({ key: "opacity", value: Number(event.currentTarget.value) })} /></label>
      </div>
    {/if}
    <div id="native-canvas-actions" class="native-action-strip" hidden={!canvasActionsOpen} role="group" aria-label={t("headings.canvasActions")}>
    <button onclick={() => actions.execute("commandPalette")} title="Ctrl+Shift+P">{t("commandPalette.title")}</button>
    <button onclick={() => actions.execute("searchMenu")} title="Ctrl+F">{t("search.title")}</button>
    <button onclick={openExport} title="Ctrl+Shift+E">{t("buttons.exportImage")}</button>
    <button aria-pressed={appState.stats.open} onclick={() => actions.execute("stats")}>{t("stats.title")}</button>
    <button aria-pressed={appState.showHints} onclick={() => actions.execute("showHints")}>{t("labels.showHints")}</button>
    <button onclick={() => actions.execute("toggleTheme")}>{t(theme === "dark" ? "buttons.lightMode" : "buttons.darkMode")}</button>
    {#if !collaborative}
      <label>{t("labels.canvasBackground")}<input type="color" value={colorForInput(appState.viewBackgroundColor)} onchange={(event) => actions.execute("changeViewBackgroundColor", { viewBackgroundColor: event.currentTarget.value })} /></label>
      <button onclick={() => actions.execute("clearCanvas")}>{t("labels.clearCanvas")}</button>
    {/if}
    <button aria-pressed={appState.gridModeEnabled} onclick={toggleGrid}>{t("labels.toggleGrid")}</button>
    <label>{t("labels.inputDevice")}
      <select value={appState.inputDevice === "mouse" ? "mouse" : "trackpad"} onchange={(event) => {
        const inputDevice = event.currentTarget.value === "mouse" ? "mouse" : "trackpad";
        coreController.setAppState({ inputDevice });
        try { localStorage.setItem("excalidraw-svelte-input-device", inputDevice); } catch { /* optional preference */ }
      }}>
        <option value="mouse">{t("labels.inputDeviceMouse")}</option>
        <option value="trackpad">{t("labels.inputDeviceTrackpad")}</option>
      </select>
    </label>
    <button aria-pressed={appState.objectsSnapModeEnabled} onclick={() => actions.execute("objectsSnapMode")}>{t("buttons.objectsSnapMode")}</button>
    <button aria-pressed={appState.bindingPreference === "enabled"} onclick={() => actions.execute("arrowBinding")}>{t("labels.arrowBinding")}</button>
    <button aria-pressed={appState.isMidpointSnappingEnabled} onclick={() => actions.execute("midpointSnapping")}>{t("labels.midpointSnapping")}</button>
    <button aria-pressed={appState.viewModeEnabled} onclick={() => actions.execute("viewMode")}>{t("labels.viewMode")}</button>
    <button aria-pressed={appState.zenModeEnabled} onclick={() => actions.execute("zenMode")}>{t("buttons.zenMode")}</button>
    <button aria-pressed={appState.frameRendering.enabled} onclick={() => actions.execute("updateFrameRendering")}>{t("labels.updateFrameRendering")}</button>
    {#if selectedIds.length}
      <button onclick={() => actions.execute("toggleElementLock")}>{t("labels.elementLock.lock")}</button>
    {:else if scene.elements.some((el) => !el.isDeleted && el.locked)}
      <button onclick={() => actions.execute("unlockAllElements")}>{t("labels.elementLock.unlockAll")}</button>
    {/if}
    {#if recoverableLinks}
      <button
        onclick={repairImportedBindings}
        title={t("native.repairHint")}
      >{t("native.repairBindings", { count: recoverableLinks })}</button>
    {/if}
    <button onclick={() => fitView("all")} title="Shift+1">{t("helpDialog.zoomToFit")}</button>
    </div>
    {#if selectedIds.length || editingGroupId}
    <div id="native-selection-actions" class="native-action-strip native-selection-actions" hidden={!selectionPanelOpen} role="group" aria-label={t("headings.selectedShapeActions")}>
    <button
      disabled={!selectedIds.length || !!editingGroupId}
      onclick={wrapSelectedInFrame}
      title={t("labels.wrapSelectionInFrame")}
    >{t("labels.wrapSelectionInFrame")}</button>
    {#if selectedFrame}
      <label>
        {t("labels.name")}
        <input type="text"
          bind:this={frameNameInput}
          aria-label={t("labels.name")}
          value={selectedFrame.name ?? ""}
          onchange={(event) => {
            if (!selectedId) return;
            const next = renameNativeFrame(scene, selectedId, event.currentTarget.value);
            if (next !== scene) commit(scene, next);
          }}
        />
      </label>
      <button
        onclick={removeSelectedFrame}
        title={t("labels.removeFrame")}
      >{t("labels.removeFrame")}</button>
      <button onclick={() => actions.execute("selectAllElementsInFrame")}>{t("labels.selectAllElementsInFrame")}</button>
      <button onclick={() => actions.execute("removeAllElementsFromFrame")}>{t("labels.removeAllElementsFromFrame")}</button>
    {/if}
    {#if selectedRaster}
      <button onclick={() => flipSelectedImage("horizontal")} title={t("labels.flipHorizontal")}>{t("labels.flipHorizontal")}</button>
      <button onclick={() => flipSelectedImage("vertical")} title={t("labels.flipVertical")}>{t("labels.flipVertical")}</button>
      <button aria-pressed={!!appState.croppingElementId} onclick={cropSelectedImage}>{t(appState.croppingElementId ? "helpDialog.cropFinish" : "helpDialog.cropStart")}</button>
      {#if selectedRaster.type === "image" && selectedRaster.crop}
        <button onclick={resetSelectedCrop} title={t("native.resetCrop")}>{t("native.resetCrop")}</button>
      {/if}
    {/if}
    {#if selectedId && scene.elements.some((element) =>
      element.id === selectedId &&
      element.type === "arrow" &&
      element.points.length === 2 &&
      canEditLinearPoints(element))}
      <button
        onclick={() => {
          if (selectedId) {
            actions.execute("changeArrowType", "elbow");
          }
        }}
        title={t("labels.arrowtype_elbowed")}
      >{t("labels.arrowtype_elbowed")}</button>
    {/if}
    <button disabled={!selectedIds.length} onclick={duplicate} title={t("labels.duplicateSelection")}>{t("labels.duplicateSelection")}</button>
    <button disabled={!graphSelection || graphSelection.roots.length < 2} onclick={groupSelected} title={t("labels.group")}>{t("labels.group")}</button>
    <button disabled={!graphSelection || !Object.keys(graphSelection.selectedGroupIds).length} onclick={ungroupSelected} title={t("labels.ungroup")}>{t("labels.ungroup")}</button>
    {#if editingGroupId}
      <button
        onclick={() => {
          const parent = coreController.exitEditingGroup(editingGroupId!);
          setEditingGroupId(parent.editingGroupId);
          setSelectedIds(parent.selectedIds);
        }}
        title={t("native.exitGroup")}
      >{t("native.exitGroup")}</button>
      <span class="zoom" title={editingGroupId}>{t("native.groupEditing")}</span>
    {:else if selectedIds.length && scene.elements.some((element) =>
      selectedIds.includes(element.id) && element.groupIds.length)}
      <span class="zoom">{t("native.groupEnter")}</span>
    {/if}
    {#if layoutAvailable}
      <div class="native-layout-controls" role="group" aria-label={t("labels.align")}>
        <label>
          {t("labels.align")}
          <select
            aria-label={t("labels.align")}
            value=""
            onchange={(event) => {
              const [axis, position] = event.currentTarget.value.split(":");
              if ((axis === "x" || axis === "y") &&
                  (position === "start" || position === "center" || position === "end")) {
                layoutSelection({ kind: "align", alignment: { axis, position } });
              }
              event.currentTarget.value = "";
            }}
          >
            <option value="" disabled>{t("native.choose")}</option>
            <option value="x:start">{t("labels.alignLeft")}</option>
            <option value="x:center">{t("labels.centerHorizontally")}</option>
            <option value="x:end">{t("labels.alignRight")}</option>
            <option value="y:start">{t("labels.alignTop")}</option>
            <option value="y:center">{t("labels.centerVertically")}</option>
            <option value="y:end">{t("labels.alignBottom")}</option>
          </select>
        </label>
        {#if layoutUnits >= 3}
          <button
            onclick={() => layoutSelection({ kind: "distribute", distribution: { axis: "x", space: "between" } })}
            title={t("labels.distributeHorizontally")}
          >{t("labels.distributeHorizontally")}</button>
          <button
            onclick={() => layoutSelection({ kind: "distribute", distribution: { axis: "y", space: "between" } })}
            title={t("labels.distributeVertically")}
          >{t("labels.distributeVertically")}</button>
        {/if}
      </div>
    {/if}
    {#if layerAvailable}
      <div class="native-layer-controls" role="group" aria-label={t("labels.layers")}>
        <button onclick={() => moveLayer("bottom")} title={t("labels.sendToBack")}>⇤</button>
        <button onclick={() => moveLayer("back")} title={t("labels.sendBackward")}>←</button>
        <button onclick={() => moveLayer("forward")} title={t("labels.bringForward")}>→</button>
        <button onclick={() => moveLayer("top")} title={t("labels.bringToFront")}>⇥</button>
      </div>
    {/if}
    {#if selectedIds.length}
      <button onclick={() => actions.execute("toggleWrap")} title="W">{t("labels.toggleWrap")}</button>
      <button onclick={() => actions.execute("copyStyles")} disabled={selectedIds.length !== 1}>{t("labels.copyStyles")}</button>
      <button onclick={() => actions.execute("pasteStyles")} disabled={!styleTargets.length}>{t("labels.pasteStyles")}</button>
      {#if graphSelection && getCoreTextBindingPair(durableScene.elements, selectedIds)}
        <button onclick={() => actions.execute("bindText")}>{t("labels.bindText")}</button>
      {/if}
      {#if graphSelection?.roots.some(el => !!nativeCaptionTarget(durableScene, el))}
        <button onclick={() => actions.execute("unbindText")}>{t("labels.unbindText")}</button>
      {/if}
      {#if styleTargets.length && styleTargets.every(el => el.type === "text")}
        <button onclick={() => actions.execute("wrapTextInContainer")}>{t("labels.createContainerFromText")}</button>
        {#if styleTarget?.type === "text" && !styleTarget.autoResize}
          <button onclick={() => actions.execute("autoResize")}>{t("labels.autoResize")}</button>
        {/if}
      {/if}
      {#if styleTargets.length && styleTargets.every(el => el.type === "line" && el.points.length >= 4)}
        <button onclick={() => actions.execute("togglePolygon")}>{styleTargets.every(el => el.type === "line" && el.polygon) ? t("labels.polygon.breakPolygon") : t("labels.polygon.convertToPolygon")}</button>
      {/if}
    {/if}
    {#if styleTargets.length && styleTargets.every(canConvertIndependentShape)}
      {#if styleTargets.every(el => ["rectangle","diamond","ellipse"].includes(el.type))}
        <label>{t("labels.shapeSwitch")}
          <select aria-label={t("labels.shapeSwitch")} value={commonValue(styleTargets, el => el.type) ?? ""} onchange={(event) => actions.execute("toggleShapeSwitch", event.currentTarget.value)}>
            <option value="" disabled>{t("native.mixed")}</option><option value="rectangle">{t("toolBar.rectangle")}</option><option value="diamond">{t("toolBar.diamond")}</option><option value="ellipse">{t("toolBar.ellipse")}</option>
          </select>
        </label>
      {:else if styleTargets.every(el => el.type === "line" || el.type === "arrow")}
        <label>{t("labels.shapeSwitch")}
          <select aria-label={t("labels.shapeSwitch")} value={commonValue(styleTargets, el => el.type === "line" ? "line" : el.roundness ? "curvedArrow" : "sharpArrow") ?? ""} onchange={(event) => actions.execute("toggleShapeSwitch", event.currentTarget.value)}>
            <option value="" disabled>{t("native.mixed")}</option><option value="line">{t("toolBar.line")}</option><option value="sharpArrow">{t("labels.arrowtype_sharp")}</option><option value="curvedArrow">{t("labels.arrowtype_round")}</option>
          </select>
        </label>
      {/if}
    {/if}
    {#if selectedEmbed}
      {#if canEditNativeEmbed(durableScene, selectedEmbed)}<button onclick={() => selectedEmbed?.type === "embeddable" && openEmbedEditor(selectedEmbed, true)}>{t("labels.link.editEmbed")}</button>{/if}
      {#if selectedEmbed.link && canActivateNativeEmbed(durableScene, selectedEmbed) && resolveNativeEmbed(selectedEmbed.link)}
        <button onclick={() => selectedEmbed && activateEmbed(selectedEmbed)}>{t("buttons.embeddableInteractionButton")}</button>
      {/if}
    {:else if styleTarget && selectedIds.length === 1}
      <button onclick={() => actions.execute("hyperlink")}>{t(styleTarget.link ? "labels.link.edit" : "labels.link.create")}</button>
      {#if styleTarget.link && isSafeNativeLink(styleTarget.link)}
        {#if isCurrentDocumentLink(styleTarget.link)}
          <button onclick={() => navigateElementLink(styleTarget.link!)}>{t("elementLink.title")}</button>
        {:else}
          <a href={styleTarget.link} target="_blank" rel="noopener noreferrer">{t("native.openLink")}</a>
        {/if}
      {/if}
    {/if}
    {#if arrowheadTargets.length && !appState.selectedLinearElement?.isEditing}
        <fieldset class="native-arrowheads">
          <legend>{t("labels.arrowheads")}</legend>
          {#each ["start", "end"] as position}
            <label>{t(position === "start" ? "native.arrowheadStart" : "native.arrowheadEnd")}
              <select aria-label={t(position === "start" ? "native.arrowheadStart" : "native.arrowheadEnd")}
                value={arrowheadValue(position as "start" | "end")}
                onchange={(event) => changeArrowhead(position as "start" | "end", event.currentTarget.value)}>
                <option value="" disabled>{t("native.mixed")}</option>
                {#each ARROWHEAD_CHOICES as choice}
                  <option value={choice ?? "none"}>{t(`labels.arrowhead_${choice ?? "none"}` as Parameters<typeof t>[0])}</option>
                {/each}
              </select>
            </label>
          {/each}
        </fieldset>
    {/if}
    {#if styleTarget}
      <div class="native-style-controls" role="group" aria-label={t("headings.selectedShapeActions")}>
        {#if styleTargets.every(el => el.type !== "image")}
          <label title={t("labels.changeStroke")}>
            {t("colorPicker.color")} {commonValue(styleTargets, el => el.strokeColor) === undefined ? `(${t("native.mixed")})` : ""}
            <input
              type="color"
              aria-label={t("labels.stroke")}
              value={colorForInput(commonValue(styleTargets, el => el.strokeColor) ?? "")}
              onchange={(event) => changeStyle({ key: "strokeColor", value: event.currentTarget.value })}
            />
          </label>
        {/if}
        {#if styleTargets.every(el => ["rectangle", "ellipse", "diamond", "line", "stickynote"].includes(el.type))}
          <label>
            {t("labels.fill")}
            <select
              aria-label={t("labels.fill")}
              value={commonValue(styleTargets, el => el.backgroundColor === "transparent" ? "none" : "color") ?? ""}
              onchange={(event) => changeStyle({ key: "backgroundColor", value: event.currentTarget.value === "none" ? "transparent" : fillForInput(styleTarget.backgroundColor) })}
            >
              {#if !styleTargets.some(el => el.type === "stickynote")}<option value="none">{t("colors.transparent")}</option>{/if}
              <option value="color">{t("colorPicker.color")}</option>
            </select>
            {#if styleTargets.some(el => el.backgroundColor !== "transparent")}
              <input
                type="color"
                aria-label={t("labels.background")}
                value={fillForInput(commonValue(styleTargets, el => el.backgroundColor) ?? "")}
                onchange={(event) => changeStyle({ key: "backgroundColor", value: event.currentTarget.value })}
              />
              <select
                aria-label={t("labels.fill")}
                value={commonValue(styleTargets, el => el.fillStyle) ?? ""}
                onchange={(event) => changeStyle({ key: "fillStyle", value: event.currentTarget.value as "hachure" | "cross-hatch" | "solid" | "zigzag" })}
              >
              <option value="" disabled>{t("native.mixed")}</option>
                <option value="hachure">{t("labels.hachure")}</option>
                <option value="cross-hatch">{t("labels.crossHatch")}</option>
                <option value="solid">{t("labels.solid")}</option>
                <option value="zigzag">{t("labels.zigzag")}</option>
              </select>
            {/if}
          </label>
        {/if}
        {#if styleTargets.every(el => el.type !== "image" && el.type !== "text")}
          <label>
            {t("labels.strokeWidth")}
            <select
              aria-label={t("labels.strokeWidth")}
              value={commonStrokeWidth ?? ""}
              onchange={(event) => actions.execute("changeStrokeWidth", event.currentTarget.value)}
            >
              <option value="" disabled>{t("native.mixed")}</option>
              <option value="thin">1</option>
              <option value="medium">2</option>
              <option value="bold">4</option>
            </select>
          </label>
          <label>
            {t("labels.strokeStyle")}
            <select
              aria-label={t("labels.strokeStyle")}
              value={commonValue(styleTargets, el => el.strokeStyle) ?? ""}
              onchange={(event) => changeStyle({ key: "strokeStyle", value: event.currentTarget.value as "solid" | "dashed" | "dotted" })}
            >
              <option value="" disabled>{t("native.mixed")}</option>
              <option value="solid">{t("labels.solid")}</option>
              <option value="dashed">{t("labels.strokeStyle_dashed")}</option>
              <option value="dotted">{t("labels.strokeStyle_dotted")}</option>
            </select>
          </label>
          <label>
            {t("labels.sloppiness")}
            <select
              aria-label={t("labels.sloppiness")}
              value={commonValue(styleTargets, el => el.roughness) ?? ""}
              onchange={(event) => changeStyle({ key: "roughness", value: Number(event.currentTarget.value) as 0 | 1 | 2 })}
            >
              <option value="" disabled>{t("native.mixed")}</option>
              <option value="0">{t("labels.arrowhead_none")}</option>
              <option value="1">{t("labels.normal")}</option>
              <option value="2">{t("labels.cartoonist")}</option>
            </select>
          </label>
        {/if}
        {#if styleTargets.every(el => ["rectangle", "diamond", "line", "image", "stickynote"].includes(el.type))}
          <label>
            {t("labels.edges")}
            <select
              aria-label={t("labels.edges")}
              value={commonValue(styleTargets, el => el.roundness ? "round" : "sharp") ?? ""}
              onchange={(event) => changeStyle({ key: "roundness", value: event.currentTarget.value as "round" | "sharp" })}
            >
              <option value="" disabled>{t("native.mixed")}</option>
              <option value="sharp">{t("labels.sharp")}</option>
              <option value="round">{t("labels.round")}</option>
            </select>
          </label>
        {/if}
        <label>
          {t("labels.opacity")} {commonValue(styleTargets, el => el.opacity) ?? t("native.mixed")}
          <input
            type="range"
            min="0"
            max="100"
            step="10"
            value={commonValue(styleTargets, el => el.opacity) ?? 100}
            aria-label={t("labels.opacity")}
            onchange={(event) => changeStyle({ key: "opacity", value: Number(event.currentTarget.value) })}
          />
        </label>
      </div>
    {/if}
    {#if typographyTarget}
      <div class="native-typography-controls" role="group" aria-label={t("labels.fontFamily")}>
        <label>
          {t("labels.fontFamily")}
          <select
            aria-label={t("labels.fontFamily")}
            value={commonValue(typographyTargets, el => el.fontFamily) ?? ""}
            onchange={(event) => changeTypography({ key: "fontFamily", value: Number(event.currentTarget.value) as FontFamilyValues })}
          >
              <option value="" disabled>{t("native.mixed")}</option>
            <option value={FONT_FAMILY.Excalifont}>Excalifont</option>
            <option value={FONT_FAMILY.Virgil}>Virgil</option>
            <option value={FONT_FAMILY.Helvetica}>Helvetica</option>
            <option value={FONT_FAMILY.Cascadia}>Cascadia</option>
            <option value={FONT_FAMILY.Nunito}>Nunito</option>
          </select>
        </label>
        <label>
          {t("labels.fontSize")}
          <select
            aria-label={t("labels.fontSize")}
            value={commonValue(typographyTargets, el => el.fontSize) ?? ""}
            onchange={(event) => changeTypography({ key: "fontSize", value: Number(event.currentTarget.value) })}
          >
              <option value="" disabled>{t("native.mixed")}</option>
            {#each [12, 16, 20, 24, 28, 36, 48, 64, 72] as size}
              <option value={size}>{size}</option>
            {/each}
          </select>
        </label>
        <label>
          {t("labels.textAlign")}
          <select
            aria-label={t("labels.textAlign")}
            value={commonValue(typographyTargets, el => el.textAlign) ?? ""}
            onchange={(event) => changeTypography({ key: "textAlign", value: event.currentTarget.value as ExcalidrawTextElement["textAlign"] })}
          >
              <option value="" disabled>{t("native.mixed")}</option>
            <option value="left">{t("labels.left")}</option>
            <option value="center">{t("labels.center")}</option>
            <option value="right">{t("labels.right")}</option>
          </select>
        </label>
      </div>
    {/if}
    {#if selectedIds.length > 1}<span class="zoom">{t("native.selectedCount", { count: selectedIds.length })}</span>{/if}
    {#if selectedId && scene.elements.some(el => el.id === selectedId && coreElbowSegmentHandles(scene, el, appState).length)}
      <span class="zoom">{t("native.elbowHint")}</span>
    {/if}
    {#if selectedId && scene.elements.some(el => el.id === selectedId && !el.isDeleted && !el.locked && el.type !== "embeddable" && isNativeShape(el))}
      <button onclick={() => actions.execute("linkToElement")}>{t("labels.linkToElement")}</button>
    {/if}
    {#if linkSelection}
      <button onclick={() => actions.execute("copyElementLink")} disabled={!!gesture || !!multiDraft || !!textEditor}>{t("buttons.copyLink")}</button>
    {/if}
    {#if selectedId && scene.elements.some((element) => element.id === selectedId && canEditLinearInDocument(scene, element))}
      {#if appState.selectedLinearElement?.isEditing}
        <button onclick={() => actions.execute("finalize")}>{t("buttons.done")}</button>
        <button onclick={() => actions.execute("deleteSelectedElements")} disabled={!appState.selectedLinearElement.selectedPointsIndices?.length}>{t("labels.delete")}</button>
        <button onclick={() => actions.execute("duplicateSelection")} disabled={!appState.selectedLinearElement.selectedPointsIndices?.length}>{t("labels.duplicateSelection")}</button>
      {:else}
        <button onclick={() => actions.execute("toggleLinearEditor")}>{t("labels.lineEditor.edit")}</button>
      {/if}
      <span class="zoom">{t("native.pointHint")}</span>
    {:else if selectedId && scene.elements.some((element) => element.id === selectedId &&
      !!coreElbowEndpoints(scene, element))}
      <span class="zoom">{t("native.elbowBindHint")}</span>
    {/if}
    <button disabled={!selectedIds.length} onclick={() => fitView("selection")} title="Shift+2">{t("helpDialog.zoomToSelection")}</button>
    <button disabled={!selectedIds.length} onclick={() => actions.execute("deleteSelectedElements")}>{t("labels.delete")}</button>
    </div>
    {/if}
    {/if}
    {#if actionError}<span role="alert" class="zoom">{actionError}</span>{/if}
  </div>

  {#if currentHint}<div class="native-hint">{currentHint}</div>{/if}
  {#if statsSummary && !appState.zenModeEnabled}
    <aside class="native-stats" aria-label={t("stats.title")}>
      <div class="search-nav"><strong>{t("stats.title")}</strong><span></span><button onclick={() => actions.execute("stats")} aria-label={t("buttons.close")}>×</button></div>
      <dl>
        <dt>{t("stats.shapes")}</dt><dd>{statsSummary.count}</dd>
        <dt>{t("stats.scene")}</dt><dd>{statsSummary.all.width} × {statsSummary.all.height}</dd>
        <dt>{t("stats.selected")}</dt><dd>{statsSummary.selected}</dd>
        {#if statsSummary.selected}<dt>{t("stats.width")} × {t("stats.height")}</dt><dd>{statsSummary.selection.width} × {statsSummary.selection.height}</dd>{/if}
      </dl>
      {#if statsFields.length}
        <div class="stats-fields">
          <strong>{t("stats.elementProperties")}</strong>
          {#each statsFields as field (field.property)}
            <StatsNumberInput {field} label={statsLabel(field.property)} document={durableScene}
              selectionKey={statsSelectionKey} disabled={!!gesture || !!multiDraft || !!textEditor || !!appState.viewModeEnabled || (!!statsDrag && statsDrag.property !== field.property)}
              onCommit={(value, source, key) => applyStats(field.property, value, source, key)}
              onDragStart={(source, key) => startStatsDrag(field.property, source, key)}
              onDrag={(delta, step, finalize) => moveStatsDrag(field.property, delta, step, finalize)}
              onDragCancel={() => { if (statsDrag?.property === field.property) cancelStatsDrag(); }} />
          {/each}
        </div>
      {/if}
    </aside>
  {/if}
  {#if helpOpen}
    <NativeModal label={t("helpDialog.shortcuts")} onClose={() => helpOpen = false}>
      <div class="native-palette">
        <strong>{t("helpDialog.shortcuts")}</strong>
        <dl class="native-shortcuts">
          {#each ["selection", "rectangle", "diamond", "ellipse", "arrow", "line", "freedraw", "text", "stickynote", "bucketfill", "autoshape", "image", "eraser", "frame", "laser", "hand"] as name}
            <dt>{t(`toolBar.${name}` as Parameters<typeof t>[0])}</dt><dd>{toolShortcut(name)}</dd>
          {/each}
          <dt>{t("labels.arrowtype_elbowed")}</dt><dd>{toolShortcut("elbow")}</dd>
          <dt>{t("buttons.undo")}</dt><dd>{getShortcutKey("CtrlOrCmd+Z")}</dd>
          <dt>{t("buttons.redo")}</dt><dd>{getShortcutKey("CtrlOrCmd+Shift+Z")}</dd>
          <dt>{t("helpDialog.editText")}</dt><dd>Enter</dd>
          <dt>{t("helpDialog.editLineArrowPoints")}</dt><dd>{getShortcutKey("Ctrl+Enter")}</dd>
          <dt>{t("helpDialog.movePageUpDown")}</dt><dd>PageUp / PageDown</dd>
          <dt>{t("helpDialog.movePageLeftRight")}</dt><dd>Shift+PageUp / Shift+PageDown</dd>
          <dt>{t("helpDialog.title")}</dt><dd>?</dd>
        </dl>
        <button onclick={() => helpOpen = false}>{t("buttons.close")}</button>
      </div>
    </NativeModal>
  {/if}
  {#if exportOpen}
    <NativeModal label={t("imageExportDialog.header")} busy={exportingNative} onClose={() => exportOpen = false}>
      <div class="native-palette">
        <strong>{t("imageExportDialog.header")}</strong>
        <label>{t("labels.fileTitle")} <input bind:this={exportNameInput} bind:value={projectNameDraft} onchange={() => actions.execute("changeProjectName", projectNameDraft.trim() || null)} /></label>
        <label><input type="checkbox" checked={appState.exportBackground} onchange={(event) => actions.execute("changeExportBackground", event.currentTarget.checked)} /> {t("imageExportDialog.label.withBackground")}</label>
        <label><input type="checkbox" checked={appState.exportEmbedScene} onchange={(event) => actions.execute("changeExportEmbedScene", event.currentTarget.checked)} /> {t("imageExportDialog.label.embedScene")}</label>
        <label><input type="checkbox" checked={appState.exportWithDarkMode} onchange={(event) => actions.execute("exportWithDarkMode", event.currentTarget.checked)} /> {t("imageExportDialog.label.darkMode")}</label>
        <label>{t("imageExportDialog.label.scale")} <select value={appState.exportScale} onchange={(event) => actions.execute("changeExportScale", Number(event.currentTarget.value))}>{#each [1,2,3,4] as scale}<option value={scale}>{scale}×</option>{/each}</select></label>
        <label><input type="checkbox" bind:checked={exportSelection} disabled={!selectedIds.length} /> {t("imageExportDialog.label.onlySelected")}</label>
        <div class="search-nav">
          <button disabled={exportingNative} onclick={() => void saveImage("png")}>PNG</button>
          <button disabled={exportingNative} onclick={() => void saveImage("svg")}>SVG</button>
          {#if probablySupportsClipboardBlob}<button disabled={exportingNative} onclick={() => void saveImage("clipboard")}>{t("imageExportDialog.button.copyPngToClipboard")}</button>{/if}
        </div>
        {#if exportError}<p role="alert">{exportError}</p>{/if}
        <button disabled={exportingNative} onclick={() => exportOpen = false}>{t("buttons.close")}</button>
      </div>
    </NativeModal>
  {/if}
  {#if searchOpen}
    <aside class="native-search" aria-label={t("search.title")} onkeydown={(event) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeSearch(); }
      else if (event.key === "Enter" || event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault(); event.stopPropagation(); stepSearch(event.key === "ArrowUp" || event.shiftKey ? -1 : 1);
      }
    }}>
      <input bind:this={searchInput} bind:value={searchQuery} placeholder={t("search.placeholder")} aria-label={t("search.title")} />
      <div class="search-nav">
        <span aria-live="polite">{searchPending ? "…" : searchItems.length ? (searchIndex + 1) + " / " + searchItems.length : searchQuery ? t("search.noMatch") : ""}</span>
        <button onclick={() => stepSearch(-1)} disabled={!searchItems.length}>↑</button>
        <button onclick={() => stepSearch(1)} disabled={!searchItems.length}>↓</button>
        <button onclick={closeSearch} aria-label={t("buttons.close")}>×</button>
      </div>
      <div class="palette-results">
        {#each searchItems as match, index (match.element.id + ":" + match.index)}
          <button id={"native-search-" + index} class:active={searchIndex === index} onclick={() => highlightSearch(index, true)}>{match.preview.previewText}</button>
        {/each}
      </div>
    </aside>
  {/if}
  {#if linkPicker}
    <form class="native-toolbar" aria-label={t("elementLink.title")} onsubmit={(event) => { event.preventDefault(); finishLinkPicker(linkPickerDraft.trim()); }}>
      <strong>{t("elementLink.title")}</strong><span>{t("elementLink.desc")}</span>
      <input bind:value={linkPickerDraft} placeholder="https://…" aria-label={t("labels.link.label")} onkeydown={(event) => { if (event.key === "Escape") { event.preventDefault(); closeLinkPicker(); } }} />
      <button type="submit" disabled={!linkPickerDraft.trim()}>{t("buttons.save")}</button>
      <button type="button" onclick={() => closeLinkPicker()}>{t("buttons.cancel")}</button>
    </form>
  {/if}
  {#if appState.showHyperlinkPopup === "editor" && linkTarget}
    <form class="native-toolbar" onsubmit={(event) => { event.preventDefault(); saveLink(); }}>
      <input bind:this={linkInput} bind:value={linkDraft} placeholder="https://…" aria-label={t("labels.link.label")} onkeydown={(event) => { if (event.key === "Escape") { event.preventDefault(); closeLinkEditor(); } }} />
      <button type="submit">{t("buttons.save")}</button>
      <button type="button" onclick={closeLinkEditor}>{t("buttons.cancel")}</button>
    </form>
  {/if}
  {#if paletteOpen}
    <NativeModal label={t("commandPalette.title")} onClose={closePalette} onKeys={paletteKeys}>
      <div class="native-palette">
        <input bind:this={paletteInput} bind:value={paletteQuery} oninput={() => paletteIndex = 0} placeholder={t("commandPalette.search.placeholder")} aria-label={t("commandPalette.title")} role="combobox" aria-expanded="true" aria-controls="native-palette-list" aria-activedescendant={paletteResults[paletteIndex] ? "native-command-" + paletteIndex : undefined} />
        <div class="palette-results" id="native-palette-list" role="listbox" aria-label={t("commandPalette.title")}>
          {#each paletteResults as command, index (command.name)}
            <button id={"native-command-" + index} role="option" aria-selected={paletteIndex === index} class:active={paletteIndex === index} onclick={() => runPalette(command.name)}>{command.label}</button>
          {:else}
            <p>{t("commandPalette.search.noMatch")}</p>
          {/each}
        </div>
        <button onclick={closePalette}>{t("buttons.close")}</button>
      </div>
    </NativeModal>
  {/if}

  {#if imageError}
    <div class="warning" role="alert">{imageError}</div>
  {/if}
  {#if unsupported > 0}
    <div class="warning" role="status">
      {t("native.unsupported", { count: unsupported })}
      {#if compatibilityEditorAvailable}{t("native.compatibilityHint")}{/if}
    </div>
  {/if}

  {#if libraryOpen && !appState.viewModeEnabled && !appState.zenModeEnabled}
    <section class="native-toolbar" aria-label={t("toolBar.library")}>
      <input class="file-input" type="file" accept=".excalidrawlib"
        bind:this={libraryInput} onchange={importLibrary} aria-label={t("native.importLibrary")} />
      <button onclick={() => libraryInput.click()}>{t("native.importLibrary")}</button>
      <button disabled={!library.length} onclick={exportLibrary}>{t("native.exportLibrary")}</button>
      <button disabled={!selectedIds.length} onclick={() => actions.execute("addToLibrary")}>{t("labels.addToLibrary")}</button>
      {#each library as item, index (item.id)}
        <div role="group" aria-label={item.name || t("native.libraryItem", { index: index + 1 })}>
          <button onclick={() => insertLibraryItem(item)}>{item.name || t("native.libraryItem", { index: index + 1 })} ({item.elements.length})</button>
          <button aria-label={t("native.removeLibraryItem", { index: index + 1 })} onclick={() => onLibraryChange?.(library.filter((entry) => entry.id !== item.id))}>×</button>
        </div>
      {/each}
      {#if libraryError}<span role="alert">{libraryError}</span>{/if}
    </section>
  {/if}
  <div
    class="native-viewport"
    class:hand={tool === "hand" || spacePan || appState.viewModeEnabled}
    class:panning={gesture?.action === "pan"}
    class:text-tool={tool === "text"}
    class:bucket-picker={bucketPickerActive && tool === "bucketfill" && !appState.viewModeEnabled && !spacePan}
    role="application"
    tabindex="0"
    aria-label={t("labels.drawingCanvas")}
    bind:this={viewport}
    onpointerdown={pointerDown}
    onpointermove={pointerMove}
    onpointerleave={() => { if (!gesture && !multiDraft) { clearBindingFeedback(); bucketPickerPreview = null; } }}
    onpointerup={pointerUp}
    onpointercancel={pointerCancel}
    onlostpointercapture={(event) => {
      // A capture released and immediately reacquired during pinch promotion
      // may deliver its old lost-capture event afterwards.
      if (!viewport.hasPointerCapture(event.pointerId) && (gesture?.pointerId === event.pointerId || touchPoints.has(event.pointerId))) pointerCancel(event);
    }}
    ondblclick={doubleClick}
    oncontextmenu={canvasContextMenu}
    onkeydown={handleKeys}
    oncopy={(event) => actions.execute("copy", event)}
    oncut={(event) => actions.execute("cut", event)}
    onpaste={(event) => actions.execute("paste", event)}
    ondragover={dragOver}
    ondrop={dropFile}
  >
    <canvas bind:this={canvas}></canvas>
    <canvas class="interactive-canvas" bind:this={overlayCanvas} aria-hidden="true"></canvas>
    {#if bucketPickerActive && tool === "bucketfill" && !appState.viewModeEnabled && bucketPickerPreview}
      <div class="bucket-picker-preview" aria-hidden="true"
        style:background={bucketPickerPreview.color}
        style:left={Math.max(0, Math.min(bucketPickerPreview.x + 12, viewSize.x - 28)) + "px"}
        style:top={Math.max(0, Math.min(bucketPickerPreview.y + 12, viewSize.y - 28)) + "px"}></div>
    {/if}
    {#if activeEmbedElement && activeEmbedData && (!gesture || gesture.action === "pan") && !embedDraft}
      <div class="native-embed-clip" class:clipped={!!activeEmbedClip} class:navigating={gesture?.action === "pan"}
        style:left={activeEmbedClip ? (activeEmbedClip.x * zoom + pan.x) + "px" : "0px"}
        style:top={activeEmbedClip ? (activeEmbedClip.y * zoom + pan.y) + "px" : "0px"}
        style:width={activeEmbedClip ? (activeEmbedClip.width * zoom) + "px" : "100%"}
        style:height={activeEmbedClip ? (activeEmbedClip.height * zoom) + "px" : "100%"}
        style:border-radius={activeEmbedClip ? FRAME_STYLE.radius + "px" : undefined}>
      <div class="native-embed" role="group" aria-label={t("toolBar.embeddable")}
        style:left={((activeEmbedElement.x - (activeEmbedClip?.x ?? 0)) * zoom + (activeEmbedClip ? 0 : pan.x)) + "px"}
        style:top={((activeEmbedElement.y - (activeEmbedClip?.y ?? 0)) * zoom + (activeEmbedClip ? 0 : pan.y)) + "px"}
        style:width={Math.max(1, activeEmbedElement.width * zoom) + "px"} style:height={Math.max(1, activeEmbedElement.height * zoom) + "px"}
        style:transform={"rotate(" + activeEmbedElement.angle + "rad)"}
        onpointerdown={(event) => event.stopPropagation()} ondblclick={(event) => event.stopPropagation()}>
        {#key activeEmbedData.link}
          <iframe title={t("toolBar.embeddable")}
            src={activeEmbedData.data.type === "document" ? undefined : activeEmbedData.data.link}
            srcdoc={activeEmbedData.data.type === "document" ? activeEmbedData.data.srcdoc(theme) : undefined}
            referrerpolicy="no-referrer" sandbox="allow-scripts allow-forms allow-popups allow-presentation" allowfullscreen></iframe>
        {/key}
      </div>
      </div>
      <button class="embed-close" aria-label={t("buttons.close")}
        onpointerdown={(event) => event.stopPropagation()} ondblclick={(event) => event.stopPropagation()}
        onclick={closeActiveEmbed}>×</button>
    {/if}
    {#if textEditor}
      <textarea
        class="text-input"
        class:standalone-edit={!!standaloneTextLayout}
        bind:this={textInput}
        bind:value={textEditor.value}
        dir="auto"
        spellcheck={false}
        aria-label={t("helpDialog.editText")}
        placeholder={t("native.textPlaceholder")}
        style:left={((standaloneTextLayout?.x ?? textEditor.at.x) * zoom + pan.x) + "px"}
        style:top={((standaloneTextLayout?.y ?? textEditor.at.y) * zoom + pan.y) + "px"}
        style:font-size={((standaloneTextLayout?.fontSize ?? textEditor.fontSize) * zoom) + "px"}
        style:font-family={getFontFamilyString({ fontFamily: standaloneTextLayout?.fontFamily ?? textEditor.fontFamily })}
        style:line-height={String(standaloneTextLayout?.lineHeight ?? textEditor.lineHeight)}
        style:text-align={standaloneTextLayout?.textAlign ?? textEditor.textAlign}
        style:color={applyDarkModeFilter(standaloneTextLayout?.strokeColor ?? textEditor.strokeColor, theme === "dark")}
        style:opacity={(standaloneTextLayout?.opacity ?? textEditor.opacity) / 100}
        style:transform={`rotate(${standaloneTextLayout?.angle ?? textEditor.angle}rad)`}
        style:transform-origin={standaloneTextLayout ? `${standaloneTextLayout.width * zoom / 2}px ${standaloneTextLayout.height * zoom / 2}px` : "center"}
        style:width={standaloneTextLayout ? (Math.max(standaloneTextLayout.width, textEditor.value ? 1 : nativeTextEditorMinWidth(textEditor)) * zoom + 1 + "px") : textEditor.width === null ? undefined : (Math.max(180, textEditor.width * zoom + 8) + "px")}
        style:height={standaloneTextLayout ? (Math.max(1, standaloneTextLayout.height * zoom) + 1 + "px") : undefined}
        style:white-space={standaloneTextLayout?.autoResize ? "pre" : undefined}
        style:overflow-wrap={standaloneTextLayout && !standaloneTextLayout.autoResize ? "anywhere" : undefined}
        onpointerdown={(event) => event.stopPropagation()}
        onpointerup={() => void followNativeCaret()}
        oninput={handleNativeTextInput}
        oncompositionend={handleNativeTextInput}
        onkeyup={(event) => { if (!event.isComposing) void followNativeCaret(); }}
        onkeydown={textKeyDown}
        onblur={finishText}
      ></textarea>
    {/if}
  </div>
  {#if contextMenu}
    <NativeContextMenu commands={contextMenu.commands} x={contextMenu.x} y={contextMenu.y} onRun={runContextCommand} onClose={() => closeContextMenu()} />
  {/if}
  {#if chartDraft}
    <NativePasteChartDialog data={chartDraft.data} rawText={chartDraft.rawText} {theme}
      onInsert={insertPastedChart} onClose={() => chartDraft = null} />
  {/if}
  {#if embedDraft}
    <EmbedLinkDialog initial={embedDraft.draft.link ?? ""} onSave={saveEmbedLink} onCancel={() => { embedDraft = null; setTool("selection"); }} />
  {/if}
</div>

<style>
  .native-embed-clip { position: absolute; z-index: 3; pointer-events: none; }
  .native-embed-clip.clipped { overflow: hidden; }
  .native-embed { position: absolute; pointer-events: auto; background: var(--native-surface, white); border: 1px solid #9995; }
  .native-embed iframe { display: block; width: 100%; height: 100%; border: 0; }
  .native-embed-clip.navigating .native-embed { pointer-events: none; }
  .embed-close { position: absolute; inset-inline-end: 12px; top: 12px; z-index: 4; min-width: 32px; min-height: 32px; border: 1px solid #9995; border-radius: 6px; background: var(--native-surface, white); color: var(--native-text, #1b1b1f); cursor: pointer; }
  .native-hint { position: absolute; bottom: 12px; left: 50%; transform: translateX(-50%); max-width: 85%; pointer-events: none; padding: 6px 12px; border-radius: 6px; background: #000a; color: white; font-size: 12px; text-align: center; }
  .native-stats { position: absolute; inset-inline-end: 12px; bottom: 12px; z-index: 15; width: min(250px, calc(100% - 24px)); padding: 12px; background: var(--native-surface, white); color: var(--native-text, #1b1b1f); border: 1px solid #9995; border-radius: 10px; }
  .native-stats dl { display: grid; grid-template-columns: 1fr auto; gap: 5px 12px; font-size: 13px; }
  .native-stats dd { margin: 0; font-variant-numeric: tabular-nums; }
  .stats-fields { display: grid; gap: 7px; padding-top: 10px; border-top: 1px solid #9995; }
  .native-stats { max-height: 65%; overflow: auto; }

  .native-search { position: absolute; z-index: 20; inset-inline-end: 12px; top: 100px; width: min(320px, calc(100% - 24px)); display: grid; gap: 8px; padding: 12px; background: var(--native-surface, white); color: var(--native-text, #1b1b1f); border: 1px solid #9995; border-radius: 10px; box-shadow: 0 6px 24px #0002; }
  .native-search input { font: inherit; padding: 8px; min-width: 0; }
  .search-nav { display: flex; align-items: center; gap: 6px; }
  .search-nav span { flex: 1; }

  .native-palette { display: grid; gap: 8px; width: 100%; color: inherit; }
  .native-palette input { padding: 10px; font: inherit; }
  .palette-results { display: grid; gap: 2px; max-height: min(50vh, 400px); overflow: auto; }
  .native-shortcuts { display: grid; grid-template-columns: 1fr auto; gap: 8px 16px; }
  .native-shortcuts dd { margin: 0; font-family: monospace; }
  .palette-results button { text-align: start; padding: 9px; border: 0; background: transparent; color: inherit; cursor: pointer; }
  .palette-results button.active { background: #6965db22; }

  .native-shell { height: 100%; display: flex; flex-direction: column; min-height: 0; min-width: 0; position: relative; }
  .native-main-toolbar { flex: 0 0 auto; display: block !important; padding: 0 !important; max-height: 42dvh; overflow-y: auto; }
  .native-tool-strip, .native-action-strip { display: flex; gap: 6px; align-items: center; padding: 8px 12px; flex-wrap: wrap; min-width: 0; }
  .native-action-strip { border-top: 1px solid var(--native-border, #dadae2); }
  .native-action-strip[hidden] { display: none; }
  .native-arrowheads { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; border: 0; margin: 0; padding: 0; }
  .native-arrowheads legend { font-size: 0.8em; }
  @media (max-width: 700px), (pointer: coarse) {
    .native-tool-strip { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: thin; }
    .native-tool-strip button { flex: 0 0 auto; white-space: nowrap; }
    .native-toolbar button, .native-toolbar select { min-height: 44px; }
    .native-toolbar input[type="color"] { min-width: 44px; min-height: 44px; }
    .native-layout-controls, .native-style-controls, .native-typography-controls { min-width: 0; flex-wrap: wrap; }
    .native-toolbar .zoom { white-space: normal; }
    .native-viewport .text-input { max-width: 100%; min-width: min(180px, 100%); }
    .native-selection-actions { max-height: 24dvh; overflow: auto; align-content: flex-start; }
    .native-main-toolbar { max-height: 37dvh; }
    .native-search { top: 8px; max-height: 65dvh; overflow: auto; }
    .native-stats { max-height: 48dvh; }
  }
  .native-toolbar {
    z-index: 1; display: flex; gap: 6px; flex-wrap: wrap; align-items: center;
    padding: 8px 12px; border-bottom: 1px solid var(--native-border, #dedee4); background: var(--native-surface, white); color: var(--native-text, #20232b);
  }
  .native-toolbar button {
    padding: 5px 9px; border: 1px solid var(--native-border, #dadae2); background: var(--native-surface, white); color: inherit;
    border-radius: 7px; font-size: 12px; cursor: pointer;
  }
  .native-toolbar button.active, .native-toolbar button[aria-pressed="true"] { background: var(--native-selected, #e8e7fa); border-color: #7771d0; }
  .native-toolbar button:disabled { opacity: 0.45; cursor: default; }
  .native-layout-controls {
    display: flex; gap: 4px; align-items: center;
    padding-left: 6px; border-left: 1px solid #dadae2;
  }
  .native-layout-controls label {
    display: flex; align-items: center; gap: 4px; font-size: 12px;
  }
  .native-layout-controls select { font-size: 12px; max-width: 170px; }
  .native-typography-controls {
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
    padding: 4px 6px; border-left: 1px solid #dadae2;
  }
  .native-typography-controls label { display: flex; align-items: center; gap: 4px; font-size: 12px; }
  .native-typography-controls select { max-width: 120px; font-size: 12px; }
  .native-layer-controls {
    display: flex; gap: 3px; align-items: center;
    padding-left: 6px; border-left: 1px solid #dadae2;
  }
  .native-style-controls {
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
    padding: 4px 6px; border-left: 1px solid #dadae2;
  }
  .native-style-controls label {
    display: flex; align-items: center; gap: 4px; white-space: nowrap;
    font-size: 12px;
  }
  .native-style-controls select { max-width: 115px; font-size: 12px; }
  .native-style-controls input[type="color"] { width: 27px; height: 25px; padding: 1px; }
  .native-style-controls input[type="range"] { width: 75px; }
  .file-input { display: none; }
  .separator { height: 22px; width: 1px; background: #dadae2; margin: 0 3px; }
  .zoom { font-size: 12px; white-space: nowrap; }
  .warning {
    padding: 6px 12px; font-size: 12px; background: #fff0c2; color: #674900;
  }
  .native-viewport {
    flex: 1; min-height: 0; min-width: 0; position: relative; overflow: hidden;
    outline-offset: -2px; cursor: crosshair; touch-action: none;
  }
  .native-viewport.hand { cursor: grab; }
  .native-viewport.panning { cursor: grabbing; }
  .native-viewport.text-tool { cursor: text; }
  .native-viewport.bucket-picker { cursor: crosshair; }
  .bucket-picker-preview { position: absolute; z-index: 3; pointer-events: none; width: 24px; height: 24px; border-radius: 4px; border: 1px solid white; box-shadow: 0 0 0 1px #222; }
  .native-viewport canvas { display: block; width: 100%; height: 100%; }
  .interactive-canvas { position: absolute; inset: 0; pointer-events: none; z-index: 1; }
  .text-input {
    position: absolute; z-index: 2; min-width: 180px; min-height: 68px;
    padding: 4px; border: 1px solid #6965db; border-radius: 3px;
    background: transparent; color: var(--native-text, #20232b); font-family: sans-serif;
    line-height: 1.25; resize: both;
  }
  .native-viewport .text-input.standalone-edit {
    box-sizing: border-box; min-width: 1px; min-height: 1px; max-width: none;
    padding: 0; border: 0; outline: 1px solid #6965db; border-radius: 0;
    resize: none; overflow: hidden;
  }
</style>

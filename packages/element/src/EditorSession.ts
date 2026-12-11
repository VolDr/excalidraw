import { FONT_FAMILY, getLineHeight, ROUNDNESS } from "@excalidraw/common";
import { getTextAnchorRatios } from "./newElement";
import { redrawTextBoundingBox } from "./textElement";
import { normalizeText } from "./textMeasurements";
import { updateBoundElements } from "./binding";
import { ARROWHEAD_CHOICES } from "./arrowheads";
import { cropElement, getUncroppedImageElement, uncropElementSides, moveCropRegion } from "./cropElement";
import type { TransformHandleDirection } from "./transformHandles";
import { pointFrom, pointRotateRads } from "@excalidraw/math";
import type { ElementsMap, SceneElementsMap } from "./types";
import { CaptureUpdateAction, Store, StoreSnapshot } from "./store";
import { History } from "./History";
import { CoreEditorController, type CoreEditorTransactionResult } from "./EditorController";
import { getCommonBounds } from "./bounds";
import { editCoreLinearGraph, type CoreLinearEdit } from "./linearGraphEditing";
import { getCoreArrowRaisePlan, getCoreArrowRaiseTarget, raiseCoreBoundArrow } from "./zindex";
import { getCoreGraphDefects, isCoreGraphTransitionValid } from "./EditorGraph";
import { newElementWith } from "./mutateElement";
import { syncInvalidIndicesImmutable, syncMovedIndices, validateFractionalIndices } from "./fractionalIndex";
import type { Alignment } from "./align";
import type { Distribution } from "./distribute";
import type { Arrowhead, ExcalidrawElement, ExcalidrawTextElement, FillStyle, FontFamilyValues, StrokeStyle } from "./types";
import { duplicateElements } from "./duplicate";
import type { AppState, NullableGridSize } from "../../excalidraw/types";
import {
  CoreEditorHistory,
  type CoreEditorDocumentLike,
  type CoreHistoryStateTransition,
} from "./EditorHistory";

/**
 * Adopt a transaction into an immutable document without losing unknown scene
 * fields, embedded files, fractional indices, unrelated object identities or
 * revision bookkeeping. The original core alone computes element geometry.
 *
 * Scene construction can normalize imported fractional indices before the
 * transaction starts; those incidental changes must never leak into the file.
 */
export const applyCoreDocumentTransaction = <TDoc extends CoreEditorDocumentLike>(
  source: TDoc,
  tx: CoreEditorTransactionResult,
  options: { allowReorder?: boolean } = {},
): TDoc => {
  if (
    tx.elements.length !== source.elements.length ||
    tx.baseline.length !== source.elements.length
  ) {
    throw new Error("Document transaction changed element count");
  }
  const sources = new Map(source.elements.map((element) => [element.id, element]));
  const baselines = new Map(tx.baseline.map((entry) => [entry.id, entry]));
  if (
    sources.size !== source.elements.length ||
    baselines.size !== tx.baseline.length ||
    tx.elements.some((element) => !sources.has(element.id) || !baselines.has(element.id)) ||
    new Set(tx.elements.map((element) => element.id)).size !== sources.size
  ) {
    throw new Error("Document transaction changed element identities");
  }
  const reordered = tx.elements.some(
    (element, index) => element.id !== source.elements[index].id,
  );
  if (reordered && !options.allowReorder) {
    throw new Error("Reorder requires an explicit core document command");
  }

  let changed = reordered;
  const elements = tx.elements.map((updated) => {
    const original = sources.get(updated.id)!;
    const baseline = baselines.get(updated.id)!;
    if (!tx.changedIds.has(updated.id)) return original;
    // A displaced neighbor may change array position while keeping its
    // original Excalidraw fractional index and element data intact.
    // Reusing that object preserves shape-cache/React revision semantics.
    if (
      options.allowReorder &&
      updated.index === baseline.index &&
      updated.version === baseline.version &&
      updated.versionNonce === baseline.versionNonce &&
      sameElementAsideFromOrder(original, updated)
    ) return original;
    changed = true;
    const revisionDelta = updated.version - baseline.version;
    const next = {
      ...updated,
      index: options.allowReorder ? updated.index : original.index,
      version: original.version + Math.max(0, revisionDelta),
    } as ExcalidrawElement;
    return revisionDelta <= 0 ? newElementWith(next, {}, true) : next;
  });
  return changed ? ({ ...source, elements } as TDoc) : source;
};

const hasValidDocumentOrder = (
  elements: readonly ExcalidrawElement[],
): boolean => {
  try {
    validateFractionalIndices(elements, {
      includeBoundTextValidation: false,
      shouldThrow: true,
      ignoreLogs: true,
    });
    return true;
  } catch {
    return false;
  }
};

/** Reordering may edit only the array order, index and Excalidraw revision. */
const sameElementAsideFromOrder = (
  before: ExcalidrawElement,
  after: ExcalidrawElement,
): boolean => {
  const strip = (element: ExcalidrawElement) => {
    const { index, version, versionNonce, updated, ...stable } = element;
    return stable;
  };
  return JSON.stringify(strip(before)) === JSON.stringify(strip(after));
};

/**
 * The original fractional-index reconciler owns insertion ordering.
 * Existing valid elements and unknown document fields retain identity.
 */
export const indexCoreInsertedElements = <TDoc extends CoreEditorDocumentLike>(
  previous: TDoc,
  next: TDoc,
): TDoc => {
  if (next.elements.length <= previous.elements.length) return next;
  const ids = new Set(next.elements.map((element) => element.id));
  if (
    ids.size !== next.elements.length ||
    !previous.elements.every((element) => ids.has(element.id))
  ) return next;
  try {
    const indexed = syncInvalidIndicesImmutable(next.elements);
    if (!indexed) return next;
    let changed = false;
    const elements = next.elements.map((element) => {
      const corrected = indexed.get(element.id) ?? element;
      if (corrected !== element) changed = true;
      return corrected;
    });
    return changed ? ({ ...next, elements } as TDoc) : next;
  } catch {
    // A malformed imported document must not be discarded on insertion.
    return next;
  }
};

export type CoreEditorStyleChange =
  | { key: "strokeColor"; value: string }
  | { key: "backgroundColor"; value: string }
  | { key: "strokeWidth"; value: 1 | 2 | 4 }
  | { key: "strokeStyle"; value: StrokeStyle }
  | { key: "fillStyle"; value: FillStyle }
  | { key: "roughness"; value: 0 | 1 | 2 }
  | { key: "roundness"; value: "round" | "sharp" }
  | { key: "opacity"; value: number }
  | { key: "startArrowhead" | "endArrowhead"; value: Arrowhead | null };

export type CoreEditorTypographyChange =
  | { key: "fontFamily"; value: FontFamilyValues }
  | { key: "fontSize"; value: number }
  | { key: "textAlign"; value: ExcalidrawTextElement["textAlign"] };

const isHexColor = (value: string) => /^#[0-9a-f]{6}$/i.test(value);

/** Apply an existing Excalidraw property update without framework state. */
const updateCoreStyle = (
  element: ExcalidrawElement,
  change: CoreEditorStyleChange,
): ExcalidrawElement => {
  switch (change.key) {
    case "strokeColor":
      if (!isHexColor(change.value) || element.type === "image") {
        return element;
      }
      break;
    case "backgroundColor":
      if (
        element.type !== "rectangle" &&
        element.type !== "ellipse" &&
        element.type !== "diamond" &&
        element.type !== "line"
      ) {
        return element;
      }
      if (change.value !== "transparent" && !isHexColor(change.value)) {
        return element;
      }
      break;
    case "strokeWidth":
      if (
        ![1, 2, 4].includes(change.value) ||
        element.type === "image" ||
        element.type === "text"
      ) {
        return element;
      }
      break;
    case "strokeStyle":
      if (
        !["solid", "dashed", "dotted"].includes(change.value) ||
        element.type === "image" ||
        element.type === "text"
      ) {
        return element;
      }
      break;
    case "fillStyle":
      if (
        !["hachure", "cross-hatch", "solid", "zigzag"].includes(change.value) ||
        !["rectangle", "ellipse", "diamond", "line"].includes(element.type)
      ) {
        return element;
      }
      break;
    case "roughness":
      if (
        ![0, 1, 2].includes(change.value) ||
        element.type === "image" ||
        element.type === "text"
      ) {
        return element;
      }
      break;
    case "roundness":
      if (
        !["rectangle", "diamond", "line", "image"].includes(element.type) ||
        (change.value !== "round" && change.value !== "sharp")
      ) {
        return element;
      }
      break;
    case "opacity":
      if (
        !Number.isFinite(change.value) ||
        change.value < 0 ||
        change.value > 100 ||
        !Number.isInteger(change.value)
      ) {
        return element;
      }
      break;
    case "startArrowhead":
    case "endArrowhead":
      if (
        element.type !== "arrow" ||
        element.elbowed ||
        element.startBinding ||
        element.endBinding ||
        !ARROWHEAD_CHOICES.includes(
          change.value,
        )
      ) {
        return element;
      }
      break;
  }

  // Narrow discriminated keys for TypeScript and keep updates structurally
  // typed against Excalidraw element variants (arrowheads are arrow-only).
  let updated: ExcalidrawElement;
  switch (change.key) {
    case "strokeColor":
      updated = newElementWith(element, { strokeColor: change.value });
      break;
    case "backgroundColor":
      updated = newElementWith(element, { backgroundColor: change.value });
      break;
    case "strokeWidth":
      updated = newElementWith(element, { strokeWidth: change.value });
      break;
    case "strokeStyle":
      updated = newElementWith(element, { strokeStyle: change.value });
      break;
    case "fillStyle":
      updated = newElementWith(element, { fillStyle: change.value });
      break;
    case "roughness":
      updated = newElementWith(element, { roughness: change.value });
      break;
    case "roundness": {
      if (!!element.roundness === (change.value === "round")) {
        return element;
      }
      const type = element.type === "diamond" || element.type === "line"
        ? ROUNDNESS.PROPORTIONAL_RADIUS
        : ROUNDNESS.ADAPTIVE_RADIUS;
      updated = newElementWith(element, {
        roundness: change.value === "sharp" ? null : { type },
      });
      break;
    }
    case "opacity":
      updated = newElementWith(element, { opacity: change.value });
      break;
    case "startArrowhead":
      if (element.type !== "arrow") {
        return element;
      }
      updated = newElementWith(element, { startArrowhead: change.value });
      break;
    case "endArrowhead":
      if (element.type !== "arrow") {
        return element;
      }
      updated = newElementWith(element, { endArrowhead: change.value });
      break;
  }
  return updated;
};

/**
 * One framework-independent lifetime for Scene, full typed AppState and
 * Excalidraw's ElementsDelta-based document history.
 *
 * Presentation hosts (React, Svelte, etc.) supply immutable document
 * snapshots and draw their own UI. Gesture previews are ephemeral; a
 * commit(previous, next) records exactly one original input gesture.
 * File imports reset history instead of inheriting another file's stack.
 */
export class CoreEditorSession<
  TDoc extends CoreEditorDocumentLike
> {
  readonly controller: CoreEditorController;
  readonly history = new CoreEditorHistory<TDoc>({ immutableInputs: true });

  private currentDocument: TDoc;
  private disposed = false;
  private collaborative: { store: Store; history: History; unsubscribe: () => void } | null = null;

  constructor(document: TDoc, initialAppState: Partial<AppState> = {}, options: { collaborative?: boolean } = {}) {
    this.currentDocument = document;
    this.controller = new CoreEditorController(document.elements, initialAppState);
    if (options.collaborative) {
      const session = this;
      const store = new Store({
        get state() { return session.controller.getAppState(); },
        scene: { getElementsMapIncludingDeleted: () => session.documentMap(session.currentDocument) },
      });
      const history = new History(store, { maxEntries: 100 });
      const unsubscribe = store.onDurableIncrementEmitter.on((increment) => history.record(increment.delta));
      this.collaborative = { store, history, unsubscribe };
      this.synchronizeCollaborativeDocument(document);
    }
  }

  private documentMap(document: TDoc): SceneElementsMap {
    return new Map(document.elements.map((element) => [element.id, element])) as SceneElementsMap;
  }

  /** A peer update or server revision advances the original Store baseline,
   * without recording a local action or resetting either history stack. */
  synchronizeCollaborativeDocument(document: TDoc, state = this.controller.getAppState()): void {
    this.assertOpen();
    const store = this.collaborative?.store;
    if (!store) return;
    // Keep tombstones in the Store for the original HistoryDelta fallback.
    const elements = this.documentMap(document);
    for (const [id, element] of store.snapshot.elements) {
      if (!elements.has(id) && element.isDeleted) elements.set(id, element);
    }
    store.snapshot = StoreSnapshot.create(elements, state);
  }

  get document(): TDoc {
    this.assertOpen();
    return this.currentDocument;
  }

  get canUndo(): boolean {
    this.assertOpen();
    return this.collaborative ? !this.collaborative.history.isUndoStackEmpty : this.history.canUndo;
  }

  get canRedo(): boolean {
    this.assertOpen();
    return this.collaborative ? !this.collaborative.history.isRedoStackEmpty : this.history.canRedo;
  }

  /**
   * Run the original Excalidraw drag engine from a gesture-start snapshot.
   * Svelte provides only IDs and pointer deltas, not geometry or a graph
   * compatibility policy. Invalid imports are left untouched.
   */
  previewDragDocument(
    original: TDoc,
    selectedIds: readonly string[],
    dx: number,
    dy: number,
    gridSize: NullableGridSize = null,
  ): TDoc {
    this.assertOpen();
    if (
      !selectedIds.length ||
      ![dx, dy].every(Number.isFinite) ||
      (!dx && !dy) ||
      new Set(selectedIds).size !== selectedIds.length
    ) return original;

    const ids = new Set(selectedIds);
    const eligible = new Set(original.elements.filter(el => ids.has(el.id) && !el.isDeleted && !el.locked).map(el => el.id));
    if (eligible.size !== ids.size) return original;
    try {
      const tx = this.controller.previewDragSelection(
        original.elements, ids, dx, dy, gridSize,
      );
      const next = applyCoreDocumentTransaction(original, tx);
      return next !== original &&
        isCoreGraphTransitionValid(original.elements, next.elements)
        ? next : original;
    } catch {
      // Corrupt imported diagrams must not corrupt the live editor.
      return original;
    }
  }

  /**
   * Transform single/multiple selections using Excalidraw's own Scene,
   * transformElements and binding updates. Only core graph invariants gate
   * adoption; no Svelte-specific list of editable element kinds.
   */
  previewTransformDocument(
    original: TDoc,
    selectedIds: readonly string[],
    handle: TransformHandleDirection | "rotate",
    pointer: { x: number; y: number },
    shouldMaintainAspectRatio = selectedIds.length > 1,
    options: { shouldRotateWithDiscreteAngle?: boolean; shouldResizeFromCenter?: boolean } = {},
  ): TDoc {
    this.assertOpen();
    if (
      !selectedIds.length ||
      new Set(selectedIds).size !== selectedIds.length ||
      ![pointer.x, pointer.y].every(Number.isFinite)
    ) return original;
    const ids = new Set(selectedIds);
    const selected = original.elements.filter((element) =>
      ids.has(element.id) &&
      !element.isDeleted && !element.locked
    );
    if (selected.length !== selectedIds.length) return original;

    try {
      // Match the original selection tool's initialPointerDownState center.
      // Rotation needs only a finite center, not a nonzero-area rectangle:
      // collinear horizontal/vertical selections are valid rotation targets.
      const [left, top, right, bottom] = getCommonBounds(selected);
      if (
        ![left, top, right, bottom].every(Number.isFinite) ||
        (handle !== "rotate" && (right <= left || bottom <= top))
      ) return original;
      const tx = this.controller.previewTransformSelection(
        original.elements, ids,
        handle === "rotate" ? "rotation" : handle,
        pointer,
        { x: (left + right) / 2, y: (top + bottom) / 2 },
        shouldMaintainAspectRatio,
        options,
      );
      const next = applyCoreDocumentTransaction(original, tx);
      return next !== original &&
        isCoreGraphTransitionValid(original.elements, next.elements)
        ? next : original;
    } catch {
      return original;
    }
  }

  /** One isolated transaction for ordinary linear graphs, including captions. */
  previewLinearDocument(original: TDoc, id: string, edit: CoreLinearEdit): TDoc {
    this.assertOpen();
    try {
      let valid = false;
      const tx = this.controller.previewTransaction(original.elements, scene => {
        valid = editCoreLinearGraph(scene, id, edit, this.controller.getAppState());
      });
      if (!valid) return original;
      const next = applyCoreDocumentTransaction(original, tx);
      if (!isCoreGraphTransitionValid(original.elements, next.elements)) return original;
      let end: "start" | "end" | null = null;
      if (edit.kind === "focus-drag" || edit.kind === "elbow-endpoint") end = edit.end;
      else if (edit.kind === "arrow-drag") {
        const arrow = original.elements.find(el => el.id === id);
        if (arrow?.type === "arrow") {
          const startMoved = edit.targets.has(0), endMoved = edit.targets.has(arrow.points.length - 1);
          if (startMoved !== endMoved) end = startMoved ? "start" : "end";
        }
      }
      return end && next !== original ? this.previewBoundArrowOrder(next, id, end) : next;
    } catch { return original; }
  }

  private previewBoundArrowOrder(document: TDoc, id: string, end: "start" | "end"): TDoc {
    try {
      const target = getCoreArrowRaiseTarget(document.elements, id, end);
      const plan = target && getCoreArrowRaisePlan(document.elements, id, target);
      if (!plan || !hasValidDocumentOrder(document.elements)) return document;
      const tx = this.controller.previewTransaction(document.elements, scene => raiseCoreBoundArrow(scene, id, end));
      const next = applyCoreDocumentTransaction(document, tx, { allowReorder: true });
      const byId = new Map(document.elements.map(el => [el.id, el]));
      if (!hasValidDocumentOrder(next.elements) ||
          next.elements.some((el, i) => el.id !== plan.ordered[i]?.id) ||
          next.elements.some(el => {
            const old = byId.get(el.id);
            return !old || !sameElementAsideFromOrder(old, el) || ((old.locked || old.isDeleted) && old.index !== el.index);
          })) return document;
      return next;
    } catch { return document; }
  }

  /** The host selects an eligible element; core owns style validation and revisions. */
  previewStyleDocument(
    original: TDoc,
    id: string,
    change: CoreEditorStyleChange,
  ): TDoc {
    this.assertOpen();
    const element = original.elements.find((item) => item.id === id);
    if (!element || element.isDeleted || element.locked) return original;
    const updated = updateCoreStyle(element, change);
    if (updated === element) return original;
    const elements = original.elements.map((item) =>
      item.id === id ? updated : item,
    );
    return isCoreGraphTransitionValid(original.elements, elements)
      ? ({ ...original, elements } as TDoc) : original;
  }

  /** Original text layout, font metrics and anchor preservation in one core preview. */
  previewTypographyDocument(
    original: TDoc,
    id: string,
    change: CoreEditorTypographyChange,
  ): TDoc {
    this.assertOpen();
    const initial = original.elements.find((item) => item.id === id);
    if (!initial || initial.type !== "text" || initial.isDeleted ||
        initial.locked || initial[change.key] === change.value) return original;
    if (change.key === "fontSize" &&
        (!Number.isFinite(change.value) || change.value <= 0)) return original;
    if (change.key === "fontFamily" &&
        !Object.values(FONT_FAMILY).includes(change.value)) return original;
    if (change.key === "textAlign" &&
        !["left", "center", "right"].includes(change.value)) return original;
    try {
      const tx = this.controller.previewTransaction(original.elements, (core) => {
        const element = core.getNonDeletedElement(id);
        if (!element || element.type !== "text") return;
        const container = initial.containerId
          ? core.getNonDeletedElement(initial.containerId) : null;
        if (initial.containerId && (!container || container.locked ||
            !container.boundElements?.some((ref) => ref.type === "text" && ref.id === id))) return;
        if (change.key === "fontFamily") {
          core.mutateElement(element, {
            fontFamily: change.value,
            lineHeight: getLineHeight(change.value),
          });
        } else if (change.key === "fontSize") {
          core.mutateElement(element, { fontSize: change.value, baseFontSize: null });
        } else {
          core.mutateElement(element, { textAlign: change.value });
        }
        redrawTextBoundingBox(element, container ?? null, core);
        const updated = core.getNonDeletedElement(id);
        if (!container && updated?.type === "text" && change.key !== "textAlign") {
          const anchor = getTextAnchorRatios(initial);
          core.mutateElement(updated, {
            x: initial.x + (initial.width - updated.width) * anchor.x,
            y: initial.y + (initial.height - updated.height) * anchor.y,
          });
        }
      });
      const next = applyCoreDocumentTransaction(original, tx);
      return isCoreGraphTransitionValid(original.elements, next.elements) ? next : original;
    } catch {
      return original;
    }
  }

  /** Edit an existing reciprocal caption using the original layout and binding lifecycle. */
  previewCaptionDocument(
    original: TDoc,
    labelId: string,
    containerId: string,
    value: string,
  ): TDoc {
    this.assertOpen();
    const originalText = normalizeText(value.trimEnd());
    const label = original.elements.find((item) => item.id === labelId);
    const container = original.elements.find((item) => item.id === containerId);
    if (!originalText || !label || label.type !== "text" || label.isDeleted ||
        label.locked || label.containerId !== containerId ||
        label.originalText === originalText || !container || container.isDeleted ||
        container.locked ||
        !container.boundElements?.some((ref) => ref.type === "text" && ref.id === labelId)) {
      return original;
    }
    try {
      const tx = this.controller.previewTransaction(original.elements, (core) => {
        const text = core.getNonDeletedElement(labelId);
        const owner = core.getNonDeletedElement(containerId);
        if (!text || text.type !== "text" || !owner) return;
        const width = owner.width;
        const height = owner.height;
        core.mutateElement(text, { originalText, text: originalText });
        redrawTextBoundingBox(text, owner, core);
        if (owner.type !== "arrow" && (owner.width !== width || owner.height !== height)) {
          updateBoundElements(owner, core);
        }
      });
      const next = applyCoreDocumentTransaction(original, tx);
      return isCoreGraphTransitionValid(original.elements, next.elements) ? next : original;
    } catch {
      return original;
    }
  }

  /** Original crop geometry; the host supplies decoded image dimensions and intent. */
  previewImageCropDocument(
    original: TDoc,
    id: string,
    intent: { kind: "reset" } | { kind: "center"; width: number; height: number } |
      { kind: "handle"; width: number; height: number; handle: TransformHandleDirection; point: { x: number; y: number }; shouldResizeFromCenter?: boolean; shouldMaintainAspectRatio?: boolean } |
      { kind: "uncrop"; handle: TransformHandleDirection; mirrored?: boolean } |
      { kind: "move"; width: number; height: number; offset: { x: number; y: number } },
  ): TDoc {
    this.assertOpen();
    const element = original.elements.find((item) => item.id === id);
    if (!element || element.type !== "image" || element.locked || element.isDeleted ||
        element.width <= 0 || element.height <= 0) return original;
    const elementsMap = new Map(original.elements.map((item) => [item.id, item])) as ElementsMap;
    try {
      let next: ExcalidrawElement;
      if (intent.kind === "reset") {
        if (!element.crop) return original;
        const restored = getUncroppedImageElement(element, elementsMap);
        if (restored.crop !== null) return original;
        next = newElementWith(element, {
          x: restored.x, y: restored.y, width: restored.width, height: restored.height, crop: null,
        });
      } else if (intent.kind === "uncrop") {
        const update = uncropElementSides(element, elementsMap, intent.handle, intent.mirrored);
        if (!update) return original;
        next = newElementWith(element, update);
      } else if (intent.kind === "move") {
        if (![intent.width, intent.height].every((n) => Number.isFinite(n) && n > 0) ||
            ![intent.offset.x, intent.offset.y].every(Number.isFinite)) return original;
        const crop = moveCropRegion(element, elementsMap, intent.width, intent.height, intent.offset);
        if (!crop || crop === element.crop) return original;
        next = newElementWith(element, { crop });
      } else if (intent.kind === "handle") {
        if (![intent.width, intent.height].every((n) => Number.isFinite(n) && n > 0) ||
            ![intent.point.x, intent.point.y].every(Number.isFinite)) return original;
        next = newElementWith(element, cropElement(element, elementsMap, intent.handle,
          intent.width, intent.height, intent.point.x, intent.point.y, {
            shouldResizeFromCenter: intent.shouldResizeFromCenter,
            shouldMaintainAspectRatio: intent.shouldMaintainAspectRatio,
          }));
      } else {
        if (![intent.width, intent.height].every((n) => Number.isFinite(n) && n > 0)) return original;
        const center = pointFrom(element.x + element.width / 2, element.y + element.height / 2);
        const pointer = pointRotateRads(
          pointFrom(element.x + element.width * 0.9, element.y + element.height * 0.9),
          center, element.angle,
        );
        const update = cropElement(
          element, elementsMap, "se", intent.width, intent.height,
          pointer[0], pointer[1],
          { shouldResizeFromCenter: true, shouldMaintainAspectRatio: true },
        );
        next = newElementWith(element, update);
      }
      if (next === element || next.width <= 0 || next.height <= 0 ||
          ![next.x, next.y, next.width, next.height].every(Number.isFinite)) return original;
      const elements = original.elements.map((item) => item.id === id ? next : item);
      return isCoreGraphTransitionValid(original.elements, elements)
        ? ({ ...original, elements } as TDoc) : original;
    } catch {
      return original;
    }
  }

  /** Original Excalidraw alignment and distribution, including groups. */
  previewLayoutDocument(
    original: TDoc,
    selectedIds: readonly string[],
    action: { kind: "align"; alignment: Alignment } |
      { kind: "distribute"; distribution: Distribution },
  ): TDoc {
    this.assertOpen();
    const minimum = action.kind === "align" ? 2 : 3;
    if (
      selectedIds.length < minimum ||
      new Set(selectedIds).size !== selectedIds.length ||
      selectedIds.some((id) => !original.elements.some((element) =>
        element.id === id && !element.isDeleted && !element.locked
      ))
    ) return original;
    try {
      const tx = this.controller.previewLayoutSelection(
        original.elements, selectedIds, action,
      );
      const next = applyCoreDocumentTransaction(original, tx);
      return next !== original &&
        isCoreGraphTransitionValid(original.elements, next.elements)
        ? next : original;
    } catch {
      return original;
    }
  }

  /**
   * Original Excalidraw layer movement with its fractional-index repair.
   * Unlike geometry transactions, reordering is allowed to return a new
   * element array order, while retaining exact IDs, group ancestry, bindings
   * and all non-index content from the imported document.
   */
  previewReorderDocument(
    original: TDoc,
    selectedIds: readonly string[],
    direction: "back" | "forward" | "bottom" | "top",
  ): TDoc {
    this.assertOpen();
    if (
      !selectedIds.length ||
      new Set(selectedIds).size !== selectedIds.length ||
      !hasValidDocumentOrder(original.elements) ||
      selectedIds.some((id) => !original.elements.some((element) =>
        element.id === id && !element.isDeleted && !element.locked
      ))
    ) return original;
    try {
      const tx = this.controller.previewReorderSelection(
        original.elements, selectedIds, direction,
      );
      const next = applyCoreDocumentTransaction(original, tx, {
        allowReorder: true,
      });
      if (next === original ||
          !hasValidDocumentOrder(next.elements)) return original;
      const after = new Map(next.elements.map((element) => [element.id, element]));
      if (
        after.size !== original.elements.length ||
        original.elements.some((element) => {
          const updated = after.get(element.id);
          return !updated || !sameElementAsideFromOrder(element, updated);
        })
      ) return original;
      const priorDefects = getCoreGraphDefects(original.elements);
      const nextDefects = getCoreGraphDefects(next.elements);
      return [...nextDefects].every((defect) => priorDefects.has(defect))
        ? next : original;
    } catch {
      return original;
    }
  }

  /**
   * Original addToGroup/removeFromSelectedGroups mutate only group ancestry.
   * Caller supplies a closed set of members (including reciprocal captions).
   * The command refuses all other graph, geometry or document mutations.
   */
  previewGroupMembershipDocument(
    original: TDoc,
    memberIds: ReadonlySet<string>,
    operation: { kind: "add" | "remove"; groupIds: readonly string[] },
  ): TDoc {
    this.assertOpen();
    const groups = new Set(operation.groupIds);
    if (
      !memberIds.size || !groups.size ||
      groups.size !== operation.groupIds.length ||
      (operation.kind === "add" && groups.size !== 1) ||
      operation.groupIds.some((id) => typeof id !== "string" || !id) ||
      memberIds.size !== original.elements.filter((element) =>
        memberIds.has(element.id) && !element.isDeleted && !element.locked
      ).length
    ) return original;
    if (
      operation.kind === "add" &&
      original.elements.some((element) =>
        element.groupIds.some((id) => groups.has(id))
      )
    ) return original;

    try {
      const tx = this.controller.previewGroupMembership(
        original.elements, memberIds, operation,
      );
      const next = applyCoreDocumentTransaction(original, tx);
      if (next === original) return original;
      const byId = new Map(next.elements.map((element) => [element.id, element]));
      const stable = (element: ExcalidrawElement) => {
        const {
          groupIds, index, version, versionNonce, updated, ...unchanged
        } = element;
        return unchanged;
      };
      for (const previous of original.elements) {
        const updated = byId.get(previous.id);
        if (
          !updated ||
          !sameElementAsideFromOrder(previous, updated) &&
            JSON.stringify(stable(previous)) !== JSON.stringify(stable(updated)) ||
          previous.index !== updated.index
        ) return original;
        const expectedGroups = memberIds.has(previous.id)
          ? operation.kind === "add"
            ? [...previous.groupIds, operation.groupIds[0]]
            : previous.groupIds.filter((groupId) => !groups.has(groupId))
          : previous.groupIds;
        if (
          JSON.stringify(updated.groupIds) !== JSON.stringify(expectedGroups)
        ) return original;
      }
      const priorDefects = getCoreGraphDefects(original.elements);
      const nextDefects = getCoreGraphDefects(next.elements);
      return [...nextDefects].every((defect) => priorDefects.has(defect))
        ? next : original;
    } catch {
      return original;
    }
  }

  /**
   * Duplicate whole validated selections using the original Excalidraw
   * duplicateElements lifecycle, including nested groups, bound text,
   * reciprocal arrows and file references. The host still decides which
   * imported selections are editable; no Svelte ID/geometry copy loop.
   */
  previewDuplicateDocument(
    original: TDoc,
    selectedIds: readonly string[],
    offset = 24,
  ): { document: TDoc; ids: string[] } {
    this.assertOpen();
    const unchanged = { document: original, ids: [] as string[] };
    if (
      !selectedIds.length ||
      new Set(selectedIds).size !== selectedIds.length ||
      !Number.isFinite(offset) || Math.abs(offset) > 1e5
    ) return unchanged;

    try {
      // Duplicate from isolated copies; core can mutate original elements
      // while repairing reciprocal bindings and fractional indices.
      const copies = structuredClone(original.elements);
      const byId = new Map(copies.map((element) => [element.id, element]));
      if (
        byId.size !== copies.length ||
        selectedIds.some((id) =>
          !byId.has(id) ||
          byId.get(id)!.isDeleted ||
          byId.get(id)!.locked
        )
      ) return unchanged;

      const selection = new Map(selectedIds.map((id) => [id, byId.get(id)!]));
      const selectedRoots = new Set(selectedIds.filter((id) => {
        const element = byId.get(id)!;
        return element.type !== "text" || !element.containerId;
      }));
      const outerGroups = new Set(
        [...selectedRoots].map((id) => byId.get(id)!.groupIds.at(-1))
          .filter((id): id is string => !!id),
      );
      // Duplicate a complete selected group as one unit. Without the
      // original selectedGroupIds state, duplicateElements treats every
      // child as an independent duplication and splits nested groups.
      const selectedGroupIds = Object.fromEntries(
        [...outerGroups].filter((groupId) =>
          copies.filter((element) =>
            !element.isDeleted &&
            element.groupIds.includes(groupId) &&
            (element.type !== "text" || !element.containerId)
          ).every((element) => selectedRoots.has(element.id))
        ).map((groupId) => [groupId, true]),
      );
      const duplicated = duplicateElements({
        type: "in-place",
        elements: copies,
        idsOfElementsToDuplicate: selection,
        appState: { editingGroupId: null, selectedGroupIds },
        randomizeSeed: true,
        overrides: ({ origElement }) => ({
          x: origElement.x + offset,
          y: origElement.y + offset,
        }),
      });
      const newItems = duplicated.duplicatedElements;
      const newIds = new Set(newItems.map((element) => element.id));
      const mappedSelection = selectedIds.map((id) =>
        duplicated.origIdToDuplicateId.get(id),
      );
      if (
        !newItems.length ||
        newIds.size !== newItems.length ||
        newItems.some((element) =>
          byId.has(element.id) ||
          ![element.x, element.y, element.width, element.height]
            .every(Number.isFinite)
        ) ||
        mappedSelection.some((id) => !id || !newIds.has(id)) ||
        duplicated.elementsWithDuplicates.length !==
          original.elements.length + newItems.length
      ) return unchanged;

      // Existing imported files may have missing fractional indices.
      // Prefer the core moved-index algorithm, then let the same core
      // insertion reconciler repair any still-invalid positions.
      let moved: readonly ExcalidrawElement[];
      try {
        moved = syncMovedIndices(
          duplicated.elementsWithDuplicates,
          new Map(newItems.map((element) => [element.id, element])),
        );
      } catch {
        moved = duplicated.elementsWithDuplicates;
      }
      const originalById = new Map(original.elements.map((element) => [
        element.id, element,
      ]));
      const elements = moved.map((element) => {
        const previous = originalById.get(element.id);
        return previous && JSON.stringify(previous) === JSON.stringify(element)
          ? previous : element;
      });
      const proposed = indexCoreInsertedElements(
        original,
        { ...original, elements } as TDoc,
      );
      const allIds = new Set(proposed.elements.map((element) => element.id));
      if (
        allIds.size !== proposed.elements.length ||
        proposed.elements.some((element) =>
          !originalById.has(element.id) && !newIds.has(element.id)
        )
      ) return unchanged;

      const resultingById = new Map(proposed.elements.map((element) => [
        element.id, element,
      ]));
      if (original.elements.some((element) => {
        const after = resultingById.get(element.id);
        return !after || !sameElementAsideFromOrder(element, after);
      })) return unchanged;

      const beforeDefects = getCoreGraphDefects(original.elements);
      const afterDefects = getCoreGraphDefects(proposed.elements);
      if ([...afterDefects].some((defect) => !beforeDefects.has(defect))) {
        return unchanged;
      }
      return {
        document: proposed,
        ids: mappedSelection as string[],
      };
    } catch {
      return unchanged;
    }
  }

  /**
   * Core deletion updates reciprocal links in the same transaction.
   * Imported graphs may have existing defects, but deletion cannot add new
   * dangling references.
   */
  previewDeleteDocument(
    original: TDoc,
    selectedIds: ReadonlySet<string>,
  ): TDoc {
    this.assertOpen();
    if (
      !selectedIds.size ||
      original.elements.filter((element) =>
        selectedIds.has(element.id) && !element.isDeleted
      ).length !== selectedIds.size
    ) return original;
    try {
      const tx = this.controller.previewDeleteElements(
        original.elements, selectedIds,
      );
      const next = applyCoreDocumentTransaction(original, tx);
      if (next === original) return original;
      const before = getCoreGraphDefects(original.elements);
      const after = getCoreGraphDefects(next.elements);
      return [...after].every((defect) => before.has(defect))
        ? next : original;
    } catch {
      return original;
    }
  }

  /**
   * Synchronize external file loads, peer snapshots or gesture previews.
   * This is intentionally not undoable; durable commits are explicit.
   */
  replaceDocument(next: TDoc): void {
    this.assertOpen();
    if (next === this.currentDocument) return;
    const previousElements = this.currentDocument.elements;
    this.currentDocument = next;
    if (next.elements !== previousElements) {
      this.controller.replaceElements(next.elements);
    }
  }

  /**
   * Preserve one undo step per gesture, even when Svelte has previewed
   * intermediate pointer positions. The controller and history agree on the
   * exact next document at the transaction boundary.
   */
  commit(previous: TDoc, next: TDoc, transition?: CoreHistoryStateTransition): TDoc {
    this.assertOpen();
    if (previous === next) return next;
    const indexed = indexCoreInsertedElements(previous, next);
    if (this.collaborative) {
      this.synchronizeCollaborativeDocument(previous, transition?.before);
      const { store } = this.collaborative;
      store.scheduleCapture();
      store.commit(this.documentMap(indexed), transition?.after ?? this.controller.getAppState());
      // History owns the same bounded stack policy as lossless file history.
    } else {
      this.history.commit(previous, indexed, transition);
    }
    this.replaceDocument(indexed);
    return indexed;
  }

  undo(current: TDoc = this.document): TDoc {
    this.assertOpen();
    if (!this.canUndo) return current;
    if (this.collaborative) return this.applyCollaborativeHistory(current, "undo");
    let restored: AppState | undefined;
    const next = this.history.undo(current, {
      current: this.controller.getAppState(),
      restore: state => { restored = state; },
    });
    this.replaceDocument(next);
    if (restored) this.controller.setAppState(restored);
    return next;
  }

  redo(current: TDoc = this.document): TDoc {
    this.assertOpen();
    if (!this.canRedo) return current;
    if (this.collaborative) return this.applyCollaborativeHistory(current, "redo");
    let restored: AppState | undefined;
    const next = this.history.redo(current, {
      current: this.controller.getAppState(),
      restore: state => { restored = state; },
    });
    this.replaceDocument(next);
    if (restored) this.controller.setAppState(restored);
    return next;
  }

  private applyCollaborativeHistory(current: TDoc, direction: "undo" | "redo"): TDoc {
    const { store, history } = this.collaborative!;
    this.synchronizeCollaborativeDocument(current);
    const result = history[direction](this.documentMap(current), this.controller.getAppState());
    if (!result) return current;
    const [elements, appState] = result;
    // Keep the current room files and metadata; undo applies only the
    // original history delta, not a previous peer scene snapshot.
    const next = { ...current, elements: [...elements.values()] } as TDoc;
    // Restored selections may reference an element resurrected by this delta.
    // Install the new scene first, otherwise setSelection filters it out.
    this.replaceDocument(next);
    this.controller.setAppState(appState);
    store.scheduleAction(CaptureUpdateAction.NEVER);
    store.commit(elements, appState);
    return next;
  }

  reset(document: TDoc): void {
    this.assertOpen();
    this.history.clear();
    this.collaborative?.history.clear();
    this.collaborative?.store.clear();
    this.replaceDocument(document);
    this.controller.setSelection([], null);
    this.synchronizeCollaborativeDocument(document);
  }

  destroy(): void {
    if (this.disposed) return;
    this.collaborative?.unsubscribe();
    this.collaborative?.history.clear();
    this.collaborative?.store.clear();
    this.collaborative = null;
    this.controller.destroy();
    this.history.clear();
    this.disposed = true;
  }

  private assertOpen(): void {
    if (this.disposed) {
      throw new Error("CoreEditorSession has been destroyed");
    }
  }
}

/**
 * Stateless entry point for document consumers (clipboard, command tests)
 * without a persistent editor host. Uses the exact same Scene, binding and
 * graph-validation lifecycle as CoreEditorSession.
 */
export const deleteCoreDocumentElements = <TDoc extends CoreEditorDocumentLike>(
  document: TDoc,
  ids: ReadonlySet<string>,
): TDoc => {
  const session = new CoreEditorSession(document);
  try {
    return session.previewDeleteDocument(document, ids);
  } finally {
    session.destroy();
  }
};

/**
 * Stateless entry point for group commands used in headless consumers and
 * fixtures. Svelte's persistent editor calls the session method directly.
 */
export const changeCoreDocumentGroups = <TDoc extends CoreEditorDocumentLike>(
  document: TDoc,
  ids: ReadonlySet<string>,
  operation: { kind: "add" | "remove"; groupIds: readonly string[] },
): TDoc => {
  const session = new CoreEditorSession(document);
  try {
    return session.previewGroupMembershipDocument(document, ids, operation);
  } finally {
    session.destroy();
  }
};

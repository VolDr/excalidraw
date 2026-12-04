import { ElementsDelta, AppStateDelta } from "./delta";
import { HistoryDelta } from "./History";
import { getObservedAppState } from "./store";
import { newElementWith } from "./mutateElement";
import type { AppState } from "@excalidraw/excalidraw/types";
import { validateFractionalIndices } from "./fractionalIndex";

import type {
  ExcalidrawElement,
  OrderedExcalidrawElement,
  SceneElementsMap,
} from "./types";

/** Works for Excalidraw's full document snapshots, without React or Svelte. */
export type CoreEditorDocumentLike = {
  elements: readonly ExcalidrawElement[];
};

const MAX_UNDO = 100;

type HistoryEntry<TDoc extends CoreEditorDocumentLike> = {
  snapshot: TDoc;
  /** Same HistoryDelta type as Store/History; snapshots retain file payloads. */
  delta: HistoryDelta | null;
  transactional: boolean;
};

const toElementsMap = (
  elements: readonly ExcalidrawElement[],
): SceneElementsMap =>
  new Map(elements.map((element) => [element.id, element])) as SceneElementsMap;

const validIndices = (elements: readonly ExcalidrawElement[]) => {
  try {
    validateFractionalIndices(elements, {
      shouldThrow: true,
      includeBoundTextValidation: false,
      ignoreLogs: true,
    });
    return true;
  } catch {
    return false;
  }
};

/**
 * Original Excalidraw deltas own insertions, tombstones, property changes,
 * ordering and binding repair. A malformed document or delta which cannot
 * reproduce the exact known target remains on the lossless snapshot path.
 */
const calculateCoreDelta = (
  previous: CoreEditorDocumentLike,
  next: CoreEditorDocumentLike,
): ElementsDelta | null => {
  if (
    !validIndices(previous.elements) ||
    !validIndices(next.elements) ||
    new Set(previous.elements.map(el => el.id)).size !== previous.elements.length ||
    new Set(next.elements.map(el => el.id)).size !== next.elements.length
  ) {
    return null;
  }
  try {
    const delta = ElementsDelta.calculate(
      toElementsMap(previous.elements) as Map<string, OrderedExcalidrawElement>,
      toElementsMap(next.elements) as Map<string, OrderedExcalidrawElement>,
    );
    return delta.isEmpty() ? null : delta;
  } catch {
    return null;
  }
};

const normalizeNested = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(normalizeNested);
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, val]) => [key, normalizeNested(val)]),
    );
  }
  return value;
};

const contentSignature = (element: ExcalidrawElement): string =>
  JSON.stringify(normalizeNested(Object.fromEntries(
    Object.entries(element).filter(
      ([key]) => !["version", "versionNonce", "updated"].includes(key),
    ),
  )));

/**
 * Attempt to replay the core's immutable delta on private copies. Verify the
 * full resulting element data against the known safe snapshot (ignoring only
 * version bookkeeping). If an imported/complex scene is incompatible, return
 * null and let the original snapshot history path handle it.
 *
 * Scene metadata and binary files are not tracked by ElementsDelta. They are
 * restored from the snapshot irrespective of the element-delta path.
 */
const applyCoreDelta = <TDoc extends CoreEditorDocumentLike>(
  current: TDoc,
  target: TDoc,
  delta: ElementsDelta | null,
  direction: "undo" | "redo",
  reuseImmutableElements = false,
): TDoc | null => {
  if (
    !delta ||
    !validIndices(current.elements) || !validIndices(target.elements) ||
    new Set(current.elements.map(el => el.id)).size !== current.elements.length
  ) {
    return null;
  }
  try {
    const coreMap = toElementsMap(structuredClone(current.elements));
    const change = direction === "undo" ? delta.inverse() : delta;
    const [updated] = HistoryDelta.applyElementChanges(change, coreMap, toElementsMap(structuredClone(target.elements)));
    // Offline file history retains the exact target's IDs. The original
    // delta may carry additional deleted elements as collaboration tombstones.
    // Only omit tombstones absent from the target, never a live element.
    const expectedIds = new Set(target.elements.map(el => el.id));
    if ([...updated.values()].some(el => !expectedIds.has(el.id) && !el.isDeleted)) return null;
    const elements = [...updated.values()].filter(el => expectedIds.has(el.id));
    if (
      elements.length !== target.elements.length ||
      !validIndices(elements) ||
      elements.some((element, index) =>
        contentSignature(element!) !== contentSignature(target.elements[index])
      )
    ) {
      return null;
    }
    // Only the private replay result may contain nested objects from the
    // delta or history target. Preserve unchanged live element identities;
    // clone changed elements before returning them to the host.
    const live = new Map(reuseImmutableElements ? current.elements.map(el => [el.id, el] as const) : []);
    const restored = elements.map(el => {
      const previous = live.get(el.id);
      return previous && previous.version === el.version && previous.versionNonce === el.versionNonce &&
        previous.updated === el.updated && contentSignature(previous) === contentSignature(el)
        ? previous : structuredClone(el);
    });
    return { ...structuredClone({ ...target, elements: [] }), elements: restored } as TDoc;
  } catch {
    return null;
  }
};

export type CoreHistoryStateTransition = { before: AppState; after: AppState };

type CoreHistoryStateReplay = {
  current: AppState;
  restore: (state: AppState) => void;
};

function restoreSnapshot<TDoc extends CoreEditorDocumentLike>(current: TDoc, entry: HistoryEntry<TDoc>): TDoc {
  const snapshot = structuredClone(entry.snapshot);
  // Keep the historical one-argument API exact. A live session instead
  // restores content as a fresh revision, including when a delta was rejected.
  if (!entry.transactional) return snapshot;
  const live = new Map(current.elements.map(el => [el.id, el]));
  const elements = snapshot.elements.map(el => {
    const old = live.get(el.id);
    if (!old) return newElementWith(el, {}, true);
    if (contentSignature(old) === contentSignature(el)) return old;
    return newElementWith(el, { version: Math.max(old.version, el.version) + 1 }, true);
  });
  return { ...snapshot, elements } as TDoc;
}

function restoreHistoryState<TDoc extends CoreEditorDocumentLike>(
  entry: HistoryEntry<TDoc>, next: TDoc, direction: "undo" | "redo", replay?: CoreHistoryStateReplay,
) {
  if (!replay || !entry.delta || entry.delta.appState.isEmpty()) return;
  const delta = direction === "undo" ? HistoryDelta.inverse(entry.delta).appState : entry.delta.appState;
  try {
    const [state] = delta.applyTo(replay.current, toElementsMap(next.elements));
    replay.restore(state);
  } catch {
    // An imported selection can be stale or malformed; never lose a valid
    // document undo/redo because transient editor state cannot be restored.
  }
}

/**
 * Framework-independent gesture transactions. The original Excalidraw
 * ElementsDelta now handles compatible element-only undo/redo, including its
 * binding repair and revision updates. Full scene snapshots remain a
 * conservative fallback and still hold appState, files, and unknown fields.
 */
export class CoreEditorHistory<
  TDoc extends CoreEditorDocumentLike = CoreEditorDocumentLike
> {
  private past: HistoryEntry<TDoc>[] = [];
  private future: HistoryEntry<TDoc>[] = [];
  private elementSnapshots = new WeakMap<ExcalidrawElement, ExcalidrawElement>();

  /** Session documents use immutable element identities; the legacy public
   * one-argument history API still defensively clones arbitrary input. */
  constructor(private readonly options: { immutableInputs?: boolean } = {}) {}

  private snapshotElements(elements: readonly ExcalidrawElement[], immutable = this.options.immutableInputs): ExcalidrawElement[] {
    if (!immutable) return structuredClone([...elements]);
    return elements.map(el => {
      let copy = this.elementSnapshots.get(el);
      if (!copy) {
        copy = structuredClone(el);
        this.elementSnapshots.set(el, copy);
      }
      return copy;
    });
  }

  private snapshot(document: TDoc, immutable = this.options.immutableInputs): TDoc {
    if (!immutable) return structuredClone(document);
    const elements = this.snapshotElements(document.elements, true);
    // Clone all non-element fields (including files and extension data).
    // Only privately owned element snapshots are shared between entries.
    return { ...structuredClone({ ...document, elements: [] }), elements } as TDoc;
  }

  get canUndo() {
    return this.past.length > 0;
  }

  get canRedo() {
    return this.future.length > 0;
  }

  commit(previous: TDoc, next?: TDoc, state?: CoreHistoryStateTransition) {
    if (previous === next) {
      return;
    }
    const snapshot = this.snapshot(previous, !!next && this.options.immutableInputs);
    const elementsDelta = next ? calculateCoreDelta(snapshot, { elements: this.snapshotElements(next.elements) }) : null;
    const stateDelta = state ? AppStateDelta.calculate(structuredClone(getObservedAppState(state.before)), structuredClone(getObservedAppState(state.after))) : AppStateDelta.empty();
    const delta = elementsDelta || !stateDelta.isEmpty()
      ? HistoryDelta.create(elementsDelta ?? ElementsDelta.empty(), stateDelta) as HistoryDelta : null;
    this.past.push({
      snapshot,
      transactional: !!next && !!this.options.immutableInputs,
      // Preserve the legacy one-argument snapshot API for existing editor
      // integrations. A two-argument transaction uses original ElementsDelta;
      // one-argument callers safely use the full snapshot undo path.
      // Element deltas do not read appState/files. In particular, do not
      // clone the entire embedded image dictionary a second time here.
      delta,
    });
    if (this.past.length > MAX_UNDO) {
      this.past.shift();
    }
    this.future = [];
  }

  undo(current: TDoc, replay?: CoreHistoryStateReplay): TDoc {
    const entry = this.past.pop();
    if (!entry) {
      return current;
    }
    this.future.push({
      snapshot: this.snapshot(current),
      delta: entry.delta,
      transactional: entry.transactional,
    });
    const next = applyCoreDelta(current, entry.snapshot, entry.delta?.elements ?? null, "undo", this.options.immutableInputs) ?? restoreSnapshot(current, entry);
    restoreHistoryState(entry, next, "undo", replay);
    return next;
  }

  redo(current: TDoc, replay?: CoreHistoryStateReplay): TDoc {
    const entry = this.future.pop();
    if (!entry) {
      return current;
    }
    this.past.push({
      snapshot: this.snapshot(current),
      delta: entry.delta,
      transactional: entry.transactional,
    });
    const next = applyCoreDelta(current, entry.snapshot, entry.delta?.elements ?? null, "redo", this.options.immutableInputs) ?? restoreSnapshot(current, entry);
    restoreHistoryState(entry, next, "redo", replay);
    return next;
  }

  clear() {
    this.past = [];
    this.future = [];
    this.elementSnapshots = new WeakMap();
  }
}

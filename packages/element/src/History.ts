import { Emitter } from "@excalidraw/common";
import { HistoryStacks, type HistoryDirection } from "./HistoryStacks";

import {
  CaptureUpdateAction,
  StoreChange,
  StoreDelta,
} from "./store";

import type { StoreSnapshot, Store } from "./store";

import type { SceneElementsMap } from "./types";

import type { AppState } from "@excalidraw/excalidraw/types";

export class HistoryDelta extends StoreDelta {
  /**
   * Apply the delta to the passed elements and appState, does not modify the snapshot.
   */
  public applyTo(
    elements: SceneElementsMap,
    appState: AppState,
    snapshot: StoreSnapshot,
  ): [SceneElementsMap, AppState, boolean] {
    const [nextElements, elementsContainVisibleChange] = HistoryDelta.applyElementChanges(
      this.elements, elements, snapshot.elements,
    );

    const [nextAppState, appStateContainsVisibleChange] = this.appState.applyTo(
      appState,
      nextElements,
    );

    const appliedVisibleChanges =
      elementsContainVisibleChange || appStateContainsVisibleChange;

    return [nextElements, nextAppState, appliedVisibleChanges];
  }

  /** One element replay policy for collaboration and lossless file history. */
  public static applyElementChanges(
    delta: StoreDelta["elements"],
    elements: SceneElementsMap,
    fallback: SceneElementsMap,
  ) {
    return delta.applyTo(elements, fallback, {
      // Undo/redo is a new revision, never a restoration of an old nonce.
      excludedProperties: new Set(["version", "versionNonce"]),
    });
  }

  /**
   * Overriding once to avoid type casting everywhere.
   */
  public static override calculate(
    prevSnapshot: StoreSnapshot,
    nextSnapshot: StoreSnapshot,
  ) {
    return super.calculate(prevSnapshot, nextSnapshot) as HistoryDelta;
  }

  /**
   * Overriding once to avoid type casting everywhere.
   */
  public static override inverse(delta: StoreDelta): HistoryDelta {
    return super.inverse(delta) as HistoryDelta;
  }

  /**
   * Overriding once to avoid type casting everywhere.
   */
  public static override applyLatestChanges(
    delta: StoreDelta,
    prevElements: SceneElementsMap,
    nextElements: SceneElementsMap,
    modifierOptions?: "deleted" | "inserted",
  ) {
    return super.applyLatestChanges(
      delta,
      prevElements,
      nextElements,
      modifierOptions,
    ) as HistoryDelta;
  }
}

export class HistoryChangedEvent {
  constructor(
    public readonly isUndoStackEmpty: boolean = true,
    public readonly isRedoStackEmpty: boolean = true,
  ) {}
}

export class History {
  public readonly onHistoryChangedEmitter = new Emitter<
    [HistoryChangedEvent]
  >();

  private readonly stacks: HistoryStacks<HistoryDelta>;
  public readonly undoStack: HistoryDelta[];
  public readonly redoStack: HistoryDelta[];

  public get isUndoStackEmpty() {
    return !this.stacks.canUndo;
  }

  public get isRedoStackEmpty() {
    return !this.stacks.canRedo;
  }

  constructor(private readonly store: Store, options: { maxEntries?: number } = {}) {
    this.stacks = new HistoryStacks(options.maxEntries);
    // Keep the original public arrays for existing React consumers.
    this.undoStack = this.stacks.past;
    this.redoStack = this.stacks.future;
  }

  public clear() {
    this.stacks.clear();
  }

  /**
   * Record a non-empty local durable increment, which will go into the undo stack..
   * Do not re-record history entries, which were already pushed to undo / redo stack, as part of history action.
   */
  public record(delta: StoreDelta) {
    if (delta.isEmpty() || delta instanceof HistoryDelta) {
      return;
    }

    // construct history entry, so once it's emitted, it's not recorded again
    const historyDelta = HistoryDelta.inverse(delta);

    // A selection-only update does not invalidate redo.
    this.stacks.record(historyDelta, !historyDelta.elements.isEmpty());

    this.onHistoryChangedEmitter.trigger(
      new HistoryChangedEvent(this.isUndoStackEmpty, this.isRedoStackEmpty),
    );
  }

  public undo(elements: SceneElementsMap, appState: AppState) {
    return this.perform(elements, appState, "undo");
  }

  public redo(elements: SceneElementsMap, appState: AppState) {
    return this.perform(elements, appState, "redo");
  }

  private perform(
    elements: SceneElementsMap,
    appState: AppState,
    direction: HistoryDirection,
  ): [SceneElementsMap, AppState] | void {
    try {
      let historyDelta = this.stacks.pop(direction);

      if (!historyDelta) {
        return;
      }

      const action = CaptureUpdateAction.IMMEDIATELY;

      let prevSnapshot = this.store.snapshot;

      let nextElements = elements;
      let nextAppState = appState;
      let containsVisibleChange = false;

      // iterate through the history entries in case they result in no visible changes
      while (historyDelta) {
        try {
          [nextElements, nextAppState, containsVisibleChange] =
            historyDelta.applyTo(nextElements, nextAppState, prevSnapshot);

          const prevElements = prevSnapshot.elements;
          const nextSnapshot = prevSnapshot.maybeClone(
            action,
            nextElements,
            nextAppState,
          );

          const change = StoreChange.create(prevSnapshot, nextSnapshot);
          const delta = HistoryDelta.applyLatestChanges(
            historyDelta,
            prevElements,
            nextElements,
          );

          if (!delta.isEmpty()) {
            // schedule immediate capture, so that it's emitted for the sync purposes
            this.store.scheduleMicroAction({
              action,
              change,
              delta,
            });

            historyDelta = delta;
          }

          prevSnapshot = nextSnapshot;
        } finally {
          this.stacks.pushOpposite(direction, HistoryDelta.inverse(historyDelta));
        }

        if (containsVisibleChange) {
          break;
        }

        historyDelta = this.stacks.pop(direction);
      }

      return [nextElements, nextAppState];
    } finally {
      // trigger the history change event before returning completely
      // also trigger it just once, no need doing so on each entry
      this.onHistoryChangedEmitter.trigger(
        new HistoryChangedEvent(this.isUndoStackEmpty, this.isRedoStackEmpty),
      );
    }
  }

}

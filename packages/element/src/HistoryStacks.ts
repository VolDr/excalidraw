/** Shared bounded undo/redo stack policy for original Store history and
 * lossless file history. Entries may carry different restoration payloads;
 * capture and replay never need a second stack implementation. */
export type HistoryDirection = "undo" | "redo";

export class HistoryStacks<T> {
  readonly past: T[] = [];
  readonly future: T[] = [];

  constructor(private readonly maxEntries = Infinity) {
    if (!(maxEntries === Infinity || Number.isInteger(maxEntries) && maxEntries > 0)) {
      throw new Error("Invalid history capacity");
    }
  }

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  private push(stack: T[], entry: T) {
    stack.push(entry);
    if (stack.length > this.maxEntries) stack.splice(0, stack.length - this.maxEntries);
  }

  record(entry: T, invalidateRedo = true) {
    this.push(this.past, entry);
    if (invalidateRedo) this.future.length = 0;
  }

  pop(direction: HistoryDirection): T | undefined {
    return (direction === "undo" ? this.past : this.future).pop();
  }

  pushOpposite(direction: HistoryDirection, entry: T) {
    this.push(direction === "undo" ? this.future : this.past, entry);
  }

  clear() {
    this.past.length = 0;
    this.future.length = 0;
  }
}

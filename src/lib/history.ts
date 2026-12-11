/** A saved editor state. */
export interface Snapshot {
  value: string;
  selectionStart: number;
  selectionEnd: number;
}

/**
 * Undo/redo stack. Setting a textarea's value from script wipes the browser's
 * own undo history, so the editor keeps its own.
 */
export class History {
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];

  constructor(private readonly limit = 200) {}

  /** Save a state you may want to return to. Clears anything to redo. */
  record(snapshot: Snapshot): void {
    const last = this.past.at(-1);
    if (last && last.value === snapshot.value) return;
    this.past.push(snapshot);
    if (this.past.length > this.limit) this.past.shift();
    this.future = [];
  }

  /** Step back. Returns the state to restore, or undefined if there is none. */
  undo(current: Snapshot): Snapshot | undefined {
    const previous = this.past.pop();
    if (previous) this.future.push(current);
    return previous;
  }

  /** Step forward again after an undo. */
  redo(current: Snapshot): Snapshot | undefined {
    const next = this.future.pop();
    if (next) this.past.push(current);
    return next;
  }

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }
}

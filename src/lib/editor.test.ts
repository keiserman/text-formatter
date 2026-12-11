import { describe, expect, it } from "vitest";
import { History, type Snapshot } from "./history";
import { getStats } from "./stats";

const snap = (value: string): Snapshot => ({ value, selectionStart: 0, selectionEnd: 0 });

describe("History", () => {
  it("undoes and redoes in order", () => {
    const history = new History();
    history.record(snap("a"));
    history.record(snap("b"));
    expect(history.undo(snap("c"))?.value).toBe("b");
    expect(history.undo(snap("b"))?.value).toBe("a");
    expect(history.canUndo).toBe(false);
    expect(history.redo(snap("a"))?.value).toBe("b");
    expect(history.redo(snap("b"))?.value).toBe("c");
    expect(history.canRedo).toBe(false);
  });

  it("clears redo after a new change", () => {
    const history = new History();
    history.record(snap("a"));
    history.undo(snap("b"));
    history.record(snap("a"));
    expect(history.canRedo).toBe(false);
  });

  it("skips duplicate states and respects the limit", () => {
    const history = new History(2);
    history.record(snap("a"));
    history.record(snap("a"));
    history.record(snap("b"));
    history.record(snap("c"));
    expect(history.undo(snap("d"))?.value).toBe("c");
    expect(history.undo(snap("c"))?.value).toBe("b");
    expect(history.canUndo).toBe(false);
  });
});

describe("getStats", () => {
  it("counts an empty string as zero", () => {
    expect(getStats("")).toEqual({ characters: 0, words: 0, lines: 0, readingMinutes: 0 });
  });

  it("counts words, lines and emoji characters", () => {
    const stats = getStats("Don't stop—well-known 3.5 👍🏽\nsecond line");
    expect(stats.words).toBe(6);
    expect(stats.lines).toBe(2);
    expect(stats.characters).toBe(39);
    expect(stats.readingMinutes).toBe(1);
  });
});

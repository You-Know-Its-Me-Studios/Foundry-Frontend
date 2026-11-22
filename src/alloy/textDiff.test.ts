import { describe, expect, it } from "vitest";
import { carryRange, diffLines, diffSummary, unchangedLines } from "./textDiff";

const lines = (...rows: string[]) => rows.join("\n");

/** Length of the longest common subsequence, the reference for a shortest edit script. */
function longestCommon(a: string[], b: string[]) {
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      table[i][j] =
        a[i - 1] === b[j - 1]
          ? table[i - 1][j - 1] + 1
          : Math.max(table[i - 1][j], table[i][j - 1]);
  return table[a.length][b.length];
}

describe("comparing two text iterations", () => {
  it("marks an inserted line and keeps every other line matched", () => {
    const rows = diffLines(lines("a", "b", "c"), lines("a", "x", "b", "c"));
    expect(rows.map(row => row.kind)).toEqual(["same", "added", "same", "same"]);
    expect(rows[1]).toMatchObject({ after: 2, afterText: "x" });
    expect(rows[3]).toMatchObject({ before: 3, after: 4 });
    expect(diffSummary(rows)).toEqual({ added: 1, removed: 0 });
  });
  it("shows a rewritten line as one changed row, not a removal and an addition", () => {
    const rows = diffLines(lines("speed = 4", "jump()"), lines("speed = 6", "jump()"));
    expect(rows[0]).toEqual({
      kind: "changed",
      before: 1,
      after: 1,
      beforeText: "speed = 4",
      afterText: "speed = 6"
    });
    expect(diffSummary(rows)).toEqual({ added: 1, removed: 1 });
  });
  it("handles removed lines, empty text and identical text", () => {
    expect(diffLines(lines("a", "b", "c"), lines("a", "c")).map(row => row.kind)).toEqual([
      "same",
      "removed",
      "same"
    ]);
    expect(diffLines("", "").map(row => row.kind)).toEqual(["same"]);
    expect(diffLines("only", "only")).toHaveLength(1);
  });
  it("finds a shortest edit for arbitrary edits", () => {
    let seed = 7;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let round = 0; round < 60; round++) {
      const make = () =>
        Array.from({ length: Math.floor(random() * 14) }, () => "abcd"[Math.floor(random() * 4)]);
      const a = make(),
        b = make(),
        rows = diffLines(a.join("\n"), b.join("\n"));
      const same = rows.filter(row => row.kind === "same");
      for (const row of same) expect(a[row.before! - 1]).toBe(b[row.after! - 1]);
      expect(same.length).toBe(longestCommon(a.length ? a : [""], b.length ? b : [""]));
      // Every line of both texts appears exactly once, in order.
      expect(rows.flatMap(row => (row.before ? [row.before] : []))).toEqual(
        (a.length ? a : [""]).map((_, index) => index + 1)
      );
      expect(rows.flatMap(row => (row.after ? [row.after] : []))).toEqual(
        (b.length ? b : [""]).map((_, index) => index + 1)
      );
    }
  });
  it("still answers when two texts share almost nothing", () => {
    const a = Array.from({ length: 3000 }, (_, index) => `a${index}`).join("\n"),
      b = Array.from({ length: 3000 }, (_, index) => `b${index}`).join("\n");
    const rows = diffLines(a, b);
    expect(rows).toHaveLength(3000);
    expect(rows.every(row => row.kind === "changed")).toBe(true);
  });
});

describe("carrying an observation's lines to a later iteration", () => {
  const first = lines("import a", "", "function run() {", "  return 1;", "}"),
    second = lines("import a", "import b", "", "function run() {", "  return 1;", "}"),
    third = lines("import a", "import b", "", "function run() {", "  return 2;", "}");
  it("moves the line when text is added above it", () => {
    expect(unchangedLines(diffLines(first, second)).get(3)).toBe(4);
    expect(carryRange([first, second], 3, 5)).toEqual({ startLine: 4, endLine: 6 });
  });
  it("follows it across several iterations and stops when a line is rewritten", () => {
    expect(carryRange([first, second, third], 3, 3)).toEqual({ startLine: 4, endLine: 4 });
    expect(carryRange([first, second, third], 4, 4)).toBeUndefined();
    expect(carryRange([first, second, third], 3, 5)).toBeUndefined();
  });
  it("keeps the same lines when there is nothing later to compare", () => {
    expect(carryRange([first], 2, 3)).toEqual({ startLine: 2, endLine: 3 });
  });
});

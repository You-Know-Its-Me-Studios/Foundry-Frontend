/** Line-level comparison of two text iterations. Runs in the browser; nothing is sent anywhere. */
export type DiffRow = {
  kind: "same" | "changed" | "removed" | "added";
  /** 1-based line numbers; absent on the side that has no line in this row. */
  before?: number;
  after?: number;
  beforeText?: string;
  afterText?: string;
};

/** Edits further apart than this are shown as one replaced block instead of matched line by line. */
const MAX_EDIT_DISTANCE = 2000;

/** Pairs of matching line indexes (before, after), in order, by Myers' shortest edit script. */
function matches(a: string[], b: string[]) {
  const n = a.length,
    m = b.length,
    limit = Math.min(n + m, MAX_EDIT_DISTANCE),
    offset = limit + 1,
    reach = new Int32Array(2 * limit + 3),
    trace: Int32Array[] = [];
  for (let distance = 0; distance <= limit; distance++) {
    trace.push(reach.slice(offset - distance - 1, offset + distance + 2));
    for (let k = -distance; k <= distance; k += 2) {
      let x =
        k === -distance || (k !== distance && reach[offset + k - 1] < reach[offset + k + 1])
          ? reach[offset + k + 1]
          : reach[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      reach[offset + k] = x;
      if (x < n || y < m) continue;
      const pairs: [number, number][] = [];
      for (let step = distance; step > 0; step--) {
        // Row `step` of the trace holds the reach before that step, for diagonals -step-1..step+1.
        const row = trace[step],
          at = (diagonal: number) => row[diagonal + step + 1],
          previous = k === -step || (k !== step && at(k - 1) < at(k + 1)) ? k + 1 : k - 1,
          fromX = at(previous),
          fromY = fromX - previous;
        while (x > fromX && y > fromY && x > 0 && y > 0 && a[x - 1] === b[y - 1]) {
          x--;
          y--;
          pairs.push([x, y]);
        }
        x = fromX;
        y = fromY;
        k = previous;
      }
      while (x > 0 && y > 0) {
        x--;
        y--;
        pairs.push([x, y]);
      }
      return pairs.reverse();
    }
  }
  return null;
}

export function diffLines(before: string, after: string): DiffRow[] {
  const a = before.split("\n"),
    b = after.split("\n");
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length,
    endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const middle = matches(a.slice(start, endA), b.slice(start, endB)) || [];
  const pairs: [number, number][] = [
    ...Array.from({ length: start }, (_, index): [number, number] => [index, index]),
    ...middle.map(([x, y]): [number, number] => [x + start, y + start]),
    ...Array.from({ length: a.length - endA }, (_, index): [number, number] => [
      endA + index,
      endB + index
    ])
  ];
  const rows: DiffRow[] = [];
  let i = 0,
    j = 0;
  const flush = (untilA: number, untilB: number) => {
    // A run of removed lines beside a run of added lines reads as changed lines.
    while (i < untilA && j < untilB)
      rows.push({
        kind: "changed",
        before: i + 1,
        after: j + 1,
        beforeText: a[i++],
        afterText: b[j++]
      });
    while (i < untilA) rows.push({ kind: "removed", before: i + 1, beforeText: a[i++] });
    while (j < untilB) rows.push({ kind: "added", after: j + 1, afterText: b[j++] });
  };
  for (const [x, y] of pairs) {
    flush(x, y);
    rows.push({ kind: "same", before: x + 1, after: y + 1, beforeText: a[x], afterText: b[y] });
    i = x + 1;
    j = y + 1;
  }
  flush(a.length, b.length);
  return rows;
}

/** Where each unchanged line of the earlier text sits in the later text. */
export function unchangedLines(rows: DiffRow[]) {
  const map = new Map<number, number>();
  for (const row of rows) if (row.kind === "same") map.set(row.before!, row.after!);
  return map;
}

export function diffSummary(rows: DiffRow[]) {
  let added = 0,
    removed = 0;
  for (const row of rows) {
    if (row.kind === "added" || row.kind === "changed") added++;
    if (row.kind === "removed" || row.kind === "changed") removed++;
  }
  return { added, removed };
}

/** Where the unchanged lines of each text sit in the next one, for a run of successive iterations. */
export function lineMaps(texts: string[]) {
  return texts.slice(1).map((text, index) => unchangedLines(diffLines(texts[index], text)));
}

/** Follows a line range through those maps; undefined once any of its lines changes or the lines separate. */
export function carryThrough(
  maps: Map<number, number>[],
  startLine: number,
  endLine: number
): { startLine: number; endLine: number } | undefined {
  let start = startLine,
    end = endLine;
  for (const map of maps) {
    const moved: number[] = [];
    for (let line = start; line <= end; line++) {
      const next = map.get(line);
      if (next === undefined) return undefined;
      moved.push(next);
    }
    if (moved.some((line, position) => line !== moved[0] + position)) return undefined;
    start = moved[0];
    end = moved[moved.length - 1];
  }
  return { startLine: start, endLine: end };
}

/** Follows a line range through successive iterations of a text. */
export const carryRange = (texts: string[], startLine: number, endLine: number) =>
  carryThrough(lineMaps(texts), startLine, endLine);

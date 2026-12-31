// Plays a board by itself. Used to prove that every level can be won, to set fair limits, and for hints.
import { type Board, type Pos, addShelf, cloneBoard, front, isLocked, isWon, move, removeSet, rng, shuffled } from './rules';
export interface Step { from: Pos; to: Pos }

function playOut(start: Board, r: () => number, cap: number): Step[] | null {
  const b = cloneBoard(start), steps: Step[] = [];
  const go = (from: Pos, to: Pos) => { const n = move(b, from, to).length; if (n) steps.push({ from, to }); return n > 0; };
  /** Best empty place outside shelf `not`, liking shelves that already hold the same product. */
  const place = (type: number, not: number, avoid = -1): Pos | null => {
    let best: Pos | null = null, score = -1e9;
    b.shelves.forEach((_, i) => {
      if (i === not || i === avoid || isLocked(b, i)) return;
      const f = front(b, i), slot = f.findIndex((c) => !c); if (slot < 0) return;
      const same = f.filter((c) => c?.type === type).length, used = f.filter(Boolean).length;
      const v = same * 3 - (used - same) * 0.6 + (used === 0 ? -0.5 : 0) + r() * 1.2;
      if (v > score) { score = v; best = { shelf: i, slot }; }
    });
    return best;
  };
  const gather = (type: number, c: number): boolean => {
    for (let guard = 0; guard < 12; guard++) {
      const f = front(b, c), m = b.matches, slot = f.findIndex((x) => !x);
      if (slot >= 0) {
        let from: Pos | null = null, score = -1e9;
        b.shelves.forEach((s, i) => {
          if (i === c || isLocked(b, i)) return;
          const g = front(b, i), k = g.findIndex((x) => x?.type === type); if (k < 0) return;
          const v = (g.filter(Boolean).length === 1 && s.rows.length > 1 ? 1 : 0) - g.filter((x) => x?.type === type).length + r();
          if (v > score) { score = v; from = { shelf: i, slot: k }; }
        });
        if (!from || !go(from, { shelf: c, slot })) return false;
        if (b.matches > m) return true;
      } else {
        const k = f.findIndex((x) => x && x.type !== type); if (k < 0) return true;
        const to = place(f[k]!.type, c); if (!to || !go({ shelf: c, slot: k }, to)) return false;
      }
    }
    return false;
  };
  while (!isWon(b)) {
    if (steps.length > cap) return null;
    const seen = new Map<number, number>();
    b.shelves.forEach((_, i) => { if (!isLocked(b, i)) front(b, i).forEach((c) => c && seen.set(c.type, (seen.get(c.type) ?? 0) + 1)); });
    let best: { type: number; c: number } | null = null, cost = 1e9;
    for (const [type, n] of seen) {
      if (n < 3) continue;
      b.shelves.forEach((_, c) => {
        if (isLocked(b, c)) return;
        const f = front(b, c), a = f.filter((x) => x?.type === type).length, other = f.filter((x) => x && x.type !== type).length;
        const empty = 3 - a - other, out = Math.max(0, 3 - a - empty);
        const v = 3 - a + out * 1.5 + r() * 1.5 - (b.order && b.order[type] > 0 ? 1.5 : 0);
        if (v < cost) { cost = v; best = { type, c }; }
      });
    }
    if (best) { if (!gather((best as { type: number }).type, (best as { c: number }).c)) return null; continue; }
    // Nothing to match yet: empty the shelf that is quickest to dig through.
    let dig = -1, low = 1e9;
    b.shelves.forEach((s, i) => { const n = s.rows[0].filter(Boolean).length; if (!isLocked(b, i) && s.rows.length > 1 && n) { const v = n + r(); if (v < low) { low = v; dig = i; } } });
    if (dig < 0) return null;
    const depth = b.shelves[dig].rows.length;
    while (b.shelves[dig].rows.length === depth) {
      const k = front(b, dig).findIndex(Boolean); if (k < 0) break;
      const to = place(front(b, dig)[k]!.type, dig); if (!to || !go({ shelf: dig, slot: k }, to)) return null;
    }
  }
  return steps;
}
/** The shortest winning line found in `tries` attempts, or null. */
/** `ms` stops the search early, so a phone never freezes; leave it out for repeatable results. */
export function solve(b: Board, tries = 60, seed = 1, ms = Infinity): Step[] | null {
  const r = rng(seed), end = performance.now() + ms; let best: Step[] | null = null;
  for (let i = 0; i < tries && performance.now() < end; i++) { const s = playOut(b, r, best ? best.length : 600); if (s && (!best || s.length < best.length)) best = s; }
  return best;
}
/** Mixes the products over the same places, and keeps the result only if it can still be won. */
export function shuffleBoard(b: Board, seed: number, ms = 250): boolean {
  const end = performance.now() + ms, r = rng(seed), cells: { row: (typeof b.shelves)[0]['rows'][0]; slot: number }[] = [];
  b.shelves.forEach((s) => s.rows.forEach((row) => row.forEach((c, slot) => c && cells.push({ row, slot }))));
  const items = cells.map((c) => c.row[c.slot]!);
  const put = (o: typeof items) => cells.forEach((c, i) => { c.row[c.slot] = o[i]; });
  const triple = () => b.shelves.some((s) => s.rows.some(([x, y, z]) => x && y && z && x.type === y.type && y.type === z.type));
  for (let i = 0; i < 200 && performance.now() < end; i++) { put(shuffled(items, r)); if (!triple() && solve(b, 2, i + 1)) return true; }
  put(items); return false;
}
/** A real hint: the first step of a winning line, or null if the board needs a booster. */
export const hint = (b: Board): Step | null => solve(b, 40, b.matches + 7, 120)?.[0] ?? null;
export { addShelf, removeSet };

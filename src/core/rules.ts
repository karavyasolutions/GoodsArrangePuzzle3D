// The rules of the shelves. No drawing, no timers: everything here can be tested on its own.
export const SLOTS = 3;
export interface Item { id: number; type: number }
export type Cell = Item | null;
/** rows[0] is the front row; the rest wait behind it. `lock` is the number of matches that opens the shelf. */
export interface Shelf { rows: Cell[][]; lock: number }
export interface Pos { shelf: number; slot: number }
export interface Board { shelves: Shelf[]; matches: number; order: Record<number, number> | null }
export interface LevelData {
  id: number; cols: number; types: number;
  /** For each shelf, rows of product indexes, front first. -1 is an empty place. */
  shelves: number[][][];
  locks: number[]; mystery: boolean;
  time: number | null; moves: number | null;
  /** Sets to collect, by product index. Null means clear everything. */
  order: Record<number, number> | null;
  par: number; tier: string;
}
export type GameEvent =
  | { kind: 'move'; item: Item; from: Pos; to: Pos }
  | { kind: 'match'; shelf: number; items: Item[]; type: number }
  | { kind: 'advance'; shelf: number }
  | { kind: 'unlock'; shelf: number };

export function createBoard(l: LevelData): Board {
  let id = 0;
  return {
    matches: 0, order: l.order ? { ...l.order } : null,
    shelves: l.shelves.map((rows, i) => ({ lock: l.locks[i] ?? 0, rows: rows.map((r) => r.map((t) => (t < 0 ? null : { id: id++, type: t }))) })),
  };
}
export const cloneBoard = (b: Board): Board => ({
  matches: b.matches, order: b.order ? { ...b.order } : null,
  shelves: b.shelves.map((s) => ({ lock: s.lock, rows: s.rows.map((r) => r.slice()) })),
});
export const isLocked = (b: Board, shelf: number) => b.shelves[shelf].lock > b.matches;
export const front = (b: Board, shelf: number) => b.shelves[shelf].rows[0];
export const itemsLeft = (b: Board) => b.shelves.reduce((n, s) => n + s.rows.reduce((m, r) => m + r.filter(Boolean).length, 0), 0);
export const freeSlots = (b: Board) => b.shelves.reduce((n, s, i) => n + (isLocked(b, i) ? 0 : s.rows[0].filter((c) => !c).length), 0);

export function canMove(b: Board, from: Pos, to: Pos): boolean {
  if (from.shelf === to.shelf || !b.shelves[from.shelf] || !b.shelves[to.shelf]) return false;
  if (isLocked(b, from.shelf) || isLocked(b, to.shelf)) return false;
  return !!front(b, from.shelf)[from.slot] && to.slot >= 0 && to.slot < SLOTS && !front(b, to.shelf)[to.slot];
}
/** The empty place on a shelf nearest to where the item was dropped, or -1. */
export function nearestFree(b: Board, shelf: number, slot: number): number {
  let best = -1;
  front(b, shelf).forEach((c, i) => { if (!c && (best < 0 || Math.abs(i - slot) < Math.abs(best - slot))) best = i; });
  return best;
}
/** Clears finished sets and brings back rows forward until nothing changes. */
export function settle(b: Board, shelves: number[]): GameEvent[] {
  const out: GameEvent[] = [];
  for (const i of shelves) {
    const s = b.shelves[i];
    for (;;) {
      const [x, y, z] = s.rows[0];
      if (x && y && z && x.type === y.type && y.type === z.type) {
        s.rows[0] = [null, null, null];
        const before = b.shelves.map((_, k) => isLocked(b, k));
        b.matches++;
        if (b.order && b.order[x.type] > 0) b.order[x.type]--;
        out.push({ kind: 'match', shelf: i, items: [x, y, z], type: x.type });
        before.forEach((was, k) => { if (was && !isLocked(b, k)) out.push({ kind: 'unlock', shelf: k }); });
      } else if (!x && !y && !z && s.rows.length > 1) { s.rows.shift(); out.push({ kind: 'advance', shelf: i }); } else break;
    }
  }
  return out;
}
export function move(b: Board, from: Pos, to: Pos): GameEvent[] {
  if (!canMove(b, from, to)) return [];
  const item = front(b, from.shelf)[from.slot]!;
  front(b, from.shelf)[from.slot] = null;
  front(b, to.shelf)[to.slot] = item;
  return [{ kind: 'move', item, from, to }, ...settle(b, [to.shelf, from.shelf])];
}
export const isWon = (b: Board) => (b.order ? Object.values(b.order).every((n) => n <= 0) : itemsLeft(b) === 0);
/** True when no set can ever be finished from here: no space at all, or nothing left to match and no room to dig. */
export function isStuck(b: Board): boolean {
  if (isWon(b)) return false; const free = freeSlots(b); if (free === 0) return true;
  const seen = new Map<number, number>(); let deep = false;
  b.shelves.forEach((s, i) => { if (isLocked(b, i)) return; if (s.rows.length > 1) deep = true; for (const c of s.rows[0]) if (c) seen.set(c.type, (seen.get(c.type) ?? 0) + 1); });
  return ![...seen.values()].some((n) => n >= 3) && !(deep && free >= 3);
}

/** Magic wand: takes one whole set off the shelves, wherever it is, choosing one that is easy to see. */
export function removeSet(b: Board): GameEvent[] {
  const where = new Map<number, { shelf: number; row: number; slot: number }[]>();
  b.shelves.forEach((s, shelf) => s.rows.forEach((r, row) => r.forEach((c, slot) => {
    if (!c) return;
    const at = where.get(c.type) ?? []; at.push({ shelf, row: row + (isLocked(b, shelf) ? 50 : 0), slot }); where.set(c.type, at);
  })));
  let pick: { type: number; at: { shelf: number; row: number; slot: number }[]; cost: number } | null = null;
  for (const [type, at] of where) {
    if (at.length < 3) continue;
    at.sort((p, q) => p.row - q.row);
    const cost = at[0].row + at[1].row + at[2].row - (b.order && b.order[type] > 0 ? 100 : 0);
    if (!pick || cost < pick.cost) pick = { type, at: at.slice(0, 3), cost };
  }
  if (!pick) return [];
  const items = pick.at.map(({ shelf, row, slot }) => {
    const r = b.shelves[shelf].rows[row >= 50 ? row - 50 : row], it = r[slot]!; r[slot] = null; return it;
  });
  const before = b.shelves.map((_, k) => isLocked(b, k));
  b.matches++;
  if (b.order && b.order[pick.type] > 0) b.order[pick.type]--;
  const out: GameEvent[] = [{ kind: 'match', shelf: pick.at[0].shelf, items, type: pick.type }];
  before.forEach((was, k) => { if (was && !isLocked(b, k)) out.push({ kind: 'unlock', shelf: k }); });
  // A back row that became empty would only waste the player's time.
  for (const s of b.shelves) s.rows = s.rows.filter((r, i) => i === 0 || r.some(Boolean));
  return [...out, ...settle(b, b.shelves.map((_, i) => i))];
}
export const addShelf = (b: Board) => { b.shelves.push({ lock: 0, rows: [[null, null, null]] }); };

/** Small repeatable random number source (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffled<T>(a: T[], r: () => number): T[] {
  const o = a.slice();
  for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
  return o;
}

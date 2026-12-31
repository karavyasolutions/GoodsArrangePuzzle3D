// Level recipes and the generator. The levels are baked into levels.data.json by `npm run levels`.
import { type LevelData, SLOTS, createBoard, rng, shuffled } from './rules';
import { solve } from './solver';
export interface Recipe {
  cols: number; rows: number; types: number; layers: number; free: number; locks: number; mystery: boolean;
  timed: number | null; /** seconds per solver step */ moves: number | null; /** times the solver's steps */ order: boolean; tier: string;
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
/** Tune the difficulty of the whole game here, then run `npm run levels`. */
export function recipe(n: number): Recipe {
  const easy = n > 10 && n % 10 === 1, hard = n > 10 && n % 10 === 0, order = n > 10 && n % 5 === 3;
  const tweak = (r: Recipe): Recipe => ({ ...r, free: r.free + (easy ? 2 : hard ? -1 : 0), types: Math.max(2, r.types - (easy ? 2 : 0)) });
  if (n <= 10) {
    const [cols, rows, types, layers, free] = [[2, 2, 2, 1, 6], [2, 3, 3, 1, 9], [2, 3, 4, 1, 6], [2, 4, 6, 1, 6], [3, 3, 6, 1, 9], [3, 3, 7, 1, 6], [2, 4, 6, 2, 6], [3, 4, 8, 1, 9], [3, 3, 7, 2, 7], [3, 4, 8, 2, 9]][n - 1];
    return { cols, rows, types, layers, free, locks: 0, mystery: false, timed: n <= 3 ? null : 6, moves: null, order: false, tier: 'Basics' };
  }
  if (n <= 25) { const t = (n - 11) / 14; return tweak({ cols: 3, rows: n < 17 ? 4 : 5, types: Math.round(lerp(8, 12, t)), layers: 2, free: 8, locks: 0, mystery: false, timed: lerp(5.2, 4.4, t), moves: null, order, tier: 'Variety' }); }
  if (n <= 50) { const t = (n - 26) / 24; return tweak({ cols: 3, rows: n % 2 ? 5 : 4, types: Math.round(lerp(9, 12, t)), layers: n < 38 ? 2 : 3, free: Math.round(lerp(7, 5, t)), locks: 0, mystery: false, timed: null, moves: lerp(1.7, 1.45, t), order, tier: 'Tight space' }); }
  if (n <= 75) { const t = (n - 51) / 24; return tweak({ cols: 3, rows: n % 3 ? 5 : 6, types: Math.round(lerp(10, 13, t)), layers: n < 62 ? 2 : 3, free: 7, locks: n < 58 ? 1 : n < 68 ? 2 : 3, mystery: n >= 60 && n % 2 === 0, timed: lerp(4.2, 3.6, t), moves: null, order, tier: 'Obstacles' }); }
  if (n <= 100) { const t = (n - 76) / 24; return tweak({ cols: 3, rows: n % 2 ? 6 : 5, types: Math.round(lerp(11, 14, t)), layers: 3, free: Math.round(lerp(7, 5, t)), locks: n % 4 === 0 ? 0 : 2 + (n % 2), mystery: n % 3 === 0, timed: lerp(4, 3.3, t), moves: lerp(1.6, 1.4, t), order, tier: 'Master' }); }
  // Levels 101-250: six chapters of 25. Each has its own kind of challenge and starts a little softer than the last one ended.
  const chapter = Math.min(5, Math.floor((n - 101) / 25)), t = ((n - 101) % 25) / 24, tall = n % 2 ? 6 : 5, base = { cols: 3, layers: 3, order };
  const clock = (from: number, to: number) => ({ timed: lerp(from, to, t), moves: null }), steps = (from: number, to: number) => ({ timed: null, moves: lerp(from, to, t) });
  return tweak([
    { ...base, ...clock(3.8, 3.3), rows: tall, types: Math.round(lerp(11, 14, t)), free: Math.round(lerp(7, 6, t)), locks: n % 3 === 0 ? 2 : 0, mystery: false, tier: 'Rush hour' },
    { ...base, ...steps(1.55, 1.4), rows: tall, types: Math.round(lerp(12, 14, t)), free: Math.round(lerp(7, 5, t)), locks: n % 3, mystery: false, tier: 'Careful hands' },
    { ...base, ...clock(3.7, 3.3), rows: 6, types: Math.round(lerp(12, 14, t)), free: Math.round(lerp(7, 6, t)), locks: n % 2 ? 2 : 0, mystery: n % 2 === 0, tier: 'Big delivery' },
    { ...base, ...clock(3.7, 3.2), rows: tall, types: Math.round(lerp(12, 14, t)), free: Math.round(lerp(7, 6, t)), locks: n % 2 ? 5 : 4, mystery: false, tier: 'Lock and key' },
    { ...base, ...steps(1.5, 1.38), rows: tall, types: Math.round(lerp(12, 14, t)), free: Math.round(lerp(7, 5, t)), locks: n % 3 === 0 ? 3 : 1, mystery: true, tier: 'Night shift' },
    { ...base, timed: lerp(3.8, 3.2, t), moves: lerp(1.5, 1.38, t), rows: n % 4 ? 6 : 5, types: Math.round(lerp(13, 14, t)), free: Math.round(lerp(6, 5, t)), locks: 2 + (n % 3), mystery: n % 2 === 0, tier: 'Legend' },
  ][chapter]);
}
export function generate(id: number, p: Recipe, seed: number, tries = 60): LevelData {
  const n = p.cols * p.rows;
  for (let attempt = 0; attempt < 400; attempt++) {
    const r = rng(seed * 7919 + attempt * 104729 + id);
    const cap = n * SLOTS;
    // Front row keeps `free` empty places; rows behind are a little fuller.
    const layerFill = Array.from({ length: p.layers }, (_, l) => cap - (l === 0 ? p.free : Math.max(3, p.free - 2)));
    let total = layerFill.reduce((a, b) => a + b, 0); total -= total % 3;
    const sets = Math.max(p.types, total / 3); if (sets * 3 > total) p = { ...p, types: total / 3 };
    const bag = shuffled(Array.from({ length: total / 3 }, (_, i) => i % p.types).flatMap((t) => [t, t, t]), r);
    const grid = Array.from({ length: n }, () => Array.from({ length: p.layers }, () => [-1, -1, -1]));
    let k = 0;
    for (let l = p.layers - 1; l >= 0; l--) {
      const places = shuffled(Array.from({ length: cap }, (_, i) => i), r).slice(0, l === 0 ? total - k : layerFill[l]);
      for (const at of places) grid[Math.floor(at / SLOTS)][l][at % SLOTS] = bag[k++];
    }
    const shelves = grid.map((rows) => { const o = rows.filter((x) => x.some((c) => c >= 0)); return o.length ? o : [[-1, -1, -1]]; });
    if (shelves.some((s) => s.some((x) => x[0] >= 0 && x[0] === x[1] && x[1] === x[2]))) continue;
    const locks = Array(n).fill(0);
    shuffled(shelves.map((_, i) => i).filter((i) => shelves[i][0].every((c) => c >= 0)), r).slice(0, p.locks).forEach((i, j) => { locks[i] = 2 + j * 2; });
    let order: LevelData['order'] = null;
    if (p.order) { order = {}; for (const t of shuffled(Array.from({ length: p.types }, (_, i) => i), r).slice(0, 3)) order[t] = Math.max(1, Math.floor(bag.filter((x) => x === t).length / 3)); }
    const base: LevelData = { id, cols: p.cols, types: p.types, shelves, locks, mystery: p.mystery, time: null, moves: null, order, par: 0, tier: p.tier };
    const line = solve(createBoard(base), tries, id + 11);
    if (!line || line.length < 3) continue;
    const par = line.length;
    return {
      ...base, par,
      time: p.timed ? Math.max(45, Math.ceil((par * p.timed) / 5) * 5) : null, moves: p.moves ? Math.ceil(par * p.moves) + 2 : null,
    };
  }
  throw new Error(`No winnable layout for level ${id}`);
}

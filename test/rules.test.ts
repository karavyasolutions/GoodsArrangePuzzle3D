import { describe, expect, it } from 'vitest';
import data from '../src/core/levels.data.json';
import { LEVEL_COUNT, PRODUCTS, STORES } from '../src/core/content';
import { type LevelData, addShelf, canMove, front, isLocked, nearestFree, rng, createBoard, isStuck, isWon, itemsLeft, move, removeSet } from '../src/core/rules';
import { hint, shuffleBoard, solve } from '../src/core/solver';
import { Session } from '../src/core/session';
const LEVELS = data as unknown as LevelData[];
const lvl = (shelves: number[][][], x: Partial<LevelData> = {}): LevelData => ({ id: 1, cols: 2, types: 5, shelves, locks: [], mystery: false, time: null, moves: null, order: null, par: 1, tier: '', ...x });
const at = (shelf: number, slot: number) => ({ shelf, slot });
describe('shelves', () => {
  it('clears three alike and brings the back row forward', () => {
    const b = createBoard(lvl([[[0, 0, -1], [1, 2, -1]], [[0, 3, -1]]]));
    expect(move(b, at(1, 0), at(0, 2)).map((e) => e.kind)).toEqual(['move', 'match', 'advance']);
    expect(b.shelves[0].rows[0].map((c) => c?.type)).toEqual([1, 2, undefined]);
  });
  it('refuses full places, empty picks, the same shelf and locked shelves', () => {
    const b = createBoard(lvl([[[0, 1, -1]], [[2, -1, -1]], [[3, -1, -1]]], { locks: [0, 0, 1] }));
    expect(canMove(b, at(1, 0), at(0, 0))).toBe(false); expect(canMove(b, at(1, 1), at(0, 2))).toBe(false);
    expect(canMove(b, at(0, 0), at(0, 2))).toBe(false); expect(canMove(b, at(1, 0), at(2, 1))).toBe(false); expect(canMove(b, at(2, 0), at(0, 2))).toBe(false);
    expect(move(b, at(1, 0), at(0, 0))).toEqual([]); expect(itemsLeft(b)).toBe(4);
  });
  it('opens locked shelves after enough matches', () => {
    const b = createBoard(lvl([[[0, 0, -1]], [[0, 1, -1]], [[1, 1, -1]]], { locks: [0, 0, 1] }));
    expect(move(b, at(1, 0), at(0, 2)).map((e) => e.kind)).toContain('unlock'); expect(canMove(b, at(1, 1), at(2, 2))).toBe(true);
  });
  it('knows when no space is left, and an extra shelf helps', () => {
    const b = createBoard(lvl([[[0, 1, 0]], [[1, 0, 1]]])); expect(isStuck(b)).toBe(true); addShelf(b); expect(isStuck(b)).toBe(false); expect(solve(b)).not.toBeNull();
  });
  it('knows when nothing can be finished any more', () => {
    expect(isStuck(createBoard(lvl([[[0, 0, 1], [0, 2, 3]], [[1, 2, -1]]])))).toBe(true);
    expect(isStuck(createBoard(lvl([[[0, 0, 1], [0, 2, 3]], [[1, -1, -1]], [[-1, -1, -1]]])))).toBe(false);
  });
  it('wins an order without clearing everything', () => {
    const b = createBoard(lvl([[[0, 0, -1]], [[0, 1, -1]]], { order: { 0: 1 } })); move(b, at(1, 0), at(0, 2)); expect(isWon(b)).toBe(true);
  });
});
describe('levels', () => {
  it('has 250 levels, each with full sets and a winning line', () => {
    expect(LEVELS.length).toBe(LEVEL_COUNT);
    for (const l of LEVELS) {
      const n: Record<number, number> = {}; l.shelves.flat(2).forEach((t) => { if (t >= 0) n[t] = (n[t] ?? 0) + 1; });
      expect(Object.values(n).every((c) => c % 3 === 0), `sets in ${l.id}`).toBe(true); expect(Object.keys(n).length).toBeLessThanOrEqual(14);
      const line = solve(createBoard(l), 40, l.id + 11)!; expect(line, `level ${l.id}`).not.toBeNull();
      const b = createBoard(l); for (const s of line) expect(move(b, s.from, s.to).length).toBeGreaterThan(0); expect(isWon(b)).toBe(true);
      if (l.moves) expect(l.moves).toBeGreaterThan(l.par);
    }
  });
  it('gives every shop 14 different real products', () => { for (const s of STORES) { expect(new Set(s.goods).size, s.id).toBe(14); for (const g of s.goods) expect(PRODUCTS.some((p) => p.id === g), g).toBe(true); } });
});
describe('random play', () => {
  it.each([0, 1, 2, 3])('never loses or doubles a product, and a level always ends in a win or a clear loss (part %i)', (part) => {
    for (const l of LEVELS.filter((x) => x.id % 4 === 3 && (x.id >> 2) % 4 === part)) for (let seed = 0; seed < 8; seed++) {
      const r = rng(seed * 101 + l.id), s = new Session({ ...l, time: null, moves: null }), total = l.shelves.flat(2).filter((c) => c >= 0).length;
      for (let k = 0; k < 400 && s.status === 'playing'; k++) {
        const x = r(); if (x < 0.02) s.undo(); else if (x < 0.03) s.wand(); else if (x < 0.035) s.addShelf(); else if (x < 0.04) s.shuffle(); else {
          const open = s.board.shelves.map((_, i) => i).filter((i) => !isLocked(s.board, i)), a = open[Math.floor(r() * open.length)], slot = front(s.board, a).findIndex(Boolean), b = open[Math.floor(r() * open.length)];
          if (slot < 0 || a === b) continue; const to = nearestFree(s.board, b, 1); if (to >= 0) s.play({ shelf: a, slot }, { shelf: b, slot: to });
        }
        const n: Record<number, number> = {}, ids = new Set<number>(); s.board.shelves.forEach((q) => q.rows.flat().forEach((c) => { if (c) { n[c.type] = (n[c.type] ?? 0) + 1; ids.add(c.id); } }));
if (!Object.values(n).every((c) => c % 3 === 0) || ids.size !== itemsLeft(s.board) || ids.size + s.sets * 3 !== total) throw new Error(`level ${l.id} seed ${seed} step ${k}`);
      }
    }
  });
  it('never calls a winnable level lost', () => { for (const l of LEVELS) { const s = new Session({ ...l, time: null, moves: null }); for (const p of solve(createBoard(l), 10, l.id + 11) ?? []) s.play(p.from, p.to); expect(s.status, `level ${l.id}`).toBe('won'); } });
});
describe('boosters', () => {
  it('wand and shuffle keep every level winnable or countable', () => {
    for (const l of LEVELS.filter((x) => x.id % 9 === 0)) {
      const b = createBoard(l), n = itemsLeft(b); expect(removeSet(b).length).toBeGreaterThan(0); expect(itemsLeft(b)).toBe(n - 3);
      expect(shuffleBoard(b, 5)).toBe(true); expect(itemsLeft(b)).toBe(n - 3); expect(solve(b, 40)).not.toBeNull();
    }
  });
  it('hints are legal moves', () => { for (const l of LEVELS.filter((x) => x.id % 10 === 0)) { const b = createBoard(l), h = hint(b)!; expect(canMove(b, h.from, h.to)).toBe(true); } });
});
describe('session', () => {
  it('loses on time, revives once, and stops while paused or frozen', () => {
    const s = new Session(LEVELS[3]); s.paused = true; s.tick(999); expect(s.time).toBe(LEVELS[3].time); s.paused = false;
    s.freeze(); s.tick(5); expect(s.time).toBe(LEVELS[3].time); s.tick(99); expect(s.tick(999)).toBe(true); expect(s.reason).toBe('time');
    expect(s.revive()).toBe(true); expect(s.time).toBe(45); s.tick(999); expect(s.revive()).toBe(false);
  });
  it('counts moves, combos and undo', () => {
    const s = new Session(lvl([[[0, 0, -1]], [[0, 1, 1]], [[1, -1, -1]]], { moves: 9 })); s.play(at(1, 0), at(0, 2)); expect(s.score).toBe(100); expect(s.moves).toBe(8);
    s.undo(); expect(s.score).toBe(0); expect(s.moves).toBe(9); expect(itemsLeft(s.board)).toBe(6);
    s.play(at(1, 0), at(0, 2)); s.play(at(2, 0), at(1, 0)); expect(s.score).toBe(300); expect(s.status).toBe('won'); expect(s.stars).toBe(3);
  });
  it('wins on the very last move', () => { const s = new Session(lvl([[[0, 0, -1]], [[0, -1, -1]]], { moves: 1 })); s.play(at(1, 0), at(0, 2)); expect(s.status).toBe('won'); });
});

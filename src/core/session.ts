// One play of one level: clock, moves, score, combo, boosters, winning and losing.
import { type BoosterId, COMBO_SECONDS, FREEZE, REVIVE } from './content';
import { type Board, type GameEvent, type LevelData, type Pos, addShelf, cloneBoard, createBoard, isStuck, isWon, move, removeSet } from './rules';
import { hint, shuffleBoard, type Step } from './solver';
export type Status = 'playing' | 'won' | 'lost';
export type LoseReason = 'time' | 'moves' | 'space';
const MAX_EXTRA = 3;
export class Session {
  board: Board; status: Status = 'playing'; reason: LoseReason | null = null; paused = false;
  time: number | null; moves: number | null; frozen = 0; used = 0; score = 0; combo = 0; bestCombo = 0; comboLeft = 0; extra = 0; revived = false;
  private bank = { time: 0, moves: 0 };
  private history: { board: Board; score: number; moves: number | null }[] = [];
  constructor(readonly level: LevelData) { this.board = createBoard(level); this.time = level.time; this.moves = level.moves; }
  get sets() { return this.board.matches; }
  /** Moves the clock on. Returns true if the level was just lost. */
  tick(dt: number): boolean {
    if (this.status !== 'playing' || this.paused) return false;
    this.comboLeft = Math.max(0, this.comboLeft - dt); if (!this.comboLeft) this.combo = 0;
    if (this.frozen > 0) { this.frozen = Math.max(0, this.frozen - dt); return false; }
    if (this.time === null) return false;
    this.time = Math.max(0, this.time - dt);
    return this.time === 0 && this.lose('time');
  }
  private lose(r: LoseReason) { this.status = 'lost'; this.reason = r; return true; }
  private apply(ev: GameEvent[]) {
    for (const e of ev) if (e.kind === 'match') { this.combo++; this.comboLeft = COMBO_SECONDS; this.bestCombo = Math.max(this.bestCombo, this.combo); this.score += 100 * this.combo; }
    if (isWon(this.board)) this.status = 'won';
    else if (isStuck(this.board)) this.lose('space');
    else if (this.moves === 0) this.lose('moves');
    return ev;
  }
  play(from: Pos, to: Pos): GameEvent[] {
    if (this.status !== 'playing' || this.paused) return [];
    const before = { board: cloneBoard(this.board), score: this.score, moves: this.moves }, ev = move(this.board, from, to);
    if (!ev.length) return [];
    this.history.push(before); if (this.history.length > 30) this.history.shift();
    this.used++; if (this.moves !== null) this.moves--;
    return this.apply(ev);
  }
  canUse(id: BoosterId): boolean {
    if (this.status !== 'playing') return false;
    if (id === 'undo') return this.history.length > 0;
    if (id === 'shelf') return this.extra < MAX_EXTRA;
    if (id === 'freeze') return this.time !== null || this.moves !== null;
    return true;
  }
  /** Each returns something falsy if the booster did nothing, so it is not used up. */
  wand(): GameEvent[] | null { const ev = removeSet(this.board); if (!ev.length) return null; this.history = []; return this.apply(ev); }
  freeze() { if (this.time !== null) this.frozen += FREEZE.seconds; else if (this.moves !== null) { this.moves += FREEZE.moves; this.bank.moves += FREEZE.moves; } else return false; return true; }
  shuffle() { if (!shuffleBoard(this.board, Date.now() % 1e6)) return false; this.history = []; return true; }
  undo() { const h = this.history.pop(); if (!h) return false; this.board = h.board; this.score = h.score; if (this.moves !== null) this.moves = h.moves; this.combo = 0; return true; }
  hint(): Step | null { return hint(this.board); }
  addShelf() { if (this.extra >= MAX_EXTRA) return false; this.extra++; addShelf(this.board); this.history = []; return true; }
  /** One second chance per level, giving more of whatever ran out. */
  revive(): boolean {
    if (this.status !== 'lost' || this.revived) return false;
    this.revived = true; this.status = 'playing';
    if (this.time !== null && (this.reason === 'time' || this.time < 15)) { this.time += REVIVE.seconds; this.bank.time += REVIVE.seconds; }
    if (this.moves !== null && (this.reason === 'moves' || this.moves < 3)) { this.moves += REVIVE.moves; this.bank.moves += REVIVE.moves; }
    if (this.reason === 'space') { this.extra++; addShelf(this.board); this.history = []; }
    this.reason = null; return true;
  }
  /** 3 stars for finishing with a third of the time or moves left, 2 for a tenth. Bought extras do not count. */
  get stars() {
    const part: number[] = [];
    if (this.level.time) part.push(((this.time ?? 0) - this.bank.time) / this.level.time);
    if (this.level.moves) part.push(((this.moves ?? 0) - this.bank.moves) / this.level.moves * 1.6);
    const left = part.length ? Math.min(...part) : 1;
    return left >= 0.33 ? 3 : left >= 0.1 ? 2 : 1;
  }
}

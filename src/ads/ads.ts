// The only place in the game that knows about ads. Behaviour follows section 4 of ADS.md.
export type AdKind = 'full' | 'reward';
export interface ShowEvents { opened(): void; earned(): void; closed(): void; failed(): void }
/** What a real or pretend ad system must be able to do. */
export interface AdDriver {
  start(): Promise<void>;
  /** Height to keep free for the banner, known before anything is drawn. */
  bannerHeight(): Promise<number>;
  /** Shows the one shared banner. Rejects or calls `failed` when it did not load. */
  banner(failed: () => void): Promise<void>;
  load(kind: AdKind): Promise<void>;
  show(kind: AdKind, on: ShowEvents): void;
}
export interface AdHooks { pause(): void; resume(): void; /** Return a function that closes the popup. */ waiting(cancel: () => void): () => void }
export type RewardResult = 'earned' | 'closed-early' | 'unavailable' | 'cancelled' | 'busy';
const s = 1000, EXPIRES = 55 * 60 * s, OPEN_LIMIT = 10 * s, WAIT = 15 * s, SETTLE = 500, BANNER_RETRY = 30 * s;
export const retryDelay = (fails: number) => Math.min(300, 20 * 2 ** (fails - 1)) * s;
interface Slot { ready: boolean; loading: boolean; fails: number; timer: ReturnType<typeof setTimeout> | undefined }

export class Ads {
  private driver: AdDriver | null = null;
  private busy = false;
  private lastFull = -Infinity;
  private slot: Record<AdKind, Slot> = { full: { ready: false, loading: false, fails: 0, timer: undefined }, reward: { ready: false, loading: false, fails: 0, timer: undefined } };
  private listeners = new Set<() => void>();
  constructor(private hooks: AdHooks) {}
  /** Never throws: a game without ads must still open and play. */
  async start(driver: AdDriver | null) {
    if (this.driver || !driver) return;
    try { await driver.start(); } catch { return; }
    this.driver = driver;
    this.banner(); this.load('full'); this.load('reward');
  }
  private banner() {
    let done = false;
    const retry = () => { if (done) return; done = true; setTimeout(() => this.banner(), BANNER_RETRY); };
    this.driver!.banner(retry).catch(retry);
  }
  private load(kind: AdKind) {
    const a = this.slot[kind]; if (!this.driver || a.loading || a.ready) return;
    clearTimeout(a.timer); a.loading = true;
    this.driver.load(kind).then(() => {
      a.loading = false; a.ready = true; a.fails = 0;
      a.timer = setTimeout(() => { if (this.busy) return; a.ready = false; this.load(kind); }, EXPIRES);
    }, () => { a.loading = false; a.fails++; a.timer = setTimeout(() => this.load(kind), retryDelay(a.fails)); }).then(() => this.listeners.forEach((f) => f()));
  }
  /** Shows one loaded ad and settles exactly once, whatever the SDK does. */
  private present(kind: AdKind, onEarned: () => void): Promise<{ earned: boolean; opened: boolean }> {
    return new Promise((resolve) => {
      let earned = false, opened = false, over = false;
      const a = this.slot[kind]; clearTimeout(a.timer); a.ready = false;
      this.hooks.pause();
      const finish = () => { if (over) return; over = true; clearTimeout(guard); this.hooks.resume(); this.load(kind); resolve({ earned, opened }); };
      const guard = setTimeout(finish, OPEN_LIMIT);
      const on: ShowEvents = {
        opened: () => { opened = true; clearTimeout(guard); },
        earned: () => { if (earned || kind !== 'reward') return; earned = true; onEarned(); },
        closed: () => setTimeout(finish, kind === 'reward' ? SETTLE : 0),
        failed: finish,
      };
      try { this.driver!.show(kind, on); } catch { finish(); }
    });
  }
  private waitForReward(): Promise<'ready' | 'timeout' | 'cancelled'> {
    if (this.slot.reward.ready) return Promise.resolve('ready');
    return new Promise((resolve) => {
      let close = () => {};
      const end = (r: 'ready' | 'timeout' | 'cancelled') => { clearTimeout(t); this.listeners.delete(check); close(); resolve(r); };
      const check = () => { if (this.slot.reward.ready) end('ready'); };
      const t = setTimeout(() => end('timeout'), WAIT);
      this.listeners.add(check); close = this.hooks.waiting(() => end('cancelled'));
      this.load('reward');
    });
  }
  /** `grant` runs once, the moment the SDK says the reward was earned. */
  async reward(grant: () => void): Promise<RewardResult> {
    if (this.busy) return 'busy';
    if (!this.driver) return 'unavailable';
    this.busy = true;
    try {
      const w = await this.waitForReward(); if (w !== 'ready') return w === 'cancelled' ? 'cancelled' : 'unavailable';
      const r = await this.present('reward', grant);
      return r.earned ? 'earned' : r.opened ? 'closed-early' : 'unavailable';
    } finally { this.busy = false; }
  }
  /** For natural breaks only. Returns straight away when no ad is ready or the last one was too recent. */
  async fullScreen(gapSeconds: number): Promise<boolean> {
    if (this.busy || !this.driver || !this.slot.full.ready || Date.now() - this.lastFull < gapSeconds * s) return false;
    this.busy = true;
    try { await this.present('full', () => {}); this.lastFull = Date.now(); return true; } finally { this.busy = false; }
  }
}

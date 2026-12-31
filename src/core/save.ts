// Progress on the phone. Written after every change; a damaged or old save never stops the game from opening.
import { ACHIEVEMENTS, LEVEL_COINS, LEVEL_COUNT, STORES, type Stats } from './content';
export interface Save {
  v: 1; coins: number; unlocked: number; stars: Record<number, number>; best: Record<number, number>;
  stores: string[]; store: string; streak: number;
  claimed: string[]; stats: Stats;
  settings: { sound: boolean; music: boolean; vibrate: boolean; quality: 'high' | 'low' }; name: string; tutorial: boolean;
}
const KEY = 'tidymart.save';
export const fresh = (): Save => ({
  v: 1, coins: 100, unlocked: 1, stars: {}, best: {},
  stores: ['grocery'], store: 'grocery', streak: 0, claimed: [],
  stats: { wins: 0, sets: 0, bestCombo: 0, stars3: 0, score: 0 }, settings: { sound: true, music: true, vibrate: true, quality: 'high' }, name: 'Shopkeeper', tutorial: false,
});
export function parse(text: string | null): Save {
  const d = fresh();
  try {
    const s = JSON.parse(text ?? 'null'); if (!s || typeof s !== 'object' || s.v !== 1) return d;
    const o: Save = { ...d, ...s, stats: { ...d.stats, ...s.stats }, settings: { ...d.settings, ...s.settings } };
    o.coins = Math.max(0, Math.floor(Number(o.coins) || 0)); o.unlocked = Math.min(LEVEL_COUNT + 1, Math.max(1, Math.floor(Number(o.unlocked) || 1)));
    if (!Array.isArray(o.stores)) o.stores = d.stores; if (!Array.isArray(o.claimed)) o.claimed = [];
    if (!STORES.some((x) => x.id === o.store)) o.store = 'grocery';
    return o;
  } catch { return d; }
}
export let save: Save = fresh();
export function load() { let t: string | null = null; try { t = localStorage.getItem(KEY); } catch { /* storage blocked */ } save = parse(t); }
export function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* keep playing without saving */ } }
export function useSave(s: Save) { save = s; }

export function earn(n: number) { save.coins += n; persist(); }
export function spend(n: number): boolean { if (save.coins < n) return false; save.coins -= n; persist(); return true; }
export const storeOpen = (id: string) => { const s = STORES.find((x) => x.id === id)!; return save.stores.includes(id) || save.unlocked >= s.unlockLevel; };
export function buyStore(id: string): boolean { const s = STORES.find((x) => x.id === id)!; if (storeOpen(id) || !spend(s.cost)) return false; save.stores.push(id); persist(); return true; }
export interface WinResult { score: number; stars: number; sets: number; combo: number }
/** Records a win and pays for it. Returns the coins earned. */
export function recordWin(level: number, w: WinResult) {
  save.stars[level] = Math.max(save.stars[level] ?? 0, w.stars); save.best[level] = Math.max(save.best[level] ?? 0, w.score); save.unlocked = Math.max(save.unlocked, level + 1); save.streak++;
  const s = save.stats; s.wins++; s.sets += w.sets; s.score += w.score; s.bestCombo = Math.max(s.bestCombo, w.combo); if (w.stars === 3) s.stars3++;
  earn(LEVEL_COINS); return LEVEL_COINS;
}
export function recordLoss() { save.streak = 0; persist(); }
export const claimable = () => ACHIEVEMENTS.filter((a) => save.stats[a.stat] >= a.goal && !save.claimed.includes(a.id));
export function claim(id: string) { const a = claimable().find((x) => x.id === id); if (!a) return 0; save.claimed.push(id); save.coins += a.coins; persist(); return a.coins; }

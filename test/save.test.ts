import { beforeEach, expect, it } from 'vitest';
import * as S from '../src/core/save';
beforeEach(() => S.useSave(S.fresh()));
const win = (x: Partial<S.WinResult> = {}): S.WinResult => ({ score: 500, stars: 3, sets: 4, combo: 2, ...x });
it('survives broken saves', () => { for (const t of [null, '', '{', '5', '{"v":1,"coins":"x","stores":3,"store":"gone"}']) { const s = S.parse(t); expect(s.coins).toBeGreaterThanOrEqual(0); expect(s.stores).toContain('grocery'); expect(s.store).toBe('grocery'); } });
it('pays 50 coins for every finished level and keeps the best result', () => {
  expect(S.recordWin(1, win())).toBe(50); expect(S.save.coins).toBe(150); expect(S.save.unlocked).toBe(2); S.recordWin(1, win({ stars: 1 })); expect(S.save.coins).toBe(200); expect(S.save.stars[1]).toBe(3); expect(S.save.unlocked).toBe(2);
});
it('never spends coins it does not have', () => { S.save.coins = 199; expect(S.buyStore('corner')).toBe(false); expect(S.save.coins).toBe(199); S.save.coins = 200; expect(S.buyStore('corner')).toBe(true); expect(S.save.coins).toBe(0); expect(S.buyStore('corner')).toBe(false); });
it('pays an achievement once', () => { S.recordWin(1, win()); expect(S.claim('first')).toBe(20); expect(S.claim('first')).toBe(0); expect(S.claim('wins50')).toBe(0); });

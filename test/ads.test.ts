import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { type AdDriver, type AdKind, Ads, type ShowEvents, retryDelay } from '../src/ads/ads';
let on: ShowEvents, log: string[], fill: boolean, cancel: () => void, ads: Ads, d: AdDriver & { loads: AdKind[]; banners: number; bannerFail: () => void };
beforeEach(() => {
  vi.useFakeTimers(); log = []; fill = true;
  d = { loads: [], banners: 0, bannerFail: () => {}, bannerHeight: async () => 50, start: async () => { log.push('start'); }, banner: async (f) => { d.banners++; d.bannerFail = f; log.push('banner'); },
    load: async (k) => { d.loads.push(k); log.push('load'); if (!fill) throw new Error('3'); }, show: (_k, e) => { on = e; log.push('show'); } };
  ads = new Ads({ pause: () => log.push('pause'), resume: () => log.push('resume'), waiting: (c) => { cancel = c; log.push('wait'); return () => log.push('unwait'); } });
});
afterEach(() => vi.useRealTimers());
const go = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
it('starts the SDK before loading anything', async () => { await ads.start(d); expect(log[0]).toBe('start'); expect(d.loads).toEqual(['full', 'reward']); });
it('survives a failing SDK and a missing driver', async () => {
  d.start = async () => { throw new Error('x'); }; await ads.start(d); expect(await ads.reward(() => {})).toBe('unavailable'); expect(await ads.fullScreen(0)).toBe(false); await ads.start(null);
});
it('gives the reward once, even when it arrives just after closing', async () => {
  await ads.start(d); await go(); let n = 0; const r = ads.reward(() => n++); await go();
  expect(await ads.reward(() => n++)).toBe('busy'); on.opened(); on.closed(); await go(200); on.earned(); on.earned(); await go(400);
  expect(await r).toBe('earned'); expect(n).toBe(1); expect(log.filter((x) => x === 'pause' || x === 'resume')).toEqual(['pause', 'resume']); expect(d.loads.filter((k) => k === 'reward').length).toBe(2);
});
it('gives nothing when closed early', async () => { await ads.start(d); await go(); let n = 0; const r = ads.reward(() => n++); await go(); on.opened(); on.closed(); await go(600); expect(await r).toBe('closed-early'); expect(n).toBe(0); });
it('resumes the game if the ad cannot be shown or never opens', async () => {
  await ads.start(d); await go(); let r = ads.reward(() => {}); await go(); on.failed(); expect(await r).toBe('unavailable'); await go(); r = ads.reward(() => {}); await go(10_001); expect(await r).toBe('unavailable'); expect(log.at(-2)).toBe('resume');
});
it('waits up to 15 seconds, can be cancelled, and shows an ad that arrives', async () => {
  fill = false; await ads.start(d); await go(); let r = ads.reward(() => {}); await go(); expect(log).toContain('wait'); await go(15_000); expect(await r).toBe('unavailable');
  r = ads.reward(() => {}); await go(); cancel(); expect(await r).toBe('cancelled');
  await go(1_000); fill = true; r = ads.reward(() => {}); await go(); expect(log.at(-1)).toBe('show'); on.opened(); on.earned(); on.closed(); await go(500); expect(await r).toBe('earned');
});
it('backs off 20, 40, 80 seconds up to 5 minutes', async () => {
  expect([1, 2, 3, 4, 5, 6, 9].map((n) => retryDelay(n) / 1000)).toEqual([20, 40, 80, 160, 300, 300, 300]);
  fill = false; await ads.start(d); await go(); const n = () => d.loads.filter((k) => k === 'full').length; await go(19_000); expect(n()).toBe(1); await go(1_500); expect(n()).toBe(2); await go(38_000); expect(n()).toBe(2); await go(2_000); expect(n()).toBe(3);
});
it('replaces ads after 55 minutes and retries the banner after 30 seconds', async () => {
  await ads.start(d); await go(); d.bannerFail(); d.bannerFail(); await go(29_000); expect(d.banners).toBe(1); await go(1_500); expect(d.banners).toBe(2);
  await go(55 * 60_000); expect(d.loads.length).toBe(4);
});
it('full-screen ads never wait and keep their distance', async () => {
  await ads.start(d); await go(); const r = ads.fullScreen(90); await go(); on.opened(); on.closed(); await go(1); expect(await r).toBe(true); await go(1); expect(await ads.fullScreen(90)).toBe(false);
  await go(90_000); fill = false; const q = ads.fullScreen(90); await go(); on.opened(); on.closed(); await go(1); await q; await go(90_001); expect(await ads.fullScreen(90)).toBe(false);
});

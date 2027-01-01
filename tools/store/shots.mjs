// Plays the real game and takes the raw pictures for Google Play: node tools/store/shots.mjs <folder>. Needs `npm run dev` running.
import { open } from '../video/film.mjs';
const out = process.argv[2], stars = Object.fromEntries(Array.from({ length: 249 }, (_, i) => [i + 1, 1 + ((i * 7) % 3 || 2) % 3])), all = ['grocery', 'corner', 'candy', 'drinks', 'toys', 'market'];
const level = (p, n, sets) => p.evaluate(([n, sets]) => { tm.begin(String(n)); const g = tm.game(); while (g.sets < sets && g.status === 'playing') { const h = g.hint(); g.play(h.from, h.to); } g.combo = 0; tm.stage.sync(g.board, false); tm.stage.finish(); tm.open('pause'); document.querySelector('#modal [data-act=close]').click(); }, [n, sets]);
const SHOTS = {
  '1-match': [{ coins: 340, unlocked: 12 }, (p) => level(p, 12, 1)],
  '2-order': [{ coins: 300, unlocked: 43, store: 'drinks', stores: all }, (p) => level(p, 43, 1)],
  '3-locks': [{ coins: 520, unlocked: 70, store: 'toys', stores: all }, (p) => level(p, 70, 1)],
  '4-helpers': [{ coins: 480, unlocked: 40, store: 'candy', stores: all }, (p) => level(p, 40, 1)],
  '5-shops': [{ coins: 620, unlocked: 80, stores: ['grocery', 'corner', 'candy'], store: 'candy' }, (p) => p.evaluate(() => tm.open('stores'))],
  '6-levels': [{ coins: 620, unlocked: 64, stores: all, store: 'grocery' }, async (p) => { await p.evaluate((s) => { for (let i = 1; i < 64; i++) tm.S.save.stars[i] = s[i]; tm.open('levels'); document.querySelector('#modal .body').scrollTop = 0; }, stars); }],
  '7-win': [{ coins: 410, unlocked: 9 }, async (p) => { await p.evaluate(() => tm.begin('9')); await p.evaluate(() => { const g = tm.game(); let n = 0; while (g.status === 'playing' && n++ < 300) { const h = g.hint(); const left = g.board.shelves.flatMap((s) => s.rows.flat()).filter(Boolean).length; if (left <= 3) break; g.play(h.from, h.to); } tm.stage.sync(g.board, false); tm.stage.finish(); }); for (let i = 0; i < 6 && !await p.locator('[data-act=next]').count(); i++) { const h = await p.evaluate(() => { const h = tm.game().hint(); return h && { a: tm.stage.slotScreen(h.from), b: tm.stage.slotScreen(h.to) }; }); if (h) { await p.mouse.move(h.a.x, h.a.y); await p.mouse.down(); await p.mouse.move(h.b.x, h.b.y, { steps: 8 }); await p.mouse.up(); } await p.waitForTimeout(1800); } }],
  '8-home': [{ coins: 860, unlocked: 80, stores: all, store: 'market' }, (p) => p.evaluate(() => tm.goHome())],
};
for (const [k, [save, go]] of Object.entries(SHOTS)) { if (process.argv[3] && !k.startsWith(process.argv[3])) continue; const { b, p } = await open(save, 2.4); await p.setViewportSize({ width: 450, height: 675 }); await p.evaluate(() => tm.stage.resize()); await go(p); await p.waitForTimeout(2200); await p.screenshot({ path: `${out}/${k}.png` }); await b.close(); console.log(k); }

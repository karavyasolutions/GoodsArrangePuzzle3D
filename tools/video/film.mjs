// Opens the real game in Chrome and films it frame by frame: the clock only moves when a frame is taken, so the film is smooth on any computer.
import fs from 'node:fs';
import { chromium } from 'playwright-core';
export const FPS = 30, W = 412, H = 760;
const clock = () => {
  // All timers go through one queue that runs on real time until film mode starts.
  const real = { now: performance.now.bind(performance), raf: window.requestAnimationFrame.bind(window), date: Date.now }, base = real.date();
  let t = 0, film = false, id = 1; const q = new Map(), seen = new Map();
  performance.now = () => t; Date.now = () => base + Math.floor(t);
  window.setTimeout = (f, ms = 0, ...a) => { q.set(id, { at: t + Math.max(0, ms || 0), f: () => f(...a) }); return id++; };
  window.setInterval = (f, ms = 0, ...a) => { q.set(id, { at: t + ms, every: Math.max(1, ms), f: () => f(...a) }); return id++; };
  window.clearTimeout = window.clearInterval = (i) => { q.delete(i); };
  let frames = new Map(); window.requestAnimationFrame = (f) => { frames.set(id, f); return id++; }; window.cancelAnimationFrame = (i) => { frames.delete(i); };
  const step = (ms) => {
    const end = t + ms; for (;;) { let k = null; for (const [i, x] of q) if (x.at <= end && (k === null || x.at < q.get(k).at)) k = i; if (k === null) break; const x = q.get(k); t = Math.max(t, x.at); if (x.every) x.at += x.every; else q.delete(k); x.f(); }
    t = end; const now = frames; frames = new Map(); now.forEach((f) => f(t));
    if (film) for (const a of document.getAnimations()) { if (!seen.has(a)) { seen.set(a, t); a.pause(); } const e = a.effect.getComputedTiming().endTime, c = t - seen.get(a); if (c >= e) a.finish(); else a.currentTime = c; }
  };
  const pump = () => { if (film) return; step(Math.min(50, Math.max(1, real.now() - t))); real.raf(pump); }; real.raf(pump);
  // Every note the game plays is written down and turned into sound later.
  const notes = []; window.AudioContext = class { state = 'running'; destination = {}; get currentTime() { return t / 1000; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); }
    createGain() { const g = { ramps: [], gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime(v) { g.ramps.push(v); } }, connect(x) { return x; } }; return g; }
    createOscillator() { const o = { type: 'sine', frequency: { setValueAtTime(v) { o.f = v; }, exponentialRampToValueAtTime(v) { o.to = v; } }, connect(g) { o.g = g; return g; }, start(at) { o.at = at; }, stop(end) { if (film) notes.push({ at: o.at - film0, len: end - 0.02 - o.at, f: o.f, to: o.to, vol: o.g.ramps[0], type: o.type }); } }; return o; } };
  let film0 = 0; window.film = { step, start() { film = true; film0 = t / 1000; }, notes };
};
export async function open(save, scale = 2) {
  const b = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', ...(process.env.SOFTWARE ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : { args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'], ignoreDefaultArgs: ['--enable-unsafe-swiftshader', '--disable-gpu'] }) });
  const p = await (await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: scale })).newPage(); p.on('pageerror', (e) => { console.error('PAGE', e.message); process.exitCode = 1; });
  await p.addInitScript(clock); await p.addInitScript((s) => { window.fakeAds = 'none'; localStorage.setItem('tidymart.save', JSON.stringify({ v: 1, name: 'Shopkeeper', claimed: ['first', 'sets100', 'combo5', 'stars20', 'wins50', 'sets1000'], ...s, settings: { music: false, vibrate: false, quality: 'high' } })); }, save);
  await p.goto('http://localhost:5190/'); await p.waitForFunction(() => window.tm && !document.getElementById('splash'), null, { timeout: 40000, polling: 200 });
  await p.addStyleTag({ content: ':root{--ad:0px!important} #ad-area{display:none} #finger{position:fixed;z-index:99;width:46px;height:46px;margin:-23px;border-radius:50%;background:#ffffff8c;border:3px solid #fff;box-shadow:0 3px 12px #0006;pointer-events:none;opacity:0}' });
  await p.evaluate(() => { document.documentElement.style.setProperty('--ad', '0px'); const f = document.createElement('div'); f.id = 'finger'; document.body.append(f); tm.stage.resize(); });
  return { b, p };
}
export class Film {
  n = 0; marks = []; slow = 1; constructor(p, dir) { this.p = p; this.dir = dir; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true }); this.c = null; }
  scale = 1;
  async start() { this.c = await this.p.context().newCDPSession(this.p); await this.p.evaluate(() => window.film.start()); const { data } = await this.c.send('Page.captureScreenshot', { format: 'png' }); this.scale = (2 * W) / Buffer.from(data, 'base64').readUInt32BE(16); console.log('dpr', await this.p.evaluate(() => devicePixelRatio), 'scale', this.scale, 'canvas', await this.p.evaluate(() => document.getElementById('stage').width)); }
  /** Takes frames for `s` seconds; `each(k)` runs before every frame with k from 0 to 1. */
  async run(s, each) { const n = Math.round(s * FPS); for (let i = 1; i <= n; i++) { if (each) await each(i / n); await this.p.evaluate((ms) => window.film.step(ms), 1000 / FPS / this.slow); const { data } = await this.c.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, clip: { x: 0, y: 0, width: W, height: H, scale: this.scale } }); fs.writeFileSync(`${this.dir}/${String(this.n++).padStart(5, '0')}.jpg`, Buffer.from(data, 'base64')); } }
  finger(x, y, down, show = 1) { this.at = { x, y }; return this.p.evaluate(([x, y, d, s]) => { const f = document.getElementById('finger'); f.style.left = x + 'px'; f.style.top = y + 'px'; f.style.opacity = s; f.style.transform = `scale(${d ? 0.8 : 1.1})`; }, [x, y, down, show]); }
  async glide(to, s, down = false) { const a = this.at ?? { x: W * 0.8, y: H * 0.9 }, e = (k) => k * k * (3 - 2 * k); await this.run(s, async (k) => { const x = a.x + (to.x - a.x) * e(k), y = a.y + (to.y - a.y) * e(k) - (down ? Math.sin(k * Math.PI) * 18 : 0); await this.p.mouse.move(x, y); await this.finger(x, y, down); }); }
  async drag(a, b, s = 0.45, reach = 0.25) { await this.glide(a, reach); await this.p.mouse.down(); await this.finger(a.x, a.y, true); await this.run(0.07); await this.glide(b, s, true); await this.p.mouse.up(); await this.finger(b.x, b.y, false); await this.run(0.1); }
  async tap(a, reach = 0.3) { await this.glide(a, reach); await this.p.mouse.down(); await this.finger(a.x, a.y, true); await this.run(0.07); await this.p.mouse.up(); await this.finger(a.x, a.y, false); await this.run(0.07); }
  async tapOn(sel, reach = 0.4) { const r = await this.p.locator(sel).first().boundingBox(); await this.tap({ x: r.x + r.width / 2, y: r.y + r.height / 2 }, reach); }
  mark(name) { this.marks.push({ name, t: this.n / FPS }); }
  async hide() { await this.p.evaluate(() => { document.getElementById('finger').style.opacity = 0; }); }
  async done(extra = {}) { const notes = await this.p.evaluate(() => window.film.notes); fs.writeFileSync(`${this.dir}/info.json`, JSON.stringify({ frames: this.n, notes, marks: this.marks, ...extra })); }
}

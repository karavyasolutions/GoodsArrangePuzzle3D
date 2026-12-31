// All sound is made in code, so there are no files to license.
import { save } from './core/save';
let ctx: AudioContext | null = null, master: GainNode, beat: ReturnType<typeof setInterval> | undefined, step = 0, muted = false;
function ready() { if (!ctx) { try { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination); } catch { return false; } } if (ctx.state === 'suspended' && !muted) void ctx.resume(); return !muted; }
function note(f: number, at = 0, len = 0.18, vol = 0.2, type: OscillatorType = 'triangle', to = f) {
  const t = ctx!.currentTime + at, o = ctx!.createOscillator(), g = ctx!.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(master); o.start(t); o.stop(t + len + 0.02);
}
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319];
const SOUNDS = {
  pick: () => note(620, 0, 0.07, 0.1, 'sine', 760), drop: () => { note(210, 0, 0.1, 0.24, 'sine', 120); note(900, 0, 0.03, 0.04, 'square'); }, bad: () => note(190, 0, 0.18, 0.13, 'sawtooth', 130),
  tap: () => note(480, 0, 0.05, 0.09, 'sine', 560), coin: () => { note(988, 0, 0.08, 0.13, 'square'); note(1319, 0.07, 0.2, 0.11, 'square'); }, boost: () => [0, 1, 2, 3].forEach((i) => note(400 + i * 180, i * 0.05, 0.16, 0.13, 'sine', 700 + i * 220)),
  win: () => [0, 2, 3, 5].forEach((n, i) => { note(SCALE[n], i * 0.13, 0.3, 0.2); note(SCALE[n] / 2, i * 0.13, 0.32, 0.13); }), lose: () => [392, 349, 294].forEach((f, i) => note(f, i * 0.18, 0.32, 0.17)), tick: () => note(1000, 0, 0.04, 0.08, 'square'),
};
export function sfx(n: keyof typeof SOUNDS) { if (save.settings.sound && ready()) SOUNDS[n](); }
export function matchSound(combo: number) { if (!save.settings.sound || !ready()) return; const i = Math.min(combo - 1, SCALE.length - 3); [0, 1, 2].forEach((k) => note(SCALE[i + k], k * 0.06, 0.26, 0.19)); }
const CHORDS = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]];
export function music() {
  clearInterval(beat); beat = undefined; if (!save.settings.music || muted) return;
  beat = setInterval(() => { if (!ctx || ctx.state !== 'running') return; const c = CHORDS[Math.floor(step / 8) % 4], k = step % 8; note(c[[0, 1, 2, 1, 0, 2, 1, 2][k]] * 2, 0, 0.3, 0.028, 'sine'); if (k === 0) note(c[0] / 2, 0, 1.4, 0.05); step++; }, 300);
}
/** Silence for ads and for when the app is in the background. */
export function mute(on: boolean) { muted = on; if (ctx) void (on ? ctx.suspend() : ctx.resume()); music(); }
export const unlockAudio = () => { ready(); };
export function buzz(ms: number) { if (save.settings.vibrate) { try { navigator.vibrate?.(ms); } catch { /* not supported */ } } }

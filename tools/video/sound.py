"""Music and sounds for the video, all made here from scratch: python3 tools/video/sound.py <film folder> <out.wav>. Needs numpy and timeline.json from cut.mjs."""
import json, sys, wave
import numpy as np
film, out = sys.argv[1:3]; T = json.load(open(f'{film}/timeline.json')); SR = 48000; N = int((T['total'] + 0.02) * SR); rs = np.random.RandomState(4)
music, fx = np.zeros((N + SR * 4, 2)), np.zeros((N + SR * 4, 2)); cut = T['cut']; fin = next(c for c in cut if c.get('tense')); end = next(c for c in cut if c.get('end')); F, E = fin['at'], end['at']; YES = F + fin['party']
def put(bus, at, x, vol=1, pan=0.0):
    i = int(at * SR)
    if 0 <= i < N: x = x[:len(bus) - i]; bus[i:i + len(x), 0] += x * vol * min(1, 1 - pan); bus[i:i + len(x), 1] += x * vol * min(1, 1 + pan)
def osc(kind, f, to, n):
    f = f * (to / f) ** np.linspace(0, 1, n) if to != f else np.full(n, float(f)); ph = np.cumsum(f) / SR; s = np.sin(2 * np.pi * ph)
    return s if kind == 'sine' else 2 / np.pi * np.arcsin(s) if kind == 'triangle' else np.tanh(s * 5) if kind == 'square' else 2 * (ph % 1) - 1
def note(f, d, kind='triangle', to=None, a=0.008): n = max(8, int(d * SR)); t = np.arange(n) / SR; return osc(kind, f, to or f, n) * np.minimum(1, t / a) * np.exp(-4.5 * t / d) * np.minimum(1, (d - t) / 0.01)
def noise(d, lo, hi, shape): n = int(d * SR); X = np.fft.rfft(rs.randn(n)); q = np.fft.rfftfreq(n, 1 / SR); X[(q < lo) | (q > hi)] = 0; x = np.fft.irfft(X, n); return x / np.abs(x).max() * shape(np.arange(n) / n)
kick = lambda: note(150, 0.24, 'sine', 42, 0.002); hat = lambda: noise(0.05, 7000, 16000, lambda k: np.exp(-7 * k)); clap = lambda: noise(0.16, 900, 6000, lambda k: np.exp(-7 * k))
whoosh = lambda: noise(0.5, 300, 5000, lambda k: np.sin(np.pi * k) ** 3)
B = 60 / 124; CH = [[262, 330, 392], [220, 262, 330], [175, 220, 262], [196, 247, 294]]; LEAD = [7, None, 4, None, 5, 4, 2, None, 4, None, 2, None, 0, 2, 4, None]; SC = [523, 587, 659, 698, 784, 880, 988, 1047]
# The tune: happy and busy, except in the last seconds of the level, where only a ticking clock and a low pulse are left.
for i in range(int(T['total'] / B * 2)):
    t = i * B / 2; c = CH[(i // 8) % 4]; k = i % 8
    if F <= t < YES or t > E + 3.0: continue
    if t < 0.3 and i: pass
    put(music, t, note(c[[0, 1, 2, 1, 0, 2, 1, 2][k]] * 2, 0.26, 'triangle'), 0.10, 0.35 if k % 2 else -0.35)
    if k % 2 == 0: put(music, t, kick(), 0.5)
    if k in (2, 6): put(music, t, clap(), 0.20)
    if k % 2: put(music, t, hat(), 0.10, 0.2)
    put(music, t, note(c[0] / 4 * (2 if k in (3, 6) else 1), 0.24, 'square'), 0.085)
    if k in (1, 3, 5, 7):
        for f in c: put(music, t, note(f, 0.13, 'sawtooth'), 0.022)
    l = LEAD[i % 16]
    if l is not None and t > cut[1]['at']: put(music, t, note(SC[l], 0.3, 'triangle'), 0.085); put(music, t, note(SC[l] * 2, 0.2, 'sine'), 0.03)
t = F; gap = 0.5
while t < YES - 0.1:
    p = (t - F) / (YES - F); put(fx, t, note(70, 0.2, 'sine', 45), 0.55); put(fx, t + 0.13, note(62, 0.18, 'sine', 42), 0.35); put(fx, t, note(1900, 0.03, 'square'), 0.05 + 0.05 * p); put(music, t, note(110 * 2 ** (int(p * 6) / 12), gap, 'sawtooth'), 0.05); t += gap; gap = 0.5 - 0.22 * p
n = int((YES - F - 0.3) * SR); k = np.linspace(0, 1, n); put(music, F + 0.3, osc('sine', 180, 900, n) * k ** 2.5, 0.05); put(fx, YES - 1.6, noise(1.6, 2000, 12000, lambda k: k ** 3), 0.22)
for f in (523, 659, 784, 1047): put(fx, YES, note(f, 1.1, 'triangle'), 0.11)
put(fx, YES, noise(1.3, 3000, 15000, lambda k: np.exp(-5 * k)), 0.22); put(fx, YES, note(120, 0.5, 'sine', 38), 0.6)
# The sounds the game itself made, at the moments they happened on film.
for c in cut:
    if c['s']:
        I = T['info'][c['s']]; ms = {m['name']: m['t'] for m in I['marks']}
        def film_time(v, slow=c['s'] == 'finish'):
            if not slow: return v
            a = ms['last'] + 0.9; z = ms['won']; return v if v < a else a + (v - a) * 2.5 if a + (v - a) * 2.5 < z else z + (v - a - (z - a) / 2.5)
        for q in I['notes']:
            v = film_time(q['at'])
            if c['a'] <= v < c['a'] + c['len']: put(fx, c['at'] + v - c['a'], note(max(30, q['f']), q['len'], q['type'], q['to'], 0.01), q['vol'] * 1.35)
        for m in I['marks']:
            if m['name'] == 'shop' and c['a'] <= m['t'] + 0.001 < c['a'] + c['len']: put(fx, c['at'] + m['t'] - c['a'], whoosh(), 0.10); put(fx, c['at'] + m['t'] - c['a'], note(660, 0.12, 'sine', 990), 0.15)
    for a, _ in c['say']: put(fx, c['at'] + a + 0.02, note(330, 0.09, 'sine', 700), 0.16)
    if c['at']: put(fx, c['at'] - 0.25, whoosh(), 0.28)
for i in range(3): put(fx, E + 0.34 + i * 0.24, note(190, 0.16, 'sine', 70), 0.5)
for i, f in enumerate((523, 659, 784, 1047, 1319)): put(fx, E + 1.1 + i * 0.06, note(f, 0.5, 'triangle'), 0.15)
for f in (131, 262, 330, 392, 523): put(music, E + 3.05, note(f, 1.5, 'triangle'), 0.10)
duck = np.ones(len(music)); x = music * duck[:, None] * 0.9 + fx; echo = np.zeros_like(x); d = int(0.19 * SR); echo[d:] = x[:-d, ::-1] * 0.13; x = np.tanh((x + echo) * 1.1)[:N]; fade = int(0.35 * SR); x[-fade:] *= np.linspace(1, 0, fade)[:, None]; x *= 0.89 / np.abs(x).max()
with wave.open(out, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
print(out, round(len(x) / SR, 2), 's')

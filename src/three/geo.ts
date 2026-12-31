// A small modelling kit. Each model becomes one mesh with painted vertices and one label picture, so a full shelf draws quickly.
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
type V = [number, number, number];
export interface At { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }
const lin = (hex: string) => { const c = Color3.FromHexString(hex.length === 4 ? hex.replace(/[0-9a-f]/gi, '$&$&') : hex).toLinearSpace(); return [c.r, c.g, c.b] as V; };
/** The label picture keeps a white strip at the bottom; unlabelled surfaces point there. */
export const LABEL_BOTTOM = 0.0625;
export class Geo {
  pos: number[] = []; nor: number[] = []; col: number[] = []; uv: number[] = []; idx: number[] = [];
  private add(p: V[], n: V[], uv: [number, number][] | null, tri: number[], color: string, at: At, shade?: (p: V) => number) {
    const base = this.pos.length / 3, c = lin(color), { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1 } = at;
    const [cx, s1, cy, s2, cz, s3] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry), Math.cos(rz), Math.sin(rz)];
    const rot = ([a, b, d]: V): V => { [b, d] = [b * cx - d * s1, b * s1 + d * cx]; [a, d] = [a * cy + d * s2, -a * s2 + d * cy]; [a, b] = [a * cz - b * s3, a * s3 + b * cz]; return [a, b, d]; };
    p.forEach((q, i) => {
      const w = rot([q[0] * sx, q[1] * sy, q[2] * sz]), m = rot([n[i][0] / sx, n[i][1] / sy, n[i][2] / sz]), l = Math.hypot(...m) || 1, k = shade ? shade(q) : 1;
      this.pos.push(w[0] + x, w[1] + y, w[2] + z); this.nor.push(m[0] / l, m[1] / l, m[2] / l); this.col.push(c[0] * k, c[1] * k, c[2] * k, 1);
      this.uv.push(...(uv ? [uv[i][0], LABEL_BOTTOM + uv[i][1] * (1 - LABEL_BOTTOM)] : [0.5, LABEL_BOTTOM / 2]));
    });
    tri.forEach((t) => this.idx.push(base + t)); return this;
  }
  /** Turns a [radius, height] outline around the upright axis. Sharp corners stay sharp. */
  lathe(line: [number, number][], color: string, at: At = {}, seg = 20) {
    const p: V[] = [], n: V[] = [], t: number[] = [], N = line.length - 1;
    const norm = (i: number): [number, number] => { const dx = line[i + 1][0] - line[i][0], dy = line[i + 1][1] - line[i][1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
    const mix = (i: number, j: number): [number, number] => { const a = norm(i); if (j < 0 || j >= N) return a; const b = norm(j); if (a[0] * b[0] + a[1] * b[1] < 0.72) return a; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    for (let i = 0; i < N; i++) {
      const ends = [[line[i], mix(i, i - 1)], [line[i + 1], mix(i, i + 1)]] as const, base = p.length;
      for (const [[r, y], [nr, ny]] of ends) for (let k = 0; k <= seg; k++) { const a = (k / seg) * Math.PI * 2; p.push([Math.sin(a) * r, y, -Math.cos(a) * r]); n.push([Math.sin(a) * nr, ny, -Math.cos(a) * nr]); }
      for (let k = 0; k < seg; k++) { const a = base + k, b = a + seg + 1; t.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    return this.add(p, n, null, t, color, at);
  }
  /** Like lathe, but the outline is softened first. For fruit and other soft shapes. */
  soft(line: [number, number][], color: string, at: At = {}, seg = 22) {
    let l = line; for (let k = 0; k < 2; k++) l = [l[0], ...l.slice(1).flatMap(([x, y], i): [number, number][] => { const [a, b] = l[i]; return [[a * 0.75 + x * 0.25, b * 0.75 + y * 0.25], [a * 0.25 + x * 0.75, b * 0.25 + y * 0.75]]; }), l[l.length - 1]];
    return this.lathe(l, color, at, seg);
  }
  /** Round flat label facing the player. */
  disc(r: number, at: At) { const N = 28, ring = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2); return this.add([[0, 0, 0], ...ring.map((a) => [Math.cos(a) * r, Math.sin(a) * r, 0] as V)], Array(N + 1).fill([0, 0, -1]), [[0.5, 0.5], ...ring.map((a) => [0.5 + Math.cos(a) / 2, 0.5 + Math.sin(a) / 2] as [number, number])], ring.flatMap((_, i) => [0, i + 1, ((i + 1) % N) + 1]), '#ffffff', at); }
  cyl(r: number, h: number, color: string, at: At = {}, r2 = r, seg = 20, bevel = Math.min(0.03, h / 4)) { return this.lathe([[0, 0], [r - bevel, 0], [r, bevel], [r2, h - bevel], [r2 - bevel, h], [0, h]], color, at, seg); }
  ball(r: number, color: string, at: At = {}, seg = 16) { return this.lathe(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }), color, at, seg); }
  torus(R: number, r: number, color: string, at: At = {}, from = 0, to = Math.PI * 2, seg = 22) {
    const p: V[] = [], n: V[] = [], t: number[] = [], M = 10;
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= M; j++) { const a = from + ((to - from) * i) / seg, b = (j / M) * Math.PI * 2, q = R + r * Math.cos(b); p.push([Math.cos(a) * q, Math.sin(a) * q, Math.sin(b) * r]); n.push([Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]); }
    for (let i = 0; i < seg; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; t.push(a, b, a + 1, a + 1, b, b + 1); }
    return this.add(p, n, null, t, color, at);
  }
  /** A box with rounded edges, standing on y = 0. `pinch` narrows the top. */
  box(w: number, h: number, d: number, color: string, at: At = {}, r = 0.05, pinch = 1) {
    const H: V = [w / 2, h / 2, d / 2]; r = Math.min(r, ...H); const p: V[] = [], n: V[] = [], t: number[] = [];
    const line = (s: number) => [-s, -s + r * 0.3, -s + r, s - r, s - r * 0.3, s];
    for (let ax = 0; ax < 3; ax++) for (const side of [-1, 1]) {
      const [u, v] = [(ax + 1) % 3, (ax + 2) % 3], base = p.length;
      for (const a of line(H[u])) for (const b of line(H[v])) {
        const q: V = [0, 0, 0]; q[ax] = side * H[ax]; q[u] = a; q[v] = b;
        const c = q.map((x, i) => Math.min(H[i] - r, Math.max(-(H[i] - r), x))) as V, e = q.map((x, i) => x - c[i]) as V, l = Math.hypot(...e) || 1, m = e.map((x) => x / l) as V;
        const s = [c[0] + m[0] * r, c[1] + m[1] * r, c[2] + m[2] * r] as V, k = 1 + (pinch - 1) * (s[1] / h + 0.5); p.push([s[0] * k, s[1] + h / 2, s[2] * k]); n.push(m);
      }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const a = base + i * 6 + j; t.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); }
    }
    return this.add(p, n, null, t, color, at);
  }
  /** Flat label facing the player. (x, y) is its centre. */
  label(w: number, h: number, at: At, tint = '#ffffff') { return this.add([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]], Array(4).fill([0, 0, -1]), [[0, 0], [1, 0], [1, 1], [0, 1]], [0, 1, 2, 0, 2, 3], tint, at); }
  /** Label wrapped around the front of something round. */
  wrap(r: number, h: number, arc: number, at: At, tint = '#ffffff', r2 = r) {
    const p: V[] = [], n: V[] = [], uv: [number, number][] = [], t: number[] = [], N = 12;
    for (let i = 0; i <= N; i++) { const a = (i / N - 0.5) * arc; for (const j of [0, 1]) { const q = j ? r2 : r; p.push([Math.sin(a) * q, (j - 0.5) * h, -Math.cos(a) * q]); n.push([Math.sin(a), 0, -Math.cos(a)]); uv.push([i / N, j]); } }
    for (let i = 0; i < N; i++) t.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    return this.add(p, n, uv, t, tint, at);
  }
  /** Flat outline pushed into a solid, for bags, stars and awnings. */
  slab(pts: [number, number][], d: number, color: string, at: At = {}) {
    const p: V[] = [], n: V[] = [], t: number[] = [], N = pts.length, c: [number, number] = [pts.reduce((s, q) => s + q[0], 0) / N, pts.reduce((s, q) => s + q[1], 0) / N];
    for (const s of [-1, 1]) { const b = p.length; p.push([c[0], c[1], (s * d) / 2]); n.push([0, 0, s]); for (const q of pts) { p.push([q[0], q[1], (s * d) / 2]); n.push([0, 0, s]); } for (let i = 0; i < N; i++) t.push(b, b + 1 + i, b + 1 + ((i + 1) % N)); }
    pts.forEach((a, i) => { const q = pts[(i + 1) % N], b = p.length, l = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, m: V = [(q[1] - a[1]) / l, -(q[0] - a[0]) / l, 0]; p.push([a[0], a[1], -d / 2], [q[0], q[1], -d / 2], [q[0], q[1], d / 2], [a[0], a[1], d / 2]); n.push(m, m, m, m); t.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    return this.add(p, n, null, t, color, at);
  }
  /** Bounding box of everything so far. */
  size() { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; this.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], v); hi[i % 3] = Math.max(hi[i % 3], v); }); return { lo, hi }; }
  /** Scales to fit a place on the shelf, standing on y = 0 and centred. */
  fit(w: number, h: number, d: number) {
    const { lo, hi } = this.size(), k = Math.min(w / (hi[0] - lo[0]), h / (hi[1] - lo[1]), d / (hi[2] - lo[2]));
    for (let i = 0; i < this.pos.length; i += 3) { this.pos[i] = (this.pos[i] - (lo[0] + hi[0]) / 2) * k; this.pos[i + 1] = (this.pos[i + 1] - lo[1]) * k; this.pos[i + 2] = (this.pos[i + 2] - (lo[2] + hi[2]) / 2) * k; }
    return this;
  }
  mesh(name: string, scene: Scene) { const m = new Mesh(name, scene), v = new VertexData(); v.positions = this.pos; v.normals = this.nor; v.colors = this.col; v.uvs = this.uv; v.indices = this.idx; v.applyToMesh(m); return m; }
}

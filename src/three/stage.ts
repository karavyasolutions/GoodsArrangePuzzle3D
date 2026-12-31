// Draws the shelves and the shop front, turns touches into moves, and plays the animations.
import '@babylonjs/core/Helpers/sceneHelpers';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import '@babylonjs/core/Materials/Textures/Loaders/envTextureLoader';
import '@babylonjs/core/Particles/particleSystemComponent';
import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Meshes/instancedMesh';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Engine } from '@babylonjs/core/Engines/engine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CubeTexture } from '@babylonjs/core/Materials/Textures/cubeTexture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { ParticleSystem } from '@babylonjs/core/Particles/particleSystem';
import { Scene } from '@babylonjs/core/scene';
import type { Store } from '../core/content';
import { type Board, type GameEvent, type Pos, isLocked } from '../core/rules';
import { Geo } from './geo';
import { productMesh } from './products';
const W = 3.24, D = 1.9, ROW_Z = 0.86, FRONT_Z = -0.42;
const slotX = (s: number) => (s - 1) * 1.02;
const outBack = (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, smooth = (t: number) => t * t * (3 - 2 * t);
/** One product on the shelves. `to` is where it belongs; its node may be on the way there. */
interface View { node: InstancedMesh; type: number; look: string; to: Vector3 }
/** `owner` is the product a tween belongs to. A product never has more than one, so old moves can't undo new ones. */
interface Tween { t: number; d: number; wait: number; f: (k: number) => void; done?: () => void; owner?: number }
export interface StageHandlers { drop(from: Pos, shelf: number, slot: number): void; allowed(from: Pos, shelf: number): boolean; picked(): void; /** The player touched something in a back row. */ behind(): void; active(): boolean }

export class Stage {
  readonly engine: Engine; readonly scene: Scene;
  private cam: FreeCamera; private sun: DirectionalLight; private shadow: ShadowGenerator | null = null; private spark: ParticleSystem;
  private boardRoot: TransformNode; private shopRoot: TransformNode | null = null; private shopSpin: AbstractMesh[] = [];
  private shelfMesh: Mesh | null = null; private shutter: Mesh | null = null; private shelves: InstancedMesh[] = []; private locks = new Map<number, { cover: InstancedMesh; tag: Mesh }>();
  private items = new Map<number, View>(); private tweens: Tween[] = []; private leaving = new Set<InstancedMesh>(); private glow: Mesh; private ring: Mesh;
  private board: Board | null = null; private store!: Store; private cols = 3; private mystery = false; private mode: 'shop' | 'board' = 'shop';
  private held: { pos: Pos; id: number; x: number; y: number; moved: boolean; pointer: number } | null = null; private chosen: { pos: Pos; id: number } | null = null; private hintIds: { id: number; shelf: number } | null = null;
  /** Shelf height; grows to use a tall screen, so goods behind can be seen. */
  private H = 1.62; private pad = { top: 90, bottom: 190 }; private awake = 30; private clock = 0; private stopped = false;
  constructor(private canvas: HTMLCanvasElement, private on: StageHandlers, high: boolean) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' }, false);
    this.scene = new Scene(this.engine); this.scene.clearColor = new Color4(0, 0, 0, 0); this.scene.skipPointerMovePicking = true; this.scene.autoClear = true;
    this.cam = new FreeCamera('cam', new Vector3(0, 0, -30), this.scene); this.cam.fov = 0.42; this.cam.minZ = 1; this.cam.maxZ = 200;
    this.scene.environmentTexture = CubeTexture.CreateFromPrefilteredData('./env/studio.env', this.scene); this.scene.environmentIntensity = 0.75;
    (this.scene.environmentTexture as CubeTexture).onLoadObservable.add(() => this.wake(20));
    this.sun = new DirectionalLight('sun', new Vector3(-0.35, -1, 0.95), this.scene); this.sun.intensity = 2.4; this.sun.diffuse = new Color3(1, 0.96, 0.88);
    const ip = this.scene.imageProcessingConfiguration; ip.toneMappingEnabled = true; ip.toneMappingType = 2; ip.exposure = 1.25; ip.contrast = 1.05;
    this.boardRoot = new TransformNode('board', this.scene);
    const flat = (name: string, a: number) => { const m = new StandardMaterial(name, this.scene); m.disableLighting = true; m.emissiveColor = Color3.White(); m.alpha = a; return m; };
    this.glow = CreatePlane('glow', { width: W - 0.2, height: 1 }, this.scene); this.glow.material = flat('glow', 0.38); this.glow.isVisible = false;
    this.ring = new Geo().torus(0.42, 0.045, '#ffffff', { rx: Math.PI / 2 }).mesh('ring', this.scene); this.ring.material = flat('ring', 1); this.ring.isVisible = false;
    this.spark = this.makeSpark(); this.setQuality(high);
    this.engine.runRenderLoop(() => this.frame());
    addEventListener('resize', () => this.resize());
    canvas.addEventListener('pointerdown', (e) => this.down(e)); canvas.addEventListener('pointermove', (e) => this.drag(e));
    canvas.addEventListener('pointerup', (e) => this.up(e)); canvas.addEventListener('pointercancel', () => this.cancel()); canvas.addEventListener('lostpointercapture', (e) => { if (this.held?.pointer === e.pointerId) this.cancel(); });
    canvas.addEventListener('webglcontextrestored', () => this.wake(60));
  }
  setQuality(high: boolean) {
    this.engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio || 1, high ? 2 : 1.25)); this.shadow?.dispose(); this.shadow = null;
    if (high) { const s = new ShadowGenerator(1024, this.sun); s.usePercentageCloserFiltering = true; s.filteringQuality = ShadowGenerator.QUALITY_MEDIUM; s.bias = 0.006; s.normalBias = 0.02; s.setDarkness(0.35); this.shadow = s; this.items.forEach((v) => s.addShadowCaster(v.node)); }
    this.resize();
  }
  /** Nothing is drawn while nothing moves, which keeps the phone cool. */
  wake(frames = 3) { this.awake = Math.max(this.awake, frames); }
  sleep(on: boolean) { this.stopped = on; if (!on) this.wake(10); }
  private frame() {
    const dt = Math.min(0.05, this.engine.getDeltaTime() / 1000); if (this.stopped) return;
    const busy = this.tweens.length > 0 || this.held || this.chosen || this.hintIds || this.mode === 'shop' || this.spark.getActiveCount() > 0;
    if (!busy && this.awake <= 0) return; this.awake--; this.clock += dt;
    for (const t of this.tweens.slice()) { if (!this.tweens.includes(t)) continue; if (t.wait > 0) { t.wait -= dt; continue; } t.t += dt; const k = Math.min(1, t.t / t.d); t.f(k); if (k === 1) { const at = this.tweens.indexOf(t); if (at >= 0) this.tweens.splice(at, 1); t.done?.(); if (!this.tweens.length && !this.held) this.verify(); } }
    if (this.mode === 'shop' && this.shopRoot) { this.shopRoot.rotation.y = Math.sin(this.clock * 0.45) * 0.16; this.shopSpin.forEach((m, i) => { m.position.y = m.metadata.y + Math.abs(Math.sin(this.clock * 1.6 + i)) * 0.12; }); }
    this.mark(); this.scene.render();
  }
  private tween(d: number, f: (k: number) => void, wait = 0, done?: () => void, owner?: number) { this.tweens.push({ t: 0, d, wait, f, done, owner }); }
  private halt(id: number) { this.tweens = this.tweens.filter((t) => t.owner !== id); }
  /** Moves a product to where it belongs, replacing whatever it was doing. */
  private glide(id: number, to: Vector3, row: number, d: number, wait = 0, o: { arc?: number; squash?: boolean } = {}) {
    const v = this.items.get(id); if (!v) return; this.halt(id); v.to = to; let from: Vector3 | null = null, size = 1, turn = 0;
    this.tween(d, (k) => {
      if (!from) { this.setLook(v, row); from = v.node.position.clone(); size = v.node.scaling.x; turn = v.node.rotation.z; }
      const s = smooth(k); Vector3.LerpToRef(from, to, s, v.node.position); if (o.arc) v.node.position.z -= Math.sin(k * Math.PI) * o.arc; v.node.scaling.setAll(size + (1 - size) * s); v.node.rotation.set(0, 0, turn * (1 - s));
    }, wait, () => { this.rest(v); if (o.squash) this.tween(0.16, (k) => { const q = Math.sin(k * Math.PI) * 0.1; v.node.scaling.set(1 + q, 1 - q, 1 + q); }, 0, () => this.rest(v), id); }, id);
  }
  private rest(v: View) { v.node.position.copyFrom(v.to); v.node.scaling.setAll(1); v.node.rotation.setAll(0); }
  /** Safety net: once everything is still, the picture must be exactly the board. */
  private verify() {
    const b = this.board; if (!b || this.mode !== 'board') return; const seen = new Set<number>();
    b.shelves.forEach((s, i) => s.rows.forEach((r, row) => r.forEach((c, slot) => { if (!c) return; seen.add(c.id); const v = this.view(c.id, c.type, row, this.place(i, slot, row)); this.setLook(v, row); v.to = this.place(i, slot, row); this.rest(v); })));
    this.dropUnknown(seen); this.leaving.forEach((n) => n.dispose()); this.leaving.clear(); this.wake(4);
  }
  private dropUnknown(seen: Set<number>) { this.items.forEach((v, id) => { if (!seen.has(id)) { this.halt(id); v.node.dispose(); this.items.delete(id); } }); }
  /** Jumps to the end of every animation. */
  finish() { for (let i = 0; i < 20 && this.tweens.length; i++) { const all = this.tweens; this.tweens = []; for (const t of all) { t.f(1); t.done?.(); } } this.wake(5); }
  private makeSpark() {
    const p = new ParticleSystem('spark', 260, this.scene), t = new DynamicTexture('star', 64, this.scene, false), c = t.getContext(); c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 13 : 30; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.fill(); t.update(); t.hasAlpha = true;
    p.particleTexture = t; p.emitter = new Vector3(0, 0, 0); p.minEmitBox = new Vector3(-1.1, 0.2, -0.4); p.maxEmitBox = new Vector3(1.1, 0.9, 0);
    p.minSize = 0.12; p.maxSize = 0.38; p.minLifeTime = 0.35; p.maxLifeTime = 0.85; p.direction1 = new Vector3(-3, 2, -3); p.direction2 = new Vector3(3, 5, -1); p.gravity = new Vector3(0, -8, 0); p.minAngularSpeed = -5; p.maxAngularSpeed = 5;
    p.color1 = new Color4(1, 0.85, 0.3, 1); p.color2 = new Color4(1, 0.5, 0.6, 1); p.colorDead = new Color4(1, 1, 1, 0); p.blendMode = ParticleSystem.BLENDMODE_STANDARD; p.manualEmitCount = 0; p.start(); return p;
  }
  private burst(at: Vector3, n = 34) { this.spark.emitter = at.clone(); this.spark.manualEmitCount = n; this.wake(8); }

  // ---- layout -------------------------------------------------------------------------------------------------------
  setPadding(top: number, bottom: number) { this.pad = { top, bottom }; this.fit(); }
  resize() { this.engine.resize(); this.fit(); this.wake(5); }
  private fit() {
    const h = this.canvas.clientHeight || innerHeight, w = this.canvas.clientWidth || innerWidth, room = Math.max(120, h - this.pad.top - this.pad.bottom), tan = Math.tan(this.cam.fov / 2);
    const [bw, bh] = this.mode === 'shop' ? [8.6, 9.4] : [this.cols * W + 0.5, Math.ceil(this.shelves.length / this.cols) * this.H + 0.5];
    const perPx = Math.max(bw / (w - 22), bh / room), dist = (perPx * h) / (2 * tan) + (this.mode === 'board' ? D / 2 + 0.4 : 0), shift = (this.pad.top - this.pad.bottom) / 2 * perPx, cy = this.mode === 'shop' ? 3.6 : -((Math.ceil(this.shelves.length / this.cols) * this.H) / 2);
    const lift = dist * (this.mode === 'shop' ? 0.09 : 0.13); this.cam.position.set(0, cy + shift + lift, -dist); this.cam.setTarget(new Vector3(0, cy + shift, 0)); this.sun.position = new Vector3(6, cy + 18, -18); this.wake(4);
  }
  private shelfPos(i: number) { const rows = Math.floor(i / this.cols), n = this.shelves.length, last = Math.floor((n - 1) / this.cols), inRow = rows === last ? n - last * this.cols : this.cols; return new Vector3(((i % this.cols) - (inRow - 1) / 2) * W, -(rows + 1) * this.H, 0); }
  private place(shelf: number, slot: number, row: number) { const p = this.shelfPos(shelf); return new Vector3(p.x + slotX(slot), p.y + 0.1, FRONT_Z + Math.min(row, 2) * ROW_Z); }

  // ---- shelves ------------------------------------------------------------------------------------------------------
  private wood(name: string, color: string) {
    const m = new PBRMaterial(name, this.scene), t = new DynamicTexture(name, { width: 256, height: 256 }, this.scene, true), c = t.getContext(); c.fillStyle = '#fff'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(70,40,15,${0.03 + (i % 5) * 0.018})`; c.lineWidth = 1 + (i % 3); const y = (i * 37) % 256; c.beginPath(); c.moveTo(0, y); (c as unknown as CanvasRenderingContext2D).bezierCurveTo(80, y + 6, 170, y - 6, 256, y); c.stroke(); } t.update();
    m.albedoTexture = t; m.albedoColor = Color3.FromHexString(color).toLinearSpace(); m.metallic = 0; m.roughness = 0.55; m.backFaceCulling = false; return m;
  }
  openBoard(board: Board, store: Store, cols: number, mystery: boolean) {
    this.clearBoard(); this.shopRoot?.setEnabled(false); this.mode = 'board'; this.board = board; this.store = store; this.cols = cols; this.mystery = mystery;
    const unit = ((this.canvas.clientWidth || innerWidth) - 24) / (cols * W + 0.2), room = (this.canvas.clientHeight || innerHeight) - this.pad.top - this.pad.bottom - 24; this.H = Math.min(2.15, Math.max(1.55, room / unit / Math.ceil(board.shelves.length / cols)));
    const g = new Geo(), t = 0.1; g.box(W, this.H, 0.06, store.back, { z: D / 2 }, 0.01); for (const y of [0, this.H - t / 2]) g.box(W, t, D, '#ffffff', { y: y - (y ? 0 : t / 2) + (y ? 0 : 0.05) }, 0.02); for (const s of [-1, 1]) g.box(t, this.H, D, '#ffffff', { x: (s * W) / 2 }, 0.02);
    // Planks take the shop's wood colour; the back panel keeps its own.
    const wood = Color3.FromHexString(store.wood).toLinearSpace(), back = Color3.FromHexString(store.back).toLinearSpace();
    for (let i = 0, v = 0; i < g.col.length; i += 4, v++) if (v >= 216) { g.col[i] = wood.r; g.col[i + 1] = wood.g; g.col[i + 2] = wood.b; g.uv[v * 2] = (g.pos[v * 3] + g.pos[v * 3 + 2]) * 0.3; g.uv[v * 2 + 1] = g.pos[v * 3 + 1] * 0.4 + g.pos[v * 3 + 2] * 0.4; } else { g.col[i] = back.r; g.col[i + 1] = back.g; g.col[i + 2] = back.b; }
    this.shelfMesh = g.mesh('shelf', this.scene); this.shelfMesh.material = this.wood('shelf', '#ffffff'); this.shelfMesh.receiveShadows = true; this.shelfMesh.isVisible = false;
    const c = new Geo(); c.box(W - 0.14, this.H - 0.16, 0.08, store.trim, {}, 0.02); for (let y = 0.12; y < this.H - 0.25; y += 0.23) c.box(W - 0.14, 0.05, 0.05, '#ffffff', { y, z: -0.05 }, 0.02);
    this.shutter = c.mesh('shutter', this.scene); const m = new PBRMaterial('shutter', this.scene); m.metallic = 0.3; m.roughness = 0.45; m.backFaceCulling = false; this.shutter.material = m; this.shutter.isVisible = false;
    board.shelves.forEach(() => this.addShelfMesh()); this.shelves.forEach((s, i) => s.position.copyFrom(this.shelfPos(i)));
    board.shelves.forEach((_, i) => { if (isLocked(board, i)) this.addLock(i); }); this.fit(); this.sync(board, false);
    this.items.forEach((v, id) => { const y = v.node.position.y, d = 0.012 * (v.node.position.x + 5 - y); v.node.scaling.setAll(0.001); this.tween(0.28, (k) => v.node.scaling.setAll(Math.max(0.001, outBack(k))), Math.max(0, d), () => this.rest(v), id); });
  }
  private addShelfMesh() { const i = this.shelfMesh!.createInstance('s'); i.parent = this.boardRoot; i.isPickable = false; this.shelves.push(i); return i; }
  private addLock(i: number) {
    const cover = this.shutter!.createInstance('lock'), p = this.shelfPos(i); cover.position.set(p.x, p.y + 0.08, -D / 2 + 0.05); cover.isPickable = false;
    const tag = CreatePlane('tag', { width: 1.5, height: 0.75 }, this.scene), t = new DynamicTexture('tag', { width: 256, height: 128 }, this.scene, true), m = new StandardMaterial('tag', this.scene); m.disableLighting = true; m.emissiveTexture = t; m.opacityTexture = t; t.hasAlpha = true; tag.material = m; tag.position.set(p.x, p.y + this.H / 2, -D / 2 - 0.08); tag.isPickable = false;
    this.locks.set(i, { cover, tag }); this.paintLock(i);
  }
  private paintLock(i: number) {
    const l = this.locks.get(i), b = this.board; if (!l || !b) return; const t = (l.tag.material as StandardMaterial).emissiveTexture as DynamicTexture, c = t.getContext() as unknown as CanvasRenderingContext2D; c.clearRect(0, 0, 256, 128);
    c.fillStyle = '#fff8ea'; c.beginPath(); c.roundRect(8, 8, 240, 112, 40); c.fill(); c.fillStyle = '#4a3428'; c.beginPath(); c.roundRect(40, 56, 60, 46, 10); c.fill(); c.strokeStyle = '#4a3428'; c.lineWidth = 11; c.beginPath(); c.arc(70, 54, 20, Math.PI, 0); c.stroke();
    c.font = '700 76px "Fredoka Variable", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(b.shelves[i].lock - b.matches), 170, 68); t.update();
  }
  private clearBoard() {
    this.cancel(); this.hintIds = null; this.tweens = []; this.items.forEach((v) => v.node.dispose()); this.items.clear(); this.leaving.forEach((n) => n.dispose()); this.leaving.clear(); this.shelves.forEach((s) => s.dispose()); this.shelves = [];
    this.locks.forEach((l) => { l.cover.dispose(); l.tag.dispose(false, true); }); this.locks.clear(); this.shelfMesh?.dispose(false, true); this.shutter?.dispose(false, true); this.shelfMesh = this.shutter = null; this.board = null;
  }
  /** Makes the picture match the board. Used at the start and after undo, shuffle and extra shelf. */
  sync(board: Board, animate = true) {
    this.held = null; this.chosen = null; this.hintIds = null; this.glow.isVisible = false; this.board = board;
    while (this.shelves.length < board.shelves.length) { const s = this.addShelfMesh(); s.scaling.setAll(0.01); this.tween(0.4, (k) => s.scaling.setAll(Math.max(0.01, outBack(k)))); }
    while (this.shelves.length > board.shelves.length) this.shelves.pop()!.dispose();
    this.shelves.forEach((s, i) => s.position.copyFrom(this.shelfPos(i))); this.fit();
    board.shelves.forEach((_, i) => { const l = this.locks.get(i); if (isLocked(board, i)) { if (!l) this.addLock(i); else this.paintLock(i); } else if (l) this.openLock(i); });
    const seen = new Set<number>();
    board.shelves.forEach((s, i) => s.rows.forEach((r, row) => r.forEach((c, slot) => {
      if (!c) return; seen.add(c.id); const to = this.place(i, slot, row), known = this.items.has(c.id), v = this.view(c.id, c.type, row, to);
      if (animate && known) this.glide(c.id, to, row, 0.32, 0, { arc: Vector3.DistanceSquared(v.node.position, to) > 0.01 ? 1.2 : 0 }); else { this.halt(c.id); this.setLook(v, row); v.to = to; this.rest(v); }
    })));
    this.dropUnknown(seen); this.wake(5);
  }
  private view(id: number, type: number, row: number, at: Vector3): View {
    const old = this.items.get(id); if (old) return old;
    const look = this.lookOf(type, row), v: View = { node: this.copy(look), type, look, to: at }; v.node.position.copyFrom(at); this.items.set(id, v); v.node.setEnabled(row < 3); return v;
  }
  private lookOf(type: number, row: number) { return `${row > 0 && this.mystery ? 'gift' : this.store.goods[type]}:${row > 0}`; }
  private copy(look: string) { const [name, back] = look.split(':'), n = productMesh(name, this.scene, back === 'true').createInstance('i'); n.isPickable = false; if (back !== 'true') this.shadow?.addShadowCaster(n); return n; }
  /** Normal in front, dark or boxed behind. */
  private setLook(v: View, row: number) {
    const look = this.lookOf(v.type, row); if (look !== v.look) { const old = v.node; v.node = this.copy(look); v.look = look; v.node.position.copyFrom(old.position); v.node.scaling.copyFrom(old.scaling); v.node.rotation.copyFrom(old.rotation); old.dispose(); }
    v.node.setEnabled(row < 3);
  }
  private openLock(i: number) { const l = this.locks.get(i); if (!l) return; this.locks.delete(i); l.tag.dispose(false, true); const y = l.cover.position.y; this.tween(0.5, (k) => { l.cover.scaling.y = Math.max(0.01, 1 - k); l.cover.position.y = y + k * (this.H - 0.16); }, 0.2, () => l.cover.dispose()); }
  /** Plays what just happened. The rules have already finished; this only shows it. */
  play(events: GameEvent[], onMatch: (n: number) => void) {
    const b = this.board; if (!b) return; this.clearMarks(); let wait = 0;
    for (const e of events) {
      if (e.kind === 'move') { const v = this.items.get(e.item.id); if (!v) continue; const to = this.place(e.to.shelf, e.to.slot, 0), d = 0.12 + Math.min(0.14, Vector3.Distance(v.node.position, to) * 0.02); this.glide(e.item.id, to, 0, d, 0, { squash: true }); wait += d; }
      else if (e.kind === 'match') {
        const n = events.filter((x) => x.kind === 'match').indexOf(e), at = this.shelfPos(e.shelf); at.y += 0.3; at.z = -0.8; const w = wait + 0.1; wait = w + 0.34;
        e.items.forEach((it, j) => {
          const v = this.items.get(it.id); if (!v) return; this.items.delete(it.id); this.setLook(v, 0); const node = v.node; this.leaving.add(node);
          // The product just dropped may still land; anything else it was doing ends here.
          if (events.some((x) => x.kind === 'move' && x.item.id === it.id)) this.tweens.forEach((t) => { if (t.owner === it.id) t.owner = undefined; }); else this.halt(it.id);
          let from: Vector3 | null = null; const to = new Vector3(at.x + (j - 1) * 0.35, at.y + 0.5, -1.9);
          this.tween(0.34, (k) => { from ??= node.position.clone(); Vector3.LerpToRef(from, to, smooth(k), node.position); node.rotation.y = k * 5; node.scaling.setAll(k < 0.4 ? 1 + k * 0.7 : Math.max(0.01, 1.28 * (1 - (k - 0.4) / 0.6))); }, w, () => { node.dispose(); this.leaving.delete(node); });
        });
        this.tween(0.01, () => {}, w + 0.16, () => { this.burst(at); onMatch(n); this.locks.forEach((_, i) => this.paintLock(i)); });
      } else if (e.kind === 'unlock') { this.tween(0.01, () => {}, wait, () => this.openLock(e.shelf)); }
    }
    // Everything whose place changed steps to its new one.
    const moved = new Set(events.flatMap((e) => (e.kind === 'move' ? [e.item.id] : [])));
    b.shelves.forEach((s, i) => s.rows.forEach((r, row) => r.forEach((c, slot) => {
      if (!c || moved.has(c.id)) return; const to = this.place(i, slot, row), v = this.view(c.id, c.type, row, to); if (Vector3.DistanceSquared(v.to, to) > 0.0001 || v.look !== this.lookOf(c.type, row)) this.glide(c.id, to, row, 0.26, wait);
    })));
    this.wake(4);
  }

  // ---- touch --------------------------------------------------------------------------------------------------------
  private world(e: PointerEvent, z: number) { const r = this.canvas.getBoundingClientRect(), ray = this.scene.createPickingRay(e.clientX - r.left, e.clientY - r.top, Matrix.Identity(), this.cam), t = (z - ray.origin.z) / ray.direction.z; return ray.origin.add(ray.direction.scale(t)); }
  private spot(p: { x: number; y: number }): Pos | null {
    for (let i = 0; i < this.shelves.length; i++) { const s = this.shelfPos(i); if (Math.abs(p.x - s.x) <= W / 2 && p.y >= s.y && p.y < s.y + this.H) return { shelf: i, slot: Math.max(0, Math.min(2, Math.round((p.x - s.x) / 1.02) + 1)) }; } return null;
  }
  private down(e: PointerEvent) {
    if (this.mode !== 'board' || !this.board || !this.on.active() || this.held) return; const p = this.world(e, FRONT_Z), at = this.spot(p); if (!at) return this.unchoose();
    const c = isLocked(this.board, at.shelf) ? null : this.board.shelves[at.shelf].rows[0][at.slot];
    if (this.chosen && (!c || at.shelf !== this.chosen.pos.shelf) && this.on.allowed(this.chosen.pos, at.shelf)) { const f = this.chosen.pos; this.unchoose(); this.on.drop(f, at.shelf, at.slot); return; }
    this.unchoose(); if (!c) { if (!isLocked(this.board, at.shelf) && this.board.shelves[at.shelf].rows[1]?.[at.slot]) this.on.behind(); return; } const v = this.items.get(c.id); if (!v) return;
    this.canvas.setPointerCapture(e.pointerId); this.clearMarks(); this.halt(c.id); this.setLook(v, 0); v.to = this.place(at.shelf, at.slot, 0); this.rest(v); this.held = { pos: at, id: c.id, x: e.clientX, y: e.clientY, moved: false, pointer: e.pointerId }; v.node.scaling.setAll(1.12); this.on.picked(); this.wake(5);
  }
  private drag(e: PointerEvent) {
    const h = this.held; if (!h || h.pointer !== e.pointerId) return; if (!h.moved && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 9) return; h.moved = true; const v = this.items.get(h.id); if (!v) return this.cancel();
    const p = this.world(e, -1.6); v.node.position.set(p.x, p.y - 0.35, -1.6); v.node.rotation.z = Math.max(-0.25, Math.min(0.25, -e.movementX * 0.02)); const at = this.spot(this.world(e, FRONT_Z));
    if (at && at.shelf !== h.pos.shelf) this.showGlow(at.shelf, this.on.allowed(h.pos, at.shelf)); else this.glow.isVisible = false;
  }
  private showGlow(shelf: number, ok: boolean) { const s = this.shelfPos(shelf); this.glow.position.set(s.x, s.y + this.H / 2, -D / 2 - 0.03); this.glow.scaling.y = this.H - 0.22; (this.glow.material as StandardMaterial).emissiveColor = Color3.FromHexString(ok ? '#7dff9a' : '#ff6b5e'); this.glow.isVisible = true; }
  private up(e: PointerEvent) {
    const h = this.held; if (!h || h.pointer !== e.pointerId) return; this.held = null; this.glow.isVisible = false; const v = this.items.get(h.id); if (!v) return; v.node.rotation.setAll(0);
    if (!h.moved) { this.chosen = { pos: h.pos, id: h.id }; return; }
    const at = this.spot(this.world(e, FRONT_Z)); if (at && at.shelf !== h.pos.shelf && this.on.active()) { if (this.on.allowed(h.pos, at.shelf)) { this.on.drop(h.pos, at.shelf, at.slot); return; } this.on.drop(h.pos, -1, 0); }
    this.home(h.id, h.pos);
  }
  private home(id: number, pos: Pos) { this.glide(id, this.place(pos.shelf, pos.slot, 0), 0, 0.2); }
  /** Puts back whatever is in the player's hand, for example when the clock runs out. */
  cancel() { const h = this.held; this.held = null; this.glow.isVisible = false; if (h && this.board) this.home(h.id, h.pos); this.unchoose(); }
  private unchoose() { const c = this.chosen; this.chosen = null; if (c && this.board) this.home(c.id, c.pos); }
  /** Stops pointing at things and gives them their normal size back. */
  private clearMarks() { for (const m of [this.chosen, this.hintIds]) { const v = m && this.items.get(m.id); if (v && !this.tweens.some((t) => t.owner === m.id)) this.rest(v); } this.chosen = null; this.hintIds = null; this.glow.isVisible = false; }
  showHint(from: Pos, shelf: number) { this.unchoose(); this.clearMarks(); const c = this.board?.shelves[from.shelf].rows[0][from.slot]; if (c) this.hintIds = { id: c.id, shelf }; this.wake(5); }
  private mark() {
    const id = this.chosen?.id ?? this.hintIds?.id, v = id === undefined ? null : this.items.get(id); this.ring.isVisible = !!v && !this.held; if (!v || this.held) return;
    const k = Math.sin(this.clock * 7); this.ring.position.set(v.node.position.x, v.node.position.y + 0.04, v.node.position.z); (this.ring.material as StandardMaterial).emissiveColor = Color3.FromHexString('#ffd23f'); if (!this.tweens.some((t) => t.owner === id)) v.node.scaling.setAll(1.08 + k * 0.04); if (this.hintIds) { this.showGlow(this.hintIds.shelf, true); this.glow.visibility = 0.7 + k * 0.3; } else this.glow.isVisible = false;
  }
  /** Where a shelf is on the screen, for floating text. */
  screen(shelf: number) { const p = this.shelfPos(shelf); p.y += this.H / 2; const w = this.canvas.clientWidth, h = this.canvas.clientHeight, v = Vector3.Project(p, Matrix.Identity(), this.scene.getTransformMatrix(), this.cam.viewport.toGlobal(w, h)); return { x: v.x, y: v.y }; }
  slotScreen(at: Pos) { const w = this.canvas.clientWidth, h = this.canvas.clientHeight, p = this.place(at.shelf, at.slot, 0); p.y += 0.5; const v = Vector3.Project(p, Matrix.Identity(), this.scene.getTransformMatrix(), this.cam.viewport.toGlobal(w, h)); return { x: v.x, y: v.y }; }
  cheer() { for (let i = 0; i < 4; i++) this.tween(0.01, () => {}, i * 0.22, () => this.burst(new Vector3((i % 2 ? 2 : -2), this.cam.target.y + 1 - i, -2), 45)); }

  // ---- shop front ---------------------------------------------------------------------------------------------------
  openShop(store: Store) {
    this.clearBoard(); this.mode = 'shop'; this.store = store; this.shopRoot?.dispose(false, false); this.shopSpin = []; const root = (this.shopRoot = new TransformNode('shop', this.scene)), g = new Geo(), wood = store.wood, trim = store.trim, wall = store.wall;
    g.cyl(4.3, 0.3, '#e9dcc3', { y: -0.3 }, 4.3, 40, 0.06).cyl(4.6, 0.25, '#8fc46a', { y: -0.5 }, 4.6, 40, 0.08);
    g.box(5.6, 4.6, 3, wall, { z: 1 }, 0.12).box(6, 0.35, 3.4, trim, { y: 4.5, z: 1 }, 0.1).box(3, 1.1, 2.4, wall, { y: 4.8, z: 1.1 }, 0.12).box(3.3, 0.25, 2.7, trim, { y: 5.85, z: 1.1 }, 0.08);
    g.box(1.2, 2.2, 0.16, trim, { y: 0.02, z: -0.52 }, 0.05).box(0.9, 1.5, 0.1, '#bfe9f5', { y: 0.5, z: -0.58 }, 0.04).ball(0.07, '#ffd23f', { x: 0.42, y: 1.05, z: -0.68 }, 10).box(1.7, 0.12, 0.8, wood, { y: 0, z: -0.95 }, 0.04);
    for (const s of [-1, 1]) { g.box(1.55, 1.6, 0.16, wood, { x: s * 1.85, y: 0.7, z: -0.5 }, 0.05).box(1.3, 1.35, 0.1, '#2f5563', { x: s * 1.85, y: 0.82, z: -0.57 }, 0.03).box(1.3, 0.08, 0.3, wood, { x: s * 1.85, y: 0.82, z: -0.66 }, 0.02); for (const x of [1.35, 2.3]) g.box(0.75, 0.9, 0.12, '#bfe9f5', { x: s * x, y: 3.25, z: -0.5 }, 0.04).box(0.85, 0.1, 0.24, trim, { x: s * x, y: 3.15, z: -0.55 }, 0.03); }
    for (let i = 0; i < 10; i++) { const x = -2.7 + i * 0.6; g.box(0.6, 0.09, 1.25, i % 2 ? '#fffaf0' : trim, { x, y: 2.62, z: -0.98, rx: -0.42 }, 0.03).ball(0.3, i % 2 ? '#fffaf0' : trim, { x, y: 2.37, z: -1.53, sz: 0.18, sy: 0.75 }, 12); }
    for (const s of [-1, 1]) { g.cyl(0.35, 0.5, '#c9704a', { x: s * 3.35, z: -0.6 }, 0.42, 16).ball(0.55, '#58a84a', { x: s * 3.35, y: 0.95, z: -0.6 }, 14).ball(0.38, '#79c65f', { x: s * 3.35, y: 1.5, z: -0.6 }, 14).box(1.4, 0.45, 0.7, wood, { x: s * 1.95, y: 0, z: -1.5 }, 0.04); }
    g.label(2.7, 0.92, { y: 5.35, z: -0.13 });
    const m = g.mesh('shopfront', this.scene), mat = new PBRMaterial('shopfront', this.scene), t = new DynamicTexture('sign', { width: 512, height: 256 }, this.scene, true), c = t.getContext() as unknown as CanvasRenderingContext2D; mat.metallic = 0; mat.roughness = 0.6; mat.backFaceCulling = false;
    c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 512, 236); c.fillStyle = trim; c.textAlign = 'center'; c.textBaseline = 'middle'; const words = store.name.split(' '), cut = Math.ceil(words.length / 2), lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]; lines.forEach((l, i) => { c.font = '700 104px "Fredoka Variable", sans-serif'; const w = c.measureText(l).width; c.save(); c.translate(256, 66 + i * 106); if (w > 470) c.scale(470 / w, 1); c.fillText(l, 0, 0); c.restore(); }); t.update(); mat.albedoTexture = t; m.material = mat; m.parent = root; m.receiveShadows = true; this.shadow?.addShadowCaster(m);
    store.goods.slice(0, 6).forEach((id, i) => { const n = productMesh(id, this.scene).createInstance('d'), s = i < 3 ? -1 : 1; n.parent = root; n.position.set(s * 1.95 + ((i % 3) - 1) * 0.46, 0.42, -1.5); n.scaling.setAll(0.62); n.metadata = { y: 0.42 }; this.shopSpin.push(n); });
    store.goods.slice(6, 10).forEach((id, i) => { const n = productMesh(id, this.scene).createInstance('w'); n.parent = root; n.position.set((i < 2 ? -1 : 1) * 1.85 + (i % 2 ? 0.32 : -0.32), 0.9, -0.72); n.scaling.setAll(0.66); });
    this.fit(); this.wake(10);
  }
}

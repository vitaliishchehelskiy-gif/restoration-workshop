import { Container, Mesh, type TextureSource, type UniformGroup } from 'pixi.js';
import type { Grime, GrimeMode } from './grime';
import type { Materials, PartMesh } from './materials';
import { bakeBasin, BASIN_HALF, type PartArt } from './parts';
import type { SceneUniforms } from './shaders';
import type { Work } from './save';
import type { Area } from './shapes';

export interface Pose { x: number; y: number; s: number; r: number; a: number }

export const pose = (x: number, y: number, s: number, r = 0, a = 1): Pose => ({ x, y, s, r, a });

/** A container that glides towards its target pose. */
export class Actor {
  readonly view = new Container();
  target = pose(0, 0, 1);
  rate = 9;
  private now = pose(0, 0, 1);

  constructor(...children: Container[]) {
    if (children.length) this.view.addChild(...children);
  }

  get x() { return this.now.x; }
  get y() { return this.now.y; }

  to(target: Pose, rate = 9) {
    this.target = target;
    this.rate = rate;
  }

  set(p: Pose) {
    this.now = { ...p };
    this.target = p;
    this.apply();
  }

  hide() {
    this.set({ ...this.now, a: 0 });
  }

  /** A short jolt; the actor glides back by itself. */
  kick(size: number) {
    this.now.s *= 1 - size;
    this.now.y += size;
  }

  settle() {
    this.set(this.target);
  }

  update(dt: number) {
    const k = 1 - Math.exp(-this.rate * dt);
    for (const key of ['x', 'y', 's', 'r', 'a'] as const) this.now[key] += (this.target[key] - this.now[key]) * k;
    this.apply();
  }

  private apply() {
    const { x, y, s, r, a } = this.now;
    this.view.position.set(x, y);
    this.view.scale.set(s);
    this.view.rotation = r;
    this.view.alpha = a;
    this.view.visible = a > 0.01;
  }
}

export interface Point { x: number; y: number }
/** A dent in the plate: depth 1 is untouched, 0 is flat. */
export interface Dent extends Point { r: number; depth: number }
/** The shaders take this many dents. */
export const MAX_DENTS = 5;
export type Generate = (mode: GrimeMode, area: Area, surface?: Area) => void;

export interface SceneDeps {
  uniforms: UniformGroup<SceneUniforms>;
  materials: Materials;
  grime: Grime;
  /** The job on the bench: colours and other choices of the player live there. */
  work: Work;
  /** Plays when a restored item makes a sound on its own. */
  audio: {
    tick(): void;
    note(freq: number, level?: number): void;
    crackle(): void;
    hiss(level: number): void;
    heartbeat(): void;
  };
}

/** Whole item filling the pad / item on a stand above the tray / off the pad. */
export const FULL = pose(0, 0, 1);
export const WORK = pose(0, -0.32, 0.62);
export const AWAY = pose(0, -2.4, 0.9, 0, 0);
const BASIN = pose(0, -0.3, 1);
export const BASIN_REACH = 0.42;

/**
 * Visuals of one item. The body has slots with fixed parts; loose copies of the parts lie on the tray.
 * Steps only change poses, slots and a few material values.
 */
export abstract class ItemScene {
  readonly view = new Container();
  readonly body = new Actor();
  readonly loose: Record<string, Actor> = {};
  readonly slots: Record<string, Container> = {};
  /** Centre of a slot in body units; the body centre by default. */
  readonly slotAt: Record<string, Point> = {};
  readonly trayScale: Record<string, number> = {};
  readonly screwAt: readonly Point[] = [];
  readonly screws: PartMesh[] = [];
  readonly screwSize: number = 0.11;
  readonly dents: Dent[] = [];
  /** Things a single step puts on the pad, such as paint jars. */
  readonly extras = new Container();

  /** 0 = dull metal, 1 = polished. */
  shine = 0;
  /** Extra turn in radians while the player drags the item over. */
  flipDrag = 0;
  /** The item is restored and lives on its own. */
  running = false;

  protected readonly basin = new Actor();
  readonly water: ReturnType<Materials['water']>['uniforms'];
  protected readonly parts: Record<string, PartMesh[]> = {};
  protected readonly plates: ReturnType<Materials['plate']>[] = [];
  protected readonly films: ReturnType<Materials['film']>[] = [];
  private readonly used = new Set<Actor>();
  private readonly arts = new Set<TextureSource>();

  constructor(protected readonly deps: SceneDeps) {
    this.basin.view.addChild(this.part(bakeBasin(), BASIN_HALF).mesh);
    const water = deps.materials.water(BASIN_HALF * 0.78);
    this.water = water.uniforms;
    this.basin.view.addChild(water.mesh);
    this.view.addChild(this.body.view, this.basin.view, this.extras);
  }

  /** Textures are freed together with the scene. */
  own<T extends TextureSource>(source: T): T {
    this.arts.add(source);
    return source;
  }

  protected part(art: PartArt, half: number, at?: Point): PartMesh {
    this.own(art.albedo);
    this.own(art.data);
    const part = this.deps.materials.part(art, half);
    if (at) part.mesh.position.set(at.x, at.y);
    return part;
  }

  protected film(area: Area, kind: 0 | 1 | 2 | 3, paint?: readonly number[]) {
    this.own(area.source);
    const film = this.deps.materials.film(this.deps.grime.source, area.source, kind, paint);
    this.films.push(film);
    return film;
  }

  protected plate(look: Parameters<Materials['plate']>[1]) {
    this.own(look.engrave);
    this.own(look.shape);
    const plate = this.deps.materials.plate(this.deps.grime.source, look);
    this.plates.push(plate);
    return plate;
  }

  protected addLoose(id: string, view: Container | PartMesh, trayScale: number, parts: PartMesh[] = 'mesh' in view ? [view] : []) {
    this.loose[id] = new Actor('mesh' in view ? view.mesh : view);
    this.parts[id] = parts;
    this.trayScale[id] = trayScale;
    this.view.addChild(this.loose[id].view);
  }

  /** A slot with one part whose centre is `at`; scaling and moving it does not disturb the part. */
  protected mount(id: string, art: PartArt, half: number, at?: Point) {
    const holder = new Container();
    holder.addChild(this.part(art, half).mesh);
    if (at) holder.position.set(at.x, at.y);
    return this.addSlot(id, holder, at);
  }

  protected addSlot(id: string, view: Container, at: Point = { x: 0, y: 0 }) {
    this.slots[id] = view;
    this.slotAt[id] = at;
    return view;
  }

  /** Loose parts lie on an arc along the bottom of the pad. */
  trayPose(id: string, index: number, count: number): Pose {
    const spread = Math.min(2.62, (count - 1) * 0.72);
    const a = Math.PI / 2 + (count > 1 ? (0.5 - index / (count - 1)) * spread : 0);
    return pose(Math.cos(a) * 0.76, Math.sin(a) * 0.76 - 0.02, this.trayScale[id]);
  }

  /** Where a slot is on the pad while the body is on the stand. */
  onStand(id: string): Pose {
    const at = this.slotAt[id];
    return pose(WORK.x + at.x * WORK.s, WORK.y + at.y * WORK.s, WORK.s);
  }

  /** Same for the body filling the pad. */
  onPad(id: string): Pose {
    const at = this.slotAt[id];
    return pose(at.x, at.y, 1);
  }

  /** Lift a loose part above its neighbours. */
  raise(id: string, lifted: boolean) {
    for (const p of this.parts[id] ?? []) p.uniforms.uLift = lifted ? 1 : 0;
    if (lifted) this.view.addChild(this.loose[id].view);
  }

  setGrime(id: string, amount: number) {
    for (const p of this.parts[id] ?? []) p.uniforms.uGrime = amount;
  }

  /** Two-sided items turn over; the others ignore it. */
  turnTo(_side: 0 | 1, _instant = false) {}

  /** The player turns a crown, a crank or a regulator; `progress` is 0..1 of the whole step. */
  wind(_radians: number, _progress: number) {}

  /** The last step is over: the item comes to life. */
  finale() {
    this.running = true;
    const hook = this.loose.hook;
    // The clue belongs to the story, not to a customer.
    if (!hook || this.deps.work.client >= 0) return;
    // The clue towards the next item slides out from below.
    hook.set(pose(0.2, 0.2, 0.3, 0.6, 0));
    hook.to(pose(0.6, 0.64, 1, -0.14), 3);
    this.view.addChild(hook.view);
  }

  sweep() {
    this.deps.uniforms.uniforms.uSweep = -1.3;
  }

  // ------------------------------------------------------------ step setup

  protected show(actor: Actor, target: Pose, from: Pose = { ...target, s: target.s * 0.7, a: 0 }) {
    if (!actor.view.visible) actor.set(from);
    actor.to(target);
    this.used.add(actor);
  }

  protected tray(ids: readonly string[], from?: Pose) {
    ids.forEach((id, i) => {
      const home = this.trayPose(id, i, ids.length);
      this.show(this.loose[id], home, from && { ...from, s: home.s, a: 0 });
    });
  }

  /** Washing: the dirty parts lie under the basin. */
  protected wash(ids: readonly string[]) {
    this.water.uMurk = 0;
    this.show(this.basin, BASIN);
    this.tray(ids, FULL);
    ids.forEach((id) => this.setGrime(id, 1));
  }

  /** Bring the picture to the start of a step. Works both for a smooth transition and for a restored save. */
  setup(step: number, instant: boolean, generate: Generate) {
    this.used.clear();
    this.running = false;
    this.flipDrag = 0;
    for (const child of this.extras.removeChildren()) child.destroy({ children: true });
    this.deps.uniforms.uniforms.uFlame.fill(0);
    for (const id of Object.keys(this.loose)) {
      this.raise(id, false);
      this.setGrime(id, 0);
    }
    this.screws.forEach((s, i) => {
      s.mesh.position.set(this.screwAt[i].x, this.screwAt[i].y);
      s.mesh.scale.set(this.screwSize);
      s.mesh.rotation = i * 1.3 + 0.4;
      s.uniforms.uLift = 0;
    });
    this.arrange(step, instant, generate);
    for (const actor of this.actors()) {
      if (!this.used.has(actor)) actor.to(actor === this.body || actor === this.basin ? AWAY : { ...actor.target, a: 0 });
      if (instant) actor.settle();
    }
  }

  protected abstract arrange(step: number, instant: boolean, generate: Generate): void;

  private actors() {
    return [this.body, this.basin, ...Object.values(this.loose)];
  }

  setHints(dirt: number, rust: number) {
    for (const l of this.plates) {
      l.uniforms.uDirtHint = dirt;
      l.uniforms.uRustHint = rust;
    }
    for (const f of this.films) f.uniforms.uHint = dirt;
  }

  update(dt: number, time: number) {
    for (const actor of this.actors()) actor.update(dt);
    const u = this.deps.uniforms.uniforms;
    u.uTime = time;
    if (u.uSweep < 3) u.uSweep += dt * 2.2;
    for (const l of this.plates) l.uniforms.uShine += (this.shine - l.uniforms.uShine) * (1 - Math.exp(-3 * dt));
    if (this.dents.length) this.pressDents(dt);
    this.water.uStir *= Math.exp(-3 * dt);
  }

  private readonly dentData = new Float32Array(MAX_DENTS * 4);

  private pressDents(dt: number) {
    this.dents.forEach((d, i) => {
      const depth = this.dentData[i * 4 + 3];
      this.dentData.set([d.x, d.y, d.r, depth + (d.depth - depth) * (1 - Math.exp(-18 * dt))], i * 4);
    });
    for (const l of this.plates) l.uniforms.uDents = this.dentData.slice();
  }

  dispose() {
    // Shaders listen to shared textures, so they have to be released explicitly.
    const release = (node: Container) => {
      if (node instanceof Mesh) node.shader?.destroy();
      node.children.forEach((child) => release(child as Container));
    };
    release(this.view);
    this.view.destroy({ children: true });
    for (const source of this.arts) source.destroy();
  }
}

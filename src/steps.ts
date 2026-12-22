import type { GameAudio } from './audio';
import { DIRT, RUST, type Grime, type LayerId, type ToolSpec } from './grime';
import type { Particles } from './particles';
import { BASIN_REACH, pose, type ItemScene, type Point, type Pose } from './stage';
import type { Work } from './save';
import { isPower, POWERS, type Mess, type PowerId } from './powers';
import type { RubId, ToolId } from './tools';
import { Graphics } from 'pixi.js';

export interface Workshop {
  audio: GameAudio;
  particles: Particles;
  grime: Grime;
  /** Tool power with the player's upgrades. */
  tool(id: RubId | PowerId): ToolSpec;
  /** Power tools at hand for this kind of work. */
  powers(kind: Mess): PowerId[];
  work: Work;
}

export interface Game<S extends ItemScene = ItemScene> extends Workshop { scene: S }

export interface Hint { x: number; y: number }

/**
 * One stage of the restoration. Coordinates are pad units: the item square is -1..1.
 * `auto` is the keyboard path for gestures (turn, pull, swipe): called while space is held.
 */
export interface Step {
  /** More than one tool means a tool tray is shown. */
  readonly tools: readonly ToolId[];
  toolIndex: number;
  /** Tool to draw attention to, or -1. */
  pulse: number;
  enter(sub: readonly number[]): void;
  down(x: number, y: number, keyboard: boolean): void;
  drag(x0: number, y0: number, x1: number, y1: number): void;
  up(): void;
  auto?(dt: number): void;
  /** Where the tool is while the keyboard works on its own. */
  cursor?: Point | null;
  selectTool(index: number): boolean;
  update(dt: number, time: number): void;
  progress(): number;
  done(): boolean;
  save(): number[];
  /** Position of the hint hand; `t` is seconds since the hint appeared. */
  hint(t: number): Hint;
}

export abstract class BaseStep<S extends ItemScene = ItemScene> implements Step {
  readonly tools: readonly ToolId[] = [];
  toolIndex = 0;
  pulse = -1;
  constructor(protected readonly g: Game<S>) {}
  enter(_sub: readonly number[]) {}
  down(_x: number, _y: number, _keyboard: boolean) {}
  drag(_x0: number, _y0: number, _x1: number, _y1: number) {}
  up() {}
  selectTool(_index: number) { return false; }
  update(_dt: number, _time: number) {}
  abstract progress(): number;
  done() { return this.progress() >= 1; }
  save(): number[] { return []; }
  abstract hint(t: number): Hint;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 loop with a pause at both ends, for hint gestures. */
export const stroke01 = (t: number, period = 1.6) => {
  const p = (t % period) / period;
  const k = Math.max(0, Math.min(1, (p - 0.15) / 0.6));
  return k * k * (3 - 2 * k);
};

// ---------------------------------------------------------------- rubbing

const DONE_AT = 0.95;
const HINT_LEFTOVERS_AT = 0.8;
const MUD = { colors: [0x4a4336, 0x6b6250, 0x857a64], dust: 0x9a8f78, perCrumb: 14000 };
const HAZE = { colors: [0x6e675c, 0x8c8578], dust: 0xb5b0a6, perCrumb: 60000 };
const RUSTY = { colors: [0x5c2410, 0x9a4315, 0xc8692a, 0x7a3212], dust: 0xb8673a, perCrumb: 9000 };

interface Blob { x: number; y: number; age: number; wait: number }
const FOAM_LIFE = 1.9;
const FOAM_TICK = 0.05;
const MAX_FOAM = 40;

/** Wipe, clean, polish or paint: anything that erases a mask. */
export class RubStep extends BaseStep {
  private layer: LayerId = DIRT;
  private pressed = false;
  private pendingTool = -1;
  private wrongTime = 0;
  private travelled = 0;
  private dirt = 0;
  private rust = 0;
  private speed = 0;
  private grit = 0;
  private finished = false;
  private at = { x: 0, y: 0, vx: 0, vy: 0 };
  tools: readonly (RubId | PowerId)[];
  /** Foam and sound waves, drawn over the item. */
  private readonly fx = new Graphics();
  private foam: Blob[] = [];
  private wave = 0;

  constructor(g: Game, private readonly base: readonly RubId[], readonly kind: Mess, private readonly trace?: (t: number) => Hint) {
    super(g);
    this.tools = base;
    this.fx.scale.set(0.01);
  }

  /** Dirt with corrosion below it. */
  private get crust() { return this.base.length > 1; }

  /** Pick up the power tools the player has now; the tool in hand stays the same. */
  restock() {
    const current = this.tools[this.toolIndex];
    this.tools = [...this.base, ...this.g.powers(this.kind)];
    this.toolIndex = Math.max(0, this.tools.indexOf(current));
  }

  enter(sub: readonly number[]) {
    this.layer = DIRT;
    this.toolIndex = 0;
    this.restock();
    this.foam = [];
    this.g.scene.view.addChild(this.fx);
    this.pulse = this.pendingTool = -1;
    this.finished = this.pressed = false;
    this.speed = this.grit = this.wrongTime = 0;
    if (this.crust && sub[0] === RUST) {
      this.g.grime.dissolve(DIRT);
      this.layer = RUST;
      this.toolIndex = 1;
    }
  }

  save() { return [this.layer]; }

  selectTool(index: number) {
    if (index < 0 || index >= this.tools.length) return false;
    this.pendingTool = -1;
    this.wrongTime = 0;
    if (index === this.toolIndex) return false;
    this.toolIndex = index;
    return true;
  }

  down(x: number, y: number) {
    this.pressed = true;
    this.g.audio.tap();
    this.drag(x, y, x, y);
  }

  drag(x0: number, y0: number, x1: number, y1: number) {
    if (this.finished) return;
    const tool = this.tools[this.toolIndex];
    this.at.x = x1;
    this.at.y = y1;
    this.at.vx += x1 - x0;
    this.at.vy += y1 - y0;
    if (isPower(tool) && POWERS[tool].mode === 'foam') return;
    const result = this.g.grime.stroke(x0, y0, x1, y1, this.g.tool(tool));
    if (!result.touched) return;
    this.travelled += Math.hypot(x1 - x0, y1 - y0);
    this.dirt += result.dirt;
    this.rust += result.rust;
  }

  up() {
    this.pressed = false;
    if (this.pendingTool >= 0 && this.selectTool(this.pendingTool)) this.g.audio.pickup();
  }

  /** Clean around one point for `dt` seconds, whether the tool moves or not. */
  private work(x: number, y: number, dt: number, spec: ToolSpec) {
    const result = this.g.grime.stroke(x, y, x, y, { ...spec, power: [spec.power[0] * dt * 60, spec.power[1] * dt * 60] });
    this.dirt += result.dirt;
    this.rust += result.rust;
  }

  /** Power tools work on their own while they are held; foam goes on even without the hand. */
  private runPower(dt: number, id: PowerId | null) {
    const { particles } = this.g;
    const { x, y } = this.at;
    if (id) {
      const { mode, spec } = POWERS[id];
      if (mode !== 'foam') this.work(x, y, dt, spec);
      else if (this.foam.length < MAX_FOAM && !this.foam.some((b) => b.age < 0.8 && Math.hypot(b.x - x, b.y - y) < spec.radius * 0.55)) this.foam.push({ x, y, age: 0, wait: 0 });
      if (id === 'steam' && Math.random() < dt * 34) particles.dust(x, y, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 0xf4fbff, 0.45);
      if (id === 'blaster' && Math.random() < dt * 30) particles.crumbs(x, y, 0, 0, 2, 0.05, [0xfff0c0, 0xe8cf90, 0xd2ab62], 0.8);
      if (id === 'airbrush' && Math.random() < dt * 12) particles.dust(x, y, 0, 0, 0xffffff, 0.12);
    }
    const spec = POWERS.foam.spec;
    for (const b of this.foam) {
      b.age += dt;
      b.wait += dt;
      if (b.wait < FOAM_TICK) continue;
      this.work(b.x, b.y, b.wait, spec);
      b.wait = 0;
      if (Math.random() < 0.12) particles.bubble(b.x, b.y);
    }
    this.foam = this.foam.filter((b) => b.age < FOAM_LIFE);
    this.wave = id && POWERS[id].mode === 'wave' ? this.wave + dt : 0;
    this.drawFx(x, y);
  }

  private drawFx(x: number, y: number) {
    const g = this.fx.clear();
    for (const b of this.foam) {
      const size = Math.min(1, b.age * 6) * Math.min(1, (FOAM_LIFE - b.age) * 1.6) * 100;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.9 + b.x * 20;
        g.circle(b.x * 100 + Math.cos(a) * 0.07 * size, b.y * 100 + Math.sin(a) * 0.07 * size, (0.07 + 0.012 * i) * size).fill({ color: i % 2 ? 0xffffff : 0xe3f1f5, alpha: 0.85 });
      }
    }
    if (!this.wave) return;
    const reach = POWERS.sonic.spec.radius * 100;
    for (let i = 0; i < 3; i++) {
      const t = (this.wave * 1.5 + i / 3) % 1;
      g.circle(x * 100, y * 100, 6 + t * reach).stroke({ width: 3, color: 0x8ff0ff, alpha: 0.75 * (1 - t) });
    }
  }

  private emit(dt: number) {
    if (this.kind === 'paint') return;
    const clamp = (v: number) => Math.max(-5, Math.min(5, v / Math.max(dt, 1e-3)));
    const vx = clamp(this.at.vx);
    const vy = clamp(this.at.vy);
    const radius = this.g.tool(this.tools[this.toolIndex]).radius;
    const spawn = (amount: number, look: typeof MUD, scale: number) => {
      const count = Math.min(7, Math.floor(amount / look.perCrumb + Math.random()));
      if (!count) return;
      this.g.particles.crumbs(this.at.x, this.at.y, vx, vy, count, radius, look.colors, scale);
      if (Math.random() < 0.35) this.g.particles.dust(this.at.x, this.at.y, vx, vy, look.dust, 0.35);
    };
    if (this.dirt > 0) spawn(this.dirt, this.kind === 'haze' ? HAZE : MUD, 1);
    if (this.rust > 0) spawn(this.rust, RUSTY, 1.35);
  }

  update(dt: number, time: number) {
    const { grime, audio, scene, particles } = this.g;
    const tool = this.tools[this.toolIndex];
    this.speed += (this.travelled / Math.max(dt, 1 / 240) - this.speed) * (1 - Math.exp(-22 * dt));
    // Crust removed per distance travelled tells how rough the surface feels.
    if (this.travelled > 0) {
      const rough = Math.min(1, (this.dirt + this.rust) / (this.travelled * 900000));
      this.grit += (rough - this.grit) * (1 - Math.exp(-14 * dt));
    }
    const active = this.pressed && !this.finished;
    const power = isPower(tool) ? POWERS[tool] : null;
    const running = active && isPower(tool) ? tool : null;
    if (!this.finished) this.runPower(dt, running);
    if (running) this.grit += (Math.min(1, (this.dirt + this.rust) / (dt * 2.5e6)) - this.grit) * (1 - Math.exp(-14 * dt));
    audio.motor(running ? power!.motor : 0, this.grit);
    audio.friction(power?.voice ?? (tool as RubId), running ? Math.max(3, this.speed) : active && this.speed > 0.03 ? this.speed : 0, this.grit, dt);
    this.emit(dt);

    // Brushing bare rust does nothing: point at the scraper instead of failing silently.
    const rustless = this.g.tool(tool).power[RUST] === 0;
    const useless = active && this.crust && rustless && (this.travelled > 0 || !!running) && this.dirt < 1;
    this.wrongTime = useless ? this.wrongTime + dt : Math.max(0, this.wrongTime - dt * 0.5);
    this.pulse = this.pendingTool >= 0 ? this.pendingTool : this.wrongTime > 0.5 ? 1 : -1;
    this.travelled = this.dirt = this.rust = this.at.vx = this.at.vy = 0;

    const cleaned = grime.progress(this.layer);
    if (this.kind === 'haze') scene.shine = cleaned;
    const blink = !this.finished && cleaned > HINT_LEFTOVERS_AT ? 0.5 + 0.5 * Math.sin(time * 5) : 0;
    scene.setHints(this.layer === DIRT ? blink : 0, this.layer === RUST ? blink : 0);
    if (this.finished || cleaned < DONE_AT) return;

    grime.dissolve(this.layer);
    scene.sweep();
    if (this.crust && this.layer === DIRT) {
      this.layer = RUST;
      particles.sparks(14, 0.75);
      audio.layerDone();
      if (rustless) {
        this.pendingTool = 1;
        // Do not swap the tool in the middle of a stroke.
        if (!this.pressed) this.up();
      }
    } else {
      this.finished = true;
      scene.setHints(0, 0);
      this.foam = [];
      this.wave = 0;
      this.fx.clear();
      audio.motor(0);
      audio.friction(power?.voice ?? (tool as RubId), 0, 0, dt);
    }
  }

  progress() {
    if (this.finished) return 1;
    const part = Math.min(1, this.g.grime.progress(this.layer) / DONE_AT) * 0.999;
    return this.crust ? (this.layer === RUST ? 0.5 + part / 2 : part / 2) : part;
  }

  hint(t: number) {
    if (this.trace) return this.trace(t);
    if (this.kind === 'paint') {
      const a = -Math.PI / 2 + stroke01(t, 2.4) * 1.6;
      return { x: Math.cos(a) * 0.515, y: Math.sin(a) * 0.515 };
    }
    if (this.kind === 'haze') return { x: Math.cos(t * 5) * 0.28, y: Math.sin(t * 5) * 0.28 };
    return { x: Math.sin(t * 3.2) * 0.42, y: Math.sin(t * 6.4) * 0.09 };
  }
}

// ---------------------------------------------------------------- single pulls

/** Swipe sideways: the item follows the finger and turns over. */
export class FlipStep extends BaseStep {
  private turned = 0;
  private flipped = false;
  private held = false;

  enter() { this.turned = 0; this.flipped = this.held = false; }
  down() { this.held = true; this.g.audio.tap(); }

  drag(x0: number, _y0: number, x1: number) {
    if (this.flipped || !this.held) return;
    this.turned += x1 - x0;
    this.g.scene.flipDrag = Math.min(1.2, Math.abs(this.turned) * 1.7);
    if (Math.abs(this.turned) > 0.4) this.flipOver();
  }

  auto() { if (!this.flipped) this.flipOver(); }

  private flipOver() {
    this.flipped = true;
    this.g.scene.turnTo(1);
    this.g.scene.sweep();
    this.g.audio.whoosh();
  }

  up() { this.held = false; }

  update(dt: number) {
    if (this.held || this.flipped) return;
    this.turned *= Math.exp(-10 * dt);
    this.g.scene.flipDrag = Math.abs(this.turned) * 1.7;
  }

  progress() { return this.flipped ? 1 : Math.min(0.95, Math.abs(this.turned) / 0.4); }
  hint(t: number) { return { x: lerp(-0.45, 0.45, stroke01(t)), y: 0.05 }; }
}

/** Pull a cover up until it pops off. */
export class LidStep extends BaseStep {
  private pull = 0;
  private open = false;
  private held = false;
  private creak = 0;

  constructor(g: Game, private readonly id = 'lid') { super(g); }

  enter() { this.pull = 0; this.open = this.held = false; }
  down() { this.held = true; this.g.audio.tap(); }
  up() { this.held = false; }

  drag(_x0: number, y0: number, _x1: number, y1: number) {
    if (this.held) this.advance(y0 - y1);
  }

  auto(dt: number) { this.held = true; this.advance(dt * 0.6); }

  private advance(d: number) {
    if (this.open) return;
    this.pull = Math.max(0, this.pull + d);
    this.creak += Math.abs(d);
    if (this.creak > 0.05) {
      this.creak = 0;
      this.g.audio.ratchet(0.25);
    }
    if (this.pull < 0.42) return;
    this.open = true;
    const { scene, audio, particles } = this.g;
    const at = scene.slotAt[this.id];
    const slot = scene.slots[this.id];
    slot.visible = false;
    slot.position.y = at.y;
    slot.scale.set(1);
    const lid = scene.loose[this.id];
    lid.set(pose(at.x, at.y - 0.05, 1.02));
    lid.to(pose(0.5, -2.6, 1.25, 0.9, 0.9), 4);
    scene.view.addChild(lid.view);
    audio.pop();
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.dust(at.x + Math.cos(a) * 0.6, at.y * 0.5 + Math.sin(a) * 0.6, Math.cos(a) * 3, Math.sin(a) * 3, 0xb8ab90, 0.5);
    }
  }

  update(dt: number, time: number) {
    if (this.open) return;
    if (!this.held) this.pull *= Math.exp(-9 * dt);
    const lid = this.g.scene.slots[this.id];
    // Stuck cover: gives way a little and trembles under tension.
    lid.position.y = this.g.scene.slotAt[this.id].y - this.pull * 0.12 + Math.sin(time * 70) * 0.004 * Math.min(1, this.pull * 4);
    lid.scale.set(1 + this.pull * 0.04);
  }

  progress() { return this.open ? 1 : Math.min(0.95, this.pull / 0.42); }
  hint(t: number) { const y = this.g.scene.slotAt[this.id].y * 0.7; return { x: 0, y: lerp(y - 0.1, y - 0.55, stroke01(t)) }; }
}

/** Hold for a second until the glass gives way, then lift it off. */
export class GlassStep extends BaseStep {
  private held = false;
  private hold = 0;
  private free = false;
  private taken = false;
  private offset = { x: 0, y: 0 };
  private creak = 0;

  enter() {
    this.held = this.free = this.taken = false;
    this.hold = 0;
    this.offset = { x: 0, y: 0 };
  }

  down() { this.held = true; this.g.audio.tap(); }

  drag(x0: number, y0: number, x1: number, y1: number) {
    if (!this.free || !this.held || this.taken) return;
    this.offset.x += x1 - x0;
    this.offset.y += y1 - y0;
    this.g.scene.loose.glass.to(pose(this.offset.x, this.offset.y, 1.05), 26);
    if (Math.hypot(this.offset.x, this.offset.y) > 0.45) this.take();
  }

  auto(dt: number) {
    this.held = true;
    if (this.free) this.drag(0, 0, dt * 0.7, dt * 0.7);
  }

  private take() {
    this.taken = true;
    this.g.audio.whoosh();
    this.g.scene.raise('glass', false);
  }

  up() { this.held = false; }

  update(dt: number, time: number) {
    const { scene, audio, particles } = this.g;
    if (this.free) {
      if (!this.held && !this.taken) {
        this.offset.x *= Math.exp(-8 * dt);
        this.offset.y *= Math.exp(-8 * dt);
        scene.loose.glass.to(pose(this.offset.x, this.offset.y, 1.02), 12);
      }
      return;
    }
    this.hold = Math.max(0, this.hold + (this.held ? dt : -dt * 2));
    const slot = scene.slots.glass;
    slot.position.x = Math.sin(time * 80) * 0.005 * Math.min(1, this.hold);
    this.creak += this.held ? dt * (3 + this.hold * 14) : 0;
    if (this.creak > 1) {
      this.creak = 0;
      audio.crack(0.15 + this.hold * 0.3);
    }
    if (this.hold < 1) return;
    this.free = true;
    slot.position.x = 0;
    slot.visible = false;
    scene.loose.glass.set(pose(0, 0, 1));
    scene.loose.glass.to(pose(0, 0, 1.05), 16);
    scene.raise('glass', true);
    audio.crack(0.8);
    audio.pop();
    particles.sparks(8, 0.7);
  }

  progress() {
    if (this.taken) return 1;
    return Math.min(0.95, this.free ? 0.5 + Math.hypot(this.offset.x, this.offset.y) : this.hold / 2);
  }

  hint(t: number) {
    const k = this.free ? stroke01(t) : Math.max(0, Math.min(1, ((t % 2.6) - 1.3) / 0.8));
    return { x: 0.15 + k * 0.4, y: 0.1 + k * 0.4 };
  }
}

// ---------------------------------------------------------------- turning

/** Sums how far a movement curves. Works anywhere on screen and ignores plain back-and-forth. */
export class TurnMeter {
  private x = 0;
  private y = 0;
  private heading: number | null = null;

  reset(x: number, y: number) { this.x = x; this.y = y; this.heading = null; }

  feed(x: number, y: number): number {
    const dx = x - this.x;
    const dy = y - this.y;
    if (Math.hypot(dx, dy) < 0.018) return 0;
    this.x = x;
    this.y = y;
    const heading = Math.atan2(dy, dx);
    const before = this.heading;
    this.heading = heading;
    if (before === null) return 0;
    let d = heading - before;
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) > 1.7 ? 0 : Math.abs(d);
  }
}

export const TURN = Math.PI * 2;
const AUTO_TURN_SPEED = 7;

export class ScrewStep extends BaseStep {
  private turns: number[] = [];
  private active = 0;
  private held = false;
  private click = 0;
  private readonly meter = new TurnMeter();

  enter(sub: readonly number[]) {
    this.held = false;
    this.flying.length = 0;
    this.turns = this.g.scene.screws.map((s, i) => {
      s.mesh.visible = !sub[i];
      return sub[i] ? 2 * TURN : 0;
    });
  }

  save() { return this.turns.map((t) => (t >= 2 * TURN ? 1 : 0)); }

  private pick(x: number, y: number) {
    let best = -1;
    let distance = Infinity;
    this.g.scene.screwAt.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.y - y);
      if (this.turns[i] < 2 * TURN && d < distance) {
        best = i;
        distance = d;
      }
    });
    this.active = best;
  }

  down(x: number, y: number) {
    this.held = true;
    this.pick(x, y);
    this.meter.reset(x, y);
    this.g.audio.tap();
  }

  drag(_x0: number, _y0: number, x1: number, y1: number) {
    if (this.held) this.turn(this.meter.feed(x1, y1));
  }

  up() { this.held = false; }

  auto(dt: number) {
    if (this.active < 0 || this.turns[this.active] >= 2 * TURN) this.pick(0, -1);
    this.turn(dt * AUTO_TURN_SPEED);
  }

  private turn(d: number) {
    const i = this.active;
    if (i < 0 || d <= 0 || this.turns[i] >= 2 * TURN) return;
    this.turns[i] += d;
    this.click += d;
    const { scene, audio, particles } = this.g;
    if (this.click > 0.42) {
      this.click = 0;
      audio.ratchet(0.5);
    }
    const screw = scene.screws[i];
    const k = Math.min(1, this.turns[i] / (2 * TURN));
    screw.mesh.rotation -= d;
    screw.mesh.scale.set(scene.screwSize * (1 + 0.45 * k));
    screw.uniforms.uLift = k * 0.8;
    if (k < 1) return;
    const at = scene.screwAt[i];
    particles.sparks(5, 0.08, at.x, at.y);
    audio.clink();
    // The next screw is chosen on the next touch, or right away if the finger keeps circling.
    this.flying.push({ i, t: 0 });
    this.pick(at.x, at.y);
  }

  private readonly flying: { i: number; t: number }[] = [];

  update(dt: number) {
    for (let n = this.flying.length - 1; n >= 0; n--) {
      const f = this.flying[n];
      f.t += dt * 2.2;
      const { mesh } = this.g.scene.screws[f.i];
      const s = this.g.scene.screwAt[f.i];
      const k = Math.min(1, f.t);
      mesh.position.set(lerp(s.x, 0.75 + f.i * 0.1, k), lerp(s.y, 1.25, k) - Math.sin(k * Math.PI) * 0.45);
      mesh.rotation -= dt * 9;
      if (k < 1) continue;
      mesh.visible = false;
      this.g.audio.clink();
      this.flying.splice(n, 1);
    }
  }

  progress() { return this.turns.reduce((a, t) => a + Math.min(1, t / (2 * TURN)), 0) / this.turns.length; }
  done() { return this.turns.every((t) => t >= 2 * TURN) && this.flying.length === 0; }

  hint(t: number) {
    const s = this.g.scene.screwAt[Math.max(0, this.turns.findIndex((v) => v < 2 * TURN))];
    return { x: s.x + Math.cos(t * 5) * 0.11, y: s.y + Math.sin(t * 5) * 0.11 };
  }
}

/** Circle around a crown, a crank or a regulator. */
export class WindStep extends BaseStep {
  private turned = 0;
  private click = 0;
  private held = false;
  private readonly meter = new TurnMeter();
  private readonly need: number;

  constructor(g: Game, turns: number, private readonly at: Point) {
    super(g);
    this.need = turns * TURN;
  }

  enter(sub: readonly number[]) {
    this.turned = 0;
    this.held = false;
    if (sub[0]) this.apply(sub[0] * TURN);
  }
  save() { return [Math.floor(this.turned / TURN)]; }
  down(x: number, y: number) { this.held = true; this.meter.reset(x, y); this.g.audio.tap(); }
  up() { this.held = false; }
  drag(_x0: number, _y0: number, x1: number, y1: number) { if (this.held) this.turn(this.meter.feed(x1, y1)); }
  auto(dt: number) { this.turn(dt * AUTO_TURN_SPEED * 1.4); }

  private apply(d: number) {
    this.turned += d;
    this.g.scene.wind(d, this.progress());
  }

  private turn(d: number) {
    if (this.turned >= this.need) return;
    this.apply(d);
    this.click += d;
    if (this.click < 0.36) return;
    this.click = 0;
    // The spring gets tighter: every click is a bit higher.
    this.g.audio.ratchet(0.45, 1 + this.turned / this.need);
  }

  progress() { return Math.min(1, this.turned / this.need); }
  hint(t: number) { return { x: this.at.x + Math.cos(t * 5) * 0.2, y: this.at.y + Math.sin(t * 5) * 0.2 }; }
}

// ---------------------------------------------------------------- dragging

/** Shared grab-and-carry behaviour for loose parts. */
export abstract class CarryStep extends BaseStep {
  protected held: string | null = null;
  protected pointer = { x: 0, y: 0 };
  private grip = { x: 0, y: 0 };

  protected abstract available(): string[];

  down(x: number, y: number, keyboard: boolean) {
    let best: string | null = null;
    let distance = keyboard ? Infinity : 0.36;
    for (const id of this.available()) {
      const a = this.g.scene.loose[id];
      const d = Math.hypot(a.x - x, a.y - y);
      if (d < distance) {
        best = id;
        distance = d;
      }
    }
    this.g.audio.tap();
    if (!best) return;
    this.held = best;
    const a = this.g.scene.loose[best];
    // Taken by the edge or in flight, a part slides under the finger: otherwise it would miss its slot.
    const k = keyboard ? 0 : Math.min(1, 0.1 / Math.max(0.01, distance));
    this.grip = { x: (a.x - x) * k, y: (a.y - y) * k };
    this.g.scene.raise(best, true);
    this.g.audio.pickup();
    this.carry(x, y);
  }

  drag(_x0: number, _y0: number, x1: number, y1: number) {
    if (this.held) this.carry(x1, y1);
  }

  private carry(x: number, y: number) {
    this.pointer = { x: x + this.grip.x, y: y + this.grip.y };
    const id = this.held!;
    this.g.scene.loose[id].to(this.carried(id, this.pointer.x, this.pointer.y), 26);
    this.moved(id);
  }

  protected carried(id: string, x: number, y: number): Pose {
    return pose(x, y, this.g.scene.trayScale[id] * 1.12);
  }

  protected abstract moved(id: string): void;

  protected letGo(): string | null {
    const id = this.held;
    this.held = null;
    if (id) this.g.scene.raise(id, false);
    return id;
  }
}

export interface Placement {
  id: string;
  /** How close the part has to come before it jumps into its slot. */
  reach?: number;
  /** Parts of one kind look the same and may swap places. */
  kind?: string;
  after?(): void;
}

/** Put parts into their slots in order. A wrong part softly bounces back. */
export class PlaceStep extends CarryStep {
  protected count = 0;
  private slot(item: Placement) { return this.g.scene.onStand(item.id); }
  private fill(item: Placement) {
    this.g.scene.loose[item.id].hide();
    this.g.scene.slots[item.id].visible = true;
    item.after?.();
  }
  private landing: { item: Placement; t: number } | null = null;
  private wait = 0;
  private wiggle = 0;

  constructor(g: Game, private readonly order: readonly Placement[], private readonly onTray: readonly string[]) {
    super(g);
  }

  enter(sub: readonly number[]) {
    this.count = Math.min(sub[0] ?? 0, this.order.length);
    this.held = this.landing = null;
    this.wait = this.wiggle = 0;
    for (const item of this.order.slice(0, this.count)) this.fill(item);
  }

  save() { return [this.count + (this.landing ? 1 : 0)]; }

  protected available() {
    return this.onTray.filter((id) => {
      const n = this.order.findIndex((o) => o.id === id);
      return this.landing?.item.id !== id && (n < 0 || n >= this.count);
    });
  }

  protected home(id: string) { return this.g.scene.trayPose(id, this.onTray.indexOf(id), this.onTray.length); }

  protected moved(id: string) {
    const next = this.order[this.count];
    if (!next || this.landing || this.wait > 0) return;
    // Magnet: the part jumps into the slot as soon as it is close enough.
    const slot = this.slot(next);
    if (Math.hypot(this.pointer.x - slot.x, this.pointer.y - slot.y) > (next.reach ?? 0.24)) return;
    this.letGo();
    if (id === next.id) {
      this.g.scene.loose[id].to(slot, 20);
      this.landing = { item: next, t: 0 };
    } else {
      this.g.scene.loose[id].to(this.home(id), 6);
      this.g.audio.boing();
      this.wiggle = 0.7;
    }
  }

  up() {
    const id = this.letGo();
    if (id) this.g.scene.loose[id].to(this.home(id), 8);
  }

  update(dt: number, time: number) {
    const { scene, audio, particles } = this.g;
    this.wait = Math.max(0, this.wait - dt);
    if (this.landing) {
      this.landing.t += dt;
      if (this.landing.t > 0.2) {
        const { item } = this.landing;
        this.landing = null;
        this.count++;
        this.fill(item);
        this.wait = 0.35;
        audio.snap();
        const at = this.slot(item);
        particles.sparks(7, item.reach ?? 0.24, at.x, at.y);
      }
    }
    // After a mistake the right part shivers on the tray.
    const next = this.order[this.count];
    if (this.wiggle > 0 && next && this.held !== next.id && !this.landing) {
      this.wiggle -= dt;
      const home = this.home(next.id);
      scene.loose[next.id].to(this.wiggle > 0 ? { ...home, r: Math.sin(time * 32) * 0.22, s: home.s * 1.12 } : home, 24);
    }
  }

  progress() { return this.count / this.order.length; }
  done() { return this.count >= this.order.length && this.wait === 0; }

  hint(t: number) {
    const next = this.order[Math.min(this.count, this.order.length - 1)];
    const from = this.home(next.id);
    const to = this.slot(next);
    const k = stroke01(t, 1.9);
    return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) };
  }
}

/** First pull worn parts out one by one, then place the new ones. */
export class ReplaceStep extends PlaceStep {
  private removed = 0;

  constructor(g: Game, private readonly worn: readonly string[], order: readonly Placement[], onTray: readonly string[]) {
    super(g, order, onTray);
  }

  private get target() { return this.worn[this.removed]; }
  private get seat() { return this.g.scene.onStand(this.target); }

  enter(sub: readonly number[]) {
    this.removed = Math.min(sub[1] ?? 0, this.worn.length);
    super.enter(sub);
    this.worn.forEach((id, i) => {
      this.g.scene.slots[id].visible = i >= this.removed;
      this.g.scene.loose[id].hide();
    });
  }

  save() { return [...super.save(), this.removed]; }

  protected available(): string[] {
    return this.target ? [this.target] : super.available();
  }

  down(x: number, y: number, keyboard: boolean) {
    if (this.target) {
      const { scene, audio } = this.g;
      if (!keyboard && Math.hypot(x - this.seat.x, y - this.seat.y) > 0.36) {
        audio.tap();
        return;
      }
      scene.slots[this.target].visible = false;
      scene.loose[this.target].set(this.seat);
    }
    super.down(x, y, keyboard);
  }

  protected carried(id: string, x: number, y: number) {
    return id === this.target ? pose(x, y, this.seat.s * 1.08) : super.carried(id, x, y);
  }

  protected moved(id: string) {
    if (!this.target) {
      super.moved(id);
      return;
    }
    if (Math.hypot(this.pointer.x - this.seat.x, this.pointer.y - this.seat.y) < 0.34) return;
    this.letGo();
    this.removed++;
    this.g.audio.boing();
    this.g.scene.loose[id].to(pose(this.pointer.x * 1.6 - 0.8, 1.7, 0.9, 5, 0), 3.5);
  }

  up() {
    if (!this.target) {
      super.up();
      return;
    }
    const id = this.letGo();
    if (!id) return;
    this.g.scene.loose[id].hide();
    this.g.scene.slots[id].visible = true;
  }

  progress() {
    return (this.removed / this.worn.length + super.progress()) / 2;
  }

  done() { return !this.target && super.done(); }

  hint(t: number) {
    if (!this.target) return super.hint(t);
    const k = stroke01(t);
    return { x: lerp(this.seat.x, -0.72, k), y: lerp(this.seat.y, 0.25, k) };
  }
}

const WASH_TRAVEL = 5.5;

/** Dip each part into the basin and shake it until the grime is gone. */
export class WashStep extends CarryStep {
  constructor(g: Game, private readonly ids: readonly string[]) { super(g); }

  private readonly washed: Record<string, number> = {};
  private last = { x: 0, y: 0 };
  private bubble = 0;

  enter(sub: readonly number[]) {
    this.held = null;
    this.ids.forEach((id, i) => (this.washed[id] = sub[i] ? 1 : 0));
    this.paint();
  }

  save() { return this.ids.map((id) => (this.washed[id] >= 1 ? 1 : 0)); }
  protected available() { return this.ids.filter((id) => this.washed[id] < 1); }
  private home(id: string) { return this.g.scene.trayPose(id, this.ids.indexOf(id), this.ids.length); }

  private paint() {
    const { scene } = this.g;
    for (const id of this.ids) scene.setGrime(id, 1 - this.washed[id]);
    scene.water.uMurk = this.progress() * 0.85;
  }

  down(x: number, y: number, keyboard: boolean) {
    super.down(x, y, keyboard);
    this.last = { ...this.pointer };
  }

  protected carried(id: string, x: number, y: number) {
    const inside = Math.hypot(x, y + 0.3) < BASIN_REACH;
    return pose(x, y, this.g.scene.trayScale[id] * (inside ? 1.3 : 1.12));
  }

  protected moved(id: string) {
    const { scene, audio, particles } = this.g;
    const travel = Math.hypot(this.pointer.x - this.last.x, this.pointer.y - this.last.y);
    this.last = { ...this.pointer };
    if (Math.hypot(this.pointer.x, this.pointer.y + 0.3) > BASIN_REACH) return;
    this.washed[id] = Math.min(1, this.washed[id] + travel / WASH_TRAVEL);
    scene.water.uStir = Math.min(1, scene.water.uStir + travel * 0.6);
    this.bubble += travel;
    while (this.bubble > 0.11) {
      this.bubble -= 0.11;
      particles.bubble(this.pointer.x, this.pointer.y);
      if (Math.random() < 0.55) audio.bubble();
    }
    this.paint();
    if (this.washed[id] < 1) return;
    this.letGo();
    scene.loose[id].to(this.home(id), 7);
    particles.sparks(9, 0.16, this.home(id).x, this.home(id).y);
    audio.clink();
  }

  up() {
    const id = this.letGo();
    if (!id) return;
    const a = this.pointer;
    // A part dropped into the water stays there.
    if (Math.hypot(a.x, a.y + 0.3) < BASIN_REACH) this.g.scene.loose[id].to(pose(a.x, a.y, this.g.scene.trayScale[id]), 8);
    else this.g.scene.loose[id].to(this.home(id), 8);
  }

  progress() { return this.ids.reduce((sum, id) => sum + this.washed[id], 0) / this.ids.length; }
  done() { return this.ids.every((id) => this.washed[id] >= 1); }

  hint(t: number) {
    const id = this.ids.find((i) => this.washed[i] < 1) ?? this.ids[0];
    const from = this.g.scene.loose[id].target;
    const p = t % 3;
    const k = Math.min(1, p / 0.9);
    const shake = p > 0.9 ? Math.sin((p - 0.9) * 13) * 0.2 : 0;
    return { x: lerp(from.x, 0, k) + shake, y: lerp(from.y, -0.3, k) };
  }
}

// ---------------------------------------------------------------- holding

/** Keep the finger down while something fills up. */
export class HoldStep extends BaseStep {
  private held = false;
  private amount = 0;
  private drop = 0;

  constructor(g: Game, private readonly seconds: number, private readonly at: Point, private readonly fill: (share: number, pouring: boolean) => void, private readonly dry = false) {
    super(g);
  }

  enter(sub: readonly number[]) {
    this.held = false;
    this.amount = (sub[0] ?? 0) / 100;
    this.fill(this.amount, false);
  }

  save() { return [Math.floor(this.amount * 100)]; }
  down() { this.held = true; this.g.audio.tap(); }
  up() { this.held = false; }

  update(dt: number) {
    const pouring = this.held && this.amount < 1;
    if (pouring) {
      this.amount = Math.min(1, this.amount + dt / this.seconds);
      this.drop += dt;
      if (this.drop > 0.09 && !this.dry) {
        this.drop = 0;
        this.g.audio.bubble();
        this.g.particles.bubble(this.at.x, this.at.y);
      }
    }
    this.fill(this.amount, pouring);
  }

  progress() { return this.amount; }
  hint(t: number) { return { x: this.at.x, y: this.at.y - 0.06 * Math.abs(Math.cos(t * 2.2)) }; }
}

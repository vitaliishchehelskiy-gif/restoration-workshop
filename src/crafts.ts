import { Container, Graphics } from 'pixi.js';
import { drawClient } from './clients';
import { BaseStep, CarryStep, lerp, stroke01, type Game, type Placement } from './steps';
import type { ItemScene, Point } from './stage';
import { ART, type ToolId } from './tools';

/** Crafts of the second chapter: seams, dents, puzzles, wires, colours, bellows and radio waves. */

const near = (a: Point, x: number, y: number) => Math.hypot(a.x - x, a.y - y);

// ---------------------------------------------------------------- seams

const SEGMENT = 0.02;
export type SeamLook = 'gold' | 'solder' | 'thread';

/** Evenly spaced points along a polyline given as x0, y0, x1, y1… */
export function polyline(...xy: number[]): Point[] {
  const out: Point[] = [{ x: xy[0], y: xy[1] }];
  for (let i = 2; i < xy.length; i += 2) {
    const [x0, y0, x1, y1] = [xy[i - 2], xy[i - 1], xy[i], xy[i + 1]];
    const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / SEGMENT));
    for (let k = 1; k <= n; k++) out.push({ x: lerp(x0, x1, k / n), y: lerp(y0, y1, k / n) });
  }
  return out;
}

/** Zigzag stitches along a polyline. */
export function zigzag(line: readonly Point[], count: number, width: number): Point[] {
  const xy: number[] = [];
  for (let i = 0; i <= count; i++) {
    const at = Math.round((i / count) * (line.length - 1));
    const a = line[Math.max(0, at - 1)];
    const b = line[Math.min(line.length - 1, at + 1)];
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const side = (i % 2 ? 1 : -1) * width;
    xy.push(line[at].x - ((b.y - a.y) / length) * side, line[at].y + ((b.x - a.x) / length) * side);
  }
  return polyline(...xy);
}

/** Cracks, tracks or stitch holes that get filled along their length. */
export class Seams {
  readonly view = new Graphics();
  /** Filled points of every path and the end they were started from. */
  readonly filled: number[];
  readonly from: (1 | -1)[];
  private open = false;
  private drawn = '';

  constructor(readonly paths: readonly (readonly Point[])[], private readonly look: SeamLook, private readonly color = 0xb3241f) {
    this.filled = paths.map(() => 0);
    this.from = paths.map(() => 1);
    this.view.scale.set(1 / ART);
  }

  /** Not there yet, waiting for the tool, or finished. */
  set(state: 'none' | 'open' | 'done') {
    this.open = state !== 'none';
    this.paths.forEach((p, i) => (this.filled[i] = state === 'done' ? p.length : 0));
    this.redraw();
  }

  progress() {
    const total = this.paths.reduce((sum, p) => sum + p.length, 0);
    return this.filled.reduce((a, b) => a + b, 0) / total;
  }

  /** Point number `n` counted from the end where the work started. */
  point(path: number, n: number): Point {
    const p = this.paths[path];
    const i = Math.max(0, Math.min(p.length - 1, n));
    return p[this.from[path] > 0 ? i : p.length - 1 - i];
  }

  redraw() {
    const state = `${this.open}${this.filled.join()}`;
    if (state === this.drawn) return;
    this.drawn = state;
    const g = this.view.clear();
    if (!this.open) return;
    const line = (path: number, count: number, dx = 0) => {
      for (let n = 0; n < count; n++) {
        const { x, y } = this.point(path, n);
        if (n) g.lineTo((x + dx) * ART, (y + dx) * ART);
        else g.moveTo((x + dx) * ART, (y + dx) * ART);
      }
    };
    const strokes: [number, number, number][] = {
      gold: [[5, 0x5f3b0c, 0], [3.8, 0xe2a934, 0], [1.2, 0xfff2bd, -0.006]] as [number, number, number][],
      solder: [[5.4, 0x3d4349, 0], [4.2, 0xaab3bb, 0], [1.3, 0xffffff, -0.006]] as [number, number, number][],
      thread: [[3.4, 0x2a1008, 0.004], [2.4, this.color, 0], [0.7, 0xffffff, -0.004]] as [number, number, number][],
    }[this.look];
    this.paths.forEach((p, i) => {
      if (this.filled[i] < p.length) {
        if (this.look === 'thread') {
          // Needle holes at the turns, joined by a chalk line.
          line(i, p.length);
          g.stroke({ width: 0.9, color: 0xfff3dc, alpha: 0.55 });
          p.forEach((at, n) => {
            const a = p[n - 1];
            const b = p[n + 1];
            if (a && b && (at.x - a.x) * (b.x - at.x) + (at.y - a.y) * (b.y - at.y) > SEGMENT * SEGMENT * 0.7) return;
            g.circle(at.x * ART, at.y * ART, 2.3).fill(0x1c0f08).stroke({ width: 0.8, color: 0xfff3dc, alpha: 0.7 });
          });
        } else {
          line(i, p.length, 0.006);
          g.stroke({ width: 1.2, color: 0xffffff, alpha: 0.28 });
          line(i, p.length);
          g.stroke({ width: 2.6, color: 0x120a06, cap: 'round', join: 'round' });
        }
      }
      if (this.filled[i] < 2) return;
      for (const [width, color, shift] of strokes) {
        line(i, this.filled[i], shift);
        g.stroke({ width, color, alpha: shift < 0 ? 0.75 : 1, cap: 'round', join: 'round' });
      }
    });
  }
}

const SEAM_REACH = 0.2;
/** Item half-sizes per second: metal and thread need a little time. */
const SEAM_SPEED = 1.1;

/** Lead the tool along every seam; the filling follows the tip. */
export class TraceStep extends BaseStep {
  readonly tools: readonly ToolId[];
  cursor: Point | null = null;
  private pointer: Point = { x: 0, y: 0 };
  private held = false;
  private active = -1;
  private budget = 0;
  private laid = 0;

  constructor(g: Game, private readonly seams: Seams, private readonly look: SeamLook) {
    super(g);
    this.tools = [look === 'gold' ? 'gilder' : look === 'solder' ? 'iron' : 'needle'];
  }

  enter(sub: readonly number[]) {
    this.held = false;
    this.active = -1;
    this.cursor = null;
    this.seams.set('open');
    this.seams.paths.forEach((p, i) => {
      const v = sub[i] ?? 0;
      this.seams.from[i] = v < 0 ? -1 : 1;
      this.seams.filled[i] = Math.min(p.length, Math.round((Math.abs(v) / 100) * p.length));
    });
    this.seams.redraw();
  }

  save() { return this.seams.paths.map((p, i) => Math.floor((this.seams.filled[i] / p.length) * 100) * this.seams.from[i]); }

  private left(i: number) { return this.seams.filled[i] < this.seams.paths[i].length; }

  /** Closest free end of an unfinished seam. */
  private pick(x: number, y: number, reach: number) {
    this.active = -1;
    let best = reach;
    this.seams.paths.forEach((p, i) => {
      if (!this.left(i)) return;
      const started = this.seams.filled[i] > 0;
      const a = near(this.seams.point(i, this.seams.filled[i]), x, y);
      const b = started ? Infinity : near(p[this.seams.from[i] > 0 ? p.length - 1 : 0], x, y);
      if (Math.min(a, b) >= best) return;
      best = Math.min(a, b);
      this.active = i;
      if (b < a) this.seams.from[i] = this.seams.from[i] > 0 ? -1 : 1;
    });
  }

  /** Is the tip ahead of the filled part, so that the seam can grow? */
  private leads(i: number) {
    const { x, y } = this.pointer;
    const n = this.seams.filled[i];
    const now = near(this.seams.point(i, n), x, y);
    // Behind a corner the closer point may lie a few steps further.
    const ahead = Math.min(...[1, 2, 4, 6].map((m) => near(this.seams.point(i, n + m), x, y)));
    return n >= this.seams.paths[i].length - 2 ? now <= 0.08 : now <= SEAM_REACH * 1.6 && ahead < now;
  }

  /** Several seams may meet in one point: take the one the tip is following. */
  private follow() {
    const { x, y } = this.pointer;
    const { from } = this.seams;
    let best: { i: number; way: 1 | -1; d: number } | null = null;
    this.seams.paths.forEach((_, i) => {
      if (!this.left(i)) return;
      const own = from[i];
      for (const way of this.seams.filled[i] ? [own] : ([1, -1] as const)) {
        from[i] = way;
        const start = near(this.seams.point(i, this.seams.filled[i]), x, y);
        if (start < SEAM_REACH && this.leads(i)) {
          const d = Math.min(...[2, 4, 6, 8, 10].map((m) => near(this.seams.point(i, this.seams.filled[i] + m), x, y)));
          if (!best || d < best.d) best = { i, way, d };
        }
      }
      from[i] = own;
    });
    const found = best as { i: number; way: 1 | -1 } | null;
    if (!found) return;
    this.active = found.i;
    from[found.i] = found.way;
  }

  down(x: number, y: number, keyboard: boolean) {
    this.held = true;
    this.pointer = { x, y };
    this.pick(x, y, keyboard ? Infinity : SEAM_REACH);
    this.g.audio.tap();
  }

  drag(_x0: number, _y0: number, x1: number, y1: number) { this.pointer = { x: x1, y: y1 }; }
  up() { this.held = false; }

  auto() {
    if (this.active < 0 || !this.left(this.active)) this.pick(this.pointer.x, this.pointer.y, Infinity);
    if (this.active < 0) return;
    this.pointer = this.seams.point(this.active, this.seams.filled[this.active] + 5);
    this.cursor = this.pointer;
  }

  update(dt: number) {
    const { audio, particles } = this.g;
    if (!this.held) return;
    if (this.active < 0 || !this.left(this.active)) this.pick(this.pointer.x, this.pointer.y, SEAM_REACH);
    if (this.active < 0) return;
    if (!this.leads(this.active)) this.follow();
    const i = this.active;
    this.budget = Math.min(6, this.budget + (dt * SEAM_SPEED) / SEGMENT);
    let moved = false;
    while (this.budget >= 1 && this.left(i) && this.leads(i)) {
      this.budget--;
      this.seams.filled[i]++;
      this.laid++;
      moved = true;
    }
    if (!moved) return;
    this.seams.redraw();
    const at = this.seams.point(i, this.seams.filled[i]);
    if (this.look === 'solder') {
      if (Math.random() < 0.4) audio.crackle();
      if (Math.random() < 0.3) particles.dust(at.x, at.y, 0, -2, 0xcfd6dd, 0.3);
      if (Math.random() < 0.3) particles.sparks(1, 0.04, at.x, at.y);
    } else if (Math.random() < 0.15) particles.sparks(1, 0.03, at.x, at.y);
    if (this.laid >= 7) {
      this.laid = 0;
      if (this.look === 'thread') audio.tap();
      else audio.ratchet(0.12, this.look === 'gold' ? 1.6 : 0.7);
    }
    if (this.left(i)) return;
    audio.snap();
    particles.sparks(8, 0.1, at.x, at.y);
  }

  progress() { return this.seams.progress(); }
  done() { return this.seams.paths.every((_, i) => !this.left(i)); }

  hint(t: number) {
    const i = Math.max(0, this.seams.paths.findIndex((_, n) => this.left(n)));
    const left = this.seams.paths[i].length - this.seams.filled[i];
    return this.seams.point(i, this.seams.filled[i] + Math.round(stroke01(t, 2.2) * Math.min(left, 40)));
  }
}

// ---------------------------------------------------------------- dents

const HITS = 3;

/** Knock the dents out. Every blow rings a little cleaner. */
export class HammerStep extends BaseStep {
  readonly tools = ['hammer'] as const;
  cursor: Point | null = null;
  private hits: number[] = [];
  private rest = 0;

  enter(sub: readonly number[]) {
    this.cursor = null;
    this.hits = this.g.scene.dents.map((_, i) => Math.min(HITS, sub[i] ?? 0));
    this.apply();
  }

  save() { return [...this.hits]; }
  private apply() { this.g.scene.dents.forEach((d, i) => (d.depth = 1 - this.hits[i] / HITS)); }

  private nearest(x: number, y: number) {
    let best = -1;
    this.g.scene.dents.forEach((d, i) => {
      if (this.hits[i] < HITS && (best < 0 || near(d, x, y) < near(this.g.scene.dents[best], x, y))) best = i;
    });
    return best;
  }

  down(x: number, y: number, keyboard: boolean) {
    const { scene, audio, particles } = this.g;
    const i = this.nearest(x, y);
    const dent = scene.dents[i];
    if (!dent || (!keyboard && near(dent, x, y) > dent.r + 0.1)) {
      audio.tap();
      return;
    }
    if (keyboard) this.cursor = dent;
    this.rest = 0.3;
    this.hits[i]++;
    this.apply();
    scene.body.kick(0.02);
    audio.clang(this.hits[i] / HITS);
    particles.sparks(3 + this.hits[i] * 3, dent.r, dent.x, dent.y);
    particles.dust(dent.x, dent.y, 0, -1, 0xb8ab90, 0.25);
  }

  auto(dt: number) {
    this.rest -= dt;
    if (this.rest <= 0) this.down(0, 0, true);
  }

  progress() { return this.hits.reduce((a, b) => a + b, 0) / (this.hits.length * HITS); }

  hint(t: number) {
    const d = this.g.scene.dents[Math.max(0, this.nearest(0, 0))];
    return { x: d.x, y: d.y - 0.16 * Math.abs(Math.cos(t * 4)) };
  }
}

// ---------------------------------------------------------------- puzzle

/** Parts that fit in any order: each one jumps into its own place. */
export class PuzzleStep extends CarryStep {
  private readonly set = new Set<string>();
  private readonly landing = new Map<string, number>();

  /** Parts in the order of their places on the tray. */
  private seats: string[] = [];

  constructor(g: Game, private readonly parts: readonly Placement[]) { super(g); }

  enter(sub: readonly number[]) {
    this.held = null;
    this.seats = this.parts.map((p) => p.id);
    this.set.clear();
    this.landing.clear();
    this.parts.forEach((p, i) => { if (sub[i]) this.fill(p); });
  }

  save() { return this.parts.map((p) => (this.set.has(p.id) || this.landing.has(p.id) ? 1 : 0)); }
  protected available() { return this.parts.map((p) => p.id).filter((id) => !this.set.has(id) && !this.landing.has(id)); }
  private home(id: string) { return this.g.scene.trayPose(id, this.seats.indexOf(id), this.parts.length); }

  private fill(part: Placement) {
    this.set.add(part.id);
    this.g.scene.loose[part.id].hide();
    this.g.scene.slots[part.id].visible = true;
    part.after?.();
  }

  protected carried(id: string, x: number, y: number) {
    // The closer to its place, the more a part turns the right way.
    const slot = this.g.scene.onStand(id);
    const home = this.home(id);
    const k = Math.min(1, near(slot, x, y) / Math.max(0.2, near(slot, home.x, home.y)));
    return { x, y, s: lerp(slot.s, home.s, k) * 1.06, r: lerp(slot.r, home.r, k), a: 1 };
  }

  protected moved(id: string) {
    const { scene } = this.g;
    const own = this.parts.find((p) => p.id === id)!;
    const free = this.available();
    const fits = this.parts.filter((p) => free.includes(p.id) && (p === own || (p.kind && p.kind === own.kind)));
    const { x, y } = this.pointer;
    const target = fits.reduce((a, b) => (near(scene.onStand(b.id), x, y) < near(scene.onStand(a.id), x, y) ? b : a), own);
    const slot = scene.onStand(target.id);
    if (near(slot, x, y) > (own.reach ?? 0.16)) return;
    this.letGo();
    if (target !== own) {
      // Twins look the same, so they trade places unnoticed.
      const twin = scene.loose[target.id].target;
      scene.loose[target.id].set(scene.loose[id].target);
      scene.loose[id].set(twin);
      const [a, b] = [this.seats.indexOf(id), this.seats.indexOf(target.id)];
      [this.seats[a], this.seats[b]] = [target.id, id];
    }
    scene.loose[target.id].to(slot, 20);
    this.landing.set(target.id, 0.2);
  }

  up() {
    const id = this.letGo();
    if (id) this.g.scene.loose[id].to(this.home(id), 8);
  }

  update(dt: number) {
    for (const [id, t] of this.landing) {
      if (t > dt) {
        this.landing.set(id, t - dt);
        continue;
      }
      this.landing.delete(id);
      this.fill(this.parts.find((p) => p.id === id)!);
      const at = this.g.scene.onStand(id);
      this.g.audio.snap();
      this.g.particles.sparks(8, 0.16, at.x, at.y);
    }
  }

  progress() { return this.set.size / this.parts.length; }

  hint(t: number) {
    const next = this.parts.find((p) => !this.set.has(p.id)) ?? this.parts[0];
    const from = this.home(next.id);
    const to = this.g.scene.onStand(next.id);
    const k = stroke01(t, 1.9);
    return { x: lerp(from.x, to.x, k), y: lerp(from.y, to.y, k) };
  }
}

// ---------------------------------------------------------------- wires

const WIRES = [0xd2452f, 0x3f8fe0, 0xf0b52e, 0x4fae5a];
const PLUG_REACH = 0.15;

/** Four plugs on the left, four sockets on the right; colour and shape both tell which fits. */
export class Wires {
  readonly view = new Graphics();
  readonly linked: boolean[];
  /** Wire in the hand and its loose end. */
  held = -1;
  readonly end: Point = { x: 0, y: 0 };

  constructor(readonly from: readonly Point[], readonly to: readonly Point[]) {
    this.linked = from.map(() => false);
    this.view.scale.set(1 / ART);
  }

  private mark(g: Graphics, i: number, x: number, y: number, r: number) {
    if (i === 0) g.circle(x, y, r);
    else if (i === 1) g.rect(x - r, y - r, r * 2, r * 2);
    else if (i === 2) g.poly([x, y - r * 1.2, x + r * 1.1, y + r * 0.8, x - r * 1.1, y + r * 0.8]);
    else g.poly([x, y - r * 1.3, x + r * 1.3, y, x, y + r * 1.3, x - r * 1.3, y]);
    return g;
  }

  redraw(time: number) {
    const g = this.view.clear();
    const at = (p: Point) => [p.x * ART, p.y * ART] as const;
    this.to.forEach((p, i) => {
      const [x, y] = at(p);
      g.circle(x, y, 9).fill(0x241a12).stroke({ width: 1.6, color: 0xd0a659 });
      this.mark(g, i, x, y, 4.6).fill({ color: WIRES[i], alpha: this.linked[i] ? 1 : 0.6 + 0.25 * Math.sin(time * 4 + i) });
    });
    this.from.forEach((p, i) => {
      const [x0, y0] = at(p);
      const loose = { x: p.x + 0.13, y: p.y + 0.05 + 0.008 * Math.sin(time * 2 + i) };
      const [x1, y1] = at(this.linked[i] ? this.to[i] : this.held === i ? this.end : loose);
      const sag = 10 + Math.abs(x1 - x0) * 0.12;
      for (const [width, color] of [[5.6, 0x160d07], [4, WIRES[i]]] as const) {
        g.moveTo(x0, y0).bezierCurveTo(x0 + (x1 - x0) * 0.3, y0 + sag, x0 + (x1 - x0) * 0.7, y1 + sag, x1, y1).stroke({ width, color, cap: 'round' });
      }
      g.circle(x0, y0, 6).fill(0x8d949d);
      g.circle(x1, y1, 7.4).fill(0xe6d8b8).stroke({ width: 1.4, color: 0x3a2413 });
      this.mark(g, i, x1, y1, 3.9).fill(WIRES[i]);
    });
  }
}

export class WireStep extends BaseStep {
  private time = 0;
  constructor(g: Game, private readonly wires: Wires) { super(g); }

  enter(sub: readonly number[]) {
    this.wires.held = -1;
    this.wires.linked.forEach((_, i) => (this.wires.linked[i] = !!sub[i]));
  }

  save() { return this.wires.linked.map(Number); }

  down(x: number, y: number, keyboard: boolean) {
    const { wires } = this;
    this.g.audio.tap();
    let best = keyboard ? Infinity : 0.26;
    wires.from.forEach((p, i) => {
      const d = near({ x: p.x + 0.13, y: p.y + 0.05 }, x, y);
      if (wires.linked[i] || d >= best) return;
      best = d;
      wires.held = i;
    });
    if (wires.held < 0) return;
    Object.assign(wires.end, { x, y });
    this.g.audio.pickup();
  }

  drag(_x0: number, _y0: number, x: number, y: number) {
    const { wires } = this;
    const i = wires.held;
    if (i < 0) return;
    Object.assign(wires.end, { x, y });
    const socket = wires.to.findIndex((p, n) => !wires.linked[n] && near(p, x, y) < PLUG_REACH * (n === i ? 1 : 0.55));
    if (socket < 0) return;
    wires.held = -1;
    if (socket !== i) {
      this.g.audio.boing();
      return;
    }
    wires.linked[i] = true;
    this.g.audio.snap();
    this.g.particles.sparks(12, 0.12, wires.to[i].x, wires.to[i].y);
  }

  up() { this.wires.held = -1; }
  update(dt: number) { this.wires.redraw((this.time += dt)); }
  progress() { return this.wires.linked.filter(Boolean).length / this.wires.linked.length; }

  hint(t: number) {
    const i = Math.max(0, this.wires.linked.indexOf(false));
    const k = stroke01(t, 2);
    return { x: lerp(this.wires.from[i].x + 0.13, this.wires.to[i].x, k), y: lerp(this.wires.from[i].y + 0.05, this.wires.to[i].y, k) };
  }
}

// ---------------------------------------------------------------- colour

const JAR_Y = 0.68;
const jarX = (i: number, count: number) => (i - (count - 1) / 2) * 0.42;

/** Choose a colour. A customer may have a favourite; any choice is fine, the right one is tipped. */
export class PickStep extends BaseStep {
  private chosen = -1;
  private wait = 0;
  private readonly jars: Graphics[] = [];

  constructor(g: Game, private readonly colors: readonly number[], private readonly preview: (index: number) => void) { super(g); }

  enter(sub: readonly number[]) {
    const { scene, work } = this.g;
    this.chosen = (sub[0] ?? 0) - 1;
    this.wait = this.chosen >= 0 ? 0.01 : 0;
    this.jars.length = 0;
    this.colors.forEach((color, i) => {
      const jar = new Graphics()
        .ellipse(0, 17, 15, 4).fill({ color: 0x000000, alpha: 0.3 })
        .roundRect(-13, -10, 26, 27, 5).fill(0xe9e4d8).stroke({ width: 1.2, color: 0x5a4632 })
        .roundRect(-11, -4, 22, 19, 3).fill(color)
        .ellipse(0, -10, 13, 4.4).fill(0xf7f3ea).ellipse(0, -10, 10.4, 3.1).fill(color)
        .roundRect(-9, -1, 3, 12, 1.5).fill({ color: 0xffffff, alpha: 0.4 });
      jar.position.set(jarX(i, this.colors.length), JAR_Y);
      this.jars.push(jar);
      scene.extras.addChild(jar);
    });
    if (work.wish < 0) return;
    const bubble = new Container();
    const cloud = new Graphics()
      .circle(2, 10, 3).circle(8, 3, 5).fill(0xfff6e6)
      .roundRect(8, -26, 40, 32, 13).fill(0xfff6e6)
      .circle(28, -10, 10).fill(this.colors[work.wish]).stroke({ width: 1.2, color: 0x5a4632 });
    const face = drawClient(work.client);
    face.scale.set(0.42);
    face.position.set(-16, 14);
    bubble.addChild(cloud, face);
    bubble.scale.set(1 / ART);
    bubble.position.set(-0.68, -0.72);
    scene.extras.addChild(bubble);
  }

  save() { return [this.chosen + 1]; }

  down(x: number, y: number, keyboard: boolean) {
    const { audio, particles, work } = this.g;
    audio.tap();
    if (this.chosen >= 0) return;
    let best = keyboard ? Infinity : 0.27;
    let index = -1;
    this.colors.forEach((_, i) => {
      const d = near({ x: jarX(i, this.colors.length), y: JAR_Y }, x, y);
      if (d < best) {
        best = d;
        index = i;
      }
    });
    if (index < 0) return;
    this.chosen = work.choice = index;
    this.preview(index);
    audio.snap();
    particles.sparks(14, 0.4, 0, -0.3);
    if (index === work.wish) audio.coins();
  }

  update(dt: number, time: number) {
    if (this.chosen >= 0) this.wait += dt;
    this.jars.forEach((jar, i) => {
      const on = this.chosen === i;
      const idle = this.chosen < 0 ? 0.03 * Math.sin(time * 3 + i) : 0;
      jar.scale.set((on ? 1.3 : 1.08 + idle) / ART);
      jar.alpha = this.chosen < 0 || on ? 1 : 0.35;
    });
  }

  progress() { return this.chosen < 0 ? 0 : Math.min(1, this.wait / 0.7); }

  hint(t: number) {
    const i = this.g.work.wish >= 0 ? this.g.work.wish : Math.floor(t / 0.9) % this.colors.length;
    return { x: jarX(i, this.colors.length), y: JAR_Y - 0.07 * Math.abs(Math.sin(t * 3.5)) };
  }
}

// ---------------------------------------------------------------- bellows

const PUFF_TRAVEL = 0.3;

/** Up and down, up and down: every stroke of the bellows feeds the fire. */
export class PumpStep extends BaseStep {
  private puffs = 0;
  private travel = 0;
  private way = 0;
  private held = false;

  constructor(g: Game, private readonly need: number, private readonly blow: (level: number, puff: boolean) => void) { super(g); }

  enter(sub: readonly number[]) {
    this.puffs = Math.min(this.need, sub[0] ?? 0);
    this.travel = this.way = 0;
    this.held = false;
    this.blow(this.puffs / this.need, false);
  }

  save() { return [this.puffs]; }
  down() { this.held = true; this.travel = 0; this.g.audio.tap(); }
  up() { this.held = false; }
  drag(_x0: number, y0: number, _x1: number, y1: number) { if (this.held) this.move(y1 - y0); }
  auto(dt: number) { this.move((this.way > 0 ? -1 : 1) * dt * 1.3); }

  private move(dy: number) {
    if (this.puffs >= this.need || !dy) return;
    // A stroke counts once; the next one has to go the other way.
    if (Math.sign(dy) === this.way) return;
    this.travel += Math.abs(dy);
    if (this.travel < PUFF_TRAVEL) return;
    this.travel = 0;
    this.way = Math.sign(dy);
    this.puffs++;
    this.g.audio.puff(this.puffs / this.need);
    this.blow(this.puffs / this.need, true);
  }

  progress() { return this.puffs / this.need; }
  hint(t: number) { return { x: 0.62, y: 0.3 + Math.sin(t * 4.5) * 0.25 }; }
}

// ---------------------------------------------------------------- radio

export interface Receiver extends ItemScene {
  /** Position of the pointer on the scale, 0..1. */
  needle: number;
  /** 0 = only static, 1 = a clear station. */
  signal: number;
  readonly stations: readonly number[];
  readonly found: boolean[];
  tuned(station: number): void;
}

/** Share of the scale per pad unit of dragging. */
const TUNE_SPEED = 0.62;

/** Listen and look: the green eye opens and the music clears up near a station. */
export class TuneStep extends BaseStep<Receiver> {
  private held = false;
  private listening = 0;
  private click = 0;

  enter(sub: readonly number[]) {
    this.held = false;
    this.listening = 0;
    this.g.scene.found.forEach((_, i) => (this.g.scene.found[i] = !!sub[i]));
  }

  save() { return this.g.scene.found.map(Number); }
  down() { this.held = true; this.g.audio.tap(); }
  up() { this.held = false; }
  drag(x0: number, _y0: number, x1: number) { if (this.held) this.turn((x1 - x0) * TUNE_SPEED); }

  auto(dt: number) {
    const { scene } = this.g;
    const target = scene.stations[this.closest()];
    if (target !== undefined) this.turn(Math.sign(target - scene.needle) * Math.min(dt * 0.22, Math.abs(target - scene.needle)));
  }

  private closest() {
    const { stations, found, needle } = this.g.scene;
    let best = -1;
    stations.forEach((s, i) => { if (!found[i] && (best < 0 || Math.abs(s - needle) < Math.abs(stations[best] - needle))) best = i; });
    return best;
  }

  private turn(d: number) {
    const { scene, audio } = this.g;
    scene.needle = Math.max(0, Math.min(1, scene.needle + d));
    this.click += Math.abs(d);
    if (this.click < 0.03) return;
    this.click = 0;
    audio.ratchet(0.15);
  }

  update(dt: number) {
    const { scene, audio, particles } = this.g;
    const i = this.closest();
    const away = i < 0 ? 1 : Math.abs(scene.stations[i] - scene.needle);
    scene.signal = i < 0 ? 0 : Math.max(0, 1 - away / 0.1);
    this.listening = scene.signal > 0.55 ? this.listening + dt : 0;
    if (this.listening < 1.3 || i < 0) return;
    this.listening = 0;
    scene.found[i] = true;
    scene.tuned(i);
    audio.layerDone();
    particles.sparks(16, 0.4, 0, -0.3);
  }

  progress() {
    const { found } = this.g.scene;
    return (found.filter(Boolean).length + Math.min(0.9, this.listening / 1.4)) / found.length;
  }

  done() { return this.g.scene.found.every(Boolean); }

  hint(t: number) {
    const { scene } = this.g;
    // The gesture ends right at the station.
    const way = ((scene.stations[this.closest()] ?? scene.needle) - scene.needle) / TUNE_SPEED;
    return { x: way * (stroke01(t) - 0.5), y: 0.5 };
  }
}

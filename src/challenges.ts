import { Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import { SERIF, TAU } from './parts';
import { BaseStep, lerp, stroke01, type Game } from './steps';
import { WORK, type Point } from './stage';
import { createRng } from './textures';
import { ART } from './tools';

/** Puzzles of the third chapter. Nothing can be lost: a wrong move only bounces back. */

const near = (a: Point, x: number, y: number) => Math.hypot(a.x - x, a.y - y);
/** Shortest way around the circle, -PI..PI. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
export type Picture = (g: CanvasRenderingContext2D) => void;

/** Picture in item units on its own canvas. */
export function paintCanvas(size: number, draw: Picture): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.translate(size / 2, size / 2);
  g.scale(size / 2, size / 2);
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  return canvas;
}

/** Dark round tray below a puzzle. */
const drawTray = (g: Graphics, r = 96) => g.circle(0, 0, r).fill({ color: 0x1b120c, alpha: 0.95 }).stroke({ width: 2.4, color: 0xd0a659 });
const layer = () => {
  const g = new Graphics();
  g.scale.set(1 / ART);
  return g;
};

// ---------------------------------------------------------------- rings

const SNAP_ANGLE = 0.09;

/** Turn the rings until the picture is whole. A ring takes its loose neighbours along. */
export class RingStep extends BaseStep {
  private angles: number[] = [];
  private locked: boolean[] = [];
  private views: Sprite[] = [];
  private active = -1;
  private held = false;
  private click = 0;

  constructor(g: Game, private readonly picture: Picture, private readonly count: number) { super(g); }

  private outer(i: number) { return 0.9 - (i * 0.9) / (this.count + 0.6); }

  enter(sub: readonly number[]) {
    const { scene, work } = this.g;
    const rng = createRng(work.seed ^ 0x4199);
    this.held = false;
    this.active = -1;
    this.locked = Array.from({ length: this.count }, (_, i) => !!sub[i]);
    this.angles = this.locked.map((on) => {
      const a = (rng() < 0.5 ? -1 : 1) * (0.7 + rng() * 2);
      return on ? 0 : a;
    });
    const tray = layer();
    drawTray(tray);
    scene.extras.addChild(tray);
    this.views = [];
    for (let i = this.count; i >= 0; i--) {
      const r1 = this.outer(i);
      const r0 = i < this.count ? this.outer(i + 1) : 0;
      const canvas = paintCanvas(640, (g) => {
        g.beginPath();
        g.arc(0, 0, r1, 0, TAU);
        g.arc(0, 0, r0, 0, TAU, true);
        g.clip();
        this.picture(g);
        g.lineWidth = 0.016;
        g.strokeStyle = '#e0b661';
        g.beginPath();
        g.arc(0, 0, r1 - 0.008, 0, TAU);
        g.stroke();
      });
      const texture = Texture.from(canvas);
      scene.own(texture.source);
      const view = new Sprite(texture);
      view.anchor.set(0.5);
      view.scale.set(2 / 640);
      scene.extras.addChild(view);
      if (i < this.count) this.views[i] = view;
    }
  }

  save() { return this.locked.map(Number); }

  down(x: number, y: number, keyboard: boolean) {
    this.held = true;
    const r = Math.hypot(x, y);
    this.active = keyboard ? this.locked.indexOf(false) : this.locked.findIndex((_, i) => r <= this.outer(i) + 0.03 && r > this.outer(i + 1));
    this.g.audio.tap();
  }

  up() { this.held = false; }

  drag(x0: number, y0: number, x1: number, y1: number) {
    // The centre gives no direction.
    if (!this.held || Math.hypot(x1, y1) < 0.08) return;
    this.turn(wrap(Math.atan2(y1, x1) - Math.atan2(y0, x0)));
  }

  auto(dt: number) {
    if (this.active < 0 || this.locked[this.active]) this.active = this.locked.indexOf(false);
    if (this.active >= 0) this.turn(-Math.sign(this.angles[this.active]) * Math.min(dt * 1.6, Math.abs(this.angles[this.active])));
  }

  private turn(d: number) {
    const i = this.active;
    if (i < 0 || this.locked[i]) return;
    const { audio, particles } = this.g;
    this.angles[i] = wrap(this.angles[i] + d);
    for (const n of [i - 1, i + 1]) if (this.locked[n] === false) this.angles[n] = wrap(this.angles[n] - d * 0.4);
    this.click += Math.abs(d);
    if (this.click > 0.16) {
      this.click = 0;
      audio.ratchet(0.25);
    }
    if (Math.abs(this.angles[i]) > SNAP_ANGLE) return;
    this.angles[i] = 0;
    this.locked[i] = true;
    this.active = -1;
    audio.snap();
    particles.sparks(16, this.outer(i));
  }

  update(dt: number) {
    this.views.forEach((v, i) => (v.rotation += wrap(this.angles[i] - v.rotation) * (1 - Math.exp(-26 * dt))));
  }

  progress() { return this.locked.filter(Boolean).length / this.count; }

  hint(t: number) {
    const i = Math.max(0, this.locked.indexOf(false));
    const r = (this.outer(i) + this.outer(i + 1)) / 2;
    const a = -Math.PI / 2 - this.angles[i] * (stroke01(t, 2.4) - 0.5);
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  }
}

// ---------------------------------------------------------------- pipes

/** Openings of a tile: 1 up, 2 right, 4 down, 8 left. */
const STRAIGHT = 10;
const BEND = 3;
const spin = (mask: number, turns: number) => {
  let m = mask;
  for (let i = 0; i < turns % 4; i++) m = ((m << 1) | (m >> 3)) & 15;
  return m;
};
const WAYS = [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]] as const;
const opposite = (bit: number) => (bit <= 2 ? bit << 2 : bit >> 2);
interface Pipe { base: number; want: number; turns: number; shown: number }

/** Turn the tiles until the line runs from the left to the right. */
export class PipeStep extends BaseStep {
  private tiles: Pipe[] = [];
  private route: number[] = [];
  private view = layer();
  private wet: number[] = [];
  private open = false;
  private filled = 0;
  private rest = 0;

  constructor(g: Game, private readonly size: number, private readonly color: number) { super(g); }

  private get cell() { return 1.36 / this.size; }
  private centre(i: number): Point {
    const c = this.cell;
    return { x: ((i % this.size) - (this.size - 1) / 2) * c, y: (Math.floor(i / this.size) - (this.size - 1) / 2) * c };
  }

  /** A random walk from the left edge to the right one. */
  private walk(rng: () => number): number[] {
    const n = this.size;
    for (;;) {
      const path = [Math.floor(rng() * n) * n];
      for (let i = 0; i < n * n; i++) {
        const at = path[path.length - 1];
        if (at % n === n - 1 && path.length >= n + 3 && rng() < 0.6) return path;
        const free = WAYS.map(([, dx, dy]) => [(at % n) + dx, Math.floor(at / n) + dy])
          .filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n && !path.includes(y * n + x));
        if (!free.length) break;
        const [x, y] = free[Math.floor(rng() * free.length)];
        path.push(y * n + x);
      }
    }
  }

  enter(sub: readonly number[]) {
    const rng = createRng(this.g.work.seed ^ 0x919e);
    const n = this.size;
    this.route = this.walk(rng);
    const bit = (a: number, b: number) => WAYS.find(([, dx, dy]) => (a % n) + dx === b % n && Math.floor(a / n) + dy === Math.floor(b / n))![0];
    this.tiles = Array.from({ length: n * n }, (_, i) => {
      const k = this.route.indexOf(i);
      const from = k === 0 ? 8 : k > 0 ? bit(i, this.route[k - 1]) : 0;
      const to = k === this.route.length - 1 ? 2 : k >= 0 ? bit(i, this.route[k + 1]) : 0;
      const want = from | to;
      const base = want ? (want === 5 || want === 10 ? STRAIGHT : BEND) : rng() < 0.4 ? STRAIGHT : BEND;
      let turns = Math.floor(rng() * 4);
      if (want && spin(base, turns) === want) turns++;
      return { base, want, turns: sub[i] ?? turns % 4, shown: 0 };
    });
    for (const t of this.tiles) t.shown = t.turns;
    this.filled = 0;
    this.view = layer();
    this.g.scene.extras.addChild(this.view);
    this.flow();
  }

  save() { return this.tiles.map((t) => t.turns % 4); }

  /** Follow the line from the inlet. */
  private flow() {
    const n = this.size;
    this.wet = [];
    this.open = false;
    let at = this.route[0];
    let from = 8;
    while (!this.wet.includes(at)) {
      const mask = spin(this.tiles[at].base, this.tiles[at].turns);
      if (!(mask & from)) return;
      this.wet.push(at);
      const out = mask & ~from;
      if (at === this.route[this.route.length - 1] && out === 2) {
        this.open = true;
        return;
      }
      const [, dx, dy] = WAYS.find(([b]) => b === out)!;
      const [x, y] = [(at % n) + dx, Math.floor(at / n) + dy];
      if (x < 0 || y < 0 || x >= n || y >= n) return;
      at = y * n + x;
      from = opposite(out);
    }
  }

  private rotate(i: number) {
    if (this.open) return;
    const before = this.wet.length;
    this.tiles[i].turns++;
    this.flow();
    this.g.audio.ratchet(0.5);
    if (this.wet.length > before) this.g.audio.bubble();
    if (this.open) this.g.audio.snap();
  }

  down(x: number, y: number, keyboard: boolean) {
    if (keyboard) return;
    const i = this.tiles.findIndex((_, n) => {
      const c = this.centre(n);
      return Math.max(Math.abs(c.x - x), Math.abs(c.y - y)) <= this.cell / 2;
    });
    if (i < 0) this.g.audio.tap();
    else this.rotate(i);
  }

  private wrong() { return this.route.find((i) => spin(this.tiles[i].base, this.tiles[i].turns) !== this.tiles[i].want) ?? this.route[0]; }

  auto(dt: number) {
    this.rest -= dt;
    if (this.rest > 0) return;
    this.rest = 0.3;
    this.rotate(this.wrong());
  }

  update(dt: number, time: number) {
    if (this.open) this.filled = Math.min(1, this.filled + dt);
    const g = this.view.clear();
    const size = this.cell * ART;
    drawTray(g);
    const pipe = (d: () => void, wet: boolean) => {
      for (const [w, color, alpha] of [[0.42, 0x20140c, 1], [0.34, 0xa96f3a, 1], [0.2, wet ? this.color : 0x3a2516, 1], [0.06, 0xffffff, wet ? 0.55 : 0.12]] as const) {
        d();
        g.stroke({ width: size * w, color, alpha });
      }
    };
    const start = this.centre(this.route[0]);
    const end = this.centre(this.route[this.route.length - 1]);
    pipe(() => g.moveTo(start.x * ART - size * 0.9, start.y * ART).lineTo(start.x * ART - size * 0.48, start.y * ART), true);
    pipe(() => g.moveTo(end.x * ART + size * 0.48, end.y * ART).lineTo(end.x * ART + size * 0.9, end.y * ART), this.open);
    this.tiles.forEach((t, i) => {
      t.shown += (t.turns - t.shown) * (1 - Math.exp(-18 * dt));
      const { x, y } = this.centre(i);
      const [cx, cy, h] = [x * ART, y * ART, size / 2];
      g.roundRect(cx - h * 0.95, cy - h * 0.95, h * 1.9, h * 1.9, h * 0.2).fill(this.wet.includes(i) ? 0x4a3322 : 0x33221a);
      const a = (t.shown * Math.PI) / 2;
      const at = (u: number, v: number) => [cx + (u * Math.cos(a) - v * Math.sin(a)) * h, cy + (u * Math.sin(a) + v * Math.cos(a)) * h] as const;
      pipe(() => {
        if (t.base === STRAIGHT) g.moveTo(...at(-0.95, 0)).lineTo(...at(0.95, 0));
        else g.moveTo(...at(0, -0.95)).quadraticCurveTo(...at(0, 0), ...at(0.95, 0));
      }, this.wet.includes(i));
    });
    // Drops run through the line once it is whole.
    if (this.open) for (let k = 0; k < 4; k++) {
      const c = this.centre(this.route[Math.floor(((time * 1.6 + k / 4) % 1) * this.route.length)]);
      g.circle(c.x * ART, c.y * ART, size * 0.09).fill({ color: 0xffffff, alpha: 0.8 });
    }
  }

  progress() { return this.open ? 0.95 + this.filled * 0.05 : Math.min(0.94, this.wet.length / this.route.length); }
  done() { return this.filled >= 1; }
  hint(t: number) {
    const c = this.centre(this.wrong());
    return { x: c.x, y: c.y - 0.06 * Math.abs(Math.cos(t * 4)) };
  }
}

// ---------------------------------------------------------------- melody

const SCALE = [392, 440, 523.25, 587.33, 659.25];
const KEYS = [0xd2452f, 0xf0b52e, 0x4fae5a, 0x3f8fe0, 0x9a5fd0];
const keyX = (i: number) => (i - (KEYS.length - 1) / 2) * 0.25;
const KEY_Y = 0.57;

/** Listen, watch and repeat: the phrase grows every round. */
export class MelodyStep extends BaseStep {
  private round = 0;
  private at = 0;
  private playing = -1;
  private clock = 0;
  private wrong = 0;
  private rest = 0;
  private readonly lit = KEYS.map(() => 0);
  private view = layer();
  private melody: number[] = [];

  constructor(g: Game, private readonly rounds: readonly number[]) { super(g); }

  enter(sub: readonly number[]) {
    const rng = createRng(this.g.work.seed ^ 0x3e10);
    this.melody = [];
    for (let i = 0; i < Math.max(...this.rounds); i++) {
      // Neighbours sound like a tune; the same key never comes three times in a row.
      const last = this.melody[i - 1] ?? 2;
      const next = Math.max(0, Math.min(4, last + [-2, -1, 1, 2][Math.floor(rng() * 4)]));
      this.melody.push(next === last ? (last + 3) % 5 : next);
    }
    this.round = Math.min(sub[0] ?? 0, this.rounds.length);
    this.lit.fill(0);
    this.view = layer();
    this.g.scene.extras.addChild(this.view);
    this.replay(0.8);
  }

  save() { return [this.round]; }

  private replay(delay: number) {
    this.at = this.playing = 0;
    this.clock = -delay;
  }

  private strike(i: number) {
    this.lit[i] = 1;
    this.g.audio.note(SCALE[i], 0.16);
  }

  down(x: number, y: number, keyboard: boolean) {
    if (keyboard || Math.abs(y - KEY_Y) > 0.32) {
      this.g.audio.tap();
      return;
    }
    const i = KEYS.findIndex((_, n) => Math.abs(keyX(n) - x) <= 0.125);
    if (i >= 0) this.play(i);
  }

  private play(i: number) {
    if (this.round >= this.rounds.length) return;
    this.playing = -1;
    if (i !== this.melody[this.at]) {
      this.lit[i] = 1;
      this.wrong = 0.5;
      this.g.audio.boing();
      this.replay(0.9);
      return;
    }
    this.strike(i);
    this.g.particles.sparks(5, 0.08, keyX(i), KEY_Y);
    this.g.scene.body.kick(0.01);
    if (++this.at < this.rounds[this.round]) return;
    this.round++;
    if (this.round < this.rounds.length) {
      this.g.audio.layerDone();
      this.replay(1.1);
    }
  }

  auto(dt: number) {
    if (this.playing >= 0) return;
    this.rest -= dt;
    if (this.rest > 0) return;
    this.rest = 0.36;
    this.play(this.melody[this.at]);
  }

  update(dt: number, time: number) {
    if (this.playing >= 0) {
      this.clock += dt;
      if (this.clock >= 0.46) {
        this.clock = 0;
        this.strike(this.melody[this.playing++]);
        if (this.playing >= this.rounds[this.round]) this.playing = -1;
      }
    }
    this.wrong = Math.max(0, this.wrong - dt);
    const g = this.view.clear();
    const shift = Math.sin(time * 60) * 2 * this.wrong;
    KEYS.forEach((color, i) => {
      this.lit[i] = Math.max(0, this.lit[i] - dt * 2.6);
      const x = keyX(i) * ART + shift;
      const h = 46 - i * 3;
      const y = KEY_Y * ART - h / 2 + this.lit[i] * 2;
      g.roundRect(x - 11, y + 2.5, 22, h, 4).fill({ color: 0x000000, alpha: 0.4 });
      g.roundRect(x - 11, y, 22, h, 4).fill(color).stroke({ width: 1.4, color: 0xfff3dc, alpha: 0.3 + this.lit[i] * 0.7 });
      g.roundRect(x - 8, y + 3, 5, h - 6, 2).fill({ color: 0xffffff, alpha: 0.22 });
      if (this.lit[i] > 0) g.roundRect(x - 11, y, 22, h, 4).fill({ color: 0xffffff, alpha: this.lit[i] * 0.65 });
      g.circle(x, y + 5, 1.8).circle(x, y + h - 5, 1.8).fill(0xd8dde2);
    });
    // One dot for every note of the phrase.
    const n = this.rounds[Math.min(this.round, this.rounds.length - 1)];
    const done = this.playing >= 0 ? 0 : this.at;
    for (let i = 0; i < n; i++) g.circle((i - (n - 1) / 2) * 7, 27, 2.3).fill(i < done ? 0xffc766 : 0x1c110a).stroke({ width: 0.9, color: 0xd0a659 });
  }

  progress() { return Math.min(1, (this.round + (this.round < this.rounds.length ? this.at / this.rounds[this.round] : 0)) / this.rounds.length); }
  hint(t: number) { return { x: keyX(this.melody[this.at] ?? 0), y: KEY_Y - 0.08 * Math.abs(Math.cos(t * 4)) }; }
}

// ---------------------------------------------------------------- mosaic

/** Swap the pieces until the picture is right. */
export class MosaicStep extends BaseStep {
  /** Piece lying in every cell. */
  private order: number[] = [];
  private views: Sprite[] = [];
  private held = -1;
  private pointer: Point = { x: 0, y: 0 };
  private wait = 0;

  constructor(g: Game, private readonly picture: Picture, private readonly size: number) { super(g); }

  private get cell() { return 1.32 / this.size; }
  private centre(i: number): Point {
    const c = this.cell;
    return { x: ((i % this.size) - (this.size - 1) / 2) * c, y: (Math.floor(i / this.size) - (this.size - 1) / 2) * c };
  }

  enter(sub: readonly number[]) {
    const { scene, work } = this.g;
    const n = this.size;
    const rng = createRng(work.seed ^ 0x70a1);
    this.held = -1;
    this.wait = 0;
    this.order = Array.from({ length: n * n }, (_, i) => i);
    if (sub.length === n * n) this.order = [...sub];
    else {
      // One long cycle: every piece starts in a wrong place.
      for (let i = n * n - 1; i > 0; i--) {
        const k = Math.floor(rng() * i);
        [this.order[i], this.order[k]] = [this.order[k], this.order[i]];
      }
    }
    const frame = layer();
    drawTray(frame);
    frame.roundRect(-69, -69, 138, 138, 4).fill(0x0e0906).stroke({ width: 3, color: 0x9a6a35 });
    scene.extras.addChild(frame);
    const { source } = Texture.from(paintCanvas(1024, this.picture));
    scene.own(source);
    const px = 1024 / n;
    this.views = this.order.map((_, i) => {
      const view = new Sprite(new Texture({ source, frame: new Rectangle((i % n) * px, Math.floor(i / n) * px, px, px) }));
      view.anchor.set(0.5);
      view.scale.set((this.cell * 0.97) / px);
      const c = this.centre(this.order.indexOf(i));
      view.position.set(c.x, c.y);
      scene.extras.addChild(view);
      return view;
    });
  }

  save() { return [...this.order]; }
  private fixed(cell: number) { return this.order[cell] === cell; }
  private closest(x: number, y: number, reach: number) {
    let best = -1;
    let d = reach;
    this.order.forEach((_, i) => {
      const k = near(this.centre(i), x, y);
      if (!this.fixed(i) && k < d) [best, d] = [i, k];
    });
    return best;
  }

  down(x: number, y: number, keyboard: boolean) {
    this.pointer = { x, y };
    this.held = this.closest(x, y, keyboard ? Infinity : this.cell * 0.72);
    if (this.held < 0) {
      this.g.audio.tap();
      return;
    }
    this.g.scene.extras.addChild(this.views[this.order[this.held]]);
    this.g.audio.pickup();
  }

  drag(_x0: number, _y0: number, x: number, y: number) { this.pointer = { x, y }; }

  up() {
    const from = this.held;
    this.held = -1;
    if (from < 0) return;
    const to = this.closest(this.pointer.x, this.pointer.y, this.cell * 0.75);
    if (to < 0 || to === from) {
      this.g.audio.tap();
      return;
    }
    [this.order[from], this.order[to]] = [this.order[to], this.order[from]];
    const right = [from, to].filter((i) => this.fixed(i));
    if (!right.length) this.g.audio.whoosh();
    for (const i of right) {
      const c = this.centre(i);
      this.g.audio.snap();
      this.g.particles.sparks(9, this.cell / 2, c.x, c.y);
    }
  }

  update(dt: number) {
    const k = 1 - Math.exp(-16 * dt);
    this.order.forEach((piece, i) => {
      const view = this.views[piece];
      const c = i === this.held ? this.pointer : this.centre(i);
      view.x += (c.x - view.x) * (i === this.held ? 1 : k);
      view.y += (c.y - view.y) * (i === this.held ? 1 : k);
      view.tint = this.fixed(i) || i === this.held ? 0xffffff : 0xb9aa98;
    });
    if (this.order.every((_, i) => this.fixed(i))) this.wait += dt;
  }

  progress() { return this.order.filter((_, i) => this.fixed(i)).length / this.order.length; }
  done() { return this.wait > 0.5; }

  hint(t: number) {
    const to = Math.max(0, this.order.findIndex((_, i) => !this.fixed(i)));
    const [a, b, k] = [this.centre(this.order.indexOf(to)), this.centre(to), stroke01(t, 1.9)];
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
  }
}

// ---------------------------------------------------------------- colouring

/** An area of the item with its own colour; `points` are x0, y0, x1, y1… in item units. */
export interface Zone { points: readonly number[]; color: number }

/** Coloured areas over the white undercoat. */
export class Zones {
  readonly view = new Graphics();
  readonly marks = new Graphics();
  readonly filled: boolean[];
  readonly centres: Point[];

  constructor(readonly zones: readonly Zone[], readonly palette: readonly number[]) {
    this.filled = zones.map(() => false);
    this.centres = zones.map(({ points }) => {
      const n = points.length / 2;
      const sum = (from: number) => points.reduce((s, v, i) => (i % 2 === from ? s + v : s), 0) / n;
      return { x: sum(0), y: sum(1) };
    });
    this.view.blendMode = 'multiply';
    for (const g of [this.view, this.marks]) g.scale.set(1 / ART);
  }

  set(done: boolean) {
    this.filled.fill(done);
    this.redraw();
  }

  redraw() {
    const g = this.view.clear();
    this.zones.forEach(({ points, color }, i) => {
      if (this.filled[i]) g.poly(points.map((v) => v * ART)).fill(this.palette[color]);
    });
  }

  /** Dots tell which colour is missing where. */
  mark(on: boolean, time = 0) {
    const g = this.marks.clear();
    if (!on) return;
    this.zones.forEach(({ points, color }, i) => {
      if (this.filled[i]) return;
      const c = this.centres[i];
      g.poly(points.map((v) => v * ART)).stroke({ width: 1, color: 0x3a2413, alpha: 0.7 });
      g.circle(c.x * ART, c.y * ART, 5 + 0.7 * Math.sin(time * 4 + i)).fill(this.palette[color]).stroke({ width: 1.4, color: 0xffffff });
    });
  }

  at(x: number, y: number) {
    // Later zones lie on top.
    for (let i = this.zones.length - 1; i >= 0; i--) {
      if (this.filled[i]) continue;
      const p = this.zones[i].points;
      // Small areas are easier to hit around the dot.
      if (near(this.centres[i], x, y) < 0.09) return i;
      let inside = false;
      for (let a = 0, b = p.length - 2; a < p.length; b = a, a += 2) {
        if (p[a + 1] > y !== p[b + 1] > y && x < ((p[b] - p[a]) * (y - p[a + 1])) / (p[b + 1] - p[a + 1]) + p[a]) inside = !inside;
      }
      if (inside) return i;
    }
    return -1;
  }
}

/** Carry the right colour to every area. */
export class FillStep extends BaseStep {
  private brush = -1;
  private pointer: Point = { x: 0, y: 0 };
  private view = layer();

  constructor(g: Game, private readonly areas: Zones) { super(g); }

  private jar(i: number): Point {
    const n = this.areas.palette.length;
    const a = Math.PI / 2 + (0.5 - i / (n - 1)) * 1.7;
    return { x: Math.cos(a) * 0.78, y: Math.sin(a) * 0.78 - 0.04 };
  }

  private stand(p: Point): Point { return { x: WORK.x + p.x * WORK.s, y: WORK.y + p.y * WORK.s }; }
  private left(color: number) { return this.areas.zones.some((z, i) => z.color === color && !this.areas.filled[i]); }

  enter(sub: readonly number[]) {
    this.brush = -1;
    this.areas.filled.forEach((_, i) => (this.areas.filled[i] = !!sub[i]));
    this.areas.redraw();
    this.view = layer();
    this.g.scene.extras.addChild(this.view);
  }

  save() { return this.areas.filled.map(Number); }

  down(x: number, y: number, keyboard: boolean) {
    this.pointer = { x, y };
    let best = keyboard ? Infinity : 0.2;
    this.areas.palette.forEach((_, i) => {
      const d = near(this.jar(i), x, y);
      if (d < best && this.left(i)) [this.brush, best] = [i, d];
    });
    if (this.brush < 0) this.g.audio.tap();
    else this.g.audio.bubble();
  }

  drag(_x0: number, _y0: number, x: number, y: number) {
    this.pointer = { x, y };
    if (this.brush < 0) return;
    const i = this.under();
    if (i < 0 || this.areas.zones[i].color !== this.brush) return;
    this.areas.filled[i] = true;
    this.areas.redraw();
    this.g.audio.snap();
    this.g.particles.sparks(8, 0.1, x, y);
    if (!this.left(this.brush)) this.brush = -1;
  }

  private under() { return this.areas.at((this.pointer.x - WORK.x) / WORK.s, (this.pointer.y - WORK.y) / WORK.s); }

  up() {
    if (this.brush >= 0 && this.under() >= 0) this.g.audio.boing();
    this.brush = -1;
  }

  update(_dt: number, time: number) {
    this.areas.mark(true, time);
    const g = this.view.clear();
    this.areas.palette.forEach((color, i) => {
      const { x, y } = this.jar(i);
      const alpha = this.left(i) ? 1 : 0.3;
      g.circle(x * ART, y * ART + 1.5, 13).fill({ color: 0x000000, alpha: 0.35 * alpha });
      g.circle(x * ART, y * ART, 13).fill({ color: 0xf1ebde, alpha }).circle(x * ART, y * ART, 10).fill({ color, alpha });
      g.ellipse(x * ART - 3, y * ART - 4, 3.4, 2).fill({ color: 0xffffff, alpha: 0.45 * alpha });
    });
    if (this.brush < 0) return;
    const [x, y] = [this.pointer.x * ART, this.pointer.y * ART];
    g.moveTo(x, y - 11).bezierCurveTo(x + 3, y - 5, x + 8, y - 1, x + 7, y + 3).bezierCurveTo(x + 5, y + 10, x - 5, y + 10, x - 7, y + 3).bezierCurveTo(x - 8, y - 1, x - 3, y - 5, x, y - 11)
      .fill(this.areas.palette[this.brush]).stroke({ width: 1.6, color: 0xffffff });
  }

  progress() { return this.areas.filled.filter(Boolean).length / this.areas.filled.length; }

  hint(t: number) {
    const i = Math.max(0, this.areas.filled.indexOf(false));
    const [a, b, k] = [this.jar(this.areas.zones[i].color), this.stand(this.areas.centres[i]), stroke01(t, 1.9)];
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
  }
}

// ---------------------------------------------------------------- combination

const DIGITS = 10;
const HOLD = 0.45;

/** Bring the digits of the note under the pointer one after another. */
export class CodeStep extends BaseStep {
  private code: number[] = [];
  private found = 0;
  private angle = 0;
  private held = false;
  private still = 0;
  private click = 0;
  private dial = new Container();
  private marks = layer();

  constructor(g: Game, private readonly length: number) { super(g); }

  enter(sub: readonly number[]) {
    const { scene, work } = this.g;
    const rng = createRng(work.seed ^ 0xc0de);
    this.code = [];
    for (let i = 0, last = 0; i < this.length; i++) this.code.push((last = (last + 2 + Math.floor(rng() * 7)) % DIGITS));
    this.found = Math.min(sub[0] ?? 0, this.length);
    this.angle = this.found ? this.target(this.found - 1) : 0;
    this.held = false;
    this.still = 0;
    const back = layer();
    drawTray(back);
    back.circle(0, 14, 61).fill(0x4a5058).circle(0, 14, 57).fill(0x23272c);
    this.dial = new Container();
    const face = layer();
    face.circle(0, 0, 53).fill(0x14171b).circle(0, 0, 30).fill(0xaab1bb).circle(0, 0, 25).fill(0x6e757d);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      face.moveTo(Math.cos(a) * 25, Math.sin(a) * 25).lineTo(Math.cos(a) * 30, Math.sin(a) * 30).stroke({ width: 2, color: 0x4b525a });
    }
    face.circle(0, 0, 10).fill(0xc9d0d8);
    for (let i = 0; i < DIGITS * 5; i++) {
      const a = (i / (DIGITS * 5)) * TAU;
      const r = i % 5 ? 49 : 46;
      face.moveTo(Math.cos(a) * r, Math.sin(a) * r).lineTo(Math.cos(a) * 52, Math.sin(a) * 52).stroke({ width: i % 5 ? 0.9 : 1.7, color: 0xf0ead8 });
    }
    this.dial.addChild(face);
    const digit = (value: number, size: number, fill: number) => {
      const text = new Text({ text: String(value), resolution: 3, style: { fontFamily: SERIF, fontWeight: 'bold', fontSize: 40, fill } });
      text.anchor.set(0.5);
      text.scale.set(size / 40);
      return text;
    };
    for (let i = 0; i < DIGITS; i++) {
      const a = (i / DIGITS) * TAU - Math.PI / 2;
      const text = digit(i, 0.11, 0xf0ead8);
      text.position.set(Math.cos(a) * 0.39, Math.sin(a) * 0.39);
      text.rotation = a + Math.PI / 2;
      this.dial.addChild(text);
    }
    this.dial.y = 0.14;
    this.marks = layer();
    scene.extras.addChild(back, this.dial, this.marks);
    this.code.forEach((d, i) => {
      const text = digit(d, 0.15, 0x3a2413);
      text.position.set(this.noteX(i), -0.7);
      scene.extras.addChild(text);
    });
  }

  save() { return [this.found]; }
  private noteX(i: number) { return (i - (this.length - 1) / 2) * 0.2; }
  /** Dial angle that brings a digit to the top. */
  private target(i: number) { return -(this.code[i] / DIGITS) * TAU; }
  private away() { return this.found < this.length ? wrap(this.target(this.found) - this.angle) : 0; }

  down() { this.held = true; this.g.audio.tap(); }
  up() { this.held = false; }

  drag(x0: number, y0: number, x1: number, y1: number) {
    if (this.held && Math.hypot(x1, y1 - 0.14) > 0.08) this.turn(wrap(Math.atan2(y1 - 0.14, x1) - Math.atan2(y0 - 0.14, x0)));
  }

  auto(dt: number) { this.turn(Math.sign(this.away()) * Math.min(dt * 2.2, Math.abs(this.away()))); }

  private turn(d: number) {
    if (this.found >= this.length) return;
    this.angle += d;
    this.click += Math.abs(d);
    if (this.click < TAU / 50) return;
    this.click = 0;
    // The closer to the digit, the higher the click.
    this.g.audio.ratchet(0.4, 1.5 - Math.min(0.8, Math.abs(this.away()) * 0.5));
  }

  update(dt: number, time: number) {
    this.dial.rotation = this.angle;
    const close = this.found < this.length && Math.abs(this.away()) < 0.1;
    this.still = close ? this.still + dt : 0;
    if (this.still > HOLD) {
      this.still = 0;
      this.angle = this.target(this.found++);
      this.g.audio.clang(this.found / this.length);
      this.g.particles.sparks(12, 0.15, 0, -0.42);
    }
    const g = this.marks.clear();
    g.poly([-5, -53, 5, -53, 0, -42]).fill(close ? 0x7dffa0 : 0xe2483d).stroke({ width: 1, color: 0xffffff });
    if (close) g.arc(0, -48, 9, -Math.PI / 2, -Math.PI / 2 + (this.still / HOLD) * TAU).stroke({ width: 2, color: 0x7dffa0 });
    this.code.forEach((_, i) => {
      const x = this.noteX(i) * ART;
      const now = i === this.found;
      g.roundRect(x - 9, -80, 18, 20, 3).fill(i < this.found ? 0x9fd6a0 : now ? 0xffe9b0 : 0xcbbb9b).stroke({ width: now ? 2 : 1, color: now ? 0xffc766 : 0x6b4a26, alpha: now ? 0.7 + 0.3 * Math.sin(time * 5) : 1 });
    });
  }

  progress() { return this.found / this.length; }
  hint(t: number) {
    const a = Math.PI / 2 + this.away() * (stroke01(t, 2.2) - 0.5);
    return { x: Math.cos(a) * 0.42, y: 0.14 + Math.sin(a) * 0.42 };
  }
}

// ---------------------------------------------------------------- balance

const WEIGHTS = [1, 2, 3, 5, 8];
const weightHome = (i: number): Point => ({ x: (i - 2) * 0.27, y: 0.66 - Math.abs(i - 2) * 0.03 });
const PAN = 0.5;

/** Put weights on the right pan until both sides are equal. */
export class ScaleStep extends BaseStep {
  private round = 0;
  private on: boolean[] = [];
  private tilt = 0;
  private level = 0;
  private held = -1;
  private pointer: Point = { x: 0, y: 0 };
  private moved = 0;
  private rest = 0;
  private view = layer();
  private at: Point[] = [];

  constructor(g: Game, private readonly loads: readonly number[]) { super(g); }

  enter(sub: readonly number[]) {
    this.round = Math.min(sub[0] ?? 0, this.loads.length);
    this.on = WEIGHTS.map((_, i) => !!((sub[1] ?? 0) & (1 << i)));
    this.at = WEIGHTS.map((_, i) => weightHome(i));
    this.held = -1;
    this.level = 0;
    this.view = layer();
    this.g.scene.extras.addChild(this.view);
  }

  save() { return [this.round, this.on.reduce((bits, v, i) => bits | (Number(v) << i), 0)]; }
  private get load() { return this.loads[Math.min(this.round, this.loads.length - 1)]; }
  private sum() { return this.on.reduce((s, v, i) => s + (v ? WEIGHTS[i] : 0), 0); }

  /** Weights that make up the load. */
  private answer() {
    for (let bits = 0; bits < 1 << WEIGHTS.length; bits++) {
      if (WEIGHTS.reduce((s, w, i) => s + (bits & (1 << i) ? w : 0), 0) === this.load) return bits;
    }
    return 0;
  }

  private wrong() { const bits = this.answer(); return this.on.findIndex((v, i) => v !== !!(bits & (1 << i))); }

  private place(i: number): Point {
    if (!this.on[i]) return weightHome(i);
    const row = WEIGHTS.map((_, n) => n).filter((n) => this.on[n]);
    return { x: PAN + (row.indexOf(i) - (row.length - 1) / 2) * 0.12, y: this.panY(1) - 0.075 };
  }

  private panY(side: 1 | -1) { return 0.08 + Math.sin(this.tilt) * PAN * side; }

  down(x: number, y: number, keyboard: boolean) {
    this.pointer = { x, y };
    this.moved = 0;
    if (keyboard) return;
    let best = 0.2;
    // A balanced scale is a solved one: nothing can be taken off any more.
    if (this.level > 0) best = 0;
    this.at.forEach((p, i) => {
      const d = near(p, x, y);
      if (d < best) [this.held, best] = [i, d];
    });
    if (this.held < 0) this.g.audio.tap();
    else this.g.audio.pickup();
  }

  drag(x0: number, y0: number, x: number, y: number) {
    this.pointer = { x, y };
    this.moved += Math.hypot(x - x0, y - y0);
  }

  up() {
    const i = this.held;
    this.held = -1;
    if (i < 0) return;
    // A tap sends a weight over as well.
    this.put(i, this.moved < 0.08 ? !this.on[i] : this.pointer.y < 0.42);
  }

  private put(i: number, on: boolean) {
    if (this.round >= this.loads.length) return;
    this.on[i] = on;
    this.g.audio.clink();
  }

  auto(dt: number) {
    this.rest -= dt;
    const i = this.wrong();
    if (this.rest > 0 || i < 0) return;
    this.rest = 0.5;
    this.put(i, !this.on[i]);
  }

  update(dt: number) {
    const diff = this.round < this.loads.length ? this.sum() - this.load : 0;
    this.tilt += (Math.max(-0.34, Math.min(0.34, diff * 0.045)) - this.tilt) * (1 - Math.exp(-5 * dt));
    this.level = diff === 0 && this.held < 0 && this.round < this.loads.length ? this.level + dt : 0;
    if (this.level > 0.8) {
      this.level = 0;
      this.round++;
      this.g.audio.layerDone();
      this.g.particles.sparks(20, 0.5, 0, -0.2);
      if (this.round < this.loads.length) this.on.fill(false);
    }
    this.at.forEach((p, i) => {
      const goal = i === this.held ? this.pointer : this.place(i);
      const k = i === this.held ? 1 : 1 - Math.exp(-14 * dt);
      p.x += (goal.x - p.x) * k;
      p.y += (goal.y - p.y) * k;
    });
    this.draw();
  }

  private draw() {
    const g = this.view.clear();
    drawTray(g);
    // Stand, dial and beam.
    g.roundRect(-20, 34, 40, 7, 3).fill(0x8a5a2a).poly([-4, 36, 4, 36, 2.5, -46, -2.5, -46]).fill(0xc79a4b);
    g.arc(0, -46, 20, Math.PI * 1.2, Math.PI * 1.8).stroke({ width: 1.5, color: 0xf0e2bd });
    const even = this.level > 0;
    g.moveTo(0, -46).lineTo(Math.sin(this.tilt * 1.7) * 21, -46 - Math.cos(this.tilt * 1.7) * 21).stroke({ width: 2, color: even ? 0x7dffa0 : 0xe2483d });
    const end = (side: number) => [Math.cos(this.tilt) * PAN * ART * side, -46 + Math.sin(this.tilt) * PAN * ART * side] as const;
    g.moveTo(...end(-1)).lineTo(...end(1)).stroke({ width: 5, color: 0x7a4f1c, cap: 'round' });
    g.moveTo(...end(-1)).lineTo(...end(1)).stroke({ width: 3, color: 0xe0b661, cap: 'round' });
    g.circle(0, -46, 5).fill(0xffe08a);
    for (const side of [-1, 1] as const) {
      const [x, y] = end(side);
      const pan = this.panY(side) * ART;
      g.moveTo(x, y).lineTo(x - 19, pan).moveTo(x, y).lineTo(x + 19, pan).stroke({ width: 1, color: 0xd8c08a });
      g.moveTo(x - 24, pan).bezierCurveTo(x - 18, pan + 12, x + 18, pan + 12, x + 24, pan).closePath().fill(0xd0a659).rect(x - 24, pan - 1, 48, 2).fill(0xffe9b0);
    }
    // The load grows with its weight.
    const [lx] = end(-1);
    const s = 9 + this.load * 0.5;
    const base = this.panY(-1) * ART - 1;
    g.roundRect(lx - s, base - s * 1.3, s * 2, s * 1.3, 2).fill(0xb98a58).rect(lx - 2, base - s * 1.3, 4, s * 1.3).fill(0xb3241f);
    WEIGHTS.forEach((w, i) => {
      const { x, y } = this.at[i];
      const r = 5.2 + w * 0.75;
      const [cx, cy] = [x * ART, y * ART + 7 - r];
      g.roundRect(cx - r * 0.35, cy - r * 1.55, r * 0.7, r * 0.8, 1.5).fill(0xf0d28a);
      g.roundRect(cx - r, cy - r, r * 2, r * 2, 2.5).fill(0xb8862f).roundRect(cx - r, cy - r, r * 2, r * 0.6, 2).fill({ color: 0xffe9b0, alpha: 0.6 });
      // Pips show the size of the weight.
      for (let n = 0; n < w; n++) g.circle(cx + ((n % 3) - (Math.min(w, 3) - 1) / 2) * r * 0.5, cy - r * 0.1 + Math.floor(n / 3) * r * 0.4, r * 0.15).fill(0x3a2413);
    });
  }

  progress() { return Math.min(1, (this.round + Math.min(0.9, this.level)) / this.loads.length); }

  hint(t: number) {
    const i = Math.max(0, this.wrong());
    const a = this.at[i] ?? weightHome(i);
    const b = this.on[i] ? weightHome(i) : { x: PAN, y: 0 };
    const k = stroke01(t, 1.9);
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) };
  }
}

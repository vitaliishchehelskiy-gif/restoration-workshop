import { Container, Graphics } from 'pixi.js';
import { PickStep, PumpStep, PuzzleStep, Seams, TraceStep } from './crafts';
import { Plate, TAU, type PartArt } from './parts';
import { createInk, createShape, type Sdf } from './shapes';
import { HoldStep, RubStep, stroke01, WashStep, type Game, type Step } from './steps';
import { FULL, ItemScene, pose, WORK, type Generate, type Point, type Pose, type SceneDeps } from './stage';
import { createRng } from './textures';
import { ART } from './tools';
import { enamel, PAINTS, pickVariant } from './variants';

/** The broken vase: a puzzle of shards joined with gold, painted, fired and filled with flowers. */

const TOP = -0.8;
const BOTTOM = 0.82;
/** Half-width of the vase at a height. */
function profile(y: number): number {
  const knots = [[TOP, 0.27], [-0.68, 0.2], [-0.52, 0.19], [-0.25, 0.42], [0.08, 0.57], [0.4, 0.46], [0.66, 0.27], [0.75, 0.28], [BOTTOM, 0.33]];
  const i = Math.max(1, knots.findIndex(([at]) => at >= y));
  const [[y0, w0], [y1, w1]] = [knots[i - 1], knots[i]];
  const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0)));
  return w0 + (w1 - w0) * t * t * (3 - 2 * t);
}
const SHAPE: Sdf = (x, y) => Math.max((Math.abs(x) - profile(Math.max(TOP, Math.min(BOTTOM, y)))) * 0.85, TOP - y, y - BOTTOM);

function vasePath(): Path2D {
  const path = new Path2D();
  const n = 80;
  const at = (i: number) => TOP + ((BOTTOM - TOP) * i) / n;
  for (let i = 0; i <= n; i++) path.lineTo(profile(at(i)), at(i));
  for (let i = n; i >= 0; i--) path.lineTo(-profile(at(i)), at(i));
  path.closePath();
  return path;
}

const GLAZES = PAINTS.vase!;
const LEAF = [0.1, 0.3, 0.12];

// ---------------------------------------------------------------- shards

/** Seeds of the shards; the first one is the foot that stays on the bench. */
const SEEDS: readonly Point[] = [
  { x: 0, y: 0.66 }, { x: -0.3, y: 0.3 }, { x: 0.28, y: 0.34 }, { x: -0.02, y: 0.06 }, { x: -0.36, y: -0.12 }, { x: 0.36, y: -0.1 }, { x: 0.02, y: -0.56 },
];

/** Straight cuts bend a little, the same way for the shards and for the seams. */
const bend = ({ x, y }: Point): Point => ({ x: x + 0.022 * Math.sin(y * 17 + x * 5), y: y + 0.022 * Math.sin(x * 19 - y * 4) });

interface Shard { path: Path2D; centre: Point }

function breakVase(seed: number) {
  const rng = createRng(seed);
  const seeds = SEEDS.map((s, i) => (i ? { x: s.x + (rng() - 0.5) * 0.1, y: s.y + (rng() - 0.5) * 0.1 } : s));
  const seams: Point[][] = [];
  const shards = seeds.map((a, i): Shard => {
    // Voronoi cell: a big square cut by the bisectors with all other seeds; every edge remembers its neighbour.
    let cell: { p: Point; edge: number }[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ p: { x, y }, edge: -1 }));
    seeds.forEach((b, j) => {
      if (j === i) return;
      const side = (p: Point) => (p.x - (a.x + b.x) / 2) * (b.x - a.x) + (p.y - (a.y + b.y) / 2) * (b.y - a.y);
      const next: typeof cell = [];
      cell.forEach((from, n) => {
        const to = cell[(n + 1) % cell.length];
        const [s0, s1] = [side(from.p), side(to.p)];
        const k = s0 / (s0 - s1);
        const cut = { x: from.p.x + (to.p.x - from.p.x) * k, y: from.p.y + (to.p.y - from.p.y) * k };
        if (s0 <= 0) next.push(from);
        if (s0 <= 0 && s1 > 0) next.push({ p: cut, edge: j });
        if (s0 > 0 && s1 <= 0) next.push({ p: cut, edge: from.edge });
      });
      cell = next;
    });
    const path = new Path2D();
    let [sx, sy, count] = [0, 0, 0];
    cell.forEach(({ p, edge }, n) => {
      const to = cell[(n + 1) % cell.length].p;
      const steps = Math.max(1, Math.round(Math.hypot(to.x - p.x, to.y - p.y) / 0.02));
      const line: Point[] = [];
      for (let k = 0; k <= steps; k++) {
        const q = bend({ x: p.x + ((to.x - p.x) * k) / steps, y: p.y + ((to.y - p.y) * k) / steps });
        path.lineTo(q.x, q.y);
        if (SHAPE(q.x, q.y) < 0) line.push(q);
      }
      if (edge > i && line.length > 4) seams.push(line);
    });
    path.closePath();
    const probe = document.createElement('canvas').getContext('2d')!;
    for (let y = -0.95; y < 0.95; y += 0.05) {
      for (let x = -0.95; x < 0.95; x += 0.05) {
        if (SHAPE(x, y) >= 0 || !probe.isPointInPath(path, x, y)) continue;
        sx += x;
        sy += y;
        count++;
      }
    }
    return { path, centre: count ? { x: sx / count, y: sy / count } : a };
  });
  return { shards, seams };
}

const VASE = vasePath();

function bakeShard({ path, centre }: Shard, half: number): PartArt {
  const p = new Plate(512);
  p.at(0, 0, 0, () => {
    for (const g of [p.color, p.data]) {
      g.scale(1 / half, 1 / half);
      g.translate(-centre.x, -centre.y);
      g.save();
      g.clip(path);
      g.clip(VASE);
    }
    const shade = p.color.createLinearGradient(-0.6, 0, 0.6, 0);
    for (const [at, color] of [[0, '#9aa2ab'], [0.22, '#f4f1ea'], [0.42, '#fffdf8'], [0.75, '#dcd9d4'], [1, '#8d8f98']] as const) shade.addColorStop(at, color);
    p.fill(VASE, { color: shade, h: 0.6 });
    for (const y of [-0.74, 0.72]) {
      const band = new Path2D();
      band.moveTo(-0.6, y);
      band.quadraticCurveTo(0, y + 0.05, 0.6, y);
      p.line(band, 0.014, { color: '#c8c4bc', h: 0.45 });
    }
    const gloss = new Path2D();
    gloss.moveTo(-0.3, -0.24);
    gloss.bezierCurveTo(-0.46, -0.05, -0.46, 0.2, -0.36, 0.36);
    p.line(gloss, 0.045, { color: 'rgba(255,255,255,0.85)', h: 0.62 });
    for (const g of [p.color, p.data]) g.restore();
    // The rough broken edge.
    for (const g of [p.color, p.data]) {
      g.save();
      g.clip(VASE);
      g.clip(path);
    }
    p.line(path, 0.016, { color: '#a89a86', h: 0.42 });
    for (const g of [p.color, p.data]) g.restore();
  });
  return p.art();
}

// ---------------------------------------------------------------- painting

function flower(g: CanvasRenderingContext2D, x: number, y: number, r: number, petals: number) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU - Math.PI / 2;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.42, r * 0.26, a, 0, TAU);
    g.fill();
  }
}

/** Big blossoms and the lace on the neck. */
function drawBlossoms(g: CanvasRenderingContext2D) {
  flower(g, -0.02, 0.1, 0.19, 6);
  flower(g, -0.31, -0.02, 0.12, 5);
  flower(g, 0.29, 0.22, 0.13, 5);
  g.lineWidth = 0.022;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.arc(i * 0.075, -0.6, 0.036, 0, Math.PI);
    g.stroke();
  }
  for (let i = -3; i <= 3; i++) {
    g.beginPath();
    g.arc(i * 0.075, 0.67, 0.022, 0, TAU);
    g.fill();
  }
}

/** Branches and leaves between them. */
function drawLeaves(g: CanvasRenderingContext2D) {
  g.lineWidth = 0.02;
  g.beginPath();
  g.moveTo(-0.24, 0.42);
  g.bezierCurveTo(-0.34, 0.3, -0.36, 0.18, -0.32, 0.12);
  g.moveTo(-0.18, -0.12);
  g.bezierCurveTo(-0.05, -0.26, 0.12, -0.26, 0.24, -0.12);
  g.moveTo(0.02, 0.44);
  g.bezierCurveTo(0.12, 0.44, 0.22, 0.42, 0.27, 0.36);
  g.stroke();
  for (const [x, y, a] of [[-0.35, 0.3, 0.7], [-0.24, 0.32, 2.2], [-0.05, -0.29, -0.5], [0.1, -0.2, 0.6], [0.2, -0.24, 0.9], [0.27, -0.02, 1.4], [0.1, 0.38, -0.5], [0.16, 0.49, 0.5], [-0.1, 0.4, 2.6]] as const) {
    g.beginPath();
    g.ellipse(x, y, 0.062, 0.026, a, 0, TAU);
    g.fill();
  }
}

// ---------------------------------------------------------------- flowers

const BLOOMS = [{ petals: 0xf4a3b5, heart: 0xf0c04a, lean: -0.42 }, { petals: 0xfff4e6, heart: 0xe08a2a, lean: 0.02 }, { petals: 0x8fa8f0, heart: 0xfff0a0, lean: 0.44 }];

function drawBloom(g: Graphics, { petals, heart }: (typeof BLOOMS)[number], open: number) {
  g.clear();
  g.moveTo(0, 48).bezierCurveTo(-4, 24, 3, 8, 0, 0).stroke({ width: 2.6, color: 0x4f8a45, cap: 'round' });
  for (const s of [-1, 1]) g.moveTo(0, 30 - s * 5).quadraticCurveTo(s * 12, 20 - s * 5, s * 14, 10 - s * 5).quadraticCurveTo(s * 2, 14 - s * 5, 0, 30 - s * 5).fill(0x5f9e50);
  const r = 5 + open * 9;
  const spread = 0.3 + open * 0.7;
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + ((i / 9) * TAU - Math.PI) * spread;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    g.moveTo(0, 0).bezierCurveTo(x - y * 0.45, y + x * 0.45, x * 1.5 - y * 0.2, y * 1.5 + x * 0.2, x * 1.55, y * 1.55).bezierCurveTo(x * 1.5 + y * 0.2, y * 1.5 - x * 0.2, x + y * 0.45, y - x * 0.45, 0, 0).fill(petals).stroke({ width: 0.6, color: 0x000000, alpha: 0.2 });
  }
  if (open > 0.4) g.circle(0, 0, 5.4 * open).fill(heart).circle(-1.4, -1.6, 1.6 * open).fill({ color: 0xffffff, alpha: 0.6 });
  else g.ellipse(0, 3, 5, 5).fill(0x5f9e50);
}

/** The vase stands low so that the flowers fit on the pad. */
const LOW = pose(0, 0.36, 0.66);

// ---------------------------------------------------------------- scene

const FLOWERS = ['flower0', 'flower1', 'flower2'];

export class VaseScene extends ItemScene {
  readonly seams: Seams;
  readonly shards: string[];
  private readonly shape = createShape(SHAPE);
  private readonly blossoms = createInk(drawBlossoms);
  private readonly leaves = createInk(drawLeaves);
  private readonly soot: ReturnType<VaseScene['film']>['uniforms'];
  private readonly first: ReturnType<VaseScene['film']>['uniforms'];
  private readonly second: ReturnType<VaseScene['film']>['uniforms'];
  private readonly blooms: Graphics[][] = BLOOMS.map(() => []);
  private readonly butterfly = new Graphics();
  private open = 0;
  private drawnOpen = -1;
  private heat = 0;
  private wantHeat = 0;
  private flowering = false;

  constructor(deps: SceneDeps) {
    super(deps);
    const { shards, seams } = breakVase(deps.work.client < 0 ? 3 : deps.work.seed);
    this.seams = new Seams(seams, 'gold');
    this.shards = shards.slice(1).map((_, i) => `shard${i}`);
    const first = this.film(this.blossoms, 2, enamel(GLAZES[Math.max(0, deps.work.choice)]));
    const second = this.film(this.leaves, 2, [LEAF, [0.42, 0.26, 0.05], [0.1, 0.22, 0.3]][pickVariant(deps.work, 3)]);
    const soot = this.film(this.shape, 1);
    this.first = first.uniforms;
    this.second = second.uniforms;
    this.soot = soot.uniforms;

    const half = 0.5;
    const stems = FLOWERS.map((id, i) => {
      const slot = new Container();
      slot.position.set((i - 1) * 0.1, TOP - 0.28 - (i === 1 ? 0.12 : 0));
      slot.rotation = BLOOMS[i].lean;
      slot.addChild(this.stem(i));
      return this.addSlot(id, slot, { x: slot.position.x + BLOOMS[i].lean * 0.42, y: slot.position.y });
    });
    stems.forEach((s, i) => (s.position.x = this.slotAt[FLOWERS[i]].x));
    const arts = shards.map((s) => bakeShard(s, half));
    this.body.view.addChild(...stems, this.part(arts[0], half, shards[0].centre).mesh);
    shards.slice(1).forEach((s, i) => {
      const id = this.shards[i];
      this.body.view.addChild(this.mount(id, arts[i + 1], half, s.centre));
      this.addLoose(id, this.part(arts[i + 1], half), 0.6);
    });
    this.body.view.addChild(first.mesh, second.mesh, this.seams.view, soot.mesh);
    FLOWERS.forEach((id, i) => {
      const view = new Container();
      view.addChild(this.stem(i));
      this.addLoose(id, view, 0.8);
    });
    this.butterfly.scale.set(1 / ART);
    this.view.addChild(this.butterfly);
  }

  private stem(i: number) {
    const g = new Graphics();
    g.scale.set(1.15 / ART);
    this.blooms[i].push(g);
    return g;
  }

  choose(index: number) {
    this.first.uPaint = new Float32Array(enamel(GLAZES[index]));
    this.first.uAmount = 2;
  }

  fire(level: number, puff: boolean) {
    this.wantHeat = 0.15 + level * 0.85;
    if (puff) this.heat = Math.min(1.35, this.heat + 0.2);
  }

  pour(level: number) { this.open = level; }

  trayPose(id: string, index: number, count: number): Pose {
    if (FLOWERS.includes(id)) return pose([-0.74, 0.74, 0.7][index], [-0.25, -0.35, 0.3][index], 0.8, [-0.2, 0.15, 0.3][index]);
    // Shards lie turned until they come home.
    return { ...super.trayPose(id, index, count), r: count > 3 ? [0.7, -0.8, 0.5, -0.5, 0.9, -0.6][index] : 0 };
  }

  onStand(id: string): Pose {
    if (!FLOWERS.includes(id)) return super.onStand(id);
    const at = this.slotAt[id];
    return pose(LOW.x + at.x * LOW.s, LOW.y + at.y * LOW.s, LOW.s, BLOOMS[FLOWERS.indexOf(id)].lean);
  }

  protected arrange(step: number, _instant: boolean, generate: Generate) {
    const { slots, shards } = this;
    for (const id of shards) slots[id].visible = step > 1;
    for (const id of FLOWERS) slots[id].visible = step > 8;
    this.seams.set(step > 2 ? 'done' : step === 2 ? 'open' : 'none');
    this.first.uAmount = step === 4 ? 1 : step > 4 ? 2 : 0;
    this.second.uAmount = step === 5 ? 1 : step > 5 ? 2 : 0;
    this.soot.uAmount = step === 7 ? 1 : 0;
    this.flowering = step >= 8;
    this.open = 0;
    this.wantHeat = 0;
    if (step === 4) generate('paint', this.blossoms, this.shape);
    if (step === 5) generate('paint', this.leaves, this.shape);
    if (step === 7) generate('haze', this.shape);
    if (step === 0) this.wash([shards[2], shards[5], shards[3]]);
    else this.show(this.body, step === 1 || step === 3 ? WORK : step >= 8 ? LOW : FULL);
    if (step === 1) this.tray(shards);
    if (step === 8) this.tray(FLOWERS);
  }

  finale() {
    super.finale();
    this.open = 1;
    this.flowering = true;
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    this.heat += (this.wantHeat - this.heat) * (1 - Math.exp(-1.8 * dt));
    if (this.heat > 0.02) this.deps.uniforms.uniforms.uFlame = new Float32Array([0, 0.2, this.heat * 1.1, 0.75 * Math.min(1, this.heat)]);
    if (this.open !== this.drawnOpen) {
      this.drawnOpen = this.open;
      this.blooms.forEach((copies, i) => copies.forEach((g) => drawBloom(g, BLOOMS[i], Math.max(0, Math.min(1, this.open * 1.5 - i * 0.25)))));
    }
    if (this.flowering) FLOWERS.forEach((id, i) => (this.slots[id].rotation = BLOOMS[i].lean + Math.sin(time * 1.4 + i) * 0.04));
    this.butterfly.visible = this.running;
    if (!this.running) return;
    this.body.target = { ...LOW, r: Math.sin(time * 0.9) * 0.01 };
    const g = this.butterfly.clear();
    const flap = Math.abs(Math.sin(time * 11));
    for (const s of [-1, 1]) {
      g.ellipse(s * (2 + flap * 5), -3, 1 + flap * 5.5, 7).fill(0xf2a03a).ellipse(s * (2 + flap * 4), 5, 1 + flap * 4, 4.6).fill(0xd9622b);
      g.circle(s * (2 + flap * 7), -4, 0.6 + flap * 1.4).fill(0xfff0c8);
    }
    g.roundRect(-0.9, -7, 1.8, 15, 0.9).fill(0x2a1a12);
    g.position.set(Math.sin(time * 0.7) * 0.62, -0.42 + Math.sin(time * 1.3) * 0.28);
    g.rotation = Math.cos(time * 0.7) * 0.5;
  }
}

export const createVaseSteps = (g: Game<VaseScene>): Step[] => {
  const { shards } = g.scene;
  return [
    new WashStep(g, [shards[2], shards[5], shards[3]]),
    new PuzzleStep(g, shards.map((id) => ({ id, reach: 0.17 }))),
    new TraceStep(g, g.scene.seams, 'gold'),
    new PickStep(g, GLAZES, (i) => g.scene.choose(i)),
    new RubStep(g, ['paint'], 'paint', (t) => ({ x: Math.cos(t * 3) * 0.13, y: 0.1 + Math.sin(t * 3) * 0.13 })),
    new RubStep(g, ['paint'], 'paint', (t) => ({ x: -0.18 + stroke01(t, 2.4) * 0.4, y: -0.12 - Math.sin(stroke01(t, 2.4) * Math.PI) * 0.12 })),
    new PumpStep(g, 14, (level, puff) => g.scene.fire(level, puff)),
    new RubStep(g, ['cloth'], 'haze'),
    new PuzzleStep(g, FLOWERS.map((id) => ({ id, reach: 0.2 }))),
    new HoldStep(g, 3.5, { x: 0, y: LOW.y + TOP * LOW.s }, (level) => g.scene.pour(level)),
  ];
};

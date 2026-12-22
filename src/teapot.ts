import { Container, Graphics } from 'pixi.js';
import { HammerStep, PickStep, polyline, PumpStep, PuzzleStep, Seams, TraceStep } from './crafts';
import { circle, Plate, roundRect, TAU, type PartArt } from './parts';
import type { PlateLook } from './shaders';
import { createInk, createShape, ellipseAt, roundedBox, tube, union, type Sdf } from './shapes';
import { HoldStep, LidStep, RubStep, stroke01, WashStep, type Game, type Step } from './steps';
import { FULL, ItemScene, pose, WORK, type Generate, type Point, type SceneDeps } from './stage';
import { bakeEngraving } from './textures';
import { ART } from './tools';
import { enamel, PAINTS, pickVariant } from './variants';

/** The dented teapot: knock it straight, solder it, paint it and bring it to the boil. */

const ring = (cx: number, cy: number, a: number, b: number, w: number): Sdf => {
  const f = ellipseAt(cx, cy, a, b);
  return (x, y) => (x > 0.2 ? Math.abs(f(x, y)) - w : 9);
};
const BODY = ellipseAt(-0.02, 0.24, 0.58, 0.44);
const SHAPE = union(
  BODY,
  tube(-0.42, 0.32, 0.15, -0.7, 0.02, 0.085), tube(-0.7, 0.02, 0.085, -0.86, -0.2, 0.06),
  ring(0.5, 0.14, 0.34, 0.3, 0.045),
  roundedBox(0.3, 0.05, 0.02, -0.02, 0.7),
  roundedBox(0.27, 0.07, 0.03, -0.02, -0.21),
);
const LID: Point = { x: -0.02, y: -0.4 };
const NECK: Point = { x: -0.02, y: -0.24 };
const GRIP: Point = { x: 0.84, y: 0.14 };
const GAUGE: Point = { x: 0.33, y: 0.26 };
const SPOUT: Point = { x: -0.9, y: -0.28 };
/** On the stove, with room for the fire below. */
const STOVE = pose(0.02, -0.2, 0.8);
const FIRE: Point = { x: 0, y: 0.62 };

const COPPER: PlateLook['rust'] = [[0.05, 0.2, 0.17], [0.28, 0.58, 0.48]];
const METALS: { metal: PlateLook['metal']; inlay: PlateLook['inlay']; rust: PlateLook['rust']; css: readonly [string, string] }[] = [
  { metal: [0.8, 0.43, 0.25], inlay: [0.24, 0.1, 0.05], rust: COPPER, css: ['#c4693c', '#f0a878'] },
  { metal: [0.8, 0.6, 0.28], inlay: [0.24, 0.14, 0.05], rust: COPPER, css: ['#c99a45', '#f0cf83'] },
  { metal: [0.72, 0.75, 0.8], inlay: [0.16, 0.17, 0.21], rust: [[0.05, 0.045, 0.06], [0.27, 0.23, 0.24]], css: ['#aab1bb', '#e6eaf0'] },
];
const GLAZES = PAINTS.teapot!;

// ---------------------------------------------------------------- art

/** Tulips on both sides of a sun. */
function drawOrnament(g: CanvasRenderingContext2D) {
  g.save();
  g.translate(-0.06, 0.27);
  g.lineWidth = 0.026;
  g.beginPath();
  g.arc(0, 0, 0.075, 0, TAU);
  g.fill();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.beginPath();
    g.moveTo(Math.cos(a) * 0.105, Math.sin(a) * 0.105);
    g.lineTo(Math.cos(a) * 0.155, Math.sin(a) * 0.155);
    g.stroke();
  }
  for (const s of [-1, 1]) {
    g.save();
    g.scale(s, 1);
    g.beginPath();
    g.moveTo(0.13, 0.17);
    g.bezierCurveTo(0.2, 0.2, 0.24, 0.1, 0.25, 0.02);
    g.stroke();
    g.beginPath();
    g.moveTo(0.25, 0.03);
    g.bezierCurveTo(0.17, -0.02, 0.18, -0.09, 0.19, -0.14);
    g.lineTo(0.225, -0.09);
    g.lineTo(0.25, -0.16);
    g.lineTo(0.275, -0.09);
    g.lineTo(0.31, -0.14);
    g.bezierCurveTo(0.32, -0.09, 0.33, -0.02, 0.25, 0.03);
    g.fill();
    for (const [x, y, r] of [[0.17, 0.09, -0.7], [0.285, 0.11, 0.8]] as const) {
      g.beginPath();
      g.ellipse(x, y, 0.045, 0.018, r, 0, TAU);
      g.fill();
    }
    g.restore();
  }
  g.restore();
}

function bakeLid([base, light]: readonly [string, string]): PartArt {
  const p = new Plate(512);
  const dome = new Path2D();
  dome.moveTo(-0.92, 0.45);
  dome.bezierCurveTo(-0.8, -0.2, -0.4, -0.34, 0, -0.34);
  dome.bezierCurveTo(0.4, -0.34, 0.8, -0.2, 0.92, 0.45);
  dome.closePath();
  p.fill(dome, { color: base, h: 0.7, metal: 1 });
  p.fill(roundRect(-0.98, 0.4, 1.96, 0.16, 0.07), { color: light, h: 0.85, metal: 1 });
  p.line(roundRect(-0.5, 0, 1, 0.01, 0), 0.03, { color: light, h: 0.8, metal: 1 });
  p.fill(roundRect(-0.09, -0.5, 0.18, 0.2, 0.04), { color: light, h: 0.8, metal: 1 });
  p.fill(circle(0, -0.62, 0.19), { color: '#3a1d10', h: 0.9 });
  p.fill(circle(-0.06, -0.69, 0.06), { color: '#a0694a', h: 0.95 });
  return p.art();
}

function bakeStrainer(): PartArt {
  const p = new Plate(256);
  p.fill(circle(0, 0, 0.8), { color: '#aeb6bd', h: 0.5, metal: 1 });
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y) < 3.4) p.fill(circle(x * 0.2, y * 0.2, 0.05), { color: '#161a1e', h: 0.1 });
  p.line(circle(0, 0, 0.8), 0.14, { color: '#dfe5ea', h: 0.85, metal: 1 });
  p.fill(roundRect(0.78, -0.08, 0.2, 0.16, 0.05), { color: '#dfe5ea', h: 0.7, metal: 1 });
  return p.art();
}

function bakeGrip(): PartArt {
  const p = new Plate(256);
  const body = new Path2D();
  body.moveTo(-0.24, -0.86);
  body.bezierCurveTo(0.3, -0.7, 0.42, -0.3, 0.42, 0);
  body.bezierCurveTo(0.42, 0.3, 0.3, 0.7, -0.24, 0.86);
  body.bezierCurveTo(-0.3, 0.6, -0.12, 0.3, -0.12, 0);
  body.bezierCurveTo(-0.12, -0.3, -0.3, -0.6, -0.24, -0.86);
  body.closePath();
  p.fill(body, { color: '#6b3417', h: 0.8 });
  for (let i = 0; i < 5; i++) {
    const grain = new Path2D();
    grain.moveTo(-0.14 + i * 0.05, -0.7);
    grain.quadraticCurveTo(0.02 + i * 0.09, 0, -0.14 + i * 0.05, 0.7);
    p.line(grain, 0.03, { color: i % 2 ? '#8f4f27' : '#4a210d', h: 0.76 });
  }
  return p.art();
}

function bakeStove(): PartArt {
  const p = new Plate(512);
  p.fill(roundRect(-0.9, -0.1, 1.8, 0.34, 0.1), { color: '#2b2f34', h: 0.6, metal: 0.6 });
  p.fill(roundRect(-0.8, -0.02, 1.6, 0.08, 0.04), { color: '#120c09', h: 0.2 });
  for (const x of [-0.72, 0.6]) p.fill(roundRect(x, 0.2, 0.12, 0.3, 0.03), { color: '#3c4249', h: 0.7, metal: 0.6 });
  for (let i = -3; i <= 3; i++) p.fill(roundRect(i * 0.23 - 0.03, -0.22, 0.06, 0.16, 0.02), { color: '#4b5158', h: 0.75, metal: 0.6 });
  return p.art();
}

// ---------------------------------------------------------------- scene

export class TeapotScene extends ItemScene {
  readonly dents = [
    { x: -0.32, y: 0.08, r: 0.13 }, { x: 0.12, y: 0.0, r: 0.12 }, { x: 0.34, y: 0.42, r: 0.12 }, { x: -0.08, y: 0.52, r: 0.12 }, { x: -0.4, y: 0.38, r: 0.11 },
  ].map((d) => ({ ...d, depth: 1 }));
  readonly cracks = new Seams([
    polyline(-0.56, 0.36, -0.47, 0.3, -0.45, 0.2, -0.36, 0.14, -0.38, 0.04),
    polyline(0.05, 0.66, 0.1, 0.56, 0.02, 0.5, 0.09, 0.42, 0.04, 0.35),
    polyline(0.12, -0.14, 0.2, -0.06, 0.16, 0.02, 0.27, 0.08, 0.28, 0.17),
  ], 'solder');
  private readonly shape = createShape(SHAPE);
  private readonly ornament = createInk(drawOrnament);
  private readonly haze: ReturnType<TeapotScene['film']>['uniforms'];
  private readonly paint: ReturnType<TeapotScene['film']>['uniforms'];
  private readonly gauge = new Graphics();
  private readonly fire = new Graphics();
  private readonly steam = new Graphics();
  private readonly stove = new Container();
  private level = 0;
  private heat = 0;
  private wantHeat = 0;
  private puffs: { x: number; y: number; vx: number; age: number }[] = [];
  private steamDue = 0;
  private crackle = 0;

  constructor(deps: SceneDeps) {
    super(deps);
    const { css, ...metal } = METALS[pickVariant(deps.work, METALS.length)];
    const [lid, strainer, grip] = [bakeLid(css), bakeStrainer(), bakeGrip()];
    const haze = this.film(this.shape, 1);
    const paint = this.film(this.ornament, 2, enamel(GLAZES[Math.max(0, deps.work.choice)]));
    this.haze = haze.uniforms;
    this.paint = paint.uniforms;
    for (const g of [this.gauge, this.fire, this.steam]) g.scale.set(1 / ART);
    this.gauge.position.set(GAUGE.x, GAUGE.y);
    this.fire.position.set(FIRE.x, FIRE.y);
    this.fire.blendMode = 'add';
    this.stove.addChild(this.part(bakeStove(), 0.62, { x: 0, y: 0.72 }).mesh, this.fire);
    const hole = new Graphics().ellipse(0, 0, 24, 6).fill(0x140b06).stroke({ width: 1.6, color: 0xf0c08a });
    hole.scale.set(1 / ART);
    hole.position.set(NECK.x, NECK.y - 0.04);
    this.body.view.addChild(
      this.mount('lid', lid, 0.32, LID),
      this.plate({ engrave: bakeEngraving(drawOrnament), shape: this.shape.source, ...metal }).mesh,
      paint.mesh,
      this.cracks.view,
      haze.mesh,
      this.gauge,
      hole,
      this.mount('strainer', strainer, 0.13, { x: NECK.x, y: NECK.y - 0.04 }),
      this.mount('grip', grip, 0.27, GRIP),
      this.steam,
    );
    // The lid covers the opening.
    this.body.view.addChild(this.slots.lid);
    this.view.addChildAt(this.stove, 0);
    this.addLoose('lid', this.part(lid, 0.32), 0.7);
    this.addLoose('strainer', this.part(strainer, 0.13), 1.3);
    this.addLoose('grip', this.part(grip, 0.27), 0.8);
  }

  choose(index: number) {
    this.paint.uPaint = new Float32Array(enamel(GLAZES[index]));
    this.paint.uAmount = 2;
  }

  pour(level: number) { this.level = level; }

  blow(level: number, puff: boolean) {
    this.wantHeat = 0.12 + level * 0.88;
    if (puff) this.heat = Math.min(1.3, this.heat + 0.25);
  }

  protected arrange(step: number, instant: boolean, generate: Generate) {
    const { slots } = this;
    slots.lid.visible = step <= 1 || step === 10;
    slots.strainer.visible = slots.grip.visible = step >= 9;
    this.dents.forEach((d) => (d.depth = step <= 2 ? 1 : 0));
    this.cracks.set(step > 3 ? 'done' : step >= 2 ? 'open' : 'none');
    this.plates.forEach((l) => (l.uniforms.uLayers = step === 0 ? 1 : 0));
    this.haze.uAmount = step === 5 ? 1 : 0;
    this.paint.uAmount = step === 7 ? 1 : step > 7 ? 2 : 0;
    this.shine = step > 5 ? 1 : 0;
    this.level = step > 9 ? 1 : 0;
    this.stove.visible = step === 10;
    this.wantHeat = 0;
    if (instant || step !== 10) this.heat = 0;
    if (step === 0) generate('crust', this.shape);
    if (step === 5) generate('haze', this.shape);
    if (step === 7) generate('paint', this.ornament, this.shape);
    if (step === 4) this.wash(['strainer', 'lid', 'grip']);
    else this.show(this.body, step === 6 || step === 8 ? WORK : step === 10 ? STOVE : FULL);
    if (step === 8) this.tray(['strainer', 'lid', 'grip']);
    if (step === 9) slots.lid.visible = false;
  }

  finale() {
    super.finale();
    this.wantHeat = 1;
    this.level = 1;
    this.stove.visible = true;
    this.body.to(STOVE, 5);
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    this.heat += (this.wantHeat - this.heat) * (1 - Math.exp(-1.6 * dt));
    this.drawGauge(time);
    this.drawFire(time);
    this.drawSteam(dt, time);
    if (this.heat < 0.05) return;
    this.deps.uniforms.uniforms.uFlame = new Float32Array([FIRE.x, FIRE.y, this.heat * (0.95 + 0.07 * Math.sin(time * 13)), 0.5 * Math.min(1, this.heat)]);
    this.crackle -= dt;
    if (this.crackle < 0) {
      this.crackle = 0.12 + Math.random() * 0.6;
      this.deps.audio.crackle();
    }
    if (!this.running) return;
    // Boiling: the lid rattles.
    const jump = Math.max(0, Math.sin(time * 19)) * Math.max(0, Math.sin(time * 2.3));
    this.slots.lid.position.y = LID.y - jump * 0.03;
    this.slots.lid.rotation = Math.sin(time * 23) * 0.03 * Math.min(1, jump * 3);
  }

  private drawGauge(time: number) {
    const g = this.gauge.clear();
    g.roundRect(-5, -15, 10, 30, 5).fill(0x1c120a);
    if (this.level > 0.01) {
      const top = 12 - 25 * this.level;
      g.moveTo(-3.6, 12.5);
      for (let x = -3.6; x <= 3.7; x += 1.2) g.lineTo(x, top + Math.sin(time * (3 + this.heat * 9) + x) * (0.4 + this.heat * 0.5));
      g.lineTo(3.6, 12.5).closePath().fill(0x5fb4d8);
      if (this.heat > 0.3) for (let i = 0; i < 4; i++) g.circle(Math.sin(i * 2.4) * 2, 12 - ((time * 14 + i * 7) % 25) * this.level, 0.9).fill({ color: 0xffffff, alpha: 0.7 });
    }
    g.roundRect(-3.2, -12, 1.8, 20, 0.9).fill({ color: 0xffffff, alpha: 0.35 });
    g.roundRect(-5, -15, 10, 30, 5).stroke({ width: 1.8, color: 0xe0b661 });
  }

  private drawFire(time: number) {
    const g = this.fire.clear();
    if (this.heat < 0.03) return;
    for (let i = -4; i <= 4; i++) {
      const h = this.heat * (17 + 6 * Math.sin(time * 9 + i * 2.1)) * (1 - Math.abs(i) * 0.09);
      const x = i * 8.5;
      const lean = Math.sin(time * 7 + i) * 2;
      for (const [w, k, color] of [[5.5, 1, 0xff6a14], [3.8, 0.72, 0xffb03a], [2, 0.42, 0xfff0b8]] as const) {
        g.moveTo(x - w, 0).bezierCurveTo(x - w, -h * k * 0.5, x + lean * 0.4, -h * k * 0.6, x + lean, -h * k).bezierCurveTo(x + w * 0.8, -h * k * 0.5, x + w, -h * k * 0.3, x + w, 0).closePath().fill({ color, alpha: 0.8 });
      }
    }
  }

  private drawSteam(dt: number, time: number) {
    const strength = Math.max(0, this.heat - 0.45) * (this.slots.lid.visible ? 1 : 0);
    this.steamDue += dt * strength * (this.running ? 22 : 12);
    while (this.steamDue > 1) {
      this.steamDue--;
      this.puffs.push({ x: SPOUT.x + (Math.random() - 0.5) * 0.03, y: SPOUT.y, vx: -0.12 + Math.random() * 0.1, age: 0 });
    }
    const g = this.steam.clear();
    for (const p of this.puffs) {
      p.age += dt;
      const x = p.x + p.vx * p.age * 2 + Math.sin(time * 2 + p.vx * 40) * 0.03 * p.age;
      const y = p.y - p.age * 0.42;
      g.circle(x * ART, y * ART, 3.5 + p.age * 9).fill({ color: 0xffffff, alpha: Math.max(0, 0.22 * (1 - p.age / 1.6)) });
    }
    this.puffs = this.puffs.filter((p) => p.age < 1.6);
  }
}

export const createTeapotSteps = (g: Game<TeapotScene>): Step[] => [
  new RubStep(g, ['brush', 'scraper'], 'mud', (t) => ({ x: Math.sin(t * 3.2) * 0.38, y: 0.25 + Math.sin(t * 6.4) * 0.12 })),
  new LidStep(g),
  new HammerStep(g),
  new TraceStep(g, g.scene.cracks, 'solder'),
  new WashStep(g, ['strainer', 'lid', 'grip']),
  new RubStep(g, ['polish'], 'haze', (t) => ({ x: Math.cos(t * 5) * 0.28, y: 0.25 + Math.sin(t * 5) * 0.2 })),
  new PickStep(g, GLAZES, (i) => g.scene.choose(i)),
  new RubStep(g, ['paint'], 'paint', (t) => ({ x: -0.32 + stroke01(t, 2.4) * 0.52, y: 0.3 + Math.sin(stroke01(t, 2.4) * Math.PI) * 0.12 })),
  new PuzzleStep(g, [{ id: 'strainer' }, { id: 'lid' }, { id: 'grip' }]),
  new HoldStep(g, 3, { x: NECK.x, y: NECK.y - 0.1 }, (level) => g.scene.pour(level)),
  new PumpStep(g, 14, (level, puff) => g.scene.blow(level, puff)),
];

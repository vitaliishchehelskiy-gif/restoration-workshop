import { Container, Graphics } from 'pixi.js';
import { PAINTS, pickVariant, type Tones } from './variants';
import { PickStep, polyline, PuzzleStep, Seams, TraceStep, zigzag } from './crafts';
import { circle, Plate, roundRect, TAU, type PartArt } from './parts';
import { contour, contourPath, createShape, ellipseAt, FORMS, union } from './shapes';
import { HoldStep, LidStep, RubStep, WashStep, type Game, type Step } from './steps';
import { FULL, ItemScene, pose, WORK, type Generate, type Point, type SceneDeps } from './stage';
import { createRng } from './textures';
import { ART } from './tools';

/** The old teddy bear: soft, torn and one ear short. */

const HEAD: Point = { x: 0, y: -0.38 };
const EAR_L: Point = { x: -0.27, y: -0.68 };
const EAR_R: Point = { x: 0.27, y: -0.68 };
const SHOULDER: Point = { x: 0.32, y: 0.04 };
const EYES: readonly Point[] = [{ x: -0.125, y: -0.45 }, { x: 0.125, y: -0.45 }];
const NECK: Point = { x: 0, y: -0.05 };
const BELLY: Point = { x: 0, y: 0.33 };
const HEART: Point = { x: -0.25, y: 0.33 };
const HEART_HALF = 0.13;

const SHAPE = union(
  ellipseAt(0, -0.38, 0.35, 0.31), ellipseAt(-0.27, -0.68, 0.14, 0.14), ellipseAt(0, 0.3, 0.42, 0.43),
  ellipseAt(-0.44, 0.24, 0.17, 0.29), ellipseAt(0.44, 0.24, 0.17, 0.29), ellipseAt(-0.32, 0.72, 0.22, 0.2), ellipseAt(0.32, 0.72, 0.22, 0.2),
);

/** Dark, base and light tone of the fur, then the tone of the muzzle. */
const FURS: Tones[] = [
  ['#6f431f', '#a8692f', '#d49a58', '#ecd3a4'],
  ['#5b5f68', '#8d929c', '#c2c6cd', '#ecebe6'],
  ['#4a2a1a', '#6e4226', '#9c6a42', '#d9b88c'],
  ['#a07c45', '#d9b576', '#f6dfae', '#fff4d8'],
  ['#8c4a55', '#c47e88', '#ecb4b8', '#fbe6e0'],
];
const BOWS = PAINTS.bear!;

// ---------------------------------------------------------------- art

/** A furry ellipse: shaded base and a coat of short hairs that also fray the outline. */
function lobe(p: Plate, rng: () => number, cx: number, cy: number, rx: number, ry: number, [dark, base, light]: readonly string[], length = 0.045) {
  const body = new Path2D();
  body.ellipse(cx, cy, rx, ry, 0, 0, TAU);
  const shade = p.color.createRadialGradient(cx - rx * 0.35, cy - ry * 0.45, 0, cx, cy, Math.max(rx, ry) * 1.05);
  shade.addColorStop(0, light);
  shade.addColorStop(0.5, base);
  shade.addColorStop(1, dark);
  p.fill(body, { color: shade, h: 0.5 });
  const count = Math.round((rx * ry * 18) / (length * length));
  const layers = [[dark, 0.34], [base, 0.55], [light, 0.72]] as const;
  const hairs = layers.map(() => new Path2D());
  for (let i = 0; i < count; i++) {
    const a = rng() * TAU;
    const r = Math.sqrt(rng());
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    const lit = -x * 0.3 - y * 0.45 + 0.5 + (rng() - 0.5) * 0.9;
    const path = hairs[lit > 0.75 ? 2 : lit > 0.3 ? 1 : 0];
    const lean = a + (rng() - 0.5) * 1.1;
    const l = length * (0.5 + rng() * 0.7);
    path.moveTo(cx + x * rx, cy + y * ry);
    path.lineTo(cx + x * rx + Math.cos(lean) * l, cy + y * ry + Math.sin(lean) * l + l * 0.4);
  }
  layers.forEach(([color, h], i) => p.line(hairs[i], length * 0.18, { color, h }));
}

function bakeBody(fur: Tones): PartArt {
  const p = new Plate(1024);
  const rng = createRng(5);
  const cream = [fur[2], fur[3], '#fffaf0'];
  const inner = [fur[0], fur[1], fur[3]];
  lobe(p, rng, EAR_L.x, EAR_L.y, 0.14, 0.14, fur);
  lobe(p, rng, EAR_L.x + 0.01, EAR_L.y + 0.02, 0.075, 0.075, inner, 0.025);
  lobe(p, rng, -0.44, 0.24, 0.15, 0.28, fur);
  lobe(p, rng, 0, 0.3, 0.4, 0.42, fur);
  lobe(p, rng, 0, 0.36, 0.25, 0.27, cream, 0.03);
  for (const x of [-0.32, 0.32]) {
    lobe(p, rng, x, 0.72, 0.21, 0.19, fur);
    lobe(p, rng, x, 0.74, 0.12, 0.11, cream, 0.025);
  }
  lobe(p, rng, HEAD.x, HEAD.y, 0.34, 0.3, fur);
  lobe(p, rng, 0, -0.29, 0.16, 0.125, cream, 0.028);
  const nose = new Path2D();
  nose.ellipse(0, -0.345, 0.05, 0.035, 0, 0, TAU);
  p.fill(nose, { color: '#22150f', h: 0.85 });
  p.fill(circle(-0.015, -0.357, 0.011), { color: '#a08d80', h: 0.88 });
  const mouth = new Path2D();
  mouth.moveTo(0, -0.31);
  mouth.lineTo(0, -0.27);
  mouth.moveTo(-0.065, -0.265);
  mouth.quadraticCurveTo(-0.03, -0.225, 0, -0.27);
  mouth.quadraticCurveTo(0.03, -0.225, 0.065, -0.265);
  p.line(mouth, 0.012, { color: '#3b2416', h: 0.3 });
  return p.art();
}

function bakeLimb(fur: Tones, ear: boolean): PartArt {
  const p = new Plate(512);
  const rng = createRng(9);
  if (ear) {
    lobe(p, rng, 0, 0, 0.8, 0.8, fur, 0.2);
    lobe(p, rng, -0.05, 0.1, 0.45, 0.45, [fur[0], fur[1], fur[3]], 0.12);
  } else {
    lobe(p, rng, 0, 0, 0.44, 0.84, fur, 0.13);
    lobe(p, rng, 0.02, 0.56, 0.24, 0.2, [fur[2], fur[3], '#fffaf0'], 0.07);
  }
  return p.art();
}

function bakeEye(): PartArt {
  const p = new Plate(128);
  p.fill(circle(0, 0, 0.88), { color: '#1d120c', h: 0.7 });
  p.line(circle(0, 0, 0.72), 0.12, { color: '#4a3020', h: 0.9 });
  for (const [x, y] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) p.fill(circle(x, y, 0.1), { color: '#8a6a4a', h: 0.3 });
  p.fill(circle(-0.35, -0.4, 0.16), { color: '#ffffff', h: 0.95 });
  return p.art();
}

function bakeBell(): PartArt {
  const p = new Plate(256);
  p.line(circle(0, -0.7, 0.16), 0.1, { color: '#d9a94e', h: 0.6, metal: 1 });
  p.fill(circle(0, 0.05, 0.66), { color: '#e3b04a', h: 0.8, metal: 1, lathe: 1 });
  p.fill(roundRect(-0.64, 0, 1.28, 0.12, 0.05), { color: '#f6d98a', h: 0.95, metal: 1 });
  p.fill(circle(0, 0.36, 0.1), { color: '#2b1a08', h: 0.1 });
  p.fill(roundRect(-0.035, 0.36, 0.07, 0.32, 0.03), { color: '#2b1a08', h: 0.1 });
  return p.art();
}

/** Crude checkered patch that someone once glued over the hole. */
function bakePatch(): PartArt {
  const p = new Plate(256);
  p.fill(roundRect(-0.8, -0.85, 1.6, 1.7, 0.12), { color: '#68705a', h: 0.6 });
  for (let i = -3; i <= 3; i++) {
    p.fill(roundRect(i * 0.24 - 0.04, -0.83, 0.08, 1.66, 0.02), { color: '#8c9478', h: 0.65 });
    p.fill(roundRect(-0.78, i * 0.24 - 0.04, 1.56, 0.08, 0.02), { color: '#4b523f', h: 0.62 });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const s = 0.82 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    p.at(Math.cos(a) * s, Math.sin(a) * s, a + 0.3, () => p.fill(roundRect(-0.14, -0.03, 0.28, 0.06, 0.02), { color: '#1d1712', h: 0.8 }));
  }
  return p.art();
}

function bakeCotton(seed: number): PartArt {
  const p = new Plate(256);
  const rng = createRng(seed);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    lobe(p, rng, Math.cos(a) * 0.4, Math.sin(a) * 0.36, 0.42, 0.4, ['#cfc9bd', '#efeae0', '#ffffff'], 0.12);
  }
  lobe(p, rng, 0, 0, 0.5, 0.45, ['#e4ded2', '#f8f5ee', '#ffffff'], 0.12);
  return p.art();
}

function bakeHeart(): PartArt {
  const p = new Plate(256);
  p.fill(contourPath(FORMS.heart, 0), { color: '#c4303a', h: 0.7 });
  for (let i = -8; i <= 8; i++) {
    const weave = new Path2D();
    weave.moveTo(i * 0.1 - 0.5, -0.8);
    weave.lineTo(i * 0.1 + 0.5, 0.8);
    for (const g of [p.color, p.data]) {
      g.save();
      g.clip(contourPath(FORMS.heart, 0.03));
    }
    p.line(weave, 0.025, { color: '#dd5a5e', h: 0.76 });
    for (const g of [p.color, p.data]) g.restore();
  }
  return p.art();
}

function drawBow(g: Graphics, color: number) {
  g.clear();
  for (const s of [-1, 1]) {
    g.moveTo(0, 0).lineTo(s * 8, 15).lineTo(s * 12, 11).lineTo(s * 15, 13).lineTo(s * 4, -1).closePath().fill(color).stroke({ width: 1, color: 0x000000, alpha: 0.35 });
    g.moveTo(0, 0).bezierCurveTo(s * 8, -13, s * 24, -13, s * 22, 0).bezierCurveTo(s * 24, 11, s * 8, 10, 0, 0).fill(color).stroke({ width: 1, color: 0x000000, alpha: 0.35 });
    g.moveTo(s * 5, -1).bezierCurveTo(s * 10, -7, s * 17, -7, s * 18, -3).stroke({ width: 1.6, color: 0xffffff, alpha: 0.4, cap: 'round' });
    g.moveTo(s * 5, 2).lineTo(s * 13, 4).stroke({ width: 1.2, color: 0x000000, alpha: 0.3, cap: 'round' });
  }
  g.roundRect(-5, -5, 10, 10, 4).fill(color).stroke({ width: 1, color: 0x000000, alpha: 0.4 });
}

// ---------------------------------------------------------------- scene

const seam = (points: readonly Point[], count: number, width: number) => zigzag(points, count, width);
const heartLine = contour(FORMS.heart, 0.06, 160).map(([x, y]) => ({ x: HEART.x + x * HEART_HALF, y: HEART.y + y * HEART_HALF }));

export class BearScene extends ItemScene {
  readonly belly = new Seams([seam(polyline(0, 0.1, 0, 0.56), 9, 0.055)], 'thread', 0x6b2a1a);
  readonly ear = new Seams([seam(polyline(0.17, -0.63, 0.2, -0.57, 0.27, -0.545, 0.34, -0.54), 6, 0.035)], 'thread', 0x6b2a1a);
  readonly heart = new Seams([[...heartLine, heartLine[0]]], 'thread', 0xffe2a6);
  private readonly shape = createShape(SHAPE);
  private readonly dust: ReturnType<BearScene['film']>['uniforms'];
  private readonly haze: ReturnType<BearScene['film']>['uniforms'];
  private readonly hole = new Graphics();
  private readonly bow = new Graphics();
  private readonly glow = new Graphics();
  private warmth = 0;
  private beat = 0;
  private blink = 0;

  constructor(deps: SceneDeps) {
    super(deps);
    const fur = FURS[pickVariant(deps.work, FURS.length)];
    const [earArt, eyeArt, bellArt, patchArt, heartArt] = [bakeLimb(fur, true), bakeEye(), bakeBell(), bakePatch(), bakeHeart()];
    const cotton = [1, 2, 3].map(bakeCotton);
    const dust = this.film(this.shape, 0);
    const haze = this.film(this.shape, 1);
    this.dust = dust.uniforms;
    this.haze = haze.uniforms;
    this.hole.scale.set(1 / ART);
    this.hole.position.set(BELLY.x, BELLY.y);
    this.hole.ellipse(0, 0, 8.5, 22).fill(0x1c0f08).ellipse(1, 1, 5.5, 18).fill(0x3a2216);
    for (let i = 0; i < 9; i++) this.hole.moveTo(i % 2 ? 7 : -7, -18 + i * 4.5).lineTo(i % 2 ? 11 : -11, -16 + i * 4.5);
    this.hole.stroke({ width: 1, color: 0xe8dcc0, alpha: 0.8 });
    drawBow(this.bow, BOWS[Math.max(0, deps.work.choice)]);
    this.bow.scale.set(1.05 / ART);
    this.glow.scale.set(1 / ART);
    this.glow.position.set(HEART.x, HEART.y);
    for (const [r, a] of [[30, 0.06], [22, 0.1], [15, 0.16]]) this.glow.circle(0, 0, r).fill({ color: 0xff7a5a, alpha: a });
    this.glow.blendMode = 'add';

    // The right arm turns around the shoulder.
    const arm = new Container();
    arm.position.set(SHOULDER.x, SHOULDER.y);
    arm.addChild(this.part(bakeLimb(fur, false), 0.33, { x: 0.12, y: 0.2 }).mesh);
    const bow = new Container();
    bow.position.set(NECK.x, NECK.y);
    bow.addChild(this.bow);
    this.body.view.addChild(
      this.mount('earR', earArt, 0.17, EAR_R),
      this.part(bakeBody(fur), 1).mesh,
      this.addSlot('arm', arm, SHOULDER),
      this.hole,
      ...cotton.map((art, i) => this.mount(`cotton${i}`, art, 0.1, { x: BELLY.x, y: BELLY.y + (i - 1) * 0.1 })),
      this.belly.view,
      this.mount('patch', patchArt, 0.24, BELLY),
      this.mount('heart', heartArt, HEART_HALF, HEART),
      this.glow,
      this.heart.view,
      this.ear.view,
      this.mount('eyeL', eyeArt, 0.055, EYES[0]),
      this.mount('eyeR', eyeArt, 0.055, EYES[1]),
      this.addSlot('bow', bow, NECK),
      this.mount('bell', bellArt, 0.09, { x: NECK.x, y: NECK.y + 0.1 }),
      dust.mesh,
      haze.mesh,
    );
    this.addLoose('patch', this.part(patchArt, 0.24), 0.8);
    cotton.forEach((art, i) => this.addLoose(`cotton${i}`, this.part(art, 0.17), 1.05));
    this.addLoose('eyeL', this.part(eyeArt, 0.055), 1.9);
    this.addLoose('eyeR', this.part(eyeArt, 0.055), 1.9);
    this.addLoose('bell', this.part(bellArt, 0.09), 1.9);
    this.addLoose('earR', this.part(earArt, 0.17), 0.95);
    this.addLoose('heart', this.part(heartArt, HEART_HALF), 1.3);
  }

  choose(index: number) {
    drawBow(this.bow, BOWS[index]);
    this.slots.bow.visible = true;
  }

  warm(level: number) { this.warmth = level; }

  protected arrange(step: number, _instant: boolean, generate: Generate) {
    const { slots } = this;
    slots.patch.visible = step <= 1;
    for (let i = 0; i < 3; i++) slots[`cotton${i}`].visible = step === 3;
    for (const id of ['eyeL', 'eyeR', 'earR', 'heart', 'bell']) slots[id].visible = step > 6;
    slots.bow.visible = step > 5;
    slots.arm.rotation = 0;
    this.belly.set(step > 3 ? 'done' : 'none');
    this.ear.set(step > 7 ? 'done' : 'none');
    this.heart.set(step > 8 ? 'done' : 'none');
    this.warmth = 0;
    this.dust.uAmount = step === 0 ? 1 : 0;
    this.haze.uAmount = step === 9 ? 1 : 0;
    if (step === 0) generate('mud', this.shape);
    if (step === 9) generate('haze', this.shape);
    this.show(this.body, step === 2 || step === 5 || step === 6 ? WORK : FULL);
    if (step === 4) {
      this.wash(['eyeL', 'bell', 'eyeR']);
      this.body.to(pose(0, -2.4, 0.9, 0, 0));
    }
    if (step === 2) this.tray(['cotton0', 'cotton1', 'cotton2']);
    if (step === 6) this.tray(['eyeL', 'earR', 'bell', 'heart', 'eyeR']);
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    const closed = this.belly.progress();
    this.hole.visible = closed < 1 && !this.slots.patch.visible;
    this.hole.scale.x = (1 - closed * 0.9) / ART;
    this.beat += dt;
    const alive = this.running || this.warmth > 0;
    if (alive && this.beat > (this.running ? 1.6 : 1.15 - this.warmth * 0.35)) {
      this.beat = 0;
      this.deps.audio.heartbeat();
    }
    const pulse = alive ? Math.exp(-this.beat * 5) : 0;
    this.glow.alpha = alive ? 0.35 + 0.65 * pulse : 0;
    this.slots.heart.scale.set(1 + pulse * 0.14);
    if (!this.running) return;
    // Awake: it breathes, blinks, and waves with one paw.
    this.blink = (this.blink + dt) % 3.4;
    const lid = this.blink < 0.16 ? 0.12 : 1;
    this.slots.eyeL.scale.y = this.slots.eyeR.scale.y = lid;
    this.slots.earR.rotation = Math.sin(time * 5) * 0.1;
    const want = -2.35 + Math.sin(time * 6.5) * 0.32;
    this.slots.arm.rotation += (want - this.slots.arm.rotation) * (1 - Math.exp(-5 * dt));
    this.body.target = { ...FULL, r: Math.sin(time * 1.6) * 0.035, s: 1 + Math.sin(time * 2.4) * 0.008 };
  }
}

export const createBearSteps = (g: Game<BearScene>): Step[] => [
  new RubStep(g, ['brush'], 'mud'),
  new LidStep(g, 'patch'),
  new PuzzleStep(g, [0, 1, 2].map((i) => ({ id: `cotton${i}`, reach: 0.2 }))),
  new TraceStep(g, g.scene.belly, 'thread'),
  new WashStep(g, ['eyeL', 'bell', 'eyeR']),
  new PickStep(g, BOWS, (i) => g.scene.choose(i)),
  new PuzzleStep(g, ['eyeL', 'earR', 'bell', 'heart', 'eyeR'].map((id) => ({ id, reach: 0.13, kind: id.startsWith('eye') ? 'eye' : undefined }))),
  new TraceStep(g, g.scene.ear, 'thread'),
  new TraceStep(g, g.scene.heart, 'thread'),
  new RubStep(g, ['brush'], 'haze'),
  new HoldStep(g, 4, HEART, (level) => g.scene.warm(level), true),
];

import { Graphics } from 'pixi.js';
import { bakeKey, circle, Plate, roundRect, TAU, type PartArt } from './parts';
import { createInk, createShape, disc, roundedBox, union } from './shapes';
import { HoldStep, LidStep, PlaceStep, ReplaceStep, RubStep, stroke01, WashStep, WindStep, type Game, type Step } from './steps';
import { FULL, ItemScene, pose, WORK, type Generate, type Point, type SceneDeps } from './stage';
import { bakeEngraving } from './textures';
import { ART } from './tools';
import { metalOf } from './variants';

/** The lantern: seen from the front, lying on the pad. Lighting it lights the whole workshop. */

const FRAME = union(
  roundedBox(0.56, 0.14, 0.05, 0, 0.72),
  roundedBox(0.4, 0.14, 0.09, 0, 0.47),
  roundedBox(0.032, 0.5, 0.03, -0.5, 0.12),
  roundedBox(0.032, 0.5, 0.03, 0.5, 0.12),
  roundedBox(0.54, 0.045, 0.03, 0, -0.41),
  (x, y) => disc(0.09)(x - 0.3, y - 0.3),
);
const CAP: Point = { x: 0, y: -0.6 };
const HANDLE: Point = { x: 0, y: -0.62 };
const GLASS: Point = { x: 0, y: -0.03 };
const GLASS_HALF = 0.42;
const WICK: Point = { x: 0, y: 0.2 };
const FLAME: Point = { x: 0, y: 0.03 };
const KNOB: Point = { x: 0.3, y: 0.3 };
const TANK: Point = { x: 0, y: 0.47 };

// ---------------------------------------------------------------- art

/** Sun rays and drops along the base. */
function drawOrnament(g: CanvasRenderingContext2D) {
  g.lineWidth = 0.03;
  for (let i = -2; i <= 2; i++) {
    g.beginPath();
    g.arc(i * 0.21, 0.76, 0.075, Math.PI, 0);
    g.stroke();
    g.beginPath();
    g.ellipse(i * 0.21, 0.745, 0.025, 0.036, 0, 0, TAU);
    g.fill();
  }
  for (let i = -2; i < 2; i++) {
    g.beginPath();
    g.ellipse(i * 0.21 + 0.105, 0.665, 0.02, 0.032, 0, 0, TAU);
    g.fill();
  }
  g.lineWidth = 0.022;
  g.beginPath();
  g.moveTo(-0.5, 0.8);
  g.lineTo(0.5, 0.8);
  g.stroke();
}

function chimney(broken: boolean): Path2D {
  const path = new Path2D();
  path.moveTo(-0.42, 0.86);
  path.bezierCurveTo(-0.46, 0.6, -0.86, 0.5, -0.84, 0.05);
  if (broken) {
    // The upper half is gone, only sharp edges are left.
    for (const [x, y] of [[-0.8, -0.2], [-0.6, 0.02], [-0.44, -0.42], [-0.2, -0.05], [0.05, -0.3], [0.2, 0.1], [0.5, -0.5], [0.62, -0.1], [0.82, -0.22]]) path.lineTo(x, y);
    path.lineTo(0.84, 0.05);
  } else {
    path.bezierCurveTo(-0.82, -0.4, -0.42, -0.45, -0.4, -0.88);
    path.lineTo(0.4, -0.88);
    path.bezierCurveTo(0.42, -0.45, 0.82, -0.4, 0.84, 0.05);
  }
  path.bezierCurveTo(0.86, 0.5, 0.46, 0.6, 0.42, 0.86);
  path.closePath();
  return path;
}

function bakeChimney(broken: boolean): PartArt {
  const p = new Plate(512);
  const body = chimney(broken);
  if (broken) {
    p.fill(body, { color: 'rgba(38,32,26,0.72)', h: 0.55 });
    p.line(body, 0.03, { color: 'rgba(150,160,160,0.75)', h: 0.8 });
    const cracks = new Path2D();
    for (const [x0, y0, x1, y1] of [[-0.44, -0.4, -0.3, 0.5], [0.2, 0.1, 0.05, 0.55], [0.5, -0.48, 0.42, 0.35], [-0.3, 0.2, -0.65, 0.35]]) {
      cracks.moveTo(x0, y0);
      cracks.lineTo((x0 + x1) / 2 + 0.05, (y0 + y1) / 2);
      cracks.lineTo(x1, y1);
    }
    p.line(cracks, 0.014, { color: 'rgba(210,220,220,0.8)', h: 0.4 });
    return p.art();
  }
  p.fill(body, { color: 'rgba(205,228,238,0.13)', h: 0.55 });
  p.line(body, 0.03, { color: 'rgba(228,240,246,0.7)', h: 0.8 });
  const glare = new Path2D();
  glare.moveTo(-0.66, 0.2);
  glare.bezierCurveTo(-0.7, -0.2, -0.36, -0.35, -0.3, -0.76);
  glare.bezierCurveTo(-0.24, -0.4, -0.52, -0.2, -0.54, 0.22);
  glare.closePath();
  p.fill(glare, { color: 'rgba(255,255,255,0.38)', h: 0.56 });
  return p.art();
}

function bakeCap(): PartArt {
  const p = new Plate(512);
  const dome = new Path2D();
  dome.moveTo(-0.95, 0.55);
  dome.bezierCurveTo(-0.7, 0.2, -0.6, -0.5, -0.2, -0.62);
  dome.lineTo(0.2, -0.62);
  dome.bezierCurveTo(0.6, -0.5, 0.7, 0.2, 0.95, 0.55);
  dome.closePath();
  const look = { color: '#b8733a', h: 0.7, metal: 1 };
  p.fill(roundRect(-0.12, -0.82, 0.24, 0.26, 0.06), { color: '#d9a05a', h: 0.8, metal: 1 });
  p.fill(dome, look);
  p.fill(roundRect(-0.98, 0.5, 1.96, 0.16, 0.06), { color: '#d9a05a', h: 0.85, metal: 1 });
  for (let i = -2; i <= 2; i++) p.fill(circle(i * 0.24, 0.18 - Math.abs(i) * -0.04, 0.055), { color: '#21120a', h: 0.1 });
  p.line(roundRect(-0.34, -0.42, 0.68, 0.02, 0.01), 0.03, { color: '#d9a05a', h: 0.85, metal: 1 });
  return p.art();
}

function bakeHandle(): PartArt {
  const p = new Plate(512);
  const arc = new Path2D();
  arc.moveTo(-0.92, 0.5);
  arc.bezierCurveTo(-1.02, -0.95, 1.02, -0.95, 0.92, 0.5);
  p.line(arc, 0.07, { color: '#a7afb8', h: 0.7, metal: 1 });
  p.line(arc, 0.02, { color: '#e2e7ec', h: 0.8, metal: 1 });
  p.fill(roundRect(-0.26, -0.67, 0.52, 0.17, 0.08), { color: '#7b4526', h: 0.85 });
  return p.art();
}

function bakeBurner(): PartArt {
  const p = new Plate(256);
  const cup = new Path2D();
  cup.moveTo(-0.9, -0.3);
  cup.lineTo(0.9, -0.3);
  cup.lineTo(0.6, 0.5);
  cup.lineTo(-0.6, 0.5);
  cup.closePath();
  p.fill(cup, { color: '#c99a4b', h: 0.6, metal: 1 });
  for (let i = -3; i <= 3; i++) p.fill(roundRect(i * 0.25 - 0.05, -0.46, 0.1, 0.34, 0.04), { color: '#e3bd6e', h: 0.8, metal: 1 });
  p.fill(roundRect(-0.2, -0.38, 0.4, 0.14, 0.05), { color: '#1b120a', h: 0.1 });
  return p.art();
}

function bakeWick(worn: boolean): PartArt {
  const p = new Plate(256);
  p.fill(roundRect(-0.3, worn ? -0.35 : -0.9, 0.6, worn ? 1.2 : 1.8, 0.1), { color: worn ? '#3a2c22' : '#f0e6cd', h: 0.6 });
  for (let y = worn ? -0.2 : -0.75; y < 0.8; y += 0.2) {
    const weave = new Path2D();
    weave.moveTo(-0.24, y);
    weave.lineTo(0, y + 0.1);
    weave.lineTo(0.24, y);
    p.line(weave, 0.05, { color: worn ? '#54402f' : '#cdbd98', h: 0.7 });
  }
  if (worn) for (const x of [-0.2, 0.02, 0.2]) p.fill(circle(x, -0.36 - x * 0.3, 0.13), { color: '#120d0a', h: 0.4 });
  return p.art();
}

/** A candle end: does not fit into the burner. */
function bakeCandle(): PartArt {
  const p = new Plate(256);
  p.fill(roundRect(-0.34, -0.45, 0.68, 1.3, 0.12), { color: '#d8794f', h: 0.7 });
  p.fill(roundRect(-0.24, -0.4, 0.14, 1.1, 0.06), { color: '#eda27c', h: 0.75 });
  p.fill(roundRect(-0.04, -0.8, 0.08, 0.4, 0.03), { color: '#2a1d14', h: 0.5 });
  return p.art();
}

// ---------------------------------------------------------------- scene

export class LanternScene extends ItemScene {
  private readonly frameShape = createShape(FRAME);
  private readonly ornament = createInk(drawOrnament);
  private readonly haze: ReturnType<LanternScene['film']>['uniforms'];
  private readonly paint: ReturnType<LanternScene['film']>['uniforms'];
  private readonly knob = new Graphics();
  private readonly oil = new Graphics();
  private readonly flame = new Graphics();
  private oilLevel = 0;
  private oilDrawn = -1;
  /** Room darkness and flame size, both eased. */
  private night = 0;
  private wantNight = 0;
  private power = 0;
  private wantPower = 0;
  private crackle = 0;

  constructor(deps: SceneDeps) {
    super(deps);
    const look = {
      engrave: bakeEngraving(drawOrnament), shape: this.frameShape.source, flat: true,
      ...metalOf(deps.work, { metal: [0.74, 0.42, 0.22], inlay: [0.24, 0.11, 0.05] }), rust: [[0.06, 0.22, 0.19], [0.3, 0.6, 0.5]],
    } as const;
    const [oldGlass, newGlass, cap, handle] = [bakeChimney(true), bakeChimney(false), bakeCap(), bakeHandle()];
    const [oldWick, newWick] = [bakeWick(true), bakeWick(false)];
    const haze = this.film(this.frameShape, 1);
    const paint = this.film(this.ornament, 2, [0.03, 0.2, 0.3]);
    this.haze = haze.uniforms;
    this.paint = paint.uniforms;

    // The knob is drawn once and only turns.
    this.knob.position.set(KNOB.x, KNOB.y);
    this.knob.scale.set(1 / ART);
    this.knob.circle(0, 0, 7.4).fill(0x7a5224).circle(0, 0, 6.2).fill(0xe0b661);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      this.knob.moveTo(Math.cos(a) * 6, Math.sin(a) * 6).lineTo(Math.cos(a) * 7.6, Math.sin(a) * 7.6);
    }
    this.knob.stroke({ width: 1.2, color: 0x4d3112 }).roundRect(-4.4, -0.9, 8.8, 1.8, 0.9).fill(0x5a3a16);
    this.oil.scale.set(1 / ART);
    this.oil.position.set(TANK.x, TANK.y);
    this.flame.scale.set(1 / ART);
    this.flame.position.set(FLAME.x, FLAME.y);
    this.flame.blendMode = 'add';

    this.body.view.addChild(
      this.mount('handle', handle, 0.38, HANDLE),
      this.mount('wickOld', oldWick, 0.15, WICK),
      this.mount('wick', newWick, 0.15, WICK),
      this.part(bakeBurner(), 0.22, { x: 0, y: 0.32 }).mesh,
      this.flame,
      this.mount('glassOld', oldGlass, GLASS_HALF, GLASS),
      this.mount('glass', newGlass, GLASS_HALF, GLASS),
      this.plate(look).mesh,
      paint.mesh,
      haze.mesh,
      this.oil,
      this.knob,
      this.mount('cap', cap, 0.34, CAP),
    );

    this.addLoose('glassOld', this.part(oldGlass, GLASS_HALF), 0.6);
    this.addLoose('wickOld', this.part(oldWick, 0.15), 1.2);
    this.addLoose('wick', this.part(newWick, 0.15), 1.3);
    this.addLoose('decoy', this.part(bakeCandle(), 0.15), 1.3);
    this.addLoose('glass', this.part(newGlass, GLASS_HALF), 0.55);
    this.addLoose('cap', this.part(cap, 0.34), 0.68);
    this.addLoose('handle', this.part(handle, 0.38), 0.6);
    this.addLoose('hook', this.part(bakeKey(), 0.3), 1);
  }

  protected arrange(step: number, instant: boolean, generate: Generate) {
    const { slots } = this;
    slots.glassOld.visible = slots.wickOld.visible = step <= 2;
    slots.wick.visible = step >= 3;
    slots.cap.visible = step <= 1 || step === 8;
    slots.handle.visible = step <= 2 || step === 8;
    slots.glass.visible = step === 8;
    this.plates.forEach((l) => (l.uniforms.uLayers = step === 0 ? 1 : 0));
    this.haze.uAmount = step === 4 ? 1 : 0;
    this.paint.uAmount = step === 5 ? 1 : step > 5 ? 2 : 0;
    this.shine = step >= 5 ? 1 : 0;
    this.oilLevel = step >= 7 ? 1 : 0;
    this.wantPower = 0;
    this.wantNight = step === 8 ? 0.8 : 0;
    if (instant) this.night = this.wantNight;

    if (step === 0) generate('crust', this.frameShape);
    if (step === 4) generate('haze', this.frameShape);
    if (step === 5) generate('paint', this.ornament, this.frameShape);

    if (step === 2 || step === 7) this.show(this.body, WORK);
    else if (step !== 3) this.show(this.body, FULL);
    if (step === 2) this.tray(['decoy', 'wick']);
    if (step === 3) this.wash(['cap', 'glass', 'handle']);
    if (step === 7) this.tray(['handle', 'glass', 'cap']);
  }

  pour(level: number) { this.oilLevel = level; }

  wind(radians: number, progress: number) {
    this.knob.rotation += radians;
    this.wantPower = progress;
  }

  finale() {
    super.finale();
    this.loose.hook.to(pose(0.62, 0.42, 1, 0.5), 3);
    this.wantPower = 1.25;
    this.wantNight = 0.62;
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    this.night += (this.wantNight - this.night) * (1 - Math.exp(-2.2 * dt));
    this.power += (this.wantPower - this.power) * (1 - Math.exp(-5 * dt));
    const flicker = 1 + 0.05 * Math.sin(time * 11) + 0.04 * Math.sin(time * 17.3) + 0.03 * Math.sin(time * 29);
    const u = this.deps.uniforms.uniforms;
    u.uFlame = new Float32Array([FLAME.x, FLAME.y, this.power * flicker, this.night]);
    if (this.power > 0.05) {
      this.crackle -= dt;
      if (this.crackle < 0) {
        this.crackle = 0.15 + Math.random() * 0.9;
        this.deps.audio.crackle();
      }
    }
    this.drawFlame(time, flicker);
    if (this.oilDrawn !== this.oilLevel || this.oilLevel > 0) this.drawOil(time);
  }

  private drawFlame(time: number, flicker: number) {
    const g = this.flame;
    g.clear();
    g.visible = this.power > 0.02;
    if (!g.visible) return;
    const s = Math.min(1.15, 0.35 + this.power * 0.75) * flicker;
    for (const [r, a] of [[46, 0.05], [32, 0.08], [20, 0.12]]) g.circle(0, -6, r * s).fill({ color: 0xffb04a, alpha: a });
    const tongue = (w: number, h: number, color: number, alpha: number) => {
      const lean = Math.sin(time * 7) * 1.4 * s;
      g.moveTo(0, 9)
        .bezierCurveTo(-w * 1.5 * s, 6, -w * s, -h * 0.4 * s, lean, -h * s)
        .bezierCurveTo(w * s, -h * 0.4 * s, w * 1.5 * s, 6, 0, 9)
        .fill({ color, alpha });
    };
    tongue(7, 27, 0xff7a1a, 0.85);
    tongue(4.8, 20, 0xffc24a, 0.9);
    tongue(2.6, 12, 0xfff3c4, 1);
  }

  /** Sight glass on the tank. */
  private drawOil(time: number) {
    this.oilDrawn = this.oilLevel;
    const g = this.oil;
    g.clear().roundRect(-17, -7, 34, 14, 4).fill(0x1c120a);
    const level = 6 - 11 * this.oilLevel;
    if (this.oilLevel > 0.01) {
      g.moveTo(-15.5, 6);
      for (let x = -15.5; x <= 15.5; x += 3.1) g.lineTo(x, Math.min(6, level + Math.sin(time * 3 + x * 0.35) * 0.45));
      g.lineTo(15.5, 6).closePath().fill(0xe39a26);
    }
    g.roundRect(-14, -5.4, 20, 1.8, 0.9).fill({ color: 0xffffff, alpha: 0.3 });
    g.roundRect(-17, -7, 34, 14, 4).stroke({ width: 1.6, color: 0xe0b661 });
  }
}

export const createLanternSteps = (g: Game<LanternScene>): Step[] => [
  new RubStep(g, ['brush', 'scraper'], 'mud', (t) => ({ x: Math.sin(t * 3.2) * 0.4, y: 0.6 + Math.sin(t * 6.4) * 0.12 })),
  new LidStep(g, 'cap'),
  new ReplaceStep(g, ['glassOld', 'wickOld'], [{ id: 'wick', reach: 0.2 }], ['decoy', 'wick']),
  new WashStep(g, ['cap', 'glass', 'handle']),
  new RubStep(g, ['polish'], 'haze', (t) => ({ x: Math.cos(t * 5) * 0.28, y: 0.6 + Math.sin(t * 5) * 0.14 })),
  new RubStep(g, ['paint'], 'paint', (t) => ({ x: -0.45 + stroke01(t, 2.4) * 0.9, y: 0.74 })),
  new HoldStep(g, 3, TANK, (level) => g.scene.pour(level)),
  new PlaceStep(g, [{ id: 'glass' }, { id: 'cap' }, { id: 'handle' }], ['handle', 'glass', 'cap']),
  new WindStep(g, 2, KNOB),
];

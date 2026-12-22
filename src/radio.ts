import { Container, Graphics } from 'pixi.js';
import { polyline, PuzzleStep, Seams, TraceStep, TuneStep, Wires, WireStep, type Receiver } from './crafts';
import { bakeScrew, circle, Plate, roundRect, TAU, type PartArt } from './parts';
import { createShape, ellipseAt, roundedBox, union } from './shapes';
import { FlipStep, LidStep, ReplaceStep, RubStep, ScrewStep, WashStep, type Game, type Step } from './steps';
import { FULL, ItemScene, WORK, type Generate, type Point, type SceneDeps } from './stage';
import { createRng } from './textures';
import { ART } from './tools';
import { pickVariant, type Tones } from './variants';

/** The valve radio: a wooden front, a back full of electronics and three stations of its own. */

const ARCH = ellipseAt(0, 0.05, 0.78, 0.84);
const CASE = union(roundedBox(0.78, 0.4, 0.02, 0, 0.42), (x, y) => Math.max(ARCH(x, y), y - 0.1));
const CHASSIS = roundedBox(0.66, 0.5, 0.04, 0, 0.24);
const VALVE_A: Point = { x: -0.2, y: -0.1 };
const VALVE_B: Point = { x: 0.2, y: -0.1 };
const KNOBS: readonly Point[] = [{ x: -0.44, y: 0.62 }, { x: 0.44, y: 0.62 }];
const EYE: Point = { x: 0, y: 0.14 };
const SCALE = { x: -0.5, y: 0.24, w: 1, h: 0.2 };

/** Dark, base, light wood and the cloth of the speaker. */
const WOODS: Tones[] = [
  ['#3b1c0c', '#6e3a1a', '#a3622f', '#c9ab74'],
  ['#1b1512', '#33251e', '#5c4537', '#8f2f2b'],
  ['#6b4517', '#a8762f', '#d9a856', '#5f7a6a'],
  ['#3a0f12', '#6b1f1f', '#a2413a', '#d9c79a'],
];

// ---------------------------------------------------------------- melodies

const NOTE = (n: number) => 261.63 * 2 ** (n / 12);
/** Three stations: a waltz, a march and a lullaby; -1 is a rest. */
const SONGS: readonly { beat: number; notes: readonly number[] }[] = [
  { beat: 0.3, notes: [0, 7, 7, 4, 7, 7, 5, 9, 9, 7, 9, 9, 2, 7, 7, 5, 11, 11, 12, 7, 4, 0, -1, -1] },
  { beat: 0.22, notes: [7, -1, 7, 7, 12, -1, 7, -1, 9, -1, 9, 7, 5, 4, 2, -1, 5, -1, 5, 5, 9, -1, 5, -1, 4, 5, 7, 11, 12, -1, 12, -1] },
  { beat: 0.46, notes: [12, 9, 5, 9, 12, -1, 14, 12, 10, 7, 4, 7, 10, -1, 12, 10, 9, 5, 0, 5, 9, 7, 5, -1] },
];

// ---------------------------------------------------------------- art

function casePath(inset = 0): Path2D {
  const path = new Path2D();
  path.moveTo(-0.78 + inset, 0.82 - inset);
  path.lineTo(-0.78 + inset, 0.05);
  path.ellipse(0, 0.05, 0.78 - inset, 0.84 - inset, 0, Math.PI, 0);
  path.lineTo(0.78 - inset, 0.82 - inset);
  path.closePath();
  return path;
}

function clipped(p: Plate, path: Path2D, draw: () => void) {
  for (const g of [p.color, p.data]) {
    g.save();
    g.clip(path);
  }
  draw();
  for (const g of [p.color, p.data]) g.restore();
}

function wood(p: Plate, path: Path2D, [dark, base, light]: Tones, seed: number) {
  const rng = createRng(seed);
  p.fill(path, { color: base, h: 0.6 });
  clipped(p, path, () => {
    for (let i = 0; i < 70; i++) {
      const x = -0.85 + i * 0.025;
      const grain = new Path2D();
      grain.moveTo(x, -0.9);
      grain.bezierCurveTo(x + (rng() - 0.5) * 0.09, -0.3, x + (rng() - 0.5) * 0.09, 0.3, x + (rng() - 0.5) * 0.04, 0.9);
      p.line(grain, 0.004 + rng() * 0.007, { color: rng() < 0.6 ? dark : light, h: 0.57 });
    }
  });
}

function bakeFront(tones: Tones): PartArt {
  const p = new Plate(1024);
  wood(p, casePath(), tones, 3);
  p.line(casePath(0.03), 0.03, { color: tones[2], h: 0.8 });
  p.line(casePath(0.055), 0.01, { color: tones[0], h: 0.4 });
  // Speaker: cloth behind wooden ribs.
  const speaker = circle(0, -0.3, 0.4);
  p.fill(speaker, { color: tones[3], h: 0.3 });
  clipped(p, speaker, () => {
    for (let i = -20; i <= 20; i++) {
      p.line(roundRect(i * 0.03, -0.75, 0.001, 0.9, 0), 0.006, { color: 'rgba(0,0,0,0.25)', h: 0.25 });
      p.line(roundRect(-0.45, -0.3 + i * 0.03, 0.9, 0.001, 0), 0.006, { color: 'rgba(255,255,255,0.18)', h: 0.36 });
    }
    for (let i = 0; i < 5; i++) {
      const rib = new Path2D();
      const x = (i - 2) * 0.15;
      rib.moveTo(x, -0.75);
      rib.bezierCurveTo(x * 0.4, -0.45, x * 0.4, -0.15, x * 1.4, 0.15);
      p.line(rib, 0.038, { color: tones[1], h: 0.7 });
      p.line(rib, 0.012, { color: tones[2], h: 0.8 });
    }
  });
  p.line(speaker, 0.035, { color: tones[2], h: 0.85 });
  // Scale.
  p.fill(roundRect(SCALE.x - 0.03, SCALE.y - 0.03, SCALE.w + 0.06, SCALE.h + 0.06, 0.05), { color: '#d0a659', h: 0.8, metal: 1 });
  p.fill(roundRect(SCALE.x, SCALE.y, SCALE.w, SCALE.h, 0.03), { color: '#f1e3bd', h: 0.4 });
  for (let i = 0; i <= 40; i++) {
    const tall = i % 5 === 0;
    p.fill(roundRect(SCALE.x + 0.05 + i * 0.0225, SCALE.y + 0.03, 0.005, tall ? 0.06 : 0.03, 0.001), { color: tall ? '#7a2f1d' : '#4d3826', h: 0.38 });
  }
  for (const [i, n] of ['55', '70', '90', '110', '140'].entries()) p.at(SCALE.x + 0.12 + i * 0.19, SCALE.y + 0.14, 0, () => p.text(n, 0.06, '700 % Georgia, serif', { color: '#4d3826', h: 0.38 }));
  p.fill(circle(EYE.x, EYE.y, 0.062), { color: '#d0a659', h: 0.8, metal: 1 });
  p.fill(circle(EYE.x, EYE.y, 0.048), { color: '#0b1a10', h: 0.3 });
  for (const k of KNOBS) {
    p.fill(circle(k.x, k.y, 0.14), { color: '#c79a4b', h: 0.55, metal: 1, lathe: 1 });
    p.fill(circle(k.x, k.y, 0.03), { color: '#20140b', h: 0.1 });
  }
  return p.art();
}

function bakeInside(tones: Tones): PartArt {
  const p = new Plate(1024);
  wood(p, casePath(), [tones[0], tones[0], tones[1], tones[3]], 8);
  p.fill(casePath(0.07), { color: '#1d1109', h: 0.12 });
  // Magnet of the speaker.
  p.fill(circle(0, -0.48, 0.2), { color: '#6b7078', h: 0.5, metal: 1, lathe: 1 });
  p.fill(circle(0, -0.48, 0.12), { color: '#9c2f2b', h: 0.65 });
  p.fill(circle(0, -0.48, 0.05), { color: '#c9ced4', h: 0.8, metal: 1 });
  p.fill(roundRect(-0.66, -0.26, 1.32, 1, 0.04), { color: '#8f979f', h: 0.45, metal: 1 });
  p.line(roundRect(-0.64, -0.24, 1.28, 0.96, 0.03), 0.012, { color: '#c9ced4', h: 0.6, metal: 1 });
  // Board with the tracks.
  p.fill(roundRect(-0.44, 0.16, 0.88, 0.52, 0.03), { color: '#5e3a17', h: 0.55 });
  for (const [x, y] of [[-0.3, 0.6], [-0.02, 0.24], [0.3, 0.24], [0.02, 0.6]]) {
    p.fill(roundRect(x - 0.07, y - 0.025, 0.14, 0.05, 0.02), { color: ['#c2452d', '#2f6fa8', '#d9b13e', '#5c8f5a'][Math.round(Math.abs(x * 10)) % 4], h: 0.8 });
    p.fill(roundRect(x - 0.03, y - 0.025, 0.012, 0.05, 0), { color: '#f1e3bd', h: 0.82 });
  }
  for (const v of [VALVE_A, VALVE_B]) {
    p.fill(circle(v.x, v.y, 0.13), { color: '#26201c', h: 0.65 });
    for (let i = 0; i < 7; i++) p.fill(circle(v.x + Math.cos(i * 0.9) * 0.08, v.y + Math.sin(i * 0.9) * 0.08, 0.013), { color: '#d0a659', h: 0.3, metal: 1 });
  }
  return p.art();
}

function bakeCover(tones: Tones): PartArt {
  const p = new Plate(1024);
  p.fill(casePath(), { color: tones[0], h: 0.6 });
  p.fill(casePath(0.06), { color: '#7a5a38', h: 0.5 });
  const rng = createRng(4);
  for (let i = 0; i < 900; i++) {
    const [x, y] = [(rng() - 0.5) * 1.4, -0.5 + rng() * 1.25];
    p.fill(circle(x, y, 0.004 + rng() * 0.006), { color: rng() < 0.5 ? '#8f6c46' : '#5f4427', h: 0.52 });
  }
  for (let row = 0; row < 7; row++) {
    const w = 0.44 - Math.abs(row - 3) * 0.05;
    for (let i = -4; i <= 4; i++) p.fill(roundRect((i / 4) * w - 0.03, -0.42 + row * 0.1, 0.06, 0.04, 0.02), { color: '#140c06', h: 0.1 });
  }
  p.fill(roundRect(-0.3, 0.42, 0.6, 0.2, 0.02), { color: '#e6d3a4', h: 0.55 });
  for (let i = 0; i < 4; i++) p.fill(roundRect(-0.25, 0.455 + i * 0.038, 0.5 - (i % 2) * 0.16, 0.012, 0.004), { color: '#6b5747', h: 0.5 });
  return p.art();
}

function bakeValve(tall: boolean, burnt: boolean): PartArt {
  const p = new Plate(512);
  const w = tall ? 0.4 : 0.56;
  const top = tall ? -0.92 : -0.7;
  const glass = roundRect(-w, top, w * 2, 0.6 - top, w * 0.9);
  p.fill(glass, { color: burnt ? 'rgba(30,24,20,0.9)' : 'rgba(170,205,215,0.42)', h: 0.7 });
  p.fill(roundRect(-w * 0.5, top + 0.35, w, 0.7, 0.05), { color: burnt ? '#1a1512' : '#59616a', h: 0.6, metal: 1 });
  for (let i = 0; i < 4; i++) p.fill(roundRect(-w * 0.45, top + 0.42 + i * 0.16, w * 0.9, 0.03, 0.01), { color: burnt ? '#2c2420' : '#9aa3ac', h: 0.7, metal: 1 });
  p.fill(roundRect(-w * 0.7, top + 0.1, w * 0.3, 0.8, w * 0.15), { color: burnt ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.6)', h: 0.75 });
  p.fill(roundRect(-w * 1.08, 0.5, w * 2.16, 0.36, 0.06), { color: tall ? '#5a2f1c' : '#24303a', h: 0.8 });
  for (let i = -1; i <= 1; i++) p.fill(roundRect(i * w * 0.6 - 0.03, 0.84, 0.06, 0.14, 0.02), { color: '#d0a659', h: 0.6, metal: 1 });
  if (burnt) p.line(polygon([[-w * 0.6, -0.3], [-0.05, -0.05], [w * 0.3, -0.4], [w * 0.8, 0]]), 0.02, { color: '#cfd6da', h: 0.4 });
  return p.art();
}

const polygon = (points: readonly (readonly [number, number])[]) => {
  const path = new Path2D();
  for (const [x, y] of points) path.lineTo(x, y);
  return path;
};

/** A household bulb: does not fit into the sockets. */
function bakeBulb(): PartArt {
  const p = new Plate(256);
  p.fill(circle(0, -0.25, 0.6), { color: 'rgba(255,236,180,0.75)', h: 0.7 });
  p.line(polygon([[-0.2, 0.2], [-0.15, -0.3], [0, -0.1], [0.15, -0.3], [0.2, 0.2]]), 0.05, { color: '#a5601f', h: 0.8 });
  p.fill(roundRect(-0.28, 0.28, 0.56, 0.5, 0.08), { color: '#a9b1ba', h: 0.7, metal: 1 });
  for (let i = 0; i < 3; i++) p.fill(roundRect(-0.32, 0.36 + i * 0.14, 0.64, 0.05, 0.02), { color: '#dfe5ea', h: 0.85, metal: 1 });
  return p.art();
}

function bakeKnob(): PartArt {
  const p = new Plate(256);
  const rim = new Path2D();
  for (let i = 0; i < 72; i++) {
    const r = i % 2 ? 0.92 : 0.84;
    rim.lineTo(Math.cos((i / 72) * TAU) * r, Math.sin((i / 72) * TAU) * r);
  }
  rim.closePath();
  p.fill(rim, { color: '#3a1d10', h: 0.6 });
  p.fill(circle(0, 0, 0.66), { color: '#e0b661', h: 0.85, metal: 1, lathe: 1 });
  p.line(circle(0, 0, 0.66), 0.06, { color: '#fff0c0', h: 0.95, metal: 1 });
  p.fill(roundRect(-0.05, -0.6, 0.1, 0.36, 0.04), { color: '#7a1f14', h: 0.7 });
  return p.art();
}

function bakeBadge(): PartArt {
  const p = new Plate(256);
  p.fill(roundRect(-0.95, -0.34, 1.9, 0.68, 0.3), { color: '#d0a659', h: 0.8, metal: 1 });
  p.line(roundRect(-0.86, -0.26, 1.72, 0.52, 0.22), 0.04, { color: '#fff0c0', h: 0.9, metal: 1 });
  // A lark over radio waves.
  for (const r of [0.14, 0.26, 0.38]) {
    const wave = new Path2D();
    wave.arc(0, 0.12, r, Math.PI * 1.2, Math.PI * 1.8);
    p.line(wave, 0.05, { color: '#5a2310', h: 0.5 });
  }
  for (const x of [-0.6, 0.6]) p.fill(circle(x, 0, 0.09), { color: '#5a2310', h: 0.5 });
  return p.art();
}

// ---------------------------------------------------------------- scene

export class RadioScene extends ItemScene implements Receiver {
  readonly screwAt = [{ x: -0.66, y: 0.7 }, { x: 0.66, y: 0.7 }, { x: -0.56, y: -0.42 }, { x: 0.56, y: -0.42 }];
  readonly tracks = new Seams([
    polyline(-0.38, 0.28, -0.16, 0.28, -0.06, 0.38, 0.16, 0.38, 0.26, 0.32, 0.38, 0.32),
    polyline(-0.38, 0.42, -0.24, 0.42, -0.12, 0.5, 0.1, 0.5, 0.2, 0.44, 0.38, 0.44),
    polyline(-0.38, 0.56, -0.2, 0.56, -0.12, 0.62, 0.16, 0.62, 0.24, 0.56, 0.38, 0.56),
  ], 'solder');
  readonly wires = new Wires(
    [-0.12, 0.13, 0.38, 0.63].map((y) => ({ x: -0.58, y })),
    [0.38, -0.12, 0.63, 0.13].map((y) => ({ x: 0.58, y })),
  );
  needle = 0.08;
  signal = 0;
  readonly stations = [0.34, 0.62, 0.9];
  readonly found = [false, false, false];

  private readonly front = new Container();
  private readonly back = new Container();
  private readonly shape = createShape(CASE);
  private readonly inner = createShape(CHASSIS);
  private readonly mud: ReturnType<RadioScene['film']>['uniforms'];
  private readonly haze: ReturnType<RadioScene['film']>['uniforms'];
  private readonly dust: ReturnType<RadioScene['film']>['uniforms'];
  private readonly display = new Graphics();
  private flip = 0;
  private flipTarget = 0;
  private song = 0;
  private clock = 0;
  private note = 0;
  private tuning = false;
  private power = 0;
  private notes: { x: number; y: number; age: number; way: number }[] = [];

  constructor(deps: SceneDeps) {
    super(deps);
    const tones = WOODS[pickVariant(deps.work, WOODS.length)];
    const [cover, tallA, wideB, burntA, burntB, knob, badge, screw] = [
      bakeCover(tones), bakeValve(true, false), bakeValve(false, false), bakeValve(true, true), bakeValve(false, true), bakeKnob(), bakeBadge(), bakeScrew(),
    ];
    const mud = this.film(this.shape, 0);
    const haze = this.film(this.shape, 1);
    const dust = this.film(this.inner, 0);
    this.mud = mud.uniforms;
    this.haze = haze.uniforms;
    this.dust = dust.uniforms;
    this.display.scale.set(1 / ART);
    this.front.addChild(
      this.part(bakeFront(tones), 1).mesh,
      this.display,
      this.mount('knobL', knob, 0.13, KNOBS[0]),
      this.mount('knobR', knob, 0.13, KNOBS[1]),
      this.mount('badge', badge, 0.17, { x: 0, y: 0.62 }),
      mud.mesh,
      haze.mesh,
    );
    for (const at of this.screwAt) this.screws.push(this.part(screw, this.screwSize, at));
    this.back.addChild(
      this.part(bakeInside(tones), 1).mesh,
      this.tracks.view,
      this.mount('oldA', burntA, 0.21, VALVE_A),
      this.mount('oldB', burntB, 0.19, VALVE_B),
      this.mount('valveA', tallA, 0.21, VALVE_A),
      this.mount('valveB', wideB, 0.19, VALVE_B),
      dust.mesh,
      this.wires.view,
      this.mount('lid', cover, 1),
      ...this.screws.map((s) => s.mesh),
    );
    this.body.view.addChild(this.front, this.back);
    this.addLoose('lid', this.part(cover, 1), 0.25);
    this.addLoose('oldA', this.part(burntA, 0.21), 0.9);
    this.addLoose('oldB', this.part(burntB, 0.19), 0.9);
    this.addLoose('valveB', this.part(wideB, 0.19), 1);
    this.addLoose('valveA', this.part(tallA, 0.21), 1);
    this.addLoose('bulb', this.part(bakeBulb(), 0.17), 1);
    this.addLoose('knobL', this.part(knob, 0.13), 1.25);
    this.addLoose('knobR', this.part(knob, 0.13), 1.25);
    this.addLoose('badge', this.part(badge, 0.17), 1.15);
  }

  turnTo(side: 0 | 1, instant = false) {
    this.flipTarget = side * Math.PI;
    this.flip = instant ? this.flipTarget : this.flip + this.flipDrag;
    this.flipDrag = 0;
  }

  protected arrange(step: number, instant: boolean, generate: Generate) {
    const { slots } = this;
    slots.lid.visible = step <= 3;
    this.screws.forEach((s) => (s.mesh.visible = step <= 2));
    slots.oldA.visible = slots.oldB.visible = step <= 5;
    slots.valveA.visible = slots.valveB.visible = step > 5;
    slots.knobL.visible = slots.knobR.visible = slots.badge.visible = step <= 7 || step > 10;
    this.tracks.set(step > 6 ? 'done' : step >= 4 ? 'open' : 'none');
    this.wires.view.visible = step >= 7;
    this.wires.linked.fill(step > 7);
    this.wires.redraw(0);
    this.mud.uAmount = step === 0 ? 1 : 0;
    this.dust.uAmount = step === 4 ? 1 : 0;
    this.haze.uAmount = step === 9 ? 1 : 0;
    this.tuning = step === 11;
    this.found.fill(false);
    this.signal = 0;
    if (step === 0) generate('mud', this.shape);
    if (step === 4) generate('mud', this.inner);
    if (step === 9) generate('haze', this.shape);
    if (step !== 8) this.show(this.body, step === 5 || step === 10 ? WORK : FULL);
    if (step === 5) this.tray(['bulb', 'valveB', 'valveA']);
    if (step === 8) this.wash(['knobL', 'badge', 'knobR']);
    if (step === 10) this.tray(['knobL', 'badge', 'knobR']);
    this.turnTo(step >= 2 && step <= 7 ? 1 : 0, instant || !this.body.view.visible);
  }

  tuned(station: number) { this.song = station; }

  finale() {
    super.finale();
    this.tuning = false;
    this.found.fill(true);
    this.song = 0;
    this.clock = this.note = 0;
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    this.flip += (this.flipTarget - this.flip) * (1 - Math.exp(-7 * dt));
    const c = Math.cos(this.flip + this.flipDrag);
    this.front.visible = c >= 0;
    this.back.visible = c < 0;
    this.front.scale.x = this.back.scale.x = Math.max(0.03, Math.abs(c));
    this.play(dt, time);
    this.drawDisplay(dt, time);
  }

  private play(dt: number, time: number) {
    const { audio, uniforms } = this.deps;
    const on = this.tuning || this.running;
    this.power += ((on ? 1 : 0) - this.power) * (1 - Math.exp(-3 * dt));
    audio.hiss(this.tuning ? 0.2 * (1 - this.signal * 0.95) : 0);
    // The lit scale warms up the bench a little.
    if (on) uniforms.uniforms.uFlame = new Float32Array([0, 0.3, 0.5 * this.power, 0.42 * this.power]);
    const volume = this.running ? 1 : this.signal;
    if (this.tuning && this.signal > 0) {
      const at = this.stations.reduce((best, s, i) => (Math.abs(s - this.needle) < Math.abs(this.stations[best] - this.needle) ? i : best), 0);
      if (at !== this.song) this.note = 0;
      this.song = at;
    }
    const { beat, notes } = SONGS[this.song];
    this.clock += dt;
    if (this.clock < beat || volume < 0.05) return;
    this.clock = 0;
    const n = notes[this.note % notes.length];
    this.note++;
    if (this.running && this.note >= notes.length * 2) {
      this.note = 0;
      this.song = (this.song + 1) % SONGS.length;
    }
    if (n < 0) return;
    audio.note(NOTE(n), 0.11 * volume);
    if (this.note % 4 === 1) audio.note(NOTE(n - 12), 0.07 * volume);
    if (this.running) this.notes.push({ x: Math.sin(time * 3) * 0.25, y: -0.45, age: 0, way: Math.random() - 0.5 });
    this.body.kick(0.006 * volume);
  }

  private drawDisplay(dt: number, time: number) {
    const g = this.display.clear();
    const x = (v: number) => (SCALE.x + 0.05 + v * (SCALE.w - 0.1)) * ART;
    const top = SCALE.y * ART;
    if (this.power > 0.02) g.roundRect(SCALE.x * ART, top, SCALE.w * ART, SCALE.h * ART, 3).fill({ color: 0xffc04a, alpha: 0.35 * this.power });
    this.stations.forEach((s, i) => {
      if (this.power > 0.1) g.circle(x(s), top + 17.5, 1.5).fill(this.found[i] ? 0xff5a2a : 0x7a6a50);
    });
    g.rect(x(this.needle) - 0.6, top + 1, 1.2, 18).fill(0xc22a1c);
    // Magic eye: the green fan closes on a clear station.
    const open = this.running ? 1 : this.signal;
    const [ex, ey] = [EYE.x * ART, EYE.y * ART];
    if (this.power > 0.05) {
      const gap = (1 - open) * 1.3 + 0.05 + 0.04 * Math.sin(time * 9);
      g.circle(ex, ey, 4.6).fill({ color: 0x1f6b3a, alpha: this.power });
      g.moveTo(ex, ey).arc(ex, ey, 4.6, Math.PI / 2 + gap, Math.PI / 2 - gap + TAU).closePath().fill({ color: 0x7dffa0, alpha: this.power * (0.5 + 0.5 * open) });
      g.circle(ex, ey, 1.5).fill(0x06140a);
    }
    for (const n of this.notes) {
      n.age += dt;
      const [nx, ny, a] = [(n.x + n.way * n.age * 0.5) * ART, (n.y - n.age * 0.28) * ART, Math.max(0, 1 - n.age / 1.8)];
      g.ellipse(nx, ny, 3.4, 2.6).fill({ color: 0xfff0c0, alpha: a });
      g.moveTo(nx + 3, ny).lineTo(nx + 3, ny - 11).lineTo(nx + 8, ny - 8).stroke({ width: 1.4, color: 0xfff0c0, alpha: a });
    }
    this.notes = this.notes.filter((n) => n.age < 1.8);
    this.slots.knobR.rotation = this.needle * 5;
  }
}

export const createRadioSteps = (g: Game<RadioScene>): Step[] => [
  new RubStep(g, ['cloth'], 'mud'),
  new FlipStep(g),
  new ScrewStep(g),
  new LidStep(g),
  new RubStep(g, ['brush'], 'mud', (t) => ({ x: Math.sin(t * 3.2) * 0.42, y: 0.25 + Math.sin(t * 6.4) * 0.09 })),
  new ReplaceStep(g, ['oldA', 'oldB'], [{ id: 'valveA', reach: 0.15 }, { id: 'valveB', reach: 0.15 }], ['bulb', 'valveB', 'valveA']),
  new TraceStep(g, g.scene.tracks, 'solder'),
  new WireStep(g, g.scene.wires),
  new WashStep(g, ['knobL', 'badge', 'knobR']),
  new RubStep(g, ['polish'], 'haze'),
  new PuzzleStep(g, [{ id: 'knobL', kind: 'knob' }, { id: 'badge' }, { id: 'knobR', kind: 'knob' }]),
  new TuneStep(g),
];

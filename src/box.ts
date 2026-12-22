import { Container, Graphics } from 'pixi.js';
import { bakeGear, bakeScrew, circle, Plate, roundRect, STEEL, TAU, type PartArt } from './parts';
import { contourPath, createInk, createShape, roundedBox } from './shapes';
import { BaseStep, LidStep, PlaceStep, RubStep, ScrewStep, stroke01, WashStep, WindStep, lerp, type Game, type Step } from './steps';
import { FULL, ItemScene, pose, WORK, type Generate, type Point, type SceneDeps } from './stage';
import { bakeEngraving, createRng } from './textures';
import { ART } from './tools';
import { metalOf } from './variants';

/** The music box: a comb with bent teeth, a pinned cylinder and a tune of its own. */

const LID_SHAPE = roundedBox(0.88, 0.62, 0.09);
/** Comb and cylinder share the centre column and the half-size of their quads. */
const HALF = 0.46;
const COMB: Point = { x: -0.14, y: 0.2 };
const CYLINDER: Point = { x: -0.14, y: -0.16 };
const CRANK: Point = { x: 0.52, y: -0.16 };
const TEETH = 12;
const toothX = (i: number) => (-0.82 + i * 0.149) * HALF;
/** Teeth start at the spine and point up to the cylinder. */
const TOOTH_BASE = 0.15 * HALF;
const TOOTH_LENGTH = 0.57 * HALF;
const BENT: Record<number, number> = { 1: 0.42, 4: -0.4, 6: 0.5, 9: -0.46, 11: 0.36 };
/** Comb filling the pad while its teeth are straightened. */
const CLOSE_UP = pose(0.27, -0.28, 1.9);

// ---------------------------------------------------------------- melody

const SCALE = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5, 1174.66, 1318.51, 1396.91, 1567.98];
const BEATS = 32;

/** An original little waltz of the machine: chord tones on strong beats, small steps between them. */
function composeMelody(seed: number): number[][] {
  const rng = createRng(seed);
  const chords = [[0, 2, 4, 7, 9, 11], [2, 4, 5, 7, 9, 11], [0, 3, 5, 7, 10], [1, 4, 6, 8, 11]];
  const notes: number[][] = Array.from({ length: BEATS }, () => []);
  let voice = 7;
  for (let i = 0; i < BEATS; i++) {
    const chord = chords[Math.floor(i / 8) % 4];
    const strong = i % 4 === 0;
    if (i % 8 === 0) notes[i].push(chord[0]);
    if (!strong && rng() < 0.3) continue;
    voice += Math.round((rng() - 0.5) * 5);
    voice = Math.max(4, Math.min(TEETH - 1, voice));
    if (strong) voice = chord.reduce((a, b) => (Math.abs(b - voice) < Math.abs(a - voice) ? b : a));
    if (!notes[i].includes(voice)) notes[i].push(voice);
  }
  notes[BEATS - 1] = [];
  notes[BEATS - 2] = [7];
  return notes;
}

// ---------------------------------------------------------------- art

/** Scrolls and a lyre: engraved in the lid and later filled with enamel. */
function drawOrnament(g: CanvasRenderingContext2D) {
  const path = (...points: number[]) => {
    g.beginPath();
    g.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 6) g.bezierCurveTo(points[i], points[i + 1], points[i + 2], points[i + 3], points[i + 4], points[i + 5]);
    g.stroke();
  };
  for (const sx of [-1, 1]) {
    g.save();
    g.scale(sx, 1);
    g.lineWidth = 0.034;
    // Lyre arm, then a long scroll with leaves.
    path(0.05, 0.2, 0.2, 0.17, 0.2, 0.02, 0.12, -0.06, 0.08, -0.12, 0.1, -0.2, 0.19, -0.2);
    path(0.3, 0.02, 0.4, -0.24, 0.66, -0.2, 0.66, -0.03, 0.66, 0.1, 0.5, 0.1, 0.5, 0);
    path(0.3, 0.06, 0.42, 0.28, 0.6, 0.27, 0.7, 0.2);
    for (const [x, y, r] of [[0.42, -0.24, -0.6], [0.58, -0.27, 0.1], [0.42, 0.29, 0.6], [0.72, -0.2, 0.9]] as const) {
      g.beginPath();
      g.ellipse(x, y, 0.055, 0.022, r, 0, TAU);
      g.fill();
    }
    g.lineWidth = 0.012;
    g.beginPath();
    g.moveTo(0.035, 0.17);
    g.lineTo(0.035, -0.17);
    g.stroke();
    g.restore();
  }
  g.lineWidth = 0.03;
  g.beginPath();
  g.moveTo(-0.17, -0.2);
  g.lineTo(0.17, -0.2);
  g.stroke();
}

function bakeCase(): PartArt {
  const p = new Plate(1024);
  p.fill(contourPath(LID_SHAPE, 0), { color: '#5c3318', h: 0.6 });
  for (let i = 0; i < 26; i++) {
    const y = -0.6 + i * 0.047;
    const grain = new Path2D();
    grain.moveTo(-0.84, y);
    grain.bezierCurveTo(-0.3, y + 0.02, 0.3, y - 0.02, 0.84, y + 0.008);
    p.line(grain, 0.006, { color: '#6f421f', h: 0.58 });
  }
  p.line(contourPath(LID_SHAPE, 0.02), 0.022, { color: '#8a5428', h: 0.75 });
  p.fill(roundRect(-0.77, -0.51, 1.54, 1.02, 0.05), { color: '#3f0f18', h: 0.18 });
  p.line(roundRect(-0.77, -0.51, 1.54, 1.02, 0.05), 0.014, { color: '#23080c', h: 0.1 });
  p.fill(roundRect(-0.7, -0.44, 1.4, 0.88, 0.04), { color: '#b0873f', h: 0.35, metal: 1 });
  for (let x = -0.62; x < 0.68; x += 0.09) for (let y = -0.36; y < 0.42; y += 0.09) p.line(circle(x, y, 0.05), 0.006, { color: '#c29a50', h: 0.4, metal: 1 });
  // Bearings of the cylinder.
  for (const x of [-0.66, 0.32]) p.fill(roundRect(x, -0.28, 0.07, 0.24, 0.02), { color: STEEL, h: 0.65, metal: 1 });
  p.fill(circle(CRANK.x, CRANK.y, 0.16), { color: '#5a431f', h: 0.15, metal: 0.8 });
  p.fill(circle(CRANK.x, CRANK.y, 0.03), { color: '#c9ced4', h: 0.7, metal: 1 });
  for (const x of [-0.3, 0.3]) p.fill(circle(COMB.x + x, COMB.y + 0.14, 0.04), { color: '#241808', h: 0.05, metal: 0.5 });
  return p.art();
}

function bakeCylinder(): PartArt {
  const p = new Plate(512);
  const shade = p.color.createLinearGradient(0, -0.32, 0, 0.32);
  for (const [at, c] of [[0, '#7c5a22'], [0.3, '#f0cf83'], [0.55, '#c99a45'], [1, '#6b4a1a']] as const) shade.addColorStop(at, c);
  p.fill(roundRect(-1, -0.05, 2, 0.1, 0.02), { color: '#c9ced4', h: 0.5, metal: 1 });
  p.fill(roundRect(-0.93, -0.32, 1.86, 0.64, 0.03), { color: shade, h: 0.7, metal: 1 });
  for (const x of [-0.93, 0.87]) p.fill(roundRect(x, -0.35, 0.06, 0.7, 0.02), { color: '#dcb25c', h: 0.85, metal: 1 });
  return p.art();
}

function bakeSpine(): PartArt {
  const p = new Plate(512);
  p.fill(roundRect(-0.95, 0.14, 1.9, 0.34, 0.03), { color: '#a9b1ba', h: 0.65, metal: 1 });
  p.fill(roundRect(-0.95, 0.14, 1.9, 0.05, 0.02), { color: '#cfd6dd', h: 0.75, metal: 1 });
  for (const x of [-0.65, 0.65]) p.fill(circle(x, 0.3, 0.075), { color: '#1c2026', h: 0.1 });
  return p.art();
}

function bakeTooth(): PartArt {
  const p = new Plate(256);
  p.fill(roundRect(-0.15, -0.98, 0.3, 1.96, 0.06), { color: '#b9c2cb', h: 0.7, metal: 1 });
  p.fill(roundRect(-0.03, -0.9, 0.06, 1.8, 0.03), { color: '#dfe5ea', h: 0.8, metal: 1 });
  return p.art();
}

function bakeCrank(): PartArt {
  const p = new Plate(512);
  p.fill(roundRect(-0.09, -0.75, 0.18, 0.8, 0.09), { color: '#aab2bb', h: 0.7, metal: 1 });
  p.fill(circle(0, 0, 0.17), { color: '#c9ced4', h: 0.8, metal: 1, lathe: 1 });
  p.fill(circle(0, -0.74, 0.2), { color: '#7a2f1d', h: 0.9 });
  p.fill(circle(-0.05, -0.8, 0.07), { color: '#c0694a', h: 0.95 });
  return p.art();
}

/** Old photograph of the workshop lantern. */
function bakePhoto(): PartArt {
  const p = new Plate(512);
  p.fill(roundRect(-0.72, -0.88, 1.44, 1.76, 0.03), { color: '#efe4cc', h: 0.5 });
  const sky = p.color.createRadialGradient(0, -0.05, 0.05, 0, -0.05, 0.85);
  sky.addColorStop(0, '#fff0c0');
  sky.addColorStop(0.35, '#c79a5a');
  sky.addColorStop(1, '#4f3820');
  p.fill(roundRect(-0.6, -0.75, 1.2, 1.35, 0.01), { color: sky, h: 0.48 });
  const ink = { color: '#2c1c0e', h: 0.47 };
  p.fill(roundRect(-0.3, 0.34, 0.6, 0.14, 0.03), ink);
  p.fill(roundRect(-0.2, 0.22, 0.4, 0.12, 0.04), ink);
  for (const x of [-0.29, 0.25]) p.fill(roundRect(x, -0.32, 0.04, 0.66, 0.01), ink);
  p.fill(roundRect(-0.24, -0.42, 0.48, 0.12, 0.05), ink);
  p.line(circle(0, -0.42, 0.18), 0.03, ink);
  p.line(roundRect(-0.15, -0.28, 0.3, 0.5, 0.12), 0.02, ink);
  p.fill(circle(0, 0.02, 0.07), { color: '#fffbe6', h: 0.5 });
  return p.art();
}

// ---------------------------------------------------------------- scene

export class BoxScene extends ItemScene {
  readonly screwAt = [{ x: COMB.x - 0.3, y: COMB.y + 0.14 }, { x: COMB.x + 0.3, y: COMB.y + 0.14 }];
  readonly screwSize = 0.085;
  /** Angle of every tooth; 0 is straight. */
  readonly bend: number[] = Array(TEETH).fill(0);

  private readonly teeth: Container[][] = [];
  private readonly pins: Graphics[] = [];
  private readonly pluck: number[] = Array(TEETH).fill(0);
  private readonly melody = composeMelody(19);
  private beat = 0;
  private pinsDrawn = NaN;
  private readonly ornament = createInk(drawOrnament);
  private readonly lidShape = createShape(LID_SHAPE);
  private readonly haze: ReturnType<BoxScene['film']>['uniforms'];
  private readonly paint: ReturnType<BoxScene['film']>['uniforms'];

  constructor(deps: SceneDeps) {
    super(deps);
    const screwArt = bakeScrew();
    const look = {
      engrave: bakeEngraving(drawOrnament), shape: this.lidShape.source, flat: true,
      ...metalOf(deps.work, { metal: [0.72, 0.5, 0.21], inlay: [0.2, 0.12, 0.05] }), rust: [[0.05, 0.2, 0.17], [0.26, 0.56, 0.46]],
    } as const;
    const gear = bakeGear(18, '#c99f52', 4);
    const crank = bakeCrank();
    const [cylinderArt, spineArt, toothArt] = [bakeCylinder(), bakeSpine(), bakeTooth()];
    const cylinder = () => {
      const part = this.part(cylinderArt, HALF);
      const pins = new Graphics();
      pins.scale.set(1 / ART);
      this.pins.push(pins);
      const view = new Container();
      view.addChild(part.mesh, pins);
      return { view, part };
    };
    const comb = () => {
      const spine = this.part(spineArt, HALF);
      const view = new Container();
      this.teeth.push(
        Array.from({ length: TEETH }, (_, i) => {
          const tooth = new Container();
          const mesh = this.part(toothArt, TOOTH_LENGTH / 2).mesh;
          mesh.position.y = -TOOTH_LENGTH / 2;
          tooth.position.set(toothX(i), TOOTH_BASE + 0.01);
          tooth.addChild(mesh);
          view.addChild(tooth);
          return tooth;
        }),
      );
      view.addChild(spine.mesh);
      return { view, part: spine };
    };

    const slotCylinder = cylinder().view;
    const slotComb = comb().view;
    slotCylinder.position.copyFrom(CYLINDER);
    slotComb.position.copyFrom(COMB);
    for (const at of this.screwAt) this.screws.push(this.part(screwArt, this.screwSize, at));
    this.body.view.addChild(
      this.part(bakeCase(), 1).mesh,
      this.addSlot('comb', slotComb, COMB),
      this.addSlot('cylinder', slotCylinder, CYLINDER),
      this.mount('gear', gear, 0.2, CRANK),
      this.mount('crank', crank, 0.24, CRANK),
      ...this.screws.map((s) => s.mesh),
      this.addSlot('lid', this.plate(look).mesh),
    );

    const looseCylinder = cylinder();
    const looseComb = comb();
    this.addLoose('comb', looseComb.view, 0.44, [looseComb.part]);
    this.addLoose('cylinder', looseCylinder.view, 0.46, [looseCylinder.part]);
    this.addLoose('gear', this.part(gear, 0.2), 1);
    this.addLoose('crank', this.part(crank, 0.24), 0.95);
    this.addLoose('hook', this.part(bakePhoto(), 0.36), 1);
    const haze = this.film(this.lidShape, 1);
    const paint = this.film(this.ornament, 2, [0.42, 0.03, 0.06]);
    this.haze = haze.uniforms;
    this.paint = paint.uniforms;
    const lid = new Container();
    lid.addChild(this.plate(look).mesh, paint.mesh, haze.mesh);
    this.addLoose('lid', lid, 0.25);
  }

  protected arrange(step: number, _instant: boolean, generate: Generate) {
    const { slots, loose } = this;
    const whole = step <= 2 || step === 8;
    slots.lid.visible = step <= 1;
    for (const id of ['comb', 'cylinder', 'gear', 'crank']) slots[id].visible = whole;
    this.screws.forEach((s) => (s.mesh.visible = whole));
    this.bend.forEach((_, i) => (this.bend[i] = step <= 3 ? (BENT[i] ?? 0) : 0));
    this.plates.forEach((l) => (l.uniforms.uLayers = step === 0 ? 1 : 0));
    this.haze.uAmount = step === 5 ? 1 : 0;
    this.paint.uAmount = step === 6 ? 1 : step > 6 ? 2 : 0;
    this.shine = step >= 6 ? 1 : 0;

    if (step === 0) generate('crust', this.lidShape);
    if (step === 5) generate('haze', this.lidShape);
    if (step === 6) generate('paint', this.ornament, this.lidShape);

    if (whole) this.show(this.body, FULL);
    if (step === 3) this.show(loose.comb, CLOSE_UP);
    if (step === 4) this.wash(['cylinder', 'gear', 'crank']);
    if (step === 5 || step === 6) this.show(loose.lid, FULL);
    if (step === 7) {
      this.show(this.body, WORK);
      this.tray(['comb', 'gear', 'cylinder', 'crank']);
    }
    if (step === 8) {
      // The open lid stands behind the box.
      this.show(loose.lid, pose(0, -0.44, 0.84));
      this.view.addChildAt(loose.lid.view, 0);
    }
  }

  wind(radians: number) {
    this.play((radians / TAU) * 6);
  }

  /** Turn the cylinder; every pin that passes the comb sounds its tooth. */
  private play(beats: number) {
    const before = Math.floor(this.beat);
    this.beat += beats;
    for (let b = before + 1; b <= Math.floor(this.beat); b++) for (const tooth of this.melody[b % BEATS]) this.strike(tooth);
    this.slots.gear.rotation = this.slots.crank.rotation = (this.beat / 6) * TAU;
  }

  strike(tooth: number) {
    this.pluck[tooth] = 1;
    this.deps.audio.note(SCALE[tooth], tooth < 4 ? 0.09 : 0.12);
  }

  frequency(tooth: number) { return SCALE[tooth]; }

  /** Pad position of a point on a tooth during the close-up; `along` 0 = spine, 1 = tip. */
  toothAt(i: number, along: number): Point {
    const s = CLOSE_UP.s;
    return {
      x: CLOSE_UP.x + (toothX(i) + Math.sin(this.bend[i]) * TOOTH_LENGTH * along) * s,
      y: CLOSE_UP.y + (TOOTH_BASE - Math.cos(this.bend[i]) * TOOTH_LENGTH * along) * s,
    };
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    if (this.running) this.play(dt * 4.4);
    for (let i = 0; i < TEETH; i++) {
      this.pluck[i] *= Math.exp(-6 * dt);
      const angle = this.bend[i] + Math.sin(time * 90 + i) * 0.045 * this.pluck[i];
      for (const comb of this.teeth) comb[i].rotation = angle;
    }
    this.drawPins();
  }

  private drawPins() {
    if (this.pinsDrawn === this.beat) return;
    this.pinsDrawn = this.beat;
    for (const g of this.pins) {
      g.clear();
      this.melody.forEach((teeth, beat) => {
        const a = Math.PI / 2 - ((beat - this.beat) / BEATS) * TAU;
        const depth = Math.cos(a);
        if (depth <= 0.05) return;
        for (const t of teeth) g.circle(toothX(t) * ART, Math.sin(a) * 14, 0.7 + depth * 0.6).fill({ color: 0xfff1c4, alpha: 0.35 + 0.65 * depth });
      });
    }
  }
}

// ---------------------------------------------------------------- steps

/** Straighten the comb: drag a bent tooth back until it rings true. */
class BendStep extends BaseStep<BoxScene> {
  private active = -1;
  private creak = 0;
  private readonly bent = Object.keys(BENT).map(Number);

  enter(sub: readonly number[]) {
    this.active = -1;
    this.bent.forEach((i, n) => { if (sub[n]) this.g.scene.bend[i] = 0; });
  }

  save() { return this.bent.map((i) => (this.g.scene.bend[i] === 0 ? 1 : 0)); }

  private nearest(x: number, y: number, only: (i: number) => boolean) {
    let best = -1;
    let distance = Infinity;
    for (let i = 0; i < TEETH; i++) {
      if (!only(i)) continue;
      // Distance to the whole tooth, not just to its tip.
      for (const along of [0.25, 0.5, 0.75, 1]) {
        const p = this.g.scene.toothAt(i, along);
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < distance) {
          best = i;
          distance = d;
        }
      }
    }
    return { best, distance };
  }

  down(x: number, y: number, keyboard: boolean) {
    const { scene, audio } = this.g;
    audio.tap();
    const bent = this.nearest(x, y, (i) => scene.bend[i] !== 0);
    if (keyboard || bent.distance < 0.17) {
      this.active = bent.best;
      if (this.active >= 0) audio.twang(scene.frequency(this.active));
      return;
    }
    // A straight tooth simply rings.
    const any = this.nearest(x, y, () => true);
    if (any.distance < 0.1) scene.strike(any.best);
  }

  up() { this.active = -1; }

  drag(x0: number, _y0: number, x1: number) {
    if (this.active >= 0) this.push((x1 - x0) / 0.5);
  }

  auto(dt: number) {
    const { scene } = this.g;
    if (this.active < 0) this.active = this.bent.find((i) => scene.bend[i] !== 0) ?? -1;
    if (this.active >= 0) this.push(-Math.sign(scene.bend[this.active]) * dt * 0.6);
  }

  private push(d: number) {
    const { scene, audio, particles } = this.g;
    const i = this.active;
    const before = scene.bend[i];
    const after = Math.max(-0.65, Math.min(0.65, before + d));
    scene.bend[i] = after;
    this.creak += Math.abs(d);
    if (this.creak > 0.09) {
      this.creak = 0;
      audio.twang(scene.frequency(i) * (1 - Math.abs(after) * 0.25));
    }
    if (Math.abs(after) > 0.045 && Math.sign(after) === Math.sign(before)) return;
    scene.bend[i] = 0;
    this.active = -1;
    scene.strike(i);
    audio.snap();
    const tip = scene.toothAt(i, 1);
    particles.sparks(7, 0.1, tip.x, tip.y);
  }

  progress() { return this.save().reduce<number>((a, b) => a + b, 0) / this.bent.length; }

  hint(t: number) {
    const { scene } = this.g;
    const i = this.bent.find((n) => scene.bend[n] !== 0) ?? this.bent[0];
    const from = scene.toothAt(i, 0.95);
    return { x: lerp(from.x, from.x - Math.sin(scene.bend[i]) * 0.5, stroke01(t)), y: from.y };
  }
}

export const createBoxSteps = (g: Game<BoxScene>): Step[] => [
  new RubStep(g, ['brush', 'scraper'], 'mud'),
  new LidStep(g),
  new ScrewStep(g),
  new BendStep(g),
  new WashStep(g, ['cylinder', 'gear', 'crank']),
  new RubStep(g, ['polish'], 'haze'),
  new RubStep(g, ['paint'], 'paint', (t) => ({ x: -0.6 + stroke01(t, 2.4) * 0.35, y: -0.08 - Math.sin(stroke01(t, 2.4) * Math.PI) * 0.1 })),
  new PlaceStep(
    g,
    [{ id: 'cylinder' }, { id: 'gear', reach: 0.18 }, { id: 'comb' }, { id: 'crank', reach: 0.18 }],
    ['comb', 'gear', 'cylinder', 'crank'],
  ),
  new WindStep(g, 4, CRANK),
];


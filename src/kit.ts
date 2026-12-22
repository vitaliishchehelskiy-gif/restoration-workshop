import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { CodeStep, FillStep, MelodyStep, MosaicStep, paintCanvas, PipeStep, RingStep, ScaleStep, Zones, type Picture, type Zone } from './challenges';
import { HammerStep, PickStep, polyline, PumpStep, PuzzleStep, Seams, TraceStep, TuneStep, WireStep, Wires, type Receiver, type SeamLook } from './crafts';
import { bakeScrew, TAU } from './parts';
import { Pen, shade } from './pen';
import type { ItemKind } from './save';
import { createInk, createShape, type Sdf } from './shapes';
import { FULL, ItemScene, WORK, type Generate, type Point, type SceneDeps } from './stage';
import { HoldStep, LidStep, PlaceStep, ReplaceStep, RubStep, ScrewStep, stroke01, WashStep, WindStep, type Game, type Placement, type Step } from './steps';
import type { RubId } from './tools';
import { ART } from './tools';
import { enamel, PAINTS, pickVariant } from './variants';

/** Items described by data: drawings, parts and a list of stages. The scene works out what is visible when. */

/** Main colour, light, dark and accent of one variant. */
export type Tone = readonly [string, string, string, string];

export interface PartSpec {
  draw(pen: Pen, tone: Tone): void;
  half: number;
  at?: Point;
  /** Scale on the tray. */
  tray?: number;
  /** Lies behind the body. */
  under?: boolean;
  /** Part that carries this one and takes it along. */
  rides?: string;
  /** Parts with the same mark may swap places. */
  twin?: string;
  /** Turns together with the crank or the wheels. */
  turns?: number;
}

export type Stage =
  | { do: 'clean'; with: readonly RubId[]; area?: Sdf }
  | { do: 'lid'; id: string }
  | { do: 'screws' | 'dents' | 'wires' | 'polish' | 'pick' | 'paint' | 'tune' | 'fill' }
  | { do: 'wash' | 'fit' | 'order'; ids: readonly string[] }
  | { do: 'swap'; worn: readonly string[]; ids: readonly string[]; tray?: readonly string[] }
  | { do: 'seam'; n: number }
  | { do: 'wind'; turns: number; at: Point }
  | { do: 'hold'; time: number; at: Point; dry?: boolean }
  | { do: 'pump'; count: number }
  | { do: 'rings' | 'mosaic' | 'code'; n: number }
  | { do: 'pipes'; n: number; color?: number }
  | { do: 'melody'; rounds: readonly number[] }
  | { do: 'weigh'; loads: readonly number[] };

export interface Blueprint {
  outline: Sdf;
  tones: readonly Tone[];
  base(pen: Pen, tone: Tone): void;
  parts?: Record<string, PartSpec>;
  seams?: readonly { paths: readonly (readonly number[])[]; look: SeamLook; color?: number }[];
  dents?: readonly (readonly [x: number, y: number, r: number])[];
  screws?: readonly Point[];
  zones?: readonly Zone[];
  palette?: readonly number[];
  wires?: { from: readonly Point[]; to: readonly Point[] };
  /** Ornament to be painted and the point where the hint starts. */
  ink?: Picture;
  inkAt?: Point;
  /** For rings, mosaic and focus. */
  picture?: Picture;
  /** Focus the picture instead of looking at the item. */
  lens?: boolean;
  stages: readonly Stage[];
  /** Tune of the finale: steps of the pentatonic scale, -1 = pause. */
  song?: readonly number[];
  beat?: number;
  /** Everything that moves, drawn anew every frame into `scene.fx`. */
  live?(scene: KitScene, time: number): void;
}

const PENTATONIC = [0, 2, 4, 7, 9];
const noteOf = (n: number) => 261.63 * 2 ** (Math.floor(n / 5) + PENTATONIC[n % 5] / 12);

/** Is a part on the item at the beginning of a stage? The first event tells how the story began. */
function attached(stages: readonly Stage[], id: string, step: number): boolean {
  const events = stages.flatMap((s, i) => {
    if ((s.do === 'fit' || s.do === 'order' || s.do === 'swap') && s.ids.includes(id)) return [{ i, on: true }];
    // A washed part stays off the item until it is fitted again.
    if (s.do === 'wash' && s.ids.includes(id) && stages.some((k, n) => n > i && (k.do === 'fit' || k.do === 'order') && k.ids.includes(id))) return [{ i, on: false }];
    if ((s.do === 'lid' && s.id === id) || (s.do === 'swap' && s.worn.includes(id))) return [{ i, on: false }];
    return [];
  });
  const past = events.filter((e) => e.i < step).pop();
  return past ? past.on : !events[0]?.on;
}

export class KitScene extends ItemScene implements Receiver {
  readonly fx = new Graphics();
  readonly screwAt: readonly Point[];
  readonly dents;
  readonly seams: readonly Seams[];
  readonly wires: Wires | null;
  readonly zones: Zones | null;
  /** 0..1 while something fills up, 1 afterwards. */
  level = 0;
  /** Angle of everything the player winds. */
  angle = 0;
  needle = 0.06;
  signal = 0;
  readonly stations: readonly number[] = [0.38, 0.7, 0.2];
  readonly found = [false, false, false];

  private readonly shape;
  private readonly ink;
  private readonly mud = new Map<number, { shape: ReturnType<typeof createShape>; dirt: ReturnType<KitScene['film']>['uniforms']; rust?: ReturnType<KitScene['film']>['uniforms'] }>();
  private readonly haze: ReturnType<KitScene['film']>['uniforms'];
  private readonly paint?: ReturnType<KitScene['film']>['uniforms'];
  private readonly bruises: Sprite[] = [];
  private readonly gauge = new Graphics();
  private readonly ghosts: Sprite[] = [];
  private stage: Stage['do'] | null = null;
  private step = 0;
  private clock = 0;
  private note = 0;
  private glint = 0;

  constructor(deps: SceneDeps, readonly plan: Blueprint) {
    super(deps);
    const { parts = {}, seams = [], stages } = plan;
    const tone = plan.tones[pickVariant(deps.work, plan.tones.length)];
    this.dents = (plan.dents ?? []).map(([x, y, r]) => ({ x, y, r, depth: 1 }));
    this.screwAt = plan.screws ?? [];
    this.seams = seams.map((s) => new Seams(s.paths.map((p) => polyline(...p)), s.look, s.color));
    this.wires = plan.wires ? new Wires(plan.wires.from, plan.wires.to) : null;
    this.zones = plan.zones ? new Zones(plan.zones, plan.palette!) : null;
    this.shape = createShape(plan.outline);
    this.ink = plan.ink ? createInk(plan.ink) : null;
    this.fx.scale.set(1 / ART);
    this.gauge.scale.set(1 / ART);

    const base = new Pen(1024);
    plan.base(base, tone);
    const under = new Container();
    const over = new Container();
    for (const [id, spec] of Object.entries(parts)) {
      const pen = new Pen(spec.half > 0.5 ? 1024 : spec.half > 0.2 ? 512 : 256);
      spec.draw(pen, tone);
      const art = pen.art();
      const slot = this.mount(id, art, spec.half, spec.at);
      const loose = new Container();
      const piece = this.part(art, spec.half);
      loose.addChild(piece.mesh);
      const carrier = spec.rides && parts[spec.rides].at;
      if (carrier) {
        // The carrier is drawn first; its loose copy shows everything that will be on it at the end.
        const shift = { x: spec.at!.x - carrier.x, y: spec.at!.y - carrier.y };
        slot.position.set(shift.x, shift.y);
        this.slots[spec.rides!].addChild(slot);
        if (attached(stages, id, stages.length)) this.loose[spec.rides!].view.addChild(this.part(art, spec.half, shift).mesh);
      } else {
        (spec.under ? under : over).addChild(slot);
      }
      this.addLoose(id, loose, spec.tray ?? Math.min(1.2, 0.2 / spec.half), [piece]);
    }
    this.body.view.addChild(under, this.part(base.art(), 1).mesh);
    if (this.zones) this.body.view.addChild(this.zones.view);
    if (this.ink) {
      const paint = this.film(this.ink, 2, this.color(deps.work.choice));
      this.paint = paint.uniforms;
      this.body.view.addChild(paint.mesh);
    }
    for (const child of [...this.bruise(), ...this.seams.map((s) => s.view)]) this.body.view.addChild(child);
    if (this.wires) this.body.view.addChild(this.wires.view);
    if (this.zones) this.body.view.addChild(this.zones.marks);
    this.body.view.addChild(over);
    if (this.screwAt.length) {
      const art = bakeScrew();
      for (const at of this.screwAt) this.screws.push(this.part(art, this.screwSize, at));
      this.body.view.addChild(...this.screws.map((s) => s.mesh));
    }
    const haze = this.film(this.shape, 1);
    this.haze = haze.uniforms;
    this.body.view.addChild(this.fx, haze.mesh);
    stages.forEach((s, i) => {
      if (s.do !== 'clean') return;
      const shape = s.area ? createShape(s.area) : this.shape;
      const rust = s.with.includes('scraper') ? this.film(shape, 3) : undefined;
      const dirt = this.film(shape, 0);
      this.mud.set(i, { shape, dirt: dirt.uniforms, rust: rust?.uniforms });
      if (rust) this.body.view.addChild(rust.mesh);
      this.body.view.addChild(dirt.mesh);
    });
    if (plan.lens && plan.picture) {
      const texture = Texture.from(paintCanvas(640, (g) => {
        g.beginPath();
        g.arc(0, 0, 0.98, 0, TAU);
        g.clip();
        plan.picture!(g);
      }));
      this.own(texture.source);
      for (let i = 0; i < 3; i++) {
        const ghost = new Sprite(texture);
        ghost.anchor.set(0.5);
        ghost.scale.set(1.16 / 640);
        this.ghosts.push(ghost);
      }
      this.view.addChild(...this.ghosts);
    }
    this.view.addChild(this.gauge);
  }

  private color(choice: number) {
    const paints = PAINTS[this.deps.work.kind];
    return enamel(paints ? paints[Math.max(0, choice)] : 0x1c4fa3);
  }

  /** Shaded hollows that fade out under the hammer. */
  private bruise(): Sprite[] {
    if (!this.dents.length) return [];
    const texture = Texture.from(paintCanvas(128, (g) => {
      const blot = (x: number, y: number, r: number, color: string, alpha: number) => {
        const shadow = g.createRadialGradient(x, y, 0, x, y, r);
        shadow.addColorStop(0, `rgba(${color},${alpha})`);
        shadow.addColorStop(1, `rgba(${color},0)`);
        g.fillStyle = shadow;
        g.fillRect(-1, -1, 2, 2);
      };
      blot(0.22, 0.26, 0.7, '255,240,210', 0.6);
      blot(-0.1, -0.12, 0.84, '18,9,4', 0.9);
    }));
    this.own(texture.source);
    this.bruises.push(...this.dents.map(({ x, y, r }) => {
      const s = new Sprite(texture);
      s.anchor.set(0.5);
      s.scale.set((r * 3) / 128);
      s.position.set(x, y);
      return s;
    }));
    return this.bruises;
  }

  choose(index: number) {
    if (!this.paint) return;
    this.paint.uPaint = new Float32Array(this.color(index));
    this.paint.uAmount = 2;
  }

  wind(radians: number, progress: number) {
    this.angle += radians;
    this.level = progress;
  }

  /** How far the first stage of this kind has come: 0 before it, 1 from its end on. */
  share(what: Stage['do']): number {
    const at = this.plan.stages.findIndex((s) => s.do === what);
    return this.running || this.step > at ? 1 : this.step === at ? this.level : 0;
  }

  /** Warm light on the bench around a point of the item. */
  glow(x: number, y: number, power: number, night = 0.4) {
    this.deps.uniforms.uniforms.uFlame = new Float32Array([x, y, power, night * power]);
  }

  tuned(station: number) { this.deps.audio.note(noteOf(5 + station * 2), 0.16); }

  setHints(dirt: number, rust: number) {
    super.setHints(dirt, rust);
    for (const { rust: film } of this.mud.values()) if (film) film.uHint = rust;
  }

  protected arrange(step: number, _instant: boolean, generate: Generate) {
    const { stages, parts = {} } = this.plan;
    const now = stages[step];
    this.stage = now.do;
    this.step = step;
    const first = (what: Stage['do']) => stages.findIndex((s) => s.do === what);
    for (const id of Object.keys(parts)) this.slots[id].visible = attached(stages, id, step);
    this.screws.forEach((s) => (s.mesh.visible = step <= first('screws')));
    this.dents.forEach((d) => (d.depth = step <= first('dents') ? 1 : 0));
    this.seams.forEach((s, n) => {
      const at = stages.findIndex((k) => k.do === 'seam' && k.n === n);
      s.set(step > at ? 'done' : step === at || this.plan.seams![n].look !== 'thread' ? 'open' : 'none');
    });
    if (this.wires) {
      // Closed under the lid afterwards; without a lid there is nothing to hide them.
      const lid = stages.find((s) => s.do === 'lid');
      this.wires.view.visible = step === first('wires') || (step > first('wires') && !!lid && !attached(stages, lid.id, step));
      this.wires.linked.fill(step > first('wires'));
      this.wires.redraw(0);
    }
    if (this.zones) {
      this.zones.set(step > first('fill'));
      this.zones.mark(false);
    }
    for (const [i, { dirt, rust }] of this.mud) {
      dirt.uAmount = i === step ? 1 : 0;
      if (rust) rust.uAmount = i === step ? 1 : 0;
    }
    this.haze.uAmount = now.do === 'polish' ? 1 : 0;
    if (this.paint) this.paint.uAmount = now.do === 'paint' ? 1 : step > first('paint') ? 2 : 0;
    this.extras.alpha = 1;
    this.found.fill(false);
    this.signal = 0;
    this.level = 0;

    const area = this.mud.get(step);
    if (area) generate(area.rust ? 'crust' : 'mud', area.shape);
    if (now.do === 'polish') generate('haze', this.shape);
    if (now.do === 'paint') generate('paint', this.ink!, this.shape);
    switch (now.do) {
      case 'wash': return this.wash(now.ids);
      // Puzzles need the whole pad.
      case 'rings': case 'pipes': case 'mosaic': case 'code': case 'weigh': return;
      case 'fit': case 'order': case 'swap':
        this.show(this.body, WORK);
        return this.tray(trayOf(now));
      case 'pick': case 'fill': case 'melody': return this.show(this.body, WORK);
      case 'tune': return this.plan.lens ? undefined : this.show(this.body, WORK);
      default: this.show(this.body, FULL);
    }
  }

  finale() {
    super.finale();
    this.level = 1;
    this.found.fill(true);
    this.clock = this.note = 0;
    if (this.paint) this.paint.uAmount = 2;
    if (this.wires) this.wires.view.visible = false;
    this.body.to(FULL, 5);
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    const { parts = {}, song, beat = 0.24, live } = this.plan;
    this.bruises.forEach((b, i) => (b.alpha += (this.dents[i].depth - b.alpha) * (1 - Math.exp(-18 * dt))));
    if (this.running) {
      this.angle += dt * 2.2;
      // The last puzzle gives way to the item.
      this.extras.alpha = Math.max(0, this.extras.alpha - dt * 3);
    }
    for (const [id, spec] of Object.entries(parts)) if (spec.turns) this.slots[id].rotation = this.angle * spec.turns;
    this.fx.clear();
    live?.(this, time);
    this.drawGauge(time);
    if (!this.running) return;
    this.glint += dt;
    if (this.glint > 3) {
      this.glint = 0;
      this.sweep();
    }
    this.clock += dt;
    if (!song || this.clock < beat) return;
    this.clock = 0;
    const n = song[this.note++ % song.length];
    if (n < 0) return;
    this.deps.audio.note(noteOf(n), 0.1);
    if (this.note % 4 === 1) this.deps.audio.note(noteOf(n) / 2, 0.06);
    this.body.kick(0.006);
  }

  /** Scale with a pointer for tuning and focusing. */
  private drawGauge(time: number) {
    const g = this.gauge.clear();
    const on = this.stage === 'tune' && !this.running && this.step < this.plan.stages.length;
    this.ghosts.forEach((ghost, i) => {
      ghost.visible = on;
      const goal = this.stations.reduce((best, s, n) => (!this.found[n] && Math.abs(s - this.needle) < Math.abs(best - this.needle) ? s : best), 9);
      const off = goal === 9 ? 0 : Math.max(0, Math.abs(goal - this.needle) - 0.02);
      const a = (i / 3) * TAU;
      ghost.position.set(Math.cos(a) * off * 0.5, -0.24 + Math.sin(a) * off * 0.5);
      ghost.alpha = i ? Math.max(0.25, 0.5 - off * 0.3) : 1;
    });
    if (!on) return;
    if (this.plan.lens) g.circle(0, -24, 60).stroke({ width: 6, color: 0x2a1b12 }).circle(0, -24, 60).stroke({ width: 2.5, color: 0xd0a659 });
    g.roundRect(-62, 48, 124, 24, 8).fill(0xf1e4c4).stroke({ width: 3, color: 0x8a5a2a });
    for (let i = 0; i <= 20; i++) g.rect(-56 + i * 5.6, 52, 0.9, i % 5 ? 5 : 9).fill(0x4a3520);
    this.stations.forEach((s, i) => g.circle(-56 + s * 112, 66, 2.4).fill(this.found[i] ? 0x3fae5a : 0xc9b489));
    g.rect(-57 + this.needle * 112, 49, 2, 22).fill(0xc22a1c);
    const lamp = this.signal > 0.55 ? 0x7dffa0 : this.signal > 0 ? 0xffc766 : 0x6b4a36;
    g.circle(0, 82, 5 + (this.signal > 0.55 ? Math.sin(time * 9) : 0)).fill(lamp).stroke({ width: 1.6, color: 0xd0a659 });
  }
}

const trayOf = (s: Extract<Stage, { do: 'fit' | 'order' | 'wash' | 'swap' }>): readonly string[] => {
  if (s.do === 'swap') return s.tray ?? s.ids;
  // The right order must not lie there from left to right.
  return s.do === 'order' ? s.ids.map((_, i) => s.ids[(i * 2 + 1) % (s.ids.length + Number(s.ids.length % 2 === 0))]) : s.ids;
};

export function createKitSteps(g: Game<KitScene>): Step[] {
  const { scene } = g;
  const { plan } = scene;
  const place = (id: string): Placement => {
    const spec = plan.parts![id];
    return { id, reach: Math.max(0.13, Math.min(0.24, spec.half * 0.5)), kind: spec.twin };
  };
  const at = plan.inkAt ?? { x: 0, y: 0 };
  return plan.stages.map((s): Step => {
    switch (s.do) {
      case 'clean': return new RubStep(g, s.with, 'mud');
      case 'polish': return new RubStep(g, ['polish'], 'haze');
      case 'paint': return new RubStep(g, ['paint'], 'paint', (t) => ({ x: at.x - 0.3 + stroke01(t, 2.4) * 0.6, y: at.y + Math.sin(t * 5) * 0.05 }));
      case 'lid': return new LidStep(g, s.id);
      case 'screws': return new ScrewStep(g);
      case 'dents': return new HammerStep(g);
      case 'wires': return new WireStep(g, scene.wires!);
      case 'pick': return new PickStep(g, PAINTS[g.work.kind]!, (i) => scene.choose(i));
      case 'tune': return new TuneStep(g as unknown as Game<Receiver>);
      case 'fill': return new FillStep(g, scene.zones!);
      case 'wash': return new WashStep(g, s.ids);
      case 'fit': return new PuzzleStep(g, s.ids.map(place));
      case 'order': return new PlaceStep(g, s.ids.map(place), trayOf(s));
      case 'swap': return new ReplaceStep(g, s.worn, s.ids.map(place), trayOf(s));
      case 'seam': return new TraceStep(g, scene.seams[s.n], plan.seams![s.n].look);
      case 'wind': return new WindStep(g, s.turns, s.at);
      case 'hold': return new HoldStep(g, s.time, s.at, (level) => { scene.level = level; }, s.dry);
      case 'pump': return new PumpStep(g, s.count, (level) => { scene.level = level; });
      case 'rings': return new RingStep(g, plan.picture!, s.n);
      case 'mosaic': return new MosaicStep(g, plan.picture!, s.n);
      case 'code': return new CodeStep(g, s.n);
      case 'pipes': return new PipeStep(g, s.n, s.color ?? 0x5fc4e8);
      case 'melody': return new MelodyStep(g, s.rounds);
      case 'weigh': return new ScaleStep(g, s.loads);
    }
  });
}

/** Flat picture of the finished item for the shelf, or its dark silhouette. */
export function drawKitIcon(plan: Blueprint, kind: ItemKind, found: boolean): HTMLCanvasElement {
  const size = 192;
  const [tone] = plan.tones;
  const pen = new Pen(size);
  const parts = Object.entries(plan.parts ?? {}).filter(([id, s]) => attached(plan.stages, id, plan.stages.length) && (!s.rides || attached(plan.stages, s.rides, plan.stages.length)));
  const draw = (under: boolean) => parts.filter(([, s]) => !!s.under === under).forEach(([, spec]) => {
    const own = new Pen(Math.max(24, Math.round(size * spec.half)));
    spec.draw(own, tone);
    const { x, y } = spec.at ?? { x: 0, y: 0 };
    pen.plate.color.drawImage(own.plate.color.canvas, x - spec.half, y - spec.half, spec.half * 2, spec.half * 2);
  });
  draw(true);
  plan.base(pen, tone);
  const g = pen.plate.color;
  g.globalCompositeOperation = 'multiply';
  for (const { points, color } of plan.zones ?? []) {
    g.fillStyle = `#${plan.palette![color].toString(16).padStart(6, '0')}`;
    g.beginPath();
    for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
    g.fill();
  }
  g.globalCompositeOperation = 'source-over';
  if (plan.ink) {
    g.fillStyle = g.strokeStyle = shade(`#${(PAINTS[kind]?.[0] ?? 0x1c4fa3).toString(16).padStart(6, '0')}`, 0.1);
    plan.ink(g);
  }
  draw(false);
  if (!found) {
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = '#4b3626';
    g.fillRect(-1, -1, 2, 2);
  }
  return g.canvas;
}

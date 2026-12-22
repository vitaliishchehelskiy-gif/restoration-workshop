import { Container } from 'pixi.js';
import { circle, Plate, roundRect, TAU, type PartArt } from './parts';
import { RUST_TONES, type PlateLook } from './shaders';
import { contour, createInk, createShape, FORMS, type FormId, type Sdf } from './shapes';
import { HammerStep, PickStep, polyline, Seams, TraceStep, type SeamLook } from './crafts';
import { PlaceStep, RubStep, stroke01, type Game, type Step } from './steps';
import { FULL, ItemScene, WORK, type Dent, type Generate, type Point, type SceneDeps } from './stage';
import { bakeEngraving, createRng } from './textures';
import { enamel, PAINTS } from './variants';

/** Customers' orders: a random mix of form, metal, pattern and damage. */

type Rgb = readonly [number, number, number];
const VERDIGRIS: PlateLook['rust'] = [[0.05, 0.2, 0.17], [0.28, 0.58, 0.48]];
const TARNISH: PlateLook['rust'] = [[0.05, 0.045, 0.06], [0.27, 0.23, 0.24]];

const METALS = {
  steel: { metal: [0.5, 0.53, 0.57], inlay: [0.12, 0.13, 0.16], rust: RUST_TONES },
  copper: { metal: [0.78, 0.42, 0.25], inlay: [0.22, 0.09, 0.05], rust: VERDIGRIS },
  brass: { metal: [0.76, 0.56, 0.25], inlay: [0.22, 0.13, 0.05], rust: VERDIGRIS },
  silver: { metal: [0.76, 0.77, 0.8], inlay: [0.16, 0.16, 0.2], rust: TARNISH },
  gold: { metal: [0.98, 0.72, 0.26], inlay: [0.36, 0.18, 0.04], rust: TARNISH },
} as const satisfies Record<string, { metal: Rgb; inlay: Rgb; rust: PlateLook['rust'] }>;

const ENAMELS: Rgb[] = [[0.03, 0.12, 0.38], [0.42, 0.03, 0.06], [0.02, 0.26, 0.16], [0.24, 0.05, 0.32], [0.03, 0.25, 0.32]];
const COLORS = PAINTS.order!;
const STONES = ['#c21c3a', '#1f58c9', '#12935a', '#8b35c4', '#e08a12'];

/** Patterns are drawn relative to the outline, so any pattern fits any form. */
const PATTERNS: ((g: CanvasRenderingContext2D, sdf: Sdf) => void)[] = [
  // Rays from the centre to the rim.
  (g, sdf) => {
    const rim = contour(sdf, 0.17, 24);
    g.lineWidth = 0.03;
    rim.forEach(([x, y], i) => {
      const k = i % 2 ? 0.8 : 1;
      g.beginPath();
      g.moveTo(x * 0.5, y * 0.5);
      g.lineTo(x * k, y * k);
      g.stroke();
    });
    ring(g, sdf, 0.43);
  },
  // A garland of leaves.
  (g, sdf) => {
    ring(g, sdf, 0.27);
    const line = contour(sdf, 0.27, 32);
    line.forEach(([x, y], i) => {
      const [nx, ny] = line[(i + 1) % line.length];
      const a = Math.atan2(ny - y, nx - x) + (i % 2 ? 0.8 : -0.8);
      g.beginPath();
      g.ellipse(x + Math.cos(a) * 0.055, y + Math.sin(a) * 0.055, 0.052, 0.02, a, 0, TAU);
      g.fill();
    });
    ring(g, sdf, 0.42);
  },
  // Waves following the rim.
  (g, sdf) => {
    g.lineWidth = 0.026;
    for (const inset of [0.21, 0.32]) {
      const line = contour(sdf, inset, 240);
      g.beginPath();
      line.forEach(([x, y], i) => {
        const k = 1 + 0.05 * Math.sin((i / 240) * TAU * 14 + inset * 20);
        g.lineTo(x * k, y * k);
      });
      g.closePath();
      g.stroke();
    }
    ring(g, sdf, 0.43);
  },
  // Beads between two lines.
  (g, sdf) => {
    ring(g, sdf, 0.17);
    ring(g, sdf, 0.35);
    contour(sdf, 0.26, 28).forEach(([x, y], i) => {
      g.beginPath();
      g.arc(x, y, i % 2 ? 0.018 : 0.032, 0, TAU);
      g.fill();
    });
  },
];

function ring(g: CanvasRenderingContext2D, sdf: Sdf, inset: number) {
  g.lineWidth = 0.022;
  g.beginPath();
  for (const [x, y] of contour(sdf, inset)) g.lineTo(x, y);
  g.closePath();
  g.stroke();
}

/** Seats for the stones; every stone has its own shape, so it is clear which one fits. */
const GEMS = [
  { id: 'gemRound', x: 0, y: -0.1, half: 0.18 },
  { id: 'gemSquare', x: -0.22, y: 0.2, half: 0.13 },
  { id: 'gemDrop', x: 0.22, y: 0.2, half: 0.14 },
] as const;
type GemId = (typeof GEMS)[number]['id'];

function gemPath(id: GemId, k: number): Path2D {
  if (id === 'gemRound') return circle(0, 0, 0.8 * k);
  if (id === 'gemSquare') return roundRect(-0.72 * k, -0.72 * k, 1.44 * k, 1.44 * k, 0.16 * k);
  const path = new Path2D();
  path.moveTo(0, -0.95 * k);
  path.bezierCurveTo(0.15 * k, -0.45 * k, 0.72 * k, -0.1 * k, 0.66 * k, 0.32 * k);
  path.bezierCurveTo(0.58 * k, 0.95 * k, -0.58 * k, 0.95 * k, -0.66 * k, 0.32 * k);
  path.bezierCurveTo(-0.72 * k, -0.1 * k, -0.15 * k, -0.45 * k, 0, -0.95 * k);
  path.closePath();
  return path;
}

function bakeGem(id: GemId, color: string): PartArt {
  const p = new Plate(256);
  p.fill(gemPath(id, 1), { color, h: 0.45 });
  for (const g of [p.color, p.data]) {
    g.save();
    g.clip(gemPath(id, 1));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 0.2;
    const facet = new Path2D();
    facet.moveTo(0, 0);
    facet.lineTo(Math.cos(a) * 1.2, Math.sin(a) * 1.2);
    facet.lineTo(Math.cos(a + TAU / 8) * 1.2, Math.sin(a + TAU / 8) * 1.2);
    facet.closePath();
    const light = 0.5 - 0.5 * Math.cos(a - 2.4 + Math.PI);
    p.fill(facet, { color: i % 2 ? `rgba(255,255,255,${0.05 + light * 0.3})` : `rgba(0,0,0,${0.3 - light * 0.25})`, h: 0.45 + 0.1 * (i % 2) });
  }
  p.fill(gemPath(id, 0.52), { color: 'rgba(255,255,255,0.22)', h: 0.7 });
  p.fill(circle(-0.2, -0.24, 0.1), { color: 'rgba(255,255,255,0.85)', h: 0.75 });
  for (const g of [p.color, p.data]) g.restore();
  p.line(gemPath(id, 1), 0.05, { color: 'rgba(255,255,255,0.35)', h: 0.4 });
  return p.art();
}

function bakeSeat(id: GemId, metal: string): PartArt {
  const p = new Plate(256);
  p.fill(gemPath(id, 1.18), { color: metal, h: 0.75, metal: 1 });
  p.fill(gemPath(id, 0.98), { color: '#1d140d', h: 0.12, metal: 0.4 });
  return p.art();
}

// ---------------------------------------------------------------- order

const FORM_IDS = (Object.keys(FORMS) as FormId[]).filter((f) => f !== 'star');

export interface Order {
  form: FormId;
  metal: keyof typeof METALS;
  pattern: number;
  enamel: Rgb;
  stones: string[];
  /** Rusted through or only covered with soot. */
  cover: 'rust' | 'soot';
  loss: 'enamel' | 'gems' | 'both';
  /** Larger orders are also bent and cracked. */
  dents: Dent[];
  cracks: Point[][];
  seam: SeamLook;
  pick: boolean;
}

/** Cracks run from the rim towards the middle, dents lie between them. */
function damage(rng: () => number, sdf: Sdf) {
  const rim = contour(sdf, 0.05, 90);
  const turn = Math.floor(rng() * 30);
  const at = (i: number, k: number) => {
    const [x, y] = rim[(i + 90) % 90];
    return { x: x * k, y: y * k };
  };
  const cracks = [0, 30, 60].map((start) => {
    const line = [1, 0.88, 0.76, 0.64, 0.52].map((k, n) => at(turn + start + (n % 2 ? 1 : -1) + Math.round(rng() * 3 - 1.5), k));
    return polyline(...line.flatMap(({ x, y }) => [x, y]));
  });
  const dents = [15, 45, 75].map((start): Dent => ({ ...at(turn + start + Math.round(rng() * 8 - 4), 0.6 + rng() * 0.12), r: 0.12, depth: 1 }));
  return { cracks, dents };
}

/** The same seed always gives the same order. */
export function createOrder(seed: number, golden: boolean, size = 0): Order {
  const rng = createRng(seed ^ 0x5eed);
  const pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)];
  const first = Math.floor(rng() * STONES.length);
  const order = {
    form: golden ? ('star' as const) : pick(FORM_IDS),
    metal: golden ? ('gold' as const) : pick(['steel', 'copper', 'brass', 'silver'] as const),
    pattern: Math.floor(rng() * PATTERNS.length),
    enamel: pick(ENAMELS),
    stones: GEMS.map((_, i) => STONES[(first + i * 2) % STONES.length]),
    cover: golden || rng() < 0.65 ? ('rust' as const) : ('soot' as const),
    loss: golden ? ('both' as const) : pick(['enamel', 'gems'] as const),
  };
  const { dents, cracks } = damage(rng, FORMS[order.form]);
  const bent = rng() < 0.5;
  return {
    ...order,
    loss: size > 1 ? 'both' : size ? 'enamel' : order.loss,
    dents: size > 1 || (size === 1 && bent) ? dents : [],
    cracks: size > 1 || (size === 1 && !bent) ? cracks : [],
    seam: rng() < 0.5 ? 'gold' : 'solder',
    pick: size > 0,
  };
}

type Stage = 'clean' | 'dents' | 'crack' | 'polish' | 'pick' | 'enamel' | 'gems';
const stagesOf = (order: Order): Stage[] => [
  'clean',
  ...(order.dents.length ? (['dents'] as const) : []),
  ...(order.cracks.length ? (['crack'] as const) : []),
  'polish',
  ...(order.pick ? (['pick'] as const) : []),
  ...(order.loss !== 'gems' ? (['enamel'] as const) : []),
  ...(order.loss !== 'enamel' ? (['gems'] as const) : []),
];

export class TrinketScene extends ItemScene {
  readonly stages: Stage[];
  readonly dents: Dent[];
  readonly cracks: Seams;
  private readonly shape;
  private readonly ink;
  private readonly haze: ReturnType<TrinketScene['film']>['uniforms'];
  private readonly paint: ReturnType<TrinketScene['film']>['uniforms'];
  private readonly gems: GemId[];
  private glint = 0;

  constructor(deps: SceneDeps, readonly order: Order) {
    super(deps);
    this.stages = stagesOf(order);
    this.dents = order.dents;
    this.cracks = new Seams(order.cracks, order.seam);
    const sdf = FORMS[order.form];
    const pattern = (g: CanvasRenderingContext2D) => PATTERNS[order.pattern](g, sdf);
    this.shape = createShape(sdf);
    this.ink = createInk(pattern);
    const { metal, inlay, rust } = METALS[order.metal];
    const haze = this.film(this.shape, 1);
    const paint = this.film(this.ink, 2, order.pick ? enamel(COLORS[Math.max(0, deps.work.choice)]) : order.enamel);
    this.haze = haze.uniforms;
    this.paint = paint.uniforms;
    this.body.view.addChild(this.plate({ engrave: bakeEngraving(pattern), shape: this.shape.source, metal, inlay, rust }).mesh, paint.mesh, this.cracks.view);

    this.gems = this.stages.includes('gems') ? GEMS.map((g) => g.id) : [];
    const css = `rgb(${metal.map((v) => Math.round(v * 255)).join()})`;
    const slots = new Container();
    GEMS.forEach(({ id, x, y, half }, i) => {
      if (!this.gems.length) return;
      const at: Point = { x, y };
      const art = bakeGem(id, order.stones[i]);
      this.body.view.addChild(this.part(bakeSeat(id, css), half, at).mesh);
      slots.addChild(this.mount(id, art, half, at));
      this.addLoose(id, this.part(art, half), 1.15);
    });
    this.body.view.addChild(slots, haze.mesh);
  }

  choose(index: number) {
    this.paint.uPaint = new Float32Array(enamel(COLORS[index]));
    this.paint.uAmount = 2;
  }

  protected arrange(step: number, _instant: boolean, generate: Generate) {
    const stage = this.stages[step];
    const passed = (s: Stage) => this.stages.includes(s) && this.stages.indexOf(s) < step;
    this.plates.forEach((l) => (l.uniforms.uLayers = stage === 'clean' ? 1 : 0));
    this.dents.forEach((d) => (d.depth = passed('dents') ? 0 : 1));
    this.cracks.set(passed('crack') ? 'done' : step > 0 ? 'open' : 'none');
    this.haze.uAmount = stage === 'polish' ? 1 : 0;
    this.paint.uAmount = stage === 'enamel' ? 1 : passed('enamel') ? 2 : 0;
    this.shine = passed('polish') ? 1 : 0;
    for (const id of this.gems) this.slots[id].visible = false;
    if (stage === 'clean') generate(this.order.cover === 'rust' ? 'crust' : 'mud', this.shape);
    if (stage === 'polish') generate('haze', this.shape);
    if (stage === 'enamel') generate('paint', this.ink, this.shape);
    this.show(this.body, stage === 'gems' || stage === 'pick' ? WORK : FULL);
    if (stage === 'gems') this.tray(['gemDrop', 'gemRound', 'gemSquare']);
  }

  finale() {
    super.finale();
    if (this.stages.includes('enamel')) this.paint.uAmount = 2;
    this.body.to(FULL, 5);
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    if (!this.running) return;
    this.glint += dt;
    this.body.target = { ...FULL, r: Math.sin(time * 1.1) * 0.07 };
    if (this.glint > 2.6) {
      this.glint = 0;
      this.sweep();
    }
  }
}

export const createTrinketSteps = (g: Game<TrinketScene>): Step[] =>
  g.scene.stages.map((stage) => {
    switch (stage) {
      case 'clean': return new RubStep(g, g.scene.order.cover === 'rust' ? ['brush', 'scraper'] : ['cloth'], 'mud');
      case 'dents': return new HammerStep(g);
      case 'crack': return new TraceStep(g, g.scene.cracks, g.scene.order.seam);
      case 'pick': return new PickStep(g, COLORS, (i) => g.scene.choose(i));
      case 'polish': return new RubStep(g, ['polish'], 'haze');
      case 'enamel': return new RubStep(g, ['paint'], 'paint', (t) => {
        const a = -Math.PI / 2 + stroke01(t, 2.4) * 1.6;
        return { x: Math.cos(a) * 0.55, y: Math.sin(a) * 0.55 };
      });
      case 'gems': return new PlaceStep(g, GEMS.map(({ id }) => ({ id, reach: 0.15 })), ['gemDrop', 'gemRound', 'gemSquare']);
    }
  });

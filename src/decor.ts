import { Container, Graphics } from 'pixi.js';
import { drawPad } from './icons';
import type { Profile } from './save';
import { ART, drawSample } from './tools';

/** Things for the workshop that coins can buy: they change the look, never the work. */

type Rgb = readonly [number, number, number];
/** Bench boards: dark and light tone. */
export const WOODS: readonly (readonly [Rgb, Rgb])[] = [
  [[0.17, 0.095, 0.055], [0.4, 0.24, 0.135]],
  [[0.27, 0.18, 0.1], [0.62, 0.45, 0.27]],
  [[0.13, 0.035, 0.03], [0.36, 0.12, 0.085]],
  [[0.05, 0.055, 0.075], [0.17, 0.19, 0.25]],
];

export type Kind = 'wood' | 'pad' | 'skin' | 'prop' | 'lights';
export interface Good { id: string; kind: Kind; index: number; price: number }

const list = (kind: Kind, prices: readonly number[]): Good[] => prices.map((price, index) => ({ id: `${kind}${index}`, kind, index, price }));
const PROPS = ['plant', 'mug', 'candle', 'cat'] as const;
type PropId = (typeof PROPS)[number];

export const GOODS: readonly Good[] = [
  ...PROPS.map((id, index): Good => ({ id, kind: 'prop', index, price: [400, 250, 700, 1500][index] })),
  ...list('wood', [0, 300, 600, 900]),
  ...list('pad', [0, 100, 150, 200, 250, 300, 350, 400]),
  ...list('skin', [0, 250, 500, 1000]),
];
export const LIGHT_PRICES = [300, 800, 2000];

export const isOwned = (p: Profile, good: Good) => good.price === 0 || p.owned.includes(good.id);
export const isOn = (p: Profile, good: Good) => (good.kind === 'prop' ? p.props.includes(good.id) : p[good.kind as 'wood' | 'pad' | 'skin'] === good.index);

/** Buy when needed, then put it on the bench; props can also be put away again. */
export function useGood(p: Profile, good: Good): 'bought' | 'changed' {
  const bought = !isOwned(p, good);
  if (bought) {
    p.coins -= good.price;
    p.owned.push(good.id);
  }
  if (good.kind !== 'prop') p[good.kind as 'wood' | 'pad' | 'skin'] = good.index;
  else p.props = p.props.includes(good.id) ? p.props.filter((id) => id !== good.id) : [...p.props, good.id];
  return bought ? 'bought' : 'changed';
}

// ---------------------------------------------------------------- art, seen from above, about 20 units in radius

function drawPlant(g: Graphics) {
  g.ellipse(2, 3, 15, 14).fill({ color: 0x000000, alpha: 0.35 });
  g.circle(0, 0, 13).fill(0xb5623a).circle(0, 0, 10.5).fill(0x3a2417);
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 7 - ring * 2; i++) {
      const a = i * ((Math.PI * 2) / (7 - ring * 2)) + ring * 0.5;
      const l = ring ? 12 : 20;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      g.moveTo(0, 0).quadraticCurveTo(c * l * 0.5 - s * 6, s * l * 0.5 + c * 6, c * l, s * l).quadraticCurveTo(c * l * 0.5 + s * 6, s * l * 0.5 - c * 6, 0, 0).fill(ring ? 0x7fb95a : 0x4c8a42);
      g.moveTo(0, 0).lineTo(c * l * 0.85, s * l * 0.85).stroke({ width: 0.8, color: 0xc4e59a, alpha: 0.6 });
    }
  }
}

function drawMug(g: Graphics) {
  g.ellipse(2, 3, 16, 15).fill({ color: 0x000000, alpha: 0.35 });
  g.circle(0, 0, 17).fill(0xe9dfc8).circle(0, 0, 13.5).stroke({ width: 1, color: 0xb9a987 });
  g.moveTo(8, 6).bezierCurveTo(20, 8, 19, 18, 6, 9).stroke({ width: 3.4, color: 0x3d6f94, cap: 'round' });
  g.circle(0, 0, 11).fill(0x3d6f94).circle(0, 0, 9).fill(0x8a4a1c);
  g.ellipse(-2.5, -3, 4, 2.2).fill({ color: 0xffd9a0, alpha: 0.5 });
}

function drawCandle(g: Graphics) {
  g.ellipse(2, 3, 15, 14).fill({ color: 0x000000, alpha: 0.35 });
  g.circle(0, 0, 15).fill(0xa87a33).circle(0, 0, 12.5).fill(0xd7a850).circle(0, 0, 9.5).fill(0xf3e7cc);
  g.circle(0, 0, 6).fill({ color: 0xffd98a, alpha: 0.8 });
}

function drawCat(g: Graphics) {
  const [coat, dark, light] = [0xd98a43, 0xa85f27, 0xf2c48c];
  g.ellipse(2, 3, 20, 17).fill({ color: 0x000000, alpha: 0.35 });
  g.ellipse(0, 0, 20, 16.5).fill(coat);
  for (const x of [-7, -1, 5]) g.moveTo(x, -15).quadraticCurveTo(x + 3, -9, x + 1, -4).stroke({ width: 2.6, color: dark, cap: 'round' });
  g.moveTo(17, 5).bezierCurveTo(14, 18, -4, 17, -13, 13).stroke({ width: 6.5, color: dark, cap: 'round' });
  g.moveTo(-11, 13.5).lineTo(-13, 13).stroke({ width: 6, color: light, cap: 'round' });
  // Head on the paws.
  g.poly([-17, -3, -17, -12, -10, -7]).poly([-1, -3, -1, -12, -8, -7]).fill(dark);
  g.ellipse(-9, 1, 9.5, 8.2).fill(coat).ellipse(-9, 4.4, 4.6, 3.2).fill(light);
  for (const x of [-13, -5]) g.moveTo(x - 2, 0).quadraticCurveTo(x, 2, x + 2, 0).stroke({ width: 1.2, color: 0x3a2010, cap: 'round' });
  g.poly([-10.2, 2.6, -7.8, 2.6, -9, 4]).fill(0xb5533f);
  for (const s of [-1, 1]) g.moveTo(-9 + s * 4, 4).lineTo(-9 + s * 11, 3).moveTo(-9 + s * 4, 5).lineTo(-9 + s * 11, 6).stroke({ width: 0.5, color: 0xffffff, alpha: 0.8 });
}

const PROP_ART: Record<PropId, (g: Graphics) => void> = { plant: drawPlant, mug: drawMug, candle: drawCandle, cat: drawCat };

/** Icon for the shop in a -50..50 box. */
export function drawGood(good: Good): Graphics {
  if (good.kind === 'pad') return drawPad(good.index);
  if (good.kind === 'wood') {
    const [dark, light] = WOODS[good.index].map((c) => c.map((v) => v ** 0.75) as [number, number, number]);
    const g = new Graphics().roundRect(-36, -30, 72, 60, 6).fill(light);
    for (const y of [-20, -4, 12]) g.moveTo(-34, y).bezierCurveTo(-12, y - 7, 8, y + 8, 34, y + 1).stroke({ width: 4, color: dark, alpha: 0.7 });
    return g.rect(-36, -11, 72, 2).rect(-36, 9, 72, 2).fill(dark);
  }
  if (good.kind === 'skin') {
    const g = drawSample(good.index);
    g.scale.set(0.95);
    g.position.set(-25, -28);
    return g;
  }
  const g = new Graphics();
  PROP_ART[PROPS[good.index]](g);
  g.scale.set(1.75);
  return g;
}

export function drawLamp(level: number): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 27;
    const on = i < level;
    if (on) g.poly([x - 6, -4, x + 6, -4, x + 15, 26, x - 15, 26]).fill({ color: 0xffdf8a, alpha: 0.4 });
    g.rect(x - 1, -36, 2, 18).fill(0x8a6743).poly([x - 5, -20, x + 5, -20, x + 11, -5, x - 11, -5]).fill(on ? 0xe0a83c : 0x6b5747);
    g.circle(x, -3, 4).fill(on ? 0xfff6cf : 0x2a1b12);
  }
  return g.moveTo(-42, -36).lineTo(42, -36).stroke({ width: 3, color: 0x8a6743, cap: 'round' });
}

// ---------------------------------------------------------------- bench

const PLACES: Record<PropId, readonly [number, number]> = { plant: [-0.95, -0.95], mug: [0.95, -0.95], candle: [-0.95, 0.95], cat: [0.95, 0.95] };

/** Decorations around the pad. They live a little, and the cat likes to be stroked. */
export class Decor {
  readonly view = new Container();
  private readonly props = new Map<PropId, Graphics>();
  private readonly alive = new Graphics();
  private readonly glow = new Graphics();
  private purring = 0;
  private bounce: { id: PropId; t: number } | null = null;

  constructor() {
    for (const id of PROPS) {
      const g = new Graphics();
      PROP_ART[id](g);
      g.position.set(...PLACES[id]);
      this.props.set(id, g);
      this.view.addChild(g);
    }
    this.alive.scale.set(1 / ART);
    this.glow.scale.set(1 / ART);
    for (const [r, a] of [[60, 0.05], [42, 0.07], [26, 0.1]]) this.glow.circle(0, 0, r).fill({ color: 0xffa94d, alpha: a });
    this.glow.blendMode = 'add';
    this.glow.position.set(...PLACES.candle);
    this.view.addChild(this.glow, this.alive);
    // Nothing is known about the workshop on the very first frame.
    this.apply([]);
  }

  apply(props: readonly string[]) {
    for (const [id, g] of this.props) g.visible = props.includes(id);
    this.glow.visible = props.includes('candle');
  }

  /** Something in the corner was touched. */
  poke(x: number, y: number): PropId | null {
    for (const [id, g] of this.props) {
      if (!g.visible || Math.hypot(g.x - x, g.y - y) > 0.22) continue;
      this.bounce = { id, t: 0 };
      if (id === 'cat') this.purring = 2;
      return id;
    }
    return null;
  }

  update(dt: number, time: number, night: number) {
    const shade = Math.round(255 * (1 - 0.6 * night));
    for (const [id, g] of this.props) {
      let size = 0.95 / ART;
      if (this.bounce?.id === id) size *= 1 + 0.12 * Math.sin(this.bounce.t * 14) * Math.exp(-this.bounce.t * 5);
      const breath = id === 'cat' ? 0.02 * Math.sin(time * (this.purring > 0 ? 5 : 1.7)) : 0;
      g.scale.set(size * (1 + breath), size * (1 - breath));
      g.rotation = id === 'plant' ? 0.04 * Math.sin(time * 0.8) : 0;
      g.tint = (shade << 16) | (shade << 8) | shade;
    }
    if (this.bounce && (this.bounce.t += dt) > 1.2) this.bounce = null;
    this.purring = Math.max(0, this.purring - dt);
    const g = this.alive.clear();
    if (this.props.get('mug')!.visible) {
      const [x, y] = [PLACES.mug[0] * ART, PLACES.mug[1] * ART];
      for (let i = 0; i < 3; i++) {
        const t = (time * 0.35 + i / 3) % 1;
        g.circle(x + Math.sin(t * 6 + i * 2) * 4, y - t * 20, 2 + t * 5).fill({ color: 0xffffff, alpha: 0.16 * Math.sin(t * Math.PI) });
      }
    }
    if (this.glow.visible) {
      const [x, y] = [PLACES.candle[0] * ART, PLACES.candle[1] * ART];
      const f = 1 + 0.12 * Math.sin(time * 11) * Math.sin(time * 4.3);
      this.glow.alpha = f * (0.8 + night);
      g.ellipse(x, y - 3, 3.4 * f, 6.5 * f).fill(0xff9a2e).ellipse(x, y - 1.6, 1.7, 3.6 * f).fill(0xfff3c4);
    }
    if (this.purring > 0) {
      const [x, y] = [PLACES.cat[0] * ART, PLACES.cat[1] * ART];
      const t = 1 - this.purring / 2;
      const s = 0.5 + t * 0.3;
      const [hx, hy] = [x - 8 + Math.sin(t * 9) * 3, y - 14 - t * 24];
      g.moveTo(hx, hy + 8 * s).bezierCurveTo(hx - 16 * s, hy - 2 * s, hx - 9 * s, hy - 13 * s, hx, hy - 5 * s).bezierCurveTo(hx + 9 * s, hy - 13 * s, hx + 16 * s, hy - 2 * s, hx, hy + 8 * s).fill({ color: 0xe2483d, alpha: 1 - t });
    }
  }
}


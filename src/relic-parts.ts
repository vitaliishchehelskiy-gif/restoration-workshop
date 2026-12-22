import type { PartSpec, Tone } from './kit';
import { TAU } from './parts';
import { shade, type Pen } from './pen';
import type { Point } from './stage';

/** Parts and outlines that several items share. */

export const at = (x: number, y: number): Point => ({ x, y });
export const GOLD = '#d9a944';
export const STEEL = '#aab3bc';
export const COPPER = '#c4693c';
export const DARK = '#1d1510';
export const CREAM = '#f1e6cc';
/** White undercoat below coloured areas. */
export const UNDERCOAT = '#f4efe3';

export const gear = (half: number, x: number, y: number, teeth: number, color = GOLD, turns = 0): PartSpec => ({
  half, at: at(x, y), turns, draw: (p) => { p.gear(0, 0, 0.94, teeth, color); },
});

/** A worn, rusty twin of a part. */
export const wornGear = (half: number, x: number, y: number, teeth: number): PartSpec => ({
  half, at: at(x, y), draw(p) {
    p.gear(0, 0, 0.94, teeth, '#7a4a2c', 0.45);
    // A bite with broken teeth.
    p.poly([0.2, -0.3, 0.55, -1, 1, -0.6, 0.5, -0.1], '#2a1b12', 0.05, 0, 0);
    p.line([-0.6, 0.5, -0.1, 0.2, 0.1, 0.5], 0.05, DARK, 0.05);
  },
});

export const spring = (half: number, x: number, y: number, worn = false): PartSpec => ({
  half, at: at(x, y), draw(p) {
    p.disc(0, 0, 0.94, worn ? '#5a3826' : '#8a6a34', 0.4, 1).disc(0, 0, 0.82, '#241a12', 0.15);
    const xy: number[] = [];
    for (let i = 0; i < (worn ? 70 : 140); i++) {
      const [a, r] = [i * 0.2, 0.12 + i * 0.0048];
      xy.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    p.rod(xy, 0.075, worn ? '#8a4a26' : '#b9c4cf', 0.7);
    p.disc(0, 0, 0.14, worn ? '#6b4a34' : GOLD, 0.8, 1);
  },
});

export const lens = (half: number, x: number, y: number, tint = '#9fd0de', rim = GOLD): PartSpec => ({
  half, at: at(x, y), draw(p) {
    p.disc(0, 0, 0.94, rim, 0.8, 1).disc(0, 0, 0.8, shade(tint, -0.25), 0.35).disc(0, 0, 0.72, tint, 0.5);
    p.oval(-0.26, -0.3, 0.3, 0.16, '#f2fcff', 0.6, 0, -0.7).arc(0, 0, 0.56, 0.2, 1.2, 0.07, '#e4f8ff', 0.6);
  },
});

export const knob = (half: number, x: number, y: number, color: string, twin?: string): PartSpec => ({
  half, at: at(x, y), twin, draw(p) {
    p.disc(0, 0, 0.94, shade(color, -0.35), 0.5, 1).disc(0, 0, 0.74, color, 0.85, 1).disc(0, 0, 0.42, shade(color, 0.25), 0.95, 1);
    p.around(0, 0, 12, (q) => q.line([0.78, 0, 0.9, 0], 0.07, shade(color, -0.6), 0.3));
  },
});

/** Closing panel of w x h item units. */
export const cover = (x: number, y: number, w: number, h: number, draw: (p: Pen, tone: Tone, u: number) => void): PartSpec => {
  const half = Math.max(w, h) / 2 + 0.02;
  return { half, at: at(x, y), tray: 0.24 / half, draw: (p, tone) => draw(p, tone, 1 / half) };
};

/** Dark hollow with a rim where the mechanism lies. */
export const cavity = (p: Pen, x: number, y: number, w: number, h: number, r: number, rim: string) =>
  p.box(x, y, w + 0.06, h + 0.06, r + 0.03, rim, 0.7, 1).box(x, y, w, h, r, DARK, 0.08, 0, 0.02);

/** Sector of a ring as a polygon. */
export function wedge(x: number, y: number, r0: number, r1: number, a0: number, a1: number): number[] {
  const n = 6;
  const xy: number[] = [];
  for (let i = 0; i <= n; i++) xy.push(x + Math.cos(a0 + ((a1 - a0) * i) / n) * r1, y + Math.sin(a0 + ((a1 - a0) * i) / n) * r1);
  if (r0 > 0) for (let i = n; i >= 0; i--) xy.push(x + Math.cos(a0 + ((a1 - a0) * i) / n) * r0, y + Math.sin(a0 + ((a1 - a0) * i) / n) * r0);
  else xy.push(x, y);
  return xy;
}

export const rect = (x: number, y: number, w: number, h: number) => [x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + w / 2, y + h / 2, x - w / 2, y + h / 2];

export function flower(g: CanvasRenderingContext2D, x: number, y: number, r: number, petals = 6) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU;
    g.beginPath();
    g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.42, r * 0.2, a, 0, TAU);
    g.fill();
  }
  g.beginPath();
  g.arc(x, y, r * 0.18, 0, TAU);
  g.fill();
}

/** Curling twig with leaves from one point to another. */
export function twig(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, bend: number) {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const [cx, cy] = [(x0 + x1) / 2 - dy * bend, (y0 + y1) / 2 + dx * bend];
  g.lineWidth = 0.035;
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.stroke();
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const [u, v, w] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
    const a = Math.atan2(dy, dx) + (i % 2 ? 0.9 : -0.9);
    g.beginPath();
    g.ellipse(x0 * u + cx * v + x1 * w + Math.cos(a) * 0.05, y0 * u + cy * v + y1 * w + Math.sin(a) * 0.05, 0.065, 0.03, a, 0, TAU);
    g.fill();
  }
}

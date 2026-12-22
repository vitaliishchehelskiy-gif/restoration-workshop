import { circle, Plate, roundRect, SERIF, TAU, type PartArt } from './parts';

/** Short words for drawing lit parts: every shape gets a bevel and keeps to item units. */

/** Lighter (k > 0) or darker (k < 0) version of a #rrggbb colour. */
export function shade(hex: string, k: number): string {
  const v = parseInt(hex.slice(1), 16);
  const c = [16, 8, 0].map((s) => (v >> s) & 255).map((x) => Math.round(k < 0 ? x * (1 + k) : x + (255 - x) * k));
  return `#${c.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

/** Closed smooth or sharp outline through x0, y0, x1, y1… */
export function outline(xy: readonly number[], smooth = false): Path2D {
  const path = new Path2D();
  const n = xy.length / 2;
  const at = (i: number) => [xy[(i % n) * 2], xy[(i % n) * 2 + 1]] as const;
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    const [nx, ny] = at(i + 1);
    if (!smooth) path.lineTo(x, y);
    else {
      if (!i) path.moveTo((at(n - 1)[0] + x) / 2, (at(n - 1)[1] + y) / 2);
      path.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
  }
  path.closePath();
  return path;
}

export class Pen {
  readonly plate: Plate;
  constructor(size: number) { this.plate = new Plate(size); }

  private shape(path: Path2D, color: string, z: number, metal: number, bevel: number) {
    this.plate.fill(path, { color, h: z, metal });
    if (!bevel) return;
    // Edges fall off towards the outline.
    for (const g of [this.plate.color, this.plate.data]) {
      g.save();
      g.clip(path, 'evenodd');
    }
    this.plate.line(path, bevel * 2, { color: shade(color, -0.32), h: z * 0.55, metal });
    this.plate.line(path, bevel * 0.7, { color: shade(color, -0.55), h: z * 0.3, metal });
    for (const g of [this.plate.color, this.plate.data]) g.restore();
  }

  /** Rectangle around its centre. */
  box(x: number, y: number, w: number, h: number, r: number, color: string, z = 0.6, metal = 0, bevel = Math.min(w, h) * 0.08) {
    this.shape(roundRect(x - w / 2, y - h / 2, w, h, Math.min(r, w / 2, h / 2)), color, z, metal, bevel);
    return this;
  }

  disc(x: number, y: number, r: number, color: string, z = 0.6, metal = 0, bevel = r * 0.1) {
    this.shape(circle(x, y, r), color, z, metal, bevel);
    return this;
  }

  oval(x: number, y: number, a: number, b: number, color: string, z = 0.6, metal = 0, turn = 0, bevel = Math.min(a, b) * 0.1) {
    const path = new Path2D();
    path.ellipse(x, y, a, b, turn, 0, TAU);
    this.shape(path, color, z, metal, bevel);
    return this;
  }

  poly(xy: readonly number[], color: string, z = 0.6, metal = 0, bevel = 0.02, smooth = false) {
    this.shape(outline(xy, smooth), color, z, metal, bevel);
    return this;
  }

  /** Smooth outline: the points pull the curve towards themselves. */
  blob(xy: readonly number[], color: string, z = 0.6, metal = 0, bevel = 0.025) { return this.poly(xy, color, z, metal, bevel, true); }

  line(xy: readonly number[], width: number, color: string, z = 0.6, metal = 0) {
    const path = new Path2D();
    for (let i = 0; i < xy.length; i += 2) path.lineTo(xy[i], xy[i + 1]);
    this.plate.line(path, width, { color, h: z, metal });
    return this;
  }

  /** A round bar: dark edge, body and a light streak. */
  rod(xy: readonly number[], width: number, color: string, z = 0.7, metal = 1) {
    return this.line(xy, width, shade(color, -0.5), z * 0.4, metal).line(xy, width * 0.76, color, z, metal).line(xy, width * 0.24, shade(color, 0.45), Math.min(1, z + 0.1), metal);
  }

  ring(x: number, y: number, r: number, width: number, color: string, z = 0.7, metal = 1) {
    this.plate.line(circle(x, y, r), width, { color: shade(color, -0.4), h: z * 0.5, metal });
    this.plate.line(circle(x, y, r), width * 0.68, { color, h: z, metal });
    return this;
  }

  arc(x: number, y: number, r: number, a0: number, a1: number, width: number, color: string, z = 0.6, metal = 0) {
    const path = new Path2D();
    path.arc(x, y, r, a0, a1);
    this.plate.line(path, width, { color, h: z, metal });
    return this;
  }

  /** Board with grain along its longer side. */
  wood(x: number, y: number, w: number, h: number, r: number, color: string, z = 0.6) {
    this.box(x, y, w, h, r, color, z);
    const tall = h > w;
    const [length, across] = tall ? [h, w] : [w, h];
    const lines = Math.max(3, Math.round(across / 0.05));
    for (let i = 1; i < lines; i++) {
      const v = (i / lines - 0.5) * across * 0.84;
      const xy: number[] = [];
      for (let k = 0; k <= 8; k++) {
        const u = (k / 8 - 0.5) * length * 0.9;
        const wave = v + Math.sin(k * 0.9 + i * 1.7) * across * 0.016;
        xy.push(...(tall ? [x + wave, y + u] : [x + u, y + wave]));
      }
      this.line(xy, 0.009, shade(color, i % 2 ? -0.22 : 0.12), z * 0.94);
    }
    return this;
  }

  screw(x: number, y: number, r: number, color = '#aeb6bd') {
    return this.disc(x, y, r, color, 0.75, 1).line([x - r * 0.55, y - r * 0.4, x + r * 0.55, y + r * 0.4], r * 0.28, '#23272c', 0.2);
  }

  gear(x: number, y: number, r: number, teeth: number, color: string, z = 0.65) {
    const xy: number[] = [];
    for (let i = 0; i < teeth * 4; i++) {
      const a = ((i + 0.5) / (teeth * 4)) * TAU;
      const k = i % 4 < 2 ? r : r * 0.82;
      xy.push(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    this.poly(xy, color, z, 1, r * 0.05);
    this.ring(x, y, r * 0.56, r * 0.1, shade(color, 0.2), z + 0.1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      this.disc(x + Math.cos(a) * r * 0.36, y + Math.sin(a) * r * 0.36, r * 0.12, '#1c140d', 0.1);
    }
    return this.disc(x, y, r * 0.14, '#dfe5ea', 0.9, 1);
  }

  text(x: number, y: number, text: string, size: number, color: string, z = 0.7) {
    this.plate.at(x, y, 0, () => this.plate.text(text, size, `bold % ${SERIF}`, { color, h: z }));
    return this;
  }

  /** Draw something several times around a point. */
  around(x: number, y: number, count: number, draw: (pen: Pen, i: number) => void, from = 0) {
    for (let i = 0; i < count; i++) this.plate.at(x, y, from + (i / count) * TAU, () => draw(this, i));
    return this;
  }

  art(): PartArt { return this.plate.art(); }
}

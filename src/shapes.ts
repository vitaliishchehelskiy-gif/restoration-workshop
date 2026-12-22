import { BufferImageSource, CanvasSource, type TextureSource } from 'pixi.js';

export const MASK_SIZE = 512;
const SDF_SIZE = 256;

/** Signed distance to an outline in item units: negative inside. */
export type Sdf = (x: number, y: number) => number;

/** A region the tools work on: a texture for the shaders and coverage for the CPU mask. */
export interface Area { source: TextureSource; inside: Uint8Array }
export interface Shape extends Area { sdf: Sdf }

export const disc = (r: number): Sdf => (x, y) => Math.hypot(x, y) - r;

export const roundedBox = (hw: number, hh: number, r: number, cx = 0, cy = 0): Sdf => (x, y) => {
  const qx = Math.abs(x - cx) - hw + r;
  const qy = Math.abs(y - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

export const ellipse = (a: number, b: number): Sdf => (x, y) => {
  const k0 = Math.hypot(x / a, y / b);
  const k1 = Math.hypot(x / (a * a), y / (b * b));
  return k1 < 1e-4 ? -Math.min(a, b) : (k0 * (k0 - 1)) / k1;
};

export const ellipseAt = (cx: number, cy: number, a: number, b: number): Sdf => {
  const f = ellipse(a, b);
  return (x, y) => f(x - cx, y - cy);
};

/** A straight tube that changes its thickness from one end to the other. */
export const tube = (x0: number, y0: number, r0: number, x1: number, y1: number, r1: number): Sdf => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  return (x, y) => {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) - (r0 + (r1 - r0) * t);
  };
};

export const union = (...list: Sdf[]): Sdf => (x, y) => Math.min(...list.map((f) => f(x, y)));

/** Distance to a closed star-shaped outline given as r(angle); good enough near the edge. */
const polar = (radius: (a: number) => number): Sdf => {
  const n = 180;
  const px = new Float32Array(n);
  const py = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    px[i] = Math.cos(a) * radius(a);
    py[i] = Math.sin(a) * radius(a);
  }
  return (x, y) => {
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const ex = px[j] - px[i];
      const ey = py[j] - py[i];
      const wx = x - px[i];
      const wy = y - py[i];
      const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
      const dx = wx - ex * t;
      const dy = wy - ey * t;
      best = Math.min(best, dx * dx + dy * dy);
    }
    const inside = Math.hypot(x, y) < radius(Math.atan2(y, x));
    return Math.sqrt(best) * (inside ? -1 : 1);
  };
};

const polygon = (n: number, r: number, turn: number) =>
  polar((a) => {
    const w = (Math.PI * 2) / n;
    const local = ((((a - turn) % w) + w) % w) - w / 2;
    return (r * Math.cos(w / 2)) / Math.cos(local);
  });

/** Outlines of customers' trinkets. `star` only comes in golden boxes. */
export const FORMS = {
  round: disc(0.8),
  oval: ellipse(0.68, 0.84),
  octagon: polygon(8, 0.86, Math.PI / 8),
  flower: polar((a) => 0.77 + 0.065 * Math.cos(6 * a)),
  shield: polar((a) => {
    const s = Math.sin(a);
    const c = Math.abs(Math.cos(a));
    const flat = Math.min(0.7 / Math.max(c, 1e-3), 0.7 / Math.max(-s, 1e-3));
    return s < 0 ? Math.min(flat, 0.88) : Math.min(0.7 / Math.max(c, 1e-3), 0.72 + 0.14 * s ** 6);
  }),
  heart: polar((a) => {
    // Two lobes on top of a rounded wedge.
    const s = Math.sin(a);
    const c = Math.abs(Math.cos(a));
    return 0.62 + 0.24 * Math.exp(-(((Math.atan2(-s, c) - 0.85) / 0.55) ** 2)) - 0.14 * Math.exp(-((c / 0.2) ** 2)) * Number(s < 0) + 0.24 * Math.max(0, s) ** 5;
  }),
  star: polar((a) => 0.6 + 0.27 * Math.abs(Math.cos(2.5 * (a + Math.PI / 2))) ** 2.4),
} satisfies Record<string, Sdf>;
export type FormId = keyof typeof FORMS;

/** Points of the outline moved inwards by `inset`; every form is star-shaped around its centre. */
export function contour(sdf: Sdf, inset: number, count = 180): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    let lo = 0;
    let hi = 1.2;
    for (let k = 0; k < 14; k++) {
      const mid = (lo + hi) / 2;
      if (sdf(Math.cos(a) * mid, Math.sin(a) * mid) < -inset) lo = mid;
      else hi = mid;
    }
    return [Math.cos(a) * lo, Math.sin(a) * lo];
  });
}

export function contourPath(sdf: Sdf, inset: number): Path2D {
  const path = new Path2D();
  for (const [x, y] of contour(sdf, inset)) path.lineTo(x, y);
  path.closePath();
  return path;
}

const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
/** Half floats filter linearly in WebGL2 without extensions. Input is a small distance, never NaN. */
function toHalf(v: number): number {
  f32[0] = v;
  const b = u32[0];
  const sign = (b >>> 16) & 0x8000;
  const exponent = ((b >>> 23) & 0xff) - 112;
  return exponent <= 0 ? sign : sign | (exponent << 10) | ((b >>> 13) & 0x3ff);
}

export function createShape(sdf: Sdf): Shape {
  const field = new Uint16Array(SDF_SIZE * SDF_SIZE);
  const distance = new Float32Array(field.length);
  for (let i = 0; i < field.length; i++) {
    const x = ((i % SDF_SIZE) + 0.5) / (SDF_SIZE / 2) - 1;
    const y = (Math.floor(i / SDF_SIZE) + 0.5) / (SDF_SIZE / 2) - 1;
    distance[i] = sdf(x, y);
    field[i] = toHalf(distance[i]);
  }
  const inside = new Uint8Array(MASK_SIZE * MASK_SIZE);
  const scale = MASK_SIZE / SDF_SIZE;
  for (let i = 0; i < inside.length; i++) {
    const x = Math.floor((i % MASK_SIZE) / scale);
    const y = Math.floor(Math.floor(i / MASK_SIZE) / scale);
    inside[i] = distance[y * SDF_SIZE + x] < 0 ? 1 : 0;
  }
  const source = new BufferImageSource({
    resource: field, width: SDF_SIZE, height: SDF_SIZE, format: 'r16float', alphaMode: 'no-premultiply-alpha', scaleMode: 'linear',
  });
  return { sdf, source, inside };
}

/** Grooves for paint: white on transparent, drawn in item units. */
export function createInk(draw: (g: CanvasRenderingContext2D) => void): Area {
  const render = (size: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const g = canvas.getContext('2d', { willReadFrequently: size === MASK_SIZE })!;
    g.translate(size / 2, size / 2);
    g.scale(size / 2, size / 2);
    g.fillStyle = g.strokeStyle = '#fff';
    draw(g);
    return g;
  };
  const pixels = render(MASK_SIZE).getImageData(0, 0, MASK_SIZE, MASK_SIZE).data;
  const inside = new Uint8Array(MASK_SIZE * MASK_SIZE);
  for (let i = 0; i < inside.length; i++) inside[i] = pixels[i * 4 + 3] > 110 ? 1 : 0;
  return { source: new CanvasSource({ resource: render(1024).canvas, scaleMode: 'linear', autoGenerateMipmaps: true }), inside };
}

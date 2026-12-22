import { BufferImageSource, CanvasSource, Texture } from 'pixi.js';

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NOISE_SIZE = 256;

/** Tileable fractal noise, normalised to 0..255. */
function bakeFbm(seed: number, basePeriod: number, octaves: number): Float32Array {
  const rng = createRng(seed);
  const out = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  let amplitude = 1;
  for (let o = 0; o < octaves; o++) {
    const period = basePeriod << o;
    const lattice = Float32Array.from({ length: period * period }, rng);
    const scale = period / NOISE_SIZE;
    for (let y = 0; y < NOISE_SIZE; y++) {
      const fy = y * scale;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const rowA = y0 * period;
      const rowB = ((y0 + 1) % period) * period;
      for (let x = 0; x < NOISE_SIZE; x++) {
        const fx = x * scale;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const x1 = (x0 + 1) % period;
        const a = lattice[rowA + x0] + (lattice[rowA + x1] - lattice[rowA + x0]) * sx;
        const b = lattice[rowB + x0] + (lattice[rowB + x1] - lattice[rowB + x0]) * sx;
        out[y * NOISE_SIZE + x] += (a + (b - a) * sy) * amplitude;
      }
    }
    amplitude *= 0.55;
  }
  let min = Infinity;
  let max = -Infinity;
  for (const v of out) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  for (let i = 0; i < out.length; i++) out[i] = ((out[i] - min) / (max - min)) * 255;
  return out;
}

/** RGBA noise: R large patches, G medium clumps, B fine grain, A independent patches. */
export class NoiseMap {
  readonly data = new Uint8Array(NOISE_SIZE * NOISE_SIZE * 4);
  readonly source: BufferImageSource;

  constructor(seed: number) {
    const channels = [
      bakeFbm(seed, 4, 5),
      bakeFbm(seed + 1, 8, 5),
      bakeFbm(seed + 2, 64, 2),
      bakeFbm(seed + 3, 4, 5),
    ];
    for (let i = 0; i < NOISE_SIZE * NOISE_SIZE; i++) {
      for (let c = 0; c < 4; c++) this.data[i * 4 + c] = channels[c][i];
    }
    this.source = new BufferImageSource({
      resource: this.data,
      width: NOISE_SIZE,
      height: NOISE_SIZE,
      format: 'rgba8unorm',
      alphaMode: 'no-premultiply-alpha',
      scaleMode: 'linear',
      addressMode: 'repeat',
    });
  }

  /** Bilinear sample with wrapping; coordinates in texels, result in 0..1. */
  sample(x: number, y: number, channel: number): number {
    const m = NOISE_SIZE - 1;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const tx = x - x0;
    const ty = y - y0;
    const at = (ix: number, iy: number) => this.data[((iy & m) * NOISE_SIZE + (ix & m)) * 4 + channel];
    const a = at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx;
    const b = at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx;
    return (a * (1 - ty) + b * ty) / 255;
  }
}

/** Height map of the engraving: white is the surface, black is the groove. */
export function bakeWatchEngraving(inscription: string): CanvasSource {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  const R = size / 2;
  g.strokeStyle = g.fillStyle = '#000';
  g.lineCap = g.lineJoin = 'round';

  const ring = (r: number, w: number) => {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r * R, 0, Math.PI * 2);
    g.stroke();
  };
  ring(0.715, 4);
  ring(0.535, 4);
  ring(0.515, 2);

  // Guilloche rosette: interleaved waves, like on real watch covers.
  g.lineWidth = 2.6;
  for (let k = 0; k < 6; k++) {
    const phase = (k / 6) * Math.PI * 2;
    g.beginPath();
    for (let i = 0; i <= 720; i++) {
      const a = (i / 720) * Math.PI * 2;
      const r = (0.375 + 0.105 * Math.cos(12 * a + phase)) * R;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke();
  }

  // Eight-pointed star in the centre.
  for (let i = 0; i < 8; i++) {
    g.save();
    g.rotate((i * Math.PI) / 4);
    const len = (i % 2 ? 0.14 : 0.215) * R;
    g.beginPath();
    g.moveTo(0, -len);
    g.lineTo(0.032 * R, -0.05 * R);
    g.lineTo(0, 0);
    g.closePath();
    g.fill();
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(0, -len);
    g.lineTo(-0.032 * R, -0.05 * R);
    g.lineTo(0, 0);
    g.stroke();
    g.restore();
  }

  // Inscription around the rim.
  const fontPx = Math.round(0.112 * R);
  g.font = `600 ${fontPx}px Georgia, "Times New Roman", serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const chars = [...inscription];
  const widths = chars.map((c) => g.measureText(c).width);
  const sum = widths.reduce((a, b) => a + b, 0);
  let angle = 0;
  chars.forEach((c, i) => {
    const arc = (widths[i] / sum) * Math.PI * 2;
    g.save();
    g.rotate(angle + arc / 2 - Math.PI / 2);
    g.translate(0, -0.625 * R);
    g.fillText(c, 0, 0);
    g.restore();
    angle += arc;
  });

  return new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true });
}

export function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D) => void): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.translate(size / 2, size / 2);
  draw(g);
  return Texture.from(canvas);
}

export interface ParticleTextures { flakes: Texture[]; dust: Texture; spark: Texture; bubble: Texture }

export function bakeParticles(): ParticleTextures {
  const rng = createRng(77);
  const flakes = Array.from({ length: 5 }, () =>
    canvasTexture(24, (g) => {
      const path = new Path2D();
      const n = 5 + Math.floor(rng() * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = 5 + rng() * 5;
        path.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      path.closePath();
      const shade = g.createLinearGradient(-8, -8, 8, 8);
      shade.addColorStop(0, '#fff');
      shade.addColorStop(1, '#777');
      g.fillStyle = shade;
      g.fill(path);
    }),
  );
  const dust = canvasTexture(64, (g) => {
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 32);
    grad.addColorStop(0, 'rgba(255,255,255,0.8)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(-32, -32, 64, 64);
  });
  const spark = canvasTexture(64, (g) => {
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? 3 : 30;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  });
  const bubble = canvasTexture(64, (g) => {
    const film = g.createRadialGradient(0, 0, 14, 0, 0, 29);
    film.addColorStop(0, 'rgba(255,255,255,0.05)');
    film.addColorStop(0.8, 'rgba(255,255,255,0.45)');
    film.addColorStop(1, 'rgba(255,255,255,0.95)');
    g.fillStyle = film;
    g.beginPath();
    g.arc(0, 0, 29, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(-11, -12, 7, 4, -0.8, 0, Math.PI * 2);
    g.fill();
  });
  return { flakes, dust, spark, bubble };
}

/** Height map drawn in item units with black strokes: white is the surface. */
export function bakeEngraving(draw: (g: CanvasRenderingContext2D) => void): CanvasSource {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  g.scale(size / 2, size / 2);
  g.strokeStyle = g.fillStyle = '#000';
  g.lineCap = g.lineJoin = 'round';
  draw(g);
  return new CanvasSource({ resource: canvas, scaleMode: 'linear', autoGenerateMipmaps: true });
}

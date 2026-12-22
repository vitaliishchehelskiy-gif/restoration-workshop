import { BufferImageSource } from 'pixi.js';
import { MASK_SIZE, type Area } from './shapes';
import type { NoiseMap } from './textures';

/** Below this value a texel is invisible in the shader and counts as clean. Keep in sync with CLEAN in the shaders. */
const CLEAN = 41;
/** Side of the low-resolution mask kept in the save file. */
const SAVE_SIZE = 128;

/** The first layer is dirt, haze or missing paint, depending on the mode. */
export const DIRT = 0;
export const RUST = 1;
export type LayerId = typeof DIRT | typeof RUST;
export type GrimeMode = 'mud' | 'crust' | 'haze' | 'paint';

export interface ToolSpec {
  /** Contact radius in item units (item half-size = 1). */
  radius: number;
  /** Mask units removed per stamp for [dirt, rust]. */
  power: [number, number];
  /** 0 = soft falloff, 1 = hard edge. */
  hardness: number;
}

export interface StrokeResult { dirt: number; rust: number; touched: boolean }

/** Two erasable 512x512 masks (dirt over rust), interleaved in one RG texture. */
export class Grime {
  readonly data = new Uint8Array(MASK_SIZE * MASK_SIZE * 2);
  readonly source = new BufferImageSource({
    resource: this.data,
    width: MASK_SIZE,
    height: MASK_SIZE,
    format: 'rg8unorm',
    alphaMode: 'no-premultiply-alpha',
    scaleMode: 'linear',
  });
  /** State right after generate(): saves only keep how much of it is left. */
  private readonly original = new Uint8Array(this.data.length);
  private readonly inside = new Uint8Array(MASK_SIZE * MASK_SIZE);
  /** Part under the tool as a whole: paint grooves are too thin to tell whether the tool touches it. */
  private area = this.inside;
  private readonly total = [0, 0];
  private readonly left = [0, 0];
  private readonly dissolving = [false, false];
  private dirty = true;

  constructor(private readonly noise: NoiseMap) {}

  /** 'mud' is one layer, 'crust' has corrosion below the dirt. */
  generate(mode: GrimeMode, area: Area, rng: () => number, surface: Area = area) {
    this.area = surface.inside as Uint8Array<ArrayBuffer>;
    const ox = rng() * 256;
    const oy = rng() * 256;
    this.dissolving.fill(false);
    this.inside.set(area.inside);
    for (let i = 0; i < this.inside.length; i++) {
      let dirt = 1;
      let rust = 0;
      if (mode !== 'paint') {
        // The margin outside the outline is filled too, so linear filtering has no clean fringe.
        const x = (i % MASK_SIZE) * 0.5 + ox;
        const y = Math.floor(i / MASK_SIZE) * 0.5 + oy;
        const clump = this.noise.sample(x * 1.3, y * 1.3, 1);
        const patch2 = this.noise.sample(y * 1.1, x * 1.1, 3);
        dirt = (mode === 'haze' ? 0.55 : 0.42) + 0.35 * clump + 0.3 * patch2;
        if (mode === 'crust') rust = (this.noise.sample(x, y, 0) - 0.3) * 2.1 + (clump - 0.5) * 0.7;
      }
      this.data[i * 2] = Math.max(0, Math.min(1, dirt)) * 255;
      this.data[i * 2 + 1] = Math.max(0, Math.min(1, rust)) * 255;
    }
    this.original.set(this.data);
    this.count(this.total);
    this.count(this.left);
    this.dirty = true;
  }

  private count(out: number[]) {
    out.fill(0);
    for (let i = 0; i < this.inside.length; i++) {
      if (!this.inside[i]) continue;
      if (this.data[i * 2] >= CLEAN) out[DIRT]++;
      if (this.data[i * 2 + 1] >= CLEAN) out[RUST]++;
    }
  }

  progress(layer: LayerId): number {
    return this.total[layer] ? 1 - this.left[layer] / this.total[layer] : 1;
  }

  /** Remaining share of both layers, 4 bits each, 128x128, base64. */
  snapshot(): string {
    const block = MASK_SIZE / SAVE_SIZE;
    let bytes = '';
    for (let sy = 0; sy < SAVE_SIZE; sy++) {
      for (let sx = 0; sx < SAVE_SIZE; sx++) {
        const now = [0, 0];
        const was = [0, 0];
        for (let y = sy * block; y < (sy + 1) * block; y++) {
          for (let x = sx * block; x < (sx + 1) * block; x++) {
            const i = (y * MASK_SIZE + x) * 2;
            for (const c of [0, 1]) {
              now[c] += this.data[i + c];
              was[c] += this.original[i + c];
            }
          }
        }
        const share = (c: number) => (was[c] ? Math.round((now[c] / was[c]) * 15) : 0);
        bytes += String.fromCharCode((share(0) << 4) | share(1));
      }
    }
    return btoa(bytes);
  }

  /** Apply a snapshot on top of a freshly generated mask with the same seed. */
  restore(snapshot: string) {
    const bytes = atob(snapshot);
    if (bytes.length !== SAVE_SIZE * SAVE_SIZE) throw new Error('Unexpected mask size');
    const last = SAVE_SIZE - 1;
    const share = (x: number, y: number, c: number) => {
      const b = bytes.charCodeAt(Math.max(0, Math.min(last, y)) * SAVE_SIZE + Math.max(0, Math.min(last, x)));
      return (c === 0 ? b >> 4 : b & 15) / 15;
    };
    const step = SAVE_SIZE / MASK_SIZE;
    for (let y = 0; y < MASK_SIZE; y++) {
      const fy = (y + 0.5) * step - 0.5;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      for (let x = 0; x < MASK_SIZE; x++) {
        const fx = (x + 0.5) * step - 0.5;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const i = (y * MASK_SIZE + x) * 2;
        for (const c of [0, 1]) {
          const a = share(x0, y0, c) * (1 - tx) + share(x0 + 1, y0, c) * tx;
          const b = share(x0, y0 + 1, c) * (1 - tx) + share(x0 + 1, y0 + 1, c) * tx;
          this.data[i + c] = this.original[i + c] * (a * (1 - ty) + b * ty);
        }
      }
    }
    this.count(this.left);
    this.dirty = true;
  }

  private near(x: number, y: number, margin: number): boolean {
    // Step towards the centre by the margin: enough to forgive strokes along the edge.
    const k = Math.max(0, 1 - margin / Math.max(Math.hypot(x, y), 1e-3));
    const cell = (v: number) => Math.floor((v * k + 1) * (MASK_SIZE / 2));
    const cx = cell(x);
    const cy = cell(y);
    return cx >= 0 && cy >= 0 && cx < MASK_SIZE && cy < MASK_SIZE && this.area[cy * MASK_SIZE + cx] === 1;
  }

  /** Erase along a segment given in item units. */
  stroke(x0: number, y0: number, x1: number, y1: number, tool: ToolSpec): StrokeResult {
    const result: StrokeResult = { dirt: 0, rust: 0, touched: this.near(x1, y1, tool.radius * 0.5) };
    const toPx = MASK_SIZE / 2;
    const length = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(length / (tool.radius * 0.25)));
    // Direction across the stroke: bristle streaks run along the movement.
    const nx = length > 0 ? -(y1 - y0) / length : 0.7;
    const ny = length > 0 ? (x1 - x0) / length : 0.7;
    // A slow drag produces many partial steps; scale so removal depends on distance only.
    const share = length > 0 ? length / steps / (tool.radius * 0.25) : 1;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      this.stamp((x0 + (x1 - x0) * t + 1) * toPx, (y0 + (y1 - y0) * t + 1) * toPx, nx, ny, tool, share, result);
    }
    return result;
  }

  private stamp(cx: number, cy: number, nx: number, ny: number, tool: ToolSpec, share: number, out: StrokeResult) {
    const r = tool.radius * (MASK_SIZE / 2);
    const minX = Math.max(0, Math.ceil(cx - r));
    const maxX = Math.min(MASK_SIZE - 1, Math.floor(cx + r));
    const minY = Math.max(0, Math.ceil(cy - r));
    const maxY = Math.min(MASK_SIZE - 1, Math.floor(cy + r));
    const { data, inside, noise } = this;
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const d = Math.sqrt(dx * dx + dy * dy) / r;
        if (d >= 1) continue;
        const cell = y * MASK_SIZE + x;
        const isInside = inside[cell];
        const i = cell * 2;
        const dirt = data[i];
        const rust = data[i + 1];
        if (dirt === 0 && rust === 0) continue;

        const falloff = Math.min(1, (1 - d) / (1 - tool.hardness * 0.8));
        const across = Math.floor((dx * nx + dy * ny) * 0.8 + 128);
        const streak = 0.35 + 1.3 * (noise.data[(across & 255) * 4 + 2] / 255);
        const force = falloff * streak * share;

        if (dirt > 0) {
          // Random rounding keeps very small per-frame amounts from vanishing.
          const cut = Math.floor(tool.power[DIRT] * force + Math.random());
          if (cut > 0) {
            const next = Math.max(0, dirt - cut);
            data[i] = next;
            if (isInside) {
              out.dirt += dirt - next;
              if (dirt >= CLEAN && next < CLEAN) this.left[DIRT]--;
            }
          }
        }
        if (dirt < CLEAN && rust > 0) {
          const cut = Math.floor(tool.power[RUST] * force + Math.random());
          if (cut > 0) {
            const next = Math.max(0, rust - cut);
            data[i + 1] = next;
            if (isInside) {
              out.rust += rust - next;
              if (rust >= CLEAN && next < CLEAN) this.left[RUST]--;
            }
          }
        }
      }
    }
    this.dirty = true;
  }

  /** Melt whatever is left of a finished layer. */
  dissolve(layer: LayerId) {
    this.dissolving[layer] = true;
    this.left[layer] = 0;
  }

  update(dt: number) {
    for (const layer of [DIRT, RUST] as const) {
      if (!this.dissolving[layer]) continue;
      const cut = Math.max(1, Math.round(dt * 320));
      let remaining = false;
      for (let i = layer; i < this.data.length; i += 2) {
        const v = this.data[i];
        if (v === 0) continue;
        this.data[i] = v > cut ? v - cut : 0;
        remaining = true;
      }
      this.dissolving[layer] = remaining;
      this.dirty = true;
    }
    if (this.dirty) {
      this.source.update();
      this.dirty = false;
    }
  }
}

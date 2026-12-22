import { Container, Sprite } from 'pixi.js';
import type { ParticleTextures } from './textures';

interface Particle {
  sprite: Sprite;
  vx: number;
  vy: number;
  spin: number;
  life: number;
  maxLife: number;
  drag: number;
  size: number;
  alpha: number;
  kind: 'flake' | 'dust' | 'spark' | 'bubble';
}

const MAX = 260;
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Particles live in item space (item half-size = 1), so they survive a resize. */
export class Particles {
  readonly view = new Container();
  /** Share of the particles that is really shown. */
  density = 1;
  private readonly live: Particle[] = [];
  private readonly pool: Sprite[] = [];

  constructor(private readonly textures: ParticleTextures) {}

  private add(kind: Particle['kind'], x: number, y: number, vx: number, vy: number, size: number, life: number, tint: number, alpha: number) {
    if (this.live.length >= MAX || Math.random() > this.density) return;
    const sprite = this.pool.pop() ?? new Sprite();
    sprite.texture = kind === 'flake' ? pick(this.textures.flakes) : this.textures[kind];
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    sprite.rotation = Math.random() * Math.PI;
    sprite.tint = tint;
    sprite.blendMode = kind === 'spark' ? 'add' : 'normal';
    sprite.alpha = 0;
    this.view.addChild(sprite);
    const drag = kind === 'flake' ? 5 : 2.5;
    const spin = (Math.random() - 0.5) * (kind === 'flake' ? 16 : 1.5);
    this.live.push({ sprite, vx, vy, spin, life: life, maxLife: life, drag, size, alpha, kind });
  }

  /** Crumbs knocked off the surface, thrown along the stroke. */
  crumbs(x: number, y: number, vx: number, vy: number, count: number, radius: number, colors: readonly number[], scale: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * radius;
      const kick = 0.3 + Math.random() * 1.1;
      this.add(
        'flake',
        x + Math.cos(a) * r,
        y + Math.sin(a) * r,
        vx * 0.45 * Math.random() + Math.cos(a) * kick,
        vy * 0.45 * Math.random() + Math.sin(a) * kick,
        (0.012 + Math.random() ** 2 * 0.03) * scale,
        0.6 + Math.random() * 0.9,
        pick(colors),
        1,
      );
    }
  }

  dust(x: number, y: number, vx: number, vy: number, tint: number, alpha: number) {
    const a = Math.random() * Math.PI * 2;
    this.add('dust', x, y, vx * 0.2 + Math.cos(a) * 0.2, vy * 0.2 + Math.sin(a) * 0.2, 0.16 + Math.random() * 0.16, 0.7 + Math.random() * 0.5, tint, alpha);
  }

  sparks(count: number, spread: number, cx = 0, cy = 0) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * spread;
      this.add('spark', cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0, 0, 0.08 + Math.random() * 0.14, 0.5 + Math.random() * 0.9, 0xfff0cc, 0.9);
    }
  }

  bubble(x: number, y: number) {
    const a = Math.random() * Math.PI * 2;
    const kick = Math.random() * 0.5;
    this.add('bubble', x + Math.cos(a) * 0.08, y + Math.sin(a) * 0.08, Math.cos(a) * kick, Math.sin(a) * kick - 0.1, 0.05 + Math.random() ** 2 * 0.12, 0.6 + Math.random(), 0xffffff, 0.9);
  }

  update(dt: number) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.view.removeChild(p.sprite);
        this.pool.push(p.sprite);
        this.live[i] = this.live[this.live.length - 1];
        this.live.pop();
        continue;
      }
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp;
      p.vy *= damp;
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.rotation += p.spin * dt * (p.kind === 'flake' ? damp * Math.min(1, Math.hypot(p.vx, p.vy) * 2) : 1);
      const t = 1 - p.life / p.maxLife;
      let size = p.size;
      let fade = Math.min(1, (1 - t) * 3);
      if (p.kind === 'dust') {
        size *= 1 + t * 1.8;
        fade = (1 - t) * Math.min(1, t * 8);
      } else if (p.kind === 'spark') {
        size *= Math.sin(Math.PI * t);
      } else if (p.kind === 'bubble') {
        size *= Math.min(1, t * 5) * (0.8 + 0.4 * t);
        fade = Math.min(1, (1 - t) * 8);
      }
      p.sprite.alpha = p.alpha * fade;
      p.sprite.scale.set(size / p.sprite.texture.width);
    }
  }
}

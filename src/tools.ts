import { Graphics } from 'pixi.js';
import type { ToolSpec } from './grime';
import { POWER_ART, POWER_IDS, type PowerId } from './powers';

/** Tools that rub a layer away. */
export type RubId = 'cloth' | 'brush' | 'scraper' | 'polish' | 'paint';
/** The others follow a seam or strike. */
export type ToolId = RubId | PowerId | 'iron' | 'needle' | 'gilder' | 'hammer';

/** Handles sold in the workshop: base, highlight and the dark cap. */
export const HANDLES: readonly (readonly [number, number, number])[] = [
  [0x9c4f2b, 0xe09a63, 0x3c1d10], [0x2c2a33, 0x77748a, 0xd0a659], [0x1f6b5c, 0x6fc9b2, 0x0d2f28], [0xb8892c, 0xffe08a, 0x6b1f1c],
];
let handle = HANDLES[0];
/** Applies to tools drawn from now on. */
export const setHandle = (index: number) => { handle = HANDLES[index] ?? HANDLES[0]; };
/** A brush with another handle, for the shop. */
export function drawSample(index: number): Graphics {
  const current = handle;
  handle = HANDLES[index];
  const g = drawBrush();
  handle = current;
  return g;
}

/** Art is drawn in large units: PixiJS picks curve smoothness from the local size. The contact point is (0, 0). */
export const ART = 100;

/** Handle axis runs along +Y before rotation. */
const HANDLE_TILT = -Math.PI / 4;

function drawHandle(g: Graphics, top: number, length: number, width: number) {
  const w = width / 2;
  g.moveTo(-w * 0.7, top)
    .bezierCurveTo(-w * 1.5, top + length * 0.35, -w * 0.8, top + length * 0.6, -w, top + length * 0.9)
    .quadraticCurveTo(-w * 0.8, top + length, 0, top + length)
    .quadraticCurveTo(w * 0.8, top + length, w, top + length * 0.9)
    .bezierCurveTo(w * 0.8, top + length * 0.6, w * 1.5, top + length * 0.35, w * 0.7, top)
    .closePath()
    .fill(handle[0]);
  g.moveTo(-w * 0.45, top + length * 0.08)
    .bezierCurveTo(-w * 0.95, top + length * 0.35, -w * 0.4, top + length * 0.6, -w * 0.5, top + length * 0.88)
    .stroke({ width: w * 0.3, color: handle[1], alpha: 0.75, cap: 'round' });
  g.circle(0, top + length * 0.91, w * 0.28).fill(handle[2]);
}

function finish(g: Graphics): Graphics {
  g.rotation = HANDLE_TILT;
  g.scale.set(1 / ART);
  return g;
}

function drawBrush(): Graphics {
  const g = new Graphics();
  // Bristles fan out around the contact point.
  for (let i = -7; i <= 7; i++) {
    const x = i / 7;
    const tip = -13 * Math.sqrt(1 - x * x * 0.7) - (i % 2 ? 1.2 : 0);
    g.moveTo(x * 10.5, 12)
      .lineTo(x * 16, tip)
      .stroke({ width: 2.4, color: i % 2 ? 0xd9b77c : 0xf0d9a8, cap: 'round' });
  }
  g.roundRect(-12.5, 9, 25, 10, 2).fill(0xb9b2a5);
  g.rect(-12.5, 11.5, 25, 1.4).fill(0x7d766b);
  g.rect(-12.5, 15.2, 25, 1.4).fill(0x7d766b);
  drawHandle(g, 18.5, 72, 17);
  return finish(g);
}

function drawScraper(): Graphics {
  const g = new Graphics();
  g.poly([-12.5, -5, 12.5, -5, 5.5, 20, -5.5, 20]).fill(0xaeb6bd);
  g.poly([-12.5, -5, -2, -5, -1.2, 20, -5.5, 20]).fill(0xdfe5e9);
  g.rect(-12.5, -5.8, 25, 2).fill(0xffffff);
  g.roundRect(-6.5, 18.5, 13, 7, 1.5).fill(0xd09a45);
  drawHandle(g, 25, 64, 15);
  return finish(g);
}

/** Folded rag: a soft wavy outline with creases and a stitched hem. */
const drawCloth = (base: number, fold: number, light: number) => () => {
  const g = new Graphics();
  const outline = (r: number, wave: number) => {
    const points: number[] = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const k = r + wave * Math.sin(a * 5 + 0.6) + wave * 0.6 * Math.sin(a * 9);
      points.push(Math.cos(a) * k * 1.12, Math.sin(a) * k * 0.94 + 2);
    }
    return points;
  };
  g.poly(outline(20.5, 1.5)).fill(fold);
  g.poly(outline(19, 1.4)).fill(base);
  g.poly(outline(16.6, 1.2)).stroke({ width: 0.7, color: light, alpha: 0.7 });
  for (const [x0, y0, x1, y1, bend] of [[-13, -5, 3, -9, -4], [-9, 6, 9, 1, -5], [-2, 13, 14, 7, -4]]) {
    g.moveTo(x0, y0).quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend, x1, y1).stroke({ width: 2.6, color: fold, alpha: 0.75, cap: 'round' });
    g.moveTo(x0, y0 - 2.2).quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend - 2.2, x1, y1 - 2.2).stroke({ width: 1.3, color: light, alpha: 0.85, cap: 'round' });
  }
  return finish(g);
};

function drawPaintbrush(): Graphics {
  const g = new Graphics();
  g.moveTo(0, -4).bezierCurveTo(-4.5, 3, -4, 8, -3, 13).lineTo(3, 13).bezierCurveTo(4, 8, 4.5, 3, 0, -4).closePath().fill(0x7a4a2c);
  g.moveTo(0, -4).bezierCurveTo(-4, 2, -4, 5, -3.6, 7).quadraticCurveTo(0, 9, 3.6, 7).bezierCurveTo(4, 5, 4, 2, 0, -4).closePath().fill(0x1d3f94);
  g.roundRect(-3.4, 12, 6.8, 13, 1).fill(0xcfd4d9);
  g.rect(-3.4, 15, 6.8, 1).fill(0x868c93);
  g.rect(-3.4, 21, 6.8, 1).fill(0x868c93);
  drawHandle(g, 24.5, 70, 7);
  return finish(g);
}

/** Fine brush loaded with gold. */
function drawGilder(): Graphics {
  const g = drawPaintbrush();
  g.moveTo(0, -4).bezierCurveTo(-4, 2, -4, 5, -3.6, 7).quadraticCurveTo(0, 9, 3.6, 7).bezierCurveTo(4, 5, 4, 2, 0, -4).closePath().fill(0xf0b93a);
  return g;
}

function drawIron(): Graphics {
  const g = new Graphics();
  g.circle(0, 0, 5).fill({ color: 0xff8a2a, alpha: 0.35 });
  g.poly([0, -1.5, 3.2, 9, -3.2, 9]).fill(0xffc27a);
  g.roundRect(-3.6, 8, 7.2, 22, 2).fill(0xb9c0c8).rect(-3.6, 12, 7.2, 1.2).rect(-3.6, 25, 7.2, 1.2).fill(0x6e757d);
  drawHandle(g, 29, 62, 14);
  return finish(g);
}

function drawNeedle(): Graphics {
  const g = new Graphics();
  g.moveTo(0, 34).bezierCurveTo(16, 44, -8, 58, 12, 74).stroke({ width: 1.8, color: 0xb3241f, cap: 'round' });
  g.poly([0, -2, 1.7, 8, 2.2, 36, -2.2, 36, -1.7, 8]).fill(0xc9d0d8);
  g.moveTo(-0.5, 3).lineTo(-0.7, 28).stroke({ width: 0.8, color: 0xffffff });
  g.ellipse(0, 32.5, 0.9, 2.6).fill(0x2a2f36);
  return finish(g);
}

function drawHammer(): Graphics {
  const g = new Graphics();
  drawHandle(g, 12, 78, 11);
  g.roundRect(-15, -4, 30, 17, 4).fill(0x858d96).roundRect(-15, -4, 30, 6, 3).fill(0xc2c9d0);
  g.roundRect(-18, -5.5, 6, 20, 2.5).roundRect(12, -5.5, 6, 20, 2.5).fill(0xa6aeb6);
  return finish(g);
}

export const DRAW: Record<ToolId, () => Graphics> = {
  cloth: drawCloth(0xe0d2b4, 0xa8946c, 0xfff6e0),
  brush: drawBrush,
  scraper: drawScraper,
  polish: drawCloth(0x5f86ad, 0x355674, 0xb5d3ec),
  paint: drawPaintbrush,
  iron: drawIron,
  needle: drawNeedle,
  gilder: drawGilder,
  hammer: drawHammer,
  ...(Object.fromEntries(POWER_IDS.map((id) => [id, () => finish(POWER_ART[id](new Graphics()))])) as Record<PowerId, () => Graphics>),
};

export const TOOLS: Record<RubId, ToolSpec> = {
  cloth: { radius: 0.2, power: [17, 0], hardness: 0.3 },
  brush: { radius: 0.165, power: [24, 0], hardness: 0.35 },
  scraper: { radius: 0.13, power: [6, 28], hardness: 0.8 },
  polish: { radius: 0.2, power: [19, 0], hardness: 0.25 },
  paint: { radius: 0.085, power: [60, 0], hardness: 0.6 },
};

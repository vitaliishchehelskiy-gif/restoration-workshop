import { Graphics } from 'pixi.js';
import type { ToolSpec } from './grime';

/** Power tools: bought with coins or tried for one item after an ad. They work while held still, too. */

export type Mess = 'mud' | 'haze' | 'paint';
export const POWER_IDS = ['drill', 'buffer', 'airbrush', 'steam', 'foam', 'blaster', 'sonic'] as const;
export type PowerId = (typeof POWER_IDS)[number];

export interface Power {
  price: number;
  /** Stages where the tool helps. */
  kinds: readonly Mess[];
  spec: ToolSpec;
  /** `hold` cleans under the tip, `foam` leaves blobs that go on working, `wave` cleans a large circle. */
  mode: 'hold' | 'foam' | 'wave';
  /** Friction sound it borrows and the pitch of its motor, 0 = silent. */
  voice: 'cloth' | 'brush' | 'scraper' | 'polish' | 'paint';
  motor: number;
}

export const POWERS: Record<PowerId, Power> = {
  drill: { price: 500, kinds: ['mud'], mode: 'hold', voice: 'brush', motor: 92, spec: { radius: 0.15, power: [22, 13], hardness: 0.5 } },
  buffer: { price: 600, kinds: ['haze'], mode: 'hold', voice: 'polish', motor: 70, spec: { radius: 0.25, power: [22, 0], hardness: 0.25 } },
  airbrush: { price: 700, kinds: ['paint'], mode: 'hold', voice: 'paint', motor: 0, spec: { radius: 0.15, power: [50, 0], hardness: 0.4 } },
  steam: { price: 900, kinds: ['mud', 'haze'], mode: 'hold', voice: 'paint', motor: 0, spec: { radius: 0.3, power: [17, 0], hardness: 0.15 } },
  foam: { price: 1300, kinds: ['mud'], mode: 'foam', voice: 'paint', motor: 0, spec: { radius: 0.17, power: [10, 10], hardness: 0.5 } },
  blaster: { price: 1800, kinds: ['mud'], mode: 'hold', voice: 'scraper', motor: 0, spec: { radius: 0.12, power: [46, 40], hardness: 0.7 } },
  sonic: { price: 2500, kinds: ['mud', 'haze'], mode: 'wave', voice: 'polish', motor: 240, spec: { radius: 0.45, power: [13, 12], hardness: 0 } },
};

export const isPower = (id: string): id is PowerId => id in POWERS;
export const ownsPower = (owned: readonly string[], id: PowerId) => owned.includes(`tool_${id}`);
export const powersFor = (kind: Mess) => POWER_IDS.filter((id) => POWERS[id].kinds.includes(kind));

// ---------------------------------------------------------------- art: the contact point is (0, 0), the body runs along +Y

/** Rounded casing with a highlight, a grip and a switch. */
function casing(g: Graphics, top: number, color: number, light: number) {
  g.roundRect(-9, top + 34, 18, 34, 7).fill(0x24262b).roundRect(-6, top + 42, 3, 20, 1.5).fill(0x555a63);
  g.roundRect(-13, top, 26, 42, 9).fill(color).roundRect(-9.5, top + 5, 4.5, 30, 2.2).fill({ color: light, alpha: 0.85 });
  g.circle(4, top + 27, 3.6).fill(0xd2452f);
}

export const POWER_ART: Record<PowerId, (g: Graphics) => Graphics> = {
  drill(g) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6).lineTo(Math.cos(a) * 15, Math.sin(a) * 15).stroke({ width: 3, color: i % 2 ? 0xd0a045 : 0xf2cf7c, cap: 'round' });
    }
    g.circle(0, 0, 8).fill(0x8f979f).circle(0, 0, 3).fill(0x4a5058).rect(-3.5, 7, 7, 15).fill(0xb9c0c8);
    casing(g, 20, 0xe07a2c, 0xffc48c);
    for (const y of [27, 32, 37]) g.rect(1, y, 8, 2).fill(0x8a3f10);
    return g;
  },
  buffer(g) {
    for (let i = 0; i < 14; i++) g.circle(Math.cos(i * 0.449) * 17, Math.sin(i * 0.449) * 17, 5).fill(i % 2 ? 0xf6efdd : 0xe2d5b8);
    g.circle(0, 0, 18).fill(0xfbf6e8).circle(0, 0, 12).stroke({ width: 1.5, color: 0xd6c8a6 }).circle(0, 0, 5.5).fill(0x8f979f).rect(-3.5, 10, 7, 14).fill(0xb9c0c8);
    casing(g, 22, 0x7b4fa3, 0xcaa8e8);
    return g;
  },
  airbrush(g) {
    g.poly([-1.2, -2, 1.2, -2, 4, 14, -4, 14]).fill(0xd9dee3).rect(-4.5, 13, 9, 4).fill(0xd0a045);
    g.poly([4, 24, 20, 16, 24, 28, 6, 32]).fill(0x8f979f).ellipse(22, 21, 4.5, 7).fill(0x1d3f94);
    g.roundRect(-5.5, 17, 11, 62, 5).fill(0xaeb6bd).roundRect(-3.5, 20, 3, 54, 1.5).fill(0xffffff).circle(0, 34, 3.4).fill(0x3a4048);
    return g;
  },
  steam(g) {
    g.poly([-17, -3, 17, -3, 8, 13, -8, 13]).fill(0x3a4048).rect(-17, -4.5, 34, 3).fill(0x747d87).rect(-4, 12, 8, 14).fill(0xb9c0c8);
    casing(g, 24, 0x2f9aa8, 0xa8ecf2);
    g.roundRect(-1, 29, 9, 16, 3).fill(0xd9f6ff).roundRect(-1, 37, 9, 8, 3).fill(0x4aa8e0);
    return g;
  },
  foam(g) {
    g.circle(-4, 0, 6).circle(4, 1, 5).circle(0, -5, 5).fill(0xffffff);
    g.roundRect(-3, 3, 6, 9, 2).fill(0xe8e2d2).roundRect(-8, 11, 16, 9, 3).fill(0xd2452f);
    g.roundRect(-14, 19, 28, 58, 7).fill(0x3fa87a).roundRect(-10.5, 23, 4.5, 48, 2.2).fill({ color: 0xc4f2dc, alpha: 0.8 });
    g.rect(-14, 36, 28, 22).fill(0xfff6e0).circle(-4, 49, 5).circle(5, 46, 6).circle(3, 53, 3.5).fill(0x7fd4ff);
    return g;
  },
  blaster(g) {
    g.poly([-2.6, -3, 2.6, -3, 6, 18, -6, 18]).fill(0xaeb6bd).rect(-6.5, 16, 13, 5).fill(0x4a5058);
    g.moveTo(0, 84).bezierCurveTo(0, 92, 8, 88, 7, 95).stroke({ width: 5, color: 0x24262b, cap: 'round' });
    casing(g, 21, 0xf0c23a, 0xfff0a8);
    for (const y of [25, 33, 41]) g.poly([-2, y + 7, 11, y, 11, y + 4, -2, y + 11]).fill(0x24262b);
    return g;
  },
  sonic(g) {
    g.circle(0, 0, 14).fill({ color: 0x55e0ff, alpha: 0.4 }).circle(0, 0, 13).stroke({ width: 5, color: 0xd9dee3 }).circle(0, 0, 6).fill(0xb8f6ff);
    g.rect(-3.5, 14, 7, 10).fill(0x8f979f);
    casing(g, 23, 0x27365e, 0x7fa0e8);
    for (const y of [29, 35, 41]) g.roundRect(-1, y, 10, 2.6, 1.3).fill(0x55e0ff);
    return g;
  },
};

/** What a tool removes, as coloured dots for the shop. */
export function drawMess(id: PowerId): Graphics {
  const { kinds, spec } = POWERS[id];
  const colors = [...(kinds.includes('mud') ? [0x857a64] : []), ...(spec.power[1] ? [0xd2632a] : []), ...(kinds.includes('haze') ? [0xc4dcee] : []), ...(kinds.includes('paint') ? [0x2f5fd0] : [])];
  const g = new Graphics();
  colors.forEach((color, i) => g.circle(-i * 15, 0, 6).fill(color).stroke({ width: 1.8, color: 0xfff0d2 }));
  return g;
}

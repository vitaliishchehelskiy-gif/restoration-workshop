import { Graphics } from 'pixi.js';

/** Regular customers of the workshop, drawn as portraits in a -50..50 box. */

export const CLIENTS = 6;
/** Orders of one customer that fill the hearts and bring a present. */
export const HEARTS = 3;

const SKIN = [0xf2c9a1, 0xd9a273, 0xf6d6b8, 0x9a6440, 0xeebd94, 0xc98a5c];

export function drawHeart(size: number, full: boolean): Graphics {
  const s = size / 20;
  return new Graphics()
    .moveTo(0, 8 * s).bezierCurveTo(-16 * s, -2 * s, -9 * s, -13 * s, 0, -5 * s).bezierCurveTo(9 * s, -13 * s, 16 * s, -2 * s, 0, 8 * s)
    .fill(full ? 0xe2483d : 0x1c110a).stroke({ width: 1.6 * s, color: full ? 0xffc0b0 : 0x8a6743 });
}

export function drawClient(id: number): Graphics {
  const g = new Graphics();
  const skin = SKIN[id] ?? SKIN[0];
  const coat = [0x7c4a6a, 0x2f5c86, 0x4fae8a, 0xb5532d, 0x59606b, 0xd9a13a][id] ?? 0x7c4a6a;
  // Hair behind the head.
  if (id === 0) g.circle(0, -34, 13).circle(0, -10, 29).fill(0xd9d6d0);
  if (id === 2) g.roundRect(-30, -28, 60, 62, 22).fill(0xb5472a);
  if (id === 3) g.circle(-22, -18, 14).circle(22, -18, 14).circle(0, -28, 20).fill(0x1d1210);
  if (id === 5) g.circle(-27, -2, 11).circle(27, -2, 11).fill(0x5b3218);
  // Shoulders, neck and face.
  g.moveTo(-42, 50).bezierCurveTo(-40, 22, -16, 22, 0, 22).bezierCurveTo(16, 22, 40, 22, 42, 50).closePath().fill(coat);
  g.roundRect(-8, 12, 16, 16, 6).fill(skin);
  g.ellipse(0, -5, 23, 26).fill(skin);
  g.circle(-23, -3, 5).circle(23, -3, 5).fill(skin);
  // Hair, hats and beards in front.
  if (id === 0) g.moveTo(-24, -10).bezierCurveTo(-20, -38, 20, -38, 24, -10).bezierCurveTo(12, -24, -12, -24, -24, -10).fill(0xeceae5);
  if (id === 1) {
    g.ellipse(0, 12, 17, 13).fill(0x6b4a2e).ellipse(0, 9, 8, 3).fill(skin);
    g.roundRect(-27, -26, 54, 7, 3).fill(0x14212f).roundRect(-22, -44, 44, 22, 8).fill(0x1f3a57).rect(-22, -30, 44, 4).fill(0xe0b661);
  }
  if (id === 2) g.moveTo(-24, -6).bezierCurveTo(-24, -40, 24, -40, 24, -6).bezierCurveTo(16, -22, -4, -24, -24, -6).fill(0xd05a34);
  if (id === 3) g.moveTo(-22, -14).bezierCurveTo(-16, -36, 16, -36, 22, -14).bezierCurveTo(8, -24, -8, -24, -22, -14).fill(0x2a1a16);
  if (id === 4) g.roundRect(-20, -50, 40, 26, 4).fill(0x24262b).roundRect(-31, -28, 62, 6, 3).fill(0x24262b).rect(-20, -33, 40, 5).fill(0x9c2f2b);
  if (id === 5) {
    g.moveTo(-23, -8).bezierCurveTo(-22, -36, 22, -36, 23, -8).bezierCurveTo(10, -20, -10, -20, -23, -8).fill(0x7a4524);
    g.poly([-37, -18, -27, -10, -37, -2]).poly([-17, -18, -27, -10, -17, -2]).fill(0xe2483d);
  }
  // Face.
  for (const s of [-1, 1]) {
    g.circle(s * 9, -5, 3.2).fill(0x2a1a12).circle(s * 9 - 1, -6.2, 1).fill(0xffffff);
    g.ellipse(s * 14, 4, 4.5, 2.8).fill({ color: 0xe2604d, alpha: 0.3 });
  }
  if (id !== 1) g.moveTo(-7, 8).quadraticCurveTo(0, 14, 7, 8).stroke({ width: 2.4, color: 0x7a2f1d, cap: 'round' });
  if (id === 0 || id === 4) {
    for (const s of [-1, 1]) g.circle(s * 9, -5, 7.5).stroke({ width: 1.8, color: id ? 0xe0b661 : 0x5a4632 });
    g.moveTo(-1.5, -5).lineTo(1.5, -5).stroke({ width: 1.8, color: id ? 0xe0b661 : 0x5a4632 });
  }
  if (id === 4) g.moveTo(0, 6).bezierCurveTo(-5, 2, -13, 3, -15, 8).bezierCurveTo(-9, 8, -4, 9, 0, 7).bezierCurveTo(4, 9, 9, 8, 15, 8).bezierCurveTo(13, 3, 5, 2, 0, 6).fill(0x8f8f94);
  return g;
}

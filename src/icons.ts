import { Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { drawKitIcon } from './kit';
import { words } from './lang';
import { RELICS } from './relics';
import { PLAYGAMA, type RewardId } from './platform';
import { STORY, type RelicId, type StoryId } from './save';
import { contour, FORMS, type FormId } from './shapes';

/** Flat icons in a -50..50 box, so little text is needed to understand the shop. */

export const ACCENT = 0xffc766;
export const DARK = 0x3a2413;
/** Felt of the bench pad: the first one is free, the next four also come from the hidden compartment. */
export const PADS: readonly (readonly [number, number, number])[] = [
  [0.075, 0.17, 0.155], [0.22, 0.05, 0.07], [0.05, 0.09, 0.24], [0.15, 0.07, 0.21], [0.24, 0.15, 0.05],
  [0.05, 0.05, 0.06], [0.3, 0.13, 0.17], [0.27, 0.25, 0.2],
];
/** How many of them the hidden compartment holds. */
export const GIFT_PADS = 4;

export function drawBolt(g: Graphics) {
  return g.poly([8, -40, -24, 6, -3, 6, -10, 40, 24, -10, 4, -10]).fill(0x7fd4ff).stroke({ width: 3, color: 0xe8f8ff, join: 'round' });
}

/**
 * Label of a button that shows a rewarded ad: a play sign and the word, `y` is its middle.
 * Playgama also wants the reward in words, so there the label has two lines and the icon makes room for it.
 */
export function adLabel(y: number, reward: RewardId, icon: Container): Container {
  const view = new Container();
  const line = (text: string, fontSize: number) =>
    new Text({ text, resolution: 3, style: { fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 'bold', fontSize, fill: DARK } });
  const text = line(words.ad, 19);
  const w = text.width + 26;
  text.anchor.set(0, 0.5);
  text.position.set(-w / 2 + 20, 0);
  const top = PLAYGAMA ? -40 : -14;
  view.addChild(
    new Graphics()
      .roundRect(-w / 2 - 2, top, w + 4, 14 - top, 9).fill(0xf4f0e6).stroke({ width: 3, color: DARK })
      .poly([-w / 2 + 5, -6, -w / 2 + 15, 0, -w / 2 + 5, 6]).fill(DARK),
    text,
  );
  view.position.y = y;
  if (!PLAYGAMA) return view;
  const prize = line(words.rewards[reward], 24);
  prize.anchor.set(0.5);
  prize.scale.set(Math.min(1, (w - 4) / prize.width));
  prize.position.y = -24;
  view.addChild(prize);
  // A little wider than its button of a hundred units, but clear of the next one.
  view.scale.set(108 / (w + 7));
  icon.scale.set(icon.scale.x * 0.62);
  icon.position.set(icon.position.x * 0.62, icon.position.y * 0.62 - 22);
  return view;
}

/** Button to the next story item: its picture, its name and its place in the collection. */
export function nextLabel(id: StoryId): Container {
  const view = new Container();
  const icon = drawShelfItem(id === 'secret' ? 'watch' : id, true);
  icon.scale.set(0.5);
  icon.position.set(-14, -18);
  const arrow = drawArrow();
  arrow.scale.set(0.42);
  arrow.position.set(32, -18);
  const line = (text: string, fontSize: number, y: number, fill: number) => {
    const t = new Text({ text, resolution: 3, style: { fontFamily: 'Arial, Helvetica, sans-serif', fontWeight: 'bold', fontSize, fill } });
    t.anchor.set(0.5);
    t.scale.set(Math.min(1, 100 / t.width));
    t.position.y = y;
    return t;
  };
  view.addChild(
    icon,
    arrow,
    new Graphics().roundRect(-55, 7, 110, 46, 9).fill(0xf4f0e6).stroke({ width: 3, color: DARK }),
    line(words.names[id], 19, 20, DARK),
    line(`${words.next}: ${STORY.indexOf(id) + 1} / ${STORY.length}`, 16, 40, 0x6b4a2b),
  );
  return view;
}

export function coin(radius: number): Graphics {
  return new Graphics()
    .circle(0, 0, radius).fill(0xb97b22)
    .circle(0, 0, radius * 0.88).fill(0xf6c453)
    .circle(0, 0, radius * 0.66).stroke({ width: radius * 0.1, color: 0xc88a2a })
    .roundRect(-radius * 0.1, -radius * 0.38, radius * 0.2, radius * 0.76, radius * 0.1).fill(0xc88a2a);
}

/** Shelf item; without `found` only a dark silhouette is visible. */
const relicIcons = new Map<string, Texture>();

export function drawShelfItem(id: string, found: boolean): Container {
  if (id in RELICS) {
    const key = `${id}${found}`;
    const texture = relicIcons.get(key) ?? Texture.from(drawKitIcon(RELICS[id as RelicId], id as RelicId, found));
    relicIcons.set(key, texture);
    const icon = new Sprite(texture);
    icon.anchor.set(0.5);
    icon.setSize(100);
    const view = new Container();
    view.addChild(icon);
    return view;
  }
  const g = new Graphics();
  const c = (color: number) => (found ? color : 0x4b3626);
  if (id === 'watch') {
    g.roundRect(-7, -47, 14, 12, 4).fill(c(0x9298a1));
    g.circle(0, 5, 38).fill(c(0xa3a9b2));
    g.circle(0, 5, 31).fill(c(0xf1e6cf));
    if (found) g.moveTo(0, 5).lineTo(0, -16).moveTo(0, 5).lineTo(14, 12).stroke({ width: 4, color: 0x2f4f8f, cap: 'round' }).circle(0, 5, 3.5).fill(0x2f4f8f);
  } else if (id === 'box') {
    g.roundRect(-42, -36, 84, 30, 6).fill(c(0xb98a3c));
    g.roundRect(-44, -8, 88, 42, 6).fill(c(0x7b4520));
    if (found) {
      g.roundRect(-34, 2, 68, 22, 4).fill(0x4a1018).roundRect(-28, 6, 44, 12, 4).fill(0xe0b661);
      g.circle(28, 12, 6).fill(0xc9ced4);
    }
  } else if (id === 'lantern') {
    g.moveTo(-24, -20).bezierCurveTo(-26, -58, 26, -58, 24, -20).stroke({ width: 4, color: c(0xa7afb8) });
    g.poly([-24, -20, -9, -37, 9, -37, 24, -20]).fill(c(0xc98246));
    g.roundRect(-22, -20, 44, 44, 5).fill(c(0xffd98a));
    if (found) g.ellipse(0, 6, 7, 13).fill(0xff9a2e).ellipse(0, 9, 3.5, 7).fill(0xfff3c4);
    for (const x of [-26, 21]) g.rect(x, -20, 5, 46).fill(c(0xc98246));
    g.roundRect(-32, 24, 64, 18, 5).fill(c(0xc98246));
  } else if (id === 'bear') {
    const [fur, cream] = [c(0xa8692f), c(0xecd3a4)];
    for (const s of [-1, 1]) g.circle(s * 15, -37, 9).circle(s * 25, 12, 10).circle(s * 17, 36, 11).fill(fur);
    g.ellipse(0, 17, 24, 25).fill(fur).circle(0, -20, 21).fill(fur);
    if (found) {
      g.ellipse(0, 21, 14, 15).fill(cream).ellipse(0, -13, 10, 8).fill(cream).ellipse(0, -16, 4, 3).fill(0x22150f);
      for (const s of [-1, 1]) g.circle(s * 8, -25, 2.8).fill(0x22150f).poly([0, 3, s * 13, -4, s * 13, 9]).fill(0xc62f3b);
    }
  } else if (id === 'radio') {
    g.moveTo(-38, 40).lineTo(-38, 0).bezierCurveTo(-38, -56, 38, -56, 38, 0).lineTo(38, 40).closePath().fill(c(0x8a4d24));
    if (found) {
      g.circle(0, -11, 20).fill(0xc9ab74);
      for (const x of [-10, 0, 10]) g.rect(x - 1.5, -30, 3, 38).fill(0x6e3a1a);
      g.roundRect(-28, 13, 56, 10, 3).fill(0xffe2a0).rect(5, 13, 2, 10).fill(0xc22a1c);
      for (const s of [-1, 1]) g.circle(s * 20, 32, 5.5).fill(0xe0b661);
    }
  } else if (id === 'teapot') {
    g.moveTo(-20, 26).bezierCurveTo(-36, 16, -36, -4, -47, -14).lineTo(-40, -20).bezierCurveTo(-30, -10, -24, 0, -14, 4).closePath().fill(c(0xc4693c));
    g.ellipse(27, 8, 16, 15).stroke({ width: 6, color: c(0x6b3417) });
    g.ellipse(0, 12, 29, 23).fill(c(0xd9804d)).roundRect(-15, 32, 30, 7, 2).fill(c(0xc4693c));
    g.moveTo(-16, -8).bezierCurveTo(-12, -24, 12, -24, 16, -8).closePath().fill(c(0xe89a68)).circle(0, -25, 5).fill(c(0x3a1d10));
    if (found) g.circle(0, 12, 8).fill(0x1c4fa3).circle(-16, 12, 4).circle(16, 12, 4).fill(0x1c4fa3);
  } else if (id === 'vase') {
    if (found) for (const [x, y, color] of [[-13, -36, 0xf4a3b5], [1, -42, 0xfff4e6], [14, -35, 0x8fa8f0]]) g.moveTo(0, -14).lineTo(x, y).stroke({ width: 2.5, color: 0x4f8a45 }).circle(x, y, 7).fill(color).circle(x, y, 2.5).fill(0xf0c04a);
    g.moveTo(-12, -22).bezierCurveTo(-4, -6, -28, 0, -26, 16).bezierCurveTo(-25, 30, -12, 32, -14, 44).lineTo(14, 44).bezierCurveTo(12, 32, 25, 30, 26, 16).bezierCurveTo(28, 0, 4, -6, 12, -22).closePath().fill(c(0xf1ede4));
    if (found) {
      g.moveTo(-22, 4).lineTo(-6, 12).lineTo(2, 6).lineTo(24, 22).moveTo(-6, 12).lineTo(-10, 40).stroke({ width: 2.4, color: 0xe2a934, join: 'round' });
      g.circle(10, 4, 5).circle(4, 26, 5).fill(0x1f4fae);
    }
  } else {
    const sdf = FORMS[id as FormId];
    const outline = (inset: number) => contour(sdf, inset, 72).flatMap(([x, y]) => [x * 50, y * 50]);
    const metal = { round: 0xc77a4d, oval: 0xc9ccd4, octagon: 0xa3a9b2, flower: 0xd0a659, shield: 0x9aa7b5, heart: 0xd88a63, star: 0xffcf4d }[id as FormId];
    g.poly(outline(0)).fill(c(metal));
    if (found) g.poly(outline(0.16)).stroke({ width: 3, color: 0x4a2c16, alpha: 0.6 }).circle(0, 0, 9).fill(id === 'star' ? 0xc21c3a : 0x1f58c9).circle(-3, -3, 2.5).fill(0xffffff);
  }
  return g;
}

/** Wrapped parcel; the ribbon tells the kinds apart. */
export function drawParcel(golden: boolean): Graphics {
  const g = new Graphics();
  g.roundRect(-42, -34, 84, 74, 7).fill(golden ? 0xe9b93f : 0xb98a58);
  g.roundRect(-42, -34, 84, 16, 7).fill(golden ? 0xffdc74 : 0xcfa273);
  g.rect(-7, -34, 14, 74).fill(golden ? 0xb3241f : 0x7a5230);
  g.rect(-42, -4, 84, 11).fill(golden ? 0xb3241f : 0x7a5230);
  g.ellipse(-13, -39, 13, 7).ellipse(13, -39, 13, 7).fill(golden ? 0xd8413a : 0x94683f);
  return g;
}

/** Medal for the finished story. */
export function drawMedal(): Graphics {
  return new Graphics()
    .poly([-24, -40, -4, -40, 8, -4, -10, -4]).fill(0xb8322a)
    .poly([24, -40, 4, -40, -8, -4, 10, -4]).fill(0xd2452f)
    .circle(0, 14, 25).fill(0xe9b93f).stroke({ width: 3, color: 0x8a6116 })
    .star(0, 14, 5, 16, 7).fill(0xfff0d2);
}

export function drawGear(): Graphics {
  const g = new Graphics();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    g.moveTo(c * 18, s * 18).lineTo(c * 30, s * 30).stroke({ width: 13, color: 0xf0d9a8 });
  }
  return g.circle(0, 0, 23).fill(0xf0d9a8).circle(0, 0, 9.5).fill(DARK);
}

/** Toolbox: the shop of power tools. */
export function drawToolbox(): Graphics {
  const g = new Graphics();
  g.moveTo(-17, -14).lineTo(-17, -30).lineTo(17, -30).lineTo(17, -14).stroke({ width: 6, color: 0xaab1bb, join: 'round', cap: 'round' });
  g.roundRect(-42, -16, 84, 52, 7).fill(0xb8352c).roundRect(-42, -16, 84, 16, 7).fill(0xdb5347).rect(-42, 3, 84, 3).fill(0x6f1c17);
  g.roundRect(-9, -3, 18, 15, 3).fill(0xffd98a);
  g.poly([33, -46, 19, -25, 29, -25, 24, -8, 42, -31, 31, -31, 40, -46]).fill(0xffe08a).stroke({ width: 2.5, color: DARK, join: 'round' });
  return g;
}

/** Chest of presents; `open` shows the gold inside. */
export function drawChest(open: boolean): Graphics {
  const g = new Graphics();
  if (open) {
    g.moveTo(-38, -14).bezierCurveTo(-38, -48, 38, -48, 38, -14).closePath().fill(0x5c3216);
    for (const [x, y] of [[-22, -8], [-8, -13], [8, -13], [22, -8], [0, -7]]) g.circle(x, y, 9).fill(0xf6c453).stroke({ width: 2, color: 0xb97b22 });
  } else g.moveTo(-40, -6).bezierCurveTo(-40, -44, 40, -44, 40, -6).closePath().fill(0x9a5526);
  g.roundRect(-40, -6, 80, 44, 5).fill(0x7b4520).rect(-40, -6, 80, 6).fill(0xe0a83c);
  for (const x of [-30, 20]) g.rect(x, -4, 10, 42).fill(0xe0a83c);
  g.roundRect(-9, -8, 18, 20, 4).fill(0xffdc74).circle(0, 0, 3.4).fill(DARK).rect(-1.4, 0, 2.8, 7).fill(DARK);
  return g;
}

/** Magic wand: the master does this stage for the player. */
export function drawWand(): Graphics {
  const g = new Graphics().moveTo(-32, 24).lineTo(8, -16).stroke({ width: 9, color: 0x9c4f2b, cap: 'round' }).moveTo(2, -10).lineTo(8, -16).stroke({ width: 9, color: 0xfff0d2, cap: 'round' });
  const star = (x: number, y: number, r: number) => g.star(x, y, 5, r, r * 0.45).fill(0xffd35c);
  star(14, -22, 19);
  star(-20, -22, 8);
  star(30, 8, 8);
  return g;
}

/** Pinned order board. */
export function drawBoard(): Graphics {
  const g = new Graphics().roundRect(-42, -36, 84, 72, 6).fill(0x7b4520).roundRect(-36, -30, 72, 60, 3).fill(0xc79a63);
  for (const [x, y, r] of [[-17, -6, -0.08], [15, 3, 0.1]]) {
    const [c, s] = [Math.cos(r), Math.sin(r)];
    const at = (a: number, b: number) => [x + a * c - b * s, y + a * s + b * c];
    g.poly([...at(-13, -17), ...at(13, -17), ...at(13, 17), ...at(-13, 17)]).fill(0xfff6e0);
    for (const l of [-5, 2, 9]) g.moveTo(at(-8, l)[0], at(-8, l)[1]).lineTo(at(8, l)[0], at(8, l)[1]).stroke({ width: 2.4, color: 0x9a8266 });
    g.circle(...(at(0, -15) as [number, number]), 3.6).fill(0xd2452f);
  }
  return g;
}

/** Paint roller and a plant: the decoration shop. */
export function drawDecor(): Graphics {
  const g = new Graphics();
  g.roundRect(-38, -36, 52, 22, 5).fill(0x4fae8a).rect(-38, -30, 52, 4).fill({ color: 0xffffff, alpha: 0.35 });
  g.moveTo(14, -25).lineTo(24, -25).lineTo(24, -4).lineTo(-12, -4).lineTo(-12, 8).stroke({ width: 5, color: 0xaab1bb, join: 'round' });
  g.roundRect(-18, 6, 12, 32, 5).fill(0x9c4f2b);
  g.poly([12, 20, 36, 20, 32, 40, 16, 40]).fill(0xc4693c);
  for (const [x, y] of [[12, 4], [24, -2], [36, 4]]) g.moveTo(24, 20).quadraticCurveTo(x - 5, y + 8, x, y).quadraticCurveTo(x + 6, y + 8, 24, 20).fill(0x5f9e50);
  return g;
}

export const drawBack = (): Graphics => {
  const g = drawArrow();
  g.scale.x = -1;
  return g;
};

export function drawArrow(): Graphics {
  return new Graphics()
    .moveTo(-24, 0).lineTo(22, 0)
    .moveTo(2, -20).lineTo(22, 0).lineTo(2, 20)
    .stroke({ width: 10, color: DARK, cap: 'round', join: 'round' });
}

export function drawCheck(): Graphics {
  return new Graphics().moveTo(-22, 2).lineTo(-6, 18).lineTo(24, -16).stroke({ width: 10, color: DARK, cap: 'round', join: 'round' });
}

export function drawGift(): Graphics {
  const g = new Graphics();
  // Drawer of the hidden compartment with coloured felt inside.
  g.roundRect(-40, -26, 80, 56, 6).fill(0x6b4220).roundRect(-33, -20, 66, 30, 4).fill(0x1d120a);
  PADS.slice(1, 1 + GIFT_PADS).forEach(([r, gr, b], i) => g.circle(-22 + i * 15, -5, 9).fill([r * 2.4, gr * 2.4, b * 2.4]));
  g.circle(0, 21, 5).fill(ACCENT);
  return g;
}

export function drawPad(index: number): Graphics {
  const [r, g, b] = PADS[index] ?? PADS[0];
  return new Graphics().circle(0, 0, 36).fill([r * 2, g * 2, b * 2]).circle(0, 0, 31).stroke({ width: 2.5, color: 0xf0d9a8, alpha: 0.8 });
}

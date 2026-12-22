import type { Blueprint, KitScene, PartSpec } from './kit';
import { TAU } from './parts';
import { shade } from './pen';
import { arms, firebird, LAND, world } from './pictures';
import { at, cavity, COPPER, cover, DARK, flower, gear, GOLD, knob, spring, STEEL, twig, wedge, wornGear } from './relic-parts';
import { disc, ellipseAt, roundedBox, tube, union } from './shapes';

/** Rare things: globe, crown, stained-glass window, samovar and scales. */

const BALL = { x: 0, y: -0.16, r: 0.58 };
const LAND_COLORS = [0xc98a3c, 0x6fa04a, 0xd9b04a, 0xb8643c, 0x9a7ab0];

/** Outlines with short edges, so that they bend around the ball. */
const COASTS = LAND.map((points) => {
  const fine: number[] = [];
  const count = points.length / 2;
  for (let i = 0; i < count; i++) {
    const n = ((i + 1) % count) * 2;
    for (let k = 0; k < 6; k++) fine.push(points[i * 2] + ((points[n] - points[i * 2]) * k) / 6, points[i * 2 + 1] + ((points[n + 1] - points[i * 2 + 1]) * k) / 6);
  }
  return fine;
});

/** Land on the sphere, seen from the front. */
function drawLand({ fx, angle }: KitScene) {
  COASTS.forEach((points, n) => {
    const xy: number[] = [];
    let front = false;
    for (let i = 0; i < points.length; i += 2) {
      const lon = points[i] + 0.35 * angle;
      const lat = points[i + 1];
      const hidden = Math.cos(lon) < 0;
      front ||= !hidden;
      const [x, y] = [Math.sin(lon) * Math.cos(lat), Math.sin(lat)];
      // Points behind the edge are pushed out to it.
      const k = (hidden ? 1 / Math.max(0.01, Math.hypot(x, y)) : 1) * BALL.r * 97;
      xy.push(BALL.x * 100 + x * k, BALL.y * 100 + y * k);
    }
    if (front) fx.poly(xy).fill(LAND_COLORS[n]).stroke({ width: 1.2, color: 0x5a3a1c, alpha: 0.6, join: 'round' });
  });
}

export const globe: Blueprint = {
  outline: union(ellipseAt(0, BALL.y, 0.68, 0.72), roundedBox(0.46, 0.13, 0.06, 0, 0.8), roundedBox(0.09, 0.16, 0.03, 0, 0.6)),
  tones: [['#7b4520', '#b9783c', '#4a2712', '#d9a944'], ['#23303c', '#5a7488', '#101820', '#c9ced4'], ['#6a1f2a', '#b05a66', '#340c12', '#e0c080'], ['#3a4a2a', '#7c9460', '#1a2412', '#c4693c']],
  base(p, [wood, light, dark, brass]) {
    p.rod([0, 0.44, 0, 0.72], 0.12, wood, 0.7, 0);
    p.ring(BALL.x, BALL.y, 0.67, 0.08, brass);
    p.disc(BALL.x, BALL.y, BALL.r, '#3f8fb8', 0.75, 0, 0.04).disc(BALL.x - 0.12, BALL.y - 0.14, 0.38, '#58a8cc', 0.82, 0, 0);
    for (const r of [0.2, 0.42]) p.line(Array.from({ length: 25 }, (_, i) => [BALL.x + Math.cos((i / 24) * TAU) * r, BALL.y + Math.sin((i / 24) * TAU) * 0.57]).flat(), 0.008, '#a8d8ec', 0.8);
    for (const y of [-0.3, 0, 0.3]) p.line([BALL.x - Math.sqrt(0.33 - y * y), BALL.y + y, BALL.x + Math.sqrt(0.33 - y * y), BALL.y + y], 0.008, '#a8d8ec', 0.8);
    p.wood(0, 0.8, 0.9, 0.24, 0.06, wood).box(0, 0.69, 0.96, 0.05, 0.02, light, 0.8);
    cavity(p, 0, 0.81, 0.5, 0.15, 0.03, dark);
  },
  parts: {
    worn: { ...wornGear(0.1, -0.12, 0.81, 10) },
    gearA: gear(0.1, -0.12, 0.81, 10, GOLD, 1),
    gearB: gear(0.1, 0.08, 0.81, 10, STEEL, -1),
    panel: cover(0, 0.81, 0.58, 0.2, (p, [wood, light, , brass], u) => { p.wood(0, 0, 0.58 * u, 0.2 * u, 0.06, shade(wood, 0.08), 0.75).oval(0, 0, 0.13 * u, 0.055 * u, brass, 0.9, 1).disc(0, 0, 0.03 * u, light, 0.95); }),
    north: { ...knob(0.11, 0, -0.86, GOLD, 'pole') },
    south: { ...knob(0.11, 0, 0.5, GOLD, 'pole') },
    band: { half: 0.7, at: at(0, BALL.y), tray: 0.34, draw: (p, [, , , brass]) => { p.poly([-0.95, -0.03, 0.95, -0.03, 0.95, 0.05, -0.95, 0.05], brass, 0.9, 1, 0.015); for (let i = 0; i < 25; i++) p.line([-0.9 + i * 0.075, -0.02, -0.9 + i * 0.075, i % 4 ? 0.01 : 0.035], 0.008, DARK, 0.5); } },
    ship: { half: 0.11, at: at(0.34, 0.06), draw: (p) => { p.poly([-0.9, 0.3, 0.9, 0.3, 0.55, 0.85, -0.55, 0.85], '#7b4520', 0.95, 0, 0.06).poly([0, -0.95, 0.8, 0.15, 0, 0.15], '#fff6e0', 0.95).poly([-0.1, -0.6, -0.1, 0.15, -0.7, 0.15], '#d2402c', 0.95); } },
  },
  seams: [{ look: 'gold', paths: [[-0.5, -0.36, -0.36, -0.28, -0.38, -0.12, -0.22, -0.04, -0.26, 0.12], [0.12, -0.7, 0.16, -0.54, 0.3, -0.5, 0.28, -0.32], [0.14, 0.32, 0.24, 0.2, 0.4, 0.22]] }],
  dents: [[0.62, -0.42, 0.08], [-0.62, 0.1, 0.08], [0.4, 0.4, 0.08]],
  screws: [at(-0.35, 0.81), at(0.35, 0.81)],
  picture: world,
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'seam', n: 0 },
    { do: 'mosaic', n: 4 },
    { do: 'screws' },
    { do: 'lid', id: 'panel' },
    { do: 'swap', worn: ['worn'], ids: ['gearA', 'gearB'] },
    { do: 'wash', ids: ['north', 'south'] },
    { do: 'fit', ids: ['north', 'band', 'panel', 'south'] },
    { do: 'code', n: 5 },
    { do: 'rings', n: 5 },
    { do: 'fit', ids: ['ship'] },
    { do: 'wind', turns: 7, at: at(0, BALL.y) },
  ],
  song: [0, 4, 7, 4, 2, 5, 9, 5, 4, 7, 10, 7, 5, 4, 2, -1],
  beat: 0.28,
  live(scene, time) {
    drawLand(scene);
    scene.slots.ship.rotation = scene.running ? Math.sin(time * 2.2) * 0.2 : 0;
  },
};

const POINTS = [-0.66, -0.35, 0, 0.35, 0.66];
const tip = (i: number) => -0.42 - [0.08, 0.2, 0.34, 0.2, 0.08][i];

export const crown: Blueprint = {
  outline: union(roundedBox(0.72, 0.2, 0.08, 0, 0.5), roundedBox(0.68, 0.3, 0.05, 0, 0.08), ...POINTS.map((x, i) => tube(x * 0.92, 0, 0.17, x, tip(i), 0.05))),
  tones: [['#e0b040', '#fff0b8', '#8a2030', '#7a5210'], ['#c9d0d8', '#ffffff', '#23407f', '#5a626a'], ['#d9926a', '#ffdcc4', '#1f5a4a', '#7a3a1c'], ['#d9c060', '#fffbd0', '#4a2a6a', '#6a5418']],
  base(p, [gold, light, velvet]) {
    p.blob([-0.62, 0.2, -0.5, -0.3, 0, -0.46, 0.5, -0.3, 0.62, 0.2], velvet, 0.5, 0, 0.04);
    const xy: number[] = [-0.7, 0.42];
    POINTS.forEach((x, i) => { xy.push(x, tip(i)); if (i < 4) xy.push((x + POINTS[i + 1]) / 2, 0.02); });
    p.poly([...xy, 0.7, 0.42], gold, 0.75, 1, 0.035);
    POINTS.forEach((x, i) => p.disc(x, tip(i) - 0.02, 0.055, light, 0.9, 1));
    p.box(0, 0.5, 1.46, 0.4, 0.09, gold, 0.8, 1).box(0, 0.33, 1.5, 0.06, 0.03, light, 0.92, 1).box(0, 0.68, 1.5, 0.06, 0.03, light, 0.92, 1);
    for (const [x, y, r] of [[0, 0.5, 0.12], [-0.4, 0.5, 0.09], [0.4, 0.5, 0.09]]) p.disc(x, y, r, shade(gold, -0.5), 0.4, 1);
  },
  parts: {
    ruby: { half: 0.14, at: at(0, 0.5), draw: (p) => { p.disc(0, 0, 0.94, GOLD, 0.8, 1).poly(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * 0.76, Math.sin(i * 0.785) * 0.76]).flat(), '#c81e3a', 0.85).poly(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * 0.42, Math.sin(i * 0.785) * 0.42]).flat(), '#ff6a7a', 0.95); } },
    ...Object.fromEntries([-0.4, 0.4].map((x, i): [string, PartSpec] => [`emerald${i}`, { half: 0.12, at: at(x, 0.5), twin: 'emerald', draw: (p) => { p.box(0, 0, 1.5, 1.8, 0.25, GOLD, 0.8, 1).box(0, 0, 1.16, 1.46, 0.2, '#1f9a5a', 0.85).box(0, 0, 0.6, 0.9, 0.1, '#7af0a8', 0.95); } }])),
    worn: { half: 0.14, at: at(0, -0.84), draw: (p) => { p.rod([0, 0.9, 0.1, 0.1, -0.5, -0.5], 0.2, '#7a5a2c', 0.6).disc(-0.4, -0.3, 0.3, '#5a4a3a', 0.5); } },
    cross: { half: 0.14, at: at(0, -0.85), draw: (p, [gold, light]) => { p.around(0, 0, 4, (q) => q.poly([0, 0, 0.92, -0.38, 0.75, 0, 0.92, 0.38], gold, 0.85, 1, 0.05)); p.disc(0, 0, 0.26, light, 0.95, 1); } },
    ...Object.fromEntries([-0.35, 0.35].map((x, i): [string, PartSpec] => [`pearl${i}`, { half: 0.11, at: at(x, -0.22), twin: 'pearl', draw: (p) => { p.disc(0, 0, 0.8, '#e8e2f0', 0.85).disc(-0.24, -0.26, 0.24, '#ffffff', 0.95, 0, 0); } }])),
    fur: { half: 0.8, at: at(0, 0.8), tray: 0.3, draw: (p) => { for (let i = 0; i < 13; i++) p.disc(-0.87 + i * 0.145, (i % 2) * 0.03, 0.12, '#fbf6ea', 0.75, 0, 0.02); for (let i = 0; i < 6; i++) p.oval(-0.72 + i * 0.29, 0.02, 0.022, 0.055, '#23201c', 0.8); } },
  },
  seams: [{ look: 'solder', paths: [[-0.62, 0.22, -0.5, 0.12, -0.52, 0], [0.18, 0.2, 0.28, 0.08, 0.24, -0.06, 0.36, -0.12], [0.55, 0.26, 0.62, 0.1, 0.56, -0.04]] }],
  dents: [[-0.2, 0.2, 0.1], [0.45, 0.2, 0.09], [0, -0.3, 0.09], [-0.58, 0.52, 0.09], [0.2, 0.52, 0.08]],
  ink(g) {
    for (const s of [-1, 1]) {
      twig(g, s * 0.08, 0.2, s * 0.56, 0.2, s * -0.12);
      flower(g, s * 0.62, 0.5, 0.07, 5);
      flower(g, s * 0.21, 0.5, 0.06, 5);
    }
    flower(g, 0, 0, 0.13, 8);
  },
  inkAt: at(0, 0),
  picture: arms,
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'seam', n: 0 },
    { do: 'swap', worn: ['worn'], ids: ['cross'] },
    { do: 'weigh', loads: [6, 14, 16, 19] },
    { do: 'pick' },
    { do: 'paint' },
    { do: 'wash', ids: ['emerald0', 'pearl0', 'ruby', 'pearl1', 'emerald1'] },
    { do: 'fit', ids: ['pearl0', 'emerald0', 'ruby', 'emerald1', 'pearl1'] },
    { do: 'polish' },
    { do: 'mosaic', n: 4 },
    { do: 'fit', ids: ['fur'] },
  ],
  song: [0, 0, 4, 7, -1, 7, 9, 7, 4, -1, 5, 5, 7, 9, 10, -1],
  beat: 0.22,
  live({ fx, running }, time) {
    if (!running) return;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU + time * 0.35;
      fx.moveTo(Math.cos(a) * 70, Math.sin(a) * 70).lineTo(Math.cos(a) * 96, Math.sin(a) * 96).stroke({ width: 3, color: 0xffe9a0, alpha: 0.3 + 0.3 * Math.sin(time * 4 + i * 2), cap: 'round' });
    }
    const s = 7 * Math.abs(Math.sin(time * 2));
    fx.poly([0, 50 - s * 1.6, s * 0.3, 50 - s * 0.3, s * 1.6, 50, s * 0.3, 50 + s * 0.3, 0, 50 + s * 1.6, -s * 0.3, 50 + s * 0.3, -s * 1.6, 50, -s * 0.3, 50 - s * 0.3]).fill(0xffffff);
  },
};

const PANES = [
  ...Array.from({ length: 6 }, (_, i) => ({ points: wedge(0, 0, 0.27, 0.51, (i / 6) * TAU + 0.05, ((i + 1) / 6) * TAU - 0.05), color: i % 2 ? 1 : 0 })),
  ...Array.from({ length: 12 }, (_, i) => ({ points: wedge(0, 0, 0.55, 0.75, (i / 12) * TAU + 0.035, ((i + 1) / 12) * TAU - 0.035), color: 2 + (i % 3) })),
];

export const stained: Blueprint = {
  outline: disc(0.92),
  tones: [['#7a5230', '#b98a58', '#3a2413', '#d9a944'], ['#5a6470', '#a4b0bc', '#262c34', '#c9ced4'], ['#4a3a5a', '#9484a8', '#201828', '#d9a944'], ['#8a4a30', '#cc8c68', '#402014', '#e0c080']],
  base(p, [wood, light, dark]) {
    p.disc(0, 0, 0.92, wood, 0.75, 0, 0.03).ring(0, 0, 0.85, 0.05, light, 0.85, 0).disc(0, 0, 0.78, '#2a2e33', 0.6, 1);
    p.around(0, 0, 24, (q) => q.disc(0.885, 0, 0.018, dark, 0.4, 0, 0));
    for (const { points } of PANES) p.poly(points, '#eef4f4', 0.35, 0, 0.012);
    p.disc(0, 0, 0.23, '#dfe8e8', 0.35);
  },
  zones: PANES,
  palette: [0xd2304a, 0xf0a52e, 0x2f7fd0, 0x3fa86a, 0x8a4fc0],
  parts: {
    ...Object.fromEntries([0, 1].map((i): [string, PartSpec] => [`worn${i}`, { half: 0.2, at: at(i ? 0.4 : -0.36, i ? 0.02 : -0.1), draw: (p) => { p.poly([-0.8, -0.6, 0.2, -0.9, 0.7, -0.1, 0.1, 0.8, -0.7, 0.5], '#6a7478', 0.6, 0, 0.05).line([-0.6, -0.4, 0, 0, 0.4, -0.5], 0.05, DARK, 0.1).line([0, 0, -0.2, 0.6], 0.05, DARK, 0.1); } }])),
    rose: { half: 0.24, at: at(0, 0), draw: (p) => { p.disc(0, 0, 0.94, '#2a2e33', 0.6, 1).disc(0, 0, 0.84, '#ffd98a', 0.4); p.around(0, 0, 6, (q) => q.blob([0.12, -0.18, 0.5, -0.32, 0.8, 0, 0.5, 0.32, 0.12, 0.18], '#d2304a', 0.55, 0, 0.05)); p.disc(0, 0, 0.24, '#ffc23a', 0.8); } },
    ...Object.fromEntries([1, 3, 5, 7].map((n, i): [string, PartSpec] => [`corner${i}`, { half: 0.12, at: at(Math.cos((n / 8) * TAU) * 0.86, Math.sin((n / 8) * TAU) * 0.86), twin: 'corner', draw: (p, tone) => { p.around(0, 0, 4, (q) => q.disc(0.48, 0, 0.42, tone[3], 0.8, 1), 0.785); p.disc(0, 0, 0.3, shade(tone[3], 0.35), 0.95, 1); } }])),
  },
  seams: [{ look: 'solder', paths: [
    ...[0, 1].map((h) => Array.from({ length: 13 }, (_, i) => [Math.cos(h * Math.PI + (i / 12) * Math.PI) * 0.53, Math.sin(h * Math.PI + (i / 12) * Math.PI) * 0.53]).flat()),
    ...Array.from({ length: 6 }, (_, i) => [0.27, 0.51].flatMap((r) => [Math.cos((i / 6) * TAU) * r, Math.sin((i / 6) * TAU) * r])),
  ] }],
  picture: firebird,
  stages: [
    { do: 'clean', with: ['brush'] },
    { do: 'swap', worn: ['worn0', 'worn1'], ids: ['rose'] },
    { do: 'fill' },
    { do: 'seam', n: 0 },
    { do: 'mosaic', n: 5 },
    { do: 'clean', with: ['cloth'] },
    { do: 'wash', ids: ['corner0', 'corner1', 'corner2', 'corner3'] },
    { do: 'fit', ids: ['corner2', 'corner0', 'corner3', 'corner1'] },
    { do: 'polish' },
    { do: 'rings', n: 6 },
  ],
  song: [2, 5, 7, 10, 7, 5, 4, 7, 9, 12, 9, 7, -1, -1],
  beat: 0.3,
  live({ fx, running }, time) {
    if (!running) return;
    // Sunlight falls through the panes one after another.
    PANES.forEach(({ points, color }, i) => {
      const k = 0.25 + 0.45 * Math.max(0, Math.sin(time * 1.8 - i * 0.7));
      fx.poly(points.map((v) => v * 100)).fill({ color: [0xff8aa0, 0xffe08a, 0x8ad0ff, 0x9affc0, 0xd8a8ff][color], alpha: k });
    });
  },
};

export const samovar: Blueprint = {
  outline: union(ellipseAt(0, 0.02, 0.5, 0.5), roundedBox(0.36, 0.1, 0.04, 0, 0.58), roundedBox(0.44, 0.1, 0.04, 0, 0.82), roundedBox(0.3, 0.12, 0.04, 0, -0.52)),
  tones: [['#d9a944', '#fbe6a4', '#6a4412', '#2a1b12'], ['#c4693c', '#f4b894', '#4a200e', '#1c110a'], ['#b9c2cb', '#f4f8fb', '#4a525a', '#2a1b12'], ['#c9b070', '#f4e8bc', '#5a4a20', '#7a2028']],
  base(p, [brass, light, dark]) {
    p.box(0, 0.86, 0.9, 0.12, 0.05, brass, 0.7, 1).box(0, 0.76, 0.66, 0.12, 0.04, shade(brass, -0.15), 0.65, 1).box(0, 0.6, 0.4, 0.24, 0.05, dark, 0.5, 1);
    for (let i = 0; i < 5; i++) p.box(-0.14 + i * 0.07, 0.61, 0.03, 0.13, 0.01, DARK, 0.1);
    p.blob([-0.36, -0.46, 0.36, -0.46, 0.58, -0.14, 0.46, 0.28, 0.24, 0.52, -0.24, 0.52, -0.46, 0.28, -0.58, -0.14], brass, 0.8, 1, 0.045);
    for (const x of [-0.3, -0.16, 0.16, 0.3]) p.line([x * 1.2, -0.38, x * 1.5, -0.1, x * 1.1, 0.24, x * 0.7, 0.44], 0.02, shade(brass, -0.25), 0.7, 1);
    p.box(0, -0.48, 0.76, 0.1, 0.04, light, 0.9, 1).box(0, -0.55, 0.6, 0.08, 0.03, brass, 0.85, 1);
    p.disc(0, 0.3, 0.06, dark, 0.4, 1);
  },
  parts: {
    worn: { half: 0.18, at: at(0, 0.34), draw: (p) => { p.rod([0, -0.7, 0, 0.1, 0.3, 0.6], 0.24, '#6a5a34', 0.6, 0.5).oval(0, -0.2, 0.6, 0.14, '#7a4a2c', 0.6).disc(0.3, 0.7, 0.1, '#5fae8a', 0.8); } },
    tap: { half: 0.2, at: at(0, 0.34), draw: (p) => { p.disc(0, -0.3, 0.28, GOLD, 0.8, 1).rod([0, -0.3, 0, 0.75], 0.26, GOLD).box(0, -0.42, 0.95, 0.18, 0.08, '#2a1b12', 0.95).disc(-0.46, -0.42, 0.13, '#2a1b12', 0.95).disc(0.46, -0.42, 0.13, '#2a1b12', 0.95); } },
    ...Object.fromEntries([-1, 1].map((s, i): [string, PartSpec] => [`ear${i}`, { half: 0.2, at: at(s * 0.66, -0.08), draw: (p, tone) => { p.rod([-s * 0.75, -0.55, s * 0.35, -0.6, s * 0.45, 0.4, -s * 0.7, 0.45], 0.16, tone[0]).rod([s * 0.4, -0.4, s * 0.44, 0.24], 0.26, tone[3], 0.9, 0); } }])),
    lid: { half: 0.28, at: at(0, -0.68), tray: 0.75, draw: (p, [brass, light]) => { p.blob([-0.95, 0.42, -0.6, -0.12, 0, -0.35, 0.6, -0.12, 0.95, 0.42], brass, 0.85, 1, 0.05).disc(-0.55, -0.12, 0.13, '#2a1b12', 0.95).disc(0.55, -0.12, 0.13, '#2a1b12', 0.95).box(0, -0.35, 0.66, 0.2, 0.06, light, 0.95, 1); } },
    pot: { half: 0.24, at: at(0.02, -0.82), draw: (p) => { p.blob([-0.6, -0.1, -0.35, -0.5, 0.35, -0.5, 0.6, -0.1, 0.45, 0.45, -0.45, 0.45], '#fbf6ea', 0.85, 0, 0.05).rod([0.5, 0.15, 0.72, -0.1, 0.9, -0.35], 0.13, '#fbf6ea', 0.85, 0).arc(-0.62, 0, 0.24, 1.2, 5, 0.1, '#fbf6ea', 0.85).disc(0, -0.6, 0.11, '#d2342c', 0.95); for (const x of [-0.25, 0, 0.25]) p.disc(x, 0, 0.1, '#d2342c', 0.9); } },
  },
  dents: [[-0.3, -0.2, 0.1], [0.32, 0.12, 0.1], [0.1, -0.34, 0.09], [-0.2, 0.26, 0.09]],
  seams: [{ look: 'solder', paths: [[-0.46, 0.06, -0.34, 0.12, -0.3, 0, -0.16, 0.06], [0.2, -0.28, 0.3, -0.16, 0.24, -0.04, 0.4, -0.06], [-0.1, 0.42, 0.06, 0.46, 0.18, 0.36]] }],
  ink(g) {
    flower(g, 0, -0.08, 0.17, 8);
    for (const s of [-1, 1]) {
      twig(g, s * 0.14, -0.04, s * 0.44, -0.2, s * 0.2);
      flower(g, s * 0.36, 0.06, 0.08, 6);
      flower(g, s * 0.2, -0.32, 0.06, 5);
    }
  },
  inkAt: at(0, -0.08),
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'seam', n: 0 },
    { do: 'pipes', n: 6 },
    { do: 'swap', worn: ['worn'], ids: ['tap'] },
    { do: 'pick' },
    { do: 'paint' },
    { do: 'wash', ids: ['ear0', 'lid', 'ear1'] },
    { do: 'fit', ids: ['ear1', 'lid', 'ear0'] },
    { do: 'polish' },
    { do: 'hold', time: 5, at: at(0, -0.5) },
    { do: 'pump', count: 18 },
    { do: 'fit', ids: ['pot'] },
  ],
  song: [4, 5, 7, 7, 5, 4, 2, 2, 4, 5, 4, 2, 0, -1],
  beat: 0.24,
  live(scene, time) {
    const { fx, running } = scene;
    const water = scene.share('hold');
    if (water > 0 && water < 1) fx.roundRect(-30, 40 - 78 * water, 60, 78 * water, 14).fill({ color: 0x5fc4e8, alpha: 0.45 });
    const heat = running ? 1 : scene.share('pump');
    if (heat > 0) {
      for (let i = 0; i < 5; i++) fx.ellipse(-14 + i * 7, 62 - 3 * Math.abs(Math.sin(time * 8 + i * 2)), 3, 6 * heat).fill({ color: i % 2 ? 0xffc040 : 0xff7a2a, alpha: 0.9 });
      for (let i = 0; i < 6; i++) {
        const t = (time * 0.45 + i / 6) % 1;
        fx.circle(Math.sin(i * 2.4 + t * 4) * 16 - 26, -72 - t * 26, 4 + t * 9).fill({ color: 0xffffff, alpha: (1 - t) * 0.45 * heat });
      }
    }
    if (running) fx.rect(-1.5, 50, 3, 34).fill({ color: 0xb8642a, alpha: 0.85 });
  },
};

const weight = (half: number, x: number): PartSpec => ({
  half, at: at(x, 0.82 - half * 0.5), draw: (p, [brass, light]) => { p.box(0, 0.2, 1.4, 1.3, 0.16, brass, 0.75, 1).box(0, -0.32, 1.5, 0.2, 0.08, light, 0.9, 1).box(0, -0.62, 0.36, 0.42, 0.1, brass, 0.85, 1).disc(0, -0.82, 0.16, light, 0.95, 1); },
});
const bowl = (x: number): PartSpec => ({
  half: 0.34, at: at(x, 0.06), tray: 0.6, twin: 'bowl', draw: (p, [brass, light]) => {
    p.line([0, -0.92, -0.78, 0.2], 0.03, light, 0.7, 1).line([0, -0.92, 0.78, 0.2], 0.03, light, 0.7, 1).line([0, -0.92, 0, 0.2], 0.03, light, 0.7, 1);
    p.blob([-0.9, 0.2, -0.5, 0.62, 0.5, 0.62, 0.9, 0.2, 0, 0.3], brass, 0.8, 1, 0.05).oval(0, 0.22, 0.86, 0.1, light, 0.9, 1);
  },
});

export const scales: Blueprint = {
  outline: union(roundedBox(0.62, 0.14, 0.05, 0, 0.78), tube(0, -0.7, 0.09, 0, 0.66, 0.12), roundedBox(0.7, 0.08, 0.05, 0, -0.5)),
  tones: [['#d9a944', '#fbe6a4', '#6b3417', '#8a2030'], ['#b9c2cb', '#f4f8fb', '#2a3440', '#23407f'], ['#c4693c', '#f4b894', '#3a1d10', '#1f5a4a'], ['#8fae9a', '#d4ecdc', '#2a3a30', '#d9a944']],
  base(p, [brass, light, wood, accent]) {
    p.wood(0, 0.78, 1.2, 0.26, 0.05, wood).box(0, 0.65, 1.26, 0.06, 0.02, shade(wood, 0.2), 0.85);
    cavity(p, 0, 0.79, 0.54, 0.16, 0.03, brass);
    p.poly([-0.1, 0.62, -0.05, -0.5, 0.05, -0.5, 0.1, 0.62], brass, 0.75, 1).disc(0, 0.3, 0.1, brass, 0.85, 1).disc(0, 0.3, 0.06, accent, 0.9).disc(0, -0.14, 0.14, brass, 0.8, 1).disc(0, -0.14, 0.11, '#f6efdc', 0.6);
    p.around(0, -0.14, 9, (q) => q.line([0.075, 0, 0.1, 0], 0.012, '#3a2413', 0.5), Math.PI);
    p.disc(0, -0.72, 0.08, light, 0.95, 1).rod([0, -0.66, 0, -0.5], 0.07, brass);
  },
  parts: {
    wornBeam: { half: 0.68, at: at(0, -0.5), tray: 0.35, draw: (p) => { p.rod([-0.95, 0.06, -0.5, -0.04, -0.2, 0.05, 0.3, -0.05, 0.95, 0.09], 0.08, '#7a4a2c', 0.6, 0.4).line([-0.25, -0.06, -0.15, 0.1], 0.03, DARK, 0.1); } },
    beam: { half: 0.68, at: at(0, -0.5), tray: 0.35, draw: (p, [brass, light]) => { p.poly([-0.95, -0.02, 0, -0.12, 0.95, -0.02, 0.95, 0.04, 0, 0.07, -0.95, 0.04], brass, 0.85, 1, 0.02).disc(0, -0.02, 0.09, light, 0.95, 1).disc(-0.92, 0.01, 0.045, light, 0.95, 1).disc(0.92, 0.01, 0.045, light, 0.95, 1); } },
    bowlA: bowl(-0.62), bowlB: bowl(0.62),
    coil: spring(0.1, -0.12, 0.79),
    cog: gear(0.1, 0.1, 0.79, 10, COPPER, 1),
    drawer: cover(0, 0.79, 0.62, 0.22, (p, [brass, , wood], u) => { p.wood(0, 0, 0.62 * u, 0.22 * u, 0.06, shade(wood, 0.14), 0.75).disc(0, 0, 0.045 * u, brass, 0.95, 1); }),
    needle: { half: 0.14, at: at(0, -0.17), draw: (p) => { p.poly([0, -0.95, 0.14, 0.5, -0.14, 0.5], '#c22a1c', 0.95, 0, 0.04).disc(0, 0.45, 0.22, GOLD, 0.95, 1); } },
    weightA: weight(0.11, -0.8), weightB: weight(0.13, 0.78), weightC: { ...weight(0.1, 0.54), at: at(0.42, 0.56) },
  },
  seams: [{ look: 'solder', paths: [[-0.04, 0.56, 0.05, 0.46, -0.04, 0.38], [0.02, 0.16, -0.05, 0.08, 0.05, 0.02]] }],
  screws: [at(-0.44, 0.79), at(0.44, 0.79)],
  picture: arms,
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'seam', n: 0 },
    { do: 'screws' },
    { do: 'lid', id: 'drawer' },
    { do: 'order', ids: ['coil', 'cog', 'drawer'] },
    { do: 'swap', worn: ['wornBeam'], ids: ['beam', 'needle'] },
    { do: 'wash', ids: ['bowlA', 'weightC', 'bowlB'] },
    { do: 'fit', ids: ['weightA', 'bowlA', 'weightC', 'bowlB', 'weightB'] },
    { do: 'code', n: 5 },
    { do: 'polish' },
    { do: 'weigh', loads: [4, 7, 12, 17, 19] },
  ],
  song: [0, 4, 7, -1, 7, 4, 0, -1, 2, 5, 9, -1, 9, 5, 2, -1],
  beat: 0.26,
  live({ slots, running }, time) {
    const a = running ? Math.sin(time * 1.7) * 0.12 : 0;
    slots.beam.rotation = a;
    slots.needle.rotation = -a * 2.5;
    slots.bowlA.position.y = 0.06 - Math.sin(a) * 0.62;
    slots.bowlB.position.y = 0.06 + Math.sin(a) * 0.62;
  },
};

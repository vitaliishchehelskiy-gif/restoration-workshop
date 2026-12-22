import type { Blueprint, PartSpec } from './kit';
import { TAU } from './parts';
import { shade, type Pen } from './pen';
import { chart, fair } from './pictures';
import { at, cavity, COPPER, cover, DARK, gear, GOLD, knob, lens, rect, spring, STEEL, UNDERCOAT, wedge } from './relic-parts';
import { disc, ellipseAt, roundedBox, tube, union } from './shapes';

/** Toys and travel: rocking horse, robot, train, ship and umbrella. */

const puff = (time: number, i: number, count: number) => (time * 0.6 + i / count) % 1;

const HORSE_ZONES = [
  { points: [-0.28, -0.26, 0.16, -0.3, 0.2, 0.06, 0, 0.16, -0.26, 0.1], color: 0 },
  { points: [-0.16, -0.3, 0.08, -0.32, 0.12, -0.12, -0.04, -0.06, -0.2, -0.1], color: 1 },
  { points: [0.3, -0.42, 0.42, -0.36, 0.3, 0.06, 0.2, 0.02], color: 1 },
  { points: [0.62, -0.62, 0.7, -0.56, 0.62, -0.36, 0.54, -0.42], color: 0 },
  ...[-0.66, -0.36, -0.06, 0.24, 0.54].map((x, i) => {
    const y = (v: number) => 0.72 + 0.16 * (1 - (v / 0.85) ** 2);
    return { points: [x - 0.12, y(x - 0.12) - 0.05, x + 0.14, y(x + 0.14) - 0.05, x + 0.14, y(x + 0.14) + 0.05, x - 0.12, y(x - 0.12) + 0.05], color: i % 2 ? 2 : 3 };
  }),
];

export const horse: Blueprint = {
  outline: union(ellipseAt(-0.06, -0.04, 0.44, 0.27), tube(0.3, -0.1, 0.18, 0.46, -0.6, 0.15), tube(0.46, -0.6, 0.15, 0.74, -0.46, 0.11), tube(-0.4, 0.1, 0.09, -0.5, 0.72, 0.08), tube(-0.16, 0.12, 0.09, -0.24, 0.74, 0.08), tube(0.16, 0.1, 0.09, 0.2, 0.74, 0.08), tube(0.32, 0.04, 0.09, 0.48, 0.72, 0.08), tube(-0.82, 0.66, 0.08, -0.2, 0.86, 0.09), tube(-0.2, 0.86, 0.09, 0.2, 0.86, 0.09), tube(0.2, 0.86, 0.09, 0.82, 0.66, 0.08)),
  tones: [['#e9d8b4', '#fff6e0', '#7a4522', '#c8402c'], ['#c98f5a', '#ecc498', '#3a2014', '#2f6fa8'], ['#a8b0ba', '#dfe5ea', '#33383f', '#8a2a5a'], ['#6a4028', '#a06a48', '#20120c', '#d9a944']],
  base(p, [coat, , dark]) {
    for (const [a, b, c, k] of [[-0.16, 0.12, -0.24, -0.2], [0.16, 0.1, 0.2, -0.2], [-0.4, 0.05, -0.5, 0], [0.32, 0, 0.48, 0]]) {
      p.line([a, b, c, 0.74], 0.17, shade(coat, k - 0.25), 0.5).line([a, b, c, 0.74], 0.13, shade(coat, k), 0.62).line([c, 0.66, c, 0.75], 0.15, dark, 0.7);
    }
    p.blob([-0.52, -0.2, -0.2, -0.3, 0.1, -0.26, 0.28, -0.5, 0.36, -0.78, 0.6, -0.76, 0.88, -0.48, 0.8, -0.34, 0.56, -0.4, 0.48, 0, 0.3, 0.24, -0.1, 0.26, -0.5, 0.2], coat, 0.75, 0, 0.035);
    p.poly([0.38, -0.7, 0.4, -0.92, 0.5, -0.74], coat, 0.8).disc(0.58, -0.6, 0.035, DARK, 0.95).disc(0.8, -0.44, 0.018, dark, 0.4);
    // The rocker.
    const xy: number[] = [];
    for (let i = 0; i <= 20; i++) { const x = -0.85 + i * 0.085; xy.push(x, 0.72 + 0.16 * (1 - (x / 0.85) ** 2)); }
    p.line(xy, 0.17, shade(dark, -0.2), 0.45).line(xy, 0.13, dark, 0.7);
    for (const { points } of HORSE_ZONES) p.poly(points, UNDERCOAT, 0.8, 0, 0.012);
  },
  zones: HORSE_ZONES,
  palette: [0xc8302c, 0xf0b52e, 0x2f8f6a, 0x3f7fd0],
  parts: {
    mane: { half: 0.28, at: at(0.28, -0.52), tray: 0.8, draw: (p, [, , dark]) => { for (let i = 0; i < 7; i++) p.blob([0.25 - i * 0.13, -0.85 + i * 0.2, -0.35 - i * 0.05, -0.75 + i * 0.22, -0.5 - i * 0.03, -0.4 + i * 0.2, -0.05 - i * 0.12, -0.5 + i * 0.2], shade(dark, i % 2 ? 0.12 : 0), 0.85, 0, 0.03); } },
    tail: { half: 0.24, at: at(-0.62, 0.02), draw: (p, [, , dark]) => { for (let i = 0; i < 4; i++) p.line([0.75, -0.75 + i * 0.05, 0.1 - i * 0.12, -0.5 + i * 0.1, -0.3 - i * 0.07, 0.1 + i * 0.08, -0.2 - i * 0.13, 0.8 - i * 0.1], 0.2, shade(dark, i % 2 ? 0.14 : 0), 0.8); } },
    saddle: { half: 0.25, at: at(-0.06, -0.28), draw: (p, tone) => { p.blob([-0.9, -0.5, -0.5, -0.2, 0.3, -0.15, 0.75, -0.7, 0.9, -0.3, 0.6, 0.4, -0.5, 0.45, -0.95, 0], '#7a3a1c', 0.9, 0, 0.05).line([-0.6, 0.1, 0, 0.22, 0.5, 0.1], 0.05, tone[3], 0.95); } },
    worn: { half: 0.12, at: at(0.42, -0.5), draw: (p) => { p.rod([-0.9, 0.2, 0.7, -0.2], 0.24, '#6b4a34', 0.6, 0).line([-0.2, -0.4, 0.1, 0.5], 0.1, DARK, 0.1); } },
    handle: { half: 0.14, at: at(0.42, -0.5), draw: (p) => { p.rod([-0.85, 0.15, 0.85, -0.15], 0.24, '#c98a4a', 0.8, 0).disc(-0.82, 0.14, 0.17, GOLD, 0.9, 1).disc(0.82, -0.14, 0.17, GOLD, 0.9, 1); } },
    ...Object.fromEntries([-0.5, 0.48].map((x, i): [string, PartSpec] => [`stirrup${i}`, { half: 0.11, at: at(x, 0.8), twin: 'bolt', draw: (p) => { p.disc(0, 0, 0.9, GOLD, 0.8, 1).disc(0, 0, 0.5, shade(GOLD, 0.25), 0.95, 1); } }])),
  },
  seams: [
    { look: 'gold', paths: [[-0.46, -0.06, -0.38, 0.02, -0.42, 0.12, -0.34, 0.2], [-0.48, 0.32, -0.42, 0.42, -0.47, 0.52], [0.36, 0.2, 0.42, 0.34, 0.38, 0.46]] },
    { look: 'thread', color: 0xc8302c, paths: [[0.44, -0.7, 0.55, -0.45, 0.62, -0.5, 0.72, -0.62], [0.52, -0.42, 0.4, -0.3, 0.3, -0.16, 0.12, -0.14]] },
  ],
  stages: [
    { do: 'clean', with: ['brush'] },
    { do: 'seam', n: 0 },
    { do: 'swap', worn: ['worn'], ids: ['handle'] },
    { do: 'clean', with: ['cloth'] },
    { do: 'fill' },
    { do: 'hold', time: 4, at: at(0, 0), dry: true },
    { do: 'weigh', loads: [9, 13, 17] },
    { do: 'fit', ids: ['tail', 'stirrup0', 'saddle', 'stirrup1', 'mane'] },
    { do: 'seam', n: 1 },
    { do: 'polish' },
    { do: 'melody', rounds: [3, 5, 6] },
  ],
  song: [0, -1, 4, 5, -1, 4, 2, -1, 4, 0, -1, 2],
  beat: 0.2,
  live(scene, time) {
    if (scene.running) scene.body.view.rotation = Math.sin(time * 3) * 0.13;
  },
};

const ROBOT_ZONES = [
  { points: rect(-0.27, -0.62, 0.12, 0.34), color: 2 }, { points: rect(0.27, -0.62, 0.12, 0.34), color: 2 }, { points: rect(0, -0.46, 0.3, 0.08), color: 0 },
  { points: rect(-0.22, 0.52, 0.3, 0.1), color: 1 }, { points: rect(0.22, 0.52, 0.3, 0.1), color: 1 },
  { points: rect(-0.2, 0.83, 0.32, 0.13), color: 0 }, { points: rect(0.2, 0.83, 0.32, 0.13), color: 0 },
  { points: [-0.4, -0.3, -0.2, -0.3, -0.4, -0.12], color: 1 }, { points: [0.4, -0.3, 0.2, -0.3, 0.4, -0.12], color: 1 },
];
const arm = (s: number): PartSpec => ({
  half: 0.3, at: at(s * 0.62, 0.1), under: true, tray: 0.65, draw(p, [body, light]) {
    p.rod([-s * 0.3, -0.72, s * 0.1, -0.5, s * 0.12, 0.3], 0.26, light, 0.7);
    for (let i = 0; i < 5; i++) p.line([s * 0.12 - 0.13, -0.35 + i * 0.15, s * 0.12 + 0.13, -0.35 + i * 0.15], 0.03, '#30363b', 0.4);
    p.disc(s * 0.12, 0.45, 0.2, body, 0.85, 1);
    p.arc(s * 0.12, 0.72, 0.2, -0.6, Math.PI + 0.6, 0.11, STEEL, 0.9, 1);
  },
});

export const robot: Blueprint = {
  outline: union(roundedBox(0.36, 0.25, 0.08, 0, -0.62), roundedBox(0.48, 0.48, 0.08, 0, 0.13), roundedBox(0.4, 0.3, 0.05, 0, 0.66)),
  tones: [['#7a9aa8', '#c4d8e0', '#2f4450', '#d9a944'], ['#b84a3a', '#eca090', '#4c1c14', '#d9d2c0'], ['#d9a944', '#f6e0a0', '#6a4a18', '#2f6fa8'], ['#6a9a6a', '#b4d8b0', '#2a4428', '#e0803a']],
  base(p, [body, light, dark, brass]) {
    p.rod([0, -0.96, 0, -0.84], 0.05, brass);
    for (const s of [-1, 1]) p.box(s * 0.2, 0.66, 0.24, 0.3, 0.03, shade(body, -0.25), 0.55, 0.8).box(s * 0.2, 0.83, 0.36, 0.17, 0.05, UNDERCOAT, 0.75);
    p.box(0, -0.62, 0.68, 0.46, 0.08, body, 0.7, 0.8).box(0, -0.34, 0.26, 0.14, 0.02, dark, 0.5);
    for (const s of [-1, 1]) p.disc(s * 0.13, -0.66, 0.1, dark, 0.8, 1).disc(s * 0.13, -0.66, 0.075, '#33424a', 0.4);
    p.box(0, 0.13, 0.92, 0.92, 0.08, body, 0.68, 0.8);
    for (const { points } of ROBOT_ZONES) p.poly(points, UNDERCOAT, 0.78, 0, 0.01);
    p.box(0, 0.09, 0.66, 0.6, 0.06, light, 0.75, 0.8);
    cavity(p, 0, 0.09, 0.56, 0.5, 0.05, brass);
    for (const x of [-0.42, 0.42]) for (const y of [-0.02, 0.2, 0.42]) p.screw(x, y, 0.025);
  },
  zones: ROBOT_ZONES,
  palette: [0xd2402c, 0xf0b52e, 0x3f8fd0],
  parts: {
    armL: arm(-1), armR: arm(1),
    worn: { half: 0.16, at: at(-0.12, 0), draw: (p) => { p.box(0, 0, 1.7, 1.1, 0.15, '#6a5a3a', 0.6).blob([-0.5, 0.2, 0.2, 0.1, 0.4, 0.9, -0.3, 0.95], '#8fae5a', 0.75).box(0.85, 0, 0.16, 0.4, 0.05, '#7a4a2c', 0.6); } },
    battery: { half: 0.16, at: at(-0.12, 0), draw: (p) => { p.box(-0.05, 0, 1.6, 1.1, 0.15, '#d2342c', 0.75).box(-0.5, 0, 0.5, 1.1, 0.12, '#23272c', 0.78).box(0.85, 0, 0.16, 0.4, 0.05, GOLD, 0.9, 1).line([0.2, -0.3, 0, 0.05, 0.3, 0.05, 0.1, 0.35], 0.1, '#ffe08a', 0.9); } },
    heart: { half: 0.13, at: at(0.15, 0.02), draw: (p) => { p.blob([0, -0.35, 0.5, -0.95, 1, -0.4, 0.6, 0.35, 0, 0.98, -0.6, 0.35, -1, -0.4, -0.5, -0.95], '#e2483d', 0.9, 0, 0.08).oval(-0.35, -0.35, 0.16, 0.1, '#ffc0b0', 0.95, 0, -0.6); } },
    gearA: gear(0.12, -0.13, 0.22, 12, GOLD, 1),
    gearB: gear(0.12, 0.11, 0.23, 12, STEEL, -1),
    hatch: cover(0, 0.09, 0.64, 0.58, (p, [body, light, dark, brass], u) => {
      p.box(0, 0, 0.64 * u, 0.58 * u, 0.14, light, 0.78, 0.8).disc(-0.15 * u, -0.1 * u, 0.12 * u, '#f6efdc', 0.7).ring(-0.15 * u, -0.1 * u, 0.12 * u, 0.025 * u, brass).line([-0.15 * u, -0.1 * u, -0.08 * u, -0.17 * u], 0.05, '#c22a1c', 0.9);
      for (let i = 0; i < 3; i++) p.disc((0.06 + i * 0.09) * u, -0.1 * u, 0.033 * u, ['#e2483d', '#f0b52e', '#4fae5a'][i], 0.95);
      for (let i = 0; i < 4; i++) p.line([-0.22 * u, (0.08 + i * 0.045) * u, 0.22 * u, (0.08 + i * 0.045) * u], 0.03, i % 2 ? body : dark, 0.4);
    }),
    antenna: { ...knob(0.105, 0, -0.92, '#d2342c') },
    key: { half: 0.18, at: at(0.6, 0.3), turns: 1, draw: (p, [, , , brass]) => { p.rod([-0.8, 0, 0.1, 0], 0.18, brass).ring(0.42, -0.36, 0.26, 0.17, brass).ring(0.42, 0.36, 0.26, 0.17, brass); } },
  },
  wires: { from: [at(-0.38, -0.12), at(-0.38, 0.04), at(-0.38, 0.2), at(-0.38, 0.36)], to: [at(0.38, 0.2), at(0.38, 0.36), at(0.38, -0.12), at(0.38, 0.04)] },
  dents: [[-0.22, -0.8, 0.09], [0.36, 0.42, 0.08], [0.2, -0.46, 0.08], [-0.38, -0.24, 0.08]],
  screws: [at(-0.25, -0.13), at(0.25, -0.13), at(-0.25, 0.31), at(0.25, 0.31)],
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'screws' },
    { do: 'lid', id: 'hatch' },
    { do: 'swap', worn: ['worn'], ids: ['battery', 'gearA', 'gearB', 'heart'], tray: ['gearB', 'heart', 'battery', 'gearA'] },
    { do: 'wires' },
    { do: 'pipes', n: 5, color: 0xf0b030 },
    { do: 'fill' },
    { do: 'fit', ids: ['armR', 'hatch', 'antenna', 'armL'] },
    { do: 'code', n: 5 },
    { do: 'fit', ids: ['key'] },
    { do: 'wind', turns: 6, at: at(0.6, 0.3) },
  ],
  song: [0, 0, 4, -1, 2, 2, 5, -1, 4, 4, 7, 5, 4, 2, 0, -1],
  beat: 0.17,
  live(scene, time) {
    const { fx, slots, running, body } = scene;
    const step = running ? Math.sin(time * 7) : 0;
    slots.armL.rotation = step * 0.35;
    slots.armR.rotation = -step * 0.35;
    if (running) body.view.rotation = step * 0.05;
    if (!running && scene.share('wires') < 1) return;
    for (const s of [-1, 1]) {
      const wink = running && s > 0 && time % 2.6 < 0.18;
      fx.circle(s * 13, -66, 7).fill(0x7dffe0).ellipse(s * 13 + step, -66, 3, wink ? 0.6 : 3).fill(0x0e3a40);
    }
    if (running) fx.circle(0, -92, 6 + 3 * Math.abs(step)).fill({ color: 0xff7a5a, alpha: 0.5 });
  },
};

const wheel = (half: number, x: number, y: number, color: string, twin: string): PartSpec => ({
  half, at: at(x, y), twin, turns: 1, draw(p) {
    p.disc(0, 0, 0.94, '#30363b', 0.7, 1).disc(0, 0, 0.76, DARK, 0.2);
    p.around(0, 0, 8, (q) => q.rod([0.1, 0, 0.76, 0], 0.12, color, 0.75, 0.3));
    p.ring(0, 0, 0.7, 0.12, color, 0.8, 0.3).disc(0, 0, 0.22, GOLD, 0.95, 1);
  },
});
const TRAIN_ZONES = [
  { points: rect(-0.52, -0.52, 0.62, 0.1), color: 0 }, { points: rect(-0.52, 0.12, 0.44, 0.24), color: 1 },
  { points: rect(-0.12, -0.02, 0.12, 0.42), color: 2 }, { points: rect(0.2, -0.02, 0.12, 0.42), color: 2 }, { points: rect(0.5, -0.02, 0.12, 0.42), color: 0 },
  { points: rect(0.02, 0.29, 0.62, 0.09), color: 0 }, { points: [0.64, 0.34, 0.9, 0.62, 0.64, 0.62], color: 2 },
];

export const train: Blueprint = {
  outline: union(roundedBox(0.3, 0.44, 0.03, -0.52, -0.1), roundedBox(0.44, 0.22, 0.06, 0.2, -0.02), roundedBox(0.8, 0.1, 0.03, 0, 0.36), tube(0.68, 0.36, 0.03, 0.86, 0.6, 0.03)),
  tones: [['#2f6a4a', '#7ab894', '#163424', '#d9a944'], ['#a82a2c', '#e08080', '#4a1012', '#e0c080'], ['#2a5a8a', '#80b0dc', '#12283e', '#d9a944'], ['#3a3f46', '#8a929c', '#181b20', '#c4693c']],
  base(p, [body, , dark, brass]) {
    p.box(0, 0.38, 1.6, 0.16, 0.03, dark, 0.6);
    p.box(-0.52, -0.08, 0.54, 0.82, 0.03, body, 0.65).box(-0.52, -0.2, 0.36, 0.3, 0.04, '#d8ecf0', 0.3).box(-0.52, -0.2, 0.03, 0.3, 0, body, 0.7);
    p.box(0.2, -0.02, 0.9, 0.44, 0.1, body, 0.75).line([-0.2, -0.13, 0.6, -0.13], 0.04, shade(body, 0.35), 0.85);
    p.disc(0.64, -0.02, 0.05, brass, 0.95, 1);
    p.poly([0.36, -0.22, 0.4, -0.34, 0.52, -0.34, 0.56, -0.22], dark, 0.7).poly([-0.02, -0.22, 0.02, -0.3, 0.14, -0.3, 0.18, -0.22], brass, 0.8, 1);
    for (const { points } of TRAIN_ZONES) p.poly(points, UNDERCOAT, 0.82, 0, 0.012);
    for (const x of [-0.03, 0.29]) p.line([x, -0.23, x, 0.19], 0.018, brass, 0.9, 1);
  },
  zones: TRAIN_ZONES,
  palette: [0xc8302c, 0x2f7ac0, 0xf0b52e],
  parts: {
    worn: { half: 0.22, at: at(-0.46, 0.62), draw: (p) => { p.disc(0, 0, 0.94, '#7a4a2c', 0.6, 0.5).disc(0, 0, 0.7, DARK, 0.2); for (const a of [0.3, 1.6, 2.9]) p.line([0, 0, Math.cos(a) * 0.8, Math.sin(a) * 0.8], 0.12, '#6b4a34', 0.6); p.poly([0.3, -1, 1, -0.6, 0.6, -0.2], DARK, 0.05, 0, 0); } },
    wheelA: wheel(0.24, -0.46, 0.62, '#c8302c', 'big'), wheelB: wheel(0.24, 0.02, 0.62, '#c8302c', 'big'),
    wheelC: wheel(0.16, 0.42, 0.7, '#c8302c', 'small'),
    rod: { half: 0.36, at: at(-0.2, 0.62), tray: 0.55, draw: (p) => { p.rod([-0.72, 0, 0.72, 0], 0.13, STEEL).disc(-0.72, 0, 0.13, GOLD, 0.95, 1).disc(0.72, 0, 0.13, GOLD, 0.95, 1); } },
    chimney: { half: 0.22, at: at(0.46, -0.5), draw: (p, [, , dark, brass]) => { p.poly([-0.36, 0.95, -0.3, -0.3, -0.75, -0.8, 0.75, -0.8, 0.3, -0.3, 0.36, 0.95], dark, 0.75, 0, 0.05).box(0, -0.8, 1.6, 0.22, 0.08, brass, 0.9, 1); } },
    bell: { half: 0.13, at: at(0.08, -0.4), draw: (p) => { p.poly([-0.85, 0.7, -0.5, -0.1, -0.35, -0.7, 0.35, -0.7, 0.5, -0.1, 0.85, 0.7], GOLD, 0.85, 1, 0.08).disc(0, 0.75, 0.2, shade(GOLD, -0.3), 0.9, 1); } },
    lamp: { ...lens(0.12, 0.72, -0.2, '#fff0b0', GOLD) },
  },
  dents: [[-0.4, -0.38, 0.09], [0.35, 0.02, 0.1], [0.04, 0, 0.09]],
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'swap', worn: ['worn'], ids: ['wheelC', 'wheelA', 'wheelB', 'rod'], tray: ['wheelA', 'rod', 'wheelC', 'wheelB'] },
    { do: 'pipes', n: 6 },
    { do: 'fill' },
    { do: 'wash', ids: ['chimney', 'bell', 'lamp'] },
    { do: 'fit', ids: ['lamp', 'chimney', 'bell'] },
    { do: 'polish' },
    { do: 'hold', time: 5, at: at(0.08, -0.2) },
    { do: 'pump', count: 16 },
    { do: 'melody', rounds: [3, 5] },
  ],
  song: [0, 4, 0, 4, 2, 5, 2, 5, 4, 7, 4, 7, 9, -1, 9, -1],
  beat: 0.16,
  live(scene, time) {
    const { fx, slots, running, angle, body } = scene;
    // The rod follows the wheels.
    slots.rod.position.set(-0.22 + Math.cos(angle) * 0.1 * Number(running), 0.62 + Math.sin(angle) * 0.1 * Number(running));
    if (scene.share('hold') > 0 && scene.share('hold') < 1) fx.roundRect(-18, 18 - 38 * scene.share('hold'), 76, 38 * scene.share('hold'), 5).fill({ color: 0x5fc4e8, alpha: 0.6 });
    const steam = running ? 1 : scene.share('pump') < 1 ? scene.share('pump') : 0;
    if (steam > 0) for (let i = 0; i < 6; i++) {
      const t = puff(time, i, 6);
      fx.circle(46 - t * 50 * Number(running) + Math.sin(i * 3) * 4, -70 - t * 28, (4 + t * 11) * (0.4 + steam * 0.6)).fill({ color: 0xffffff, alpha: (1 - t) * 0.75 * steam });
    }
    if (running) body.view.position.y += Math.abs(Math.sin(time * 9)) * -0.012;
  },
};

const sail = (x: number, y: number, w: number, h: number) => [x - w * 0.42, y - h / 2, x + w * 0.42, y - h / 2, x + w * 0.56, y + h * 0.1, x + w * 0.5, y + h / 2, x, y + h * 0.4, x - w * 0.5, y + h / 2, x - w * 0.38, y + h * 0.05];
const SHIP_ZONES = [
  { points: sail(-0.38, -0.38, 0.44, 0.26), color: 0 }, { points: sail(-0.38, -0.04, 0.54, 0.32), color: 1 },
  { points: sail(0.16, -0.5, 0.42, 0.26), color: 1 }, { points: sail(0.16, -0.2, 0.52, 0.28), color: 0 }, { points: sail(0.16, 0.12, 0.58, 0.28), color: 1 },
  { points: [0.52, -0.42, 0.86, 0.22, 0.52, 0.2], color: 2 },
  { points: [-0.72, 0.36, 0.7, 0.36, 0.66, 0.46, -0.68, 0.46], color: 3 },
];

export const ship: Blueprint = {
  outline: union(ellipseAt(0, 0.44, 0.8, 0.32), roundedBox(0.3, 0.42, 0.06, -0.38, -0.14), roundedBox(0.32, 0.48, 0.06, 0.16, -0.18), tube(0.56, -0.3, 0.05, 0.7, 0.15, 0.17)),
  tones: [['#7b4520', '#c08a50', '#4a2712', '#d9a944'], ['#4a5a6a', '#90a4b8', '#222c36', '#d9a944'], ['#8a3428', '#cc7460', '#42140e', '#e0c080'], ['#3a5a4a', '#7aa28c', '#182a22', '#d9b25a']],
  base(p, [hull, light, dark, brass]) {
    p.rod([-0.38, -0.7, -0.38, 0.4], 0.05, dark, 0.6, 0).rod([0.16, -0.84, 0.16, 0.4], 0.055, dark, 0.6, 0).rod([0.62, 0.38, 0.94, 0.16], 0.05, dark, 0.6, 0);
    p.poly([-0.84, 0.18, -0.6, 0.26, 0.56, 0.26, 0.9, 0.2, 0.66, 0.66, 0.44, 0.78, -0.5, 0.78, -0.72, 0.6], hull, 0.7, 0, 0.035);
    for (let i = 0; i < 4; i++) p.line([-0.68 + i * 0.03, 0.54 + i * 0.06, 0.66 - i * 0.05, 0.54 + i * 0.06], 0.012, i % 2 ? light : dark, 0.6);
    for (const x of [-0.45, -0.2, 0.05, 0.3]) p.disc(x, 0.56, 0.045, brass, 0.85, 1).disc(x, 0.56, 0.028, '#2a3a4a', 0.4);
    for (const { points } of SHIP_ZONES) p.poly(points, UNDERCOAT, 0.72, 0, 0.018);
  },
  zones: SHIP_ZONES,
  palette: [0xf6ecd0, 0xd2402c, 0xf0b52e, 0x2f6fa8],
  parts: {
    worn: { half: 0.18, at: at(-0.66, 0.2), draw: (p) => { p.line([-0.7, -0.6, 0.5, 0.7], 0.2, '#6b4a34').line([-0.6, 0.6, 0.2, 0, 0.7, -0.5], 0.16, '#7a4a2c').line([0.1, -0.3, 0.3, 0.1], 0.1, DARK, 0.1); } },
    helm: { half: 0.18, at: at(-0.66, 0.16), turns: 1, draw: (p, [hull, , , brass]) => { p.around(0, 0, 8, (q) => q.rod([0, 0, 0.9, 0], 0.11, hull, 0.8, 0)); p.ring(0, 0, 0.58, 0.17, shade(hull, 0.15), 0.85, 0).disc(0, 0, 0.2, brass, 0.95, 1); } },
    anchor: { half: 0.16, at: at(0.6, 0.44), draw: (p) => { p.ring(0, -0.75, 0.16, 0.12, STEEL).rod([0, -0.55, 0, 0.8], 0.2, STEEL).rod([-0.4, -0.3, 0.4, -0.3], 0.16, STEEL).arc(0, 0.1, 0.72, 0.35, Math.PI - 0.35, 0.2, STEEL, 0.8, 1); } },
    flagA: { half: 0.14, at: at(-0.27, -0.74), twin: 'flag', draw: (p) => { p.blob([-0.9, -0.6, -0.2, -0.75, 0.3, -0.45, 0.9, -0.6, 0.6, 0, 0.9, 0.5, 0.2, 0.4, -0.3, 0.2, -0.9, 0.4], '#d2342c', 0.85, 0, 0.06); } },
    flagB: { half: 0.14, at: at(0.27, -0.86), twin: 'flag', draw: (p) => { p.blob([-0.9, -0.6, -0.2, -0.75, 0.3, -0.45, 0.9, -0.6, 0.6, 0, 0.9, 0.5, 0.2, 0.4, -0.3, 0.2, -0.9, 0.4], '#d2342c', 0.85, 0, 0.06); } },
    figure: { half: 0.14, at: at(0.82, 0.32), draw: (p, tone) => { p.blob([-0.8, 0.2, -0.2, -0.3, 0.3, -0.9, 0.85, -0.6, 0.5, -0.1, 0.4, 0.5, -0.4, 0.8], tone[3], 0.9, 1, 0.07).disc(0.42, -0.5, 0.09, DARK, 0.9); } },
  },
  seams: [
    { look: 'gold', paths: [[-0.62, 0.5, -0.44, 0.64, -0.3, 0.6, -0.16, 0.72], [0.14, 0.7, 0.26, 0.62, 0.36, 0.68, 0.5, 0.5]] },
    { look: 'thread', color: 0xd8c08a, paths: [[-0.38, -0.66, -0.78, 0.22], [0.16, -0.8, -0.38, -0.6], [0.16, -0.8, 0.9, 0.2], [0.16, -0.5, 0.6, 0.28]] },
  ],
  picture: chart,
  stages: [
    { do: 'clean', with: ['brush'] },
    { do: 'seam', n: 0 },
    { do: 'swap', worn: ['worn'], ids: ['helm'] },
    { do: 'fill' },
    { do: 'hold', time: 4, at: at(0, 0.6), dry: true },
    { do: 'wash', ids: ['anchor', 'figure'] },
    { do: 'seam', n: 1 },
    { do: 'fit', ids: ['flagA', 'anchor', 'figure', 'flagB'] },
    { do: 'weigh', loads: [11, 13, 18] },
    { do: 'polish' },
    { do: 'mosaic', n: 4 },
    { do: 'rings', n: 5 },
  ],
  song: [0, 2, 4, -1, 4, 5, 4, 2, 0, 2, 4, 2, 0, -1],
  beat: 0.24,
  live({ fx, running, body }, time) {
    if (!running) return;
    body.view.rotation = Math.sin(time * 1.6) * 0.07;
    for (const [y, color, speed] of [[70, 0x3f9ac0, 2], [80, 0x2a7aa8, -1.5]]) {
      // Water keeps to the round pad.
      const half = Math.sqrt(94 * 94 - y * y);
      const xy: number[] = [];
      for (let i = 0; i <= 30; i++) { const x = half * (i / 15 - 1); xy.push(x, y + Math.sin(x * 0.09 + time * speed * 1.6) * 4 * Math.sin((i / 30) * Math.PI)); }
      for (let i = 1; i < 16; i++) { const x = half * (1 - i / 8); xy.push(x, Math.sqrt(94 * 94 - x * x)); }
      fx.poly(xy).fill({ color, alpha: 0.85 });
    }
  },
};

const GORES = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * TAU + 0.03;
  return [{ points: wedge(0, 0, 0.16, 0.5, a, a + TAU / 8 - 0.06), color: i % 2 }, { points: wedge(0, 0, 0.53, 0.82, a, a + TAU / 8 - 0.06), color: i % 2 ? 2 : 3 }];
}).flat();
const rib = (p: Pen, color: string) => p.rod([-0.9, 0, 0.9, 0], 0.14, color).disc(-0.85, 0, 0.13, GOLD, 0.9, 1).disc(0.85, 0, 0.13, GOLD, 0.9, 1);

export const umbrella: Blueprint = {
  outline: disc(0.88),
  tones: [['#7a4a2a', '#c49a6a', '#3a2010', '#d9a944'], ['#3a4a5a', '#8aa0b4', '#18222c', '#c9ced4'], ['#6a2a3a', '#b87084', '#30101a', '#e0c080'], ['#3a5a3a', '#86ac84', '#182a18', '#d9a944']],
  base(p, [, , dark, brass]) {
    p.disc(0, 0, 0.88, dark, 0.45, 0, 0.03);
    for (const { points } of GORES) p.poly(points, UNDERCOAT, 0.7, 0, 0.015);
    p.around(0, 0, 8, (q) => q.rod([0.1, 0, 0.87, 0], 0.03, STEEL).disc(0.88, 0, 0.035, brass, 0.95, 1));
    p.disc(0, 0, 0.17, brass, 0.7, 1).disc(0, 0, 0.13, DARK, 0.1);
  },
  zones: GORES,
  palette: [0xd2402c, 0xf6e2b0, 0x2f8f9a, 0xf0a52e],
  parts: {
    wornA: { half: 0.25, at: at(-0.48, 0), draw: (p) => { p.rod([-0.9, 0, -0.1, 0.12, 0.2, -0.3, 0.9, 0], 0.14, '#7a4a2c', 0.6, 0.4); } },
    wornB: { half: 0.25, at: at(0.48, 0), draw: (p) => { p.rod([-0.9, 0, -0.2, -0.25, 0.1, 0.2, 0.9, 0], 0.14, '#7a4a2c', 0.6, 0.4); } },
    ribA: { half: 0.25, at: at(-0.48, 0), twin: 'rib', draw: (p) => { rib(p, STEEL); } },
    ribB: { half: 0.25, at: at(0.48, 0), twin: 'rib', draw: (p) => { rib(p, STEEL); } },
    coil: { ...spring(0.13, 0, 0) },
    hub: { half: 0.15, at: at(0, 0), draw: (p) => { p.disc(0, 0, 0.94, STEEL, 0.7, 1).disc(0, 0, 0.62, '#3a4048', 0.4); p.around(0, 0, 8, (q) => q.box(0.78, 0, 0.2, 0.2, 0.04, '#23272c', 0.3)); } },
    ring: { ...gear(0.12, 0, 0, 8, COPPER) },
    cap: { half: 0.19, at: at(0, 0), draw: (p, [wood, light, , brass]) => { p.disc(0, 0, 0.94, brass, 0.75, 1).disc(0, 0, 0.7, wood, 0.85).disc(0, 0, 0.3, light, 0.95); } },
    ...Object.fromEntries([1, 3, 5, 7].map((n, i): [string, PartSpec] => {
      const a = ((n * 2 + 1) / 16) * TAU;
      return [`tassel${i}`, { half: 0.12, at: at(Math.cos(a) * 0.8, Math.sin(a) * 0.8), twin: 'tassel', draw: (p) => { p.poly([-0.5, 0, 0.5, 0, 0.7, 0.92, -0.7, 0.92], '#f0c24a', 0.75, 0, 0.05).disc(0, -0.3, 0.46, '#d2342c', 0.9); for (const x of [-0.3, 0, 0.3]) p.line([x, 0.15, x * 1.4, 0.85], 0.07, '#a8761c', 0.6); } }];
    })),
  },
  seams: [
    { look: 'thread', color: 0xffd98a, paths: [[-0.36, -0.42, -0.26, -0.28, -0.4, -0.24, -0.3, -0.1], [0.22, 0.62, 0.32, 0.5, 0.42, 0.62, 0.5, 0.46], [-0.6, 0.4, -0.46, 0.44, -0.5, 0.58, -0.34, 0.62]] },
    { look: 'thread', color: 0xffffff, paths: [0, 1, 2, 3].map((q) => Array.from({ length: 9 }, (_, i) => { const a = (q / 4) * TAU + 0.1 + i * 0.17; const r = i % 2 ? 0.83 : 0.74; return [Math.cos(a) * r, Math.sin(a) * r]; }).flat()) },
  ],
  picture: fair,
  stages: [
    { do: 'clean', with: ['cloth'] },
    { do: 'lid', id: 'cap' },
    { do: 'swap', worn: ['wornA', 'wornB'], ids: ['ribA', 'ribB'] },
    { do: 'order', ids: ['hub', 'coil', 'ring'] },
    { do: 'seam', n: 0 },
    { do: 'fill' },
    { do: 'seam', n: 1 },
    { do: 'hold', time: 5, at: at(0, 0.3), dry: true },
    { do: 'fit', ids: ['tassel0', 'tassel1', 'cap', 'tassel2', 'tassel3'] },
    { do: 'rings', n: 6 },
    { do: 'wind', turns: 6, at: at(0, 0) },
  ],
  song: [7, 5, 4, 5, 7, 9, 7, -1, 5, 4, 2, 4, 5, 7, 5, -1],
  beat: 0.22,
  live(scene, time) {
    const { fx, running, body, angle } = scene;
    if (scene.angle && (running || scene.share('fit') === 1)) body.view.rotation = angle * 0.4;
    if (!running) return;
    // Raindrops splash off the cloth.
    for (let i = 0; i < 14; i++) {
      const t = (time * 1.4 + i * 0.37) % 1;
      const [x, y] = [((i * 61 + Math.floor(time * 1.4 + i * 0.37) * 23) % 150) - 75, ((i * 47 + Math.floor(time * 1.4 + i * 0.37) * 31) % 150) - 75];
      fx.circle(x, y, 2 + t * 8).stroke({ width: 1.4, color: 0xc8ecff, alpha: 1 - t });
    }
  },
};

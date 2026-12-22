import type { Blueprint, PartSpec } from './kit';
import { TAU } from './parts';
import { shade } from './pen';
import { fair } from './pictures';
import { at, cavity, COPPER, cover, CREAM, DARK, flower, gear, GOLD, knob, spring, STEEL, twig, UNDERCOAT, wornGear } from './relic-parts';
import { disc, ellipseAt, roundedBox, tube, union } from './shapes';

/** Things that play: gramophone, violin, cuckoo clock, accordion and carousel. */

const notes = (time: number, i: number) => {
  const t = (time * 0.5 + i / 3) % 1;
  return { x: Math.sin(i * 2.1 + t * 3) * 14, y: -t * 34, a: Math.sin(t * Math.PI) };
};

export const gramophone: Blueprint = {
  outline: union(disc(0.0001), ellipseAt(0, -0.3, 0.6, 0.6), roundedBox(0.7, 0.28, 0.06, 0, 0.62), roundedBox(0.09, 0.2, 0.04, 0, 0.3)),
  tones: [['#d9a944', '#f2d68a', '#6b3417', '#8a2030'], ['#c4693c', '#f0b088', '#3f2414', '#1f5a6a'], ['#b9c2cb', '#eef3f7', '#5a2a18', '#2f4f8f'], ['#5a9a7a', '#b0e0c4', '#4a2a16', '#d9a944']],
  base(p, [brass, light, wood]) {
    p.rod([0, 0.1, 0, 0.42], 0.13, brass);
    // Petals of the horn, its throat last.
    p.around(0, -0.3, 10, (q) => q.blob([0.12, -0.11, 0.42, -0.2, 0.66, -0.1, 0.66, 0.1, 0.42, 0.2, 0.12, 0.11], brass, 0.7, 1, 0.02));
    p.disc(0, -0.3, 0.46, brass, 0.66, 1, 0.02).ring(0, -0.3, 0.44, 0.035, light);
    for (const [r, k, z] of [[0.24, -0.25, 0.45], [0.16, -0.5, 0.3], [0.09, -0.8, 0.1]] as const) p.disc(0, -0.3, r, shade(brass, k), z, 1, 0.02);
    p.wood(0, 0.62, 1.4, 0.56, 0.06, wood).wood(0, 0.37, 1.48, 0.09, 0.03, shade(wood, 0.12), 0.75).wood(0, 0.88, 1.48, 0.09, 0.03, shade(wood, 0.12), 0.75);
    cavity(p, 0, 0.63, 0.86, 0.34, 0.04, brass);
  },
  parts: {
    gearA: gear(0.14, -0.06, 0.6, 16, GOLD, 1),
    gearB: gear(0.1, 0.3, 0.56, 11, STEEL, -1.4),
    governor: { half: 0.1, at: at(0.3, 0.72), draw: (p) => { p.rod([-0.8, 0, 0.8, 0], 0.2, STEEL).disc(-0.65, 0, 0.3, GOLD, 0.8, 1).disc(0.65, 0, 0.3, GOLD, 0.8, 1); } },
    worn: spring(0.15, -0.28, 0.63, true),
    spring: spring(0.15, -0.28, 0.63),
    door: cover(0, 0.63, 0.96, 0.44, (p, [brass, , wood], u) => {
      p.wood(0, 0, 0.96 * u, 0.44 * u, 0.06, shade(wood, 0.06), 0.7).ring(0, 0, 0.13 * u, 0.03 * u, brass);
      p.around(0, 0, 6, (q) => q.oval(0.07 * u, 0, 0.05 * u, 0.018 * u, brass, 0.75, 1));
    }),
    crank: { half: 0.2, at: at(0.76, 0.6), turns: 1, draw: (p, [brass]) => { p.rod([0, 0, 0.55, -0.6], 0.2, brass).disc(0, 0, 0.24, brass, 0.8, 1).disc(0.58, -0.62, 0.3, '#7b3a1a', 0.95); } },
    needle: { half: 0.13, at: at(-0.42, 0.3), draw: (p, [brass]) => { p.rod([-0.7, 0.6, 0, -0.1, 0.7, -0.5], 0.22, brass).disc(-0.55, 0.45, 0.42, STEEL, 0.9, 1).disc(-0.55, 0.45, 0.2, '#2a1b12', 0.4); } },
  },
  seams: [{ look: 'solder', paths: [[-0.5, -0.52, -0.36, -0.42, -0.3, -0.5, -0.16, -0.42], [0.2, -0.12, 0.3, 0, 0.4, 0.02, 0.44, 0.14]] }],
  dents: [[-0.3, -0.12, 0.12], [0.32, -0.45, 0.12], [0.02, -0.68, 0.1], [0.06, 0.06, 0.1]],
  screws: [at(-0.42, 0.46), at(0.42, 0.46), at(-0.42, 0.8), at(0.42, 0.8)],
  ink(g) {
    for (let i = 0; i < 10; i++) {
      const a = ((i + 0.5) / 10) * TAU;
      flower(g, Math.cos(a) * 0.36, -0.3 + Math.sin(a) * 0.36, 0.075, 5);
    }
  },
  inkAt: at(0, -0.64),
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'seam', n: 0 },
    { do: 'screws' },
    { do: 'lid', id: 'door' },
    { do: 'swap', worn: ['worn'], ids: ['spring', 'gearA', 'gearB', 'governor'], tray: ['gearB', 'spring', 'governor', 'gearA'] },
    { do: 'pick' },
    { do: 'paint' },
    { do: 'fit', ids: ['needle', 'door', 'crank'] },
    { do: 'polish' },
    { do: 'wind', turns: 6, at: at(0.76, 0.6) },
    { do: 'melody', rounds: [3, 4, 6] },
  ],
  song: [5, 7, 9, 7, 5, 4, 2, -1, 4, 5, 7, 5, 4, 2, 0, -1],
  beat: 0.27,
  live({ fx, running }, time) {
    if (!running) return;
    for (let i = 0; i < 3; i++) {
      const n = notes(time, i);
      fx.circle(n.x, n.y - 34, 4).fill({ color: 0xfff0c0, alpha: n.a }).moveTo(n.x + 3.4, n.y - 34).lineTo(n.x + 3.4, n.y - 48).stroke({ width: 1.6, color: 0xfff0c0, alpha: n.a });
    }
  },
};

const VIOLIN = [0, -0.36, 0.2, -0.36, 0.34, -0.22, 0.32, -0.02, 0.2, 0.12, 0.2, 0.26, 0.4, 0.38, 0.48, 0.6, 0.36, 0.84, 0, 0.92];
const mirrored = (half: readonly number[], x = 0) => {
  const back: number[] = [];
  for (let i = half.length - 2; i >= 0; i -= 2) if (half[i]) back.push(x - half[i], half[i + 1]);
  return [...half.map((v, i) => (i % 2 ? v : v + x)), ...back];
};

export const violin: Blueprint = {
  outline: union(ellipseAt(0, -0.12, 0.31, 0.25), ellipseAt(0, 0.58, 0.44, 0.33), roundedBox(0.18, 0.25, 0.05, 0, 0.2), roundedBox(0.075, 0.35, 0.04, 0, -0.62)),
  tones: [['#a8521f', '#e09a52', '#2a1810', '#d9a944'], ['#7a2a18', '#c86a42', '#1c1210', '#e0c080'], ['#c98a3c', '#f0cc84', '#3a2414', '#8a5a2a'], ['#5a2414', '#a85a32', '#160e0a', '#c9b089']],
  base(p, [body, light, dark]) {
    p.wood(0, -0.58, 0.14, 0.62, 0.04, shade(body, -0.1), 0.7).disc(0, -0.88, 0.085, body, 0.8).disc(0, -0.88, 0.04, dark, 0.3);
    p.blob(mirrored(VIOLIN), shade(body, -0.35), 0.5, 0, 0.03);
    p.plate.at(0, 0.27, 0, () => p.blob(mirrored(VIOLIN).map((v, i) => (i % 2 ? (v - 0.27) * 0.93 : v * 0.9)), body, 0.75));
    for (let i = 0; i < 7; i++) p.line([-0.24 + i * 0.08, -0.12 + Math.abs(i - 3) * 0.02, -0.26 + i * 0.087, 0.72 - Math.abs(i - 3) * 0.03], 0.008, i % 2 ? light : shade(body, -0.2), 0.73);
    // Sound holes.
    for (const s of [-1, 1]) {
      p.line([s * 0.12, 0.12, s * 0.17, 0.2, s * 0.17, 0.32, s * 0.22, 0.4], 0.03, DARK, 0.1).disc(s * 0.115, 0.13, 0.026, DARK, 0.1).disc(s * 0.225, 0.39, 0.026, DARK, 0.1);
    }
  },
  parts: {
    board: { half: 0.42, at: at(0, -0.3), tray: 0.5, draw: (p) => { p.poly([-0.12, -0.95, 0.12, -0.95, 0.2, 0.95, -0.2, 0.95], '#1d1512', 0.85, 0, 0.03).line([-0.03, -0.8, -0.05, 0.8], 0.02, '#5a4a42', 0.9); } },
    bridge: { half: 0.14, at: at(0, 0.28), draw: (p) => { p.poly([-0.95, 0.4, -0.7, -0.35, 0, -0.55, 0.7, -0.35, 0.95, 0.4, 0.5, 0.4, 0.4, 0.05, -0.4, 0.05, -0.5, 0.4], '#ecd09a', 0.95, 0, 0.06); } },
    tail: { half: 0.2, at: at(0, 0.66), draw: (p, tone) => { p.poly([-0.6, -0.9, 0.6, -0.9, 0.3, 0.9, -0.3, 0.9], '#1d1512', 0.85, 0, 0.06); for (let i = 0; i < 4; i++) p.disc(-0.39 + i * 0.26, -0.65, 0.08, tone[3], 0.95, 1); } },
    chin: { half: 0.17, at: at(-0.25, 0.74), draw: (p) => { p.oval(0, 0, 0.92, 0.66, '#2a1a14', 0.9, 0, 0.4).oval(0.05, -0.05, 0.6, 0.38, '#4a3228', 0.6, 0, 0.4); } },
    rotten: { half: 0.13, at: at(0, -0.78), draw: (p) => { p.rod([-0.8, 0.1, 0.5, -0.1], 0.2, '#6b4a34', 0.6, 0).oval(-0.7, 0.1, 0.24, 0.4, '#5a3826', 0.6).line([0.5, -0.1, 0.8, 0.4], 0.12, '#7a4a2c'); } },
    ...Object.fromEntries([[-1, -0.82], [1, -0.76], [-1, -0.68], [1, -0.62]].map(([s, y], i): [string, PartSpec] => [`peg${i}`, {
      half: 0.11, at: at(s * 0.12, y), twin: s < 0 ? 'left' : 'right', draw: (p, tone) => { p.rod([-0.85 * s, 0, 0.4 * s, 0], 0.24, '#2a1a14', 0.8, 0).oval(0.55 * s, 0, 0.36, 0.56, '#3a2418', 0.9).disc(0.55 * s, 0, 0.13, tone[3], 0.95, 1); },
    }])),
  },
  seams: [
    { look: 'gold', paths: [[-0.36, 0.5, -0.28, 0.58, -0.3, 0.7, -0.14, 0.8], [0.3, -0.18, 0.22, -0.06, 0.27, 0.04], [0.36, 0.48, 0.24, 0.55, 0.28, 0.72]] },
    { look: 'thread', color: 0xe6edf2, paths: [-0.075, -0.025, 0.025, 0.075].map((x) => [x * 0.65, -0.74, x, 0.55]) },
  ],
  stages: [
    { do: 'clean', with: ['cloth'] },
    { do: 'lid', id: 'chin' },
    { do: 'seam', n: 0 },
    { do: 'swap', worn: ['rotten'], ids: ['peg0', 'peg1', 'peg2', 'peg3'] },
    { do: 'hold', time: 4, at: at(0, 0.5) },
    { do: 'polish' },
    { do: 'order', ids: ['board', 'tail', 'bridge'] },
    { do: 'seam', n: 1 },
    { do: 'fit', ids: ['chin'] },
    { do: 'tune' },
    { do: 'melody', rounds: [3, 5, 7] },
  ],
  song: [2, 4, 5, 7, 9, 7, 5, 4, 5, 7, 5, 4, 2, 4, 2, -1],
  beat: 0.22,
  live(scene, time) {
    const { fx } = scene;
    // Fresh varnish spreads from the middle.
    const wet = scene.share('hold');
    if (wet > 0 && wet < 1) fx.ellipse(0, 50, 42 * wet, 32 * wet).fill({ color: 0xffc070, alpha: 0.3 });
    if (!scene.running) return;
    const x = Math.sin(time * 5) * 34;
    fx.moveTo(x - 80, 16 + x * 0.12).lineTo(x + 80, 10 + x * 0.12).stroke({ width: 4, color: 0x5a2414 });
    fx.moveTo(x - 76, 20 + x * 0.12).lineTo(x + 76, 14 + x * 0.12).stroke({ width: 2, color: 0xfff6e6 });
  },
};

const DIAL = at(0, 0.1);

export const cuckoo: Blueprint = {
  outline: union(roundedBox(0.58, 0.56, 0.05, 0, 0.12), tube(0, -0.72, 0.12, -0.6, -0.28, 0.14), tube(0, -0.72, 0.12, 0.6, -0.28, 0.14), ellipseAt(0, -0.4, 0.3, 0.3)),
  tones: [['#7b4520', '#b9783c', '#4a2712', '#d9a944'], ['#5a3a22', '#94683c', '#33200f', '#b9c2cb'], ['#8a3a24', '#c8704a', '#4a1c10', '#e6c878'], ['#4a5a3a', '#849a62', '#26321c', '#d9a944']],
  base(p, [wood, , dark, brass]) {
    p.wood(0, 0.14, 1.1, 1.06, 0.05, wood);
    p.poly([0, -0.62, 0.5, -0.24, -0.5, -0.24], shade(wood, 0.08), 0.65);
    p.poly([0, -0.84, 0.74, -0.28, 0.66, -0.14, 0, -0.64, -0.66, -0.14, -0.74, -0.28], UNDERCOAT, 0.85);
    p.box(0, -0.36, 0.26, 0.24, 0.12, brass, 0.8, 1).box(0, -0.35, 0.2, 0.2, 0.1, DARK, 0.08);
    p.disc(DIAL.x, DIAL.y, 0.4, dark, 0.8).disc(DIAL.x, DIAL.y, 0.34, DARK, 0.1);
    for (const s of [-1, 1]) {
      p.blob([s * 0.5, 0.4, s * 0.3, 0.52, s * 0.34, 0.66, s * 0.52, 0.62], UNDERCOAT, 0.85);
      p.blob([s * 0.52, -0.1, s * 0.4, 0, s * 0.44, -0.24], UNDERCOAT, 0.85);
    }
  },
  zones: [
    { points: [0, -0.84, 0.37, -0.56, 0.33, -0.39, 0, -0.64], color: 0 }, { points: [0, -0.84, -0.37, -0.56, -0.33, -0.39, 0, -0.64], color: 1 },
    { points: [0.37, -0.56, 0.74, -0.28, 0.66, -0.14, 0.33, -0.39], color: 1 }, { points: [-0.37, -0.56, -0.74, -0.28, -0.66, -0.14, -0.33, -0.39], color: 0 },
    ...[-1, 1].flatMap((s) => [
      { points: [s * 0.5, 0.42, s * 0.33, 0.52, s * 0.35, 0.64, s * 0.5, 0.62], color: 2 },
      { points: [s * 0.5, -0.1, s * 0.42, -0.04, s * 0.44, -0.2], color: 2 },
    ]),
  ],
  palette: [0xc8402c, 0xe8a23a, 0x4f9a4a],
  parts: {
    worn: wornGear(0.15, -0.12, 0, 14),
    gearA: gear(0.15, -0.12, 0, 14, GOLD, 1),
    gearB: gear(0.12, 0.13, 0.06, 11, COPPER, -1.3),
    gearC: gear(0.13, -0.02, 0.26, 12, STEEL, 0.8),
    face: { half: 0.36, at: DIAL, tray: 0.6, draw(p, [, , dark]) {
      p.disc(0, 0, 0.94, dark, 0.7).disc(0, 0, 0.8, CREAM, 0.8);
      p.around(0, 0, 12, (q, i) => q.box(0, -0.64, i % 3 ? 0.06 : 0.1, i % 3 ? 0.13 : 0.22, 0.02, '#3a2413', 0.9, 0, 0));
    } },
    hour: { half: 0.13, at: at(0, 0.02), draw: (p) => { p.poly([-0.16, 0.9, 0.16, 0.9, 0.34, -0.2, 0, -0.95, -0.34, -0.2], '#4a2712', 0.95, 0, 0.05); } },
    minute: { half: 0.17, at: at(0.1, 0.02), draw: (p) => { p.poly([-0.75, 0.55, -0.6, 0.7, 0.35, -0.25, 0.75, -0.7, 0.2, -0.45], '#4a2712', 0.95, 0, 0.05); } },
    bird: { half: 0.13, at: at(0, -0.34), draw: (p) => { p.blob([-0.8, 0.5, -0.4, -0.1, 0.1, -0.8, 0.6, -0.5, 0.5, 0.2, 0.2, 0.8, -0.4, 0.7], '#4f8fd0', 0.85).disc(0.25, -0.35, 0.09, DARK, 0.95).poly([0.5, -0.5, 0.95, -0.25, 0.5, -0.15], '#f0a030', 0.9); } },
    pendulum: { half: 0.24, at: at(0, 0.7), under: true, draw: (p, [, , , brass]) => { p.rod([0, -0.95, 0, 0.5], 0.09, brass).disc(0, 0.55, 0.36, brass, 0.8, 1).disc(0, 0.55, 0.2, shade(brass, 0.25), 0.9, 1); } },
    coneA: { half: 0.13, at: at(-0.34, 0.8), under: true, twin: 'cone', draw: (p) => { p.poly([-0.4, -0.9, 0.4, -0.9, 0.55, 0.3, 0, 0.95, -0.55, 0.3], '#6b4526', 0.8, 0, 0.08); for (const y of [-0.5, -0.1, 0.3]) p.line([-0.45, y, 0, y + 0.25, 0.45, y], 0.08, '#3a2413', 0.4); } },
    coneB: { half: 0.13, at: at(0.34, 0.8), under: true, twin: 'cone', draw: (p) => { p.poly([-0.4, -0.9, 0.4, -0.9, 0.55, 0.3, 0, 0.95, -0.55, 0.3], '#6b4526', 0.8, 0, 0.08); for (const y of [-0.5, -0.1, 0.3]) p.line([-0.45, y, 0, y + 0.25, 0.45, y], 0.08, '#3a2413', 0.4); } },
  },
  stages: [
    { do: 'clean', with: ['brush'] },
    { do: 'lid', id: 'face' },
    { do: 'swap', worn: ['worn'], ids: ['gearA', 'gearB', 'gearC'], tray: ['gearC', 'gearA', 'gearB'] },
    { do: 'weigh', loads: [7, 12, 14] },
    { do: 'fill' },
    { do: 'wash', ids: ['coneA', 'pendulum', 'coneB'] },
    { do: 'order', ids: ['face', 'hour', 'minute'] },
    { do: 'pump', count: 12 },
    { do: 'fit', ids: ['coneA', 'pendulum', 'bird', 'coneB'] },
    { do: 'melody', rounds: [2, 4, 6] },
    { do: 'wind', turns: 6, at: DIAL },
  ],
  song: [6, 4, -1, 6, 4, -1, 2, 4, 5, 4, 2, -1],
  beat: 0.3,
  live(scene, time) {
    const { slots, running } = scene;
    slots.pendulum.rotation = running ? Math.sin(time * 3.4) * 0.16 : 0;
    slots.bird.scale.set(running ? 1 + 0.75 * Math.max(0, Math.sin(time * 2)) : 1);
  },
};

export const accordion: Blueprint = {
  outline: union(roundedBox(0.9, 0.56, 0.08), roundedBox(0.25, 0.62, 0.08, -0.65, 0), roundedBox(0.25, 0.62, 0.08, 0.65, 0)),
  tones: [['#a82a30', '#f0c8c0', '#4a1016', '#d9a944'], ['#1f5a7a', '#c0dce8', '#0e2c3e', '#d9d2c0'], ['#2f6a44', '#c8e4cc', '#123420', '#e0b050'], ['#3a2a5a', '#d4c8ec', '#1a1030', '#e6c27a']],
  base(p, [body, light, dark, brass]) {
    for (let i = 0; i < 12; i++) p.box(-0.4 + i * 0.073, 0, 0.075, 1.06, 0.01, i % 2 ? shade(body, -0.35) : light, i % 2 ? 0.25 : 0.6, 0, 0.012);
    for (const s of [-1, 1]) {
      p.box(s * 0.65, 0, 0.48, 1.22, 0.08, body, 0.75).box(s * 0.65, 0, 0.4, 1.12, 0.06, shade(body, 0.1), 0.72);
      for (const y of [-0.54, 0.54]) p.box(s * 0.65, y, 0.44, 0.05, 0.02, brass, 0.9, 1);
    }
    cavity(p, -0.65, 0, 0.3, 0.74, 0.04, brass);
    p.box(0.72, 0, 0.22, 0.98, 0.03, dark, 0.4);
  },
  parts: {
    reedOld: { half: 0.13, at: at(-0.65, -0.2), draw: (p) => { p.box(0, 0, 1.8, 0.9, 0.1, '#6b4a34', 0.5, 0.5); for (let i = 0; i < 4; i++) p.line([-0.6 + i * 0.4, -0.3, -0.5 + i * 0.35, 0.3], 0.1, '#a0542c', 0.6); } },
    reedA: { half: 0.13, at: at(-0.65, -0.2), draw: (p) => { p.box(0, 0, 1.8, 0.9, 0.1, GOLD, 0.7, 1); for (let i = 0; i < 5; i++) p.box(-0.64 + i * 0.32, 0, 0.16, 0.6 - i * 0.07, 0.03, STEEL, 0.9, 1); } },
    reedB: { half: 0.13, at: at(-0.65, 0.03), draw: (p) => { p.box(0, 0, 1.8, 0.8, 0.1, COPPER, 0.7, 1); for (let i = 0; i < 4; i++) p.box(-0.6 + i * 0.4, 0, 0.2, 0.5, 0.03, STEEL, 0.9, 1); } },
    reedC: { half: 0.13, at: at(-0.65, 0.25), draw: (p) => { p.box(0, 0, 1.8, 0.7, 0.1, STEEL, 0.7, 1); for (let i = 0; i < 3; i++) p.box(-0.5 + i * 0.5, 0, 0.28, 0.42, 0.03, GOLD, 0.9, 1); } },
    grille: cover(-0.65, 0, 0.38, 0.84, (p, [, , , brass], u) => {
      p.box(0, 0, 0.38 * u, 0.84 * u, 0.1, brass, 0.75, 1);
      for (let i = 0; i < 5; i++) p.oval(0, (-0.28 + i * 0.14) * u, 0.12 * u, 0.035 * u, '#33200f', 0.2);
    }),
    ...Object.fromEntries([-0.36, -0.12, 0.12, 0.36].map((y, i): [string, PartSpec] => [`key${i}`, { ...knob(0.105, 0.72, y, ['#f4efe3', '#d2452f', '#f0b52e', '#3f8fe0'][i]) }])),
    strap: { half: 0.3, at: at(-0.87, 0), tray: 0.65, under: true, draw: (p) => { p.box(-0.1, 0, 0.3, 1.8, 0.14, '#5a3018', 0.8).line([-0.16, -0.7, -0.16, 0.7], 0.03, '#d9b27a', 0.9).disc(-0.1, -0.75, 0.09, GOLD, 0.95, 1).disc(-0.1, 0.75, 0.09, GOLD, 0.95, 1); } },
  },
  seams: [{ look: 'thread', color: 0xffd98a, paths: [[-0.34, -0.3, -0.24, -0.2, -0.14, -0.3, -0.04, -0.2, 0.06, -0.3, 0.16, -0.2, 0.26, -0.3, 0.34, -0.2], [-0.34, 0.24, -0.24, 0.34, -0.14, 0.24, -0.04, 0.34, 0.06, 0.24, 0.16, 0.34, 0.26, 0.24, 0.34, 0.34]] }],
  screws: [at(-0.78, -0.36), at(-0.52, -0.36), at(-0.78, 0.36), at(-0.52, 0.36)],
  ink(g) {
    for (const s of [-1, 1]) twig(g, -0.4, s * 0.45, 0.4, s * 0.45, s * -0.08);
    flower(g, 0, 0.02, 0.15, 8);
    for (const x of [-0.27, 0.27]) flower(g, x, 0.02, 0.09, 6);
  },
  inkAt: at(0, 0),
  stages: [
    { do: 'clean', with: ['cloth'] },
    { do: 'screws' },
    { do: 'lid', id: 'grille' },
    { do: 'swap', worn: ['reedOld'], ids: ['reedA', 'reedB', 'reedC'], tray: ['reedC', 'reedA', 'reedB'] },
    { do: 'seam', n: 0 },
    { do: 'pick' },
    { do: 'paint' },
    { do: 'wash', ids: ['key0', 'key1', 'key2', 'key3'] },
    { do: 'fit', ids: ['key2', 'strap', 'key0', 'grille', 'key3', 'key1'] },
    { do: 'pump', count: 14 },
    { do: 'tune' },
    { do: 'melody', rounds: [3, 5, 7] },
  ],
  song: [5, 5, 7, 5, 4, 2, 4, 5, 7, 7, 9, 7, 5, 4, 5, -1],
  beat: 0.2,
  live(scene, time) {
    // The instrument breathes with the music.
    if (scene.running) scene.body.view.scale.x *= 1 + 0.06 * Math.sin(time * 4);
  },
};

const horse = (color: string, x: number, y: number): PartSpec => ({
  half: 0.17, at: at(x, y), draw(p) {
    p.rod([0, -0.95, 0, 0.95], 0.1, GOLD);
    for (const [a, b] of [[-0.4, -0.55], [-0.25, -0.1], [0.3, 0.2], [0.42, 0.62]]) p.line([a, 0.2, b, 0.75], 0.15, shade(color, -0.12), 0.6);
    p.blob([-0.7, -0.15, -0.3, -0.25, 0.2, -0.2, 0.4, -0.75, 0.85, -0.6, 0.6, -0.35, 0.6, 0.15, 0.3, 0.4, -0.5, 0.4], color, 0.8, 0, 0.05);
    p.line([-0.62, -0.05, -0.85, 0.2, -0.75, 0.5], 0.13, '#5a3018', 0.8).line([0.32, -0.65, 0.18, -0.3], 0.13, '#5a3018', 0.85);
    p.oval(-0.05, -0.12, 0.26, 0.16, '#d2342c', 0.92).disc(0.55, -0.55, 0.05, DARK, 0.9);
  },
});
const CANOPY = Array.from({ length: 6 }, (_, i) => ({ points: [0, -0.86, -0.72 + i * 0.24, -0.34, -0.48 + i * 0.24, -0.34], color: [0, 1, 2, 0, 1, 2][i] }));
const HORSES: Record<string, PartSpec> = { horseA: horse('#f4efe3', -0.46, 0.22), horseB: horse('#d9a06a', 0, 0.3), horseC: horse('#8fb4d8', 0.46, 0.22) };

export const carousel: Blueprint = {
  outline: union(roundedBox(0.8, 0.13, 0.05, 0, -0.26), roundedBox(0.84, 0.17, 0.06, 0, 0.72), roundedBox(0.66, 0.5, 0.03, 0, 0.2), tube(0, -0.72, 0.16, 0, -0.44, 0.5)),
  tones: [['#b8323a', '#ffe0a0', '#6a1a22', '#d9a944'], ['#2a6a9a', '#ffe9c0', '#123a5a', '#e0b661'], ['#7a3f8a', '#ffe0d0', '#3f1c4a', '#e6c27a'], ['#2f7a5a', '#fff0c0', '#14402e', '#d9a944']],
  base(p, [body, , dark, brass]) {
    p.box(0, 0.22, 1.32, 0.92, 0.02, '#33485e', 0.3);
    for (let i = 0; i < 5; i++) p.box(-0.52 + i * 0.26, 0.2, 0.18, 0.74, 0.08, i % 2 ? '#8fb0c4' : '#a8c8d4', 0.4);
    for (const x of [-0.7, -0.24, 0.24, 0.7]) p.rod([x, -0.2, x, 0.6], 0.05, brass);
    for (const { points } of CANOPY) p.poly(points, UNDERCOAT, 0.7, 0, 0.012);
    p.box(0, -0.25, 1.58, 0.22, 0.05, body, 0.8).box(0, -0.16, 1.62, 0.04, 0.02, brass, 0.9, 1);
    cavity(p, 0, -0.26, 0.56, 0.13, 0.03, brass);
    p.box(0, 0.7, 1.66, 0.26, 0.06, dark, 0.7).box(0, 0.62, 1.7, 0.07, 0.03, body, 0.85).box(0, 0.86, 1.5, 0.08, 0.03, brass, 0.8, 1);
    p.disc(0, -0.88, 0.055, brass, 0.95, 1);
  },
  zones: CANOPY,
  palette: [0xd2342c, 0xf6e2b0, 0x3f8fd0],
  parts: {
    worn: { ...wornGear(0.1, -0.15, -0.26, 11), tray: 1.2 },
    gearA: gear(0.1, -0.15, -0.26, 11, GOLD, 1),
    gearB: gear(0.1, 0.03, -0.26, 11, STEEL, -1),
    gearC: gear(0.1, 0.2, -0.26, 9, COPPER, 1.2),
    panel: cover(0, -0.26, 0.66, 0.2, (p, [body, light, , brass], u) => {
      p.box(0, 0, 0.66 * u, 0.2 * u, 0.1, brass, 0.75, 1).box(0, 0, 0.58 * u, 0.13 * u, 0.08, body, 0.7);
      for (const x of [-0.2, 0, 0.2]) p.disc(x * u, 0, 0.035 * u, light, 0.9);
    }),
    ...HORSES,
  },
  wires: { from: [at(-0.7, 0.05), at(-0.7, 0.2), at(-0.7, 0.36), at(-0.7, 0.52)], to: [at(0.66, 0.36), at(0.66, 0.05), at(0.66, 0.52), at(0.66, 0.2)] },
  screws: [at(-0.38, -0.26), at(0.38, -0.26)],
  picture: fair,
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'screws' },
    { do: 'lid', id: 'panel' },
    { do: 'swap', worn: ['worn'], ids: ['gearA', 'gearB', 'gearC'], tray: ['gearB', 'gearC', 'gearA'] },
    { do: 'fit', ids: ['panel'] },
    { do: 'fill' },
    { do: 'wires' },
    { do: 'mosaic', n: 4 },
    { do: 'wash', ids: ['horseA', 'horseB', 'horseC'] },
    { do: 'fit', ids: ['horseC', 'horseA', 'horseB'] },
    { do: 'polish' },
    { do: 'wind', turns: 8, at: at(0, 0.2) },
    { do: 'melody', rounds: [3, 5, 7, 8] },
  ],
  song: [0, 4, 5, 4, 7, 5, 4, 2, 0, 4, 5, 7, 9, 7, 5, -1],
  beat: 0.2,
  live({ fx, running, slots, angle }, time) {
    Object.keys(HORSES).forEach((id, i) => {
      const { x, y } = HORSES[id].at!;
      // The platform turns: horses pass by and jump.
      const a = running ? time * 0.9 + (i * TAU) / 3 : 0;
      slots[id].position.set(running ? Math.sin(a) * 0.52 : x, y + (running ? Math.sin(angle * 1.6 + i * 2) * 0.07 : 0));
      slots[id].scale.set(running ? 0.86 + 0.16 * Math.cos(a) : 1);
    });
    if (!running) return;
    for (let i = 0; i < 15; i++) fx.circle(-77 + i * 11, -14.5, 2.4).fill([0xffe9a0, 0xff8a5a, 0x8fe0ff][(i + Math.floor(time * 5)) % 3]);
  },
};


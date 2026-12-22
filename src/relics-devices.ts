import type { Blueprint, PartSpec } from './kit';
import { shade } from './pen';
import { arms, lake, night } from './pictures';
import { at, cavity, COPPER, cover, CREAM, DARK, flower, gear, GOLD, knob, lens, spring, STEEL, twig, wornGear } from './relic-parts';
import { ellipseAt, roundedBox, tube, union } from './shapes';

/** Precise things: camera, typewriter, telescope, telephone and safe. */

const EYE = at(0, 0.14);

export const camera: Blueprint = {
  outline: union(roundedBox(0.86, 0.52, 0.1, 0, 0.14), roundedBox(0.3, 0.16, 0.05, 0, -0.46), ellipseAt(-0.62, -0.42, 0.14, 0.1)),
  tones: [['#4a2c1c', '#8a5a3a', '#241510', '#c9ced4'], ['#1f3f4a', '#4a7a8a', '#0e2028', '#d9b25a'], ['#6a2028', '#a84a50', '#340e14', '#d9d2c0'], ['#3a4a2c', '#74885a', '#1c2614', '#d9a944']],
  base(p, [leather, light, dark, metal]) {
    p.box(0, -0.45, 0.58, 0.32, 0.06, metal, 0.7, 1).box(0, -0.45, 0.3, 0.16, 0.03, '#27475a', 0.4);
    p.oval(-0.62, -0.42, 0.13, 0.08, metal, 0.7, 1).box(0.58, -0.42, 0.26, 0.12, 0.03, metal, 0.7, 1);
    p.box(0, 0.14, 1.7, 1.02, 0.1, leather, 0.65);
    for (let i = 0; i < 90; i++) p.disc(-0.8 + ((i * 0.377) % 1.6), -0.3 + ((i * 0.233) % 0.88), 0.012, i % 2 ? light : dark, 0.7, 0, 0);
    p.box(0, -0.33, 1.7, 0.08, 0.03, metal, 0.8, 1).box(0, 0.61, 1.7, 0.08, 0.03, metal, 0.8, 1);
    p.box(0, 0.14, 0.94, 0.86, 0.08, metal, 0.72, 1).disc(EYE.x, EYE.y, 0.38, shade(metal, -0.3), 0.6, 1).disc(EYE.x, EYE.y, 0.34, DARK, 0.08);
  },
  parts: {
    worn: { half: 0.3, at: EYE, draw: (p) => { p.around(0, 0, 6, (q) => q.poly([0.1, 0, 0.9, -0.3, 0.95, 0.35], '#6b4a34', 0.4, 0.5, 0.04)); p.poly([-0.2, -0.7, 0.3, -0.4, 0.1, 0.3, -0.4, 0], DARK, 0.05); } },
    shutter: { half: 0.32, at: EYE, tray: 0.62, draw: (p) => { p.disc(0, 0, 0.94, '#3a424a', 0.5, 1); p.around(0, 0, 8, (q) => q.poly([0.24, -0.1, 0.9, -0.34, 0.9, 0.2], STEEL, 0.6, 1, 0.03)); p.disc(0, 0, 0.24, DARK, 0.1); } },
    glassA: { ...lens(0.27, EYE.x, EYE.y, '#a8c8f0', STEEL), tray: 0.75 },
    glassB: { ...lens(0.21, EYE.x, EYE.y, '#d0a8e0', GOLD), tray: 0.95 },
    hood: { half: 0.38, at: EYE, tray: 0.55, draw: (p, [, , , metal]) => { p.ring(0, 0, 0.76, 0.34, metal).ring(0, 0, 0.62, 0.07, '#23272c'); p.around(0, 0, 24, (q) => q.line([0.84, 0, 0.92, 0], 0.05, '#23272c', 0.3)); } },
    face: cover(0, 0.14, 0.98, 0.9, (p, [leather, , , metal], u) => { p.box(0, 0, 0.98 * u, 0.9 * u, 0.12, metal, 0.75, 1).box(0, 0, 0.8 * u, 0.72 * u, 0.1, leather, 0.65).ring(0, 0, 0.26 * u, 0.05 * u, metal).disc(0, 0, 0.23 * u, '#101418', 0.3); }),
    dial: { ...knob(0.13, 0.6, -0.5, STEEL) },
    button: { ...knob(0.105, -0.62, -0.5, '#c22a1c') },
    flash: { half: 0.16, at: at(0.62, -0.12), draw: (p) => { p.box(0, 0, 1.8, 1.3, 0.2, STEEL, 0.8, 1).box(0, 0, 1.45, 0.95, 0.12, '#fff6d8', 0.6); for (let i = 0; i < 6; i++) p.line([-0.6 + i * 0.24, -0.4, -0.6 + i * 0.24, 0.4], 0.04, '#d9c890', 0.75); } },
  },
  wires: { from: [at(-0.74, -0.12), at(-0.74, 0.16), at(-0.74, 0.44)], to: [at(0.7, 0.16), at(0.7, 0.44), at(0.7, -0.12)] },
  screws: [at(-0.4, -0.22), at(0.4, -0.22), at(-0.4, 0.5), at(0.4, 0.5)],
  picture: lake,
  lens: true,
  stages: [
    { do: 'clean', with: ['cloth'] },
    { do: 'screws' },
    { do: 'lid', id: 'face' },
    { do: 'wash', ids: ['glassA', 'hood', 'glassB'] },
    { do: 'swap', worn: ['worn'], ids: ['shutter'], tray: ['glassB', 'shutter', 'glassA'] },
    { do: 'order', ids: ['glassA', 'glassB', 'hood'] },
    { do: 'wires' },
    { do: 'fit', ids: ['dial', 'flash', 'button'] },
    { do: 'polish' },
    { do: 'tune' },
    { do: 'mosaic', n: 4 },
  ],
  live({ fx, running }, time) {
    if (!running) return;
    const flash = Math.max(0, 1 - (time % 2.4) * 3);
    fx.circle(62, -12, 20 + flash * 50).fill({ color: 0xffffff, alpha: flash * 0.8 });
  },
  song: [7, 9, -1, -1, 5, 7, -1, -1, 4, 5, 7, -1],
};

const KEYS = Array.from({ length: 27 }, (_, i) => at(-0.6 + (i % 9) * 0.15 + (Math.floor(i / 9) - 1) * 0.03, 0.42 + Math.floor(i / 9) * 0.16));
const LOOSE_KEYS = [2, 12, 15, 25];

export const typewriter: Blueprint = {
  outline: union(roundedBox(0.8, 0.62, 0.12, 0, 0.26), roundedBox(0.88, 0.14, 0.08, 0, -0.42)),
  tones: [['#24343c', '#5a7884', '#121c20', '#d9a944'], ['#7a2430', '#b85a64', '#3c1018', '#d9d2c0'], ['#2f5a48', '#6a9a84', '#142a20', '#e0b661'], ['#c9b28a', '#efe0c0', '#7a6440', '#8a5a2a']],
  base(p, [body, light, dark, brass]) {
    p.box(0, 0.28, 1.58, 1.22, 0.16, body, 0.6).box(0, -0.05, 1.4, 0.42, 0.08, shade(body, 0.12), 0.7);
    p.rod([-0.84, -0.42, 0.84, -0.42], 0.2, '#30363b', 0.7, 0).box(-0.86, -0.42, 0.08, 0.26, 0.03, brass, 0.8, 1).box(0.86, -0.42, 0.08, 0.26, 0.03, brass, 0.8, 1);
    cavity(p, 0, -0.04, 1.2, 0.3, 0.06, brass);
    // Type levers fan out.
    for (let i = 0; i < 13; i++) p.line([0, -0.18, -0.36 + i * 0.06, 0.08], 0.018, STEEL, 0.6, 1);
    p.box(0, 0.6, 1.46, 0.54, 0.08, dark, 0.35);
    KEYS.forEach(({ x, y }, i) => { if (!LOOSE_KEYS.includes(i)) p.disc(x, y, 0.062, brass, 0.75, 1).disc(x, y, 0.047, CREAM, 0.85, 0, 0).disc(x, y, 0.014, '#3a2413', 0.8, 0, 0); });
    p.line([-0.7, 0.24, 0.7, 0.24], 0.02, light, 0.75);
  },
  parts: {
    spoolOld: { half: 0.13, at: at(-0.44, -0.04), draw: (p) => { p.disc(0, 0, 0.94, '#6b4a34', 0.5).disc(0, 0, 0.6, '#2a1b16', 0.4).line([0.3, 0.4, 0.8, 0.9, 0.95, 0.5], 0.14, '#3a1a18'); } },
    spoolA: { half: 0.13, at: at(-0.44, -0.04), twin: 'spool', turns: 1, draw: (p) => { p.disc(0, 0, 0.94, STEEL, 0.7, 1).disc(0, 0, 0.66, '#a82228', 0.8); p.around(0, 0, 3, (q) => q.disc(0.36, 0, 0.12, DARK, 0.2)); } },
    spoolB: { half: 0.13, at: at(0.44, -0.04), twin: 'spool', turns: 1, draw: (p) => { p.disc(0, 0, 0.94, STEEL, 0.7, 1).disc(0, 0, 0.66, '#a82228', 0.8); p.around(0, 0, 3, (q) => q.disc(0.36, 0, 0.12, DARK, 0.2)); } },
    hood: cover(0, -0.04, 1.34, 0.42, (p, [body, light, , brass], u) => {
      p.box(0, 0, 1.34 * u, 0.42 * u, 0.12, body, 0.75).line([-0.55 * u, 0.13 * u, 0.55 * u, 0.13 * u], 0.03, light, 0.85);
      p.oval(0, -0.02 * u, 0.2 * u, 0.09 * u, brass, 0.9, 1).oval(0, -0.02 * u, 0.14 * u, 0.05 * u, body, 0.7);
    }),
    paper: { half: 0.36, at: at(0, -0.66), under: true, tray: 0.55, draw: (p) => { p.box(0, 0, 1.5, 1.8, 0.03, '#fbf4e2', 0.6, 0, 0.02); } },
    bar: { half: 0.4, at: at(0, -0.42), tray: 0.5, draw: (p, [, , , brass]) => { p.rod([-0.9, 0, 0.9, 0], 0.09, brass).disc(-0.5, 0, 0.11, '#23272c', 0.9).disc(0.5, 0, 0.11, '#23272c', 0.9); } },
    lever: { half: 0.17, at: at(-0.84, -0.54), draw: (p) => { p.rod([0.6, 0.7, 0.1, -0.1, -0.7, -0.6], 0.24, STEEL).disc(-0.65, -0.55, 0.26, '#23272c', 0.9); } },
    ...Object.fromEntries(LOOSE_KEYS.map((n, i): [string, PartSpec] => [`key${i}`, { half: 0.1, at: KEYS[n], draw: (p, tone) => { p.disc(0, 0, 0.72, tone[3], 0.75, 1).disc(0, 0, 0.55, ['#e2604d', '#7fc08a', '#8fb4e8', '#f6d06a'][i], 0.85).disc(0, 0, 0.15, '#3a2413', 0.8); } }])),
  },
  wires: { from: [at(-0.62, 0.36), at(-0.62, 0.52), at(-0.62, 0.68), at(-0.62, 0.84)], to: [at(0.62, 0.68), at(0.62, 0.36), at(0.62, 0.84), at(0.62, 0.52)] },
  screws: [at(-0.6, 0.12), at(0.6, 0.12)],
  stages: [
    { do: 'clean', with: ['brush'] },
    { do: 'screws' },
    { do: 'lid', id: 'hood' },
    { do: 'swap', worn: ['spoolOld'], ids: ['spoolA', 'spoolB'] },
    { do: 'wires' },
    { do: 'hold', time: 4, at: at(0, -0.04) },
    { do: 'wash', ids: ['key0', 'key1', 'key2', 'key3'] },
    { do: 'fit', ids: ['key2', 'key0', 'hood', 'key3', 'key1'] },
    { do: 'code', n: 5 },
    { do: 'polish' },
    { do: 'order', ids: ['paper', 'bar', 'lever'] },
    { do: 'melody', rounds: [4, 6] },
  ],
  song: [7, -1, 7, 7, -1, 7, -1, 7, 7, 7, -1, 9],
  beat: 0.14,
  live(scene, time) {
    const { fx, running } = scene;
    const ink = scene.share('hold');
    if (ink > 0 && ink < 1) fx.rect(-38, -7, 76 * ink, 5).fill(0xa82228);
    if (!running) return;
    // Lines of a letter appear one after another; keys jump.
    const typed = (time * 7) % 60;
    for (let i = 0; i < typed; i++) if ((i * 7) % 5) fx.rect(-21 + (i % 12) * 3.6, -88 + Math.floor(i / 12) * 6, 2.8, 1.6).fill(0x4a3a30);
    const key = KEYS[Math.floor(time * 7) * 5 % KEYS.length];
    fx.circle(key.x * 100, key.y * 100, 6.5).fill({ color: 0xffe9a0, alpha: 0.75 });
  },
};

export const telescope: Blueprint = {
  outline: union(tube(-0.78, 0.12, 0.13, 0.62, -0.42, 0.27), tube(0, -0.1, 0.09, 0, 0.9, 0.08), tube(0, 0.3, 0.06, -0.55, 0.9, 0.06), tube(0, 0.3, 0.06, 0.55, 0.9, 0.06)),
  tones: [['#c79a4b', '#f2d68a', '#5a2a16', '#23407f'], ['#aab3bc', '#eef3f7', '#2a3440', '#7a2430'], ['#c4693c', '#f0b088', '#3a1d10', '#1f5a4a'], ['#5a7a9a', '#b0cce4', '#1c2c3c', '#d9a944']],
  base(p, [brass, light, wood, paint]) {
    for (const x of [-0.55, 0, 0.55]) p.rod([0, 0.22, x, 0.9], 0.09, wood, 0.6, 0).disc(x, 0.9, 0.055, brass, 0.8, 1);
    p.disc(0, 0.2, 0.13, brass, 0.75, 1).disc(0, 0.2, 0.06, wood, 0.5);
    p.plate.at(0, -0.17, -0.368, () => {
      p.poly([-0.82, -0.1, -0.35, -0.13, -0.35, 0.13, -0.82, 0.1], brass, 0.7, 1);
      p.poly([-0.36, -0.16, 0.24, -0.2, 0.24, 0.2, -0.36, 0.16], paint, 0.65).poly([0.22, -0.22, 0.68, -0.27, 0.68, 0.27, 0.22, 0.22], brass, 0.72, 1);
      cavity(p, -0.06, 0, 0.44, 0.2, 0.05, light);
      for (const x of [-0.8, -0.36, 0.23, 0.67]) p.rod([x, -0.13 - (x + 0.8) * 0.1, x, 0.13 + (x + 0.8) * 0.1], 0.05, light);
    });
  },
  parts: {
    worn: wornGear(0.1, -0.13, -0.12, 11),
    gearA: gear(0.1, -0.13, -0.12, 11, COPPER, 1),
    gearB: gear(0.1, 0.03, -0.18, 11, STEEL, -1),
    plate: { half: 0.27, at: at(-0.056, -0.148), draw: (p, [brass, light, , paint]) => { p.plate.at(0, 0, -0.368, () => { p.box(0, 0, 1.84, 0.95, 0.12, brass, 0.75, 1).box(0, 0, 1.55, 0.66, 0.1, paint, 0.7); p.around(0, 0, 8, (q, i) => q.poly([0, -0.06, i % 2 ? 0.16 : 0.28, 0, 0, 0.06], light, 0.85, 1, 0)); }); } },
    lensA: { ...lens(0.23, 0.56, -0.385, '#a8d8f0', GOLD), tray: 0.9 },
    lensB: { ...lens(0.17, 0.6, -0.4, '#c8b0f0', STEEL), tray: 1 },
    lensC: { ...lens(0.12, -0.76, 0.12, '#a8f0d0', GOLD) },
    finder: { half: 0.24, at: at(0.05, -0.47), draw: (p, [brass, , wood]) => { p.rod([-0.75, 0.3, 0.7, -0.28], 0.3, brass).disc(0.72, -0.28, 0.2, '#a8d8f0', 0.7).rod([0, 0.1, 0.1, 0.7], 0.14, wood, 0.6, 0); } },
    focus: { ...knob(0.12, -0.36, 0.2, GOLD) },
  },
  dents: [[0.4, -0.2, 0.09], [-0.55, 0.05, 0.08], [0.42, -0.45, 0.08]],
  screws: [at(-0.26, -0.07), at(0.15, -0.22)],
  picture: night,
  lens: true,
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'dents' },
    { do: 'screws' },
    { do: 'lid', id: 'plate' },
    { do: 'swap', worn: ['worn'], ids: ['gearB', 'gearA'] },
    { do: 'wash', ids: ['lensA', 'lensB', 'lensC'] },
    { do: 'fit', ids: ['lensC', 'plate', 'lensA'] },
    { do: 'order', ids: ['lensB', 'finder', 'focus'] },
    { do: 'code', n: 4 },
    { do: 'polish' },
    { do: 'tune' },
    { do: 'rings', n: 5 },
  ],
  song: [4, 7, 9, 12, 9, 7, 5, -1, 2, 5, 7, 10, 7, 5, 4, -1],
  beat: 0.34,
  live({ fx, running }, time) {
    if (!running) return;
    for (let i = 0; i < 18; i++) {
      const [x, y] = [((i * 53) % 170) - 85, ((i * 37) % 90) - 92];
      const r = 1.6 + Math.sin(time * 3 + i * 1.7) * 1.1;
      fx.poly([x, y - r * 2.4, x + r * 0.6, y - r * 0.6, x + r * 2.4, y, x + r * 0.6, y + r * 0.6, x, y + r * 2.4, x - r * 0.6, y + r * 0.6, x - r * 2.4, y, x - r * 0.6, y - r * 0.6]).fill({ color: 0xffeeb0, alpha: 0.9 });
    }
    const t = (time * 0.45) % 1;
    fx.moveTo(-90 + t * 190, -95 + t * 45).lineTo(-112 + t * 190, -100 + t * 45).stroke({ width: 2, color: 0xffffff, alpha: Math.sin(t * Math.PI) });
  },
};

const DISC = at(0, 0.32);

export const telephone: Blueprint = {
  outline: union(tube(0, -0.2, 0.42, 0, 0.6, 0.66), roundedBox(0.72, 0.2, 0.1, 0, 0.72), tube(-0.62, -0.5, 0.2, 0.62, -0.5, 0.2)),
  tones: [['#1f4f4a', '#5a9a90', '#0e2826', '#d9a944'], ['#8a2028', '#cc5a60', '#440e14', '#e0c080'], ['#23272c', '#5a626a', '#101316', '#d9a944'], ['#e6d6b4', '#fff6e0', '#a08a60', '#b8862f']],
  base(p, [body, light, dark, brass]) {
    p.blob([-0.36, -0.44, 0.36, -0.44, 0.56, -0.2, 0.74, 0.5, 0.82, 0.92, -0.82, 0.92, -0.74, 0.5, -0.56, -0.2], body, 0.65, 0, 0.04);
    p.box(0, 0.84, 1.46, 0.16, 0.07, shade(body, -0.2), 0.75);
    for (const s of [-1, 1]) p.box(s * 0.28, -0.42, 0.1, 0.24, 0.04, brass, 0.8, 1);
    p.disc(DISC.x, DISC.y, 0.46, brass, 0.75, 1).disc(DISC.x, DISC.y, 0.41, dark, 0.4).disc(DISC.x, DISC.y, 0.37, DARK, 0.1);
    p.line([-0.6, 0.72, 0.6, 0.72], 0.012, light, 0.8);
  },
  parts: {
    worn: spring(0.13, -0.13, 0.34, true),
    spring: spring(0.13, -0.13, 0.34),
    bell: { half: 0.14, at: at(0.15, 0.2), draw: (p) => { p.disc(0, 0, 0.94, GOLD, 0.6, 1).disc(0, 0, 0.68, shade(GOLD, 0.2), 0.85, 1).disc(0, 0, 0.16, '#5a3a1c', 0.95); } },
    gearA: gear(0.12, 0.14, 0.46, 12, STEEL, 1),
    under: { half: 0.4, at: DISC, tray: 0.5, draw(p, [, , , brass]) {
      p.disc(0, 0, 0.94, CREAM, 0.7).ring(0, 0, 0.92, 0.05, brass);
      for (let i = 0; i < 10; i++) p.text(Math.cos(-0.9 - i * 0.5) * 0.7, Math.sin(-0.9 - i * 0.5) * 0.7, String((i + 1) % 10), 0.24, '#3a2413', 0.8);
    } },
    rotor: { half: 0.38, at: DISC, tray: 0.5, draw(p, [body, , , brass]) {
      p.disc(0, 0, 0.94, brass, 0.85, 1);
      for (let i = 0; i < 10; i++) p.disc(Math.cos(-0.9 - i * 0.5) * 0.7, Math.sin(-0.9 - i * 0.5) * 0.7, 0.135, CREAM, 0.4).text(Math.cos(-0.9 - i * 0.5) * 0.7, Math.sin(-0.9 - i * 0.5) * 0.7, String((i + 1) % 10), 0.2, '#3a2413', 0.4);
      p.disc(0, 0, 0.42, body, 0.9).disc(0, 0, 0.16, brass, 0.95, 1);
    } },
    handset: { half: 0.86, at: at(0, -0.56), tray: 0.42, draw(p, [body, light, , brass]) {
      p.blob([-0.7, -0.1, 0, -0.26, 0.7, -0.1, 0.66, 0.06, 0, -0.08, -0.66, 0.06], body, 0.85, 0, 0.03).line([-0.5, -0.1, 0, -0.17, 0.5, -0.1], 0.02, light, 0.95);
      for (const s of [-1, 1]) p.oval(s * 0.74, 0.06, 0.19, 0.17, body, 0.85).box(s * 0.74, 0.19, 0.36, 0.05, 0.02, brass, 0.9, 1);
    } },
  },
  wires: { from: [at(-0.6, 0), at(-0.62, 0.22), at(-0.64, 0.44), at(-0.66, 0.64)], to: [at(0.6, 0.44), at(0.58, 0.64), at(0.56, 0), at(0.58, 0.22)] },
  screws: [at(-0.3, 0.06), at(0.3, 0.06), at(-0.3, 0.6), at(0.3, 0.6)],
  ink(g) {
    for (const s of [-1, 1]) {
      twig(g, s * 0.52, 0.74, s * 0.46, -0.12, s * 0.12);
      flower(g, s * 0.5, -0.02, 0.085, 6);
      flower(g, s * 0.62, 0.72, 0.08, 6);
    }
    flower(g, 0, -0.26, 0.1, 8);
  },
  inkAt: at(0, -0.24),
  stages: [
    { do: 'clean', with: ['cloth'] },
    { do: 'screws' },
    { do: 'lid', id: 'under' },
    { do: 'swap', worn: ['worn'], ids: ['spring', 'gearA', 'bell'], tray: ['bell', 'spring', 'gearA'] },
    { do: 'wires' },
    { do: 'pipes', n: 5, color: 0xffd23f },
    { do: 'pick' },
    { do: 'paint' },
    { do: 'order', ids: ['under', 'rotor', 'handset'] },
    { do: 'polish' },
    { do: 'code', n: 6 },
    { do: 'melody', rounds: [4, 6] },
  ],
  song: [9, 10, 9, 10, 9, 10, 9, 10, -1, -1, -1, -1, -1, -1],
  beat: 0.09,
  live(scene, time) {
    const { slots, running } = scene;
    const ring = running && time % 1.26 < 0.7;
    slots.handset.position.set(0, -0.56 - (ring ? 0.04 + 0.02 * Math.sin(time * 50) : 0));
    slots.handset.rotation = ring ? Math.sin(time * 45) * 0.03 : 0;
    slots.rotor.rotation = running ? Math.max(0, Math.sin(time * 1.4)) * 1.6 : 0;
  },
};

const LOCK = at(0.12, 0);

export const safe: Blueprint = {
  outline: roundedBox(0.84, 0.86, 0.09),
  tones: [['#4a5a66', '#8fa4b2', '#242e36', '#d9a944'], ['#5a2a2c', '#a06064', '#2c1214', '#e0c080'], ['#2f4f3c', '#6a9078', '#142620', '#d9a944'], ['#6a5a3a', '#a8946a', '#362c1a', '#c9ced4']],
  base(p, [body, , dark, brass]) {
    p.box(0, 0, 1.68, 1.72, 0.09, body, 0.6, 0.6).box(0, 0, 1.44, 1.48, 0.06, dark, 0.35, 0.5).box(0, 0, 1.34, 1.38, 0.05, DARK, 0.08);
    p.box(0, 0.14, 1.3, 0.05, 0.02, '#6b4526', 0.6);
    // The treasure.
    for (let i = 0; i < 46; i++) p.oval(-0.52 + ((i * 0.31) % 1.04), 0.6 - Math.floor(i / 9) * 0.075 - (i % 3) * 0.02, 0.09, 0.05, i % 4 ? '#f0c040' : '#ffe08a', 0.6 + (i % 5) * 0.06, 1, (i % 7) * 0.2 - 0.6);
    p.poly([-0.42, -0.06, -0.26, -0.2, -0.1, -0.06, -0.26, 0.1], '#4fc0e8', 0.85).poly([-0.36, -0.06, -0.26, -0.16, -0.16, -0.06], '#c8f4ff', 0.95);
    p.box(0.3, 0, 0.42, 0.22, 0.03, '#8a2a24', 0.7).box(0.3, 0, 0.05, 0.22, 0.01, brass, 0.85, 1).disc(0.3, 0, 0.05, brass, 0.95, 1);
    p.blob([-0.5, -0.24, -0.5, -0.46, -0.3, -0.34, -0.1, -0.5, 0.1, -0.34, 0.3, -0.46, 0.3, -0.24], brass, 0.85, 1).disc(-0.1, -0.4, 0.05, '#d2342c', 0.95);
  },
  parts: {
    door: { half: 0.74, at: at(0, 0), tray: 0.3, draw(p, [body, light, dark, brass]) {
      p.box(0, 0, 1.86, 1.9, 0.08, body, 0.72, 0.6).box(0, 0, 1.66, 1.7, 0.06, shade(body, 0.1), 0.66, 0.6);
      p.line([-0.72, -0.74, 0.72, -0.74, 0.72, 0.74, -0.72, 0.74, -0.72, -0.74], 0.025, brass, 0.8, 1).box(-0.88, -0.5, 0.1, 0.3, 0.04, light, 0.9, 1).box(-0.88, 0.5, 0.1, 0.3, 0.04, light, 0.9, 1);
      p.disc(LOCK.x / 0.74, 0, 0.5, brass, 0.75, 1).disc(LOCK.x / 0.74, 0, 0.44, dark, 0.3).disc(LOCK.x / 0.74, 0, 0.4, DARK, 0.1);
    } },
    worn: { ...wornGear(0.13, 0.02, -0.08, 13), rides: 'door' },
    gearA: { ...gear(0.13, 0.02, -0.08, 13, GOLD, 1), rides: 'door' },
    gearB: { ...gear(0.11, 0.24, -0.06, 11, STEEL, -1.2), rides: 'door' },
    gearC: { ...gear(0.12, 0.13, 0.15, 12, COPPER, 1), rides: 'door' },
    bolt: { rides: 'door', half: 0.18, at: at(0.13, 0.02), draw: (p) => { p.rod([-0.85, -0.5, 0.85, -0.5], 0.2, STEEL).rod([-0.85, 0.5, 0.85, 0.5], 0.2, STEEL).box(0, 0, 0.22, 1.3, 0.05, GOLD, 0.85, 1); } },
    cap: { rides: 'door', half: 0.35, at: LOCK, tray: 0.55, draw(p, [, light, dark, brass]) {
      p.disc(0, 0, 0.94, brass, 0.8, 1).disc(0, 0, 0.8, dark, 0.6);
      p.around(0, 0, 40, (q, i) => q.line([i % 4 ? 0.7 : 0.64, 0, 0.76, 0], 0.025, '#f0ead8', 0.7));
      p.disc(0, 0, 0.5, light, 0.85, 1).disc(0, 0, 0.24, brass, 0.95, 1);
    } },
    handle: { rides: 'door', half: 0.23, at: at(-0.42, 0), draw: (p, [, , , brass]) => { p.around(0, 0, 3, (q) => q.rod([0, 0, 0.72, 0], 0.15, brass).disc(0.76, 0, 0.16, brass, 0.95, 1)); p.disc(0, 0, 0.26, STEEL, 0.95, 1); } },
    crest: { rides: 'door', half: 0.14, at: at(0.1, -0.5), draw: (p) => { p.poly([-0.75, -0.8, 0.75, -0.8, 0.7, 0.2, 0, 0.92, -0.7, 0.2], GOLD, 0.85, 1, 0.08).poly([-0.45, -0.5, 0.45, -0.5, 0.42, 0.1, 0, 0.5, -0.42, 0.1], '#a8242c', 0.7); } },
  },
  seams: [{ look: 'solder', paths: [[-0.55, 0.5, -0.36, 0.56, -0.2, 0.46, 0, 0.55, 0.16, 0.47], [0.36, 0.44, 0.5, 0.55, 0.42, 0.66], [-0.6, -0.55, -0.42, -0.5, -0.36, -0.36, -0.2, -0.32]] }],
  screws: [at(-0.16, -0.24), at(0.4, -0.24), at(-0.16, 0.24), at(0.4, 0.24)],
  picture: arms,
  stages: [
    { do: 'clean', with: ['brush', 'scraper'] },
    { do: 'screws' },
    { do: 'lid', id: 'cap' },
    { do: 'swap', worn: ['worn'], ids: ['gearA', 'gearB', 'gearC', 'bolt'], tray: ['gearC', 'bolt', 'gearA', 'gearB'] },
    { do: 'pipes', n: 5, color: 0xffc040 },
    { do: 'wash', ids: ['handle', 'crest'] },
    { do: 'fit', ids: ['handle', 'cap', 'crest'] },
    { do: 'polish' },
    { do: 'rings', n: 5 },
    { do: 'code', n: 7 },
    { do: 'lid', id: 'door' },
  ],
  song: [0, 2, 4, 5, 7, 9, 10, 12, -1, 12, 9, 12, -1, -1],
  beat: 0.18,
  live({ fx, running }, time) {
    if (!running) return;
    for (let i = 0; i < 12; i++) {
      const s = Math.max(0, Math.sin(time * 2.4 + i * 1.9)) * 5;
      const [x, y] = [-55 + ((i * 41) % 110), -45 + ((i * 29) % 110)];
      fx.poly([x, y - s, x + s * 0.2, y - s * 0.2, x + s, y, x + s * 0.2, y + s * 0.2, x, y + s, x - s * 0.2, y + s * 0.2, x - s, y, x - s * 0.2, y - s * 0.2]).fill({ color: 0xffffff, alpha: 0.95 });
    }
  },
};

import type { Picture } from './challenges';
import { TAU } from './parts';
import { createRng } from './textures';

/** Pictures for rings, mosaics and lenses. No two pieces of them look alike. */

type G = CanvasRenderingContext2D;
const blob = (g: G, color: string, xy: readonly number[]) => {
  g.fillStyle = color;
  g.beginPath();
  const n = xy.length;
  g.moveTo((xy[n - 2] + xy[0]) / 2, (xy[n - 1] + xy[1]) / 2);
  for (let i = 0; i < n; i += 2) g.quadraticCurveTo(xy[i], xy[i + 1], (xy[i] + xy[(i + 2) % n]) / 2, (xy[i + 1] + xy[(i + 3) % n]) / 2);
  g.fill();
};
const dot = (g: G, color: string, x: number, y: number, r: number) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fill();
};
const line = (g: G, color: string, width: number, ...xy: number[]) => {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i < xy.length; i += 2) g.lineTo(xy[i], xy[i + 1]);
  g.stroke();
};
/** Background that changes in both directions. */
const sky = (g: G, x: number, y: number, ...colors: string[]) => {
  const fill = g.createRadialGradient(x, y, 0, x, y, 2.4);
  colors.forEach((c, i) => fill.addColorStop(i / (colors.length - 1), c));
  g.fillStyle = fill;
  g.fillRect(-1, -1, 2, 2);
};

/** Mountain lake with a house: the photo of the camera. */
export const lake: Picture = (g) => {
  sky(g, -0.5, -0.55, '#fff3c0', '#ffd08a', '#e88a6a', '#7a5a94', '#3a3a6a');
  dot(g, '#fffbe0', -0.5, -0.55, 0.17);
  blob(g, '#6a6f9e', [-1.2, 0.2, -0.75, -0.25, -0.5, 0, -0.1, -0.62, 0.25, -0.1, 0.65, -0.45, 1.2, 0.2]);
  blob(g, '#eef2fa', [-0.22, -0.32, -0.08, -0.56, 0.06, -0.32, -0.08, -0.38]);
  blob(g, '#3f6f5a', [-1.3, 0.35, -0.6, 0.02, 0.1, 0.22, 0.7, 0, 1.3, 0.35]);
  g.fillStyle = '#3f86a8';
  g.fillRect(-1, 0.26, 2, 0.8);
  for (let i = 0; i < 9; i++) line(g, i % 2 ? '#8fd0e0' : '#ffd9a0', 0.02, -0.9 + i * 0.16, 0.36 + i * 0.06, -0.55 + i * 0.17, 0.36 + i * 0.06);
  g.fillStyle = '#f3e3c4';
  g.fillRect(0.42, 0, 0.36, 0.26);
  g.fillStyle = '#b8402c';
  g.beginPath();
  g.moveTo(0.36, 0.02); g.lineTo(0.6, -0.2); g.lineTo(0.84, 0.02); g.fill();
  g.fillStyle = '#5a3a22';
  g.fillRect(0.54, 0.1, 0.1, 0.16);
  for (const [x, s] of [[-0.85, 1], [-0.66, 0.75], [0.93, 0.8]]) for (let i = 0; i < 3; i++) {
    g.fillStyle = '#1f4f3c';
    g.beginPath();
    g.moveTo(x - 0.13 * s, 0.32 - i * 0.14 * s); g.lineTo(x, 0.05 - i * 0.14 * s); g.lineTo(x + 0.13 * s, 0.32 - i * 0.14 * s); g.fill();
  }
  blob(g, '#7a3f1f', [-0.35, 0.62, 0.2, 0.62, 0.12, 0.8, -0.26, 0.8]);
  line(g, '#4a2a16', 0.025, -0.08, 0.66, -0.08, 0.3);
  blob(g, '#fff6e6', [-0.05, 0.3, 0.22, 0.6, -0.05, 0.62]);
};

/** Moon, comet and constellations. */
export const night: Picture = (g) => {
  sky(g, 0.45, -0.4, '#5a6fc0', '#33428f', '#1c2560', '#0d1236', '#070a20');
  const rng = createRng(77);
  for (let i = 0; i < 150; i++) dot(g, i % 5 ? '#ffffff' : '#ffd9a0', rng() * 2 - 1, rng() * 2 - 1, 0.004 + rng() * 0.011);
  dot(g, '#f6eecb', 0.4, -0.36, 0.3);
  for (const [x, y, r] of [[0.32, -0.46, 0.07], [0.5, -0.3, 0.09], [0.32, -0.24, 0.045], [0.52, -0.5, 0.04]]) dot(g, '#d3c795', x, y, r);
  const stars = [-0.8, -0.3, -0.62, -0.5, -0.4, -0.42, -0.22, -0.6, -0.1, -0.78, -0.34, -0.88];
  line(g, '#8fa8f0', 0.012, ...stars);
  for (let i = 0; i < stars.length; i += 2) dot(g, '#fff6d0', stars[i], stars[i + 1], 0.03);
  const bear = [0.2, 0.72, 0.36, 0.5, 0.62, 0.52, 0.7, 0.74, 0.42, 0.84, 0.2, 0.72];
  line(g, '#8fa8f0', 0.012, ...bear);
  for (let i = 0; i < bear.length; i += 2) dot(g, '#fff6d0', bear[i], bear[i + 1], 0.03);
  g.fillStyle = '#ffd98a';
  g.beginPath();
  g.moveTo(-0.3, 0.2); g.lineTo(-0.95, 0.72); g.lineTo(-0.4, 0.36); g.fill();
  dot(g, '#fff6d0', -0.32, 0.25, 0.08);
  g.strokeStyle = '#e6a85a';
  g.lineWidth = 0.035;
  g.beginPath();
  g.ellipse(-0.2, 0.7, 0.2, 0.055, -0.4, 0, TAU);
  g.stroke();
  dot(g, '#e0803a', -0.2, 0.7, 0.105);
};

/** Outlines of land on the sphere: longitude and latitude in radians. */
export const LAND: readonly (readonly number[])[] = [
  [-2.3, -1.05, -1.7, -1.2, -1.1, -0.95, -1.3, -0.55, -1.7, -0.3, -2.05, -0.65],
  [-1.4, -0.12, -0.95, 0, -0.65, 0.18, -0.95, 0.6, -1.2, 0.95, -1.32, 0.35],
  [-0.25, -0.55, 0.3, -0.6, 0.65, -0.2, 0.85, -0.05, 0.6, 0.5, 0.35, 0.6, 0.1, 0.05, -0.25, -0.1],
  [-0.1, -0.75, 0.2, -1.15, 1.2, -1.25, 2.4, -1.15, 2.6, -0.8, 2.05, -0.55, 1.8, -0.2, 1.4, -0.15, 1.1, -0.45, 0.5, -0.65],
  [2, 0.25, 2.45, 0.2, 2.65, 0.5, 2.3, 0.65, 2, 0.55],
];

/** Hemisphere with a compass rose. */
export const world: Picture = (g) => {
  sky(g, -0.4, -0.5, '#a9dcea', '#5fb0d0', '#2f78a8', '#1c4a7a', '#123560');
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 0.012;
  for (const r of [0.3, 0.6, 0.9]) {
    g.beginPath();
    g.ellipse(0, 0, r, 0.95, 0, 0, TAU);
    g.stroke();
  }
  for (const y of [-0.6, -0.3, 0, 0.3, 0.6]) line(g, 'rgba(255,255,255,.3)', 0.012, -0.95, y, 0.95, y);
  const colors = ['#e6a84a', '#7ab04a', '#e0c05a', '#c9704a', '#b06ab0'];
  LAND.forEach((points, i) => blob(g, colors[i], points.map((v, k) => (k % 2 ? v * 0.62 : v * 0.36 - 0.02))));
  const [x, y] = [-0.45, 0.55];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const r = i % 2 ? 0.1 : 0.2;
    g.fillStyle = i % 2 ? '#f1e6cc' : i === 6 ? '#d2402f' : '#ffdc8a';
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a + 0.7) * 0.05, y + Math.sin(a + 0.7) * 0.05); g.lineTo(x + Math.cos(a - 0.7) * 0.05, y + Math.sin(a - 0.7) * 0.05); g.fill();
  }
};

/** Treasure map: island, route and a cross. */
export const chart: Picture = (g) => {
  sky(g, 0.4, 0.5, '#f6e3b0', '#ecd092', '#d9b26c', '#b98a48', '#8a5a2a');
  for (let i = 0; i < 7; i++) line(g, 'rgba(60,110,130,.5)', 0.02, -0.95, -0.85 + i * 0.09, -0.8, -0.89 + i * 0.09, -0.65 + i * 0.03, -0.85 + i * 0.09);
  blob(g, '#7fa05a', [-0.7, 0.1, -0.45, -0.3, 0, -0.2, 0.35, -0.6, 0.75, -0.3, 0.7, 0.2, 0.85, 0.55, 0.3, 0.7, -0.1, 0.45, -0.5, 0.6]);
  blob(g, '#a98a4a', [-0.3, 0.1, -0.05, -0.15, 0.2, 0.08, 0.1, 0.25, -0.2, 0.25]);
  dot(g, '#4a90b0', 0.45, 0.22, 0.12);
  g.setLineDash([0.06, 0.06]);
  line(g, '#8a2a1c', 0.028, -0.8, 0.8, -0.45, 0.4, -0.3, 0.02, 0.05, -0.2, 0.3, 0, 0.55, -0.3);
  g.setLineDash([]);
  line(g, '#c22a1c', 0.055, 0.47, -0.4, 0.65, -0.22);
  line(g, '#c22a1c', 0.055, 0.65, -0.4, 0.47, -0.22);
  for (const [x, y] of [[-0.1, 0.42], [0.05, 0.5], [0.62, 0.45]]) {
    line(g, '#5a3a1c', 0.03, x, y + 0.08, x + 0.02, y - 0.04);
    dot(g, '#2f6a3a', x + 0.02, y - 0.07, 0.075);
  }
  blob(g, '#5a2f16', [-0.85, -0.05, -0.55, -0.05, -0.62, 0.07, -0.8, 0.07]);
  blob(g, '#fff8e6', [-0.7, -0.36, -0.52, -0.08, -0.72, -0.1]);
  blob(g, '#2f6a8a', [-0.2, 0.86, 0.1, 0.72, 0.3, 0.84, 0.42, 0.74, 0.4, 0.92, 0.28, 0.9, 0.1, 0.94]);
  dot(g, '#c9402c', 0.8, -0.8, 0.13);
  dot(g, '#ffdc8a', 0.8, -0.8, 0.05);
};

/** Firebird among flowers in stained glass colours. */
export const firebird: Picture = (g) => {
  sky(g, 0.5, -0.6, '#ffe9a0', '#8fd0e8', '#3f86d0', '#3a4aa8', '#2a2468');
  dot(g, '#ffd23f', 0.55, -0.62, 0.2);
  for (let i = 0; i < 7; i++) {
    const a = 2.2 + i * 0.27;
    const [x, y] = [-0.1 + Math.cos(a) * 0.85, 0.15 + Math.sin(a) * 0.8];
    blob(g, ['#e2483d', '#f0932e', '#f6c63a', '#4fae5a', '#3fb0c0', '#7a5fd0', '#d04f9a'][i], [-0.1, 0.1, (x - 0.1) / 2 - y * 0.16, y / 2 + x * 0.16, x, y, (x - 0.1) / 2 + y * 0.16, y / 2 - x * 0.16]);
    dot(g, '#fff3c4', x * 0.9, y * 0.9, 0.05);
  }
  blob(g, '#e2483d', [-0.25, 0.1, 0.05, -0.2, 0.3, -0.42, 0.52, -0.25, 0.4, 0.1, 0.1, 0.35, -0.15, 0.3]);
  blob(g, '#ffc23a', [-0.12, 0.12, 0.2, -0.05, 0.22, 0.12, 0, 0.26]);
  dot(g, '#1c110a', 0.38, -0.25, 0.028);
  blob(g, '#ffb020', [0.45, -0.3, 0.66, -0.18, 0.45, -0.16]);
  line(g, '#2f7a3f', 0.05, -0.9, 0.95, -0.3, 0.62, 0.3, 0.68, 0.95, 0.5);
  [[-0.7, 0.75, '#f4a3b5'], [-0.05, 0.75, '#ffffff'], [0.42, 0.78, '#ffd23f'], [0.78, 0.42, '#f4a3b5']].forEach(([x, y, c]) => {
    for (let i = 0; i < 5; i++) dot(g, c as string, (x as number) + Math.cos(i * 1.257) * 0.08, (y as number) + Math.sin(i * 1.257) * 0.08, 0.06);
    dot(g, '#e2803a', x as number, y as number, 0.045);
  });
};

/** Lion on a quartered shield. */
export const arms: Picture = (g) => {
  sky(g, -0.6, -0.6, '#e2483d', '#b3241f', '#7a1420', '#4a0c18');
  g.fillStyle = '#2c4fa8';
  g.fillRect(0, -1, 1, 1);
  g.fillStyle = '#23407f';
  g.fillRect(-1, 0, 1, 1);
  line(g, '#ffdc8a', 0.05, 0, -1, 0, 1);
  line(g, '#ffdc8a', 0.05, -1, 0, 1, 0);
  for (const [x, y, r] of [[0.35, -0.7, 0.14], [0.72, -0.4, 0.1], [0.3, -0.28, 0.08]]) for (let i = 0; i < 5; i++) line(g, '#fff0c0', 0.035, x, y, x + Math.cos(i * 1.257 - 1.57) * r, y + Math.sin(i * 1.257 - 1.57) * r);
  blob(g, '#ffd23f', [-0.85, -0.3, -0.6, -0.55, -0.55, -0.85, -0.25, -0.8, -0.2, -0.5, -0.3, -0.15, -0.5, -0.3, -0.7, -0.12]);
  dot(g, '#c9741f', -0.4, -0.66, 0.16);
  dot(g, '#ffe9a0', -0.4, -0.64, 0.1);
  dot(g, '#1c110a', -0.37, -0.67, 0.02);
  blob(g, '#f1e6cc', [-0.85, 0.35, -0.6, 0.3, -0.5, 0.55, -0.2, 0.4, -0.15, 0.65, -0.4, 0.85, -0.75, 0.75]);
  line(g, '#ffdc8a', 0.045, 0.2, 0.85, 0.8, 0.2);
  line(g, '#d8dde2', 0.07, 0.25, 0.25, 0.75, 0.8);
  blob(g, '#ffdc8a', [0.62, 0.72, 0.9, 0.72, 0.85, 0.95, 0.68, 0.95]);
};

/** Fair at dusk: big wheel, tent and balloons. */
export const fair: Picture = (g) => {
  sky(g, 0.6, 0.6, '#ffd98a', '#f59a5a', '#c8507a', '#5a3a8a', '#231a52');
  g.strokeStyle = '#ffe9a0';
  g.lineWidth = 0.03;
  g.beginPath();
  g.arc(-0.42, -0.15, 0.46, 0, TAU);
  g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    line(g, '#ffd23f', 0.016, -0.42, -0.15, -0.42 + Math.cos(a) * 0.46, -0.15 + Math.sin(a) * 0.46);
    dot(g, ['#e2483d', '#4fae5a', '#3f8fe0', '#f6c63a', '#d04f9a', '#3fc0c0', '#f0932e', '#ffffff'][i], -0.42 + Math.cos(a) * 0.46, -0.15 + Math.sin(a) * 0.46, 0.075);
  }
  line(g, '#3a2413', 0.045, -0.7, 0.75, -0.42, -0.15, -0.14, 0.75);
  blob(g, '#2f5a3f', [-1.3, 0.75, -0.4, 0.6, 0.4, 0.72, 1.3, 0.6, 1.3, 1.3, -1.3, 1.3]);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = i % 2 ? '#fff6e6' : '#d2342c';
    g.beginPath();
    g.moveTo(0.5, -0.05); g.lineTo(0.08 + i * 0.14, 0.4); g.lineTo(0.08 + (i + 1) * 0.14, 0.4); g.fill();
    g.fillRect(0.08 + i * 0.14, 0.4, 0.14, 0.32);
  }
  line(g, '#3a2413', 0.02, 0.5, -0.05, 0.5, -0.24);
  blob(g, '#ffd23f', [0.5, -0.26, 0.7, -0.18, 0.5, -0.12]);
  [[0.25, -0.62, '#e2483d'], [0.45, -0.75, '#4fb0e8'], [0.62, -0.55, '#f6c63a']].forEach(([x, y, c]) => {
    line(g, '#fff6e6', 0.01, x as number, y as number, 0.42, -0.2);
    dot(g, c as string, x as number, y as number, 0.11);
  });
};

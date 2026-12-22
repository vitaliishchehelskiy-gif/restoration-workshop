import { words } from './lang';
import { CanvasSource } from 'pixi.js';
import { createInk } from './shapes';

/** Procedural art of the pocket watch. Every part is drawn in its own -1..1 space. */

export interface PartArt { albedo: CanvasSource; data: CanvasSource }

type Paint = string | CanvasGradient;
interface Look { color: Paint; /** Height 0..1. */ h: number; /** 1 = metal, 0 = enamel or paper. */ metal?: number; /** 1 = lathe-turned around the part centre. */ lathe?: number }

export const TAU = Math.PI * 2;

/** Draws the same shape into the albedo canvas and into the height/material canvas. */
export class Plate {
  readonly color: CanvasRenderingContext2D;
  readonly data: CanvasRenderingContext2D;

  constructor(size: number) {
    const make = () => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const g = canvas.getContext('2d')!;
      g.lineCap = g.lineJoin = 'round';
      return g;
    };
    this.color = make();
    this.data = make();
    this.data.fillStyle = '#000';
    this.data.fillRect(0, 0, size, size);
    for (const g of [this.color, this.data]) {
      g.translate(size / 2, size / 2);
      g.scale(size / 2, size / 2);
    }
  }

  private apply(look: Look, draw: (g: CanvasRenderingContext2D) => void) {
    const byte = (v: number) => Math.round(v * 255);
    this.color.fillStyle = this.color.strokeStyle = look.color;
    this.data.fillStyle = this.data.strokeStyle = `rgb(${byte(look.h)},${byte(look.metal ?? 0)},${byte(look.lathe ?? 0)})`;
    draw(this.color);
    draw(this.data);
  }

  fill(path: Path2D, look: Look) {
    this.apply(look, (g) => g.fill(path, 'evenodd'));
  }

  line(path: Path2D, width: number, look: Look) {
    this.apply(look, (g) => {
      g.lineWidth = width;
      g.stroke(path);
    });
  }

  /** Run a transformed block on both canvases. */
  at(x: number, y: number, rotation: number, draw: () => void, sx = 1) {
    for (const g of [this.color, this.data]) {
      g.save();
      g.translate(x, y);
      g.rotate(rotation);
      g.scale(sx, 1);
    }
    draw();
    for (const g of [this.color, this.data]) g.restore();
  }

  text(text: string, size: number, font: string, look: Look) {
    this.apply(look, (g) => drawText(g, text, size, font));
  }

  art(): PartArt {
    const source = (g: CanvasRenderingContext2D) =>
      new CanvasSource({ resource: g.canvas, scaleMode: 'linear', autoGenerateMipmaps: true });
    return { albedo: source(this.color), data: source(this.data) };
  }
}

/** Fonts below 1px are unreliable, so text is drawn at 100px and scaled down. */
function drawText(g: CanvasRenderingContext2D, text: string, size: number, font: string) {
  g.save();
  g.scale(size / 100, size / 100);
  g.font = `${font.replace('%', '100px')}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 0, 0);
  g.restore();
}

export const circle = (x: number, y: number, r: number, path = new Path2D()) => {
  path.moveTo(x + r, y);
  path.arc(x, y, r, 0, TAU);
  return path;
};
export const annulus = (r0: number, r1: number) => circle(0, 0, r0, circle(0, 0, r1));
export const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
  const p = new Path2D();
  p.moveTo(x + r, y);
  p.arcTo(x + w, y, x + w, y + h, r);
  p.arcTo(x + w, y + h, x, y + h, r);
  p.arcTo(x, y + h, x, y, r);
  p.arcTo(x, y, x + w, y, r);
  p.closePath();
  return p;
};

export const SERIF = 'Georgia, "Times New Roman", serif';
export const BRASS = '#c79a4b';
export const STEEL = '#8d949d';

/** Slot positions on the movement, in watch space. Shared with the scene. */
export const BARREL = { x: -0.3, y: 0.02 };
export const GEAR = { x: 0.32, y: 0.02 };
export const SCREWS = [
  { x: 0, y: -0.58 },
  { x: 0.46, y: 0.41 },
  { x: -0.46, y: 0.41 },
] as const;

function drawCaseRing(p: Plate) {
  p.fill(annulus(0.7, 0.86), { color: '#9aa0a8', h: 0.7, metal: 1, lathe: 1 });
  p.line(circle(0, 0, 0.83), 0.022, { color: '#b9bec5', h: 0.95, metal: 1, lathe: 1 });
  p.line(circle(0, 0, 0.745), 0.02, { color: '#b9bec5', h: 0.9, metal: 1, lathe: 1 });
}

export function bakeCaseFront(): PartArt {
  const p = new Plate(1024);
  p.fill(circle(0, 0, 0.72), { color: '#8a6a38', h: 0.2, metal: 1, lathe: 1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    p.fill(circle(Math.cos(a) * 0.6, Math.sin(a) * 0.6, 0.02), { color: '#4a361b', h: 0.05, metal: 1 });
  }
  p.fill(circle(0, 0, 0.045), { color: '#d8dde2', h: 0.8, metal: 1 });
  drawCaseRing(p);
  return p.art();
}

export function bakeMovement(): PartArt {
  const p = new Plate(1024);
  p.fill(circle(0, 0, 0.74), { color: '#a87f3f', h: 0.4, metal: 1 });
  // Perlage: overlapping polished spots.
  for (let y = -0.72; y <= 0.72; y += 0.075) {
    for (let x = -0.72; x <= 0.72; x += 0.075) {
      if (Math.hypot(x, y) > 0.68) continue;
      p.line(circle(x, y, 0.045), 0.006, { color: '#bd9450', h: 0.45, metal: 1 });
    }
  }

  // Upper bridge with parallel stripes.
  const bridge = new Path2D();
  bridge.moveTo(-0.6, -0.27);
  bridge.bezierCurveTo(-0.45, -0.22, -0.2, -0.3, 0, -0.22);
  bridge.bezierCurveTo(0.2, -0.3, 0.45, -0.22, 0.6, -0.27);
  bridge.arc(0, 0, 0.66, Math.atan2(-0.27, 0.6), Math.atan2(-0.27, -0.6), true);
  bridge.closePath();
  p.fill(bridge, { color: STEEL, h: 0.68, metal: 1 });
  for (const g of [p.color, p.data]) {
    g.save();
    g.clip(bridge);
  }
  for (let i = -9; i <= 9; i++) {
    const stripe = new Path2D();
    stripe.moveTo(i * 0.08 - 0.2, 0);
    stripe.lineTo(i * 0.08 + 0.2, -0.75);
    p.line(stripe, 0.034, { color: '#a4abb3', h: 0.71, metal: 1 });
  }
  for (const g of [p.color, p.data]) g.restore();
  p.line(bridge, 0.014, { color: '#c9ced4', h: 0.62, metal: 1 });

  // Jewels in gold settings.
  for (const [x, y] of [[-0.28, -0.42], [0.28, -0.42], [0, -0.33], [0, 0.17]] as const) {
    p.fill(circle(x, y, 0.052), { color: '#dcae55', h: 0.85, metal: 1 });
    p.fill(circle(x, y, 0.032), { color: '#a3122f', h: 0.5 });
    p.fill(circle(x, y, 0.01), { color: '#2a0610', h: 0.2 });
  }

  // Spring barrel and the empty gear seat.
  p.fill(circle(BARREL.x, BARREL.y, 0.25), { color: '#d0a659', h: 0.7, metal: 1 });
  p.fill(circle(BARREL.x, BARREL.y, 0.215), { color: '#3d2c17', h: 0.08, metal: 0.6 });
  p.fill(circle(BARREL.x, BARREL.y, 0.035), { color: '#c9ced4', h: 0.6, metal: 1 });
  p.fill(circle(GEAR.x, GEAR.y, 0.23), { color: '#4d381d', h: 0.12, metal: 0.7 });
  p.fill(circle(GEAR.x, GEAR.y, 0.03), { color: '#c9ced4', h: 0.7, metal: 1 });

  // Compartment; the note and the grating are separate parts.
  p.fill(roundRect(-0.24, 0.33, 0.48, 0.27, 0.04), { color: '#d0a659', h: 0.72, metal: 1 });
  p.fill(roundRect(-0.205, 0.362, 0.41, 0.206, 0.02), { color: '#1d140b', h: 0.05 });
  for (const s of SCREWS) p.fill(circle(s.x, s.y, 0.055), { color: '#241808', h: 0.05, metal: 0.5 });
  drawCaseRing(p);
  return p.art();
}

/** Compartment parts; quad half-size SAFE.half around SAFE in watch space. */
export const SAFE = { x: 0, y: 0.465, half: 0.25 };

export function bakeNote(open: boolean): PartArt {
  const p = new Plate(512);
  const paper = { color: '#f1e3c2', h: 0.5 };
  if (!open) {
    p.at(-0.12, 0, -0.07, () => {
      p.fill(roundRect(-0.6, -0.3, 1.2, 0.6, 0.03), { color: '#e0cda2', h: 0.4 });
      p.fill(roundRect(-0.6, -0.3, 1.2, 0.29, 0.03), { color: '#f5e9ca', h: 0.55 });
      drawBoxSketch(p, 0, 0.13, 0.13);
    });
    return p.art();
  }
  p.fill(roundRect(-0.78, -0.62, 1.56, 1.24, 0.03), paper);
  for (const y of [-0.21, 0.2]) p.fill(roundRect(-0.78, y, 1.56, 0.012, 0.004), { color: '#d3bf92', h: 0.4 });
  const ink = { color: '#4d3826', h: 0.48 };
  words.letter.forEach((line, i) =>
    p.at(0, -0.42 + i * 0.2, 0, () => p.text(line, 0.15, `italic % ${SERIF}`, ink)),
  );
  return p.art();
}

/** Tiny ink drawing of a music box: the hook towards the next item. */
function drawBoxSketch(p: Plate, x: number, y: number, s: number) {
  p.at(x, y, 0, () => {
    const ink = { color: '#5a4632', h: 0.38 };
    p.line(roundRect(-s * 2, -s * 0.6, s * 4, s * 1.5, s * 0.2), 0.018, ink);
    p.line(roundRect(-s * 2, -s * 1, s * 4, s * 0.4, s * 0.15), 0.018, ink);
    p.fill(circle(0, s * 0.1, s * 0.25), ink);
  });
}

export function bakeGrating(): PartArt {
  const p = new Plate(512);
  const frame = roundRect(-0.96, -0.54, 1.92, 1.08, 0.16);
  frame.addPath(roundRect(-0.8, -0.4, 1.6, 0.8, 0.08));
  p.fill(frame, { color: '#d0a659', h: 0.72, metal: 1 });
  for (const x of [-0.46, -0.04, 0.38]) p.fill(roundRect(x - 0.04, -0.44, 0.08, 0.88, 0.02), { color: '#aeb4bb', h: 0.75, metal: 1 });
  p.fill(circle(0.66, 0, 0.2), { color: '#e0b661', h: 0.85, metal: 1 });
  p.fill(circle(0.66, -0.04, 0.056), { color: '#1a1008', h: 0.1 });
  p.fill(roundRect(0.632, -0.04, 0.056, 0.144, 0.016), { color: '#1a1008', h: 0.1 });
  return p.art();
}

export function bakeKey(): PartArt {
  const p = new Plate(256);
  const look = { color: '#d9a94e', h: 0.7, metal: 1 };
  p.line(circle(0, -0.5, 0.26), 0.14, look);
  p.fill(roundRect(-0.07, -0.26, 0.14, 1.08, 0.04), look);
  p.fill(roundRect(0, 0.48, 0.3, 0.1, 0.02), look);
  p.fill(roundRect(0, 0.68, 0.24, 0.1, 0.02), look);
  return p.art();
}

export function bakeScrew(): PartArt {
  const p = new Plate(256);
  p.fill(circle(0, 0, 0.8), { color: '#8fa0b8', h: 0.7, metal: 1, lathe: 1 });
  p.line(circle(0, 0, 0.72), 0.08, { color: '#b7c3d3', h: 0.85, metal: 1, lathe: 1 });
  p.fill(roundRect(-0.72, -0.11, 1.44, 0.22, 0.04), { color: '#1c2430', h: 0.1, metal: 0.5 });
  return p.art();
}

export function bakeGear(teeth: number, color: string, spokes: number): PartArt {
  const p = new Plate(512);
  const outline = new Path2D();
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    const w = TAU / teeth;
    for (const [t, r] of [[0, 0.68], [0.22, 0.8], [0.48, 0.8], [0.7, 0.68]] as const) {
      outline.lineTo(Math.cos(a + w * t) * r, Math.sin(a + w * t) * r);
    }
  }
  outline.closePath();
  // Openings between the spokes.
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * TAU + 0.2;
    const a1 = ((i + 1) / spokes) * TAU - 0.2;
    outline.moveTo(Math.cos(a0) * 0.52, Math.sin(a0) * 0.52);
    outline.arc(0, 0, 0.52, a0, a1);
    outline.arc(0, 0, 0.26, a1 - 0.12, a0 + 0.12, true);
    outline.closePath();
  }
  p.fill(outline, { color, h: 0.6, metal: 1, lathe: 1 });
  p.fill(circle(0, 0, 0.16), { color: '#d9dde2', h: 0.8, metal: 1, lathe: 1 });
  p.fill(circle(0, 0, 0.06), { color: '#1d140b', h: 0.1 });
  return p.art();
}

export function bakeSpring(broken: boolean): PartArt {
  const p = new Plate(512);
  const coil = new Path2D();
  const turns = broken ? 2.6 : 5;
  for (let i = 0; i <= 400; i++) {
    const t = i / 400;
    // The broken one is loose and uneven.
    const r = broken ? 0.16 + 0.62 * t + 0.05 * Math.sin(t * 17) : 0.14 + 0.64 * t;
    const a = t * turns * TAU;
    coil.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  if (broken) coil.lineTo(-0.42, 0.42);
  p.line(coil, broken ? 0.062 : 0.056, { color: broken ? '#7a5038' : '#5d86c9', h: 0.7, metal: 1 });
  if (!broken) p.fill(circle(Math.cos(0) * 0.78, 0, 0.05), { color: '#9fbbe6', h: 0.8, metal: 1 });
  return p.art();
}

export function bakeDial(inscription: string): PartArt {
  const p = new Plate(1024);
  const enamel = p.color.createRadialGradient(0, 0, 0.1, 0, 0, 0.72);
  enamel.addColorStop(0, '#f3ead6');
  enamel.addColorStop(1, '#e2d4b6');
  p.fill(circle(0, 0, 0.71), { color: enamel, h: 0.6 });
  p.line(circle(0, 0, 0.7), 0.018, { color: BRASS, h: 0.8, metal: 1 });
  const ink = { color: '#3b2f28', h: 0.58 };
  p.line(circle(0, 0, 0.655), 0.004, ink);
  p.line(circle(0, 0, 0.625), 0.004, ink);
  for (let i = 0; i < 60; i++) {
    p.at(0, 0, (i / 60) * TAU, () => {
      p.fill(roundRect(i % 5 ? -0.002 : -0.006, -0.655, i % 5 ? 0.004 : 0.012, 0.03, 0.001), ink);
    });
  }
  // Worn, empty grooves of the numerals.
  forEachNumeral((text, x, y, rotation) => {
    p.at(x, y, rotation, () => p.text(text, NUMERAL_SIZE, `700 % ${SERIF}`, { color: '#b3a37f', h: 0.25 }), squeeze(text));
  });
  p.at(0, 0.2, 0, () => p.text(inscription, 0.062, `italic % ${SERIF}`, { color: '#6b5747', h: 0.57 }));
  p.fill(circle(0, 0, 0.035), { color: BRASS, h: 0.8, metal: 1 });
  return p.art();
}

const NUMERAL_SIZE = 0.17;
/** Horizontal squeeze keeps long numerals from touching their neighbours. */
const squeeze = (text: string) => (text.length > 2 ? 0.74 : 0.92);
const NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

function forEachNumeral(draw: (text: string, x: number, y: number, rotation: number) => void) {
  NUMERALS.forEach((text, i) => {
    const a = (i / 12) * TAU;
    draw(text, Math.sin(a) * 0.515, -Math.cos(a) * 0.515, a);
  });
}

/** Grooves of the numerals: the paint only stays inside them. */
export const createNumerals = () =>
  createInk((g) =>
    forEachNumeral((text, x, y, rotation) => {
      g.save();
      g.translate(x, y);
      g.rotate(rotation);
      g.scale(squeeze(text), 1);
      drawText(g, text, NUMERAL_SIZE, `700 % ${SERIF}`);
      g.restore();
    }),
  );

/** Hands point up; their quad half-size is HAND_HALF in watch space. */
export const HAND_HALF = 0.62;

export function bakeHand(kind: 'hour' | 'minute' | 'second'): PartArt {
  const p = new Plate(512);
  const u = 1 / HAND_HALF;
  if (kind === 'second') {
    p.fill(roundRect(-0.005 * u, -0.56 * u, 0.01 * u, 0.7 * u, 0.004), { color: '#b4362a', h: 0.8 });
    p.fill(circle(0, 0, 0.022 * u), { color: '#d9a441', h: 0.9, metal: 1 });
    return p.art();
  }
  const length = (kind === 'hour' ? 0.34 : 0.53) * u;
  const w = (kind === 'hour' ? 0.024 : 0.017) * u;
  const look = { color: '#2f4f8f', h: 0.7, metal: 1 };
  const ringAt = length * 0.68;
  const ringR = (kind === 'hour' ? 0.05 : 0.038) * u;
  const body = new Path2D();
  body.moveTo(-w, 0.05 * u);
  body.lineTo(-w * 0.7, -ringAt);
  body.lineTo(w * 0.7, -ringAt);
  body.lineTo(w, 0.05 * u);
  body.closePath();
  p.fill(body, look);
  const point = new Path2D();
  point.moveTo(-w, -ringAt - ringR * 0.7);
  point.lineTo(0, -length);
  point.lineTo(w, -ringAt - ringR * 0.7);
  point.closePath();
  p.fill(point, look);
  // Breguet-style ring; the hole is punched out of the shaft.
  for (const g of [p.color]) {
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.fill(circle(0, -ringAt, ringR));
    g.restore();
  }
  p.line(circle(0, -ringAt, ringR), w * 0.9, look);
  p.fill(circle(0, 0, 0.042 * u), look);
  return p.art();
}

export function bakeGlass(): PartArt {
  const p = new Plate(512);
  p.fill(circle(0, 0, 0.735), { color: 'rgba(215,232,240,0.07)', h: 0.55 });
  p.line(circle(0, 0, 0.722), 0.022, { color: 'rgba(225,238,245,0.55)', h: 0.8 });
  // Window reflections.
  const glare = new Path2D();
  glare.arc(0, 0, 0.64, Math.PI * 1.06, Math.PI * 1.44);
  glare.arc(0.09, 0.11, 0.63, Math.PI * 1.42, Math.PI * 1.08, true);
  glare.closePath();
  p.fill(glare, { color: 'rgba(255,255,255,0.34)', h: 0.55 });
  const low = new Path2D();
  low.arc(0, 0, 0.65, Math.PI * 0.12, Math.PI * 0.36);
  low.arc(-0.03, -0.04, 0.655, Math.PI * 0.35, Math.PI * 0.13, true);
  low.closePath();
  p.fill(low, { color: 'rgba(255,255,255,0.22)', h: 0.55 });
  return p.art();
}

/** Enamel wash basin; quad half-size BASIN_HALF. */
export const BASIN_HALF = 0.68;

export function bakeBasin(): PartArt {
  const p = new Plate(1024);
  p.fill(circle(0, 0, 0.88), { color: '#dfe6e6', h: 0.8 });
  p.line(circle(0, 0, 0.865), 0.035, { color: '#2f5c86', h: 0.9 });
  const bowl = p.color.createRadialGradient(-0.1, -0.12, 0.1, 0, 0, 0.78);
  bowl.addColorStop(0, '#e9efee');
  bowl.addColorStop(0.75, '#cfd9da');
  bowl.addColorStop(1, '#8fa0a5');
  p.fill(circle(0, 0, 0.78), { color: bowl, h: 0.35 });
  return p.art();
}

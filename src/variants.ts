import type { ItemKind, Work } from './save';
import { createRng } from './textures';

export type Tones = readonly [string, string, string, string];
type Rgb = readonly [number, number, number];

/** Story items always look the same; the ones customers bring differ. */
export const pickVariant = (work: Work, count: number) => (work.client < 0 ? 0 : Math.floor(createRng(work.seed ^ 0x77a1)() * count));

/** Metals for the watch, the music box and the lantern of a customer. */
const METALS: { metal: Rgb; inlay: Rgb }[] = [
  { metal: [0.72, 0.75, 0.8], inlay: [0.12, 0.2, 0.42] },
  { metal: [0.78, 0.42, 0.25], inlay: [0.95, 0.8, 0.5] },
  { metal: [0.8, 0.6, 0.28], inlay: [0.34, 0.06, 0.06] },
  { metal: [0.32, 0.36, 0.44], inlay: [0.85, 0.7, 0.4] },
];
export const metalOf = <T extends { metal: Rgb; inlay: Rgb }>(work: Work, own: T): T => ({ ...own, ...(work.client < 0 ? {} : METALS[pickVariant(work, METALS.length)]) });

/** Colours on offer when the player or the customer chooses one. */
export const PAINTS: Partial<Record<ItemKind, readonly number[]>> = {
  bear: [0xc62f3b, 0x2f6fc4, 0xf0b52e, 0x3f9a62],
  teapot: [0x1c4fa3, 0xa3202c, 0x1f7a4d, 0x6a2f8f],
  vase: [0x1f4fae, 0xb03040, 0x1d7d6a, 0x7a4a1f],
  gramophone: [0xb3202c, 0x1f5a9a, 0x1f7a4d, 0x5a2a7a],
  accordion: [0xe0a830, 0xf0f0e6, 0x1c3f7a, 0x1d6a4a],
  telephone: [0xe0b040, 0xf0e6d0, 0xc8402c, 0x7ab0d8],
  crown: [0x1f4fae, 0xb01f34, 0x178a5c, 0x6a2f8f],
  samovar: [0xb3202c, 0x1f4fae, 0x1f7a4d, 0x23201c],
  order: [0x2358b8, 0xb01f34, 0x178a5c, 0x7a35a8],
};

/** Colour for the shaders, which expect lighter tones to stay rich. */
export const enamel = (hex: number) => [16, 8, 0].map((s) => ((((hex >> s) & 255) / 255) ** 1.4) * 0.9);

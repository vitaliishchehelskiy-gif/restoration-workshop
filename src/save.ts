import { MAX_VOLUME } from './audio';
import { CLIENTS } from './clients';
import type { UpgradeId } from './economy';
import { isPower, type PowerId } from './powers';

/** Long items described in relics.ts. */
export const RELIC_IDS = [
  'gramophone', 'camera', 'horse', 'globe', 'robot', 'violin', 'telescope', 'train', 'crown', 'typewriter',
  'cuckoo', 'umbrella', 'telephone', 'stained', 'accordion', 'samovar', 'ship', 'scales', 'safe', 'carousel',
] as const;
export type RelicId = (typeof RELIC_IDS)[number];
/** The story runs in this order; `secret` is the return to the watch. New items go to the end: saves keep an index. */
export const STORY = ['watch', 'box', 'lantern', 'secret', 'bear', 'radio', 'teapot', 'vase', ...RELIC_IDS] as const;
export type StoryId = (typeof STORY)[number];
export type ItemKind = StoryId | 'order';

/** A customer's order on the board. */
export interface Offer {
  kind: ItemKind;
  seed: number;
  /** Amount of work: 0 quick, 1 medium, 2 large, 3 a whole story item. */
  size: number;
  client: number;
  /** Favourite colour of the customer or -1. */
  wish: number;
  pay: number;
}

/** Everything the player keeps between items. */
export interface Profile {
  coins: number;
  /** Tool levels, 1..3. */
  levels: Record<UpgradeId, number>;
  /** Shelf: story items and forms of the restored orders. */
  collection: string[];
  /** Finished story items: index of the next one in STORY. */
  chapter: number;
  /** All finished items; ads between items depend on it. */
  done: number;
  /** Bought things: `wood1`, `pad3`, `skin2`, `cat`… The first of every kind is free. */
  owned: string[];
  /** What is on the bench right now. */
  pad: number;
  wood: number;
  skin: number;
  props: string[];
  /** Lamps above the shelf, 0..3. */
  lights: number;
  /** Orders finished for every customer. */
  friends: number[];
  board: Offer[];
  /** The end of the story has been announced. */
  finished: boolean;
  /** Volume steps, 0 to MAX_VOLUME. */
  /** Off = the game is silent. Only Playgama has the switch. */
  sound: boolean;
  toolSound: number;
  chimes: number;
  music: number;
  vibration: boolean;
  /** The hand that shows the next move. */
  hints: boolean;
  /** All the dust and sparks; off = only a few. */
  effects: boolean;
  lefty: boolean;
  /** A golden parcel is paid for by an ad but not opened yet. */
  gold: boolean;
  /** Ladder of presents: how many are taken and when the last one was. */
  prize: number;
  prizeAt: number;
  /** An ad can open a story item again once `done` reaches this. */
  adOpenAt: number;
  /** Since when the shelf has been earning. */
  incomeAt: number;
}

/** The item on the bench. */
export interface Work {
  kind: ItemKind;
  seed: number;
  golden: boolean;
  /** Taken from the board: size, customer (-1 = own item), favourite colour and pay. */
  size: number;
  client: number;
  wish: number;
  pay: number;
  /** Colour the player has chosen or -1. */
  choice: number;
  /** Current stage and its own small state, e.g. which screws are out. */
  step: number;
  sub: number[];
  /** Low-resolution mask, only for stages that erase something. */
  mask?: string;
  turbo: boolean;
  /** Power tools borrowed until the item is finished. */
  trial: PowerId[];
  /** Restored and paid for; the finale is on screen. */
  finished: boolean;
  doubled: boolean;
  gift: boolean;
}

export interface SaveData {
  v: 2;
  profile: Profile;
  /** null = the player is in the shop. */
  work: Work | null;
  /** The player is in the shop and the work waits on the bench. */
  shop?: boolean;
  savedAt: number;
}

export const newProfile = (): Profile => ({
  coins: 0,
  levels: { brush: 1, scraper: 1, polish: 1 },
  collection: [],
  chapter: 0,
  done: 0,
  owned: [],
  pad: 0,
  wood: 0,
  skin: 0,
  props: [],
  lights: 0,
  friends: Array(CLIENTS).fill(0),
  board: [],
  finished: false,
  sound: true,
  toolSound: MAX_VOLUME,
  chimes: MAX_VOLUME,
  music: MAX_VOLUME,
  vibration: true,
  hints: true,
  effects: true,
  lefty: false,
  gold: false,
  prize: 0,
  prizeAt: 0,
  adOpenAt: 0,
  incomeAt: Date.now(),
});

export const newWork = (kind: ItemKind, seed: number, golden = false): Work => ({
  kind, seed, golden, size: 0, client: -1, wish: -1, pay: 0, choice: -1, step: 0, sub: [], turbo: false, trial: [], finished: false, doubled: false, gift: false,
});

type Loose = Record<string, unknown>;
const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null;
const int = (v: unknown, min: number, max: number, fallback: number) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? (v as number) : fallback;

const strings = (v: unknown) => (Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string') : []);
const kindOf = (v: unknown) => [...STORY, 'order' as const].find((k) => k === v);
const parseTerms = (d: Loose) => ({
  size: int(d.size, 0, 3, 0),
  client: int(d.client, 0, CLIENTS - 1, -1),
  wish: int(d.wish, 0, 3, -1),
  pay: int(d.pay, 0, 1000, 0),
});

function parseOffer(d: unknown): Offer[] {
  const kind = isObject(d) && kindOf(d.kind);
  if (!kind || !Number.isFinite(d.seed)) return [];
  const terms = parseTerms(d);
  return terms.client < 0 ? [] : [{ kind, seed: d.seed as number, ...terms }];
}

function parseWork(d: unknown): Work | null {
  if (!isObject(d)) return null;
  const kind = kindOf(d.kind);
  const valid =
    kind && Number.isFinite(d.seed) && Number.isInteger(d.step) && (d.step as number) >= 0 && Array.isArray(d.sub) && d.sub.every(Number.isFinite);
  if (!valid) return null;
  return {
    ...newWork(kind, d.seed as number, d.golden === true),
    ...parseTerms(d),
    choice: int(d.choice, 0, 3, -1),
    step: d.step as number,
    sub: d.sub as number[],
    mask: typeof d.mask === 'string' ? d.mask : undefined,
    turbo: d.turbo === true,
    trial: strings(d.trial).filter(isPower),
    finished: d.finished === true,
    doubled: d.doubled === true,
    gift: d.gift === true,
  };
}

/** Version 1 only knew the watch: no coins and no shelf yet. */
function migrate(d: Loose): SaveData | null {
  const work = parseWork({ ...d, kind: d.item });
  if (!work) return null;
  const profile = newProfile();
  if (work.finished) Object.assign(profile, { coins: 100, collection: ['watch'], chapter: 1, done: 1 });
  return { v: 2, profile, work, savedAt: Number(d.savedAt) || Date.now() };
}

/** Returns null for a missing, damaged or incompatible save. */
export function parseSave(text: string): SaveData | null {
  if (!text) return null;
  try {
    const d: unknown = JSON.parse(text);
    if (!isObject(d)) return null;
    if (d.v === 1) return migrate(d);
    if (d.v !== 2 || !isObject(d.profile)) return null;
    const p = d.profile;
    const levels = isObject(p.levels) ? p.levels : {};
    const now = Date.now();
    // Earlier saves only counted the unlocked felts.
    const felts = Array.from({ length: int(p.pads, 1, 5, 1) - 1 }, (_, i) => `pad${i + 1}`);
    const owned = [...new Set([...felts, ...strings(p.owned)])];
    const equipped = (kind: string, v: unknown) => (owned.includes(`${kind}${v}`) ? int(v, 0, 99, 0) : 0);
    const friends = Array.isArray(p.friends) ? p.friends : [];
    return {
      v: 2,
      profile: {
        coins: int(p.coins, 0, 1e9, 0),
        levels: { brush: int(levels.brush, 1, 3, 1), scraper: int(levels.scraper, 1, 3, 1), polish: int(levels.polish, 1, 3, 1) },
        collection: strings(p.collection),
        chapter: int(p.chapter, 0, STORY.length, 0),
        done: int(p.done, 0, 1e9, 0),
        owned,
        pad: equipped('pad', p.pad),
        wood: equipped('wood', p.wood),
        skin: equipped('skin', p.skin),
        props: strings(p.props).filter((id) => owned.includes(id)),
        lights: int(p.lights, 0, 3, 0),
        friends: Array.from({ length: CLIENTS }, (_, i) => int(friends[i], 0, 1e9, 0)),
        board: Array.isArray(p.board) ? p.board.slice(0, 3).flatMap(parseOffer) : [],
        finished: p.finished === true,
        sound: p.sound !== false,
        toolSound: int(p.toolSound, 0, MAX_VOLUME, MAX_VOLUME),
        chimes: int(p.chimes, 0, MAX_VOLUME, MAX_VOLUME),
        music: int(p.music, 0, MAX_VOLUME, MAX_VOLUME),
        vibration: p.vibration !== false,
        hints: p.hints !== false,
        effects: p.effects !== false,
        lefty: p.lefty === true,
        gold: p.gold === true,
        prize: int(p.prize, 0, 5, 0),
        prizeAt: Number.isFinite(p.prizeAt) ? Math.min(now, p.prizeAt as number) : 0,
        adOpenAt: int(p.adOpenAt, 0, 1e9, 0),
        incomeAt: Number.isFinite(p.incomeAt) ? Math.min(now, p.incomeAt as number) : now,
      },
      work: parseWork(d.work),
      shop: d.shop === true,
      savedAt: Number(d.savedAt) || now,
    };
  } catch {
    return null;
  }
}

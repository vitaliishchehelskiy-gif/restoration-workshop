import type { ToolSpec } from './grime';
import { RUST } from './grime';
import { HEARTS } from './clients';
import { RELIC_IDS, STORY, type ItemKind, type Profile, type StoryId, type Work } from './save';
import { isPower, ownsPower, POWER_IDS, POWERS, type PowerId } from './powers';
import { FORMS } from './shapes';
import { TOOLS, type RubId } from './tools';

/** Balance of the shop. All numbers are starting values from the spec. */

export const UPGRADES = ['brush', 'scraper', 'polish'] as const;
export type UpgradeId = (typeof UPGRADES)[number];

const PRICES = [150, 400];
export const MAX_LEVEL = PRICES.length + 1;
const LEVEL_BONUS = 0.25;
const REWARD = 100;
const GOLD_REWARD = 400;
/** Story items after the secret take longer. */
const LONG_REWARD = 250;
const RELIC_REWARD = 350;
/** Opening the story items costs coins: up to the first relic by hand, then a little more every time. Orders stay free, so there is always a way to earn. */
const STORY_PRICES = [0, 50, 80, 60, 100, 200, 220, 240];
const RELIC_PRICE = 250;
const RELIC_PRICE_STEP = 25;
export const storyPrice = (chapter: number) => STORY_PRICES[chapter] ?? RELIC_PRICE + (chapter - STORY_PRICES.length) * RELIC_PRICE_STEP;
/** Finished items between two story items opened by an ad. */
export const AD_OPEN_GAP = 3;
/** An ad helps out only when coins are short, and not often. */
export const adOpens = (p: Profile) => p.coins < storyPrice(p.chapter) && p.done >= p.adOpenAt;
/** Extra share for the customer's favourite colour, and a present for every few orders. */
const TIP = 0.3;
export const FRIEND_GIFT = 150;
/** Coins per hour for every item, by the number of lamps above the shelf. */
export const INCOME_PER_HOUR = [5, 7, 10, 14];
const INCOME_HOURS = 4;
/** Items after this many earn less, so that a full shelf does not replace the work. */
const FULL_INCOME = 14;
const EXTRA_INCOME = 0.4;
/** Seconds between interstitials, and items finished before the first one. */
export const INTERSTITIAL_GAP = 150;
export const INTERSTITIAL_AFTER = 2;

/** After the first items the next story follows at once and for free; the workshop with all its choices comes later. */
const LESSONS = 2;
/** The story item that follows this one without a visit to the workshop, or null. */
export const nextStory = (work: Work, p: Profile): StoryId | null =>
  work.client < 0 && work.kind !== 'order' && p.done <= LESSONS && p.chapter < STORY.length ? STORY[p.chapter] : null;

/** Ladder of presents: the first one is free, the others cost an ad, the last one is a power tool. */
export const PRIZES = [100, 150, 200, 300];
const LAST_PRIZE = 1000;
const PRIZE_REST = 20 * 3_600_000;

/** Coins or a tool behind a step of the ladder. */
export const prizeAt = (profile: Profile, step: number): number | PowerId =>
  PRIZES[step] ?? POWER_IDS.find((id) => !ownsPower(profile.owned, id)) ?? LAST_PRIZE;

/** A finished ladder starts again the next day; an unfinished one waits for the player. */
export function renewPrizes(profile: Profile, now: number) {
  if (profile.prize > PRIZES.length && now - profile.prizeAt > PRIZE_REST) profile.prize = 0;
}

/** @returns coins to pay, 0 when the present was a tool */
export function takePrize(profile: Profile, now: number): number {
  const prize = prizeAt(profile, profile.prize);
  profile.prize++;
  profile.prizeAt = now;
  if (typeof prize === 'number') return prize;
  profile.owned.push(`tool_${prize}`);
  return 0;
}

/** Every place on the shelf. */
export const SHELF = ['watch', 'box', 'lantern', 'bear', 'radio', 'teapot', 'vase', ...RELIC_IDS, ...Object.keys(FORMS)];

export const priceOf = (level: number): number | null => PRICES[level - 1] ?? null;
export const tipped = (work: Work) => work.wish >= 0 && work.wish === work.choice;
export const tipOf = (pay: number) => Math.round(pay * TIP);
export const isRelic = (kind: ItemKind) => (RELIC_IDS as readonly string[]).includes(kind);
export const isLong = (kind: ItemKind) => kind !== 'order' && STORY.indexOf(kind) > STORY.indexOf('secret');
export function rewardOf(work: Work): number {
  const pay = work.golden ? GOLD_REWARD : work.pay || (isRelic(work.kind) ? RELIC_REWARD : isLong(work.kind) ? LONG_REWARD : REWARD);
  return pay + (tipped(work) ? tipOf(pay) : 0);
}

/** The brush and the cloth cover more, the scraper bites faster. */
export function toolSpec(id: RubId | PowerId, profile: Profile, turbo: boolean): ToolSpec {
  if (isPower(id)) return POWERS[id].spec;
  const base = TOOLS[id];
  const level = (UPGRADES as readonly string[]).includes(id) ? profile.levels[id as UpgradeId] : 1;
  const bonus = 1 + LEVEL_BONUS * (level - 1);
  const boosted = turbo && (id === 'brush' || id === 'scraper');
  const speed = (id === 'scraper' ? bonus : 1) * (boosted ? 2 : 1);
  return {
    radius: base.radius * (id === 'scraper' ? 1 : bonus) * (boosted ? 1.3 : 1),
    power: [base.power[0] * speed, base.power[RUST] * speed],
    hardness: base.hardness,
  };
}

/** Coins the shelf has earned by now. */
export function pendingIncome(profile: Profile, now: number): number {
  const hours = Math.max(0, Math.min(INCOME_HOURS, (now - profile.incomeAt) / 3_600_000));
  const count = profile.collection.length;
  const worth = Math.min(count, FULL_INCOME) + Math.max(0, count - FULL_INCOME) * EXTRA_INCOME;
  return Math.floor(hours * INCOME_PER_HOUR[profile.lights] * worth);
}

export function collectIncome(profile: Profile, now: number): number {
  const coins = pendingIncome(profile, now);
  // A few minutes earn less than a coin: keep them on the clock.
  if (coins > 0 || !profile.collection.length) profile.incomeAt = now;
  profile.coins += coins;
  return coins;
}

/** Pay for a restored item and put it on the shelf. Returns all the coins earned. */
export function payFor(work: Work, shelfId: string | null, profile: Profile, now: number): number {
  collectIncome(profile, now);
  let coins = rewardOf(work);
  if (work.client >= 0 && ++profile.friends[work.client] % HEARTS === 0) coins += FRIEND_GIFT;
  profile.coins += coins;
  profile.done++;
  if (shelfId && !profile.collection.includes(shelfId)) profile.collection.push(shelfId);
  if (work.kind !== 'order') profile.chapter = Math.max(profile.chapter, STORY.indexOf(work.kind) + 1);
  return coins;
}

import { CLIENTS } from './clients';
import { isLong, isRelic } from './economy';
import { STORY, type ItemKind, type Offer, type Profile } from './save';
import { PAINTS } from './variants';

/** Order board: long jobs only, as soon as the workshop knows enough items. */

const PLACES = 3;
/** Pay for trinkets by size, for known items and for the longest ones. */
const PAY = [100, 160, 240];
const LONG_PAY = 300;
const RELIC_PAY = 400;
const any = (count: number) => Math.floor(Math.random() * count);

/** Items for long orders: the short first chapter only fills up a small choice. */
function known(profile: Profile): ItemKind[] {
  const all = STORY.slice(0, profile.chapter).filter((k) => k !== 'secret');
  const long = all.filter(isLong);
  return long.length > PLACES ? long : all;
}

function createOffer(profile: Profile, taken: readonly Offer[]): Offer {
  const free = Array.from({ length: CLIENTS }, (_, i) => i).filter((c) => !taken.some((o) => o.client === c));
  const fresh = known(profile).filter((k) => !taken.some((o) => o.kind === k));
  const kind = fresh.length ? fresh[any(fresh.length)] : 'order';
  const size = kind !== 'order' ? 3 : taken.some((o) => o.size === 2) ? 1 : 2;
  const colors = PAINTS[kind]?.length ?? 0;
  const pay = size < 3 ? PAY[size] : isRelic(kind) ? RELIC_PAY : LONG_PAY;
  return { kind, seed: any(1e9), size, client: free[any(free.length)], wish: colors ? any(colors) : -1, pay };
}

/** Put new offers into the empty places; trinkets make way for long jobs. */
export function fillBoard(profile: Profile) {
  if (known(profile).length > PLACES) profile.board = profile.board.filter((o) => o.kind !== 'order');
  while (profile.board.length < PLACES) profile.board.push(createOffer(profile, profile.board));
}

export function takeOffer(profile: Profile, slot: number): Offer {
  const offer = profile.board[slot];
  // The next one brings something else from someone else.
  const others = profile.board.filter((o) => o !== offer);
  profile.board[slot] = createOffer(profile, [...others, offer]);
  return offer;
}

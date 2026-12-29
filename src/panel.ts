import { Container, Graphics, Text } from 'pixi.js';
import { drawClient, drawHeart, HEARTS } from './clients';
import { drawGood, drawLamp, GOODS, isOn, isOwned, LIGHT_PRICES } from './decor';
import { adOpens, FRIEND_GIFT, MAX_LEVEL, priceOf, prizeAt, PRIZES, SHELF, storyPrice, tipOf, UPGRADES } from './economy';
import { ACCENT, coin, DARK, drawArrow, drawBack, drawBoard, drawCheck, drawChest, drawDecor, drawGear, drawGift, drawMedal, drawParcel, drawShelfItem, drawToolbox, adLabel, nextLabel } from './icons';
import { MAX_VOLUME, type SoundGroup } from './audio';
import { words } from './lang';
import { contains, type Layout, type Rect } from './layout';
import { PLAYGAMA, type RewardId } from './platform';
import { drawMess, ownsPower, POWER_IDS, POWERS, type PowerId } from './powers';
import { STORY, type Offer, type Profile, type StoryId, type Work } from './save';
import { ART, DRAW } from './tools';
import { createOrder } from './trinket';
import { PAINTS } from './variants';

/** Rows of the settings: volume steps and switches; each one is a field of the profile. */
export type SettingId = SoundGroup | 'sound' | 'vibration' | 'hints' | 'effects' | 'lefty';

export type ButtonId =
  | 'next' | 'double' | 'gift' | 'ok' | 'doubleIncome'
  | 'story' | 'board' | 'gold' | 'decor' | 'back' | 'settings' | 'theEnd' | 'leave' | 'resume' | 'lights'
  | `set:${SettingId}`
  | 'tools' | 'daily' | 'prize' | `power:${PowerId}`
  | `take:${number}` | `good:${string}`
  | `up:${(typeof UPGRADES)[number]}`;

interface Button {
  id: ButtonId;
  rect: Rect;
  /** Drawn around (0, 0) in units where the button is `100` wide. */
  view: Container;
  frame: Graphics;
  primary: boolean;
  /** Bought and in use. */
  chosen: boolean;
  enabled: boolean;
  scale: number;
}

export type ShopPage = 'main' | 'board' | 'decor' | 'tools' | 'daily';

const GAP = 8;
const label = (text: string, size: number, fill = 0xfff0d2) => {
  const t = new Text({ text, style: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: '700', fontSize: size, fill } });
  t.anchor.set(0.5);
  return t;
};

/** Shrink a text that is wider than its place. */
function fitted(text: Text, width: number) {
  text.scale.set(Math.min(1, width / text.width));
  return text;
}

/** A set of buttons with pointer, keyboard focus and decoration. Rebuilt whenever its data changes. */
export class Panel {
  readonly view = new Container();
  private readonly back = new Container();
  private readonly front = new Container();
  private buttons: Button[] = [];
  private focus = 0;
  private showFocus = false;
  /** Rewarded button waiting for the ad to end. */
  waiting: ButtonId | null = null;

  constructor() {
    this.view.addChild(this.back, this.front);
  }

  get open() { return this.buttons.length > 0; }

  clear() {
    for (const layer of [this.back, this.front]) for (const child of layer.removeChildren()) child.destroy({ children: true });
    this.buttons = [];
  }

  private decorate(...items: Container[]) {
    this.back.addChild(...items);
  }

  private add(id: ButtonId, rect: Rect, icon: Container, opts: { primary?: boolean; chosen?: boolean; enabled?: boolean; ad?: RewardId | false } = {}) {
    const view = new Container();
    const frame = new Graphics();
    view.addChild(frame, icon);
    if (opts.ad) view.addChild(adLabel((rect.h / rect.w) * 50 - 12, opts.ad, icon));
    this.front.addChild(view);
    this.buttons.push({ id, rect, view, frame, primary: !!opts.primary, chosen: !!opts.chosen, enabled: opts.enabled ?? true, scale: 0.8 });
  }

  /** Screen pixels in one game pixel. */
  density = 1;

  /** Texts on scaled buttons get as many pixels as they take on the screen. */
  private sharpen(node: Container, scale: number) {
    const own = scale * Math.abs(node.scale.x);
    if (node instanceof Text) node.resolution = Math.max(1, own);
    else for (const child of node.children) this.sharpen(child, own);
  }

  private begin(focusOn?: ButtonId) {
    // Keep the focus on the same button when the panel is rebuilt.
    const current = this.buttons[this.focus]?.id ?? focusOn;
    this.clear();
    return () => {
      const at = this.buttons.findIndex((b) => b.id === current);
      const fallback = this.buttons.findIndex((b) => b.primary);
      this.focus = Math.max(0, at >= 0 ? at : fallback);
      this.update(0, 0);
      this.sharpen(this.view, this.density);
    };
  }

  // ------------------------------------------------------------ input

  /** @returns the button under the pointer; `enabled` is false when it can not be used now */
  hit(x: number, y: number): { id: ButtonId; enabled: boolean } | null {
    this.showFocus = false;
    const i = this.buttons.findIndex((b) => contains(b.rect, x, y));
    return i < 0 ? null : this.pressed(i);
  }

  confirm() {
    this.showFocus = true;
    return this.buttons[this.focus] ? this.pressed(this.focus) : null;
  }

  private pressed(i: number) {
    const b = this.buttons[i];
    this.focus = i;
    b.scale = 0.82;
    return { id: b.id, enabled: b.enabled && this.waiting !== b.id };
  }

  navigate(dx: number, dy: number) {
    this.showFocus = true;
    const centre = (r: Rect) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
    const from = this.buttons[this.focus];
    if (!from) return;
    const a = centre(from.rect);
    let best = -1;
    let cost = Infinity;
    this.buttons.forEach((b, i) => {
      if (i === this.focus) return;
      const c = centre(b.rect);
      const along = (c.x - a.x) * dx + (c.y - a.y) * dy;
      const aside = Math.abs((c.x - a.x) * dy) + Math.abs((c.y - a.y) * dx);
      if (along > 1 && along + aside * 2 < cost) {
        best = i;
        cost = along + aside * 2;
      }
    });
    if (best >= 0) this.focus = best;
  }

  /** Buttons as rectangles, for automated checks. */
  list() { return this.buttons.map(({ id, rect, enabled }) => ({ id, rect, enabled })); }

  update(dt: number, time: number) {
    this.buttons.forEach((b, i) => {
      const focused = this.showFocus && i === this.focus;
      b.scale += ((b.primary ? 1 + 0.03 * Math.sin(time * 5) : 1) - b.scale) * (1 - Math.exp(-14 * dt));
      const { x, y, w, h } = b.rect;
      const half = (h / w) * 50;
      // Long buttons are scaled up a lot: keep their lines thin.
      const thin = h < w * 0.3 ? 90 / w : 1;
      b.view.position.set(x + w / 2, y + h / 2);
      b.view.scale.set((w / 100) * b.scale);
      b.view.alpha = this.waiting === b.id ? 0.45 + 0.2 * Math.sin(time * 8) : b.enabled ? 1 : 0.55;
      b.frame
        .clear()
        .roundRect(-50, -half, 100, half * 2, Math.min(16, half * 0.55))
        .fill({ color: b.primary ? ACCENT : b.chosen ? 0x6b4a26 : 0x3a2617, alpha: 0.95 })
        .stroke({ width: (focused || b.chosen ? 6 : 2.5) * thin, color: focused ? 0xffffff : b.chosen ? ACCENT : b.primary ? 0xffe2a6 : 0x8a6743, alignment: 1 });
    });
  }

  // ------------------------------------------------------------ finale

  static finaleCount(o: { double: number; gift: boolean }) {
    return 1 + Number(o.double > 0) + Number(o.gift);
  }

  /** "Next" is always there; rewarded offers stand beside it. */
  finale(layout: Layout, offers: { double: number; gift: boolean }, client: { id: number; friend: number; happy: boolean } | null, next: StoryId | null) {
    const end = this.begin('next');
    if (client) this.drawThanks(layout, client);
    const rects = [...layout.toolButtons];
    if (offers.double) {
      const icon = new Container();
      // The exact sum says more than "×2".
      const c = coin(15);
      const sum = label(`+${offers.double}`, 31, ACCENT);
      c.position.set(0, -28);
      sum.position.set(0, 3);
      icon.addChild(c, sum);
      this.add('double', rects.shift()!, icon, { ad: 'double_coins' });
    }
    if (offers.gift) this.add('gift', rects.shift()!, drawGift(), { ad: 'secret_slot' });
    this.add('next', rects.shift()!, next ? nextLabel(next) : drawArrow(), { primary: true });
    end();
  }

  /** The customer is pleased: one more heart, and a present when all are full. */
  private drawThanks({ cx, cy, half }: Layout, { id, friend, happy }: { id: number; friend: number; happy: boolean }) {
    const card = new Container();
    const full = friend % HEARTS || HEARTS;
    card.addChild(new Graphics().roundRect(-40, -44, 80, 92, 16).fill({ color: 0x2a1b12, alpha: 0.94 }).stroke({ width: 2.5, color: happy ? ACCENT : 0x8a6743 }));
    const face = drawClient(id);
    face.scale.set(0.6);
    face.position.set(0, -10);
    card.addChild(face, this.hearts(full, 20, 0, 34));
    if (full === HEARTS) {
      const gift = label(`+${FRIEND_GIFT}`, 19, ACCENT);
      gift.position.set(0, 62);
      card.addChild(gift);
    }
    card.scale.set(Math.max(0.7, (half * 0.5) / 92));
    card.position.set(cx + half * 0.84, cy - half * 0.74);
    this.decorate(card);
  }

  private hearts(full: number, size: number, x: number, y: number) {
    const row = new Container();
    for (let i = 0; i < HEARTS; i++) {
      const heart = drawHeart(size, i < full);
      heart.position.set(x + (i - (HEARTS - 1) / 2) * size * 1.2, y);
      row.addChild(heart);
    }
    return row;
  }

  // ------------------------------------------------------------ income popup

  income(layout: Layout, coins: number, double: boolean) {
    const end = this.begin('ok');
    const { width, height } = layout;
    const w = Math.min(width - GAP * 2, height - GAP * 2, 300);
    const x = (width - w) / 2;
    const y = (height - w * 0.9) / 2;
    const size = Math.max(48, w * 0.3);
    const shade = new Graphics().rect(0, 0, width, height).fill({ color: 0x0c0704, alpha: 0.6 });
    const card = new Graphics().roundRect(x, y, w, w * 0.9, 18).fill(0x2a1b12).stroke({ width: 2, color: 0x8a6743 });
    const c = coin(w * 0.11);
    const text = label(`+${coins}`, w * 0.17, ACCENT);
    c.position.set(x + w * 0.32, y + w * 0.27);
    text.anchor.set(0, 0.5);
    text.position.set(x + w * 0.47, y + w * 0.27);
    this.decorate(shade, card, c, text);
    const by = y + w * 0.9 - size - w * 0.1;
    if (double) {
      this.add('doubleIncome', { x: width / 2 - size - GAP, y: by, w: size, h: size }, label('×2', 40), { ad: 'double_offline' });
      this.add('ok', { x: width / 2 + GAP, y: by, w: size, h: size }, drawCheck(), { primary: true });
    } else {
      this.add('ok', { x: width / 2 - size / 2, y: by, w: size, h: size }, drawCheck(), { primary: true });
    }
    end();
  }

  /** The last story item is done: nothing new is coming but orders. */
  theEnd({ width, height }: Layout) {
    const end = this.begin('ok');
    const w = Math.min(width - GAP * 2, 420);
    const h = Math.min(height - GAP * 2, 300);
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    const medal = drawMedal();
    medal.position.set(width / 2, y + 52);
    const [first, ...rest] = words.theEnd;
    const title = fitted(label(first, 24, ACCENT), w - 24);
    title.position.set(width / 2, y + 118);
    const body = label(rest.join('\n'), 17);
    body.style.align = 'center';
    body.style.lineHeight = 25;
    fitted(body, w - 24).position.set(width / 2, y + 178);
    this.decorate(
      new Graphics().rect(0, 0, width, height).fill({ color: 0x0c0704, alpha: 0.6 }),
      new Graphics().roundRect(x, y, w, h, 18).fill(0x2a1b12).stroke({ width: 2, color: ACCENT }),
      medal,
      title,
      body,
    );
    const bw = Math.min(w - 24, 220);
    this.add('ok', { x: (width - bw) / 2, y: y + h - 64, w: bw, h: 52 }, this.exact(bw, fitted(label(words.resume, 19, DARK), bw - 24)), { primary: true });
    end();
  }

  // ------------------------------------------------------------ settings

  /** Window with switches; during the work it also leads back to the workshop. */
  settings({ width, height }: Layout, profile: Profile, opts: { vibration: boolean; leave: boolean }) {
    const end = this.begin('ok');
    const ids: SettingId[] = [...(PLAYGAMA ? (['sound', 'toolSound', 'chimes', 'music'] as const) : (['toolSound', 'chimes'] as const)), ...(opts.vibration ? (['vibration'] as const) : []), 'hints', 'effects', 'lefty'];
    const columns = height < 500 ? 2 : 1;
    const rows = Math.ceil(ids.length / columns);
    const pad = 12;
    const w = Math.min(width - GAP * 2, columns > 1 ? 560 : 360);
    // The licence of the recorded sounds asks for the names of their authors.
    const credits = PLAYGAMA ? 14 : 0;
    const rowH = Math.min(58, (height - GAP * 2 - pad * 2 - 34 - credits) / (rows + 1) - GAP);
    const h = pad * 2 + 34 + credits + (rows + 1) * (rowH + GAP) - GAP;
    const x = (width - w) / 2;
    const y = (height - h) / 2;
    const title = fitted(label(words.settings, 24, ACCENT), w - pad * 2);
    title.position.set(width / 2, y + pad + 13);
    this.decorate(
      new Graphics().rect(0, 0, width, height).fill({ color: 0x0c0704, alpha: 0.6 }),
      new Graphics().roundRect(x, y, w, h, 18).fill(0x2a1b12).stroke({ width: 2, color: 0x8a6743 }),
      title,
    );
    if (credits) {
      const line = fitted(label('Sounds: Oculus Audio Pack 01, Oculus VR, LLC, CC BY 4.0 (edited)', 12, 0xb79a72), w - pad * 2);
      line.position.set(width / 2, y + h - pad - 2);
      this.decorate(line);
    }
    const cellW = (w - pad * 2 - GAP * (columns - 1)) / columns;
    const top = y + pad + 34;
    ids.forEach((id, i) => {
      const rect = { x: x + pad + (i % columns) * (cellW + GAP), y: top + Math.floor(i / columns) * (rowH + GAP), w: cellW, h: rowH };
      const value = profile[id];
      // Narrow cells have the name above the switch.
      const stacked = cellW < 200;
      const text = label(words[id], stacked ? 15 : 19);
      text.anchor.set(stacked ? 0.5 : 0, 0.5);
      fitted(text, cellW - (stacked ? 14 : 86)).position.set(stacked ? 0 : -cellW / 2 + 16, stacked ? -11 : 0);
      const knob = new Graphics();
      if (typeof value === 'number') {
        for (let n = 0; n < MAX_VOLUME; n++) knob.roundRect(3 + n * 15, 4 - n * 6, 10, 9 + n * 6, 3).fill(n < value ? 0x5f9e50 : 0x140c07).stroke({ width: 1.5, color: 0x8a6743 });
      } else knob.roundRect(0, -13, 46, 26, 13).fill(value ? 0x5f9e50 : 0x140c07).stroke({ width: 1.5, color: 0x8a6743 }).circle(value ? 33 : 13, 0, 10).fill(0xfff0d2);
      knob.scale.set(stacked ? 0.75 : 1);
      knob.position.set(stacked ? -17 : cellW / 2 - 60, stacked ? 10 : 0);
      this.add(`set:${id}`, rect, this.exact(cellW, text, knob));
    });
    const last = { y: top + rows * (rowH + GAP), h: rowH };
    const wide = opts.leave ? (w - pad * 2 - GAP) / 2 : w - pad * 2;
    if (opts.leave) this.add('leave', { x: x + pad, w: wide, ...last }, this.exact(wide, fitted(label(words.leave, 19), wide - 24)));
    this.add('ok', { x: x + w - pad - wide, w: wide, ...last }, this.exact(wide, fitted(label(words.resume, 19, DARK), wide - 24)), { primary: true });
    end();
  }

  /** Content drawn in screen pixels for a button of the given width. */
  private exact(width: number, ...items: Container[]) {
    const view = new Container();
    view.addChild(...items);
    view.scale.set(100 / width);
    return view;
  }

  /** Name of the page between the purse and the button in the corner. */
  private heading(text: string, { width }: Layout) {
    const [left, right] = [172, width - 72];
    if (right - left < 70) return;
    const title = fitted(label(text, 24, ACCENT), right - left);
    // In the middle of the screen when there is room.
    title.position.set(Math.max(left + title.width / 2, Math.min(right - title.width / 2, width / 2)), 33);
    this.decorate(title);
  }

  // ------------------------------------------------------------ shop

  shop(layout: Layout, profile: Profile, page: ShopPage, opts: { ads: boolean; parked: Work | null }) {
    if (page === 'board') this.board(layout, profile);
    else if (page === 'decor') this.decor(layout, profile);
    else if (page === 'tools') this.powers(layout, profile);
    else if (page === 'daily') this.prizes(layout, profile, opts.ads);
    else this.workshop(layout, profile, opts);
    this.heading(words.pages[page], layout);
  }

  /** Common part of the inner pages: the shade, the way back and the space that is left. */
  private subpage({ width, height }: Layout, shade: number): Rect {
    const margin = Math.max(GAP, Math.min(width, height) * 0.03);
    this.decorate(new Graphics().rect(0, 0, width, height).fill({ color: 0x140c07, alpha: shade }));
    this.add('back', { x: width - margin - 48, y: margin, w: 48, h: 48 }, drawBack(), { primary: true });
    const top = 56 + margin;
    return { x: margin, y: top, w: width - margin * 2, h: height - top - margin };
  }

  /** Three offers side by side or one under another. */
  private board(layout: Layout, profile: Profile) {
    const end = this.begin();
    const area = this.subpage(layout, 0.72);
    const n = profile.board.length;
    const tall = Math.min((area.w - GAP * (n - 1)) / n, area.h / 1.5, 260);
    const wide = Math.min(area.w, ((area.h - GAP * (n - 1)) / n) / 0.36, 520);
    // Compare the size of the pictures in both arrangements.
    const across = tall >= wide * 0.42;
    const [w, h] = across ? [tall, tall * 1.5] : [wide, wide * 0.36];
    const gap = Math.min(GAP * 3, across ? (area.w - w * n) / (n - 1) : (area.h - h * n) / (n - 1));
    const total = (across ? w : h) * n + gap * (n - 1);
    profile.board.forEach((offer, i) => {
      const rect = across
        ? { x: area.x + (area.w - total) / 2 + i * (w + gap), y: area.y + (area.h - h) / 2, w, h }
        : { x: area.x + (area.w - w) / 2, y: area.y + (area.h - total) / 2 + i * (h + gap), w, h };
      this.add(`take:${i}`, rect, this.card(offer, profile, across));
    });
    end();
  }

  private card(offer: Offer, profile: Profile, tall: boolean) {
    const card = new Container();
    const at = (view: Container, x: number, y: number, scale = 1) => {
      view.position.set(x, y);
      view.scale.set(scale);
      card.addChild(view);
    };
    const id = offer.kind === 'order' ? createOrder(offer.seed, false, offer.size).form : offer.kind;
    const k = tall ? 1 : 0.62;
    const [fx, fy, ix, iy, px, py] = tall ? [-22, -46, 0, 6, 0, 60] : [-36, -4, -7, -3, 27, 6];
    const face = new Graphics().circle(0, 0, 50).fill(0x5a3a22);
    at(face, fx, fy, 0.42 * k + 0.03);
    at(drawClient(offer.client), fx, fy, 0.36 * k + 0.03);
    at(this.hearts(profile.friends[offer.client] % HEARTS, tall ? 12 : 7, 0, 0), tall ? 24 : fx, tall ? -56 : 13);
    at(drawShelfItem(id, true), ix, iy, tall ? 0.52 : 0.27);
    // Little hammers would be hard to read: pips show the amount of work.
    const pips = new Graphics();
    for (let i = 0; i < 4; i++) pips.circle((i - 1.5) * 10, 0, 3.8).fill(i <= offer.size ? ACCENT : 0x140c07).stroke({ width: 1.2, color: 0x8a6743 });
    at(pips, ix, tall ? 41 : 13.5, tall ? 1 : 0.55);
    const c = coin(9);
    const pay = label(String(offer.pay), 21);
    const line = new Container();
    c.position.set(-22, 0);
    pay.position.set(8, 0);
    line.addChild(c, pay);
    at(line, px, offer.wish < 0 ? (tall ? py : 0) : tall ? py - 2 : -7, tall ? 1 : 0.62);
    if (offer.wish >= 0) {
      // The favourite colour and what it adds.
      const wish = new Container();
      const swatch = new Graphics().circle(-20, 0, 9).fill(PAINTS[offer.kind]![offer.wish]).stroke({ width: 2, color: 0xfff6e0 });
      const tip = label(`+${tipOf(offer.pay)}`, 17, ACCENT);
      tip.position.set(8, 0);
      wish.addChild(swatch, tip);
      if (tall) at(wish, 24, -36, 0.8);
      else at(wish, px, 7, 0.62);
    }
    return card;
  }

  /** Everything coins can buy for the look of the workshop. */
  private decor(layout: Layout, profile: Profile) {
    const end = this.begin();
    const area = this.subpage(layout, 0.42);
    const cell = this.grid(area, GOODS.length + 1, 104);
    const lamp = LIGHT_PRICES[profile.lights] ?? null;
    this.add('lights', cell(0), this.priced(drawLamp(profile.lights), lamp), { enabled: lamp !== null && profile.coins >= lamp, chosen: lamp === null });
    GOODS.forEach((good, i) => {
      const owned = isOwned(profile, good);
      this.add(`good:${good.id}`, cell(i + 1), this.priced(drawGood(good), owned ? null : good.price), { enabled: owned || profile.coins >= good.price, chosen: isOn(profile, good) });
    });
    end();
  }

  /** Power tools; the dots show what each of them removes. */
  private powers(layout: Layout, profile: Profile) {
    const end = this.begin();
    const cell = this.grid(this.subpage(layout, 0.6), POWER_IDS.length, 170);
    POWER_IDS.forEach((id, i) => {
      const { price } = POWERS[id];
      const owned = ownsPower(profile.owned, id);
      const tool = DRAW[id]();
      tool.scale.set(0.78);
      tool.position.set(-20, -20);
      const icon = this.priced(tool, owned ? null : price);
      const mess = drawMess(id);
      mess.position.set(38, -38);
      icon.addChild(mess);
      this.add(`power:${id}`, cell(i), icon, { enabled: owned || profile.coins >= price, chosen: owned });
    });
    end();
  }

  /** Ladder of presents: everything that lies ahead is visible from the start. */
  private prizes(layout: Layout, profile: Profile, ads: boolean) {
    const end = this.begin('prize');
    const area = this.subpage(layout, 0.72);
    const count = PRIZES.length + 1;
    const cell = this.grid(area, count, 150);
    for (let i = 0; i < count; i++) {
      const taken = i < profile.prize;
      const current = i === profile.prize;
      const prize = prizeAt(profile, i);
      const icon = new Container();
      if (taken) {
        const chest = drawChest(true);
        chest.scale.set(0.7);
        icon.addChild(chest);
      } else if (typeof prize === 'number') {
        const c = coin(17 + i * 1.5);
        c.position.set(0, -20);
        const sum = label(`+${prize}`, 30, current ? DARK : ACCENT);
        sum.position.set(0, 14);
        icon.addChild(c, sum);
      } else {
        const tool = DRAW[prize]();
        tool.scale.set(0.8);
        tool.position.set(-22, -30);
        icon.addChild(tool);
      }
      const rect = cell(i);
      if (current && (i === 0 || ads)) this.add('prize', rect, icon, { primary: true, ad: i > 0 && 'daily_gift' });
      else {
        // Not a button: a picture of what comes later or is already taken.
        const { x, y, w } = rect;
        const view = new Container();
        view.addChild(new Graphics().roundRect(-50, -50, 100, 100, 16).fill({ color: 0x2a1b12, alpha: 0.95 }).stroke({ width: 2.5, color: 0x8a6743, alignment: 1 }), icon);
        view.scale.set(w / 100);
        view.position.set(x + w / 2, y + w / 2);
        view.alpha = taken ? 0.5 : 0.9;
        this.decorate(view);
      }
    }
    end();
  }

  /** Square cells, as large as the area allows. */
  private grid(area: Rect, count: number, limit: number) {
    let columns = 1;
    let size = 0;
    for (let n = Math.min(3, count); n <= count; n++) {
      const rows = Math.ceil(count / n);
      const s = Math.min((area.w - GAP * (n - 1)) / n, (area.h - GAP * (rows - 1)) / rows, limit);
      if (s > size + 0.5) [size, columns] = [s, n];
    }
    const rows = Math.ceil(count / columns);
    const x0 = area.x + (area.w - columns * size - (columns - 1) * GAP) / 2;
    const y0 = area.y + (area.h - rows * size - (rows - 1) * GAP) / 2;
    return (i: number): Rect => ({ x: x0 + (i % columns) * (size + GAP), y: y0 + Math.floor(i / columns) * (size + GAP), w: size, h: size });
  }

  /** Picture with a price below it. */
  private priced(art: Container, price: number | null): Container {
    const icon = new Container();
    icon.addChild(art);
    if (price === null) return icon;
    art.scale.set(art.scale.x * 0.82);
    art.position.y -= 11;
    const text = label(String(price), 27);
    const c = coin(11);
    const w = text.width + 28;
    c.position.set(-w / 2 + 11, 35);
    text.position.set(14, 36);
    icon.addChild(new Graphics().roundRect(-w / 2 - 4, 20, w + 8, 29, 9).fill({ color: 0x1c110a, alpha: 0.85 }), c, text);
    return icon;
  }

  private workshop(layout: Layout, profile: Profile, opts: { ads: boolean; parked: Work | null }) {
    const end = this.begin();
    const { width, height } = layout;
    const margin = Math.max(GAP, Math.min(width, height) * 0.03);
    this.decorate(new Graphics().rect(0, 0, width, height).fill({ color: 0x140c07, alpha: 0.72 }));

    const parcels: ButtonId[] = [];
    if (opts.parked) parcels.push('resume');
    else {
      // One item at a time: nothing new while another one waits on the bench.
      parcels.push(profile.chapter < STORY.length ? 'story' : 'theEnd');
      parcels.push('board');
      if (opts.ads || profile.gold) parcels.push('gold');
    }
    parcels.push('daily');
    parcels.push('decor');

    const top = 56 + margin;
    const areaH = height - top - margin;
    const areaW = width - margin * 2;
    const gap = Math.max(GAP * 2, margin);
    // Every arrangement in units: width of the shelf and size of the whole shop.
    const shelfH = (shelfW: number, columns: number) => (shelfW * Math.ceil(SHELF.length / columns)) / columns;
    const arrangements = [
      ...[7, 9, 12].map((columns) => ({ kind: 'stack', columns, shelfW: 5, w: 5, h: shelfH(5, columns) + 3.4, gapsW: 0, gapsH: 2 })),
      ...[12, 17].map((columns) => ({ kind: 'rows', columns, shelfW: 10, w: 10, h: shelfH(10, columns) + 1.9, gapsW: 0, gapsH: 1 })),
      { kind: 'line', columns: 9, shelfW: 4.2, w: 13, h: 2, gapsW: 2, gapsH: 0 },
    ].map((a) => ({ ...a, unit: Math.min((areaW - gap * a.gapsW) / a.w, (areaH - gap * a.gapsH) / a.h, 130) }));
    // Large buttons first, then large places on the shelf.
    const score = (a: (typeof arrangements)[number]) => a.unit * (1 + (0.6 * a.shelfW) / a.columns);
    const { kind, columns, shelfW, unit, ...size } = arrangements
      // Side by side only while every button keeps its smallest size.
      .filter((a) => a.kind === 'stack' || a.unit >= (a.kind === 'rows' ? 51 : 59))
      .reduce((a, b) => (score(b) > score(a) ? b : a));
    const w = size.w * unit + gap * size.gapsW;
    const h = size.h * unit + gap * size.gapsH;
    const x0 = (width - w) / 2;
    // Spare height spreads between the rows.
    const air = size.gapsH ? Math.min(unit * 0.8, (areaH - h) / (size.gapsH + 1)) : 0;
    const y0 = top + (areaH - h - air * size.gapsH) / 2;
    const shelf: Rect = { x: x0, y: y0, w: unit * shelfW, h: (unit * shelfW * Math.ceil(SHELF.length / columns)) / columns };
    let tools: Rect;
    let boxes: Rect;
    if (kind === 'stack') {
      tools = { x: x0, y: y0 + shelf.h + gap + air, w, h: unit * 1.7 };
      const wide = Math.max(w, Math.min(areaW, 48 * parcels.length + GAP * (parcels.length - 1)));
      boxes = { x: (width - wide) / 2, y: tools.y + tools.h + gap + air, w: wide, h: unit * 1.7 };
    } else if (kind === 'rows') {
      const y = y0 + shelf.h + gap + air;
      tools = { x: x0, y, w: unit * 4.3, h: unit * 1.9 };
      boxes = { x: x0 + unit * 4.6, y, w: unit * 5.4, h: unit * 1.9 };
    } else {
      shelf.y += (unit * 2 - shelf.h) / 2;
      tools = { x: x0 + shelf.w + gap, y: y0, w: unit * 3.7, h: unit * 2 };
      boxes = { x: tools.x + tools.w + gap, y: y0, w: unit * 5.1, h: unit * 2 };
    }

    this.drawShelf(shelf, columns, profile);
    const row = (r: Rect, count: number, ratio: number) => {
      const w = Math.min((r.w - GAP * (count - 1)) / count, r.h / ratio);
      const x = r.x + (r.w - w * count - GAP * (count - 1)) / 2;
      return Array.from({ length: count }, (_, i): Rect => ({ x: x + i * (w + GAP), y: r.y + (r.h - w * ratio) / 2, w, h: w * ratio }));
    };
    const cards = row(tools, UPGRADES.length + 1, 1.3);
    const box = drawToolbox();
    box.scale.set(0.95);
    this.add('tools', cards[UPGRADES.length], box);
    UPGRADES.forEach((id, i) => {
      const rect = cards[i];
      const level = profile.levels[id];
      const price = priceOf(level);
      const icon = new Container();
      const tool = DRAW[id]();
      tool.scale.set(0.72);
      tool.position.set(id === 'polish' ? 0 : -20, id === 'polish' ? -24 : -44);
      icon.addChild(tool);
      const pips = new Graphics();
      for (let n = 0; n < MAX_LEVEL; n++) pips.circle(-20 + n * 20, 16, 6.5).fill(n < level ? ACCENT : 0x140c07).stroke({ width: 2, color: 0x8a6743 });
      icon.addChild(pips);
      if (price !== null) {
        const c = coin(11);
        const text = label(String(price), 25);
        c.position.set(-24, 45);
        text.position.set(12, 45);
        icon.addChild(c, text);
      } else {
        const mark = new Graphics().moveTo(-11, 45).lineTo(-3, 53).lineTo(13, 36).stroke({ width: 6, color: ACCENT, cap: 'round', join: 'round' });
        icon.addChild(mark);
      }
      this.add(`up:${id}`, rect, icon, { enabled: price !== null && profile.coins >= price });
    });
    // On the narrowest screens four parcels stand two by two.
    const narrow = parcels.length > 3 && (boxes.w - GAP * (parcels.length - 1)) / parcels.length < 48;
    const half = Math.ceil(parcels.length / 2);
    // Without coins for the story the board is the way to earn them.
    const price = storyPrice(profile.chapter);
    const affordable = parcels[0] === 'story' && profile.coins >= price;
    const adOpen = opts.ads && parcels[0] === 'story' && adOpens(profile);
    const lines = narrow ? [row({ ...boxes, h: 60 }, half, 1), row({ ...boxes, y: boxes.y + 60 + GAP, h: 60 }, parcels.length - half, 1)].flat() : row(boxes, parcels.length, 1);
    lines.forEach((rect, i) => {
      const id = parcels[i];
      const icon = id === 'board' ? drawBoard() : id === 'decor' ? drawDecor() : id === 'daily' ? drawChest(profile.prize <= PRIZES.length) : id === 'theEnd' ? drawMedal() : id === 'resume' ? this.bench(opts.parked!) : drawParcel(id === 'gold');
      const badge = new Container();
      icon.scale.set(0.82);
      badge.addChild(icon);
      if (id === 'story') {
        // The story parcel carries the silhouette of what comes next.
        const next = STORY[profile.chapter];
        const tag = new Graphics().circle(24, 22, 23).fill(0xfff0d2).stroke({ width: 3, color: 0x3a2413 });
        const mark = drawShelfItem(next === 'secret' ? 'watch' : next, next === 'secret');
        mark.scale.set(0.34);
        mark.position.set(24, 22);
        badge.addChild(tag, mark);
      }
      // The free present of the day is waiting.
      if (id === 'daily' && profile.prize === 0) badge.addChild(new Graphics().circle(36, -36, 11).fill(0xe2483d).stroke({ width: 3, color: 0xfff0d2 }));
      this.add(id, rect, id === 'story' && !adOpen ? this.priced(badge, price) : badge, { primary: id === 'resume' || id === (affordable ? 'story' : 'board'), enabled: id !== 'story' || affordable || adOpen, ad: id === 'story' ? adOpen && 'open_level' : id === 'gold' && !profile.gold && 'gold_box' });
    });

    // Small switches in the upper right corner.
    let right = width - margin;
    const small = (id: ButtonId, icon: Container) => {
      right -= 48;
      this.add(id, { x: right, y: margin, w: 48, h: 48 }, icon);
      right -= GAP;
    };
    small('settings', drawGear());
    end();
  }

  /** The unfinished item with a sign to go on. */
  private bench({ kind, seed, golden, size }: Work) {
    const view = new Container();
    const mark = drawShelfItem(kind === 'order' ? createOrder(seed, golden, size).form : kind === 'secret' ? 'watch' : kind, true);
    mark.scale.set(0.85);
    mark.position.set(-6, -6);
    view.addChild(mark, new Graphics().circle(30, 28, 19).fill(DARK).stroke({ width: 3, color: 0xfff0d2 }).poly([24, 18, 40, 28, 24, 38]).fill(0xfff0d2));
    return view;
  }

  private drawShelf(r: Rect, columns: number, profile: Profile) {
    const cell = r.w / columns;
    const wood = new Graphics();
    SHELF.forEach((id, i) => {
      const cx = r.x + (i % columns) * cell + cell / 2;
      const cy = r.y + Math.floor(i / columns) * cell + cell / 2;
      const icon = drawShelfItem(id, profile.collection.includes(id));
      icon.scale.set((cell * 0.72) / ART);
      icon.position.set(cx, cy - cell * 0.03);
      this.decorate(icon);
    });
    for (let y = r.y + cell; y < r.y + r.h + 1; y += cell) {
      wood.roundRect(r.x - 4, y - cell * 0.12, r.w + 8, Math.max(4, cell * 0.09), 3).fill(0x8a5428);
      wood.roundRect(r.x - 4, y - cell * 0.12, r.w + 8, Math.max(1.5, cell * 0.025), 2).fill(0xb87a42);
    }
    // Lamps above the shelf raise its income.
    const lamps = new Graphics();
    for (let i = 0; i < profile.lights; i++) {
      const x = r.x + (r.w * (i + 0.5)) / profile.lights;
      const s = r.w * 0.012 + 1.5;
      lamps.poly([x - s, r.y - 2, x + s, r.y - 2, x + r.w * 0.16, r.y + r.h, x - r.w * 0.16, r.y + r.h]).fill({ color: 0xffd98a, alpha: 0.13 });
      lamps.poly([x - s, r.y - s * 2.4, x + s, r.y - s * 2.4, x + s * 2.2, r.y, x - s * 2.2, r.y]).fill(0xe0a83c);
    }
    this.back.addChildAt(wood, 1);
    this.back.addChildAt(lamps, 1);
  }
}

/** Coin counter in the corner; the number runs up to the real amount. */
export class Purse {
  readonly view = new Container();
  private readonly amount = label('0', 26);
  private readonly gain = label('', 24, ACCENT);
  private readonly plate = new Graphics();
  private shown = 0;
  private printed = '';
  private gainFor = 0;

  constructor() {
    const c = coin(15);
    c.position.set(24, 24);
    this.amount.anchor.set(0, 0.5);
    this.amount.position.set(46, 25);
    this.gain.anchor.set(0, 0.5);
    this.view.addChild(this.plate, c, this.amount, this.gain);
  }

  /** Jump to a value without counting. */
  reset(coins: number) { this.shown = coins; }

  earn(coins: number) {
    this.gain.text = `+${coins}`;
    this.gainFor = 2;
  }

  update(dt: number, coins: number, visible: boolean) {
    this.view.alpha += ((visible ? 1 : 0) - this.view.alpha) * (1 - Math.exp(-8 * dt));
    this.view.visible = this.view.alpha > 0.02;
    const left = coins - this.shown;
    this.shown = Math.abs(left) < 1 ? coins : this.shown + left * (1 - Math.exp(-5 * dt));
    const text = String(Math.round(this.shown));
    if (text !== this.printed) {
      this.printed = this.amount.text = text;
      this.plate.clear().roundRect(0, 0, 60 + this.amount.width, 48, 24).fill({ color: 0x2a1b12, alpha: 0.92 }).stroke({ width: 1.5, color: 0x8a6743 });
    }
    this.gainFor = Math.max(0, this.gainFor - dt);
    this.gain.visible = this.gainFor > 0;
    this.gain.alpha = Math.min(1, this.gainFor * 2);
    this.gain.position.set(46, 64 + (this.gainFor - 2) * 6);
  }
}

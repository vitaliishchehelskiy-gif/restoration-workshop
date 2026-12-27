import { Container, Graphics, Text } from 'pixi.js';
import type { Layout, Rect } from './layout';
import { ACCENT, adLabel, drawBolt, drawGear, drawWand } from './icons';
import { words } from './lang';
import type { PowerId } from './powers';
import { ART, DRAW, type ToolId } from './tools';

/** What an ad can add to the tray. */
export type TrayOffer = PowerId | 'turbo';

interface Button { view: Container; plate: Graphics; rect: Rect; scale: number }

export interface UiState {
  view: { cx: number; cy: number; half: number };
  /** Index of the current stage; equals stepCount when the item is finished. */
  step: number;
  stepCount: number;
  progress: number;
  tool: number;
  pulse: number;
  showTools: boolean;
  /** The rewarded tool stands at the end of the tray. */
  showOffer: boolean;
  /** The master can finish this stage for an ad. */
  showHelp: boolean;
  /** Name of the item; empty hides the caption and the gear. */
  name: string;
  /** Turbo is on: tools are outlined in blue. */
  turbo: boolean;
}

/** Text-free HUD of the bench: tool tray, stage ring and the hint hand. */
export class Ui {
  readonly view = new Container();
  readonly hand = new Graphics();
  private readonly ring = new Graphics();
  private readonly tray = new Container();
  private tools: Button[] = [];
  private offer: Button | null = null;
  private readonly wand = drawWand();
  private readonly help: Button;
  private readonly gear: Button;
  private readonly caption = new Text({ text: '', style: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: '700', fontSize: 19, lineHeight: 24, fill: 0xfff0d2, dropShadow: { color: 0x000000, alpha: 0.7, blur: 3, distance: 1 } } });
  /** Free width beside the gear, 0 = no place for the caption. */
  private room = 0;
  private captionAt = { x: 0, y: 0, end: false };
  private ids: readonly ToolId[] = [];
  private offered: TrayOffer | null = null;
  private toolsShown = 0;
  private helpShown = 0;

  constructor() {
    this.help = this.createOffer(this.wand);
    this.drawHand();
    this.gear = this.createButton();
    this.gear.view.addChild(drawGear());
    this.gear.plate.roundRect(-50, -50, 100, 100, 22).fill({ color: 0x2a1b12, alpha: 0.85 }).stroke({ width: 2.5, color: 0x8a6743, alignment: 1 });
    this.view.addChild(this.ring, this.tray, this.help.view, this.caption, this.gear.view, this.hand);
  }

  /** Again after the player has changed the handles. */
  drawTools() {
    for (const child of this.tray.removeChildren()) child.destroy({ children: true });
    const icon = (id: ToolId) => {
      const g = DRAW[id]();
      g.scale.set(0.95);
      g.position.set(-24, -24);
      return g;
    };
    const rects = [...this.tools, ...(this.offer ? [this.offer] : [])].map((b) => b.rect);
    this.tools = this.ids.map((id) => {
      const button = this.createButton();
      button.view.addChild(icon(id));
      return button;
    });
    const offered = this.offered;
    const picture = offered && (offered === 'turbo' ? drawBolt(new Graphics()) : icon(offered));
    this.offer = picture && this.createOffer(picture);
    if (picture) this.offer?.view.addChild(adLabel(38, offered === 'turbo' ? 'turbo_brush' : 'power_tool', picture));
    const all = [...this.tools, ...(this.offer ? [this.offer] : [])];
    all.forEach((b, i) => {
      if (rects[i]) b.rect = rects[i];
      this.tray.addChild(b.view);
    });
  }

  /** Tools of the current stage; an empty tray keeps the old picture while it fades out. */
  setTray(ids: readonly ToolId[], offered: TrayOffer | null) {
    if (!ids.length || (ids.join() === this.ids.join() && offered === this.offered)) return;
    this.ids = [...ids];
    this.offered = offered;
    this.drawTools();
  }

  /** Add the words; the language is known only after the first frame. */
  localize() {
    this.help.view.addChild(adLabel(38, 'master_help', this.wand));
  }

  private createOffer(icon: Graphics): Button {
    const button = this.createButton();
    button.view.addChild(icon);
    button.plate.roundRect(-50, -50, 100, 100, 22).fill({ color: 0x4a2f16, alpha: 0.95 }).stroke({ width: 4, color: ACCENT, alignment: 1 });
    return button;
  }

  private createButton(): Button {
    const view = new Container();
    const plate = new Graphics();
    view.addChild(plate);
    return { view, plate, rect: { x: 0, y: 0, w: 1, h: 1 }, scale: 1 };
  }

  /** Pointing hand; the fingertip is at (0, 0). */
  private drawHand() {
    const outline = { width: 3.5, color: 0x3a2413, join: 'round' as const };
    this.hand
      .roundRect(-14, 18, 14, 22, 7).fill(0xfff4e2).stroke(outline)
      .roundRect(-5, -1, 11, 40, 5.5).fill(0xfff4e2).stroke(outline)
      .roundRect(-7, 20, 34, 30, 11).fill(0xfff4e2).stroke(outline)
      .roundRect(-3.2, 3, 7.4, 32, 3.7).fill(0xfff4e2)
      .moveTo(10, 23).lineTo(10, 31).moveTo(18, 24).lineTo(18, 31)
      .stroke({ width: 2.5, color: 0x3a2413, cap: 'round' });
    this.hand.rotation = -0.35;
    this.hand.alpha = 0;
  }

  /** Place of the settings button, away from the tools. */
  get gearRect() { return this.gear.rect; }

  /** The gear takes the corner opposite the tools, the caption the free space next to the pad. */
  private placeCorner({ width, height, cx, cy, half }: Layout, lefty: boolean) {
    const landscape = width > height;
    const right = !landscape || lefty;
    this.gear.rect = { x: right ? width - 56 : 8, y: 8, w: 48, h: 48 };
    const edge = half * 1.08;
    if (landscape) {
      const side = right ? width - cx - edge : cx - edge;
      this.room = side >= 96 ? side - 20 : 0;
      this.captionAt = { x: right ? width - 10 : 10, y: 66, end: right };
    } else {
      this.room = cy - edge >= 58 ? width - 80 : 0;
      this.captionAt = { x: 12, y: 8, end: false };
    }
    this.caption.style.wordWrap = landscape;
    this.caption.style.wordWrapWidth = Math.max(1, this.room);
    this.caption.style.align = right && landscape ? 'right' : 'left';
  }

  private showCaption({ name, step, stepCount }: UiState) {
    this.caption.visible = !!name && this.room > 0 && step < stepCount;
    if (!this.caption.visible) return;
    const text = `${name}\n${words.stage} ${step + 1} / ${stepCount}`;
    if (this.caption.text !== text) this.caption.text = text;
    this.caption.scale.set(1);
    this.caption.scale.set(Math.min(1, this.room / this.caption.width));
    this.caption.position.set(this.captionAt.x - (this.captionAt.end ? this.caption.width : 0), this.captionAt.y);
  }

  resize(layout: Layout, lefty: boolean) {
    this.placeCorner(layout, lefty);
    // Without buttons in the layout the old rectangles stay, so buttons can fade out in place.
    const { toolButtons } = layout;
    if (toolButtons.length === 1) this.help.rect = toolButtons[0];
    else if (toolButtons.length === this.tools.length + Number(!!this.offer)) {
      this.tools.forEach((b, i) => { b.rect = toolButtons[i]; });
      if (this.offer) this.offer.rect = toolButtons[this.tools.length];
    }
    this.hand.scale.set((Math.max(layout.half, 110) * 0.8) / ART);
  }

  update(dt: number, time: number, state: UiState) {
    const ease = 1 - Math.exp(-14 * dt);
    const fade = 1 - Math.exp(-8 * dt);
    this.helpShown += ((state.showHelp ? 1 : 0) - this.helpShown) * fade;
    const accent = state.turbo ? 0x7fd4ff : ACCENT;
    this.toolsShown += ((state.showTools ? 1 : 0) - this.toolsShown) * fade;

    this.tools.forEach((button, i) => {
      const selected = i === state.tool;
      const wave = i === state.pulse ? 0.5 + 0.5 * Math.sin(time * 7) : 0;
      button.scale += ((selected ? 1 : 0.88) + wave * 0.1 - button.scale) * ease;
      this.placeButton(button, button.scale * this.toolsShown, this.toolsShown);
      if (!button.view.visible) return;
      button.plate
        .clear()
        .roundRect(-50, -50, 100, 100, 22)
        .fill({ color: selected ? 0x5a3a22 : 0x2a1b12, alpha: 0.92 })
        .stroke({ width: selected || wave ? 5 : 2.5, color: selected || wave ? accent : 0x7a5a3c, alignment: 1 });
    });
    // Offers breathe a little, so they are noticed without covering anything.
    const breath = 0.9 + 0.05 * Math.sin(time * 4);
    if (this.offer) this.placeButton(this.offer, this.toolsShown * breath, state.showTools && !state.showOffer ? 0 : this.toolsShown);
    this.placeButton(this.help, this.helpShown * breath, this.helpShown);
    this.placeButton(this.gear, 1, state.name ? 1 : 0);
    this.showCaption(state);
    this.drawRing(state);
  }

  /** The ring is a clock face: one segment per stage. */
  private drawRing({ view, step, stepCount, progress }: UiState) {
    const r = view.half * 1.055;
    const width = Math.max(3, view.half * 0.024);
    const span = (Math.PI * 2) / stepCount;
    const gap = 0.035;
    const arc = (i: number, share: number) => {
      const a0 = -Math.PI / 2 + i * span + gap;
      const a1 = a0 + (span - gap * 2) * share;
      this.ring.moveTo(view.cx + Math.cos(a0) * r, view.cy + Math.sin(a0) * r).arc(view.cx, view.cy, r, a0, a1);
    };
    this.ring.clear();
    for (let i = 0; i < stepCount; i++) arc(i, 1);
    this.ring.stroke({ width, color: 0x000000, alpha: 0.4, cap: 'round' });
    const partial = step < stepCount && progress > 0.02;
    if (step === 0 && !partial) return;
    for (let i = 0; i < step; i++) arc(i, 1);
    if (partial) arc(step, Math.min(1, progress));
    this.ring.stroke({ width, color: ACCENT, cap: 'round' });
  }

  private placeButton(button: Button, scale: number, alpha: number) {
    const { x, y, w, h } = button.rect;
    button.view.position.set(x + w / 2, y + h / 2);
    button.view.scale.set((w * scale) / ART);
    button.view.alpha = alpha;
    button.view.visible = alpha > 0.02;
  }
}

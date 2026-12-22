import { Container, Graphics } from 'pixi.js';
import type { Materials, PartMesh } from './materials';
import * as art from './parts';
import { BARREL, GEAR, HAND_HALF, SAFE, SCREWS } from './parts';
import { RUST_TONES } from './shaders';
import { createShape, disc, roundedBox, union } from './shapes';
import { FULL, ItemScene, pose, WORK, type Generate, type SceneDeps } from './stage';
import { FlipStep, GlassStep, LidStep, PlaceStep, ReplaceStep, RubStep, ScrewStep, WashStep, WindStep, BaseStep, type Game, type Step } from './steps';
import { words } from './lang';
import { bakeWatchEngraving } from './textures';
import { ART } from './tools';
import { metalOf } from './variants';

const STOPPED_AT = 10 * 60 + 8.4;

function createHands(part: (a: art.PartArt, half: number) => PartMesh) {
  const parts = (['hour', 'minute', 'second'] as const).map((k) => part(art.bakeHand(k), HAND_HALF));
  const view = new Container();
  view.addChild(...parts.map((p) => p.mesh));
  return {
    view,
    parts,
    set(minutes: number, seconds: number) {
      parts[0].mesh.rotation = (minutes / 720) * Math.PI * 2;
      parts[1].mesh.rotation = (minutes / 60) * Math.PI * 2;
      parts[2].mesh.rotation = (seconds / 60) * Math.PI * 2;
    },
  };
}


/** Steps after the regular restoration: the locked compartment opened with the key from the lantern. */
export const SECRET_START = 12;

/** Lock of the grating in watch space. */
const KEYHOLE = { x: SAFE.x + 0.66 * SAFE.half, y: SAFE.y };

/** The pocket watch: two sides, twelve steps and the epilogue. */
export class WatchScene extends ItemScene {
  readonly screwAt = SCREWS;
  private flip = 0;
  private flipTarget = 0;
  private crownPhase = 0;
  private crownDrawn = NaN;
  private minutes = STOPPED_AT;
  private seconds = 23;
  private lastTick = 0;

  private readonly front = new Container();
  private readonly back = new Container();
  private readonly crown = new Graphics();
  private readonly hands: ReturnType<typeof createHands>[];
  private readonly glassFilm: ReturnType<Materials['film']>['uniforms'];
  private readonly hazeFilm: ReturnType<Materials['film']>['uniforms'];
  private readonly paints: ReturnType<Materials['film']>['uniforms'][];
  private readonly numerals = art.createNumerals();
  private readonly coverShape = createShape(union(disc(0.86), roundedBox(0.13, 0.08, 0.03, 0, -0.88)));
  private readonly glassShape = createShape(disc(0.735));
  private readonly dialShape = createShape(disc(0.7));

  constructor(deps: SceneDeps) {
    super(deps);
    const part = this.part.bind(this);
    const dialArt = art.bakeDial(words.dial);
    const gearArt = art.bakeGear(22, '#cfa253', 5);
    const glassArt = art.bakeGlass();
    const oldArt = art.bakeSpring(true);
    const newArt = art.bakeSpring(false);
    const screwArt = art.bakeScrew();
    const look = {
      engrave: bakeWatchEngraving(words.lid), shape: this.coverShape.source,
      ...metalOf(deps.work, { metal: [0.5, 0.53, 0.57], inlay: [0.9, 0.62, 0.24] }), rust: RUST_TONES,
    } as const;
    const cover = () => this.plate(look).mesh;
    const dial = () => {
      const view = new Container();
      const paint = this.film(this.numerals, 2);
      const face = part(dialArt, 1);
      view.addChild(face.mesh, paint.mesh);
      return { view, face, paint: paint.uniforms };
    };

    // Two sides, swapped in the middle of the flip.
    const slotDial = dial();
    const glassFilm = this.film(this.glassShape, 0);
    this.glassFilm = glassFilm.uniforms;
    const glassSlot = new Container();
    glassSlot.addChild(part(glassArt, 1).mesh, glassFilm.mesh);
    const slotHands = createHands(part);
    this.front.addChild(
      part(art.bakeCaseFront(), 1).mesh,
      this.addSlot('dial', slotDial.view),
      this.addSlot('hands', slotHands.view),
      this.addSlot('glass', glassSlot),
    );
    for (const at of SCREWS) this.screws.push(part(screwArt, this.screwSize, at));
    this.back.addChild(
      part(art.bakeMovement(), 1).mesh,
      this.addSlot('note', part(art.bakeNote(false), SAFE.half * 0.9, SAFE).mesh, SAFE),
      this.addSlot('grating', part(art.bakeGrating(), SAFE.half, SAFE).mesh, SAFE),
      this.addSlot('key', part(art.bakeKey(), 0.13, KEYHOLE).mesh, KEYHOLE),
      this.addSlot('springOld', part(oldArt, 0.25, BARREL).mesh, BARREL),
      this.addSlot('springNew', part(newArt, 0.25, BARREL).mesh, BARREL),
      this.addSlot('gear', part(gearArt, 0.25, GEAR).mesh, GEAR),
      ...this.screws.map((s) => s.mesh),
      this.addSlot('lid', cover()),
    );
    this.body.view.addChild(this.crown, this.front, this.back);

    // Loose copies; the cover and the dial double as close-ups.
    const looseHands = createHands(part);
    this.addLoose('gear', part(gearArt, 0.25), 0.95);
    this.addLoose('hands', looseHands.view, 0.4, looseHands.parts);
    this.addLoose('glass', part(glassArt, 1), 0.28);
    this.addLoose('springOld', part(oldArt, 0.25), 0.8);
    this.addLoose('springNew', part(newArt, 0.25), 0.85);
    this.addLoose('decoy', part(art.bakeGear(11, '#a9adb3', 3), 0.2), 0.8);
    this.addLoose('key', part(art.bakeKey(), 0.13), 1.6);
    this.addLoose('hook', part(art.bakeNote(false), 0.42), 1);
    this.addLoose('note', part(art.bakeNote(true), 1), 0.3);
    const bigDial = dial();
    this.addLoose('dial', bigDial.view, 0.28, [bigDial.face]);
    const haze = this.film(this.coverShape, 1);
    this.hazeFilm = haze.uniforms;
    const lid = new Container();
    lid.addChild(cover(), haze.mesh);
    this.addLoose('lid', lid, 0.23);

    this.paints = [slotDial.paint, bigDial.paint];
    this.hands = [slotHands, looseHands];
    this.own(this.dialShape.source);
  }

  turnTo(side: 0 | 1, instant = false) {
    this.flipTarget = side * Math.PI;
    this.flip = instant ? this.flipTarget : this.flip + this.flipDrag;
    this.flipDrag = 0;
  }

  /** Turn the crown and wind the hands with it. */
  wind(radians: number, progress: number) {
    if (this.slots.key.visible) {
      this.slots.key.rotation = progress * Math.PI * 2;
      return;
    }
    this.crownPhase += radians;
    this.minutes += radians * 9;
    this.seconds += radians * 14;
  }

  protected arrange(step: number, instant: boolean, generate: Generate) {
    const { slots, loose } = this;
    const secret = step >= SECRET_START;
    const before = step <= 4;
    const whole = step < 5 || step === 11 || secret;
    slots.glass.visible = slots.hands.visible = slots.dial.visible = whole;
    slots.lid.visible = step <= 2 || step === 11 || step === SECRET_START;
    slots.gear.visible = before || step >= 11;
    slots.springOld.visible = step <= 7;
    slots.springNew.visible = step >= 10;
    slots.key.visible = step === SECRET_START + 2;
    slots.key.rotation = 0;
    slots.grating.visible = step <= SECRET_START + 2;
    slots.note.visible = true;
    this.screws.forEach((s) => (s.mesh.visible = step <= 3));
    this.glassFilm.uAmount = step === 0 ? 1 : 0;
    this.hazeFilm.uAmount = step === 8 ? 1 : 0;
    this.paints.forEach((p) => (p.uAmount = step === 9 ? 1 : step > 9 ? 2 : 0));
    this.plates.forEach((l) => (l.uniforms.uLayers = step <= 6 ? 1 : 0));
    this.shine = step >= 9 ? 1 : 0;
    if (step === 0) {
      this.minutes = STOPPED_AT;
      this.seconds = 23;
    }
    if (step === 0) generate('mud', this.glassShape);
    if (step === 1 || step === 2 || step === 6) generate('crust', this.coverShape);
    if (step === 8) generate('haze', this.coverShape);
    if (step === 9) generate('paint', this.numerals, this.dialShape);

    if (whole && step !== SECRET_START + 1) this.show(this.body, FULL);
    if (step === 5) this.wash(['gear', 'hands', 'glass']);
    if (step === 6 || step === 8) this.show(loose.lid, FULL);
    if (step === 7) {
      this.show(this.body, WORK);
      this.tray(['decoy', 'springNew']);
    }
    if (step === 9) this.show(loose.dial, FULL);
    if (step === 10) {
      this.show(this.body, WORK);
      this.tray(['hands', 'lid', 'gear', 'glass', 'dial']);
    }
    if (step === SECRET_START + 1) {
      this.show(this.body, WORK);
      this.tray(['key']);
    }
    // Step 1 starts on the front side: turning over is the step itself.
    const back = step === 2 || step === 3 || step === 7 || step === 10 || secret;
    this.turnTo(back ? 1 : 0, instant || !this.body.view.visible);
  }

  update(dt: number, time: number) {
    super.update(dt, time);
    this.flip += (this.flipTarget - this.flip) * (1 - Math.exp(-7 * dt));
    const c = Math.cos(this.flip + this.flipDrag);
    this.front.visible = c >= 0;
    this.back.visible = c < 0;
    const squash = Math.max(0.03, Math.abs(c));
    this.front.scale.x = this.back.scale.x = squash;
    this.crown.scale.set(squash / ART, 1 / ART);
    if (this.running) this.runClock(dt);
    this.hands.forEach((h) => h.set(this.minutes, this.seconds));
    this.drawCrown();
  }

  finale() {
    super.finale();
    if (this.back.visible) this.loose.hook.hide();
  }

  /** The letter is taken out and unfolded. */
  readNote() {
    this.slots.note.visible = false;
    if (!this.loose.note.view.visible) this.loose.note.set(pose(SAFE.x, SAFE.y, 0.2, -0.1, 0));
    this.loose.note.to(pose(0, 0, 1.02), 5);
    this.view.addChild(this.loose.note.view);
  }

  /** Alive: the hands glide to the real local time and then tick along with it. */
  private runClock(dt: number) {
    const now = new Date();
    const wantMinutes = (now.getHours() % 12) * 60 + now.getMinutes() + now.getSeconds() / 60;
    const wrap = (v: number, period: number) => ((((v + period / 2) % period) + period) % period) - period / 2;
    this.minutes += wrap(wantMinutes - this.minutes, 720) * (1 - Math.exp(-2.5 * dt));
    this.seconds += wrap(now.getSeconds() - this.seconds, 60) * (1 - Math.exp(-22 * dt));
    if (now.getSeconds() !== this.lastTick) {
      this.lastTick = now.getSeconds();
      this.deps.audio.tick();
    }
  }

  private drawCrown() {
    if (this.crownDrawn === this.crownPhase) return;
    this.crownDrawn = this.crownPhase;
    const g = this.crown;
    g.clear();
    g.rect(-5, -90, 10, 8).fill(0x6d737b);
    g.roundRect(-11, -98.5, 22, 12, 3).fill(0x9298a1);
    // Knurling scrolls like a cylinder seen from the side.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + this.crownPhase;
      if (Math.cos(a) <= 0) continue;
      const x = Math.sin(a) * 10.4;
      g.moveTo(x, -97).lineTo(x, -88).stroke({ width: 0.5 + 1.1 * Math.cos(a), color: 0x4c525a });
    }
    g.roundRect(-9.5, -98, 19, 2, 1).fill({ color: 0xffffff, alpha: 0.35 });
  }
}

export const createWatchSteps = (g: Game<WatchScene>): Step[] => [
  new RubStep(g, ['cloth'], 'mud'),
  new FlipStep(g),
  new LidStep(g),
  new ScrewStep(g),
  new GlassStep(g),
  new WashStep(g, ['gear', 'hands', 'glass']),
  new RubStep(g, ['brush', 'scraper'], 'mud'),
  new ReplaceStep(g, ['springOld'], [{ id: 'springNew', reach: 0.17 }], ['decoy', 'springNew']),
  new RubStep(g, ['polish'], 'haze'),
  new RubStep(g, ['paint'], 'paint'),
  new PlaceStep(
    g,
    [
      { id: 'gear', reach: 0.17 },
      // The movement is closed: turn the watch over to finish the face.
      { id: 'lid', after: () => g.scene.turnTo(0) },
      { id: 'dial' },
      { id: 'hands' },
      { id: 'glass' },
    ],
    ['hands', 'lid', 'gear', 'glass', 'dial'],
  ),
  new WindStep(g, 5, { x: 0, y: -0.72 }),
];

/** Take the note out of the open compartment. */
class NoteStep extends BaseStep<WatchScene> {
  private reading = 0;

  enter(sub: readonly number[]) {
    this.reading = 0;
    if (sub[0]) this.down();
  }

  save() { return [this.reading > 0 ? 1 : 0]; }

  down() {
    if (this.reading > 0) return;
    this.reading = 0.01;
    this.g.scene.readNote();
    this.g.audio.whoosh();
  }

  update(dt: number) { if (this.reading > 0) this.reading += dt; }
  progress() { return Math.min(1, this.reading / 2.5); }
  hint(t: number) { return { x: SAFE.x, y: SAFE.y + 0.05 * Math.abs(Math.cos(t * 3)) }; }
}

/** End of the chapter: the lantern's key opens the compartment. */
export const createSecretSteps = (g: Game<WatchScene>): Step[] => [
  new LidStep(g),
  new PlaceStep(g, [{ id: 'key', reach: 0.2 }], ['key']),
  new WindStep(g, 1, KEYHOLE),
  new NoteStep(g),
];

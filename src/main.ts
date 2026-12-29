/// <reference types="vite/client" />
// CSP-safe uniform upload: must be imported before the renderer starts.
import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Text, Ticker } from 'pixi.js';
import { GameAudio, MAX_VOLUME, type Sounds } from './audio';
import { fillBoard, takeOffer } from './board';
import { Decor, GOODS, LIGHT_PRICES, useGood, WOODS } from './decor';
import { PickStep } from './crafts';
import { AD_OPEN_GAP, adOpens, collectIncome, INTERSTITIAL_AFTER, INTERSTITIAL_GAP, nextStory, payFor, pendingIncome, priceOf, renewPrizes, rewardOf, storyPrice, takePrize, tipped, toolSpec, type UpgradeId } from './economy';
import { Grime } from './grime';
import { GIFT_PADS, PADS } from './icons';
import { Input } from './input';
import { createItem, type Item } from './items';
import { setLanguage, words } from './lang';
import { computeLayout, contains, type Layout } from './layout';
import { Materials } from './materials';
import { Panel, Purse, type ButtonId, type SettingId, type ShopPage } from './panel';
import { Particles } from './particles';
import { PLAYGAMA, platform, type RewardId } from './platform';
import { RecordedAudio } from './recorded';
import { isPower, ownsPower, POWERS, powersFor, type Mess, type PowerId } from './powers';
import { newProfile, newWork, parseSave, STORY, type ItemKind, type SaveData, type Work } from './save';
import { createBenchMesh, createSceneUniforms } from './shaders';
import { bakeParticles, createRng, NoiseMap } from './textures';
import { RubStep } from './steps';
import { Telemetry } from './telemetry';
import { DRAW, setHandle, type RubId, type ToolId } from './tools';
import { Ui, type TrayOffer } from './ui';

/** Seconds without input before the hint hand appears: on a new stage and later on. */
const NEW_STEP_HINT = 1.3;
const IDLE_HINT = 6;
const NEXT_STEP_DELAY = 0.75;
const SAVE_INTERVAL = PLAYGAMA ? 20 : 2;
/** Seconds of work on one stage before the master offers to help, and the pay if it was finished meanwhile. */
const HELP_AFTER = 20;
const HELP_REFUND = 100;
/** Offline earnings below this are added silently. */
const INCOME_POPUP = 5;

/** Above this height or width of the window everything grows with it: 48 px buttons are tiny on a large monitor. */
const BASE_SIZE = 900;

async function start() {
  const app = new Application();
  await app.init({
    preference: 'webgl',
    antialias: true,
    autoDensity: true,
    background: 0x1c1410,
  });
  document.body.appendChild(app.canvas);

  /** Fit the canvas to the window; returns the size of a CSS pixel in game pixels. */
  function fit() {
    const [width, height] = [Math.max(1, innerWidth), Math.max(1, innerHeight)];
    const zoom = Math.max(1, Math.min(width, height) / BASE_SIZE);
    app.renderer.resize(width / zoom, height / zoom, Math.min(devicePixelRatio || 1, 2) * zoom);
    Object.assign(app.canvas.style, { width: `${width}px`, height: `${height}px` });
    return 1 / zoom;
  }
  fit();

  // YouTube may pause the game at any moment, even on the loading screen.
  platform.onPauseChange((paused) => {
    // Pixi runs its own housekeeping loop besides the one of the game.
    for (const ticker of [app.ticker, Ticker.system]) {
      if (paused) ticker.stop();
      else ticker.start();
    }
  });

  // The loading screen goes first: baking the textures and reading the save take a moment.
  const loading = new Container();
  const loadingText = new Text({ text: words.loading, style: { fontFamily: 'Georgia, "Times New Roman", serif', fontWeight: '700', fontSize: 28, fill: 0xf5c76a } });
  loadingText.anchor.set(0.5);
  const loadingDots = [-1, 0, 1].map((i) => new Graphics().circle(i * 24, 40, 6).fill(0xfff0d2));
  loading.addChild(loadingText, ...loadingDots);
  loading.position.set(app.screen.width / 2, app.screen.height / 2);
  const animateLoading = () => loadingDots.forEach((dot, i) => (dot.alpha = 0.35 + 0.65 * Math.max(0, Math.sin(performance.now() / 200 - i * 0.9))));
  app.stage.addChild(loading);
  app.ticker.add(animateLoading);
  app.render();
  platform.firstFrameReady();
  // Let the browser show it before the long work.
  await new Promise((done) => setTimeout(done));
  await platform.resumed();

  platform.progress(10);
  const noise = new NoiseMap(1907);
  const grime = new Grime(noise);
  const sceneUniforms = createSceneUniforms();
  const materials = new Materials(sceneUniforms, noise.source);
  const bench = createBenchMesh(sceneUniforms, noise.source);
  const particles = new Particles(bakeParticles());
  const audio: Sounds = PLAYGAMA ? new RecordedAudio() : new GameAudio();
  if (audio instanceof RecordedAudio) void audio.load();
  platform.progress(50);
  const ui = new Ui();
  /** Finale and shop share one panel; the income popup lies above everything. */
  const panel = new Panel();
  const popup = new Panel();
  const purse = new Purse();

  let profile = newProfile();
  let work: Work = newWork('watch', 1);
  let item: Item | null = null;
  let screen: 'work' | 'finale' | 'shop' = 'work';
  let page: ShopPage = 'main';
  const tool = (id: RubId | PowerId) => toolSpec(id, profile, work.turbo);
  const powers = (kind: Mess) => powersFor(kind).filter((id) => ownsPower(profile.owned, id) || work.trial.includes(id));
  const deps = { uniforms: sceneUniforms, materials, grime, audio, powers };
  audio.onImpact = (ms) => {
    if (profile.vibration && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms);
  };

  // Everything inside `stage` uses pad units: origin in the pad centre, half-size = 1.
  const stage = new Container();
  const held = new Container();
  const toolViews = new Map<ToolId, Container>();
  const itemLayer = new Container();
  const decor = new Decor();
  stage.addChild(decor.view, itemLayer, particles.view, held);
  app.stage.addChild(bench.mesh, stage, ui.view, panel.view, popup.view, purse.view);

  let stepIndex = 0;
  /** Seconds left until the next stage starts, or -1. */
  let leaving = -1;
  let finishedFor = 0;

  let time = 0;
  let idle = IDLE_HINT;
  let hintTime = 0;
  let pressed = false;
  let keyboard = false;
  let tipVisible = false;
  /** Pointer in pad units; `drawn` lags slightly behind for a feeling of weight. */
  const tip = { x: 0.1, y: 0.1 };
  const drawn = { x: 0.1, y: 0.1, press: 0, tilt: 0 };
  const light = { x: -0.45, y: -0.55 };

  let layout!: Layout;
  /** Smoothed copy of the layout: the pad glides when the tool tray appears. */
  const view = { cx: 0, cy: 0, half: 1 };

  const steps = () => item!.steps;
  const step = () => item!.steps[stepIndex];
  const rubbing = () => step().tools.length > 0;
  const erasing = () => step() instanceof RubStep;
  /** A tool that an ad adds to the tray: a power tool the player lacks, or turbo for the rust tools. */
  const offer = (): TrayOffer | null => {
    const current = step();
    if (screen !== 'work' || !platform.rewardedAvailable || !(current instanceof RubStep)) return null;
    const known = powersFor(current.kind);
    const lacking = known.filter((id) => !powers(current.kind).includes(id));
    // The first item is a lesson; later one borrowed tool for every kind of dirt is enough.
    if (profile.done > 0 && lacking.length && !known.some((id) => work.trial.includes(id))) return lacking[(profile.done + stepIndex) % lacking.length];
    return !work.turbo && current.tools.includes('scraper') ? 'turbo' : null;
  };
  /** Tools to choose from; a single one needs no tray. */
  const tray = (): readonly ToolId[] => {
    const current = step();
    return current instanceof RubStep && (current.tools.length > 1 || offer()) ? current.tools : [];
  };
  /** Seconds spent on this stage; after a while the master offers to finish it. */
  let stageTime = 0;
  const telemetry = new Telemetry();
  let helpOn = false;
  const offers = () => ({
    double: platform.rewardedAvailable && !work.doubled ? rewardOf(work) : 0,
    gift: platform.rewardedAvailable && work.kind === 'secret' && work.client < 0 && !work.gift,
  });
  const buttonCount = () => {
    if (screen === 'shop') return 0;
    if (screen === 'finale') return Panel.finaleCount(offers());
    return tray().length ? tray().length + Number(!!offer()) : Number(helpOn);
  };

  // ------------------------------------------------------------ layout

  function relayout(snap: boolean) {
    const { width, height } = app.screen;
    panel.density = popup.density = app.renderer.resolution;
    layout = computeLayout(width, height, buttonCount(), profile.lefty);
    if (screen === 'work' && item) ui.setTray(tray(), offer());
    ui.resize(layout, profile.lefty);
    if (snap) Object.assign(view, { cx: layout.cx, cy: layout.cy, half: layout.half });
    applyView();
    refreshPanels();
  }

  /** Show the bought decorations and tool handles. */
  let handles = -1;
  function furnish() {
    const [dark, light] = WOODS[profile.wood] ?? WOODS[0];
    bench.uniforms.uPad = new Float32Array(PADS[profile.pad] ?? PADS[0]);
    bench.uniforms.uWoodDark = new Float32Array(dark);
    bench.uniforms.uWoodLight = new Float32Array(light);
    decor.apply(profile.props);
    if (handles === profile.skin) return;
    handles = profile.skin;
    setHandle(handles);
    for (const child of held.removeChildren()) child.destroy();
    for (const [id, draw] of Object.entries(DRAW)) {
      const g = draw();
      toolViews.set(id as ToolId, g);
      held.addChild(g);
    }
    ui.drawTools();
  }

  /** Rebuild the buttons of the current screen. */
  function refreshPanels() {
    if (screen === 'finale') panel.finale(layout, offers(), work.client < 0 ? null : { id: work.client, friend: profile.friends[work.client], happy: tipped(work) }, nextStory(work, profile));
    else if (screen === 'shop') panel.shop(layout, profile, page, { ads: platform.rewardedAvailable, parked });
    else panel.clear();
    if (income > 0) popup.income(layout, income, platform.rewardedAvailable);
    else if (settings) popup.settings(layout, profile, { vibration: 'vibrate' in navigator, leave: screen === 'work' && !work.finished });
    else if (theEnd) popup.theEnd(layout);
    else popup.clear();
    particles.density = profile.effects ? 1 : 0.25;
    purse.view.position.set(8, 8);
    furnish();
  }

  function applyView() {
    const { width, height } = app.screen;
    stage.position.set(view.cx, view.cy);
    stage.scale.set(view.half);
    bench.mesh.scale.set(width, height);
    bench.uniforms.uBenchSize = new Float32Array([width, height]);
    bench.uniforms.uItem = new Float32Array([view.cx, view.cy, view.half]);
    sceneUniforms.uniforms.uStage = new Float32Array([view.cx, view.cy, view.half]);
  }

  // ------------------------------------------------------------ progress

  /** Coins in the "while you were away" popup; 0 = closed. */
  let income = 0;
  /** The settings window is open. */
  let settings = false;
  /** The window about the end of the story is open. */
  let theEnd = false;
  /** Unfinished item left on the bench while the player looks around the workshop. */
  let parked: Work | null = null;
  let lastAd = -Infinity;
  let saveDue = false;
  let sinceSave = 0;

  /** The item on the bench as it is now. */
  function snapshot(): Work {
    // A finished stage is stored as the beginning of the next one.
    const next = leaving >= 0 && stepIndex < steps().length - 1;
    return { ...work, step: next ? stepIndex + 1 : stepIndex, sub: next ? [] : step().save(), mask: !next && !work.finished && erasing() ? grime.snapshot() : undefined };
  }

  function save() {
    saveDue = false;
    sinceSave = 0;
    const inShop = screen === 'shop';
    const data: SaveData = { v: 2, profile, work: inShop ? parked : item && snapshot(), shop: inShop, savedAt: Date.now() };
    void platform.save(JSON.stringify(data));
  }

  /** Put an item on the bench, either a new one or from the save. */
  function load(next: Work) {
    item?.scene.dispose();
    work = next;
    item = createItem(work, { ...deps, work, particles, tool });
    itemLayer.addChild(item.scene.view);
    stepIndex = Math.min(work.step, item.steps.length - 1);
    screen = 'work';
    goTo(stepIndex, true, work.sub, work.mask);
    if (work.finished) showFinale();
    else platform.level('level_started', work.kind);
    itemLayer.visible = ui.view.visible = true;
  }

  /** Which item of this player is on the bench, from 1; the statistics do not tell the later ones apart. */
  const itemNumber = () => Math.min(profile.done + Number(!work.finished), 30);

  function goTo(index: number, instant: boolean, sub: readonly number[] = [], mask?: string) {
    stepIndex = index;
    leaving = -1;
    stageTime = 0;
    helpOn = false;
    item!.scene.setup(index + item!.offset, instant, (mode, area, surface) => grime.generate(mode, area, createRng(work.seed + index), surface));
    if (mask && erasing()) {
      try {
        grime.restore(mask);
      } catch (error) {
        console.warn('Saved mask ignored', error);
      }
    }
    step().enter(sub);
    if (!work.finished) telemetry.started(work.kind, index, itemNumber());
    idle = IDLE_HINT - NEW_STEP_HINT;
    relayout(instant);
  }

  function showFinale() {
    screen = 'finale';
    finishedFor = 0;
    leaving = -1;
    item!.scene.finale();
    platform.level('level_completed', work.kind);
    relayout(false);
  }

  function openShop(unfinished: Work | null = null) {
    parked = unfinished;
    screen = 'shop';
    page = 'main';
    leaving = -1;
    renewPrizes(profile, Date.now());
    audio.hiss(0);
    fillBoard(profile);
    if (profile.chapter >= STORY.length && !profile.finished) {
      profile.finished = theEnd = true;
      particles.sparks(46, 0.85);
    }
    sceneUniforms.uniforms.uFlame = new Float32Array(4);
    itemLayer.visible = held.visible = ui.view.visible = false;
    const coins = collectIncome(profile, Date.now());
    if (coins > 0) {
      purse.earn(coins);
      audio.coins();
    }
    relayout(true);
    save();
  }

  function openParcel(kind: ItemKind, golden = false, terms: Partial<Work> = {}) {
    audio.pop();
    load({ ...newWork(kind, Date.now() % 1e9, golden), ...terms });
    // The item rises out of the wrapping.
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      particles.crumbs(Math.cos(a) * 0.5, Math.sin(a) * 0.5, Math.cos(a) * 5, Math.sin(a) * 5, 1, 0.3, golden ? [0xe9b93f, 0xffdc74] : [0xb98a58, 0xcfa273, 0x7a5230], 2);
    }
    particles.sparks(golden ? 30 : 10, 0.8);
    save();
  }

  /** The last stage is done: pay at once, so the coins survive a restart during the finale. */
  function complete() {
    work.finished = true;
    purse.earn(payFor(work, item!.shelfId, profile, Date.now()));
  }

  function checkStep(dt: number) {
    if (screen !== 'work') return;
    if (leaving >= 0) {
      leaving -= dt;
      if (leaving >= 0) return;
      if (stepIndex + 1 < steps().length) goTo(stepIndex + 1, false);
      else showFinale();
      return;
    }
    if (!step().done()) return;
    release();
    telemetry.completed();
    leaving = NEXT_STEP_DELAY;
    item!.scene.sweep();
    if (stepIndex === steps().length - 1) {
      particles.sparks(46, 0.85);
      audio.itemDone();
      complete();
    } else {
      particles.sparks(12, 0.75);
      audio.layerDone();
    }
    save();
  }

  // ------------------------------------------------------------ buttons

  const openPanel = () => (popup.open ? popup : panel.open ? panel : null);

  /** Show a rewarded ad. The game goes on meanwhile; nothing is given unless the SDK confirms. */
  async function reward(at: Panel, button: ButtonId, id: RewardId, give: () => void) {
    if (at.waiting) return;
    at.waiting = button;
    const earned = await platform.rewarded(id);
    at.waiting = null;
    lastAd = performance.now();
    if (!earned) {
      audio.boing();
      return;
    }
    give();
    audio.coins();
    relayout(false);
    save();
  }

  function earn(coins: number) {
    profile.coins += coins;
    purse.earn(coins);
  }

  /** The reward for the ad at the end of the tray. */
  function takeOfferedTool() {
    const offered = offer();
    if (!offered) return;
    audio.pickup();
    const current = work;
    void reward(panel, 'next', offered === 'turbo' ? 'turbo_brush' : 'power_tool', () => {
      particles.sparks(24, 0.8);
      if (offered === 'turbo') {
        current.turbo = true;
        return;
      }
      current.trial.push(offered);
      const now = step();
      if (current !== work || !(now instanceof RubStep)) return;
      now.restock();
      // Straight into the hand.
      if (!pressed) now.selectTool(now.tools.indexOf(offered));
    });
  }

  /** The master finishes the stage: the item is rebuilt at the next one, as after a restart. */
  function callMaster() {
    audio.pickup();
    const current = work;
    const at = stepIndex;
    void reward(panel, 'next', 'master_help', () => {
      if (current !== work || at !== stepIndex || leaving >= 0 || screen !== 'work') {
        earn(HELP_REFUND);
        return;
      }
      release();
      const last = at === steps().length - 1;
      telemetry.help();
      telemetry.completed();
      if (last) complete();
      load({ ...work, step: last ? at : at + 1, sub: [], mask: undefined });
      particles.sparks(46, 0.85);
      if (last) audio.itemDone();
      else audio.layerDone();
    });
  }

  function closeIncome() {
    income = 0;
    refreshPanels();
  }

  function act(id: ButtonId) {
    const current = work;
    switch (id) {
      case 'theEnd':
        theEnd = true;
        audio.layerDone();
        refreshPanels();
        return;
      case 'settings':
        settings = true;
        audio.pickup();
        refreshPanels();
        return;
      case 'leave':
        // An ad for this item is still on its way.
        if (panel.waiting) {
          audio.boing();
          return;
        }
        release();
        settings = false;
        audio.whoosh();
        telemetry.left();
        openShop(work.finished ? null : snapshot());
        return;
      case 'resume': {
        const waiting = parked;
        if (!waiting) return;
        parked = null;
        audio.pickup();
        load(waiting);
        save();
        return;
      }
      case 'next': {
        // Taps meant for the item must not skip the finale.
        if (finishedFor < 0.4) return;
        audio.pickup();
        // The Playgama Bridge keeps the interval itself.
        if (profile.done >= INTERSTITIAL_AFTER && (PLAYGAMA || performance.now() - lastAd >= INTERSTITIAL_GAP * 1000)) {
          lastAd = performance.now();
          void platform.interstitial();
        }
        const following = nextStory(work, profile);
        telemetry.next(following ? 'next_item' : 'workshop', itemNumber());
        if (!following) {
          openShop();
          return;
        }
        audio.hiss(0);
        sceneUniforms.uniforms.uFlame = new Float32Array(4);
        openParcel(following);
        return;
      }
      case 'double':
        void reward(panel, id, 'double_coins', () => {
          if (current.doubled) return;
          current.doubled = true;
          earn(rewardOf(current));
        });
        return;
      case 'gift':
        void reward(panel, id, 'secret_slot', () => {
          current.gift = true;
          for (let i = 1; i <= GIFT_PADS; i++) if (!profile.owned.includes(`pad${i}`)) profile.owned.push(`pad${i}`);
          profile.pad = 1;
        });
        return;
      case 'gold':
        if (profile.gold) {
          profile.gold = false;
          openParcel('order', true, { size: 2 });
          return;
        }
        // The parcel waits in the shop if the player has already opened another one.
        void reward(panel, id, 'gold_box', () => {
          if (screen === 'shop' && !parked) openParcel('order', true, { size: 2 });
          else profile.gold = true;
        });
        return;
      case 'doubleIncome': {
        const coins = income;
        void reward(popup, id, 'double_offline', () => {
          earn(coins);
          closeIncome();
        });
        return;
      }
      case 'ok':
        audio.pickup();
        if (income > 0) closeIncome();
        else {
          settings = theEnd = false;
          refreshPanels();
        }
        return;
      case 'story': {
        const price = storyPrice(profile.chapter);
        if (profile.coins < price) {
          if (!adOpens(profile) || !platform.rewardedAvailable) {
            audio.boing();
            return;
          }
          void reward(panel, id, 'open_level', () => {
            profile.adOpenAt = profile.done + AD_OPEN_GAP;
            // Another item may be on the bench by now: then the price is paid out instead.
            if (screen === 'shop' && !parked) openParcel(STORY[profile.chapter]);
            else earn(price);
          });
          return;
        }
        profile.coins -= price;
        openParcel(STORY[profile.chapter]);
        return;
      }
      case 'prize': {
        const take = () => {
          const coins = takePrize(profile, Date.now());
          if (coins) earn(coins);
          else audio.itemDone();
        };
        if (profile.prize > 0) {
          void reward(panel, id, 'daily_gift', take);
          return;
        }
        take();
        audio.coins();
        break;
      }
      case 'board':
      case 'decor':
      case 'tools':
      case 'daily':
      case 'back':
        page = id === 'back' ? 'main' : id;
        audio.whoosh();
        refreshPanels();
        return;
      case 'lights':
        profile.coins -= LIGHT_PRICES[profile.lights];
        // What was earned so far is paid at the old rate.
        collectIncome(profile, Date.now());
        profile.lights++;
        audio.layerDone();
        break;
      default: {
        if (id.startsWith('set:')) {
          const field = id.slice(4) as SettingId;
          if (field === 'toolSound' || field === 'chimes' || field === 'music') {
            // Louder step by step, then silent again.
            profile[field] = (profile[field] + 1) % (MAX_VOLUME + 1);
            audio.setVolume(field, profile[field]);
            // A sample of the new volume.
            if (field === 'toolSound') audio.tap();
            else if (field === 'chimes') audio.layerDone();
          } else {
            profile[field] = !profile[field];
            if (field === 'sound') audio.setMuted(!profile.sound);
            audio.snap();
          }
          if (field === 'vibration') audio.onImpact?.(30);
          relayout(false);
          save();
          return;
        }
        if (id.startsWith('take:')) {
          const { kind, ...terms } = takeOffer(profile, Number(id.slice(5)));
          openParcel(kind, false, terms);
          return;
        }
        if (id.startsWith('good:')) {
          if (useGood(profile, GOODS.find((g) => g.id === id.slice(5))!) === 'bought') audio.layerDone();
          else audio.whoosh();
          break;
        }
        if (id.startsWith('power:')) {
          const power = id.slice(6);
          if (!isPower(power) || ownsPower(profile.owned, power)) {
            audio.tap();
            return;
          }
          profile.coins -= POWERS[power].price;
          profile.owned.push(`tool_${power}`);
          audio.snap();
          audio.layerDone();
          break;
        }
        const upgrade = id.slice(3) as UpgradeId;
        profile.coins -= priceOf(profile.levels[upgrade])!;
        profile.levels[upgrade]++;
        audio.snap();
        audio.layerDone();
      }
    }
    refreshPanels();
    save();
  }

  function pressButton(hit: { id: ButtonId; enabled: boolean } | null) {
    if (!hit) audio.tap();
    else if (hit.enabled) act(hit.id);
    else audio.boing();
  }

  // ------------------------------------------------------------ input

  const busy = () => screen !== 'work' || popup.open || leaving >= 0;

  function press(byKeyboard: boolean) {
    audio.unlock();
    telemetry.touch();
    pressed = true;
    idle = 0;
    if (!busy()) step().down(tip.x, tip.y, byKeyboard);
  }

  function release() {
    if (!pressed) return;
    pressed = false;
    step().up();
    saveDue = true;
  }

  function moveTip(x: number, y: number) {
    const x0 = tip.x;
    const y0 = tip.y;
    tip.x = x;
    tip.y = y;
    if (pressed && !busy()) step().drag(x0, y0, x, y);
  }

  function selectTool(index: number) {
    if (busy()) return;
    audio.unlock();
    // The digit after the last tool stands for the button with the ad.
    if (helpOn && index === 0) callMaster();
    else if (offer() && index === tray().length) takeOfferedTool();
    if (!step().selectTool(index)) return;
    drawn.press = -0.6;
    audio.pickup();
  }

  function toPad(x: number, y: number, lift: boolean) {
    // On touch the tool tip sits above the finger so the finger does not cover the work.
    const offset = lift && rubbing() && step().tools[0] !== 'hammer' ? Math.max(36, view.half * 0.22) : 0;
    return { x: (x - view.cx) / view.half, y: (y - offset - view.cy) / view.half };
  }

  const input = new Input(app.canvas, {
    down(x, y, lift) {
      audio.unlock();
      const open = openPanel();
      if (open) {
        pressButton(open.hit(x, y));
        return;
      }
      if (contains(ui.gearRect, x, y)) {
        act('settings');
        return;
      }
      const hit = layout.toolButtons.findIndex((r) => contains(r, x, y));
      if (hit >= 0) {
        selectTool(hit);
        return;
      }
      const finger = toPad(x, y, false);
      const prop = Math.hypot(finger.x, finger.y) > 1.06 ? decor.poke(finger.x, finger.y) : null;
      if (prop) {
        if (prop === 'cat') audio.purr();
        else audio.tap();
        return;
      }
      keyboard = false;
      Object.assign(tip, toPad(x, y, lift));
      // Jump to the finger instead of flying across the screen.
      if (!tipVisible) Object.assign(drawn, tip);
      tipVisible = true;
      press(false);
    },
    move(x, y, lift) {
      const p = toPad(x, y, lift);
      if (!pressed) {
        if (lift) return;
        keyboard = false;
        tipVisible = true;
      }
      moveTip(p.x, p.y);
    },
    up() {
      release();
      if (matchMedia('(hover: none)').matches) tipVisible = false;
    },
    selectTool,
    confirm() {
      const open = openPanel();
      if (!open) return;
      audio.unlock();
      input.keys.delete('Space');
      pressButton(open.confirm());
    },
    navigate(dx, dy) { openPanel()?.navigate(dx, dy); },
    cancel() {
      if (popup.open) act('ok');
      else if (screen === 'work') act('settings');
      else if (screen === 'finale') act('next');
      else if (screen === 'shop') act(page !== 'main' ? 'back' : parked ? 'resume' : 'settings');
    },
  });

  function updateKeyboard(dt: number) {
    if (openPanel()) return;
    const k = input.keys;
    const dx = Number(k.has('ArrowRight')) - Number(k.has('ArrowLeft'));
    const dy = Number(k.has('ArrowDown')) - Number(k.has('ArrowUp'));
    const space = k.has('Space');
    if (!keyboard && !dx && !dy && !space) return;
    if (!keyboard) {
      if (pressed) return;
      keyboard = true;
      tipVisible = true;
      // Start on the item, wherever the pointer was left.
      if (Math.hypot(tip.x, tip.y) > 0.75) tip.x = tip.y = 0;
    }
    if (dx || dy || space) idle = 0;
    if (space && !pressed && !busy()) press(true);
    if (!space && pressed) release();
    if (pressed && !busy()) {
      step().auto?.(dt);
      const { cursor } = step();
      if (cursor) Object.assign(tip, { x: cursor.x, y: cursor.y });
    }
    const norm = Math.hypot(dx, dy) || 1;
    // While space is held a tool scrubs back and forth by itself.
    const wobble = pressed && erasing() ? Math.cos(time * 22) * 6.5 * dt : 0;
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    const x = clamp(tip.x + (dx / norm) * 1.6 * dt + wobble);
    const y = clamp(tip.y + (dy / norm) * 1.6 * dt - wobble * 0.5);
    if (x !== tip.x || y !== tip.y) moveTip(x, y);
  }

  // ------------------------------------------------------------ frame

  function updateLight(dt: number) {
    // The highlight drifts by itself and leans towards the pointer.
    const lx = -0.45 + Math.sin(time * 0.5) * 0.12 + tip.x * (0.18 + 0.4 * item!.scene.shine);
    const ly = -0.55 + Math.cos(time * 0.4) * 0.1 + tip.y * (0.12 + 0.28 * item!.scene.shine);
    light.x += (lx - light.x) * (1 - Math.exp(-5 * dt));
    light.y += (ly - light.y) * (1 - Math.exp(-5 * dt));
    sceneUniforms.uniforms.uLight = new Float32Array([light.x, light.y]);
  }

  function updateTool(dt: number) {
    const follow = 1 - Math.exp(-38 * dt);
    const vx = ((tip.x - drawn.x) * follow) / Math.max(dt, 1e-3);
    drawn.x += (tip.x - drawn.x) * follow;
    drawn.y += (tip.y - drawn.y) * follow;
    drawn.press += ((pressed ? 1 : 0) - drawn.press) * (1 - Math.exp(-24 * dt));
    drawn.tilt += (Math.max(-0.22, Math.min(0.22, vx * 0.06)) - drawn.tilt) * (1 - Math.exp(-16 * dt));
    const lifted = 1 - drawn.press;
    held.visible = tipVisible && rubbing() && !busy();
    held.position.set(drawn.x + lifted * 0.03, drawn.y + lifted * 0.03);
    held.scale.set((1 + lifted * 0.06) * (profile.lefty ? -1 : 1), 1 + lifted * 0.06);
    held.rotation = drawn.tilt;
    const current = step().tools[step().toolIndex];
    if (pressed && current && isPower(current) && POWERS[current].motor) {
      // A running motor shakes the hand.
      held.x += (Math.random() - 0.5) * 0.012;
      held.y += (Math.random() - 0.5) * 0.012;
    }
    for (const [id, v] of toolViews) v.visible = id === current;
  }

  function updateHand(dt: number) {
    const hinting = profile.hints && !pressed && !busy() && idle >= IDLE_HINT;
    // Without a tool in hand the keyboard needs a visible cursor.
    const cursor = keyboard && !hinting && !rubbing() && !busy() && !step().auto;
    if (!hinting) hintTime = 0;
    ui.hand.alpha += ((hinting || cursor ? 1 : 0) - ui.hand.alpha) * (1 - Math.exp(-10 * dt));
    ui.hand.visible = ui.hand.alpha > 0.02;
    if (!hinting && !cursor) return;
    hintTime += dt;
    const p = cursor ? tip : step().hint(hintTime);
    ui.hand.position.set(view.cx + p.x * view.half, view.cy + p.y * view.half);
  }

  function updateBench(dt: number) {
    if (!pressed) idle += dt;
    if (screen === 'finale') finishedFor += dt;
    updateKeyboard(dt);
    if (screen === 'work') step().update(dt, time);
    checkStep(dt);
    if (screen === 'work' && !busy()) {
      stageTime += dt;
      if (!helpOn && !pressed && stageTime > HELP_AFTER && profile.done > 0 && platform.rewardedAvailable && !erasing() && !(step() instanceof PickStep)) {
        helpOn = true;
        relayout(false);
      }
    }
    grime.update(dt);
    item!.scene.update(dt, time);
    particles.update(dt);
    if (screen === 'finale' && Math.random() < dt * 2) particles.sparks(1, 0.8);
    updateLight(dt);
    updateTool(dt);
  }

  function frame(dt: number) {
    time += dt;
    if (item && screen !== 'shop') updateBench(dt);

    const glide = 1 - Math.exp(-9 * dt);
    view.cx += (layout.cx - view.cx) * glide;
    view.cy += (layout.cy - view.cy) * glide;
    view.half += (layout.half - view.half) * glide;
    applyView();

    panel.update(dt, time);
    popup.update(dt, time);
    purse.update(dt, profile.coins, income > 0 || (screen !== 'work' && !settings && !theEnd));
    decor.update(dt, time, screen === 'shop' ? 0 : sceneUniforms.uniforms.uFlame[3]);
    if (!item || screen === 'shop') return;

    updateHand(dt);
    ui.update(dt, time, {
      view,
      step: screen === 'finale' ? steps().length : stepIndex,
      stepCount: steps().length,
      progress: leaving >= 0 ? 1 : step().progress(),
      tool: step().toolIndex,
      pulse: step().pulse,
      name: screen === 'work' && !popup.open ? words.names[work.kind] : '',
      showTools: screen === 'work' && tray().length > 0,
      showOffer: !!offer(),
      showHelp: screen === 'work' && helpOn && leaving < 0,
      turbo: work.turbo,
    });

    sinceSave += dt;
    if (saveDue && !pressed && sinceSave > SAVE_INTERVAL && !busy()) save();
  }

  // ------------------------------------------------------------ start

  audio.setEnabled(platform.isAudioEnabled());
  platform.onAudioEnabledChange((enabled) => audio.setEnabled(enabled));

  // Nothing of the game is shown until the save is known.
  const layers = [bench.mesh, stage, ui.view, panel.view, popup.view, purse.view];
  for (const layer of layers) layer.renderable = false;
  itemLayer.visible = held.visible = ui.view.visible = false;
  layout = computeLayout(app.screen.width, app.screen.height, 0);
  Object.assign(view, { cx: layout.cx, cy: layout.cy, half: layout.half });
  applyView();

  /** The first screen is on and the player may touch it. */
  let ready = false;
  /** The window has changed during a pause, when nothing may be drawn. */
  let resizeDue = false;
  function resized() {
    input.scale = fit();
    relayout(true);
    // Resizing clears the canvas.
    app.render();
  }

  platform.onPauseChange((paused) => {
    input.setPaused(paused || !ready);
    if (paused) {
      telemetry.paused();
      release();
      audio.setPaused(true);
      if (ready) save();
      return;
    }
    // Before the sound comes back: it may have been muted meanwhile.
    audio.setEnabled(platform.isAudioEnabled());
    audio.setPaused(false);
    if (resizeDue) resized();
    resizeDue = false;
  });

  platform.progress(70);
  const [text, language] = await Promise.all([platform.load(), platform.language()]);
  // From here to gameReady() everything runs in one go, so no pause can get in between.
  await platform.resumed();
  setLanguage(language);
  ui.localize();
  const saved = parseSave(text);
  if (saved) {
    profile = saved.profile;
    // Coins are credited right away; the popup only offers to double them.
    const away = pendingIncome(profile, Date.now());
    if (away >= INCOME_POPUP) income = collectIncome(profile, Date.now());
  }
  audio.setVolume('toolSound', profile.toolSound);
  audio.setVolume('chimes', profile.chimes);
  audio.setVolume('music', profile.music);
  audio.setMuted(!profile.sound);
  purse.reset(profile.coins);
  // Playtest shortcut: ?item=box&step=3 opens a stage directly.
  const query = new URLSearchParams(import.meta.env.DEV ? location.search : '');
  const jump = Number(query.get('step'));
  const kind = [...STORY, 'order' as const].find((k) => k === query.get('item'));
  if (kind || jump) {
    const number = (key: string, fallback: number) => Number(query.get(key) ?? fallback);
    load({ ...newWork(kind ?? 'watch', number('seed', 1), query.has('gold')), size: number('size', 0), client: number('client', -1), wish: number('wish', -1), step: Math.max(0, jump - 1) });
  } else if (saved && (!saved.work || saved.shop)) {
    openShop(saved.work);
  } else {
    load(saved?.work ?? newWork('watch', Date.now() % 1e9));
    // The very first gesture is shown at once.
    if (!saved) idle = IDLE_HINT;
  }
  if (import.meta.env.DEV) {
    // Read-only peek for automated playthroughs; removed from production builds.
    Object.assign(window, {
      __game: {
        state: () => ({ screen, type: item && step().constructor.name, kind: work.kind, step: stepIndex, steps: item?.steps.length, progress: item && step().progress(), leaving, sub: item && step().save(), tip, view, turbo: work.turbo, profile, buttons: openPanel()?.list() ?? [], tools: layout.toolButtons, tray: item && screen === 'work' ? tray() : [], offer: item && offer(), helpOn, parked, gear: ui.gearRect, popup: popup.open }),
        hint: (t: number) => step().hint(t),
      },
    });
  }
  input.scale = fit();
  relayout(true);

  window.addEventListener('resize', () => {
    if (platform.paused()) resizeDue = true;
    else resized();
  });
  app.ticker.remove(animateLoading);
  loading.destroy({ children: true });
  for (const layer of layers) layer.renderable = true;
  app.render();
  app.ticker.add((ticker) => {
    telemetry.frame(ticker.elapsedMS, !busy());
    frame(Math.min(ticker.deltaMS / 1000, 0.05));
  });
  ready = true;
  input.setPaused(false);
  platform.gameReady();
}

void start();

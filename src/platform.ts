/// <reference types="vite/client" />
/** Version from package.json, put in by Vite. */
declare global {
  const __GAME_VERSION__: string;
}

/** Thin wrapper over the YouTube Playables SDK and, in the Playgama build, the Playgama Bridge. Outside both the dev server falls back to browser APIs. */

/** The build made with `vite build --mode playgama`. */
export const PLAYGAMA = import.meta.env.MODE === 'playgama';

export type RewardId = 'double_coins' | 'gold_box' | 'turbo_brush' | 'secret_slot' | 'double_offline' | 'power_tool' | 'master_help' | 'daily_gift' | 'open_level';

interface YtGame {
  IN_PLAYABLES_ENV: boolean;
  game: {
    firstFrameReady(): void;
    gameReady(): void;
    loadData(): Promise<string>;
    saveData(data: string): Promise<void>;
  };
  ads?: {
    requestInterstitialAd(): Promise<void>;
    requestRewardedAd(rewardId: string): Promise<boolean>;
  };
  health?: { logError(): void };
  system: {
    getLanguage?(): Promise<string>;
    isAudioEnabled(): boolean;
    onAudioEnabledChange(cb: (enabled: boolean) => void): void;
    onPause(cb: () => void): void;
    onResume(cb: () => void): void;
  };
}

/** The used part of Playgama Bridge v2. */
interface Bridge {
  isInitialized: boolean;
  EVENT_NAME: Record<'AUDIO_STATE_CHANGED' | 'PAUSE_STATE_CHANGED' | 'REWARDED_STATE_CHANGED', string>;
  setGameLoadingProgress(percent: number): void;
  platform: {
    language: string;
    isAudioEnabled: boolean;
    isPaused: boolean;
    sendMessage(message: string, options?: { level: string }): Promise<unknown>;
    on(event: string, cb: (value: boolean) => void): void;
  };
  storage: {
    get(keys: string[], parse: boolean): Promise<(string | null)[]>;
    set(keys: string[], values: string[]): Promise<void>;
  };
  analytics?: { send(event: string, data?: Record<string, string | number | boolean>): unknown };
  advertisement: {
    isRewardedSupported: boolean;
    isInterstitialSupported: boolean;
    showInterstitial(placement: string): void;
    showRewarded(placement: string): void;
    on(event: string, cb: (state: string) => void): void;
  };
}

/** Ready before this module is loaded, see playgama.ts. Stays undefined when it could not start: the game is still playable then. */
const loadedBridge = PLAYGAMA ? (globalThis as { bridge?: Bridge }).bridge : undefined;
const pg = loadedBridge?.isInitialized ? loadedBridge : undefined;
/** The dev server without any platform. */
const local = import.meta.env.DEV && !PLAYGAMA;

const sdk = (globalThis as { ytgame?: YtGame }).ytgame;
const yt = sdk?.IN_PLAYABLES_ENV ? sdk : undefined;
const LOCAL_KEY = 'second-life';
const PLAYGAMA_KEY = 'save';

/** Saving before a successful load could overwrite real progress, so it stays off until then. */
let loaded = false;

/** Outside YouTube there are no ads; the dev server pretends so that rewards can be tried. */
const simulated = !yt && local;
const simulate = (what: string) =>
  new Promise<void>((done) => {
    console.info(`[ads] simulated ${what}`);
    setTimeout(done, 700);
  });

if (yt) {
  const report = () => yt.health?.logError();
  addEventListener('error', report);
  addEventListener('unhandledrejection', report);
}

/** YouTube may pause the game before it has loaded, so the state is tracked from the very start. */
let paused = false;
const pauseListeners = new Set<(paused: boolean) => void>();
function setPaused(value: boolean) {
  if (paused === value) return;
  paused = value;
  for (const listener of [...pauseListeners]) listener(value);
}
if (yt) {
  yt.system.onPause(() => setPaused(true));
  yt.system.onResume(() => setPaused(false));
} else if (pg) {
  paused = pg.platform.isPaused;
  pg.platform.on(pg.EVENT_NAME.PAUSE_STATE_CHANGED, setPaused);
} else if (local) {
  // YouTube forbids the Page Visibility API: only the dev server uses it.
  document.addEventListener('visibilitychange', () => setPaused(document.hidden));
}

/** Resolves at once, or as soon as YouTube lets the game go on. */
async function resumed(): Promise<void> {
  if (!paused) return;
  await new Promise<void>((done) => {
    const listener = () => {
      pauseListeners.delete(listener);
      done();
    };
    pauseListeners.add(listener);
  });
  // The game may have been paused again in the meantime.
  return resumed();
}

/** One more try after a while: the cloud may be unavailable for a moment. */
async function read(): Promise<string | null> {
  const get = pg ? async () => (await pg.storage.get([PLAYGAMA_KEY], false))[0] : yt?.game.loadData;
  if (!get) return local ? localStorage.getItem(LOCAL_KEY) : null;
  try {
    return await get();
  } catch {
    await wait(600);
    await resumed();
    return get();
  }
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The Bridge tells about the ad by events; only the state `rewarded` earns the reward. */
let adEnded: ((earned: boolean) => void) | null = null;
let adEarned = false;
pg?.advertisement.on(pg.EVENT_NAME.REWARDED_STATE_CHANGED, (state) => {
  if (state === 'rewarded') adEarned = true;
  if (state !== 'closed' && state !== 'failed') return;
  adEnded?.(adEarned);
  adEnded = null;
});

function showRewarded(id: RewardId): Promise<boolean> {
  return new Promise((done) => {
    adEnded?.(false);
    adEarned = false;
    adEnded = done;
    pg!.advertisement.showRewarded(id);
  });
}

async function requestReward(id: RewardId): Promise<boolean> {
  try {
    if (pg) return await showRewarded(id);
    if (yt?.ads) return (await yt.ads.requestRewardedAd(id)) === true;
    if (!simulated) return false;
    await simulate(id);
    return true;
  } catch (error) {
    console.warn('Rewarded ad failed', error);
    return false;
  }
}

let started = false;
let waiting: (() => void) | undefined;

function message(id: string, options?: { level: string }) {
  pg?.platform.sendMessage(id, options)?.catch((error: unknown) => console.warn('Message was not sent', id, error));
}

export const platform = {
  rewardedAvailable: !!pg?.advertisement.isRewardedSupported || !!yt?.ads || simulated,

  /** Resolves to true only when the player has earned the reward, and not before the pause for the ad is over. Never rejects. */
  async rewarded(id: RewardId): Promise<boolean> {
    const earned = await requestReward(id);
    await resumed();
    return earned;
  },

  async interstitial(): Promise<void> {
    try {
      if (pg?.advertisement.isInterstitialSupported) pg.advertisement.showInterstitial('item_done');
      else if (yt?.ads) await yt.ads.requestInterstitialAd();
      else if (simulated) await simulate('interstitial');
    } catch (error) {
      console.warn('Interstitial ad failed', error);
    }
  },

  firstFrameReady: () => yt?.game.firstFrameReady(),
  gameReady() {
    yt?.game.gameReady();
    pg?.setGameLoadingProgress(100);
    message('game_ready');
    started = true;
    waiting?.();
  },

  /** Loading progress in percent, shown by the Bridge. */
  progress: (percent: number) => pg?.setGameLoadingProgress(Math.round(percent)),
  /** Work on an item has started or ended. */
  level(event: 'level_started' | 'level_completed', level: string) {
    // The first item is on the bench a moment before the game is ready.
    if (started) message(event, { level });
    else waiting = () => message(event, { level });
  },

  /** An anonymous event for the statistics of Playgama. The game never depends on it. */
  track(event: string, data?: Record<string, string | number | boolean>) {
    try {
      pg?.analytics?.send(event, data);
    } catch (error) {
      console.warn('Event was not sent', event, error);
    }
  },

  /** Language of the platform interface as a BCP-47 tag. Never rejects and never holds the start for long. */
  async language(): Promise<string> {
    if (pg) return pg.platform.language || 'en';
    if (!yt) return local ? (new URLSearchParams(location.search).get('lang') ?? 'ru') : 'en';
    try {
      return (await Promise.race([yt.system.getLanguage?.(), wait(1500)])) || 'en';
    } catch (error) {
      console.warn('Language is unknown', error);
      return 'en';
    }
  },

  isAudioEnabled: () => pg?.platform.isAudioEnabled ?? yt?.system.isAudioEnabled() ?? true,
  onAudioEnabledChange: (cb: (enabled: boolean) => void) => (pg ? pg.platform.on(pg.EVENT_NAME.AUDIO_STATE_CHANGED, cb) : yt?.system.onAudioEnabledChange(cb)),

  paused: () => paused,
  resumed,
  /** Also reports a pause that has begun before the call. */
  onPauseChange(cb: (paused: boolean) => void) {
    pauseListeners.add(cb);
    if (paused) cb(true);
  },

  /** Returns an empty string when there is no save or it could not be read. */
  async load(): Promise<string> {
    try {
      const data = await read();
      loaded = true;
      return data ?? '';
    } catch (error) {
      console.warn('Save could not be loaded, progress will not be stored', error);
      return '';
    }
  },

  async save(data: string): Promise<void> {
    if (!loaded) return;
    try {
      if (pg) await pg.storage.set([PLAYGAMA_KEY], [data]);
      else if (yt) await yt.game.saveData(data);
      else if (local) localStorage.setItem(LOCAL_KEY, data);
    } catch (error) {
      console.warn('Save failed', error);
    }
  },
};

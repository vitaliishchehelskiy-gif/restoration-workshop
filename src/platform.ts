/// <reference types="vite/client" />
/** Thin wrapper over the YouTube Playables SDK. Outside YouTube it falls back to browser APIs. */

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

const sdk = (globalThis as { ytgame?: YtGame }).ytgame;
const yt = sdk?.IN_PLAYABLES_ENV ? sdk : undefined;
const LOCAL_KEY = 'second-life';

/** Saving before a successful load could overwrite real progress, so it stays off until then. */
let loaded = false;

/** Outside YouTube there are no ads; the dev server pretends so that rewards can be tried. */
const simulated = !yt && import.meta.env.DEV;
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
} else if (import.meta.env.DEV) {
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
  if (!yt) return import.meta.env.DEV ? localStorage.getItem(LOCAL_KEY) : null;
  try {
    return await yt.game.loadData();
  } catch {
    await wait(600);
    await resumed();
    return yt.game.loadData();
  }
}

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function requestReward(id: RewardId): Promise<boolean> {
  try {
    if (yt?.ads) return (await yt.ads.requestRewardedAd(id)) === true;
    if (!simulated) return false;
    await simulate(id);
    return true;
  } catch (error) {
    console.warn('Rewarded ad failed', error);
    return false;
  }
}

export const platform = {
  rewardedAvailable: !!yt?.ads || simulated,

  /** Resolves to true only when the player has earned the reward, and not before the pause for the ad is over. Never rejects. */
  async rewarded(id: RewardId): Promise<boolean> {
    const earned = await requestReward(id);
    await resumed();
    return earned;
  },

  async interstitial(): Promise<void> {
    try {
      if (yt?.ads) await yt.ads.requestInterstitialAd();
      else if (simulated) await simulate('interstitial');
    } catch (error) {
      console.warn('Interstitial ad failed', error);
    }
  },

  firstFrameReady: () => yt?.game.firstFrameReady(),
  gameReady: () => yt?.game.gameReady(),

  /** Language of the YouTube interface as a BCP-47 tag. Never rejects and never holds the start for long. */
  async language(): Promise<string> {
    if (!yt) return import.meta.env.DEV ? (new URLSearchParams(location.search).get('lang') ?? 'ru') : 'en';
    try {
      return (await Promise.race([yt.system.getLanguage?.(), wait(1500)])) || 'en';
    } catch (error) {
      console.warn('Language is unknown', error);
      return 'en';
    }
  },

  isAudioEnabled: () => yt?.system.isAudioEnabled() ?? true,
  onAudioEnabledChange: (cb: (enabled: boolean) => void) => yt?.system.onAudioEnabledChange(cb),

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
      if (yt) await yt.game.saveData(data);
      else if (import.meta.env.DEV) localStorage.setItem(LOCAL_KEY, data);
    } catch (error) {
      console.warn('Save failed', error);
    }
  },
};

import { platform } from './platform';

/** Anonymous marks for Playgama: how far players get and how smoothly the game runs. Elsewhere they go nowhere. */

/** Seconds of play in one report about the frame rate. */
const WINDOW = 30_000;
const TARGET_FPS = 60;

const round = (value: number) => Math.round(value * 10) / 10;

export class Telemetry {
  private stage: { item: string; step: number; number: number } | null = null;
  /** Playing time of the stage in seconds: pauses and menus do not count. */
  private played = 0;
  private helped = false;
  private touched = false;
  private sinceReady = 0;
  private frames: number[] = [];
  private active = 0;
  private windowStart = 0;

  private data(extra: Record<string, string | number | boolean> = {}) {
    const { item, step, number } = this.stage!;
    return { step_id: `${item}_${String(step + 1).padStart(2, '0')}`, level_id: item, step_index: step + 1, item_number: number, ...extra };
  }

  /** @param number which item of this player it is, starting with 1 */
  started(item: string, step: number, number: number) {
    this.stage = { item, step, number };
    this.played = 0;
    this.helped = false;
    platform.track('progression_started', this.data());
  }

  completed() {
    if (!this.stage) return;
    platform.track('progression_completed', this.data({ duration_sec: Math.round(this.played), helped: this.helped }));
    this.stage = null;
  }

  /** The player went to the workshop without finishing the item. */
  left() {
    if (this.stage) platform.track('progression_failed', this.data({ duration_sec: Math.round(this.played), reason: 'left' }));
    this.stage = null;
  }

  /** An ad has skipped the stage. */
  help() {
    this.helped = true;
  }

  /** The very first touch: tells those who saw the game and left from those who tried it. */
  touch() {
    if (this.touched) return;
    this.touched = true;
    platform.track('first_touch', { after_sec: Math.round(this.sinceReady) });
  }

  /** What the player chose when the item was ready. */
  next(choice: 'next_item' | 'workshop', number: number) {
    platform.track('item_done_choice', { choice, item_number: number });
  }

  /** @param ms real length of the frame @param playing the item is on the bench and no window covers it */
  frame(ms: number, playing: boolean) {
    this.sinceReady += Math.min(ms, 1000) / 1000;
    if (!playing) return;
    if (this.stage) this.played += Math.min(ms, 1000) / 1000;
    if (!this.frames.length) this.windowStart = performance.now() - ms;
    this.frames.push(ms);
    this.active += ms;
    if (this.active >= WINDOW) this.report();
  }

  /** The frame after a pause is as long as the pause: it is not a hitch, so the count starts anew. */
  paused() {
    this.frames = [];
    this.active = 0;
  }

  private report() {
    const times = this.frames.sort((a, b) => a - b);
    const at = (share: number) => times[Math.min(times.length - 1, Math.floor(times.length * share))];
    const over = (limit: number) => times.filter((ms) => ms > limit).length;
    platform.track('performance_sample', {
      target_fps: TARGET_FPS,
      window_ms: Math.round(performance.now() - this.windowStart),
      active_ms: Math.round(this.active),
      frame_count: times.length,
      fps_avg: round((times.length * 1000) / this.active),
      fps_p10: round(1000 / at(0.9)),
      frame_time_p50_ms: round(at(0.5)),
      frame_time_p95_ms: round(at(0.95)),
      frame_time_p99_ms: round(at(0.99)),
      frame_time_max_ms: round(times[times.length - 1]),
      frames_over_50ms: over(50),
      frames_over_100ms: over(100),
      frames_over_250ms: over(250),
      frames_over_500ms: over(500),
      frames_over_1000ms: over(1000),
      game_version: __GAME_VERSION__,
    });
    this.paused();
  }
}

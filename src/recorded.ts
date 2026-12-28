import { Mixer, type SoundGroup, type Sounds } from './audio';
import type { RubId } from './tools';

/** Real recordings instead of synthesis, for the Playgama build. The files are made by tools/build-sounds.py. */

const SHOTS = [
  'tap', 'pickup', 'ratchet', 'crack1', 'crack2', 'crack3', 'pop', 'snap', 'boing', 'whoosh1', 'whoosh2', 'clink1', 'clink2', 'clink3',
  'bubble1', 'bubble2', 'bubble3', 'tick', 'clang', 'thump', 'coins', 'puff', 'done',
] as const;
const RUBS: readonly RubId[] = ['cloth', 'brush', 'scraper', 'polish', 'paint'];
const LOOPS = [...RUBS, 'static', 'motor', 'purr', 'music'] as const;
/** Recorded piano keys as MIDI numbers; the ones between are bent. */
const KEYS = Array.from({ length: 14 }, (_, i) => 48 + i * 4);

type ShotId = (typeof SHOTS)[number];
type LoopId = (typeof LOOPS)[number];

/** Seconds before and after a loop that only hide the padding of MP3. */
const MARGIN = 0.2;
/** Base loudness and the part added by a rough surface; evens out the recordings too. */
const LOUDNESS: Record<RubId, [number, number]> = {
  cloth: [0.55, 0.25], brush: [0.9, 0.8], scraper: [0.35, 0.6], polish: [1.2, 0.3], paint: [0.6, 0],
};
/** Crumb clicks per second on a thick crust. */
const CRUMBS: Record<RubId, number> = { cloth: 4, brush: 12, scraper: 22, polish: 0, paint: 0 };
const MUSIC_LEVEL = 0.42;

interface Voice { source: AudioBufferSourceNode; gain: GainNode }

export class RecordedAudio extends Mixer implements Sounds {
  private readonly buffers = new Map<string, AudioBuffer>();
  private voices: Partial<Record<LoopId, Voice>> = {};
  private grainDebt = 0;
  private tock = false;
  /** The melody is quiet until this moment of the audio clock. */
  private duckedUntil = 0;

  /** Runs behind the game, which never waits for it. A file that is late or fails only leaves its sound out. */
  async load() {
    // Decoding needs no permission to play.
    const decoder = new OfflineAudioContext(1, 1, 44100);
    const fetchAll = (names: readonly string[]) => Promise.all(names.map(async (name) => {
      try {
        const response = await fetch(`sounds/${name}.mp3`);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        this.buffers.set(name, await decoder.decodeAudioData(await response.arrayBuffer()));
        const loop = LOOPS.find((id) => id === name);
        if (loop && this.ctx) this.startLoop(loop);
      } catch (error) {
        console.warn('Sound is missing', name, error);
      }
    }));
    await fetchAll([...SHOTS, ...LOOPS.filter((id) => id !== 'music')]);
    await fetchAll(KEYS.map((key) => `note${key}`));
    // The melody is more than half of all the bytes.
    await fetchAll(['music']);
  }

  protected build() {
    super.build();
    // The ones still on their way start by themselves, see load().
    for (const id of LOOPS) this.startLoop(id);
  }

  private startLoop(id: LoopId) {
    this.loop(id, id === 'music' ? 'music' : id === 'static' || id === 'purr' ? 'chimes' : 'toolSound');
    if (id === 'music') this.voices.music?.gain.gain.setTargetAtTime(MUSIC_LEVEL, Math.max(this.ctx!.currentTime, this.duckedUntil), 0.8);
  }

  private loop(id: LoopId, group: SoundGroup) {
    const buffer = this.buffers.get(id);
    if (!buffer || this.voices[id]) return;
    const source = this.ctx!.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = MARGIN;
    source.loopEnd = buffer.duration - MARGIN;
    const gain = this.ctx!.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(this.buses[group]);
    source.start(0, MARGIN);
    this.voices[id] = { source, gain };
  }

  private shot(name: ShotId | `note${number}`, level: number, rate = 1, delay = 0, group: SoundGroup = 'chimes', bendTo = rate) {
    const buffer = this.buffers.get(name);
    if (!this.ctx || !buffer) return;
    const t = this.ctx.currentTime + delay;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(rate, t);
    if (bendTo !== rate) source.playbackRate.exponentialRampToValueAtTime(bendTo, t + 0.22);
    const gain = this.ctx.createGain();
    gain.gain.value = level;
    source.connect(gain).connect(this.buses[group]);
    source.start(t);
  }

  /** One of the takes, a little higher or lower every time. */
  private take(names: readonly ShotId[], level: number, rate = 1, delay = 0, group: SoundGroup = 'chimes') {
    this.shot(names[Math.floor(Math.random() * names.length)], level * (0.8 + Math.random() * 0.2), rate * (0.94 + Math.random() * 0.12), delay, group);
  }

  /** The melody steps back for a tune of the game itself. */
  private duck(seconds: number) {
    const music = this.voices.music?.gain.gain;
    if (!this.ctx || !music) return;
    const now = this.ctx.currentTime;
    this.duckedUntil = Math.max(this.duckedUntil, now + seconds);
    music.cancelScheduledValues(now);
    music.setTargetAtTime(0.04, now, 0.12);
    music.setTargetAtTime(MUSIC_LEVEL, this.duckedUntil, 0.9);
  }

  friction(tool: RubId, speed: number, grit: number, dt: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, speed / 6);
    for (const id of RUBS) {
      const voice = this.voices[id];
      if (!voice) continue;
      const active = id === tool ? Math.pow(s, 0.75) : 0;
      const [quiet, rough] = LOUDNESS[id];
      voice.gain.gain.setTargetAtTime(active * (quiet + rough * grit), now, active > 0 ? 0.03 : 0.05);
      if (active) voice.source.playbackRate.setTargetAtTime(0.8 + 0.4 * s + (1 - grit) * 0.15, now, 0.05);
    }
    // Individual crumbs breaking off.
    this.grainDebt = Math.min(3, this.grainDebt + (speed > 0.05 ? grit * CRUMBS[tool] * (0.3 + s) * dt : 0));
    while (this.grainDebt >= 1) {
      this.grainDebt--;
      this.take(['crack1', 'crack2', 'crack3'], tool === 'scraper' ? 0.3 : 0.12, 1.2, Math.random() * 0.03, 'toolSound');
    }
  }

  motor(pitch: number, load = 0) {
    const voice = this.voices.motor;
    if (!this.ctx || !voice) return;
    const now = this.ctx.currentTime;
    voice.gain.gain.setTargetAtTime(pitch ? 0.28 : 0, now, 0.05);
    // The drill turns at 92, the ultrasound at 240: squeeze them into what still sounds like a motor.
    if (pitch) voice.source.playbackRate.setTargetAtTime(Math.sqrt(pitch / 150) * (1 - 0.18 * load), now, 0.06);
  }

  tap() { this.take(['tap'], 0.35, 1, 0, 'toolSound'); }
  pickup() { this.take(['pickup'], 0.4); }

  ratchet(level: number, pitch = 1) {
    this.onImpact?.(5);
    this.take(['ratchet'], Math.min(0.8, level * 1.4), pitch);
  }

  crack(level: number) { this.take(['crack1', 'crack2', 'crack3'], level * 0.9, 0.8); }

  pop() {
    this.onImpact?.(25);
    this.take(['pop'], 0.8);
    this.take(['snap'], 0.4);
  }

  snap() {
    this.onImpact?.(18);
    this.take(['snap'], 0.7);
  }

  boing() {
    this.onImpact?.(12);
    this.take(['boing'], 0.35);
  }

  whoosh() { this.take(['whoosh1', 'whoosh2'], 0.4); }

  clink() {
    this.onImpact?.(8);
    this.take(['clink1', 'clink2', 'clink3'], 0.45);
  }

  bubble() { this.take(['bubble1', 'bubble2', 'bubble3'], 0.4, 1.1); }

  tick() {
    this.tock = !this.tock;
    this.shot('tick', 0.4, this.tock ? 1 : 0.85);
  }

  /** The nearest recorded piano key, bent to the exact pitch. */
  private key(freq: number, level: number, delay = 0, bend = 1) {
    const wanted = 69 + 12 * Math.log2(freq / 440);
    const key = KEYS[Math.max(0, Math.min(KEYS.length - 1, Math.round((wanted - KEYS[0]) / 4)))];
    const rate = 2 ** ((wanted - key) / 12);
    this.shot(`note${key}`, level, rate, delay, 'chimes', rate * bend);
  }

  note(freq: number, level = 0.12) {
    this.duck(2);
    this.key(freq, level * 4);
  }

  twang(freq: number) {
    this.onImpact?.(10);
    this.duck(1.5);
    this.key(freq * 1.06, 0.4, 0, 0.88);
  }

  hiss(level: number) {
    if (level > 0) this.duck(0.5);
    if (this.ctx) this.voices.static?.gain.gain.setTargetAtTime(level * 4, this.ctx.currentTime, 0.05);
  }

  clang(clean: number) {
    this.onImpact?.(22);
    this.take(['clang'], 0.5, 0.75 + clean * 0.35);
  }

  puff(level: number) {
    this.onImpact?.(10);
    this.take(['puff'], 0.4 + level * 0.3, 0.7 + level * 0.3);
  }

  /** Two slow breaths. */
  purr() {
    this.onImpact?.(30);
    const voice = this.voices.purr;
    if (!this.ctx || !voice) return;
    const now = this.ctx.currentTime;
    const { gain } = voice.gain;
    voice.source.playbackRate.value = 0.75;
    gain.cancelScheduledValues(now);
    for (const at of [0, 0.85]) {
      gain.setTargetAtTime(0.22, now + at, 0.15);
      gain.setTargetAtTime(0, now + at + 0.5, 0.12);
    }
  }

  heartbeat() {
    this.onImpact?.(16);
    this.shot('thump', 0.9);
    this.shot('thump', 0.6, 0.88, 0.21);
  }

  coins() { this.take(['coins'], 0.35); }
  ignite() { this.take(['puff'], 0.5, 0.7); }
  crackle() { this.take(['crack1', 'crack2'], 0.12, 1.3); }

  layerDone() {
    this.key(784, 0.45);
    this.key(1175, 0.4, 0.1);
  }

  itemDone() {
    this.duck(2.6);
    this.shot('done', 0.6);
  }
}

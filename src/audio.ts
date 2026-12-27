import type { RubId } from './tools';

/** Base loudness and the part added by a rough surface. */
const LOUDNESS: Record<RubId, [number, number]> = {
  cloth: [0.26, 0.12], brush: [0.3, 0.25], scraper: [0.2, 0.4], polish: [0.26, 0.08], paint: [0.2, 0],
};
/** Crumb clicks per second on a thick crust. */
const CRUMBS: Record<RubId, number> = { cloth: 5, brush: 16, scraper: 38, polish: 0, paint: 0 };

/** Friction and motors; clicks, bells and tunes; the background melody, which only recorded sounds have. */
export type SoundGroup = 'toolSound' | 'chimes' | 'music';
/** Volume steps in the settings, 0 = silent. */
export const MAX_VOLUME = 3;
/** Even steps for the ear. */
const loudness = (volume: number) => (volume / MAX_VOLUME) ** 2;

interface Voice { gain: GainNode; source: AudioBufferSourceNode; filters: BiquadFilterNode[]; base: number[] }

/** The output with its volumes, shared by the synthesised and the recorded sounds. */
export abstract class Mixer {
  protected ctx?: AudioContext;
  private master!: GainNode;
  /** The groups with their own volume in the settings. */
  protected buses!: Record<SoundGroup, GainNode>;
  private volumes: Record<SoundGroup, number> = { toolSound: MAX_VOLUME, chimes: MAX_VOLUME, music: MAX_VOLUME };
  private enabled = true;
  private muted = false;
  private paused = false;

  /** Discrete events can also be felt: milliseconds of vibration. */
  onImpact?: (ms: number) => void;

  /** Browsers only allow audio after a user gesture, so call this from input handlers. */
  unlock() {
    if (!this.ctx) this.build();
    if (!this.paused && this.ctx!.state !== 'running') void this.ctx!.resume();
  }

  /** What the platform allows. */
  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    this.applyMaster();
  }

  /** What the player has chosen. */
  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyMaster();
  }

  private get level() { return this.enabled && !this.muted ? 0.9 : 0; }

  private applyMaster() {
    if (!this.ctx) return;
    const { gain } = this.master;
    const now = this.ctx.currentTime;
    gain.cancelScheduledValues(now);
    // The clock stands still during a pause: a fade would be heard after it.
    if (this.paused) gain.setValueAtTime(this.level, now);
    else gain.setTargetAtTime(this.level, now, 0.02);
  }

  /** Never louder than the YouTube setting allows: the master stays behind all groups. */
  setVolume(group: SoundGroup, volume: number) {
    this.volumes[group] = volume;
    if (this.ctx) this.buses[group].gain.setTargetAtTime(loudness(volume), this.ctx.currentTime, 0.02);
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (this.ctx) void (paused ? this.ctx.suspend() : this.ctx.resume());
  }

  protected build() {
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = this.level;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    this.master.connect(limiter).connect(ctx.destination);
    const bus = (group: SoundGroup) => {
      const gain = ctx.createGain();
      gain.gain.value = loudness(this.volumes[group]);
      gain.connect(this.master);
      return gain;
    };
    this.buses = { toolSound: bus('toolSound'), chimes: bus('chimes'), music: bus('music') };
  }
}

/** All sounds are synthesised. Loudness and pitch of friction follow the tool speed. */
export class GameAudio extends Mixer {
  private noise!: AudioBuffer;
  private voices!: Record<RubId, Voice>;
  private static!: Voice;
  private engine!: { osc: OscillatorNode; gain: GainNode };
  private grainDebt = 0;

  protected build() {
    super.build();
    const ctx = this.ctx!;
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const samples = this.noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    this.voices = {
      // Soft, wide and airy.
      brush: this.createVoice([[900, 0.5, 0.5], [3400, 0.7, 0.6]]),
      // Narrow resonances: metal edge over a rough crust.
      scraper: this.createVoice([[620, 2.2, 0.8], [2300, 5, 1.1], [5200, 7, 0.7]]),
      // Wet squeak on glass.
      cloth: this.createVoice([[700, 0.7, 0.45], [1750, 16, 1.6], [3100, 20, 0.8]]),
      // Soft rub with a hint of ringing metal.
      polish: this.createVoice([[1000, 0.6, 0.55], [4700, 14, 0.7]]),
      paint: this.createVoice([[1500, 0.5, 0.4]]),
    };
    this.static = this.createVoice([[1300, 0.4, 0.5], [3600, 3, 0.4]], 'chimes');

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    const muffle = ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 700;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    osc.connect(muffle).connect(gain).connect(this.buses.toolSound);
    osc.start();
    this.engine = { osc, gain };
  }

  private createVoice(bands: [freq: number, q: number, level: number][], group: SoundGroup = 'toolSound'): Voice {
    const ctx = this.ctx!;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filters = bands.map(([freq, q, level]) => {
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = q;
      const trim = ctx.createGain();
      trim.gain.value = level;
      source.connect(filter).connect(trim).connect(gain);
      return filter;
    });
    gain.connect(this.buses[group]);
    source.start();
    return { gain, source, filters, base: bands.map((b) => b[0]) };
  }

  /**
   * @param speed tool speed in item half-sizes per second, 0 when lifted
   * @param grit  0 = clean metal, 1 = thick crust under the tool
   */
  friction(tool: RubId, speed: number, grit: number, dt: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const s = Math.min(1, speed / 6);
    for (const key of Object.keys(this.voices) as RubId[]) {
      const voice = this.voices[key];
      const active = key === tool ? Math.pow(s, 0.75) : 0;
      const [quiet, rough] = LOUDNESS[key];
      const level = quiet + rough * grit;
      // Stick-slip flutter so the noise does not sound like a constant hiss.
      const flutter = 0.7 + Math.random() * 0.6;
      voice.gain.gain.setTargetAtTime(active * level * flutter, now, active > 0 ? 0.018 : 0.04);
      if (active === 0) continue;
      const pitch = 0.75 + 0.65 * s + (1 - grit) * 0.35;
      voice.filters.forEach((f, i) => f.frequency.setTargetAtTime(voice.base[i] * pitch, now, 0.03));
    }
    // Individual crumbs breaking off.
    this.grainDebt = Math.min(3, this.grainDebt + (speed > 0.05 ? grit * CRUMBS[tool] * (0.3 + s) * dt : 0));
    while (this.grainDebt >= 1) {
      this.grainDebt--;
      this.grain(tool === 'scraper' ? 1800 : 3200, tool === 'scraper' ? 0.5 : 0.18, undefined, 'toolSound');
    }
  }

  /** Motor of a power tool; 0 = off, `load` bends the pitch down. */
  motor(pitch: number, load = 0) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.engine.gain.gain.setTargetAtTime(pitch ? 0.055 : 0, now, 0.05);
    if (pitch) this.engine.osc.frequency.setTargetAtTime(pitch * (1 - 0.18 * load), now, 0.06);
  }

  private grain(freq: number, level: number, length = 0.012 + Math.random() * 0.03, group: SoundGroup = 'chimes') {
    const ctx = this.ctx!;
    const t = ctx.currentTime + Math.random() * 0.02;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq * (0.6 + Math.random() * 1.6);
    filter.Q.value = 4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * (0.4 + Math.random() * 0.6), t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length);
    source.connect(filter).connect(gain).connect(this.buses[group]);
    source.start(t, Math.random() * 1.9, length + 0.01);
  }

  /** Tool touches the surface. */
  tap() {
    if (this.ctx) this.grain(1100, 0.55, 0.035, 'toolSound');
  }

  /** Tool picked up from the tray. */
  pickup() {
    this.bell(1250, 0.05, 0.12);
    if (this.ctx) this.grain(2400, 0.4, 0.03);
  }

  /** Toothed wheel or thread click. */
  ratchet(level: number, pitch = 1) {
    this.onImpact?.(5);
    if (!this.ctx) return;
    this.grain(2600 * pitch, level, 0.018);
    this.bell(2100 * pitch, level * 0.05, 0.05);
  }

  /** Dry crack of old glue. */
  crack(level: number) {
    if (this.ctx) this.grain(900 + Math.random() * 1500, level, 0.02 + Math.random() * 0.03);
  }

  /** Cover or glass suddenly coming loose. */
  pop() {
    this.onImpact?.(25);
    if (!this.ctx) return;
    this.grain(500, 1, 0.07);
    this.grain(2800, 0.7, 0.02);
    this.slide(320, 120, 0.09, 0.3);
  }

  /** Part sits down in its place. */
  snap() {
    this.onImpact?.(18);
    if (!this.ctx) return;
    this.grain(3000, 0.8, 0.014);
    this.slide(420, 260, 0.05, 0.22);
    this.bell(1568, 0.05, 0.35, 0.03);
  }

  boing() {
    this.onImpact?.(12);
    this.slide(190, 330, 0.16, 0.2);
    this.slide(330, 210, 0.18, 0.12, 0.13);
  }

  whoosh() {
    if (!this.ctx) return;
    for (let i = 0; i < 4; i++) this.grain(500 + i * 260, 0.22, 0.16 + i * 0.03);
  }

  /** Small metal part dropped in a tray. */
  clink() {
    this.onImpact?.(8);
    const f = 2300 + Math.random() * 900;
    this.bell(f, 0.07, 0.4);
    this.bell(f * 1.07, 0.035, 0.25, 0.07);
  }

  bubble() {
    const f = 320 + Math.random() * 520;
    this.slide(f, f * 1.9, 0.05 + Math.random() * 0.05, 0.1);
  }

  private tock = false;

  /** Movement beat, alternating two tones. */
  tick() {
    if (!this.ctx) return;
    this.tock = !this.tock;
    const pitch = this.tock ? 1 : 0.8;
    this.grain(3600 * pitch, 0.55, 0.012);
    this.bell(2700 * pitch, 0.02, 0.06);
  }

  /** Short sine glide: drops, springs and knocks. */
  private slide(from: number, to: number, length: number, level: number, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0005, t + length);
    osc.connect(gain).connect(this.buses.chimes);
    osc.start(t);
    osc.stop(t + length + 0.02);
  }

  /** One tooth of the music box comb. */
  note(freq: number, level = 0.12) {
    this.bell(freq, level, 1.9);
    if (this.ctx) this.grain(4200, level * 0.6, 0.008);
  }

  /** Bent tooth: short, dull and out of tune. */
  twang(freq: number) {
    this.onImpact?.(10);
    this.slide(freq * 1.06, freq * 0.93, 0.22, 0.14);
  }

  /** Radio static between the stations. */
  hiss(level: number) {
    if (this.ctx) this.static.gain.gain.setTargetAtTime(level * (0.7 + Math.random() * 0.5), this.ctx.currentTime, 0.05);
  }

  /** Hammer on sheet metal; `clean` 1 = the dent is gone. */
  clang(clean: number) {
    this.onImpact?.(22);
    if (!this.ctx) return;
    this.grain(1500, 1, 0.025);
    this.slide(300, 150, 0.08, 0.3);
    this.bell(430 + clean * 330, 0.1 + clean * 0.06, 0.25 + clean * 0.7);
  }

  /** Bellows breathe out. */
  puff(level: number) {
    this.onImpact?.(10);
    if (!this.ctx) return;
    for (let i = 0; i < 5; i++) this.grain(240 + level * 260 + i * 70, 0.3 + level * 0.25, 0.22);
  }

  purr() {
    this.onImpact?.(30);
    if (!this.ctx) return;
    for (let i = 0; i < 24; i++) this.slide(78 - (i % 12) * 2, 52, 0.06, 0.22 * Math.sin(((i % 12) / 12) * Math.PI), i * 0.065);
  }

  heartbeat() {
    this.onImpact?.(16);
    this.slide(95, 48, 0.13, 0.55);
    this.slide(80, 42, 0.15, 0.4, 0.21);
  }

  coins() {
    [1568, 1976, 2349].forEach((f, i) => this.bell(f, 0.06, 0.35, i * 0.07));
  }

  /** Flame catches: a soft breath and crackles. */
  ignite() {
    if (!this.ctx) return;
    for (let i = 0; i < 6; i++) this.grain(260 + i * 90, 0.35, 0.3);
  }

  crackle() {
    if (this.ctx) this.grain(1700, 0.12, 0.01);
  }

  layerDone() {
    this.bell(784, 0.13, 1.1);
    this.bell(1175, 0.11, 1.3, 0.1);
  }

  itemDone() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.bell(f, 0.13, 2.2, i * 0.11));
  }

  private bell(freq: number, level: number, decay: number, delay = 0) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    // Inharmonic partials of a small metal bar.
    [[1, 1], [2.76, 0.45], [5.4, 0.2]].forEach(([ratio, amount]) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = freq * ratio;
      const gain = ctx.createGain();
      const length = decay / Math.sqrt(ratio);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level * amount, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
      osc.connect(gain).connect(this.buses.chimes);
      osc.start(t);
      osc.stop(t + length + 0.05);
    });
  }
}

/** Everything the game asks of its sounds. */
export type Sounds = Pick<GameAudio, keyof GameAudio>;

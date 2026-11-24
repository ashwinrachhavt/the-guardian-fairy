/**
 * Procedural ambience on Web Audio: no audio files. Noise beds for creek, falls and wind; synthesized bird phrases,
 * night insects, the chickadee's two-note fee-bee, and footsteps. Recorded ambiences can replace beds later behind
 * the same levels. The context starts on the first user gesture (browser autoplay rules).
 */
import { ambienceLevels, type Surroundings } from './mix';
import { SHOP_CUES, type ShopCue, type ShopPart } from './shopCues';
import { POWER_CUES, type PowerCue } from './powerCues';

type Bed = { gain: GainNode };

/** a spoken line's own level, and what the world is held to under it (about -6 dB) */
const SPEECH_LEVEL = 1.1;
const SPEECH_DUCK = 0.5;

export class Ambience {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private world!: BiquadFilterNode;
  /** the world's sounds pass through here on their way out, so a spoken line can lower them */
  private underSpeech!: GainNode;
  private speaking: AudioBufferSourceNode | null = null;
  private readonly spoken = new Map<string, Promise<AudioBuffer>>();
  private beds!: Record<'creek' | 'falls' | 'wind' | 'insects', Bed>;
  private birdLevel = 0;
  private nextBird = 0;
  private readonly abort = new AbortController();
  volume = 0.8;

  constructor() {
    const start = () => this.start();
    window.addEventListener('pointerdown', start, { once: true, signal: this.abort.signal });
    window.addEventListener('keydown', start, { once: true, signal: this.abort.signal });
  }

  private start() {
    if (this.ctx) return;
    const ctx = (this.ctx = new AudioContext());
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);
    this.world = ctx.createBiquadFilter();
    this.world.type = 'lowpass';
    this.world.frequency.value = 18000;
    this.underSpeech = ctx.createGain();
    this.world.connect(this.underSpeech).connect(this.master);
    const noise = this.noiseBuffer(ctx);
    this.beds = {
      creek: this.bed(noise, [['bandpass', 1400, 0.6], ['highpass', 500, 0.7]]),
      falls: this.bed(noise, [['lowpass', 900, 0.5]]),
      wind: this.bed(noise, [['lowpass', 380, 0.4]]),
      insects: this.bed(noise, [['bandpass', 5200, 14]]),
    };
    // slow gusts on the wind bed
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.07;
    depth.gain.value = 0.04;
    lfo.connect(depth).connect(this.beds.wind.gain.gain);
    lfo.start();
  }

  private noiseBuffer(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private bed(noise: AudioBuffer, filters: [BiquadFilterType, number, number][]): Bed {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    let node: AudioNode = src;
    for (const [type, hz, q] of filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = hz;
      f.Q.value = q;
      node.connect(f);
      node = f;
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    node.connect(gain).connect(this.world);
    src.start();
    return { gain };
  }

  /** call every frame with where she stands */
  update(s: Surroundings) {
    const ctx = this.ctx;
    if (!ctx) return;
    const levels = ambienceLevels(s);
    const t = ctx.currentTime;
    for (const key of ['creek', 'falls', 'wind', 'insects'] as const) this.beds[key].gain.gain.setTargetAtTime(levels[key], t, 0.4);
    this.world.frequency.setTargetAtTime(levels.lowpassHz, t, 0.6);
    this.master.gain.setTargetAtTime(this.volume, t, 0.1);
    this.birdLevel = levels.birds;
    if (t >= this.nextBird) {
      this.nextBird = t + 1.5 + Math.random() * 5;
      if (this.birdLevel > 0.02) this.birdPhrase(this.birdLevel);
    }
  }

  /** one whistled note: a sine that glides between two pitches */
  private whistle(at: number, seconds: number, fromHz: number, toHz: number, level: number, pan = 0) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    osc.frequency.setValueAtTime(fromHz, at);
    osc.frequency.exponentialRampToValueAtTime(toHz, at + seconds);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0005, at + seconds);
    osc.connect(gain).connect(panner).connect(this.world);
    osc.start(at);
    osc.stop(at + seconds + 0.05);
  }

  private birdPhrase(level: number) {
    const t = this.ctx!.currentTime + 0.05;
    const base = 2400 + Math.random() * 2200;
    const pan = Math.random() * 1.6 - 0.8;
    const notes = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < notes; i++) this.whistle(t + i * 0.13, 0.09, base * (1 + Math.random() * 0.25), base * (0.85 + Math.random() * 0.3), level * 0.06, pan);
  }

  /** the Carolina chickadee's song and the opening of Granny's motif: two clear notes, the second a whole tone lower */
  feeBee() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.05;
    this.whistle(t, 0.42, 3950, 3900, 0.11, 0.2);
    this.whistle(t + 0.52, 0.48, 3500, 3440, 0.1, 0.2);
  }

  /**
   * Granny's motif (DESIGN_SYSTEM §9): it opens with the chickadee's falling whole tone and resolves upward.
   * broken: two detuned notes and silence. partial: the opening and half the answer. whole: the full phrase over a drone.
   */
  motif(stage: 'broken' | 'partial' | 'whole') {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.1;
    // a plucked string: a triangle with a fast attack and a long ring
    const pluck = (at: number, hz: number, level: number, ring: number) => {
      for (const [mult, gain] of [[1, 1], [2, 0.28], [3, 0.1]] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = hz * mult;
        g.gain.setValueAtTime(0, at);
        g.gain.linearRampToValueAtTime(level * gain, at + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0004, at + ring);
        osc.connect(g).connect(this.master);
        osc.start(at);
        osc.stop(at + ring + 0.05);
      }
    };
    const E5 = 659.25, D5 = 587.33, G4 = 392, B4 = 493.88, G5 = 783.99, A4 = 440;
    if (stage === 'broken') {
      pluck(t, E5 * 0.985, 0.09, 2.2);
      pluck(t + 1.1, D5 * 1.02, 0.07, 2.6);
      return;
    }
    const phrase: [number, number][] = [[0, E5], [0.55, D5], [1.3, G4], [1.75, B4]];
    if (stage === 'whole') phrase.push([2.2, D5], [2.75, G5], [3.9, E5], [4.45, D5], [5.2, B4], [5.75, G4]);
    for (const [at, hz] of phrase) pluck(t + at, hz, stage === 'whole' ? 0.13 : 0.1, 2.8);
    if (stage === 'whole') {
      for (const hz of [G4 / 2, D5 / 2, A4 / 4]) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = hz;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.05, t + 1.5);
        g.gain.linearRampToValueAtTime(0, t + 9);
        osc.connect(g).connect(this.master);
        osc.start(t);
        osc.stop(t + 9.2);
      }
    }
  }

  /** an animal's voice, whoever is holding it: frog croak, raven caw, hummingbird hum, deer bellow */
  voice(kind: 'frog' | 'raven' | 'hummingbird' | 'deer') {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.03;
    const tone = (type: OscillatorType, at: number, seconds: number, fromHz: number, toHz: number, level: number, tremoloHz = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(fromHz, at);
      osc.frequency.exponentialRampToValueAtTime(toHz, at + seconds);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(level, at + 0.03);
      gain.gain.setValueAtTime(level, at + seconds * 0.7);
      gain.gain.linearRampToValueAtTime(0, at + seconds);
      osc.connect(gain);
      if (tremoloHz > 0) {
        // amplitude pulses give croaks and wing-hum their grain
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.type = 'square';
        lfo.frequency.value = tremoloHz;
        depth.gain.value = level * 0.9;
        lfo.connect(depth).connect(gain.gain);
        lfo.start(at);
        lfo.stop(at + seconds);
      }
      const shape = ctx.createBiquadFilter();
      shape.type = 'lowpass';
      shape.frequency.value = 2600;
      gain.connect(shape).connect(this.world);
      osc.start(at);
      osc.stop(at + seconds + 0.05);
    };
    if (kind === 'frog') for (const d of [0, 0.42]) tone('sawtooth', t + d, 0.3, 190, 150, 0.16, 28);
    if (kind === 'raven') for (const d of [0, 0.5]) tone('sawtooth', t + d, 0.33, 720, 520, 0.13, 70);
    if (kind === 'hummingbird') tone('triangle', t, 1.3, 210, 230, 0.12, 48);
    if (kind === 'deer') tone('sawtooth', t, 1.1, 330, 190, 0.14, 0);
  }

  footstep(running: boolean, onWater: boolean) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    const length = Math.floor(ctx.sampleRate * 0.09);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = onWater ? 2600 : 700 + Math.random() * 500;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = (running ? 0.2 : 0.12) * (0.8 + Math.random() * 0.4);
    src.connect(filter).connect(gain).connect(this.world);
    src.start(t);
  }

  /** the bookstore's small sounds: taking a book, sliding it home, the sign, the switches */
  shop(cue: ShopCue) {
    this.play(SHOP_CUES[cue]);
  }

  /** the powers' sounds: Listen drawing in, an orb leaving her hand and landing, a power given */
  power(cue: PowerCue) {
    this.play(POWER_CUES[cue]);
  }

  private play(parts: readonly ShopPart[]) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime + 0.02;
    for (const part of parts) {
      const at = t + part.at;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(part.level, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + part.seconds);
      if (part.kind === 'noise') {
        const length = Math.max(1, Math.floor(ctx.sampleRate * part.seconds));
        const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = part.filter;
        filter.Q.value = part.q;
        filter.frequency.setValueAtTime(part.hz, at);
        if (part.toHz) filter.frequency.exponentialRampToValueAtTime(part.toHz, at + part.seconds);
        src.connect(filter).connect(gain).connect(this.world);
        src.start(at);
      } else {
        const osc = ctx.createOscillator();
        osc.type = part.wave;
        osc.frequency.setValueAtTime(part.hz, at);
        osc.frequency.exponentialRampToValueAtTime(part.toHz, at + part.seconds);
        osc.connect(gain).connect(this.world);
        osc.start(at);
        osc.stop(at + part.seconds + 0.02);
      }
    }
  }

  /**
   * The forest speaks a recorded line over the world, which drops about 6 dB under it (DESIGN_SYSTEM §9). A new line
   * cuts off the one before. Before her first click or key there is no sound yet, and the line is only read.
   */
  speak(url: string) {
    const ctx = this.ctx;
    if (!ctx) return;
    let clip = this.spoken.get(url);
    if (!clip) {
      clip = fetch(url)
        .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(`${url}: ${response.status}`))))
        .then((bytes) => ctx.decodeAudioData(bytes));
      this.spoken.set(url, clip);
    }
    clip.then(
      (buffer) => {
        if (this.ctx !== ctx || ctx.state === 'closed') return;
        this.speaking?.stop();
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        const gain = ctx.createGain();
        gain.gain.value = SPEECH_LEVEL;
        src.connect(gain).connect(this.master);
        const t = ctx.currentTime;
        this.underSpeech.gain.setTargetAtTime(SPEECH_DUCK, t, 0.25);
        src.onended = () => {
          if (this.speaking !== src) return;
          this.speaking = null;
          this.underSpeech.gain.setTargetAtTime(1, ctx.currentTime, 0.6);
        };
        this.speaking = src;
        src.start(t + 0.05);
      },
      (error: unknown) => {
        // a missing recording must never break a beat: the line is still on screen
        this.spoken.delete(url);
        console.warn('voice line not played', error);
      },
    );
  }

  dispose() {
    this.abort.abort();
    void this.ctx?.close();
  }
}

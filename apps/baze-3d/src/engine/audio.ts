import { clamp, pick } from '../lib/utils';
import { getMood } from '../lib/moods';

type Chord = readonly number[];

/**
 * Procedural ambient pad — four detuned oscillators through a lowpass, a
 * feedback delay and a compressor. No audio files, no network, no latency.
 */
export class AmbientAudio {
  ctx: AudioContext | null = null;
  master: GainNode | null = null;
  filter: BiquadFilterNode | null = null;
  delay: DelayNode | null = null;
  lfo: OscillatorNode | null = null;
  on = false;
  voices: { o: OscillatorNode; g: GainNode; base: number }[] = [];
  private blipTimer: ReturnType<typeof setInterval> | null = null;

  init() {
    if (this.ctx) return;
    if (typeof window === 'undefined') return;
    const AC = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!AC) return;

    const ctx = (this.ctx = new AC());
    const master = (this.master = ctx.createGain());
    master.gain.value = 0;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -22;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.01;
    comp.release.value = 0.3;

    const filt = (this.filter = ctx.createBiquadFilter());
    filt.type = 'lowpass';
    filt.frequency.value = 1100;
    filt.Q.value = 0.7;

    const dly = (this.delay = ctx.createDelay(1.2));
    dly.delayTime.value = 0.42;
    const fb = ctx.createGain();
    fb.gain.value = 0.34;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;

    filt.connect(master);
    filt.connect(dly);
    dly.connect(fb);
    fb.connect(dly);
    dly.connect(wet);
    wet.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);

    // four detuned oscillators = one warm chord pad
    this.voices = getMood('chill').chord.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'sawtooth';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 6;
      const g = ctx.createGain();
      g.gain.value = 0.055 / (1 + i * 0.5);
      o.connect(g);
      g.connect(filt);
      o.start();
      return { o, g, base: f };
    });

    // slow filter sweep
    const lfo = (this.lfo = ctx.createOscillator());
    lfo.type = 'sine';
    lfo.frequency.value = 0.07;
    const lg = ctx.createGain();
    lg.gain.value = 320;
    lfo.connect(lg);
    lg.connect(filt.frequency);
    lfo.start();

    this.blipTimer = setInterval(() => {
      if (this.on) this.blip();
    }, 2600);
  }

  blip() {
    if (!this.ctx || !this.on) return;
    const ctx = this.ctx;
    const m = getMood('chill');
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = pick(m.chord as unknown as number[]) * pick([2, 3, 4, 2]);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.6);
    o.connect(g);
    g.connect(this.filter ?? this.master!);
    o.start();
    o.stop(ctx.currentTime + 1.7);
  }

  toggle(v?: boolean): boolean {
    this.init();
    if (!this.ctx || !this.master) return false;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    this.on = v === undefined ? !this.on : v;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.linearRampToValueAtTime(this.on ? 0.24 : 0, t + 0.5);
    return this.on;
  }

  retune(moodId: string) {
    if (!this.ctx) return;
    const m = getMood(moodId);
    const t = this.ctx.currentTime;
    this.voices.forEach((v, i) => {
      const next = (m.chord as Chord)[i];
      if (!next) return;
      v.base = next;
      v.o.frequency.cancelScheduledValues(t);
      v.o.frequency.setTargetAtTime(next, t, 0.35);
    });
    this.filter?.frequency.setTargetAtTime(m.cut, t, 0.5);
    this.lfo?.frequency.setTargetAtTime(m.lfo, t, 0.5);
  }

  /** Subtle one-shot swell when the oracle speaks. */
  duck() {
    if (!this.ctx || !this.master || !this.on) return;
    const t = this.ctx.currentTime;
    const g = this.master.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0.24, t);
    g.linearRampToValueAtTime(0.1, t + 0.25);
    g.linearRampToValueAtTime(0.24, t + 1.6);
  }

  dispose() {
    if (this.blipTimer) clearInterval(this.blipTimer);
    try {
      this.voices.forEach((v) => v.o.stop());
      this.lfo?.stop();
      void this.ctx?.close();
    } catch {
      /* already closed */
    }
    this.ctx = null;
  }

  /** Clamp helper kept local so callers tune in the same units as the mixer. */
  static level(v: number) {
    return clamp(v, 0, 1);
  }
}

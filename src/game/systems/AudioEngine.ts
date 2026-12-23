/**
 * Процедурный звук через Web Audio API: без единого аудиофайла.
 *  - уютный ambient (мягкие пэды + колокольчики) зациклен и планируется заранее;
 *  - короткие эффекты синтезируются на лету;
 *  - зацикленные шумы инструментов (машинка, вода, фен, шкаф) включаются на время работы.
 *
 * Всё обёрнуто в try/catch: если браузер заблокировал звук до первого тапа —
 * движок просто молчит, игра продолжает работать.
 */

export type SfxName =
  | 'click'
  | 'pop'
  | 'star'
  | 'coin'
  | 'heart'
  | 'purr'
  | 'whine'
  | 'panic'
  | 'snip'
  | 'foam'
  | 'towel'
  | 'success'
  | 'stage'
  | 'levelup'
  | 'quest'
  | 'error'
  | 'meow'
  | 'bark'
  | 'open'
  | 'close'
  | 'upgrade';

export type LoopName = 'clipper' | 'water' | 'dryer' | 'cabinet';

interface LoopHandle {
  gain: GainNode;
  sources: AudioScheduledSourceNode[];
  stop: () => void;
  on: boolean;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private loops = new Map<LoopName, LoopHandle>();
  private ambientOn = false;
  private ambientTimer: number | null = null;
  private ambientNext = 0;
  private ambientStep = 0;
  private _muted = false;
  private lastPlayed: Record<string, number> = {};

  get muted(): boolean {
    return this._muted;
  }

  get unlocked(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  /** Создаёт/возобновляет AudioContext. Вызывать из обработчика пользовательского жеста. */
  unlock(): void {
    try {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    } catch {
      /* звук недоступен */
    }
  }

  private init(): void {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    this.master = ctx.createGain();
    this.master.gain.value = this._muted ? 0 : 0.9;
    this.master.connect(ctx.destination);

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 4;
    comp.connect(this.master);

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 0.7;
    this.sfxBus.connect(comp);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.55;
    this.musicBus.connect(comp);

    // эхо для колокольчиков и приятных «звёздочек»
    const d = ctx.createDelay(1);
    d.delayTime.value = 0.36;
    const fb = ctx.createGain();
    fb.gain.value = 0.3;
    const wet = ctx.createGain();
    wet.gain.value = 0.28;
    d.connect(fb);
    fb.connect(d);
    d.connect(wet);
    wet.connect(comp);
    this.delayNode = d;

    // буфер белого шума на 2 секунды
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.ctx && this.master) {
      try {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
      } catch {
        /* ignore */
      }
    }
  }

  /* ============================ Примитивы ============================ */

  private tone(
    freq: number,
    start: number,
    dur: number,
    opts: {
      type?: OscillatorType;
      gain?: number;
      to?: number;
      attack?: number;
      bus?: 'sfx' | 'music';
      delaySend?: number;
      filter?: number;
      vibrato?: { rate: number; depth: number };
    } = {},
  ): void {
    const ctx = this.ctx;
    const bus = opts.bus === 'music' ? this.musicBus : this.sfxBus;
    if (!ctx || !bus) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = opts.type ?? 'sine';
      osc.frequency.setValueAtTime(freq, start);
      if (opts.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.to), start + dur);
      if (opts.vibrato) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = opts.vibrato.rate;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = opts.vibrato.depth;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        lfo.start(start);
        lfo.stop(start + dur + 0.05);
      }
      const g = ctx.createGain();
      const peak = opts.gain ?? 0.15;
      const attack = opts.attack ?? 0.008;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      let node: AudioNode = osc;
      if (opts.filter) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = opts.filter;
        osc.connect(f);
        node = f;
      }
      node.connect(g);
      g.connect(bus);
      if (opts.delaySend && this.delayNode) {
        const send = ctx.createGain();
        send.gain.value = opts.delaySend;
        g.connect(send);
        send.connect(this.delayNode);
      }
      osc.start(start);
      osc.stop(start + dur + 0.05);
    } catch {
      /* ignore */
    }
  }

  private noise(
    start: number,
    dur: number,
    opts: {
      gain?: number;
      type?: BiquadFilterType;
      freq?: number;
      toFreq?: number;
      q?: number;
      attack?: number;
    } = {},
  ): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !this.noiseBuffer) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = opts.type ?? 'bandpass';
      f.frequency.setValueAtTime(opts.freq ?? 1200, start);
      if (opts.toFreq) f.frequency.exponentialRampToValueAtTime(opts.toFreq, start + dur);
      f.Q.value = opts.q ?? 0.9;
      const g = ctx.createGain();
      const peak = opts.gain ?? 0.12;
      const attack = opts.attack ?? 0.006;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxBus);
      src.start(start);
      src.stop(start + dur + 0.05);
    } catch {
      /* ignore */
    }
  }

  /* ============================ Эффекты ============================ */

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this._muted) return;
    const t = ctx.currentTime + 0.005;
    // защита от спама одинаковыми звуками
    const now = performance.now();
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < 35) return;
    this.lastPlayed[name] = now;

    try {
      switch (name) {
        case 'click':
          this.tone(620, t, 0.08, { type: 'triangle', to: 880, gain: 0.16 });
          this.tone(1240, t + 0.01, 0.05, { gain: 0.05 });
          break;
        case 'pop':
          this.tone(520, t, 0.1, { type: 'sine', to: 300, gain: 0.18 });
          break;
        case 'star':
          this.tone(880, t, 0.16, { type: 'triangle', gain: 0.16, delaySend: 0.3 });
          this.tone(1174.7, t + 0.07, 0.22, { type: 'triangle', gain: 0.15, delaySend: 0.35 });
          this.tone(1760, t + 0.13, 0.25, { gain: 0.08, delaySend: 0.3 });
          break;
        case 'coin':
          this.tone(987.8, t, 0.07, { type: 'square', gain: 0.07, filter: 4000 });
          this.tone(1318.5, t + 0.06, 0.18, { type: 'square', gain: 0.07, filter: 5000, delaySend: 0.2 });
          break;
        case 'heart':
          this.tone(523.3, t, 0.16, { type: 'sine', gain: 0.16, to: 659.3 });
          this.tone(784, t + 0.08, 0.2, { type: 'sine', gain: 0.1, delaySend: 0.2 });
          break;
        case 'purr':
          this.tone(220, t, 0.32, {
            type: 'sawtooth',
            gain: 0.07,
            filter: 500,
            vibrato: { rate: 28, depth: 22 },
          });
          this.tone(330, t + 0.05, 0.26, { type: 'triangle', gain: 0.06, vibrato: { rate: 24, depth: 14 } });
          break;
        case 'whine':
          this.tone(880, t, 0.32, { type: 'sine', gain: 0.07, to: 560, vibrato: { rate: 7, depth: 35 } });
          break;
        case 'panic':
          this.tone(700, t, 0.45, { type: 'triangle', gain: 0.14, to: 170, vibrato: { rate: 12, depth: 40 } });
          this.noise(t, 0.35, { gain: 0.06, type: 'bandpass', freq: 900, toFreq: 300 });
          break;
        case 'snip':
          this.noise(t, 0.045, { gain: 0.14, type: 'highpass', freq: 3200 });
          this.tone(1900, t, 0.035, { type: 'square', gain: 0.04, filter: 6000 });
          break;
        case 'foam':
          this.noise(t, 0.12, { gain: 0.09, type: 'bandpass', freq: 1100, toFreq: 1900, q: 1.4 });
          this.tone(500 + Math.random() * 300, t + 0.02, 0.07, { type: 'sine', to: 900, gain: 0.05 });
          break;
        case 'towel':
          this.noise(t, 0.16, { gain: 0.08, type: 'bandpass', freq: 450, toFreq: 1500, q: 0.8 });
          break;
        case 'stage':
          this.tone(783.99, t, 0.16, { type: 'triangle', gain: 0.16, delaySend: 0.25 });
          this.tone(1046.5, t + 0.1, 0.26, { type: 'triangle', gain: 0.16, delaySend: 0.3 });
          break;
        case 'success': {
          const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
          notes.forEach((f, i) => {
            this.tone(f, t + i * 0.085, 0.34, { type: 'triangle', gain: 0.15, delaySend: 0.3 });
            this.tone(f / 2, t + i * 0.085, 0.34, { type: 'sine', gain: 0.07 });
          });
          break;
        }
        case 'levelup': {
          const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
          notes.forEach((f, i) => {
            this.tone(f, t + i * 0.09, 0.5, { type: 'triangle', gain: 0.16, delaySend: 0.35 });
          });
          this.tone(261.63, t, 0.9, { type: 'sine', gain: 0.1, attack: 0.15 });
          this.tone(392, t, 0.9, { type: 'sine', gain: 0.08, attack: 0.15 });
          break;
        }
        case 'quest':
          [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
            this.tone(f, t + i * 0.07, 0.28, { type: 'triangle', gain: 0.14, delaySend: 0.3 }),
          );
          break;
        case 'upgrade':
          [440, 554.37, 659.25, 880].forEach((f, i) =>
            this.tone(f, t + i * 0.06, 0.24, { type: 'triangle', gain: 0.14, delaySend: 0.25 }),
          );
          this.noise(t, 0.2, { gain: 0.05, type: 'highpass', freq: 3000 });
          break;
        case 'error':
          this.tone(190, t, 0.16, { type: 'triangle', gain: 0.14 });
          this.tone(150, t + 0.1, 0.18, { type: 'triangle', gain: 0.12 });
          break;
        case 'meow':
          this.tone(560, t, 0.14, { type: 'sawtooth', to: 820, gain: 0.09, filter: 1600 });
          this.tone(820, t + 0.12, 0.26, { type: 'sawtooth', to: 480, gain: 0.09, filter: 1500 });
          break;
        case 'bark':
          this.tone(260, t, 0.1, { type: 'square', to: 150, gain: 0.07, filter: 900 });
          this.noise(t, 0.08, { gain: 0.07, type: 'bandpass', freq: 700, q: 1.2 });
          this.tone(280, t + 0.15, 0.11, { type: 'square', to: 140, gain: 0.07, filter: 900 });
          this.noise(t + 0.15, 0.08, { gain: 0.07, type: 'bandpass', freq: 650, q: 1.2 });
          break;
        case 'open':
          this.noise(t, 0.18, { gain: 0.05, type: 'bandpass', freq: 500, toFreq: 1600, q: 0.7 });
          this.tone(660, t + 0.02, 0.1, { type: 'sine', to: 880, gain: 0.07 });
          break;
        case 'close':
          this.noise(t, 0.16, { gain: 0.05, type: 'bandpass', freq: 1500, toFreq: 450, q: 0.7 });
          this.tone(700, t, 0.09, { type: 'sine', to: 480, gain: 0.06 });
          break;
      }
    } catch {
      /* ignore */
    }
  }

  /* ============================ Циклы инструментов ============================ */

  setLoop(name: LoopName, on: boolean): void {
    if (on) this.startLoop(name);
    else this.stopLoop(name);
  }

  startLoop(name: LoopName): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const existing = this.loops.get(name);
    if (existing) {
      existing.on = true;
      try {
        existing.gain.gain.setTargetAtTime(this.loopLevel(name), ctx.currentTime, 0.08);
      } catch {
        /* ignore */
      }
      return;
    }
    if (ctx.state !== 'running') return;
    try {
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      gain.connect(this.sfxBus!);
      const sources: AudioScheduledSourceNode[] = [];
      const now = ctx.currentTime;

      const addNoise = (type: BiquadFilterType, freq: number, q: number, level: number, toFreq?: number) => {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer!;
        src.loop = true;
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = freq;
        if (toFreq) f.frequency.linearRampToValueAtTime(toFreq, now + 0.6);
        f.Q.value = q;
        const g = ctx.createGain();
        g.gain.value = level;
        src.connect(f);
        f.connect(g);
        g.connect(gain);
        src.start();
        sources.push(src);
        return g;
      };
      const addOsc = (type: OscillatorType, freq: number, level: number, filterFreq?: number) => {
        const osc = ctx.createOscillator();
        osc.type = type;
        osc.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.value = level;
        if (filterFreq) {
          const f = ctx.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.value = filterFreq;
          osc.connect(f);
          f.connect(g);
        } else {
          osc.connect(g);
        }
        g.connect(gain);
        osc.start();
        sources.push(osc);
        return { osc, g };
      };

      if (name === 'clipper') {
        const { g } = addOsc('sawtooth', 96, 0.5, 700);
        const lfo = ctx.createOscillator();
        lfo.type = 'square';
        lfo.frequency.value = 26;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 0.28;
        lfo.connect(lfoG);
        lfoG.connect(g.gain);
        lfo.start();
        sources.push(lfo);
        addNoise('bandpass', 2600, 1.2, 0.16);
      } else if (name === 'water') {
        const g = addNoise('bandpass', 1300, 0.6, 0.8);
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 3.1;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 0.25;
        lfo.connect(lfoG);
        lfoG.connect(g.gain);
        lfo.start();
        sources.push(lfo);
        addOsc('sine', 320, 0.04, 900);
      } else if (name === 'dryer') {
        addNoise('lowpass', 900, 0.5, 1.0, 1300);
        addOsc('sine', 118, 0.28, 400);
        addOsc('sawtooth', 236, 0.05, 700);
      } else if (name === 'cabinet') {
        addOsc('sine', 92, 0.5);
        addOsc('sine', 184, 0.14);
        addNoise('lowpass', 380, 0.4, 0.35);
      }

      gain.gain.setTargetAtTime(this.loopLevel(name), now, 0.1);
      const handle: LoopHandle = {
        gain,
        sources,
        on: true,
        stop: () => {
          handle.on = false;
          try {
            gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.07);
          } catch {
            /* ignore */
          }
          setTimeout(() => {
            if (handle.on) return;
            sources.forEach((s) => {
              try {
                s.stop();
              } catch {
                /* уже остановлен */
              }
            });
            try {
              gain.disconnect();
            } catch {
              /* ignore */
            }
          }, 260);
        },
      };
      this.loops.set(name, handle);
    } catch {
      /* ignore */
    }
  }

  private loopLevel(name: LoopName): number {
    switch (name) {
      case 'clipper':
        return 0.055;
      case 'water':
        return 0.06;
      case 'dryer':
        return 0.05;
      case 'cabinet':
        return 0.045;
    }
  }

  stopLoop(name: LoopName): void {
    const h = this.loops.get(name);
    if (!h) return;
    h.on = false;
    try {
      if (this.ctx) h.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    } catch {
      /* ignore */
    }
    this.loops.delete(name);
    setTimeout(() => {
      if (h.on) return;
      h.stop();
    }, 200);
  }

  stopAllLoops(): void {
    (['clipper', 'water', 'dryer', 'cabinet'] as LoopName[]).forEach((n) => this.stopLoop(n));
  }

  /* ============================ Ambient ============================ */

  startAmbient(): void {
    if (this.ambientOn) {
      if (this.ambientTimer === null && this.ctx) this.scheduleAmbient();
      return;
    }
    this.ambientOn = true;
    if (!this.ctx) return;
    this.ambientNext = this.ctx.currentTime + 0.15;
    this.ambientStep = 0;
    this.scheduleAmbient();
  }

  stopAmbient(): void {
    this.ambientOn = false;
    if (this.ambientTimer !== null) {
      clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private scheduleAmbient(): void {
    if (this.ambientTimer !== null) return;
    this.ambientTimer = window.setInterval(() => this.pumpAmbient(), 400);
    this.pumpAmbient();
  }

  private pumpAmbient(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientOn) return;
    if (ctx.state !== 'running') {
      this.ambientNext = Math.max(this.ambientNext, ctx.currentTime + 0.1);
      return;
    }
    if (this.ambientNext < ctx.currentTime - 1) this.ambientNext = ctx.currentTime + 0.1;
    let guard = 0;
    while (this.ambientNext < ctx.currentTime + 1.2 && guard++ < 8) {
      this.scheduleBar(this.ambientNext, this.ambientStep);
      this.ambientNext += 2.4;
      this.ambientStep += 1;
    }
  }

  private scheduleBar(start: number, step: number): void {
    // Прогрессия: Cmaj7 → Am7 → Fmaj7 → G6 (по 2 такта на аккорд)
    const chords: number[][] = [
      [130.81, 196.0, 246.94, 329.63],
      [110.0, 164.81, 196.0, 261.63],
      [87.31, 130.81, 174.61, 220.0],
      [98.0, 146.83, 196.0, 246.94],
    ];
    const chord = chords[Math.floor(step / 2) % chords.length];
    const dur = 2.75;
    const isSecond = step % 2 === 1;

    if (!isSecond) {
      // мягкий пэд
      chord.forEach((f, i) => {
        this.tone(f, start, dur, { type: 'triangle', gain: 0.032, attack: 0.7, bus: 'music', filter: 950 });
        this.tone(f * 1.004, start + 0.02, dur, { type: 'sine', gain: 0.028, attack: 0.9, bus: 'music' });
        if (i === 3) this.tone(f * 2, start + 0.3, dur, { type: 'sine', gain: 0.012, attack: 0.6, bus: 'music' });
      });
    } else {
      // лёгкая басовая опора
      this.tone(chord[0], start, 2.2, { type: 'sine', gain: 0.05, attack: 0.15, bus: 'music' });
      this.tone(chord[0] * 1.5, start + 0.6, 1.6, { type: 'sine', gain: 0.025, attack: 0.2, bus: 'music' });
    }

    // колокольчики пентатоники (C D E G A)
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.5];
    const rnd = this.hash(step * 31 + 7);
    const notesCount = isSecond ? 2 : 1;
    for (let i = 0; i < notesCount; i++) {
      const pick = scale[Math.floor(this.hash(step * 17 + i * 13 + 3) * scale.length) % scale.length];
      const at = start + (isSecond ? 0.35 + i * 0.7 : 0.6 + rnd * 0.8);
      this.tone(pick, at, 0.9, { type: 'sine', gain: 0.045, attack: 0.01, delaySend: 0.5, bus: 'music' });
      this.tone(pick * 2, at, 0.5, { type: 'sine', gain: 0.014, attack: 0.01, delaySend: 0.4, bus: 'music' });
    }
  }

  private hash(n: number): number {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }
}

/** Глобальный синглтон звука. */
export const audio = new AudioEngine();

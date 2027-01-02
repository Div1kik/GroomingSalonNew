/**
 * Звуковой движок «сэмплового» типа без внешних аудиофайлов (Этап 2).
 *
 *  - При первом жесте пользователя синтезируются сэмплы (см. SoundBank.ts): SFX,
 *    голоса питомцев, бесшовные лупы инструментов, подложки и «инструменты» музыки.
 *  - Микшер: master → компрессор → выход; шины Music / SFX / Voice / Ambience
 *    с раздельной громкостью (musicVolume, sfxVolume) и общим mute.
 *  - Адаптивная музыка: секвенсор с 4 настроениями (меню, день, вечер, ночь) и
 *    слоем «интенсивности» (во время работы с питомцем добавляется арпеджио).
 *  - Эмбиент по времени суток: утро — птицы, день — редкие птицы, вечер/ночь — сверчки.
 *
 * Всё обёрнуто в try/catch: если звук недоступен/заблокирован, игра продолжает работать.
 */
import type { PetId } from '../types';
import { Buf, midiHz } from './synth';
import {
  buildBeds,
  buildFanfares,
  buildInst,
  buildLightSfx,
  buildLoops,
  buildPad,
  buildVoices,
  INST_BASE,
  PAD_CHORDS,
  type ThemeName,
} from './SoundBank';
import type { SoundItem, SoundJobKind, SoundJobResponse } from './soundWorker';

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
  | 'upgrade'
  | 'trill'
  | 'woof'
  | 'catwhine'
  | 'dogwhine';

export type LoopName = 'clipper' | 'water' | 'dryer' | 'cabinet';
export type Mood = 'menu' | 'day' | 'evening' | 'night';
export type VoiceMood = 'greet' | 'happy' | 'upset';

interface LoopHandle {
  gain: GainNode;
  src: AudioBufferSourceNode;
  on: boolean;
}

interface MoodDef {
  bpm: number;
  chords: Array<{ pad: string; bass: number; tones: number[] }>;
  gain: { pad: number; bass: number; marimba: number; bell: number; pluck: number; shaker: number; kick: number };
  bassPat: number[];
  shakerPat: number[];
  kickPat: number[];
  arpPat: number[];
  melDensity: number;
  bellDensity: number;
  melScale: number[];
  seed: number;
}

const THEMES: ThemeName[] = ['morning', 'day', 'evening', 'night'];
const LOOP_NAMES: LoopName[] = ['clipper', 'water', 'dryer', 'cabinet'];

const PET_PITCH: Record<PetId, number> = {
  luna: 1.12,
  barsik: 0.9,
  mia: 1.0,
  archi: 0.92,
  iriska: 1.22,
  bublik: 0.8,
  grom: 1.16,
  raccoon: 1.05,
  lizard: 0.76,
  guinea: 1.32,
};

/** Громкость воспроизведения по имени эффекта (сэмплы нормализованы). */
const PLAY_GAIN: Record<string, number> = {
  click: 0.85,
  pop: 0.9,
  star: 0.85,
  coin: 0.85,
  heart: 0.8,
  purr: 0.85,
  whine: 0.8,
  panic: 0.9,
  snip: 0.7,
  foam: 0.72,
  towel: 0.75,
  success: 0.92,
  stage: 0.85,
  levelup: 0.92,
  quest: 0.85,
  error: 0.8,
  meow: 0.88,
  bark: 0.82,
  open: 0.8,
  close: 0.75,
  upgrade: 0.85,
  trill: 0.8,
  woof: 0.72,
  catwhine: 0.82,
  dogwhine: 0.82,
};

const MOODS: Record<Mood, MoodDef> = {
  // Тёплое спокойное меню: пэд + бас + редкие колокольчики/маримба
  menu: {
    bpm: 84,
    chords: [
      { pad: 'C', bass: 48, tones: [72, 76, 79, 84] },
      { pad: 'Am', bass: 45, tones: [69, 72, 76, 79] },
      { pad: 'F', bass: 41, tones: [65, 69, 72, 76] },
      { pad: 'G', bass: 43, tones: [67, 71, 74, 79] },
    ],
    gain: { pad: 0.4, bass: 0.14, marimba: 0.13, bell: 0.12, pluck: 0, shaker: 0, kick: 0 },
    bassPat: [1, 0, 0, 0, 1, 0, 0, 0],
    shakerPat: [0, 0, 0, 0, 0, 0, 0, 0],
    kickPat: [0, 0, 0, 0, 0, 0, 0, 0],
    arpPat: [0, 0, 0, 0, 0, 0, 0, 0],
    melDensity: 0.24,
    bellDensity: 0.18,
    melScale: [72, 74, 76, 79, 81, 84],
    seed: 11,
  },
  // День: лёгкий лаунж с маримбой, мягким грувом и арпеджио при работе
  day: {
    bpm: 100,
    chords: [
      { pad: 'C', bass: 48, tones: [72, 76, 79, 84] },
      { pad: 'Am', bass: 45, tones: [69, 72, 76, 79] },
      { pad: 'F', bass: 41, tones: [65, 69, 72, 76] },
      { pad: 'G', bass: 43, tones: [67, 71, 74, 79] },
    ],
    gain: { pad: 0.28, bass: 0.24, marimba: 0.2, bell: 0.06, pluck: 0.17, shaker: 0.06, kick: 0.16 },
    bassPat: [1, 0, 0, 0.7, 1, 0, 0.7, 0],
    shakerPat: [0.9, 0.45, 0.8, 0.5, 0.9, 0.45, 0.8, 0.55],
    kickPat: [1, 0, 0, 0, 1, 0, 0, 0],
    arpPat: [0, 1, 0, 1, 0, 1, 0, 1],
    melDensity: 0.42,
    bellDensity: 0.07,
    melScale: [72, 74, 76, 79, 81, 84, 86],
    seed: 23,
  },
  // Вечер: мягче и медленнее
  evening: {
    bpm: 78,
    chords: [
      { pad: 'F', bass: 41, tones: [65, 69, 72, 76] },
      { pad: 'C', bass: 48, tones: [72, 76, 79, 84] },
      { pad: 'Dm', bass: 50, tones: [62, 65, 69, 74] },
      { pad: 'G', bass: 43, tones: [67, 71, 74, 79] },
    ],
    gain: { pad: 0.36, bass: 0.17, marimba: 0.11, bell: 0.13, pluck: 0.1, shaker: 0.035, kick: 0 },
    bassPat: [1, 0, 0, 0, 0, 0, 0.8, 0],
    shakerPat: [0, 0, 0.6, 0, 0, 0, 0.6, 0],
    kickPat: [0, 0, 0, 0, 0, 0, 0, 0],
    arpPat: [0, 1, 0, 0, 0, 1, 0, 0],
    melDensity: 0.28,
    bellDensity: 0.2,
    melScale: [69, 72, 74, 76, 79, 81],
    seed: 37,
  },
  // Ночь: колыбельная (спокойный пэд, редкие колокольчики)
  night: {
    bpm: 66,
    chords: [
      { pad: 'Am', bass: 45, tones: [69, 72, 76, 79] },
      { pad: 'F', bass: 41, tones: [65, 69, 72, 76] },
      { pad: 'C', bass: 48, tones: [72, 76, 79, 84] },
      { pad: 'G', bass: 43, tones: [67, 71, 74, 79] },
    ],
    gain: { pad: 0.42, bass: 0.11, marimba: 0.07, bell: 0.13, pluck: 0, shaker: 0, kick: 0 },
    bassPat: [1, 0, 0, 0, 0, 0, 0, 0],
    shakerPat: [0, 0, 0, 0, 0, 0, 0, 0],
    kickPat: [0, 0, 0, 0, 0, 0, 0, 0],
    arpPat: [0, 0, 0, 0, 0, 0, 0, 0],
    melDensity: 0.15,
    bellDensity: 0.2,
    melScale: [69, 72, 74, 76, 79, 81],
    seed: 51,
  },
};

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private voiceBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicGen: GainNode | null = null;
  private ambBus: GainNode | null = null;

  private oneShots = new Map<string, AudioBuffer[]>();
  private loopBuffers = new Map<LoopName, AudioBuffer>();
  private bedBuffers = new Map<ThemeName, AudioBuffer>();
  private birdBuffers: AudioBuffer[] = [];
  private cricketBuffers: AudioBuffer[] = [];
  private instBuffers = new Map<string, AudioBuffer>();
  private padBuffers = new Map<string, AudioBuffer>();
  private deferred: Array<() => void> = [];
  private deferredTimer: number | null = null;
  private deferredIdle: number | null = null;
  /** Очередь отложенного синтеза пэдов (v1.20): строятся по одному в простое, чтобы не морозить кадры. */
  private padQueue: string[] = [];
  private padsReady = 0;

  private loops = new Map<LoopName, LoopHandle>();
  private _muted = false;
  private _musicVol = 0.7;
  private _sfxVol = 0.8;
  private lastPlayed: Record<string, number> = {};

  // музыка / эмбиент
  private ambientOn = false;
  private sceneKind: 'menu' | 'salon' = 'menu';
  private timeTheme: ThemeName = 'day';
  private mood: Mood | null = null;
  private pendingMood: Mood | null = null;
  private targetMood: Mood = 'menu';
  private musicStep = 0;
  private musicNext = 0;
  private scheduledNotes = 0;
  private intensity = 0;

  private ambTheme: ThemeName = 'day';
  private ambBedStarted = false;
  private ambBeds = new Map<ThemeName, GainNode>();
  private ambNext = 0;
  private ambSeq = 0;

  private pumpTimer: number | null = null;
  private renderMs = 0;
  private padMs = 0;

  // v1.34: синтез сэмплов в Web Worker (главный поток не морозится)
  private worker: Worker | null = null;
  private workerBroken = false;
  private workerBusy = false;
  private workerSeq = 0;
  private workerQueue: Array<{ job: SoundJobKind; name?: string }> = [];
  private mainSr = 44100;
  private mainLowSr = 22050;
  private mainSynthStarted = false;

  get muted(): boolean {
    return this._muted;
  }

  get unlocked(): boolean {
    return !!this.ctx && this.ctx.state === 'running';
  }

  get musicVolume(): number {
    return this._musicVol;
  }

  get sfxVolume(): number {
    return this._sfxVol;
  }

  /** Создаёт/возобновляет AudioContext и синтезирует сэмплы. Вызывать из жеста пользователя. */
  unlock(): void {
    try {
      if (!this.ctx) this.init();
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      if (this.ambientOn) this.ensurePump();
    } catch {
      /* звук недоступен */
    }
  }

  /** Полная пауза звука (свёрнутая вкладка / заблокированный экран / фон приложения). */
  suspend(): void {
    this.stopAllLoops();
    if (this.pumpTimer !== null) {
      clearInterval(this.pumpTimer);
      this.pumpTimer = null;
    }
    try {
      // сбрасываем расписание, чтобы после возврата не проигрывались «накопленные» ноты
      this.musicNext = 0;
      this.ambNext = 0;
      if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend();
    } catch {
      /* ignore */
    }
  }

  /** Возобновление после паузы (по жесту пользователя или при возврате в приложение). */
  resume(): void {
    try {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.musicNext = 0;
        this.ambNext = 0;
        void this.ctx.resume();
      }
      if (this.ambientOn) this.ensurePump();
    } catch {
      /* ignore */
    }
  }

  private init(): void {
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor();
    this.ctx = ctx;

    // master → компрессор → выход
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.006;
    comp.release.value = 0.18;
    this.master = ctx.createGain();
    this.master.gain.value = this._muted ? 0.0001 : 0.95;
    comp.connect(this.master);
    this.master.connect(ctx.destination);

    // шины
    this.sfxBus = ctx.createGain();
    this.voiceBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.ambBus = ctx.createGain();
    this.musicGen = ctx.createGain();
    this.musicGen.gain.value = 1;
    this.musicGen.connect(this.musicBus);
    this.sfxBus.connect(comp);
    this.voiceBus.connect(comp);
    this.musicBus.connect(comp);
    this.ambBus.connect(comp);
    this.applyVolumes(0.01);

    // v1.34: синтез сэмплов уходит в Web Worker (профиль мобильного режима: toneBuf/catPurr/catMeow/softClip
    // занимали до трети времени главного потока в меню и давали длинные задачи). Если Worker недоступен —
    // прежний путь: синтез порциями в главном потоке в простое браузера (setupMainSynth ниже).
    // Порядок: лёгкие эффекты → голоса → инструменты музыки → лупы → подложки времени суток → фанфары;
    // пэды-аккорды (самые тяжёлые) — лениво по одному, по заказу секвенсора.
    const sr = ctx.sampleRate;
    // пэды и подложки — низкочастотные: вдвое меньшая частота дискретизации вдвое дешевле, на слух не отличить
    const lowSr = Math.min(sr, 22050);
    this.padQueue = Object.keys(PAD_CHORDS);
    this.mainSr = sr;
    this.mainLowSr = lowSr;
    if (!this.startWorker()) this.setupMainSynth();
  }

  /** Запуск воркера синтеза; false — если Worker недоступен (тогда синтез идёт в главном потоке). */
  private startWorker(): boolean {
    if (typeof Worker === 'undefined') return false;
    try {
      const w = new Worker(new URL('./soundWorker.ts', import.meta.url), { type: 'module' });
      this.worker = w;
      w.onmessage = (ev: MessageEvent<SoundJobResponse>) => {
        this.workerBusy = false;
        this.applyWorkerItems(ev.data.items ?? []);
        this.pumpWorkerQueue();
      };
      w.onerror = () => {
        this.fallbackToMain();
      };
      this.workerQueue = [
        { job: 'light' },
        { job: 'voices' },
        { job: 'inst' },
        { job: 'loops' },
        { job: 'beds' },
        { job: 'fanfares' },
      ];
      this.pumpWorkerQueue();
      return true;
    } catch {
      return false;
    }
  }

  /** Воркер не запустился / упал — переходим на синтез в главном потоке. */
  private fallbackToMain(): void {
    if (this.workerBroken) return;
    this.workerBroken = true;
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        /* ignore */
      }
      this.worker = null;
    }
    this.workerQueue = [];
    this.workerBusy = false;
    // незавершённые пэды вернутся в очередь основного пути
    for (const name of Object.keys(PAD_CHORDS)) if (!this.padBuffers.has(name) && !this.padQueue.includes(name)) this.padQueue.push(name);
    this.setupMainSynth();
  }

  /** Следующая задача для воркера: сначала базовые группы, затем заказанные пэды. */
  private pumpWorkerQueue(): void {
    const w = this.worker;
    if (!w || this.workerBroken || this.workerBusy || !this.ctx) return;
    let job = this.workerQueue.shift();
    if (!job && this.padQueue.length > 0) {
      const name = this.padQueue.shift()!;
      job = this.padBuffers.has(name) ? undefined : { job: 'pad', name };
      if (!job) {
        // уже готов — берём следующий
        this.pumpWorkerQueue();
        return;
      }
    }
    if (!job) return;
    this.workerBusy = true;
    this.workerSeq += 1;
    const msg = { id: this.workerSeq, job: job.job, name: job.name, sr: this.mainSr, lowSr: this.mainLowSr, padSr: Math.min(this.mainSr, 22050) };
    try {
      w.postMessage(msg);
    } catch {
      this.workerBusy = false;
      this.fallbackToMain();
    }
  }

  /** Готовые буферы из воркера → AudioBuffer'ы и карты движка (без копирования данных). */
  private applyWorkerItems(items: SoundItem[]): void {
    if (!this.ctx || items.length === 0) return;
    const sfx = new Map<string, Array<{ i: number; b: AudioBuffer }>>();
    let hadBeds = false;
    let hadPad = false;
    for (const it of items) {
      if (!it.d || it.d.length === 0) continue;
      const b = this.toBufferRaw(it.sr, it.d);
      if (it.group === 'sfx') {
        const list = sfx.get(it.name) ?? [];
        list.push({ i: it.index, b });
        sfx.set(it.name, list);
      } else if (it.group === 'inst') this.instBuffers.set(it.name, b);
      else if (it.group === 'loops') this.loopBuffers.set(it.name as LoopName, b);
      else if (it.group === 'beds') {
        this.bedBuffers.set(it.name as ThemeName, b);
        hadBeds = true;
      } else if (it.group === 'bird') this.birdBuffers[it.index] = b;
      else if (it.group === 'cricket') this.cricketBuffers[it.index] = b;
      else if (it.group === 'pad') {
        this.padBuffers.set(it.name, b);
        this.padsReady += 1;
        hadPad = true;
      }
    }
    for (const [name, list] of sfx) {
      list.sort((a, x) => a.i - x.i);
      this.oneShots.set(
        name,
        list.map((x) => x.b),
      );
    }
    if (hadPad) this.pumpWorkerQueue();
    if (hadBeds && this.ambientOn) this.ensureBeds();
  }

  private toBufferRaw(sr: number, d: Float32Array): AudioBuffer {
    const ctx = this.ctx!;
    const ab = ctx.createBuffer(1, d.length, sr);
    ab.copyToChannel(d as unknown as Parameters<AudioBuffer['copyToChannel']>[0], 0);
    return ab;
  }

  /** Запасной путь (v1.20): синтез порциями в главном потоке в простое браузера. */
  private setupMainSynth(): void {
    if (this.mainSynthStarted || !this.ctx) return;
    this.mainSynthStarted = true;
    const sr = this.mainSr;
    const lowSr = this.mainLowSr;
    this.deferred = [
      () => {
        const t0 = performance.now();
        const core = buildLightSfx(sr);
        for (const [name, list] of Object.entries(core)) {
          this.oneShots.set(
            name,
            list.map((b) => this.toBuffer(b)),
          );
        }
        this.renderMs += performance.now() - t0;
      },
      () => {
        const t0 = performance.now();
        const core = buildVoices(sr);
        for (const [name, list] of Object.entries(core)) {
          this.oneShots.set(
            name,
            list.map((b) => this.toBuffer(b)),
          );
        }
        this.renderMs += performance.now() - t0;
      },
      () => {
        for (const [name, b] of Object.entries(buildInst(sr))) this.instBuffers.set(name, this.toBuffer(b));
      },
      () => {
        for (const [name, b] of Object.entries(buildLoops(sr))) this.loopBuffers.set(name as LoopName, this.toBuffer(b));
      },
      () => {
        const { beds, bird, cricket } = buildBeds(lowSr);
        for (const th of THEMES) this.bedBuffers.set(th, this.toBuffer(beds[th]));
        this.birdBuffers = bird.map((b) => this.toBuffer(b));
        this.cricketBuffers = cricket.map((b) => this.toBuffer(b));
      },
      () => {
        const fanfares = buildFanfares(sr);
        for (const [name, list] of Object.entries(fanfares)) {
          this.oneShots.set(
            name,
            list.map((b) => this.toBuffer(b)),
          );
        }
      },
    ];
    this.deferredTimer = window.setTimeout(() => this.pumpDeferred(), 20);
  }

  private pumpDeferred(): void {
    if (!this.ctx || (this.deferred.length === 0 && this.padQueue.length === 0)) {
      this.deferredTimer = null;
      this.deferredIdle = null;
      return;
    }
    let job: (() => void) | undefined = this.deferred.shift();
    if (!job && this.padQueue.length > 0) {
      // пэды — лениво, по одному: сначала нужные текущему настроению (их выносит вперёд scheduleStep)
      const name = this.padQueue.shift()!;
      if (!this.padBuffers.has(name)) {
        const padSr = Math.min(this.ctx.sampleRate, 22050);
        job = () => {
          const tp = performance.now();
          this.padBuffers.set(name, this.toBuffer(buildPad(padSr, name)));
          this.padMs += performance.now() - tp;
          this.padsReady += 1;
        };
      }
    }
    try {
      job?.();
    } catch {
      /* пропускаем порцию */
    }
    // подложки готовы — если эмбиент уже запрашивали, запускаем их
    if (this.bedBuffers.size > 0 && this.ambientOn) this.ensureBeds();
    // следующая порция — в простое браузера (короткий срез между кадрами); без requestIdleCallback — таймер
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback;
    if (typeof ric === 'function') {
      this.deferredIdle = ric(
        () => {
          this.deferredIdle = null;
          this.pumpDeferred();
        },
        { timeout: 300 },
      );
    } else {
      this.deferredTimer = window.setTimeout(() => this.pumpDeferred(), 24);
    }
  }

  private toBuffer(b: Buf): AudioBuffer {
    const ctx = this.ctx!;
    const ab = ctx.createBuffer(1, b.n, b.sr);
    const arr = new Float32Array(b.n);
    arr.set(b.d);
    ab.copyToChannel(arr, 0);
    return ab;
  }

  /* ============================ Громкость и mute ============================ */

  setMuted(muted: boolean): void {
    this._muted = muted;
    if (this.ctx && this.master) {
      try {
        this.master.gain.setTargetAtTime(muted ? 0.0001 : 0.95, this.ctx.currentTime, 0.04);
      } catch {
        /* ignore */
      }
    }
  }

  setVolumes(musicVol: number, sfxVol: number): void {
    this._musicVol = clamp01(musicVol);
    this._sfxVol = clamp01(sfxVol);
    this.applyVolumes(0.04);
  }

  private applyVolumes(tc: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    try {
      this.musicBus?.gain.setTargetAtTime(0.66 * this._musicVol, t, tc);
      this.sfxBus?.gain.setTargetAtTime(0.9 * this._sfxVol, t, tc);
      this.voiceBus?.gain.setTargetAtTime(0.95 * this._sfxVol, t, tc);
      this.ambBus?.gain.setTargetAtTime(0.85 * this._musicVol, t, tc);
    } catch {
      /* ignore */
    }
  }

  /* ============================ Воспроизведение сэмплов ============================ */

  private playBuf(buf: AudioBuffer, at: number, gain: number, rate: number, dest: AudioNode): void {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g);
      g.connect(dest);
      src.start(at);
      this.scheduledNotes += 1;
    } catch {
      /* ignore */
    }
  }

  private playKey(name: string, dest: AudioNode, at: number, gainMul = 1, rate = 1, jitter = 0): void {
    const arr = this.oneShots.get(name);
    if (!arr || arr.length === 0) return;
    const buf = arr[Math.floor(Math.random() * arr.length) % arr.length];
    const g = (PLAY_GAIN[name] ?? 0.8) * gainMul;
    const r = rate * (1 + (Math.random() * 2 - 1) * jitter);
    this.playBuf(buf, at, g, r, dest);
  }

  play(name: SfxName): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this._muted || !this.sfxBus) return;
    const now = performance.now();
    if (this.lastPlayed[name] && now - this.lastPlayed[name] < 30) return;
    this.lastPlayed[name] = now;
    const jitter = name === 'snip' || name === 'foam' || name === 'towel' || name === 'pop' ? 0.07 : 0;
    this.playKey(name, this.sfxBus, ctx.currentTime + 0.006, 1, 1, jitter);
  }

  /** Голос конкретного питомца (у каждого своя высота): приветствие, довольство, тревога. */
  voice(petId: PetId, kind: 'cat' | 'dog', mood: VoiceMood): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this._muted || !this.voiceBus) return;
    // у сгенерированных клиентов высота голоса выводится из id — у каждого свой тембр
    let genPitch = 1;
    if (PET_PITCH[petId] === undefined) {
      let h = 0;
      for (let i = 0; i < petId.length; i++) h = (h * 31 + petId.charCodeAt(i)) >>> 0;
      genPitch = 0.82 + (h % 50) / 100;
    }
    const pitch = PET_PITCH[petId] ?? genPitch;
    const t = ctx.currentTime + 0.008;
    if (mood === 'greet') {
      this.playKey(kind === 'cat' ? 'meow' : 'bark', this.voiceBus, t, 1, pitch, 0.03);
    } else if (mood === 'happy') {
      if (kind === 'cat') this.playKey(Math.random() < 0.35 ? 'trill' : 'purr', this.voiceBus, t, 0.95, pitch, 0.03);
      else this.playKey('woof', this.voiceBus, t, 0.95, pitch, 0.03);
    } else {
      this.playKey(kind === 'cat' ? 'catwhine' : 'dogwhine', this.voiceBus, t, 0.95, pitch, 0.02);
    }
  }

  /* ============================ Лупы инструментов ============================ */

  setLoop(name: LoopName, on: boolean): void {
    if (on) this.startLoop(name);
    else this.stopLoop(name);
  }

  startLoop(name: LoopName): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.sfxBus) return;
    const existing = this.loops.get(name);
    if (existing) {
      existing.on = true;
      try {
        existing.gain.gain.setTargetAtTime(this.loopLevel(name), ctx.currentTime, 0.07);
      } catch {
        /* ignore */
      }
      return;
    }
    const buf = this.loopBuffers.get(name);
    if (!buf) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0.0001;
      src.connect(gain);
      gain.connect(this.sfxBus);
      src.start();
      gain.gain.setTargetAtTime(this.loopLevel(name), ctx.currentTime, 0.07);
      const handle: LoopHandle = { gain, src, on: true };
      this.loops.set(name, handle);
    } catch {
      /* ignore */
    }
  }

  private loopLevel(name: LoopName): number {
    switch (name) {
      case 'clipper':
        return 0.15;
      case 'water':
        return 0.17;
      case 'dryer':
        return 0.15;
      case 'cabinet':
        return 0.12;
    }
  }

  stopLoop(name: LoopName): void {
    const h = this.loops.get(name);
    if (!h) return;
    h.on = false;
    this.loops.delete(name);
    try {
      if (this.ctx) h.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
    } catch {
      /* ignore */
    }
    setTimeout(() => {
      if (h.on) return;
      try {
        h.src.stop();
      } catch {
        /* уже остановлен */
      }
      try {
        h.gain.disconnect();
      } catch {
        /* ignore */
      }
    }, 260);
  }

  stopAllLoops(): void {
    LOOP_NAMES.forEach((n) => this.stopLoop(n));
  }

  /* ============================ Сцена, настроение, время суток ============================ */

  setScene(scene: 'menu' | 'salon'): void {
    this.sceneKind = scene;
    this.updateMood();
  }

  setTimeTheme(theme: ThemeName): void {
    this.timeTheme = theme;
    this.ambTheme = theme;
    this.updateMood();
    this.updateBeds();
  }

  /** 0 — фон/ожидание, 1 — активная работа с питомцем (добавляет арпеджио). */
  setIntensity(v: number): void {
    this.intensity = clamp01(v);
  }

  private computeMood(): Mood {
    if (this.sceneKind === 'menu') return 'menu';
    if (this.timeTheme === 'morning' || this.timeTheme === 'day') return 'day';
    if (this.timeTheme === 'evening') return 'evening';
    return 'night';
  }

  private updateMood(): void {
    this.targetMood = this.computeMood();
    if (this.mood === null) return;
    this.pendingMood = this.targetMood === this.mood ? null : this.targetMood;
  }

  /* ============================ Запуск / остановка фона ============================ */

  /** Запускает эмбиент и адаптивную музыку (вызывается после разблокировки звука). */
  startAmbient(): void {
    this.ambientOn = true;
    if (!this.ctx) return;
    this.ensureBeds();
    this.ensurePump();
  }

  stopAmbient(): void {
    this.ambientOn = false;
    if (this.pumpTimer !== null) {
      clearInterval(this.pumpTimer);
      this.pumpTimer = null;
    }
  }

  private ensurePump(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientOn) return;
    if (this.pumpTimer === null) {
      this.pumpTimer = window.setInterval(() => this.pump(), 180);
    }
    if (this.ambNext < ctx.currentTime) this.ambNext = ctx.currentTime + 0.4;
    this.pump();
  }

  private pump(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambientOn || ctx.state !== 'running') return;
    this.pumpMusic();
    this.pumpAmbience();
  }

  /* ============================ Адаптивная музыка ============================ */

  private pumpMusic(): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGen) return;
    const now = ctx.currentTime;
    if (this.mood === null) {
      this.mood = this.targetMood;
      this.pendingMood = null;
      try {
        this.musicGen.gain.cancelScheduledValues(now);
        this.musicGen.gain.setValueAtTime(1, now);
      } catch {
        /* ignore */
      }
      this.musicStep = 0;
      this.musicNext = now + 0.12;
    }
    if (this.musicNext < now - 0.4) {
      // вкладка была свёрнута / контекст стоял — выравниваем сетку по границе такта
      this.musicNext = now + 0.08;
      this.musicStep = Math.ceil(this.musicStep / 8) * 8;
    }
    let guard = 0;
    while (this.musicNext < now + 0.9 && guard++ < 16) {
      if (this.musicStep % 8 === 0 && this.pendingMood && this.pendingMood !== this.mood) {
        this.applyMood(this.pendingMood, this.musicNext);
      }
      const def = MOODS[this.mood ?? 'menu'];
      const stepDur = 30 / def.bpm; // восьмая нота
      this.scheduleStep(this.musicNext, this.musicStep, def, stepDur);
      this.musicNext += stepDur;
      this.musicStep += 1;
    }
  }

  private applyMood(m: Mood, when: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGen) return;
    this.mood = m;
    this.pendingMood = null;
    try {
      const g = this.musicGen.gain;
      const t0 = Math.max(ctx.currentTime, when - 0.12);
      g.cancelScheduledValues(t0);
      g.setTargetAtTime(0.0001, t0, 0.05);
      g.setTargetAtTime(1, when + 0.62, 0.2);
    } catch {
      /* ignore */
    }
  }

  private inst(name: 'pluck' | 'marimba' | 'bell' | 'bass', midi: number, when: number, gain: number): void {
    const buf = this.instBuffers.get(name);
    if (!buf || !this.musicGen) return;
    const rate = midiHz(midi) / INST_BASE[name];
    this.playBuf(buf, when, Math.max(0.0002, gain), rate, this.musicGen);
  }

  private instRaw(name: 'shaker' | 'kick', when: number, gain: number, rate: number): void {
    const buf = this.instBuffers.get(name);
    if (!buf || !this.musicGen) return;
    this.playBuf(buf, when, Math.max(0.0002, gain), rate, this.musicGen);
  }

  private scheduleStep(when: number, step: number, def: MoodDef, stepDur: number): void {
    const ctx = this.ctx;
    if (!ctx || !this.musicGen) return;
    const bar = Math.floor(step / 8);
    const i = step % 8;
    const chord = def.chords[bar % def.chords.length];
    const barDur = stepDur * 8;

    // пэд-аккорд в начале такта
    if (i === 0) {
      const pad = this.padBuffers.get(chord.pad);
      // нужный аккорд ещё не синтезирован — ставим его в начало очереди (появится через пару тактов)
      if (!pad && !this.padQueue.includes(chord.pad)) {
        this.padQueue.unshift(chord.pad);
        this.pumpWorkerQueue();
      }
      if (pad) {
        try {
          const src = ctx.createBufferSource();
          src.buffer = pad;
          const g = ctx.createGain();
          g.gain.value = def.gain.pad;
          src.connect(g);
          g.connect(this.musicGen);
          src.start(when);
          g.gain.setTargetAtTime(0.0001, when + Math.max(0.4, barDur - 0.4), 0.16);
          src.stop(when + barDur + 0.4);
          this.scheduledNotes += 1;
        } catch {
          /* ignore */
        }
      }
    }
    // бас
    if (def.bassPat[i] > 0) {
      const fifth = i === 6 || (i === 4 && bar % 2 === 1) ? 7 : 0;
      this.inst('bass', chord.bass + fifth, when, def.gain.bass * def.bassPat[i]);
    }
    // мягкая ритм-секция
    if (def.kickPat[i] > 0) this.instRaw('kick', when, def.gain.kick * def.kickPat[i], 1);
    if (def.shakerPat[i] > 0) this.instRaw('shaker', when, def.gain.shaker * def.shakerPat[i], 0.9 + this.hash(bar * 11 + i) * 0.18);

    // мелодия (маримба или плюк — в зависимости от настроения)
    if (this.hash(bar * 37 + i * 17 + def.seed) < def.melDensity) {
      const note = def.melScale[Math.floor(this.hash(bar * 53 + i * 29 + def.seed + 5) * def.melScale.length) % def.melScale.length];
      const usePluck = def.gain.pluck > 0 && def.gain.marimba < 0.15;
      const g = usePluck ? def.gain.pluck : def.gain.marimba;
      if (g > 0) this.inst(usePluck ? 'pluck' : 'marimba', note, when + (i % 2) * stepDur * 0.12, g * (0.7 + 0.3 * this.hash(bar + i * 3 + 2)));
    }
    // колокольчики
    if (this.hash(bar * 71 + i * 13 + def.seed + 9) < def.bellDensity) {
      const note = def.melScale[Math.floor(this.hash(bar * 19 + i * 41 + def.seed + 3) * def.melScale.length) % def.melScale.length];
      this.inst('bell', note, when, def.gain.bell * (0.7 + 0.3 * this.hash(bar * 3 + i + 1)));
    }
    // слой интенсивности: арпеджио во время активной работы
    if (this.intensity > 0.05 && def.arpPat[i] > 0 && def.gain.pluck > 0) {
      const note = chord.tones[(bar + i) % chord.tones.length];
      this.inst('pluck', note, when, def.gain.pluck * this.intensity * 0.8);
    }
  }

  /* ============================ Эмбиент времени суток ============================ */

  private ensureBeds(): void {
    const ctx = this.ctx;
    if (this.ambBedStarted || !ctx || !this.ambBus) return;
    this.ambBedStarted = true;
    for (const th of THEMES) {
      const buf = this.bedBuffers.get(th);
      if (!buf) continue;
      try {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const g = ctx.createGain();
        g.gain.value = 0.0001;
        src.connect(g);
        g.connect(this.ambBus);
        src.start();
        this.ambBeds.set(th, g);
      } catch {
        /* ignore */
      }
    }
    this.updateBeds(0.4);
  }

  private updateBeds(tc = 0.9): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const lvl: Record<ThemeName, number> = { morning: 0.6, day: 0.45, evening: 0.5, night: 0.42 };
    for (const [th, g] of this.ambBeds) {
      try {
        g.gain.setTargetAtTime(th === this.ambTheme ? lvl[th] : 0.0001, ctx.currentTime, tc);
      } catch {
        /* ignore */
      }
    }
  }

  private pumpAmbience(): void {
    const ctx = this.ctx;
    if (!ctx || !this.ambBus) return;
    const now = ctx.currentTime;
    if (this.ambNext < now - 0.5) this.ambNext = now + 0.3;
    let guard = 0;
    while (this.ambNext < now + 0.9 && guard++ < 6) {
      const when = this.ambNext;
      const th = this.ambTheme;
      const r = this.hash(when * 91.7 + this.ambSeq++ * 13.3);
      const r2 = this.hash(when * 37.1 + this.ambSeq * 7.7);
      if (th === 'morning') {
        // птицы поют не постоянно: короткая перекличка раз в 4–8 секунд
        if (r < 0.55) this.ambShot(this.birdBuffers, when, 0.45 + r2 * 0.3, 0.9 + r2 * 0.22);
        this.ambNext += 3.8 + r * 4.4;
      } else if (th === 'day') {
        if (r < 0.45) this.ambShot(this.birdBuffers, when, 0.28 + r2 * 0.22, 0.9 + r2 * 0.2);
        this.ambNext += 6.0 + r * 6.0;
      } else if (th === 'evening') {
        this.ambShot(this.cricketBuffers, when, 0.38 + r2 * 0.26, 0.94 + r2 * 0.14);
        this.ambNext += 0.9 + r * 1.5;
      } else {
        if (r < 0.7) this.ambShot(this.cricketBuffers, when, 0.2 + r2 * 0.18, 0.86 + r2 * 0.14);
        this.ambNext += 2.2 + r * 3.0;
      }
    }
  }

  private ambShot(pool: AudioBuffer[], when: number, gain: number, rate: number): void {
    if (pool.length === 0 || !this.ambBus) return;
    const buf = pool[this.ambSeq % pool.length];
    this.playBuf(buf, when, gain, rate, this.ambBus);
  }

  private hash(n: number): number {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  /* ============================ Отладка / тесты ============================ */

  debugState(): Record<string, unknown> {
    return {
      unlocked: this.unlocked,
      ctx: this.ctx?.state ?? 'none',
      muted: this._muted,
      musicVolume: this._musicVol,
      sfxVolume: this._sfxVol,
      scene: this.sceneKind,
      mood: this.mood,
      targetMood: this.targetMood,
      pendingMood: this.pendingMood,
      ambience: this.ambTheme,
      intensity: this.intensity,
      samples: this.oneShots.size,
      loops: this.loopBuffers.size,
      beds: this.bedBuffers.size,
      pads: this.padsReady,
      padsPending: this.padQueue.length,
      deferredPending: this.deferred.length + this.workerQueue.length,
      worker: !!this.worker && !this.workerBroken,
      scheduledNotes: this.scheduledNotes,
      activeLoops: [...this.loops.keys()],
      renderMs: Math.round(this.renderMs),
      padMs: Math.round(this.padMs),
    };
  }
}

/** Глобальный синглтон звука. */
export const audio = new AudioEngine();

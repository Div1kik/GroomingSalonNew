/**
 * Мини-DSP для офлайн-синтеза звуковых сэмплов (без внешних аудиофайлов).
 * Сэмплы рендерятся один раз при первом жесте пользователя в обычные Float32-буферы,
 * а затем воспроизводятся как сэмплы (AudioBufferSourceNode) — отсюда «сэмпловое»
 * звучание при нуле ассетов.
 */

const TAU = Math.PI * 2;

export class Buf {
  readonly sr: number;
  readonly n: number;
  readonly d: Float32Array;
  constructor(sr: number, dur: number, raw?: Float32Array) {
    this.sr = sr;
    this.d = raw ?? new Float32Array(Math.max(1, Math.round(sr * dur)));
    this.n = this.d.length;
  }
  get dur(): number {
    return this.n / this.sr;
  }
  clone(): Buf {
    return new Buf(this.sr, 0, this.d.slice());
  }
}

/** Быстрый детерминированный ГПСЧ (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function midiHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

type Wave = 'sine' | 'tri' | 'saw' | 'square';

function waveAt(wave: Wave, ph: number): number {
  const p = ph - Math.floor(ph);
  switch (wave) {
    case 'tri':
      return 1 - 4 * Math.abs(p - 0.5);
    case 'saw':
      return 2 * p - 1;
    case 'square':
      return p < 0.5 ? 1 : -1;
    default:
      return Math.sin(TAU * p);
  }
}

export interface ToneSpec {
  wave?: Wave;
  f0: number;
  f1?: number;
  /** Частотная/амплитудная модуляция (FM): y = sin(2π·f·t + index·sin(2π·ratio·f·t)). */
  fm?: { ratio: number; index: number; decay?: number };
  /** Вибрато (доля частоты). */
  vib?: { rate: number; depth: number; delay?: number };
  /** Тремоло (глубина 0..1). */
  am?: { rate: number; depth: number };
  attack?: number;
  /** Экспоненциальная постоянная спада после атаки/полки, сек. */
  decay?: number;
  /** Длительность полки до спада, сек. */
  hold?: number;
}

/** Одиночный тон (осциллятор + огибающая). */
export function toneBuf(sr: number, dur: number, s: ToneSpec): Buf {
  const b = new Buf(sr, dur);
  const { d, n } = b;
  const att = Math.min(s.attack ?? 0.004, dur * 0.5);
  const decay = s.decay ?? dur / 3.5;
  const hold = s.hold ?? 0;
  const f0 = s.f0;
  const f1 = s.f1 ?? s.f0;
  let phC = 0;
  let phM = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const k = t / dur;
    let f = f0 * Math.pow(f1 / f0, k);
    if (s.vib) {
      const vd = s.vib.delay ?? 0;
      const amt = t < vd ? 0 : Math.min(1, (t - vd) / 0.06);
      f *= 1 + Math.sin(TAU * s.vib.rate * t) * s.vib.depth * amt;
    }
    let v: number;
    if (s.fm) {
      phC += f / sr;
      phM += (f * s.fm.ratio) / sr;
      const idx = s.fm.index * (s.fm.decay ? Math.exp(-(t - att) / s.fm.decay) : 1);
      v = Math.sin(TAU * phC + (t < att ? 0 : idx) * Math.sin(TAU * phM));
    } else {
      phC += f / sr;
      v = waveAt(s.wave ?? 'sine', phC);
    }
    let env: number;
    if (t < att) env = 0.5 - 0.5 * Math.cos((Math.PI * t) / att);
    else if (t < att + hold) env = 1;
    else env = Math.exp(-(t - att - hold) / decay);
    if (s.am) env *= 1 - s.am.depth * (0.5 + 0.5 * Math.sin(TAU * s.am.rate * t));
    d[i] = v * env;
  }
  return b;
}

/** Белый или розовый шум. */
export function noiseBuf(sr: number, dur: number, seed: number, pink = false): Buf {
  const b = new Buf(sr, dur);
  const r = rng(seed);
  if (!pink) {
    for (let i = 0; i < b.n; i++) b.d[i] = r() * 2 - 1;
    return b;
  }
  // фильтр Пола Келлета (розовый шум)
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < b.n; i++) {
    const w = r() * 2 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    b.d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.25;
  }
  return b;
}

/** Биквадратный фильтр (RBJ), при желании со свипом частоты f0 → f1. In-place. */
export function biquad(b: Buf, type: 'lp' | 'hp' | 'bp', f0: number, q = 0.7, f1?: number): Buf {
  const { d, n, sr } = b;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  let c0 = 0, c1 = 0, c2 = 0, a1 = 0, a2 = 0;
  const set = (f: number): void => {
    const w0 = (TAU * Math.min(sr * 0.45, Math.max(10, f))) / sr;
    const cs = Math.cos(w0);
    const al = Math.sin(w0) / (2 * q);
    const a0 = 1 + al;
    if (type === 'lp') {
      c0 = ((1 - cs) / 2) / a0;
      c1 = (1 - cs) / a0;
      c2 = c0;
    } else if (type === 'hp') {
      c0 = ((1 + cs) / 2) / a0;
      c1 = -(1 + cs) / a0;
      c2 = c0;
    } else {
      c0 = al / a0;
      c1 = 0;
      c2 = -al / a0;
    }
    a1 = (-2 * cs) / a0;
    a2 = (1 - al) / a0;
  };
  set(f0);
  const to = f1 ?? f0;
  for (let i = 0; i < n; i++) {
    if (f1 !== undefined && (i & 31) === 0) set(f0 * Math.pow(to / f0, i / n));
    const x = d[i];
    const y = c0 * x + c1 * x1 + c2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    d[i] = y;
  }
  return b;
}

/** Гребенчатый/формантный фильтр: сумма полосовых фильтров (речевые/звериные форманты). */
export function formants(
  src: Buf,
  specs: Array<{ f: number; to?: number; q?: number; g: number }>,
  dry = 0,
): Buf {
  const out = new Buf(src.sr, src.dur);
  if (dry > 0) for (let i = 0; i < src.n; i++) out.d[i] += src.d[i] * dry;
  for (const s of specs) {
    const c = src.clone();
    biquad(c, 'bp', s.f, s.q ?? 5, s.to);
    for (let i = 0; i < c.n; i++) out.d[i] += c.d[i] * s.g;
  }
  return out;
}

/** Умножить буфер на огибающую (атака/спад косинусом по краям, сек). */
export function edgeEnv(b: Buf, attack: number, release: number, gain = 1): Buf {
  const { d, n, sr } = b;
  const aN = Math.max(1, Math.round(attack * sr));
  const rN = Math.max(1, Math.round(release * sr));
  for (let i = 0; i < n; i++) {
    let e = gain;
    if (i < aN) e *= 0.5 - 0.5 * Math.cos((Math.PI * i) / aN);
    if (i > n - rN) e *= 0.5 - 0.5 * Math.cos((Math.PI * (n - i)) / rN);
    d[i] *= e;
  }
  return b;
}

/** Применить произвольную огибающую как функцию времени. */
export function mulEnv(b: Buf, fn: (t: number, k: number) => number): Buf {
  for (let i = 0; i < b.n; i++) b.d[i] *= fn(i / b.sr, i / b.n);
  return b;
}

/** Прибавить src к dst с задержкой at (сек) и усилением. */
export function add(dst: Buf, src: Buf, at = 0, gain = 1): Buf {
  const off = Math.round(at * dst.sr);
  const lim = Math.min(src.n, dst.n - off);
  for (let i = 0; i < lim; i++) dst.d[off + i] += src.d[i] * gain;
  return dst;
}

export function peakOf(b: Buf): number {
  let p = 0;
  for (let i = 0; i < b.n; i++) {
    const a = Math.abs(b.d[i]);
    if (a > p) p = a;
  }
  return p;
}

/** Нормализация по пику + мягкие края, чтобы не было щелчков. */
export function finalize(b: Buf, peak = 0.88, inMs = 2, outMs = 12): Buf {
  const p = peakOf(b) || 1;
  const k = peak / p;
  for (let i = 0; i < b.n; i++) b.d[i] *= k;
  edgeEnv(b, inMs / 1000, outMs / 1000);
  return b;
}

/**
 * Превращает буфер в бесшовный луп: хвост длиной xfade сек с равномощно
 * подмешивается в начало, итог укорачивается на xfade.
 */
export function loopify(b: Buf, xfade = 0.15): Buf {
  const xN = Math.min(Math.round(xfade * b.sr), Math.floor(b.n / 3));
  const res = new Float32Array(b.n - xN);
  for (let i = 0; i < res.length; i++) {
    if (i < xN) {
      const w = i / xN;
      res[i] = b.d[i] * Math.sin((w * Math.PI) / 2) + b.d[b.n - xN + i] * Math.cos((w * Math.PI) / 2);
    } else {
      res[i] = b.d[i];
    }
  }
  return new Buf(b.sr, 0, res);
}

/** Мягкое насыщение (tanh) — «клеит» слой, убирает резкие пики. */
export function softClip(b: Buf, drive = 1.5): Buf {
  for (let i = 0; i < b.n; i++) b.d[i] = Math.tanh(b.d[i] * drive) / Math.tanh(drive);
  return b;
}

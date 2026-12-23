/**
 * Банк синтезированных «сэмплов»: всё рендерится в Float32-буферы один раз
 * при первом жесте (никаких внешних аудиофайлов), а затем проигрывается как
 * сэмплы. Здесь же — голоса питомцев (формантный синтез), лупы инструментов,
 * подложки времени суток, птицы/сверчки и инструменты для адаптивной музыки.
 */
import {
  Buf,
  rng,
  midiHz,
  toneBuf,
  noiseBuf,
  biquad,
  formants,
  edgeEnv,
  mulEnv,
  add,
  finalize,
  loopify,
  softClip,
} from './synth';

export type ThemeName = 'morning' | 'day' | 'evening' | 'night';

export interface SoundBank {
  /** Одноразовые эффекты: имя → варианты (обычно 1–3). */
  sfx: Record<string, Buf[]>;
  /** Бесшовные лупы инструментов. */
  loops: Record<string, Buf>;
  /** Фоновые подложки по времени суток. */
  beds: Record<ThemeName, Buf>;
  bird: Buf[];
  cricket: Buf[];
  /** Инструменты для музыкального секвенсора (базовая высота — см. INST_BASE). */
  inst: { pluck: Buf; marimba: Buf; bell: Buf; bass: Buf; shaker: Buf; kick: Buf };
  /** Аккорды-пэды (рендерятся лениво, после старта музыки). */
  pads: Record<string, Buf>;
}

/** Базовая высота (Гц) записанных инструментов: playbackRate = midiHz(note) / base. */
export const INST_BASE: Record<'pluck' | 'marimba' | 'bell' | 'bass', number> = {
  pluck: 440,
  marimba: 523.25,
  bell: 880,
  bass: 110,
};

/** Аккорды пэда (MIDI-ноты). */
export const PAD_CHORDS: Record<string, number[]> = {
  C: [48, 55, 59, 64, 67],
  Am: [45, 52, 55, 60, 64],
  F: [41, 53, 57, 60, 64],
  G: [43, 55, 59, 62, 67],
  Dm: [50, 57, 60, 65, 69],
  Bb: [46, 53, 58, 62, 65],
};

/* ============================ Голоса питомцев ============================ */

function catMeow(sr: number, pitch: number, dur: number, seed: number): Buf {
  const raw = new Buf(sr, dur);
  const r = rng(seed);
  let ph = 0;
  for (let i = 0; i < raw.n; i++) {
    const t = i / sr;
    const k = t / dur;
    let f = pitch * (430 + 430 * Math.sin(Math.PI * Math.pow(k, 0.72)));
    f *= 1 + Math.sin(Math.PI * 2 * 5.5 * t) * 0.018 * k;
    ph += f / sr;
    const p = ph - Math.floor(ph);
    const saw = 2 * p - 1;
    const tri = 1 - 4 * Math.abs(p - 0.5);
    raw.d[i] = saw * 0.6 + tri * 0.4 + (r() * 2 - 1) * 0.05;
  }
  mulEnv(raw, (_t, k) => Math.min(1, k / 0.06) * (k > 0.72 ? Math.cos(((k - 0.72) / 0.28) * Math.PI * 0.5) : 1));
  const out = formants(
    raw,
    [
      { f: 1000 * pitch, to: 620 * pitch, q: 4.2, g: 1 },
      { f: 2500 * pitch, to: 1450 * pitch, q: 5.5, g: 0.6 },
      { f: 3400 * pitch, to: 2800 * pitch, q: 7, g: 0.22 },
    ],
    0.12,
  );
  return finalize(out, 0.85, 4, 20);
}

function catTrill(sr: number, pitch: number): Buf {
  const dur = 0.34;
  const raw = toneBuf(sr, dur, { wave: 'saw', f0: 330 * pitch, f1: 620 * pitch, vib: { rate: 27, depth: 0.12 }, attack: 0.02, decay: dur / 1.3 });
  const out = formants(raw, [{ f: 950 * pitch, q: 4, g: 1 }, { f: 2300 * pitch, q: 5.5, g: 0.55 }], 0.15);
  return finalize(out, 0.78, 4, 24);
}

function catPurr(sr: number, pitch: number, dur: number, seed: number): Buf {
  const b = new Buf(sr, dur);
  const r = rng(seed);
  let ph = 0;
  let nz = 0;
  for (let i = 0; i < b.n; i++) {
    const t = i / sr;
    const k = t / dur;
    ph += (112 * pitch) / sr;
    nz += 0.06 * (r() * 2 - 1 - nz);
    const pulse = Math.pow(0.5 + 0.5 * Math.sin(Math.PI * 2 * 26 * t), 3);
    const env = Math.min(1, k / 0.12) * Math.min(1, (1 - k) / 0.18);
    const v = (Math.sin(Math.PI * 2 * ph) * 0.55 + Math.sin(Math.PI * 4 * ph) * 0.15 + nz * 2.2) * pulse;
    b.d[i] = v * env * 0.9;
  }
  return finalize(b, 0.72, 6, 30);
}

function dogBark(sr: number, pitch: number, dur: number, seed: number, soft = false): Buf {
  const raw = new Buf(sr, dur);
  const r = rng(seed);
  let ph = 0;
  const fHi = (soft ? 440 : 340) * pitch;
  const fLo = (soft ? 230 : 140) * pitch;
  for (let i = 0; i < raw.n; i++) {
    const t = i / sr;
    const k = t / dur;
    const f = fHi * Math.pow(fLo / fHi, k);
    ph += f / sr;
    const p = ph - Math.floor(ph);
    raw.d[i] = (2 * p - 1) * 0.55 + (p < 0.5 ? 1 : -1) * 0.25 + (r() * 2 - 1) * (soft ? 0.12 : 0.3);
  }
  mulEnv(raw, (_t, k) => Math.min(1, k / 0.06) * Math.pow(1 - k, soft ? 1.6 : 1.1));
  const out = formants(
    raw,
    soft
      ? [
          { f: 600 * pitch, q: 3, g: 1 },
          { f: 1150 * pitch, q: 4, g: 0.45 },
        ]
      : [
          { f: 680 * pitch, q: 2.8, g: 1 },
          { f: 1450 * pitch, q: 4, g: 0.65 },
          { f: 2400 * pitch, q: 5, g: 0.2 },
        ],
    0.2,
  );
  return finalize(out, soft ? 0.72 : 0.88, 3, 18);
}

function voiceWhine(sr: number, pitch: number, dur: number): Buf {
  const b = new Buf(sr, dur);
  add(b, toneBuf(sr, dur, { f0: 700 * pitch, f1: 1020 * pitch, vib: { rate: 6.2, depth: 0.035, delay: 0.1 }, attack: 0.11, decay: dur / 2.1 }), 0, 0.8);
  add(b, toneBuf(sr, dur, { wave: 'tri', f0: 350 * pitch, f1: 510 * pitch, attack: 0.13, decay: dur / 2.4 }), 0, 0.35);
  return finalize(biquad(b, 'lp', 2600 * pitch, 0.7), 0.72, 6, 40);
}

function panicYowl(sr: number): Buf {
  const raw = toneBuf(sr, 0.75, { wave: 'saw', f0: 780, f1: 420, vib: { rate: 13, depth: 0.05 }, am: { rate: 13, depth: 0.35 }, attack: 0.02, decay: 0.35 });
  const out = formants(
    raw,
    [
      { f: 1150, to: 820, q: 3.5, g: 1 },
      { f: 2500, to: 1700, q: 4.5, g: 0.55 },
      { f: 3400, q: 6, g: 0.2 },
    ],
    0.1,
  );
  add(out, biquad(noiseBuf(sr, 0.5, 77), 'bp', 1200, 1.2, 500), 0, 0.14);
  return finalize(out, 0.88, 4, 40);
}

/* ============================ Инструменты ============================ */

function bellNote(sr: number, f: number, dur: number, decay: number, idx = 2.4): Buf {
  const b = toneBuf(sr, dur, { f0: f, fm: { ratio: 2.76, index: idx * 1.6, decay: 0.25 }, decay });
  add(b, toneBuf(sr, dur, { f0: f, decay: decay * 1.2 }), 0, 0.35);
  return b;
}

/* ============================ Лупы и подложки ============================ */

function loopClipper(sr: number): Buf {
  const dur = 2.4;
  const body = new Buf(sr, dur);
  let ph = 0;
  for (let i = 0; i < body.n; i++) {
    const t = i / sr;
    ph += 96 / sr;
    const p = ph - Math.floor(ph);
    const saw = 2 * p - 1;
    const sq = p < 0.42 ? 1 : -1;
    const mod = 0.55 + 0.45 * Math.sin(Math.PI * 2 * 26 * t);
    body.d[i] = (saw * 0.4 + sq * 0.35) * mod;
  }
  biquad(body, 'lp', 850, 0.8);
  biquad(body, 'hp', 120, 0.7);
  const teeth = noiseBuf(sr, dur, 5);
  biquad(teeth, 'bp', 2600, 1.2);
  mulEnv(teeth, (t) => 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(Math.PI * 2 * 26 * t), 2));
  const out = new Buf(sr, dur);
  add(out, body, 0, 1);
  add(out, teeth, 0, 0.45);
  softClip(out, 1.4);
  finalize(out, 0.82, 2, 2);
  return loopify(out, 0.15);
}

function loopWater(sr: number): Buf {
  const dur = 3.0;
  const n = noiseBuf(sr, dur, 21, true);
  biquad(n, 'bp', 1250, 0.75);
  mulEnv(n, (t) => 0.78 + 0.22 * Math.sin(Math.PI * 2 * 2.3 * t + Math.sin(Math.PI * 2 * 0.7 * t)));
  const out = new Buf(sr, dur);
  add(out, n, 0, 1);
  const r = rng(31);
  for (let k = 0; k < 12; k++) {
    const at = 0.15 + r() * (dur - 0.5);
    const f = 340 + r() * 520;
    add(out, toneBuf(sr, 0.07, { f0: f, f1: f * 1.9, decay: 0.02, attack: 0.004 }), at, 0.12 + r() * 0.14);
  }
  softClip(out, 1.25);
  finalize(out, 0.86, 2, 2);
  return loopify(out, 0.3);
}

function loopDryer(sr: number): Buf {
  const dur = 2.5;
  const n = noiseBuf(sr, dur, 41, true);
  biquad(n, 'lp', 950, 0.6);
  biquad(n, 'hp', 80, 0.7);
  mulEnv(n, (t) => 0.86 + 0.14 * Math.sin(Math.PI * 2 * 0.9 * t));
  const hum = toneBuf(sr, dur, { wave: 'saw', f0: 118, attack: 0.01, decay: 100 });
  biquad(hum, 'lp', 520, 0.7);
  const out = new Buf(sr, dur);
  add(out, n, 0, 1);
  add(out, hum, 0, 0.24);
  add(out, toneBuf(sr, dur, { f0: 236, attack: 0.01, decay: 100 }), 0, 0.08);
  softClip(out, 1.2);
  finalize(out, 0.86, 2, 2);
  return loopify(out, 0.25);
}

function loopCabinet(sr: number): Buf {
  const dur = 2.6;
  const n = noiseBuf(sr, dur, 51, true);
  biquad(n, 'lp', 380, 0.6);
  const out = new Buf(sr, dur);
  add(out, n, 0, 0.6);
  add(out, toneBuf(sr, dur, { f0: 92, attack: 0.02, decay: 100 }), 0, 0.55);
  add(out, toneBuf(sr, dur, { f0: 184, attack: 0.02, decay: 100 }), 0, 0.16);
  add(out, toneBuf(sr, dur, { wave: 'tri', f0: 276, attack: 0.02, decay: 100 }), 0, 0.05);
  finalize(out, 0.8, 2, 2);
  return loopify(out, 0.25);
}

function bed(sr: number, theme: ThemeName): Buf {
  const dur = 3.6;
  const seeds: Record<ThemeName, number> = { morning: 101, day: 102, evening: 103, night: 104 };
  const b = noiseBuf(sr, dur, seeds[theme], true);
  if (theme === 'morning') {
    biquad(b, 'bp', 1300, 0.5);
    biquad(b, 'lp', 3200, 0.7);
    mulEnv(b, (t) => 0.7 + 0.3 * Math.sin(Math.PI * 2 * 0.35 * t));
  } else if (theme === 'day') {
    biquad(b, 'bp', 900, 0.5);
    biquad(b, 'lp', 2200, 0.7);
    mulEnv(b, (t) => 0.78 + 0.22 * Math.sin(Math.PI * 2 * 0.25 * t));
  } else if (theme === 'evening') {
    biquad(b, 'lp', 700, 0.6);
    mulEnv(b, (t) => 0.8 + 0.2 * Math.sin(Math.PI * 2 * 0.2 * t));
  } else {
    biquad(b, 'lp', 420, 0.6);
    mulEnv(b, (t) => 0.88 + 0.12 * Math.sin(Math.PI * 2 * 0.15 * t));
  }
  finalize(b, 0.5, 2, 2);
  return loopify(b, 0.5);
}

function bird(sr: number, kind: number): Buf {
  const b = new Buf(sr, 0.42);
  const note = (at: number, f0: number, f1: number, dur: number, g = 1): void => {
    add(b, toneBuf(sr, dur, { f0, f1, attack: dur * 0.2, decay: dur * 0.5, vib: { rate: 34, depth: 0.03 } }), at, g);
  };
  if (kind === 0) {
    note(0, 2900, 3900, 0.09, 1);
    note(0.11, 3600, 2950, 0.1, 0.85);
    note(0.22, 3100, 3800, 0.08, 0.6);
  } else if (kind === 1) {
    note(0, 3400, 4300, 0.07, 0.9);
    note(0.085, 3400, 4300, 0.07, 0.95);
    note(0.17, 3500, 4500, 0.09, 1);
  } else {
    note(0, 2500, 3300, 0.11, 0.9);
    note(0.15, 2700, 3500, 0.12, 0.8);
  }
  return finalize(biquad(b, 'lp', 5200, 0.7), 0.6, 3, 25);
}

function cricket(sr: number, variant: number): Buf {
  const b = new Buf(sr, 0.24);
  const n = variant === 0 ? 5 : 4;
  for (let k = 0; k < n; k++) {
    add(b, toneBuf(sr, 0.03, { f0: 4300 + variant * 180, decay: 0.012, attack: 0.004, am: { rate: 72, depth: 0.6 } }), k * 0.045, 0.85 - k * 0.09);
  }
  return finalize(b, 0.52, 3, 20);
}

/* ============================ Сборка банка ============================ */
/*
 * Банк разбит на части, чтобы движок мог отрендерить «лёгкое ядро» сразу
 * (щелчки, интерфейс, голоса, инструменты музыки), а тяжёлое (лупы, подложки,
 * фанфары, пэды) — догрузить асинхронными порциями после первого жеста.
 */

/** Базовые эффекты интерфейса и игры (лёгкие, рендерятся в ядре). */
export function buildLightSfx(sr: number): Record<string, Buf[]> {
  const sfx: Record<string, Buf[]> = {};
  const one = (name: string, b: Buf, peak = 0.85): void => {
    sfx[name] = [finalize(b, peak)];
  };

  // --- click: мягкий деревянный щелчок с колокольчиком ---
  {
    const b = new Buf(sr, 0.1);
    add(b, toneBuf(sr, 0.09, { f0: 980, f1: 640, decay: 0.02, attack: 0.002 }), 0, 1);
    add(b, toneBuf(sr, 0.07, { f0: 1960, f1: 1560, decay: 0.012 }), 0.003, 0.28);
    add(b, biquad(noiseBuf(sr, 0.02, 11), 'hp', 3200, 0.7), 0, 0.22);
    one('click', b, 0.8);
  }
  // --- pop ---
  {
    const b = new Buf(sr, 0.16);
    add(b, toneBuf(sr, 0.15, { f0: 300, f1: 760, decay: 0.045, attack: 0.004 }), 0, 1);
    add(b, toneBuf(sr, 0.12, { f0: 600, f1: 1520, decay: 0.03 }), 0, 0.18);
    one('pop', b, 0.82);
  }
  // --- star: хрустальные колокольчики (2 варианта) ---
  sfx.star = [
    (() => {
      const b = new Buf(sr, 0.7);
      add(b, bellNote(sr, 1318.5, 0.65, 0.2, 2.2), 0, 1);
      add(b, bellNote(sr, 1975.5, 0.5, 0.16, 1.4), 0.045, 0.45);
      return finalize(b, 0.8);
    })(),
    (() => {
      const b = new Buf(sr, 0.7);
      add(b, bellNote(sr, 1568, 0.65, 0.2, 2.0), 0, 1);
      add(b, bellNote(sr, 2349.3, 0.5, 0.15, 1.3), 0.04, 0.4);
      return finalize(b, 0.8);
    })(),
  ];
  // --- coin ---
  {
    const b = new Buf(sr, 0.45);
    add(b, toneBuf(sr, 0.1, { wave: 'tri', f0: 987.8, decay: 0.04, attack: 0.002 }), 0, 0.8);
    add(b, toneBuf(sr, 0.1, { f0: 987.8, decay: 0.04 }), 0, 0.3);
    add(b, toneBuf(sr, 0.36, { wave: 'tri', f0: 1318.5, decay: 0.12 }), 0.07, 0.9);
    add(b, toneBuf(sr, 0.32, { f0: 2637, decay: 0.07 }), 0.07, 0.22);
    add(b, toneBuf(sr, 0.3, { f0: 1318.5, decay: 0.1 }), 0.07, 0.25);
    one('coin', b, 0.82);
  }
  // --- heart ---
  {
    const b = new Buf(sr, 0.42);
    add(b, toneBuf(sr, 0.26, { f0: 523.25, f1: 784, decay: 0.09, attack: 0.01 }), 0, 0.9);
    add(b, toneBuf(sr, 0.24, { f0: 1046.5, decay: 0.08, attack: 0.008 }), 0.085, 0.55);
    add(b, toneBuf(sr, 0.24, { f0: 659.25, decay: 0.09, attack: 0.01 }), 0.085, 0.28);
    one('heart', b, 0.8);
  }
  // --- panic ---
  one('panic', panicYowl(sr), 0.9);
  // --- whine ---
  one('whine', voiceWhine(sr, 1, 0.5), 0.75);
  // --- snip: ножницы ---
  {
    const b = new Buf(sr, 0.14);
    for (const at of [0, 0.05]) {
      add(b, biquad(noiseBuf(sr, 0.025, 13 + at * 100), 'hp', 2800, 0.7), at, 0.8);
      add(b, toneBuf(sr, 0.03, { f0: 4200, decay: 0.008, attack: 0.001 }), at, 0.5);
      add(b, toneBuf(sr, 0.03, { f0: 6300, decay: 0.006, attack: 0.001 }), at, 0.25);
    }
    one('snip', b, 0.8);
  }
  // --- foam: пузырьки пены ---
  {
    const b = new Buf(sr, 0.32);
    const r = rng(17);
    for (let k = 0; k < 4; k++) {
      const f = 380 + r() * 350;
      add(b, toneBuf(sr, 0.08, { f0: f, f1: f * 2.2, decay: 0.02, attack: 0.005 }), k * 0.06 + r() * 0.02, 0.8 - k * 0.1);
    }
    const n = noiseBuf(sr, 0.26, 19);
    biquad(n, 'bp', 1400, 1.4, 2100);
    add(b, n, 0, 0.25);
    one('foam', b, 0.75);
  }
  // --- towel: пушистое полотенце ---
  {
    const n = noiseBuf(sr, 0.28, 23, true);
    biquad(n, 'bp', 480, 0.8, 1500);
    mulEnv(n, (_t, k) => Math.sin(Math.PI * Math.min(1, k * 1.05)) ** 1.2);
    one('towel', n, 0.72);
  }
  // --- stage ---
  {
    const b = new Buf(sr, 0.6);
    add(b, bellNote(sr, 784, 0.55, 0.18, 1.8), 0, 0.9);
    add(b, bellNote(sr, 1046.5, 0.5, 0.18, 1.8), 0.09, 0.9);
    add(b, biquad(noiseBuf(sr, 0.25, 29), 'hp', 5200, 0.7), 0.02, 0.12);
    one('stage', b, 0.82);
  }
  // --- error ---
  {
    const b = new Buf(sr, 0.4);
    add(b, toneBuf(sr, 0.16, { wave: 'tri', f0: 196, decay: 0.07 }), 0, 0.8);
    add(b, toneBuf(sr, 0.16, { f0: 196, decay: 0.07 }), 0, 0.3);
    add(b, toneBuf(sr, 0.2, { wave: 'tri', f0: 147, decay: 0.08 }), 0.13, 0.8);
    add(b, toneBuf(sr, 0.2, { f0: 147, decay: 0.08 }), 0.13, 0.3);
    one('error', biquad(b, 'lp', 900, 0.7), 0.8);
  }
  // --- open / close ---
  {
    const b = new Buf(sr, 0.28);
    const n = noiseBuf(sr, 0.2, 47);
    biquad(n, 'bp', 480, 0.7, 1700);
    mulEnv(n, (_t, k) => Math.sin(Math.PI * k));
    add(b, n, 0, 0.35);
    add(b, toneBuf(sr, 0.14, { f0: 640, f1: 920, decay: 0.05, attack: 0.01 }), 0.03, 0.6);
    one('open', b, 0.72);
  }
  {
    const b = new Buf(sr, 0.26);
    const n = noiseBuf(sr, 0.19, 49);
    biquad(n, 'bp', 1700, 0.7, 460);
    mulEnv(n, (_t, k) => Math.sin(Math.PI * k));
    add(b, n, 0, 0.35);
    add(b, toneBuf(sr, 0.13, { f0: 720, f1: 470, decay: 0.045, attack: 0.008 }), 0.01, 0.55);
    one('close', b, 0.7);
  }
  return sfx;
}

/** Торжественные фанфары (рендерятся в фоне после старта). */
export function buildFanfares(sr: number): Record<string, Buf[]> {
  const sfx: Record<string, Buf[]> = {};
  const one = (name: string, b: Buf, peak = 0.85): void => {
    sfx[name] = [finalize(b, peak)];
  };
  // --- success ---
  {
    const b = new Buf(sr, 1.1);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      add(b, toneBuf(sr, 0.38, { wave: 'tri', f0: f, decay: 0.14, attack: 0.004 }), i * 0.085, 0.8);
      add(b, toneBuf(sr, 0.38, { f0: f, decay: 0.16 }), i * 0.085, 0.35);
      add(b, bellNote(sr, f * 2, 0.32, 0.12, 1.2), i * 0.085 + 0.005, 0.16);
    });
    add(b, biquad(noiseBuf(sr, 0.35, 33), 'hp', 6000, 0.7), 0.38, 0.1);
    one('success', b, 0.86);
  }
  // --- levelup ---
  {
    const b = new Buf(sr, 1.55);
    for (const m of [48, 52, 55, 60]) {
      add(b, toneBuf(sr, 1.4, { wave: 'tri', f0: midiHz(m), attack: 0.06, decay: 0.45 }), 0, 0.34);
    }
    add(b, toneBuf(sr, 1.4, { f0: midiHz(60) * 1.004, attack: 0.08, decay: 0.5 }), 0, 0.24);
    [72, 76, 79, 83, 84, 88].forEach((m, i) => {
      add(b, toneBuf(sr, 0.36, { wave: 'tri', f0: midiHz(m), decay: 0.14 }), 0.08 + i * 0.085, 0.62);
      add(b, bellNote(sr, midiHz(m), 0.36, 0.15, 1.5), 0.08 + i * 0.085, 0.3);
    });
    add(b, biquad(noiseBuf(sr, 0.6, 37), 'hp', 6000, 0.7), 0.5, 0.11);
    one('levelup', b, 0.88);
  }
  // --- quest ---
  {
    const b = new Buf(sr, 0.8);
    [783.99, 880, 1046.5].forEach((f, i) => add(b, bellNote(sr, f, 0.62, 0.2, 1.9), i * 0.085, 0.9));
    one('quest', b, 0.82);
  }
  // --- upgrade ---
  {
    const b = new Buf(sr, 0.8);
    const w = noiseBuf(sr, 0.2, 43);
    biquad(w, 'bp', 420, 1.0, 2400);
    mulEnv(w, (_t, k) => Math.sin(Math.PI * k) ** 1.3);
    add(b, w, 0, 0.3);
    [440, 554.37, 659.25, 880].forEach((f, i) => add(b, toneBuf(sr, 0.36, { wave: 'tri', f0: f, decay: 0.13 }), 0.05 + i * 0.06, 0.7));
    add(b, bellNote(sr, 1318.5, 0.45, 0.15, 1.6), 0.3, 0.6);
    one('upgrade', b, 0.84);
  }
  return sfx;
}

/** Голоса питомцев (формантный синтез, свои варианты). */
export function buildVoices(sr: number): Record<string, Buf[]> {
  return {
    meow: [catMeow(sr, 1.0, 0.62, 3), catMeow(sr, 1.14, 0.52, 7), catMeow(sr, 0.9, 0.7, 11)],
    trill: [catTrill(sr, 1.0), catTrill(sr, 1.15)],
    purr: [catPurr(sr, 1.0, 1.25, 5), catPurr(sr, 1.12, 1.1, 9)],
    bark: [dogBark(sr, 1.0, 0.22, 3), dogBark(sr, 0.86, 0.25, 7), dogBark(sr, 1.14, 0.2, 11)],
    woof: [dogBark(sr, 1.14, 0.17, 13, true), dogBark(sr, 1.0, 0.19, 17, true)],
    catwhine: [voiceWhine(sr, 1.15, 0.5)],
    dogwhine: [voiceWhine(sr, 0.85, 0.55)],
  };
}

/** Бесшовные лупы инструментов. */
export function buildLoops(sr: number): Record<string, Buf> {
  return {
    clipper: loopClipper(sr),
    water: loopWater(sr),
    dryer: loopDryer(sr),
    cabinet: loopCabinet(sr),
  };
}

/** Подложки времени суток и птицы/сверчки. */
export function buildBeds(sr: number): { beds: Record<ThemeName, Buf>; bird: Buf[]; cricket: Buf[] } {
  return {
    beds: {
      morning: bed(sr, 'morning'),
      day: bed(sr, 'day'),
      evening: bed(sr, 'evening'),
      night: bed(sr, 'night'),
    },
    bird: [bird(sr, 0), bird(sr, 1), bird(sr, 2)],
    cricket: [cricket(sr, 0), cricket(sr, 1)],
  };
}

/** Инструменты музыкального секвенсора. */
export function buildInst(sr: number): SoundBank['inst'] {
  return {
    pluck: finalize(
      (() => {
        const b = new Buf(sr, 0.55);
        add(b, toneBuf(sr, 0.55, { wave: 'tri', f0: INST_BASE.pluck, decay: 0.11, attack: 0.003 }), 0, 0.8);
        add(b, toneBuf(sr, 0.5, { f0: INST_BASE.pluck, decay: 0.13, attack: 0.003 }), 0, 0.5);
        add(b, toneBuf(sr, 0.3, { wave: 'saw', f0: INST_BASE.pluck * 2, decay: 0.04, attack: 0.002 }), 0, 0.12);
        return biquad(b, 'lp', 3200, 0.7);
      })(),
      0.85,
    ),
    marimba: finalize(
      (() => {
        const b = new Buf(sr, 0.7);
        add(b, toneBuf(sr, 0.7, { f0: INST_BASE.marimba, fm: { ratio: 3, index: 1.3, decay: 0.03 }, decay: 0.14 }), 0, 0.85);
        add(b, toneBuf(sr, 0.7, { f0: INST_BASE.marimba, decay: 0.18 }), 0, 0.45);
        return b;
      })(),
      0.85,
    ),
    bell: finalize(
      (() => {
        const b = new Buf(sr, 1.6);
        add(b, bellNote(sr, INST_BASE.bell, 1.6, 0.5, 2.2), 0, 1);
        add(b, toneBuf(sr, 0.6, { f0: INST_BASE.bell * 2, decay: 0.18 }), 0, 0.2);
        return b;
      })(),
      0.8,
    ),
    bass: finalize(
      (() => {
        const b = new Buf(sr, 0.6);
        add(b, toneBuf(sr, 0.6, { wave: 'tri', f0: INST_BASE.bass, decay: 0.16, attack: 0.006 }), 0, 0.8);
        add(b, toneBuf(sr, 0.6, { f0: INST_BASE.bass, decay: 0.2, attack: 0.006 }), 0, 0.7);
        add(b, toneBuf(sr, 0.4, { f0: INST_BASE.bass * 2, decay: 0.09 }), 0, 0.15);
        return biquad(b, 'lp', 700, 0.7);
      })(),
      0.88,
    ),
    shaker: finalize(
      (() => {
        const n = noiseBuf(sr, 0.09, 61);
        biquad(n, 'bp', 6800, 1.4);
        mulEnv(n, (_t, k) => Math.min(1, k / 0.12) * Math.pow(1 - k, 1.6));
        return n;
      })(),
      0.7,
    ),
    kick: finalize(
      (() => {
        const b = new Buf(sr, 0.26);
        add(b, toneBuf(sr, 0.26, { f0: 140, f1: 48, decay: 0.07, attack: 0.004 }), 0, 1);
        add(b, biquad(noiseBuf(sr, 0.012, 63), 'hp', 1800, 0.7), 0, 0.12);
        return b;
      })(),
      0.9,
    ),
  };
}

/** Полный банк целиком (для тестов/офлайн-проверки). */
export function buildBank(sr: number): SoundBank {
  const { beds, bird, cricket } = buildBeds(sr);
  return {
    sfx: { ...buildLightSfx(sr), ...buildFanfares(sr), ...buildVoices(sr) },
    loops: buildLoops(sr),
    beds,
    bird,
    cricket,
    inst: buildInst(sr),
    pads: {},
  };
}

/** Пэд-аккорд (тяжёлый — рендерится лениво, после запуска музыки). */
export function buildPad(sr: number, name: string): Buf {
  const dur = 4.0;
  const notes = PAD_CHORDS[name] ?? PAD_CHORDS.C;
  const b = new Buf(sr, dur);
  const g = 2.1 / notes.length;
  for (const m of notes) {
    const f = midiHz(m);
    add(b, toneBuf(sr, dur, { wave: 'tri', f0: f, attack: 0.5, hold: dur - 1.5, decay: 0.45 }), 0, 0.55 * g);
    add(b, toneBuf(sr, dur, { wave: 'saw', f0: f * 1.003, attack: 0.65, hold: dur - 1.7, decay: 0.5 }), 0, 0.22 * g);
  }
  biquad(b, 'lp', 1100, 0.6);
  edgeEnv(b, 0.25, 0.45);
  return finalize(b, 0.75, 20, 60);
}

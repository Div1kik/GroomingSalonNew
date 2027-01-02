/**
 * Фоновый синтез звуковых сэмплов (v1.34).
 *
 * Раньше SoundBank синтезировал сэмплы в главном потоке порциями: на телефоне это давало
 * длинные задачи по 100–500 мс и просадки кадров в меню/при запуске (профиль показал
 * toneBuf/catPurr/catMeow/softClip и др. в топе). Теперь всю математику делает Web Worker,
 * а главный поток только принимает готовые Float32-буферы (transferable, без копирования)
 * и оборачивает их в AudioBuffer. Если Worker недоступен — AudioEngine откатывается на
 * прежний синтез в главном потоке.
 */
import { buildBeds, buildFanfares, buildInst, buildLightSfx, buildLoops, buildPad, buildVoices } from './SoundBank';
import type { Buf } from './synth';

export type SoundJobKind = 'light' | 'voices' | 'inst' | 'loops' | 'beds' | 'fanfares' | 'pad';

export interface SoundJobRequest {
  id: number;
  job: SoundJobKind;
  /** Частота дискретизации AudioContext (основные сэмплы). */
  sr: number;
  /** Пониженная частота для подложек. */
  lowSr: number;
  /** Частота для пэдов (тоже пониженная). */
  padSr: number;
  /** Имя аккорда для job === 'pad'. */
  name?: string;
}

export type SoundItemGroup = 'sfx' | 'inst' | 'loops' | 'beds' | 'bird' | 'cricket' | 'pad';

export interface SoundItem {
  group: SoundItemGroup;
  name: string;
  index: number;
  sr: number;
  d: Float32Array;
}

export interface SoundJobResponse {
  id: number;
  items: SoundItem[];
  /** Сколько миллисекунд занял синтез в воркере (для отладки). */
  ms: number;
}

const wctx = self as unknown as {
  onmessage: ((ev: MessageEvent<SoundJobRequest>) => void) | null;
  postMessage: (msg: unknown, transfer?: Transferable[]) => void;
};

function add(items: SoundItem[], group: SoundItemGroup, name: string, index: number, b: Buf): void {
  items.push({ group, name, index, sr: b.sr, d: b.d });
}

function runJob(req: SoundJobRequest): SoundItem[] {
  const items: SoundItem[] = [];
  switch (req.job) {
    case 'light': {
      for (const [name, list] of Object.entries(buildLightSfx(req.sr))) list.forEach((b, i) => add(items, 'sfx', name, i, b));
      break;
    }
    case 'voices': {
      for (const [name, list] of Object.entries(buildVoices(req.sr))) list.forEach((b, i) => add(items, 'sfx', name, i, b));
      break;
    }
    case 'fanfares': {
      for (const [name, list] of Object.entries(buildFanfares(req.sr))) list.forEach((b, i) => add(items, 'sfx', name, i, b));
      break;
    }
    case 'inst': {
      for (const [name, b] of Object.entries(buildInst(req.sr))) add(items, 'inst', name, 0, b);
      break;
    }
    case 'loops': {
      for (const [name, b] of Object.entries(buildLoops(req.sr))) add(items, 'loops', name, 0, b);
      break;
    }
    case 'beds': {
      const { beds, bird, cricket } = buildBeds(req.lowSr);
      for (const [name, b] of Object.entries(beds)) add(items, 'beds', name, 0, b);
      bird.forEach((b, i) => add(items, 'bird', 'bird', i, b));
      cricket.forEach((b, i) => add(items, 'cricket', 'cricket', i, b));
      break;
    }
    case 'pad': {
      if (req.name) add(items, 'pad', req.name, 0, buildPad(req.padSr, req.name));
      break;
    }
  }
  return items;
}

wctx.onmessage = (ev: MessageEvent<SoundJobRequest>) => {
  const req = ev.data;
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  let items: SoundItem[] = [];
  try {
    items = runJob(req);
  } catch {
    /* пустой ответ — главный поток переключится на запасной синтез */
  }
  const ms = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
  const transfer: Transferable[] = [];
  const seen = new Set<ArrayBufferLike>();
  for (const it of items) {
    const buf = it.d.buffer;
    if (buf && !seen.has(buf)) {
      seen.add(buf);
      transfer.push(buf as ArrayBuffer);
    }
  }
  const res: SoundJobResponse = { id: req.id, items, ms };
  wctx.postMessage(res, transfer);
};

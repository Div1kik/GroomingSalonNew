/**
 * Маршрут ухода за питомцем: набор процедур, их порядок и параметры этапов.
 *
 * Раньше все клиенты проходили один и тот же маршрут «стрижка → мытьё → вытирание → сушка».
 * Теперь у каждого визита свой маршрут из 7–9 процедур:
 *   - гигиена: протирание глазок и ушек ватным диском, стрижка когтей;
 *   - стрижка: машинка + ровнение ножницами для длинношёрстных (Луна, Арчи);
 *   - мытьё и уходовое средство (кондиционер / спрей / бальзам / масло);
 *   - вытирание и сушка.
 * Порядок гигиены и место ножниц зависят от питомца и дня — визиты не повторяются.
 */
import type { PetDef, PetId, StageId } from '../types';
import { seededRandom } from './quests';
import { i18n } from '../i18n';

export type WorkStageId = 'ears' | 'nails' | 'comb' | 'cut' | 'scissors' | 'wash' | 'care' | 'towel' | 'dry';

export interface StageInfo {
  /** Короткая подпись для карточки клиента. */
  short: string;
  /** Иконка для подсказки. */
  icon: string;
  /** Инструмент-курсор. */
  tool: string;
  /** Станция: стол / ванна / коврик. */
  station: 'table' | 'tub' | 'mat';
  /** Длительность этапа в секундах при активной работе без бонусов. */
  baseSec: number;
  /** Цвет полосы прогресса. */
  color: number;
  /** Подпись действия в нижней подсказке. */
  prompt: (def: PetDef) => string;
}

export const STAGE_INFO: Record<WorkStageId, StageInfo> = {
  ears: {
    short: i18n('Глазки и ушки'),
    icon: 'icon_ears',
    tool: 'tool_cotton',
    station: 'table',
    // v1.15: быстрее (было 4.8 с) — протираем только мордочку, а не всю шёрстку
    baseSec: 3.0,
    color: 0x8fd0f0,
    prompt: () => i18n('Води ватным диском по мордочке'),
  },
  nails: {
    short: i18n('Коготки'),
    icon: 'icon_nails',
    tool: 'tool_nails',
    station: 'table',
    baseSec: 0,
    color: 0xffc24a,
    prompt: () => i18n('Коготки: нажми щипцами на лапки'),
  },
  cut: {
    short: i18n('Стрижка'),
    icon: 'icon_clipper',
    tool: 'tool_clipper',
    station: 'table',
    baseSec: 9.5,
    color: 0xf59bb0,
    prompt: () => i18n('Води машинкой по шёрстке'),
  },
  comb: {
    short: i18n('Колтуны'),
    icon: 'icon_comb',
    tool: 'tool_comb',
    station: 'table',
    // v1.21: разнообразие ухода — у длинношёрстных гостей бывают колтуны, их распутывают пуходёркой
    baseSec: 5.0,
    color: 0xd9a066,
    prompt: () => i18n('Расчеши колтуны пуходёркой'),
  },
  scissors: {
    short: i18n('Ножницы'),
    icon: 'icon_scissors',
    tool: 'tool_scissors',
    station: 'table',
    baseSec: 5.5,
    color: 0xf59bb0,
    prompt: () => i18n('Ровняй шёрстку ножницами'),
  },
  wash: {
    short: i18n('Мытьё'),
    icon: 'icon_sponge',
    tool: 'tool_sponge',
    station: 'tub',
    // чуть быстрее, чем в v1.4 (было 10.5 с): мытьё не должно утомлять
    baseSec: 8.6,
    color: 0x7fc7f0,
    prompt: () => i18n('Води губкой — смывай пену'),
  },
  care: {
    short: i18n('Уход'),
    icon: 'icon_care',
    tool: 'tool_care',
    station: 'mat',
    // короче (было 6 с, затем 4.5 с): в v1.15 ускорено ещё — нанесение средства не рутина
    baseSec: 3.0,
    color: 0xa9d99a,
    prompt: () => i18n('Води флаконом — наноси уход'),
  },
  towel: {
    short: i18n('Вытирание'),
    icon: 'icon_towel',
    tool: 'tool_towel',
    station: 'mat',
    baseSec: 7,
    color: 0x7fd3a8,
    prompt: () => i18n('Води полотенцем по шёрстке'),
  },
  dry: {
    short: i18n('Сушка'),
    icon: 'icon_dryer',
    tool: 'tool_dryer',
    station: 'mat',
    baseSec: 9.5,
    color: 0xb7a3ef,
    prompt: () => i18n('Води феном по шёрстке'),
  },
};

export const WORK_STAGES: WorkStageId[] = ['ears', 'nails', 'comb', 'cut', 'scissors', 'wash', 'care', 'towel', 'dry'];

export function isWorkStage(stage: StageId | null | undefined): stage is WorkStageId {
  return !!stage && (WORK_STAGES as string[]).includes(stage);
}

/** Длинношёрстным нужна ровность ножницами (после машинки или как финальный штрих). */
export function needsScissors(def: PetDef): boolean {
  return def.longHair;
}

const PET_INDEX: Record<string, number> = {
  luna: 0,
  barsik: 1,
  mia: 2,
  archi: 3,
  iriska: 4,
  bublik: 5,
  grom: 6,
  raccoon: 7,
  lizard: 8,
  guinea: 9,
};

/** Индекс питомца для выбора варианта маршрута (у сгенерированных — от хэша id). */
export function routineIndex(id: PetId): number {
  const fixed = PET_INDEX[id];
  if (fixed !== undefined) return fixed;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return 10 + (h % 97);
}

/**
 * Маршрут визита. Три варианта порядка:
 *   0 — гигиена → стрижка → [ножницы] → мытьё → уход → вытирание → сушка;
 *   1 — коготки → стрижка → [ножницы] → глазки/ушки → мытьё → уход → вытирание → сушка;
 *   2 — стрижка → глазки/ушки → коготки → мытьё → уход → вытирание → сушка → [ножницы].
 * Для длинношёрстных в варианте 2 ножницы — финальный штрих после сушки.
 */
export function routineVariant(def: PetDef, day: number, slotIndex: number, petIndex: number): number {
  // Первый день — знакомство: первым трём клиентам по одному варианту, дальше — детерминированно
  if (day === 1 && slotIndex < 3) return slotIndex;
  return Math.floor(seededRandom(day * 911 + slotIndex * 53 + petIndex * 17 + 5)() * 3);
}

/**
 * Колтуны (v1.21): у длинношёрстных гостей перед стрижкой иногда есть колтуны — их распутывают
 * пуходёркой. Детерминированно: средний вариант маршрута длинношёрстного (variant 1), кроме самого
 * первого визита в игре (день 1, первый гость) — новичку этап не добавляем.
 */
export function hasMats(def: PetDef, day: number, slotIndex: number, petIndex: number): boolean {
  if (!def.longHair) return false;
  if (day === 1 && slotIndex === 0) return false;
  return routineVariant(def, day, slotIndex, petIndex) === 1;
}

function routineBase(def: PetDef, day: number, slotIndex: number, petIndex: number): StageId[] {
  const sc = needsScissors(def);
  switch (routineVariant(def, day, slotIndex, petIndex)) {
    case 0:
      return ['ears', 'nails', 'cut', ...(sc ? (['scissors'] as StageId[]) : []), 'wash', 'care', 'towel', 'dry'];
    case 1:
      return ['nails', 'cut', ...(sc ? (['scissors'] as StageId[]) : []), 'ears', 'wash', 'care', 'towel', 'dry'];
    default:
      return ['cut', 'ears', 'nails', 'wash', 'care', 'towel', 'dry', ...(sc ? (['scissors'] as StageId[]) : [])];
  }
}

export function routineFor(def: PetDef, day: number, slotIndex: number, petIndex: number): StageId[] {
  const base = routineBase(def, day, slotIndex, petIndex);
  // колтуны — первым делом: распутать до стрижки
  return hasMats(def, day, slotIndex, petIndex) ? (['comb', ...base] as StageId[]) : base;
}

/** Короткая строка маршрута для карточки заказа: «Глазки и ушки → Коготки → Стрижка…». */
export function routineText(route: StageId[]): string {
  return route
    .map((s) => (s === 'dry' ? i18n('Сушка') : (STAGE_INFO[s as WorkStageId]?.short ?? s)))
    .join(' → ');
}

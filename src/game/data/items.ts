/**
 * Лавка мелочей: расходуемые наборы для свободы выбора во время визита.
 *
 *  - «Уход за шёрсткой» — средство, которое игрок выбирает на этапе ухода;
 *  - «Лакомства» и «Игрушки» — можно дать питомцу в начале или в процессе, чтобы снизить стресс;
 *  - «Украшения» — финальный штрих после процедур: бантик, ленточка, бандана… влияют на опыт и репутацию.
 *
 * Всё это закупается за монеты в «Лавке» (окно «Ремонт и гости» → вкладка «Лавка»)
 * либо приходит подарочным набором за просмотр рекламы (1 раз в день).
 */
import type { PetKind } from '../types';

export type ItemCategory = 'care' | 'treat' | 'toy' | 'style';

export interface ItemDef {
  id: string;
  category: ItemCategory;
  /** Название в витрине и выборе. */
  name: string;
  /** Короткое название для строки бонусов на экране награды. */
  short: string;
  desc: string;
  /** Ключ иконки (64×64). */
  icon: string;
  /** Ключ текстуры «надетого» украшения (520×520, координаты питомца). */
  wear?: string;
  price: number;
  reqLevel?: number;
  /** Уходовые средства: прибавка к росту спокойствия во время нанесения (в секунду). */
  careCalm?: number;
  /** Уходовые средства: на сколько (0..1) замедляется спад спокойствия после нанесения. */
  calmDecayCut?: number;
  /** Лакомства и игрушки: мгновенный прирост спокойствия. */
  calm?: number;
  /** Любимый вид питомца: дополнительный прирост спокойствия. */
  favKind?: PetKind;
  calmExtra?: number;
  /** Игрушки: сколько секунд питомец меньше нервничает и медленнее теряет спокойствие. */
  guardSec?: number;
  guardMult?: number;
  /** Бонусы к награде за визит. */
  xpPct?: number;
  tipPct?: number;
  rep?: number;
}

/**
 * Баланс v1.8: «поглаживание» даёт +10 спокойствия за тап (кулдаун 0,28 с), но требует
 * оторваться от инструмента. Товары поэтому дают то, чего тап дать не может:
 *  - лакомства — мгновенный запас спокойствия (≈3–4 поглаживания, не отрываясь от работы);
 *  - игрушки — 12 с «дзена»: спад спокойствия ×0,5–0,55, «капризы» реже и вдвое слабее;
 *  - средства ухода и украшения — процентные бонусы, которые окупаются на 3★-визите
 *    (на обычном 3★ — примерно в ноль, на ночном и экзотическом — с прибылью):
 *    +30% чаевых ≈ 20 монет на обычном 3★-визите (67,5 базы) и ≈ 46 на экзотическом.
 *    Бальзам — «страховка спокойствия»: +25 спокойствия за уход и −30% спада после него.
 */
export const ITEMS: ItemDef[] = [
  // ---------------------------- Уходовые средства ----------------------------
  {
    id: 'care_base',
    category: 'care',
    name: 'Стандартный уход',
    short: 'стандартный уход',
    desc: 'Лёгкий базовый уход. Всегда в наличии, без бонусов.',
    icon: 'item_care_base',
    price: 0,
  },
  {
    id: 'care_balm',
    category: 'care',
    name: 'Ромашковый бальзам',
    short: 'ромашковый бальзам',
    desc: 'Сильно успокаивает в уходе и потом замедляет спад спокойствия.',
    icon: 'item_care_balm',
    price: 16,
    careCalm: 4.5,
    calmDecayCut: 0.3,
  },
  {
    id: 'care_oil',
    category: 'care',
    name: 'Кокосовое масло',
    short: 'кокосовое масло',
    desc: 'Мягко успокаивает и даёт +30% к чаевым.',
    icon: 'item_care_oil',
    price: 20,
    careCalm: 1.0,
    tipPct: 0.3,
  },
  {
    id: 'care_spray',
    category: 'care',
    name: 'Спрей-блеск',
    short: 'спрей-блеск',
    desc: '+25% к чаевым и +0.20 к репутации салона.',
    icon: 'item_care_spray',
    price: 16,
    tipPct: 0.25,
    rep: 0.2,
  },
  {
    id: 'care_mask',
    category: 'care',
    name: 'Маска с арганой',
    short: 'маска с арганой',
    desc: '+40% опыта за визит: питомец выглядит как с обложки.',
    icon: 'item_care_mask',
    price: 18,
    xpPct: 0.4,
  },

  // ------------------------------- Лакомства -------------------------------
  {
    id: 'treat_biscuit',
    category: 'treat',
    name: 'Печенье-лапка',
    short: 'печенье-лапка',
    desc: '+32 спокойствия в любой момент визита — как три поглаживания, но не отрываясь от работы.',
    icon: 'item_treat_biscuit',
    price: 16,
    calm: 32,
  },
  {
    id: 'treat_fish',
    category: 'treat',
    name: 'Рыбные снеки',
    short: 'рыбные снеки',
    desc: '+42 спокойствия, а котикам особенно по душе (+12).',
    icon: 'item_treat_fish',
    price: 22,
    calm: 42,
    favKind: 'cat',
    calmExtra: 12,
  },

  // -------------------------------- Игрушки --------------------------------
  {
    id: 'toy_ball',
    category: 'toy',
    name: 'Мячик с бубенчиком',
    short: 'мячик',
    desc: '+16 спокойствия и 12 секунд питомец почти не нервничает.',
    icon: 'item_toy_ball',
    price: 22,
    calm: 16,
    guardSec: 12,
    guardMult: 0.55,
  },
  {
    id: 'toy_feather',
    category: 'toy',
    name: 'Пёрышко на палочке',
    short: 'пёрышко',
    desc: '+22 спокойствия (котикам +10) и 12 секунд заметно меньше стресса.',
    icon: 'item_toy_feather',
    price: 28,
    calm: 22,
    favKind: 'cat',
    calmExtra: 10,
    guardSec: 12,
    guardMult: 0.5,
  },

  // ------------------------------- Украшения -------------------------------
  {
    id: 'bow_pink',
    category: 'style',
    name: 'Бантик-роза',
    short: 'бантик-роза',
    desc: '+20% опыта за визит.',
    icon: 'item_bow_pink',
    wear: 'wear_bow_pink',
    price: 12,
    xpPct: 0.2,
  },
  {
    id: 'ribbon_lilac',
    category: 'style',
    name: 'Ленточка-сирень',
    short: 'ленточка-сирень',
    desc: '+0.25 к репутации салона и +10% к чаевым.',
    icon: 'item_ribbon_lilac',
    wear: 'wear_ribbon_lilac',
    price: 10,
    rep: 0.25,
    tipPct: 0.1,
  },
  {
    id: 'flower_daisy',
    category: 'style',
    name: 'Ромашка за ушком',
    short: 'ромашка',
    desc: '+15% опыта и +0.15 к репутации.',
    icon: 'item_flower_daisy',
    wear: 'wear_flower_daisy',
    price: 16,
    xpPct: 0.15,
    rep: 0.15,
  },
  {
    id: 'bandana_mint',
    category: 'style',
    name: 'Мятная бандана',
    short: 'мятная бандана',
    desc: '+30% к чаевым за визит.',
    icon: 'item_bandana_mint',
    wear: 'wear_bandana_mint',
    price: 20,
    tipPct: 0.3,
  },
  {
    id: 'crown_gold',
    category: 'style',
    name: 'Золотая коронка',
    short: 'золотая коронка',
    desc: '+35% чаевых, +30% опыта и +0.30 репутации. Для звёздных салонов.',
    icon: 'item_crown_gold',
    wear: 'wear_crown_gold',
    price: 36,
    reqLevel: 4,
    xpPct: 0.3,
    rep: 0.3,
    tipPct: 0.35,
  },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

const idsOf = (cat: ItemCategory): string[] => ITEMS.filter((i) => i.category === cat).map((i) => i.id);

/** Средства для окна выбора на этапе «Уход». */
export const CARE_ORDER: string[] = idsOf('care');
/** Украшения для финального окна. */
export const STYLE_ORDER: string[] = idsOf('style');
export const TREAT_ORDER: string[] = idsOf('treat');
export const TOY_ORDER: string[] = idsOf('toy');
/** Витрина лавки: всё, кроме бесплатного стандартного ухода. */
export const SHOP_ORDER: string[] = ITEMS.filter((i) => i.id !== 'care_base').map((i) => i.id);

/** Стартовый набор новичка: с ним можно попробовать все механики. */
export const STARTER_ITEMS: Record<string, number> = {
  care_balm: 1,
  treat_biscuit: 2,
  toy_ball: 1,
  bow_pink: 1,
};

/** Подарочный набор за просмотр рекламы (1 раз в игровой день). */
export const AD_BUNDLE: Record<string, number> = {
  care_balm: 1,
  care_mask: 1,
  treat_biscuit: 2,
  treat_fish: 1,
  toy_ball: 1,
  bow_pink: 1,
  ribbon_lilac: 1,
};

export const AD_BUNDLE_IDS: string[] = Object.keys(AD_BUNDLE);

/** Короткий список содержимого подарочного набора для интерфейса. */
export function adBundleText(): string {
  return AD_BUNDLE_IDS.map((id) => `${ITEM_BY_ID[id].name} ×${AD_BUNDLE[id]}`).join(', ');
}

/** Строка эффектов для карточки товара. */
export function itemEffectText(it: ItemDef): string {
  const parts: string[] = [];
  if (it.careCalm) parts.push(`+${it.careCalm.toFixed(1)} спокойствия/с в уходе`);
  if (it.calmDecayCut) parts.push(`−${Math.round(it.calmDecayCut * 100)}% спада спокойствия`);
  if (it.calm) parts.push(`+${it.calm} спокойствия${it.favKind === 'cat' && it.calmExtra ? ' (котикам +' + it.calmExtra + ')' : it.favKind === 'dog' && it.calmExtra ? ' (собакам +' + it.calmExtra + ')' : ''}`);
  if (it.guardSec) parts.push(`${it.guardSec} с антистресса`);
  if (it.xpPct) parts.push(`+${Math.round(it.xpPct * 100)}% опыта`);
  if (it.tipPct) parts.push(`+${Math.round(it.tipPct * 100)}% чаевых`);
  if (it.rep) parts.push(`+${it.rep.toFixed(2)} репутации`);
  return parts.join(' · ');
}

/** Прибавка спокойствия от лакомства/игрушки с учётом вида питомца. */
export function calmItemGain(it: ItemDef, kind: PetKind): number {
  let gain = it.calm ?? 0;
  if (it.favKind && it.favKind === kind) gain += it.calmExtra ?? 0;
  return gain;
}

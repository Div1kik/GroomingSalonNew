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
    desc: 'Успокаивает при нанесении: спокойствие растёт заметно быстрее.',
    icon: 'item_care_balm',
    price: 40,
    careCalm: 0.9,
  },
  {
    id: 'care_oil',
    category: 'care',
    name: 'Кокосовое масло',
    short: 'кокосовое масло',
    desc: 'Мягко успокаивает и добавляет +15% к чаевым.',
    icon: 'item_care_oil',
    price: 55,
    careCalm: 0.35,
    tipPct: 0.15,
  },
  {
    id: 'care_spray',
    category: 'care',
    name: 'Спрей-блеск',
    short: 'спрей-блеск',
    desc: '+10% к чаевым и +0.15 к репутации салона.',
    icon: 'item_care_spray',
    price: 60,
    tipPct: 0.1,
    rep: 0.15,
  },
  {
    id: 'care_mask',
    category: 'care',
    name: 'Маска с арганой',
    short: 'маска с арганой',
    desc: '+15% опыта за визит: питомец выглядит как с обложки.',
    icon: 'item_care_mask',
    price: 70,
    xpPct: 0.15,
  },

  // ------------------------------- Лакомства -------------------------------
  {
    id: 'treat_biscuit',
    category: 'treat',
    name: 'Печенье-лапка',
    short: 'печенье-лапка',
    desc: '+18 спокойствия в любой момент визита.',
    icon: 'item_treat_biscuit',
    price: 25,
    calm: 18,
  },
  {
    id: 'treat_fish',
    category: 'treat',
    name: 'Рыбные снеки',
    short: 'рыбные снеки',
    desc: '+24 спокойствия, а котикам особенно по душе (+8).',
    icon: 'item_treat_fish',
    price: 35,
    calm: 24,
    favKind: 'cat',
    calmExtra: 8,
  },

  // -------------------------------- Игрушки --------------------------------
  {
    id: 'toy_ball',
    category: 'toy',
    name: 'Мячик с бубенчиком',
    short: 'мячик',
    desc: '+10 спокойствия и 8 секунд питомец меньше нервничает.',
    icon: 'item_toy_ball',
    price: 35,
    calm: 10,
    guardSec: 8,
    guardMult: 0.65,
  },
  {
    id: 'toy_feather',
    category: 'toy',
    name: 'Пёрышко на палочке',
    short: 'пёрышко',
    desc: '+14 спокойствия (котикам +8) и 8 секунд меньше стресса.',
    icon: 'item_toy_feather',
    price: 45,
    calm: 14,
    favKind: 'cat',
    calmExtra: 8,
    guardSec: 8,
    guardMult: 0.6,
  },

  // ------------------------------- Украшения -------------------------------
  {
    id: 'bow_pink',
    category: 'style',
    name: 'Бантик-роза',
    short: 'бантик-роза',
    desc: '+5% опыта за визит.',
    icon: 'item_bow_pink',
    wear: 'wear_bow_pink',
    price: 30,
    xpPct: 0.05,
  },
  {
    id: 'ribbon_lilac',
    category: 'style',
    name: 'Ленточка-сирень',
    short: 'ленточка-сирень',
    desc: '+0.08 к репутации салона.',
    icon: 'item_ribbon_lilac',
    wear: 'wear_ribbon_lilac',
    price: 35,
    rep: 0.08,
  },
  {
    id: 'flower_daisy',
    category: 'style',
    name: 'Ромашка за ушком',
    short: 'ромашка',
    desc: '+8% опыта и +0.05 к репутации.',
    icon: 'item_flower_daisy',
    wear: 'wear_flower_daisy',
    price: 50,
    xpPct: 0.08,
    rep: 0.05,
  },
  {
    id: 'bandana_mint',
    category: 'style',
    name: 'Мятная бандана',
    short: 'мятная бандана',
    desc: '+10% к чаевым за визит.',
    icon: 'item_bandana_mint',
    wear: 'wear_bandana_mint',
    price: 60,
    tipPct: 0.1,
  },
  {
    id: 'crown_gold',
    category: 'style',
    name: 'Золотая коронка',
    short: 'золотая коронка',
    desc: '+12% опыта и +0.12 к репутации. Для звёздных салонов.',
    icon: 'item_crown_gold',
    wear: 'wear_crown_gold',
    price: 110,
    reqLevel: 4,
    xpPct: 0.12,
    rep: 0.12,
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
  if (it.careCalm) parts.push(`+${it.careCalm.toFixed(1)} спокойствия/с при уходе`);
  if (it.calm) parts.push(`+${it.calm} спокойствия${it.favKind === 'cat' && it.calmExtra ? ' (котикам +' + it.calmExtra + ')' : it.favKind === 'dog' && it.calmExtra ? ' (собакам +' + it.calmExtra + ')' : ''}`);
  if (it.guardSec) parts.push(`${it.guardSec} с меньше стресса`);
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

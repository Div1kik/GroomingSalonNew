/**
 * «Обустройство салона»: покупка мебели и декора, расстановка по местам,
 * расширение зала за монеты (с 5 и 8 уровня) и наём сотрудников на новые рабочие места.
 *
 * Все данные декларативные: арт лежит в art/decor.ts, отрисовка — в SalonScene.
 * Наборы (pack) позволяют выпускать отдельные праздничные коллекции:
 * сейчас это «Уютный дом» и праздничный набор «Новый год».
 */
import type { SaveData } from '../systems/Save';
import { i18n } from '../i18n';

export type DecorKind = 'wall' | 'floor' | 'low' | 'hang';
export type DecorPackId = 'cozy' | 'newyear';

export interface DecorEffects {
  /** Уменьшение спада спокойствия (доля: 0.04 = −4%). */
  calmDecay?: number;
  /** Надбавка к чаевым (доля). */
  tipPct?: number;
  /** Надбавка к опыту (доля). */
  xpPct?: number;
  /** Бонус к репутации салона за визит. */
  rep?: number;
}

export interface DecorDef {
  id: string;
  name: string;
  desc: string;
  kind: DecorKind;
  pack: DecorPackId;
  /** Ключ иконки (64×64). */
  icon: string;
  price: number;
  reqLevel: number;
  /** Дизайновые размеры спрайта в мире (мировые единицы). */
  w: number;
  h: number;
  /** Точка привязки по вертикали: 0.5 — центр (стена), 1 — низ (пол), 0 — верх (подвес). */
  anchorY: number;
  effects: DecorEffects;
}

export interface DecorSlotDef {
  id: string;
  name: string;
  kind: DecorKind;
  x: number;
  y: number;
  /** Сколько расширений нужно, чтобы место открылось (0 — базовый зал). */
  reqSpace: number;
  /** Глубина отрисовки в сцене. */
  depth: number;
  /** Максимальная ширина предмета (мировые единицы): широкие места — под полками (v1.13). */
  maxW?: number;
}

export const DECOR_KIND_LABEL: Record<DecorKind, string> = {
  wall: i18n('Настенное украшение'),
  floor: i18n('Напольное украшение'),
  low: i18n('Небольшой предмет на пол'),
  hang: i18n('Подвесное украшение'),
};

export const DECOR_PACK_LABEL: Record<DecorPackId, string> = {
  cozy: i18n('Уютный дом'),
  newyear: i18n('Праздничный набор «Новый год»'),
};

export const DECOR_PACK_ORDER: DecorPackId[] = ['cozy', 'newyear'];

/** Места для мебели в зале: базовые 6, +3 за первое расширение, +2 подвесных за второе. */
export const DECOR_SLOTS: DecorSlotDef[] = [
  // v1.13: настенные места — широкая полоса стены под полками (тут помещается и широкая гирлянда),
  // после расширения добавляются два места по бокам от эмблемы; подвесные предметы свисают с потолка
  { id: 'w_left', name: i18n('Стена под полкой слева'), kind: 'wall', x: 443, y: 332, reqSpace: 0, depth: 14, maxW: 204 },
  { id: 'w_right', name: i18n('Стена под полкой справа'), kind: 'wall', x: 837, y: 332, reqSpace: 0, depth: 14, maxW: 204 },
  { id: 'f_left', name: i18n('Ковёр слева'), kind: 'floor', x: 392, y: 654, reqSpace: 0, depth: 225 },
  { id: 'f_right', name: i18n('Ковёр справа'), kind: 'floor', x: 888, y: 654, reqSpace: 0, depth: 225 },
  { id: 'p_left', name: i18n('Передний план слева'), kind: 'low', x: 962, y: 710, reqSpace: 0, depth: 262 },
  { id: 'p_right', name: i18n('Передний план справа'), kind: 'low', x: 1186, y: 710, reqSpace: 0, depth: 262 },
  // расширение 1 (с 5 уровня)
  { id: 'w_left2', name: i18n('Стена слева от эмблемы'), kind: 'wall', x: 518, y: 150, reqSpace: 1, depth: 14, maxW: 112 },
  { id: 'w_right2', name: i18n('Стена справа от эмблемы'), kind: 'wall', x: 762, y: 150, reqSpace: 1, depth: 14, maxW: 112 },
  { id: 'p_mid', name: i18n('Передний план центр'), kind: 'low', x: 1078, y: 710, reqSpace: 1, depth: 262 },
  // расширение 2 (с 8 уровня)
  { id: 'h_left', name: i18n('Под потолком слева'), kind: 'hang', x: 288, y: 0, reqSpace: 2, depth: 12 },
  { id: 'h_right', name: i18n('Под потолком справа'), kind: 'hang', x: 988, y: 0, reqSpace: 2, depth: 12 },
];

export const DECOR_SLOT_BY_ID: Record<string, DecorSlotDef> = Object.fromEntries(DECOR_SLOTS.map((s) => [s.id, s]));

export const DECOR_ITEMS: DecorDef[] = [
  // ------------------------------ Стена ------------------------------
  {
    id: 'wall_clock',
    name: i18n('Часы с котиком'),
    desc: i18n('Тикают уютно и напоминают, что пора принимать гостей'),
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_clock',
    price: 80,
    reqLevel: 1,
    w: 101,
    h: 62,
    anchorY: 0.5,
    effects: { tipPct: 0.02 },
  },
  {
    id: 'wall_photo',
    name: i18n('Галерея выпускников'),
    desc: i18n('Портреты самых довольных клиентов салона'),
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_photo',
    price: 120,
    reqLevel: 2,
    w: 110,
    h: 64,
    anchorY: 0.5,
    effects: { rep: 0.04 },
  },
  {
    id: 'wall_garland',
    name: i18n('Гирлянда сердечек'),
    desc: i18n('Мягкие огоньки успокаивают самых робких питомцев'),
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_garland',
    price: 150,
    reqLevel: 2,
    w: 196,
    h: 58,
    anchorY: 0.5,
    effects: { calmDecay: 0.03 },
  },
  {
    id: 'wall_neon',
    name: i18n('Неоновая лапка'),
    desc: i18n('Модная вывеска: салон видно даже с другой улицы'),
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_neon',
    price: 220,
    reqLevel: 4,
    w: 104,
    h: 61,
    anchorY: 0.5,
    effects: { rep: 0.05 },
  },
  {
    id: 'wall_wreath',
    name: i18n('Венок с лентами'),
    desc: i18n('Праздничный венок с ягодами и красным бантом'),
    kind: 'wall',
    pack: 'newyear',
    icon: 'dicon_wall_wreath',
    price: 260,
    reqLevel: 1,
    w: 84,
    h: 66,
    anchorY: 0.5,
    effects: { rep: 0.03, tipPct: 0.03 },
  },

  // ------------------------------ Пол ------------------------------
  {
    id: 'floor_plant',
    name: i18n('Фикус в кашпо'),
    desc: i18n('Зелень освежает зал и успокаивает глаз'),
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_plant',
    price: 130,
    reqLevel: 1,
    w: 114,
    h: 165,
    anchorY: 1,
    effects: { calmDecay: 0.03 },
  },
  {
    id: 'floor_lamp',
    name: i18n('Торшер-ромашка'),
    desc: i18n('Мягкий свет делает чаевые щедрее'),
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_lamp',
    price: 170,
    reqLevel: 2,
    w: 96,
    h: 177,
    anchorY: 1,
    effects: { tipPct: 0.03 },
  },
  {
    id: 'floor_stand',
    name: i18n('Витрина с бантиками'),
    desc: i18n('Красивая подача украшений — гости выбирают лучшее'),
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_stand',
    price: 200,
    reqLevel: 3,
    w: 114,
    h: 168,
    anchorY: 1,
    effects: { tipPct: 0.04, xpPct: 0.02 },
  },
  {
    id: 'floor_cat_house',
    name: i18n('Домик для котика'),
    desc: i18n('Пока ждёшь очереди — можно вздремнуть в домике'),
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_cat_house',
    price: 240,
    reqLevel: 4,
    w: 126,
    h: 171,
    anchorY: 1,
    effects: { rep: 0.04, calmDecay: 0.03 },
  },
  {
    id: 'floor_tree',
    name: i18n('Новогодняя ёлочка'),
    desc: i18n('Настоящий праздник: огоньки, шары и звезда на макушке'),
    kind: 'floor',
    pack: 'newyear',
    icon: 'dicon_floor_tree',
    price: 300,
    reqLevel: 1,
    w: 117,
    h: 168,
    anchorY: 1,
    effects: { xpPct: 0.03, rep: 0.03 },
  },

  // -------------------------- Небольшие предметы --------------------------
  {
    id: 'low_catbed',
    name: i18n('Лежанка-облачко'),
    desc: i18n('Мягкое облачко для отдыха после стрижки'),
    kind: 'low',
    pack: 'cozy',
    icon: 'dicon_low_catbed',
    price: 110,
    reqLevel: 1,
    w: 104,
    h: 70,
    anchorY: 1,
    effects: { calmDecay: 0.04 },
  },
  {
    id: 'low_basket',
    name: i18n('Корзина с игрушками'),
    desc: i18n('Мячики, бантики и верёвочки — всегда под рукой'),
    kind: 'low',
    pack: 'cozy',
    icon: 'dicon_low_basket',
    price: 150,
    reqLevel: 2,
    w: 98,
    h: 73,
    anchorY: 1,
    effects: { tipPct: 0.03 },
  },
  {
    id: 'low_ottoman',
    name: i18n('Пуфик с кисточками'),
    desc: i18n('Мягкий пуфик для хозяев и их хвостатых друзей'),
    kind: 'low',
    pack: 'cozy',
    icon: 'dicon_low_ottoman',
    price: 180,
    reqLevel: 3,
    w: 104,
    h: 73,
    anchorY: 1,
    effects: { calmDecay: 0.04 },
  },
  {
    id: 'low_gift',
    name: i18n('Гора подарков'),
    desc: i18n('Праздничные коробки с лентами у входа'),
    kind: 'low',
    pack: 'newyear',
    icon: 'dicon_low_gift',
    price: 220,
    reqLevel: 1,
    w: 101,
    h: 76,
    anchorY: 1,
    effects: { xpPct: 0.03 },
  },

  // --------------------------- Под потолком ---------------------------
  {
    id: 'hang_plant',
    name: i18n('Ампельная лиана'),
    desc: i18n('Живые плети под потолком — зелёный уголок даже наверху'),
    kind: 'hang',
    pack: 'cozy',
    icon: 'dicon_hang_plant',
    price: 160,
    reqLevel: 8,
    w: 84,
    h: 174,
    anchorY: 0,
    effects: { calmDecay: 0.04 },
  },
  {
    id: 'hang_snowflake',
    name: i18n('Снежинка-кристалл'),
    desc: i18n('Переливается огоньками и поднимает настроение'),
    kind: 'hang',
    pack: 'newyear',
    icon: 'dicon_hang_snowflake',
    price: 200,
    reqLevel: 8,
    w: 90,
    h: 180,
    anchorY: 0,
    effects: { tipPct: 0.03, xpPct: 0.03 },
  },
];

export const DECOR_BY_ID: Record<string, DecorDef> = Object.fromEntries(DECOR_ITEMS.map((i) => [i.id, i]));

/** Помещается ли предмет в место по ширине (широкая гирлянда — только в широкие места под полками). */
export function decorFitsSlot(slot: DecorSlotDef, item: DecorDef): boolean {
  return slot.maxW === undefined || item.w <= slot.maxW;
}

export function decorEffectText(it: DecorDef): string {
  const parts: string[] = [];
  const e = it.effects;
  if (e.calmDecay) parts.push(i18n('−{0}% спад спокойствия', [Math.round(e.calmDecay * 100)]));
  if (e.tipPct) parts.push(i18n('+{0}% чаевых', [Math.round(e.tipPct * 100)]));
  if (e.xpPct) parts.push(i18n('+{0}% опыта', [Math.round(e.xpPct * 100)]));
  if (e.rep) parts.push(i18n('+{0} репутации', [e.rep.toFixed(2)]));
  return parts.join(' · ');
}

/* ============================ Расширение и рабочие места ============================ */

export interface SpaceTierDef {
  /** Уровень расширения: 0 — стартовый зал, 1 и 2 — покупные. */
  tier: number;
  name: string;
  desc: string;
  cost: number;
  reqLevel: number;
  /** Сколько рабочих мест в зале (игрок + сотрудники). */
  workplaces: number;
}

export const SPACE_TIERS: SpaceTierDef[] = [
  { tier: 0, name: i18n('Уютный зал'), desc: i18n('Стартовый зал: 6 мест для мебели и одно рабочее место — ваше'), cost: 0, reqLevel: 1, workplaces: 1 },
  {
    tier: 1,
    name: i18n('Просторный зал'),
    desc: i18n('Ещё 3 места для мебели (стена у ламп и центр переднего плана) и +1 рабочее место. С 8 уровня на него можно нанять сотрудника'),
    cost: 450,
    reqLevel: 5,
    workplaces: 2,
  },
  {
    tier: 2,
    name: i18n('Большой салон'),
    desc: i18n('2 подвесных места под потолком и ещё +1 рабочее место (всего 3). Можно нанять второго сотрудника'),
    cost: 850,
    reqLevel: 8,
    workplaces: 3,
  },
];

export const MAX_SPACE = SPACE_TIERS.length - 1;
export const SPACE_TIER_BY_INDEX: SpaceTierDef[] = SPACE_TIERS;

/** Уровень, с которого можно нанимать сотрудников. */
export const EMPLOYEE_MIN_LEVEL = 8;

/* ============================ Сотрудники ============================ */

export interface EmployeeDef {
  id: string;
  name: string;
  role: string;
  /** Номер рабочего места сотрудника (1 — первое дополнительное, 2 — второе). */
  workplace: number;
  hireCost: number;
  /** Пассивный доход, монет в час (базовый, до множителей). */
  rate: number;
  reqLevel: number;
  /** Бонусы к награде за визит, пока сотрудник работает. */
  tipPct?: number;
  xpPct?: number;
  letter: string;
  color: string;
  accent: string;
}

export const EMPLOYEES: EmployeeDef[] = [
  {
    id: 'liza',
    name: i18n('Мастер Лиза'),
    role: i18n('Стилист-парикмахер'),
    workplace: 1,
    hireCost: 400,
    rate: 22,
    reqLevel: EMPLOYEE_MIN_LEVEL,
    tipPct: 0.03,
    letter: i18n('Л'),
    color: '#FFD6E1',
    accent: '#E58AA8',
  },
  {
    id: 'max',
    name: i18n('Грумер Макс'),
    role: i18n('Мастер стрижки и ухода'),
    workplace: 2,
    hireCost: 650,
    rate: 34,
    reqLevel: EMPLOYEE_MIN_LEVEL,
    xpPct: 0.03,
    letter: i18n('М'),
    color: '#D6ECFF',
    accent: '#6FA8D8',
  },
];

export const EMPLOYEE_BY_ID: Record<string, EmployeeDef> = Object.fromEntries(EMPLOYEES.map((e) => [e.id, e]));

export function employeeEffectText(e: EmployeeDef): string {
  const parts = [i18n('+{0} монет/ч пассивного дохода', [e.rate])];
  if (e.tipPct) parts.push(i18n('+{0}% чаевых', [Math.round(e.tipPct * 100)]));
  if (e.xpPct) parts.push(i18n('+{0}% опыта', [Math.round(e.xpPct * 100)]));
  return parts.join(' · ');
}

/* ============================ Сводные бонусы ============================ */

export interface DecorBonuses {
  calmDecay: number;
  tipPct: number;
  xpPct: number;
  rep: number;
}

/** Суммарные бонусы от расставленной мебели (спад спокойствия снижается не больше чем на 15%). */
export function decorBonuses(placed: Record<string, string> | undefined): DecorBonuses {
  const out: DecorBonuses = { calmDecay: 0, tipPct: 0, xpPct: 0, rep: 0 };
  if (!placed) return out;
  for (const itemId of Object.values(placed)) {
    const def = DECOR_BY_ID[itemId];
    if (!def) continue;
    out.calmDecay += def.effects.calmDecay ?? 0;
    out.tipPct += def.effects.tipPct ?? 0;
    out.xpPct += def.effects.xpPct ?? 0;
    out.rep += def.effects.rep ?? 0;
  }
  out.calmDecay = Math.min(0.15, out.calmDecay);
  return out;
}

export interface EmployeeBonuses {
  tipPct: number;
  xpPct: number;
  /** Базовый пассивный доход сотрудников, монет в час. */
  rate: number;
}

export function employeeBonuses(hired: string[] | undefined): EmployeeBonuses {
  const out: EmployeeBonuses = { tipPct: 0, xpPct: 0, rate: 0 };
  if (!hired) return out;
  for (const id of hired) {
    const def = EMPLOYEE_BY_ID[id];
    if (!def) continue;
    out.tipPct += def.tipPct ?? 0;
    out.xpPct += def.xpPct ?? 0;
    out.rate += def.rate;
  }
  return out;
}

/** Сколько мест для мебели открыто при данном уровне расширения. */
export function unlockedSlotCount(space: number): number {
  return DECOR_SLOTS.filter((s) => s.reqSpace <= space).length;
}

/** Сколько сотрудников можно нанять при данном расширении (начиная с 8 уровня). */
export function employeeCapacity(space: number): number {
  return SPACE_TIERS.reduce((n, t) => (t.tier <= space ? t.workplaces - 1 : n), 0);
}

/** Суммарный бонус мебели для сохранения (для подсказок и тестов). */
export function placedDecorList(d: SaveData): Array<{ slot: DecorSlotDef; item: DecorDef }> {
  const out: Array<{ slot: DecorSlotDef; item: DecorDef }> = [];
  for (const [slotId, itemId] of Object.entries(d.decor?.placed ?? {})) {
    const slot = DECOR_SLOT_BY_ID[slotId];
    const item = DECOR_BY_ID[itemId];
    if (slot && item) out.push({ slot, item });
  }
  return out;
}

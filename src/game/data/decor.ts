/**
 * «Обустройство салона»: покупка мебели и декора, расстановка по местам,
 * расширение зала за монеты (с 5 и 8 уровня) и наём сотрудников на новые рабочие места.
 *
 * Все данные декларативные: арт лежит в art/decor.ts, отрисовка — в SalonScene.
 * Наборы (pack) позволяют выпускать отдельные праздничные коллекции:
 * сейчас это «Уютный дом» и праздничный набор «Новый год».
 */
import type { SaveData } from '../systems/Save';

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
}

export const DECOR_KIND_LABEL: Record<DecorKind, string> = {
  wall: 'Настенное украшение',
  floor: 'Напольное украшение',
  low: 'Небольшой предмет на пол',
  hang: 'Подвесное украшение',
};

export const DECOR_PACK_LABEL: Record<DecorPackId, string> = {
  cozy: 'Уютный дом',
  newyear: 'Праздничный набор «Новый год»',
};

export const DECOR_PACK_ORDER: DecorPackId[] = ['cozy', 'newyear'];

/** Места для мебели в зале: базовые 6, +3 за первое расширение, +2 подвесных за второе. */
export const DECOR_SLOTS: DecorSlotDef[] = [
  { id: 'w_left', name: 'Стена слева', kind: 'wall', x: 446, y: 166, reqSpace: 0, depth: 14 },
  { id: 'w_right', name: 'Стена справа', kind: 'wall', x: 834, y: 166, reqSpace: 0, depth: 14 },
  { id: 'f_left', name: 'Ковёр слева', kind: 'floor', x: 420, y: 648, reqSpace: 0, depth: 225 },
  { id: 'f_right', name: 'Ковёр справа', kind: 'floor', x: 862, y: 648, reqSpace: 0, depth: 225 },
  { id: 'p_left', name: 'Передний план слева', kind: 'low', x: 985, y: 706, reqSpace: 0, depth: 262 },
  { id: 'p_right', name: 'Передний план справа', kind: 'low', x: 1176, y: 706, reqSpace: 0, depth: 262 },
  // расширение 1 (с 5 уровня)
  { id: 'w_left2', name: 'Стена у лампы слева', kind: 'wall', x: 530, y: 166, reqSpace: 1, depth: 14 },
  { id: 'w_right2', name: 'Стена у лампы справа', kind: 'wall', x: 750, y: 166, reqSpace: 1, depth: 14 },
  { id: 'p_mid', name: 'Передний план центр', kind: 'low', x: 1078, y: 706, reqSpace: 1, depth: 262 },
  // расширение 2 (с 8 уровня)
  { id: 'h_left', name: 'Под потолком слева', kind: 'hang', x: 528, y: 56, reqSpace: 2, depth: 12 },
  { id: 'h_right', name: 'Под потолком справа', kind: 'hang', x: 752, y: 56, reqSpace: 2, depth: 12 },
];

export const DECOR_SLOT_BY_ID: Record<string, DecorSlotDef> = Object.fromEntries(DECOR_SLOTS.map((s) => [s.id, s]));

export const DECOR_ITEMS: DecorDef[] = [
  // ------------------------------ Стена ------------------------------
  {
    id: 'wall_clock',
    name: 'Часы с котиком',
    desc: 'Тикают уютно и напоминают, что пора принимать гостей',
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_clock',
    price: 80,
    reqLevel: 1,
    w: 72,
    h: 44,
    anchorY: 0.5,
    effects: { tipPct: 0.02 },
  },
  {
    id: 'wall_photo',
    name: 'Галерея выпускников',
    desc: 'Портреты самых довольных клиентов салона',
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_photo',
    price: 120,
    reqLevel: 2,
    w: 76,
    h: 44,
    anchorY: 0.5,
    effects: { rep: 0.04 },
  },
  {
    id: 'wall_garland',
    name: 'Гирлянда сердечек',
    desc: 'Мягкие огоньки успокаивают самых робких питомцев',
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_garland',
    price: 150,
    reqLevel: 2,
    w: 76,
    h: 40,
    anchorY: 0.5,
    effects: { calmDecay: 0.03 },
  },
  {
    id: 'wall_neon',
    name: 'Неоновая лапка',
    desc: 'Модная вывеска: салон видно даже с другой улицы',
    kind: 'wall',
    pack: 'cozy',
    icon: 'dicon_wall_neon',
    price: 220,
    reqLevel: 4,
    w: 72,
    h: 42,
    anchorY: 0.5,
    effects: { rep: 0.05 },
  },
  {
    id: 'wall_wreath',
    name: 'Венок с лентами',
    desc: 'Праздничный венок с ягодами и красным бантом',
    kind: 'wall',
    pack: 'newyear',
    icon: 'dicon_wall_wreath',
    price: 260,
    reqLevel: 1,
    w: 56,
    h: 44,
    anchorY: 0.5,
    effects: { rep: 0.03, tipPct: 0.03 },
  },

  // ------------------------------ Пол ------------------------------
  {
    id: 'floor_plant',
    name: 'Фикус в кашпо',
    desc: 'Зелень освежает зал и успокаивает глаз',
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_plant',
    price: 130,
    reqLevel: 1,
    w: 76,
    h: 110,
    anchorY: 1,
    effects: { calmDecay: 0.03 },
  },
  {
    id: 'floor_lamp',
    name: 'Торшер-ромашка',
    desc: 'Мягкий свет делает чаевые щедрее',
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_lamp',
    price: 170,
    reqLevel: 2,
    w: 64,
    h: 118,
    anchorY: 1,
    effects: { tipPct: 0.03 },
  },
  {
    id: 'floor_stand',
    name: 'Витрина с бантиками',
    desc: 'Красивая подача украшений — гости выбирают лучшее',
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_stand',
    price: 200,
    reqLevel: 3,
    w: 76,
    h: 112,
    anchorY: 1,
    effects: { tipPct: 0.04, xpPct: 0.02 },
  },
  {
    id: 'floor_cat_house',
    name: 'Домик для котика',
    desc: 'Пока ждёшь очереди — можно вздремнуть в домике',
    kind: 'floor',
    pack: 'cozy',
    icon: 'dicon_floor_cat_house',
    price: 240,
    reqLevel: 4,
    w: 84,
    h: 114,
    anchorY: 1,
    effects: { rep: 0.04, calmDecay: 0.03 },
  },
  {
    id: 'floor_tree',
    name: 'Новогодняя ёлочка',
    desc: 'Настоящий праздник: огоньки, шары и звезда на макушке',
    kind: 'floor',
    pack: 'newyear',
    icon: 'dicon_floor_tree',
    price: 300,
    reqLevel: 1,
    w: 78,
    h: 112,
    anchorY: 1,
    effects: { xpPct: 0.03, rep: 0.03 },
  },

  // -------------------------- Небольшие предметы --------------------------
  {
    id: 'low_catbed',
    name: 'Лежанка-облачко',
    desc: 'Мягкое облачко для отдыха после стрижки',
    kind: 'low',
    pack: 'cozy',
    icon: 'dicon_low_catbed',
    price: 110,
    reqLevel: 1,
    w: 74,
    h: 50,
    anchorY: 1,
    effects: { calmDecay: 0.04 },
  },
  {
    id: 'low_basket',
    name: 'Корзина с игрушками',
    desc: 'Мячики, бантики и верёвочки — всегда под рукой',
    kind: 'low',
    pack: 'cozy',
    icon: 'dicon_low_basket',
    price: 150,
    reqLevel: 2,
    w: 70,
    h: 52,
    anchorY: 1,
    effects: { tipPct: 0.03 },
  },
  {
    id: 'low_ottoman',
    name: 'Пуфик с кисточками',
    desc: 'Мягкий пуфик для хозяев и их хвостатых друзей',
    kind: 'low',
    pack: 'cozy',
    icon: 'dicon_low_ottoman',
    price: 180,
    reqLevel: 3,
    w: 74,
    h: 52,
    anchorY: 1,
    effects: { calmDecay: 0.04 },
  },
  {
    id: 'low_gift',
    name: 'Гора подарков',
    desc: 'Праздничные коробки с лентами у входа',
    kind: 'low',
    pack: 'newyear',
    icon: 'dicon_low_gift',
    price: 220,
    reqLevel: 1,
    w: 72,
    h: 54,
    anchorY: 1,
    effects: { xpPct: 0.03 },
  },

  // --------------------------- Под потолком ---------------------------
  {
    id: 'hang_plant',
    name: 'Ампельная лиана',
    desc: 'Живые плети под потолком — зелёный уголок даже наверху',
    kind: 'hang',
    pack: 'cozy',
    icon: 'dicon_hang_plant',
    price: 160,
    reqLevel: 8,
    w: 54,
    h: 76,
    anchorY: 0,
    effects: { calmDecay: 0.04 },
  },
  {
    id: 'hang_snowflake',
    name: 'Снежинка-кристалл',
    desc: 'Переливается огоньками и поднимает настроение',
    kind: 'hang',
    pack: 'newyear',
    icon: 'dicon_hang_snowflake',
    price: 200,
    reqLevel: 8,
    w: 52,
    h: 72,
    anchorY: 0,
    effects: { tipPct: 0.03, xpPct: 0.03 },
  },
];

export const DECOR_BY_ID: Record<string, DecorDef> = Object.fromEntries(DECOR_ITEMS.map((i) => [i.id, i]));

export function decorEffectText(it: DecorDef): string {
  const parts: string[] = [];
  const e = it.effects;
  if (e.calmDecay) parts.push(`−${Math.round(e.calmDecay * 100)}% спад спокойствия`);
  if (e.tipPct) parts.push(`+${Math.round(e.tipPct * 100)}% чаевых`);
  if (e.xpPct) parts.push(`+${Math.round(e.xpPct * 100)}% опыта`);
  if (e.rep) parts.push(`+${e.rep.toFixed(2)} репутации`);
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
  { tier: 0, name: 'Уютный зал', desc: 'Стартовый зал: 6 мест для мебели и одно рабочее место — ваше', cost: 0, reqLevel: 1, workplaces: 1 },
  {
    tier: 1,
    name: 'Просторный зал',
    desc: 'Ещё 3 места для мебели (стена у ламп и центр переднего плана) и +1 рабочее место. С 8 уровня на него можно нанять сотрудника',
    cost: 450,
    reqLevel: 5,
    workplaces: 2,
  },
  {
    tier: 2,
    name: 'Большой салон',
    desc: '2 подвесных места под потолком и ещё +1 рабочее место (всего 3). Можно нанять второго сотрудника',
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
    name: 'Мастер Лиза',
    role: 'Стилист-парикмахер',
    workplace: 1,
    hireCost: 400,
    rate: 22,
    reqLevel: EMPLOYEE_MIN_LEVEL,
    tipPct: 0.03,
    letter: 'Л',
    color: '#FFD6E1',
    accent: '#E58AA8',
  },
  {
    id: 'max',
    name: 'Грумер Макс',
    role: 'Мастер стрижки и ухода',
    workplace: 2,
    hireCost: 650,
    rate: 34,
    reqLevel: EMPLOYEE_MIN_LEVEL,
    xpPct: 0.03,
    letter: 'М',
    color: '#D6ECFF',
    accent: '#6FA8D8',
  },
];

export const EMPLOYEE_BY_ID: Record<string, EmployeeDef> = Object.fromEntries(EMPLOYEES.map((e) => [e.id, e]));

export function employeeEffectText(e: EmployeeDef): string {
  const parts = [`+${e.rate} монет/ч пассивного дохода`];
  if (e.tipPct) parts.push(`+${Math.round(e.tipPct * 100)}% чаевых`);
  if (e.xpPct) parts.push(`+${Math.round(e.xpPct * 100)}% опыта`);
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

/**
 * «Мои филиалы» (v1.33): развитие салона в городскую сеть.
 *
 * Чистые данные и формулы без Phaser: районы города (5 точек на карте), цены открытия,
 * уровни точек, персонал (наём + обучение), скины/вывески, дневной «бум района»,
 * VIP-заказы сети. Сейв хранит только состояние (уровни, нанятых, скин) — всё остальное
 * выводится из этого конфига. Экономика откалибрована от пассивного дохода салона на
 * 9 уровне с полными улучшениями: D0 = 126 × 1,45 ≈ 183 монеты/ч.
 */
import type { SaveData } from '../systems/Save';
import { i18n } from '../i18n';

/** Локальная дата YYYY-MM-DD (своя копия, чтобы не было циклического импорта с economy.ts). */
function localDateKey(ts: number): string {
  const dt = new Date(ts);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export type DistrictId = 'yard' | 'sunny' | 'park' | 'avenue' | 'embankment';
export type BranchSkinId = 'standard' | 'cozy' | 'modern' | 'lux';

/** Уровень салона, с которого открывается вкладка «Мои филиалы». */
export const BRANCHES_UNLOCK_LEVEL = 9;
/** С этого уровня вкладку видно с тизером «скоро откроется». */
export const BRANCHES_TEASER_LEVEL = 7;

/** База для бонуса мини-игр: пассивный доход салона на 9 уровне с полными улучшениями. */
export const D0_REF = 183;
/** Дневной «бум района»: +30% к доходу одного открытого района (выбирается по дате). */
export const BOOM_MULT = 1.3;
/** VIP-заказ сети: клиент ждёт 6 часов, не больше 3 заказов в игровой день, делегирование — 25% гонорара. */
export const VIP_COOLDOWN_MS = 6 * 3600 * 1000;
export const VIP_DAILY_LIMIT = 3;
export const VIP_DELEGATE_SHARE = 0.25;
/** Гонорар «провести самому» = 1,5 часа работы самого дорогого открытого района. */
export const VIP_REWARD_HOURS = 1.5;

export interface BranchSkinDef {
  id: BranchSkinId;
  title: string;
  cost: number;
  /** Прибавка к доходу района (доля: 0.05 = +5%). */
  bonus: number;
}

export interface DistrictPalette {
  wall: number;
  roof: number;
  trim: number;
  sign: number;
  window: number;
  glow: number;
}

export interface DistrictDef {
  id: DistrictId;
  /** 0 — окраина … 4 — набережная (порядок по карте снизу вверх). */
  order: number;
  title: string;
  subtitle: string;
  desc: string;
  icon: string;
  accent: string;
  /** Позиция на карте в логических координатах 692×504. */
  map: { x: number; y: number };
  /** Цена открытия; 0 — «Солнечный квартал» (ваш салон, открыт всегда). */
  cost: number;
  baseRate: number;
  maxLevel: number;
  lvlStep: number;
  /** Цена перехода уровень → уровень+1 (длина maxLevel−1). */
  levelCosts: number[];
  staffSlots: number;
  hireCosts: number[];
  staffRate: number[];
  staffMaxLevel: number;
  /** Цена обучения уровня t → t+1 (длина staffMaxLevel−1). */
  staffTrainCosts: number[];
  skins: BranchSkinDef[];
  palette: DistrictPalette;
}

function skins(cozy: number, modern: number, lux: number): BranchSkinDef[] {
  return [
    { id: 'standard', title: i18n('Стандарт'), cost: 0, bonus: 0 },
    { id: 'cozy', title: i18n('Уют'), cost: cozy, bonus: 0.05 },
    { id: 'modern', title: i18n('Модерн'), cost: modern, bonus: 0.1 },
    { id: 'lux', title: i18n('Люкс'), cost: lux, bonus: 0.15 },
  ];
}

export const DISTRICTS: DistrictDef[] = [
  {
    id: 'yard',
    order: 0,
    title: i18n('Тихий дворик'),
    subtitle: i18n('Окраина'),
    desc: i18n('Уютные малоэтажки и тёплый свет. Дешёвый вход и быстрая окупаемость — первая точка сети'),
    icon: 'icon_home',
    accent: '#E39B6E',
    map: { x: 112, y: 408 },
    cost: 300,
    baseRate: 25,
    maxLevel: 5,
    lvlStep: 0.3,
    levelCosts: [120, 240, 400, 650],
    staffSlots: 2,
    hireCosts: [100, 220],
    staffRate: [8, 12],
    staffMaxLevel: 3,
    staffTrainCosts: [50, 90, 140],
    skins: skins(120, 280, 650),
    palette: { wall: 0xf3d9b8, roof: 0xd98a5f, trim: 0xb86b45, sign: 0xffb65c, window: 0xffe08a, glow: 0xffd27a },
  },
  {
    id: 'sunny',
    order: 1,
    title: i18n('Солнечный квартал'),
    subtitle: i18n('Ваш салон'),
    desc: i18n('Сердце сети: ваш основной салон. Он открыт всегда и прокачивается в меню — улучшения, ремонт, команда'),
    icon: 'icon_heart',
    accent: '#F27FA2',
    map: { x: 252, y: 348 },
    cost: 0,
    baseRate: 0,
    maxLevel: 1,
    lvlStep: 0,
    levelCosts: [],
    staffSlots: 0,
    hireCosts: [],
    staffRate: [],
    staffMaxLevel: 1,
    staffTrainCosts: [],
    skins: skins(0, 0, 0),
    palette: { wall: 0xffe3c9, roof: 0xf27fa2, trim: 0xd45b84, sign: 0xff8fb0, window: 0xfff0b8, glow: 0xffd9a0 },
  },
  {
    id: 'park',
    order: 2,
    title: i18n('Парковая аллея'),
    subtitle: i18n('Зелёный район'),
    desc: i18n('Деревья, фонтан и светлые павильоны. Средне-высокий чек и больше мест для мастеров'),
    icon: 'icon_leaf',
    accent: '#6FBF8E',
    map: { x: 380, y: 278 },
    cost: 1000,
    baseRate: 55,
    maxLevel: 6,
    lvlStep: 0.32,
    levelCosts: [350, 650, 1100, 1800, 2800],
    staffSlots: 3,
    hireCosts: [350, 600, 900],
    staffRate: [22, 30, 40],
    staffMaxLevel: 3,
    staffTrainCosts: [120, 220, 380],
    skins: skins(500, 1100, 2400),
    palette: { wall: 0xddf0d2, roof: 0x6fbf8e, trim: 0x4e9c72, sign: 0x8fd6a8, window: 0xfff3b0, glow: 0xc8f0b0 },
  },
  {
    id: 'avenue',
    order: 3,
    title: i18n('Деловой проспект'),
    subtitle: i18n('Бизнес-центр'),
    desc: i18n('Стекло, минимализм и вечерний неон. Скорость и статус: высокая маржа, но дорогое обучение'),
    icon: 'icon_sparkle',
    accent: '#7FA6E0',
    map: { x: 492, y: 198 },
    cost: 3500,
    baseRate: 140,
    maxLevel: 7,
    lvlStep: 0.34,
    levelCosts: [1100, 2000, 3400, 5500, 8500, 12500],
    staffSlots: 3,
    hireCosts: [900, 1500, 2200],
    staffRate: [60, 80, 105],
    staffMaxLevel: 3,
    staffTrainCosts: [300, 520, 850],
    skins: skins(1400, 3000, 6500),
    palette: { wall: 0x9aa7c7, roof: 0x5c6a93, trim: 0x3e4a6e, sign: 0x7fd6ff, window: 0xbfe6ff, glow: 0x8fd0ff },
  },
  {
    id: 'embankment',
    order: 4,
    title: i18n('Золотая набережная'),
    subtitle: i18n('Элитный квартал'),
    desc: i18n('Панорамные окна и огни на воде. Флагман сети: самая долгая окупаемость и самые щедрые VIP-заказы'),
    icon: 'icon_star',
    accent: '#E0B040',
    map: { x: 604, y: 112 },
    cost: 12000,
    baseRate: 330,
    maxLevel: 8,
    lvlStep: 0.36,
    levelCosts: [3000, 5500, 9000, 14000, 21000, 31000, 45000],
    staffSlots: 3,
    hireCosts: [2000, 3200, 4800],
    staffRate: [160, 210, 280],
    staffMaxLevel: 3,
    staffTrainCosts: [700, 1200, 1900],
    skins: skins(3000, 6500, 14000),
    palette: { wall: 0xfbe7c6, roof: 0xc9962e, trim: 0x9a6f1e, sign: 0xffd66e, window: 0xfff2c0, glow: 0xffe08a },
  },
];

export const DISTRICT_BY_ID: Record<DistrictId, DistrictDef> = Object.fromEntries(DISTRICTS.map((d) => [d.id, d])) as Record<DistrictId, DistrictDef>;

/** Районы, которые можно открыть (всё, кроме вашего «Солнечного квартала»). */
export const OPENABLE_DISTRICTS: DistrictDef[] = DISTRICTS.filter((d) => d.id !== 'sunny');

export const SKIN_BY_ID: Record<BranchSkinId, BranchSkinDef> = Object.fromEntries(
  DISTRICTS[0].skins.map((s) => [s.id, s]),
) as Record<BranchSkinId, BranchSkinDef>;

/* =========================================================================
 *  Состояние филиалов в сейве
 * ========================================================================= */

export interface BranchState {
  /** Уровень точки 1..maxLevel. */
  level: number;
  /** Уровень обучения каждого слота (0 — сотрудник не нанят, 1..staffMaxLevel — работает). */
  staff: number[];
  skin: BranchSkinId;
}

export interface BranchesSave {
  owned: Partial<Record<DistrictId, BranchState>>;
  /** VIP-заказ сети: когда последний раз выдавался, ждёт ли ручного визита, день и счётчик за день. */
  vip: { lastAt: number; manual: boolean; day: number; count: number } | null;
}

export function defaultBranches(): BranchesSave {
  return { owned: {}, vip: null };
}

export function defaultBranchState(def: DistrictDef): BranchState {
  return { level: 1, staff: def.hireCosts.map(() => 0), skin: 'standard' };
}

/** Приводит состояние филиалов из сейва к безопасному виду (старые сейвы → пустая сеть). */
export function sanitizeBranches(raw: unknown): BranchesSave {
  const out = defaultBranches();
  if (!raw || typeof raw !== 'object') return out;
  const r = raw as { owned?: unknown; vip?: unknown };
  if (r.owned && typeof r.owned === 'object' && !Array.isArray(r.owned)) {
    for (const def of OPENABLE_DISTRICTS) {
      const b = (r.owned as Record<string, unknown>)[def.id];
      if (!b || typeof b !== 'object') continue;
      const o = b as { level?: unknown; staff?: unknown; skin?: unknown };
      const level = Math.min(def.maxLevel, Math.max(1, Math.round(typeof o.level === 'number' && Number.isFinite(o.level) ? o.level : 1)));
      const staff: number[] = [];
      for (let i = 0; i < def.staffSlots; i++) {
        const arr = Array.isArray(o.staff) ? o.staff : [];
        const v = Math.round(typeof arr[i] === 'number' && Number.isFinite(arr[i]) ? (arr[i] as number) : 0);
        staff.push(Math.min(def.staffMaxLevel, Math.max(0, v)));
      }
      const skin: BranchSkinId = typeof o.skin === 'string' && def.skins.some((s) => s.id === o.skin) ? (o.skin as BranchSkinId) : 'standard';
      out.owned[def.id] = { level, staff, skin };
    }
  }
  if (r.vip && typeof r.vip === 'object') {
    const v = r.vip as Record<string, unknown>;
    out.vip = {
      lastAt: Math.max(0, typeof v.lastAt === 'number' && Number.isFinite(v.lastAt) ? v.lastAt : 0),
      manual: Boolean(v.manual),
      day: Math.max(0, Math.round(typeof v.day === 'number' && Number.isFinite(v.day) ? v.day : 0)),
      count: Math.max(0, Math.min(VIP_DAILY_LIMIT, Math.round(typeof v.count === 'number' && Number.isFinite(v.count) ? v.count : 0))),
    };
  }
  return out;
}

/* =========================================================================
 *  Формулы дохода и цен
 * ========================================================================= */

function staffSum(def: DistrictDef, st: BranchState): number {
  let sum = 0;
  for (let i = 0; i < def.staffSlots; i++) {
    const tl = st.staff[i] ?? 0;
    if (tl > 0) sum += (def.staffRate[i] ?? 0) * (1 + 0.25 * (tl - 1));
  }
  return sum;
}

export function skinBonus(def: DistrictDef, skin: BranchSkinId): number {
  return def.skins.find((s) => s.id === skin)?.bonus ?? 0;
}

/** Базовый доход района за час (без бума): уровень точки + обученный персонал, всё × бонус скина. */
export function districtRate(def: DistrictDef, st: BranchState, boom = false): number {
  if (def.id === 'sunny') return 0;
  const base = def.baseRate * (1 + def.lvlStep * (Math.max(1, st.level) - 1)) + staffSum(def, st);
  const withSkin = base * (1 + skinBonus(def, st.skin));
  return Math.round(withSkin * (boom ? BOOM_MULT : 1));
}

/** Цена следующего уровня точки; null — потолок. */
export function branchLevelCost(def: DistrictDef, level: number): number | null {
  if (level >= def.maxLevel) return null;
  return def.levelCosts[Math.max(0, level - 1)] ?? null;
}

/** Цена найма сотрудника в слот; null — слот занят или недоступен. */
export function branchHireCost(def: DistrictDef, st: BranchState, slot: number): number | null {
  if (slot < 0 || slot >= def.staffSlots) return null;
  if ((st.staff[slot] ?? 0) > 0) return null;
  return def.hireCosts[slot] ?? null;
}

/** Цена обучения сотрудника слота до следующего уровня; null — слот пуст или максимум. */
export function branchTrainCost(def: DistrictDef, st: BranchState, slot: number): number | null {
  if (slot < 0 || slot >= def.staffSlots) return null;
  const tl = st.staff[slot] ?? 0;
  if (tl <= 0 || tl >= def.staffMaxLevel) return null;
  return def.staffTrainCosts[tl - 1] ?? null;
}

/** Цена скина; null — стандарт или уже куплен. */
export function branchSkinCost(def: DistrictDef, st: BranchState, skin: BranchSkinId): number | null {
  const def2 = def.skins.find((s) => s.id === skin);
  if (!def2 || def2.id === 'standard' || def2.cost <= 0) return null;
  return st.skin === skin ? null : def2.cost;
}

/* =========================================================================
 *  Сеть: сводные показатели, бум района
 * ========================================================================= */

export function branchOwned(d: SaveData, id: DistrictId): BranchState | null {
  return d.branches?.owned?.[id] ?? null;
}

export function branchCount(d: SaveData): number {
  return OPENABLE_DISTRICTS.filter((def) => !!d.branches?.owned?.[def.id]).length;
}

/** Уровень сети: сумма уровней открытых филиалов (0..26). */
export function networkLevel(d: SaveData): number {
  let sum = 0;
  for (const def of OPENABLE_DISTRICTS) {
    const st = d.branches?.owned?.[def.id];
    if (st) sum += st.level;
  }
  return sum;
}

export function networkTitle(d: SaveData): string {
  const n = branchCount(d);
  if (n <= 0) return i18n('Локальный салон');
  if (n === 1) return i18n('Начало сети');
  if (n <= 3) return i18n('Городская сеть');
  return i18n('Сеть-легенда');
}

/** «Бум района» на сегодня: один из открытых районов (детерминированно по дате). +30% к доходу. */
export function boomDistrict(d: SaveData, now: number = Date.now()): DistrictId | null {
  const opened = OPENABLE_DISTRICTS.filter((def) => !!d.branches?.owned?.[def.id]);
  if (opened.length === 0) return null;
  const key = localDateKey(now);
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return opened[h % opened.length].id;
}

export function isBoom(d: SaveData, id: DistrictId, now: number = Date.now()): boolean {
  return id !== 'sunny' && !!d.branches?.owned?.[id] && boomDistrict(d, now) === id;
}

/** Доход открытого района за час с учётом бума. */
export function branchRate(d: SaveData, id: DistrictId, now: number = Date.now()): number {
  const def = DISTRICT_BY_ID[id];
  const st = d.branches?.owned?.[id];
  if (!def || !st || id === 'sunny') return 0;
  return districtRate(def, st, isBoom(d, id, now));
}

export interface BranchPart {
  id: DistrictId;
  title: string;
  rate: number;
  coins: number;
}

/** Ставка только от филиалов (без вашего салона) и разбивка по районам. */
export function branchIncomeParts(d: SaveData, hours = 1, now: number = Date.now()): BranchPart[] {
  const out: BranchPart[] = [];
  for (const def of OPENABLE_DISTRICTS) {
    if (!d.branches?.owned?.[def.id]) continue;
    const rate = branchRate(d, def.id, now);
    out.push({ id: def.id, title: def.title, rate, coins: Math.floor(rate * hours) });
  }
  return out;
}

/** Суммарный доход всех филиалов за час (без основного салона). */
export function branchIncomePerHour(d: SaveData, now: number = Date.now()): number {
  let sum = 0;
  for (const def of OPENABLE_DISTRICTS) sum += branchRate(d, def.id, now);
  return sum;
}

/* =========================================================================
 *  VIP-заказ сети (v1.33)
 * ========================================================================= */

export interface VipOrderState {
  /** Самый дорогой открытый район (откуда гость); null — филиалов ещё нет. */
  district: DistrictDef | null;
  /** Гонорар за личный визит мастера. */
  manualReward: number;
  /** Ставка при делегировании (мгновенно, без захода в салон). */
  delegateReward: number;
  /** Заказ сейчас доступен (кулдаун прошёл и дневной лимит не исчерпан). */
  available: boolean;
  /** Заказ уже взят «провести самому» и ждёт визита в салоне. */
  manualPending: boolean;
  /** Через сколько миллисекунд появится следующий заказ (0 — уже доступен/ждёт). */
  remainingMs: number;
}

export function vipOrderState(d: SaveData, now: number = Date.now()): VipOrderState {
  let district: DistrictDef | null = null;
  for (const def of OPENABLE_DISTRICTS) {
    if (d.branches?.owned?.[def.id]) district = def;
  }
  if (!district) return { district: null, manualReward: 0, delegateReward: 0, available: false, manualPending: false, remainingMs: 0 };
  const st = d.branches!.owned[district.id]!;
  const manualReward = Math.max(10, Math.round(districtRate(district, st) * VIP_REWARD_HOURS));
  const delegateReward = Math.max(1, Math.round(manualReward * VIP_DELEGATE_SHARE));
  const v = d.branches?.vip ?? null;
  const manualPending = !!v?.manual;
  const today = d.day;
  const sameDay = !!v && v.day === today;
  const count = sameDay ? v!.count : 0;
  const since = now - (v?.lastAt ?? 0);
  const cooldownLeft = v && v.lastAt > 0 ? Math.max(0, VIP_COOLDOWN_MS - since) : 0;
  const limitLeft = count < VIP_DAILY_LIMIT;
  const available = !manualPending && limitLeft && cooldownLeft <= 0;
  return {
    district,
    manualReward,
    delegateReward,
    available,
    manualPending,
    remainingMs: manualPending || !limitLeft ? 0 : cooldownLeft,
  };
}

/** Гонорар за личный визит по VIP-заказу (для начисления в награде визита). */
export function vipManualReward(d: SaveData, now: number = Date.now()): number {
  return d.branches?.vip?.manual ? vipOrderState(d, now).manualReward : 0;
}

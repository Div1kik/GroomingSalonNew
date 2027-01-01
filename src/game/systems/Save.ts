import type { QuestState, UpgradeId } from '../types';
import { emptyUpgrades, levelForXp, legendRankForXp, MAX_LEVEL, UPGRADE_BY_ID, computeBonuses, type Bonuses } from '../data/upgrades';
import { ACHIEVEMENTS, achievementTier } from '../data/achievements';
import { generateDailyQuests, generateWeeklyGoals, weekOfDay, weeklyConsolation, GOALS, QUEST_BY_ID, type GoalDef, type QuestMetric } from '../data/quests';
import { OPEN_MINUTE, buildDaySchedule, type Slot } from '../data/schedule';
import {
  STYLE_BY_ID,
  STYLE_IDS,
  TROPHIES,
  TROPHY_BY_ID,
  ZONE_BY_ID,
  ZONE_IDS,
  type StyleId,
  type ZoneId,
} from '../data/renovation';
import { GUESTS_PER_DAY } from '../data/social';
import { AD_EXTRA_COINS, AD_EXTRA_COINS_PER_DAY, applyDailyGift, computeOfflineIncome, dailyGiftInfo, networkRatePerHour, type DailyGiftInfo, type OfflineInfo } from '../data/economy';
import { AD_BUNDLE, ITEM_BY_ID, STARTER_ITEMS } from '../data/items';
import { VK_KIT } from '../data/economy';
import { INTEREST_DEFAULT, INTEREST_MAX, decayInterest } from '../data/interest';
import { GAME_INFO, MG_DAILY_LIMIT, MG_ENERGY_AD_LIMIT, MG_ENERGY_AD_REWARD, MG_ENERGY_COIN_PRICE, MG_ENERGY_MAX, MG_ENERGY_REGEN_MS, MG_PAY_MIN, defaultMinigames, mgAddEnergy, mgExtraDayTarget, mgExtraReward, mgExtraWeekTarget, mgLevelBonus, mgNetworkBonus, mgRegenEnergy, mgSpendEnergy, sanitizeMinigames, type GameId, type MinigamesSave } from '../data/minigames';
import {
  BRANCHES_UNLOCK_LEVEL,
  DISTRICT_BY_ID,
  OPENABLE_DISTRICTS,
  VIP_DAILY_LIMIT,
  branchHireCost,
  branchIncomePerHour,
  branchLevelCost,
  branchSkinCost,
  branchTrainCost,
  defaultBranchState,
  defaultBranches,
  networkLevel,
  sanitizeBranches,
  vipOrderState,
  type BranchSkinId,
  type BranchesSave,
  type DistrictId,
  type VipOrderState,
} from '../data/branches';
import {
  DECOR_BY_ID,
  DECOR_ITEMS,
  DECOR_SLOT_BY_ID,
  DECOR_SLOTS,
  EMPLOYEE_BY_ID,
  EMPLOYEES,
  MAX_SPACE,
  SPACE_TIERS,
  decorBonuses,
  decorFitsSlot,
  employeeBonuses,
  employeeCapacity,
  type DecorBonuses,
  type EmployeeBonuses,
} from '../data/decor';
import { UNLOCK_IDS, defaultUnlocks, unlockMet, type UnlockId, type UnlockState } from '../data/unlocks';
import type { StorageAdapter } from './Storage';
import { analytics } from './Analytics';
import { newPlayerId, sanitizeNickname, sanitizePlayerId } from './Leaderboard';
import { canonicalRu, i18n } from '../i18n';

export const SAVE_VERSION = 1;

export type RenoLevels = Record<ZoneId, number>;

export interface SocialSave {
  /** День, к которому относится список посещённых гостей. */
  visitDay: number;
  visited: string[];
}

export function emptyReno(): RenoLevels {
  return { walls: 0, floor: 0, windows: 0, lighting: 0, lounge: 0 };
}

export interface SaveData {
  version: number;
  createdAt: number;
  updatedAt: number;
  coins: number;
  stars: number;
  xp: number;
  level: number;
  day: number;
  servedToday: number;
  dayCoins: number;
  dayStars: number;
  dayBestStars: number;
  /** Прогресс смены сохраняется между запусками (v1.20): индекс следующего клиента дня. */
  daySlot: number;
  /** Игровое время текущего дня в минутах (10:00 = 600) — куда вернуться при продолжении смены. */
  dayClock: number;
  /** Смена дня завершена (итоги показаны, бонусы начислены) — не начисляем их повторно. */
  dayEnded: boolean;
  /** День, уже учтённый в stats.daysPlayed (считаем дни, а не запуски страницы). */
  dayCounted: number;
  /** Паник за текущий день (чтобы бонус «идеальный день» пережил перезапуск игры). */
  dayPanics: number;
  questsDay: number;
  quests: QuestState[];
  claimedGoals: string[];
  upgrades: Record<UpgradeId, number>;
  /** «Renovation 2.0»: уровни ремонта зон салона. */
  reno: RenoLevels;
  /** Активный стиль интерьера. */
  style: StyleId;
  /** Купленные стили. */
  stylesOwned: StyleId[];
  /** Собранные трофеи коллекции. */
  collection: string[];
  /** Гости: кого уже навестили сегодня. */
  social: SocialSave;
  /** Время последней активности (мс) — от него считается пассивный доход помощников. */
  lastSeen: number;
  /** Книга знакомств: id уникальных клиентов, которых уже обслуживали. */
  metClients: string[];
  /** Альбом пород (v1.21): названия пород гостей, с которыми уже знакомились. */
  metBreeds: string[];
  /** Недельные заказы (v1.21): номер игровой недели и три крупные цели. */
  weekGoals: { week: number; goals: QuestState[] };
  /** Ежедневный подарок: дата последнего получения (YYYY-MM-DD) и серия дней. */
  dailyGift: { lastKey: string; streak: number };
  /** Лимиты рекламных наград (сброс каждый игровой день) и межстраничной рекламы. */
  ads: { day: number; extraCoinsUsed: number; dayBonusDay: number; lastInterstitialDay: number; bundleDay: number };
  /** «Лавка мелочей»: запас расходуемых товаров (id → количество). */
  inventory: Record<string, number>;
  /** «Обустройство салона»: купленная мебель и расстановка (id места → id предмета). */
  decor: { owned: string[]; placed: Record<string, string> };
  /** Уровень расширения зала: 0 — базовый, 1 (с 5 ур.), 2 (с 8 ур.). */
  space: number;
  /** Нанятые сотрудники (id из EMPLOYEES). */
  employees: string[];
  /** Репутация салона 0..5: растёт от звёзд за заказы, влияет на поток клиентов и чаевые. */
  reputation: number;
  /** Интерес клиентов 0..100 (v1.12): поток гостей, эксклюзивы, VIP и чаевые. */
  interest: number;
  /** Мини-игры (v1.13): победы, дневной лимит наград и лучшие результаты. */
  minigames: MinigamesSave;
  /**
   * v1.31: «бесконечный хвост» — опыт, накопленный после потолка уровней (9).
   * Копит ранги легенды (LEGEND_XP_STEP) без сброса прогресса: бейдж в лидербордах,
   * чаще редкие гости, шаги «развития сети».
   */
  legendXp: number;
  /** v1.31: достижения со ступенями — id → открытая ступень (0..3: бронза/серебро/золото). */
  achievements: Record<string, number>;
  /** v1.31: необязательные мини-игровые экстра-цели дня и недели (не блокируют основные награды). */
  mgExtra: { day: number; week: number; dayPlays: number; weekPlays: number; dayClaimed: boolean; weekClaimed: boolean };
  /** v1.31: утешительный бонус за неполную неделю (показывается один раз при возврате/новом дне). */
  weekConsolation: { week: number; coins: number; item: string; count: number; shown: boolean } | null;
  /** v1.32: «фонд развития сети» — добровольные взносы монетами на «Второй район» (сток монет в эндгейме). */
  networkFund: number;
  /** v1.33: «Мои филиалы» — открытые районы сети (уровень, персонал, скин) и VIP-заказ сети. */
  branches: BranchesSave;
  /**
   * Профиль для таблицы лидеров мини-игр (v1.25): обезличенный id устройства
   * и ник, который игрок ввёл сам (пустой — рекорды на сервер не отправляются).
   */
  profile: { id: string; nick: string };
  /**
   * Постепенное открытие систем салона (v1.27): какие разделы уже показаны игроку.
   * Новый игрок начинает только с визитов; «Ремонт и гости», «Задания», «Игровой уголок»,
   * «Улучшения» и «Обустройство» открываются по дню ИЛИ уровню (см. data/unlocks.ts).
   */
  unlocks: UnlockState;
  tutorialSeen: boolean;
  muted: boolean;
  /** Громкость музыки и эмбиента, 0..1. */
  musicVolume: number;
  /** Громкость эффектов и голосов питомцев, 0..1. */
  sfxVolume: number;
  flags: { dryChoiceSeen: boolean; calmTipSeen: boolean; consentSeen?: boolean };
  /** Идентификаторы заказов площадки (VK), уже начисленных в игру — защита от повтора. */
  orders?: string[];
  stats: {
    totalPets: number;
    totalStars: number;
    totalCoins: number;
    threeStarClients: number;
    totalPanics: number;
    petsGiven: number;
    cabinetUses: number;
    dryerUses: number;
    perfectDays: number;
    daysPlayed: number;
    /** Лучшая выручка за день — основа будущей таблицы лидеров. */
    bestDayCoins: number;
    /** Процедуры ухода: глазки/ушки, коготки, ножницы, уходовые средства. */
    earsCleaned: number;
    nailsClipped: number;
    scissorsUsed: number;
    /** Колтуны (v1.21): сколько раз распутывали колтуны пуходёркой. */
    matsCombed: number;
    careApplied: number;
    careSteps: number;
    /** Просмотры Rewarded-рекламы. */
    adViews: number;
    /** Эксклюзивные клиенты: обслужено всего и на 3★ без паник. */
    exoticServed: number;
    exoticPerfect: number;
    /** VIP-гости (v1.31): сколько визитов VIP обслужено. */
    vipServed: number;
    /** Сбор дохода «24/7/помощники» по кнопке (v1.31): сколько раз забирали. */
    offlineClaims: number;
  };
}

export function createDefaultSave(muted = false): SaveData {
  const now = Date.now();
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    coins: 60,
    stars: 0,
    xp: 0,
    level: 1,
    day: 1,
    servedToday: 0,
    dayCoins: 0,
    dayStars: 0,
    dayBestStars: 0,
    daySlot: 0,
    dayClock: OPEN_MINUTE,
    dayEnded: false,
    dayCounted: 0,
    dayPanics: 0,
    questsDay: 1,
    quests: generateDailyQuests(1, 1),
    claimedGoals: [],
    upgrades: emptyUpgrades(),
    reno: emptyReno(),
    style: 'classic',
    stylesOwned: ['classic'],
    collection: [],
    social: { visitDay: 0, visited: [] },
    lastSeen: 0,
    metClients: [],
    metBreeds: [],
    weekGoals: { week: 1, goals: generateWeeklyGoals(1, 1) },
    dailyGift: { lastKey: '', streak: 0 },
    ads: { day: 0, extraCoinsUsed: 0, dayBonusDay: 0, lastInterstitialDay: 0, bundleDay: 0 },
    inventory: { ...STARTER_ITEMS },
    decor: { owned: [], placed: {} },
    space: 0,
    employees: [],
    reputation: 3,
    interest: INTEREST_DEFAULT,
    minigames: defaultMinigames(),
    legendXp: 0,
    achievements: {},
    mgExtra: { day: 0, week: 0, dayPlays: 0, weekPlays: 0, dayClaimed: false, weekClaimed: false },
    weekConsolation: null,
    networkFund: 0,
    branches: defaultBranches(),
    profile: { id: newPlayerId(), nick: '' },
    unlocks: defaultUnlocks(),
    tutorialSeen: false,
    muted,
    musicVolume: 0.7,
    sfxVolume: 0.8,
    flags: { dryChoiceSeen: false, calmTipSeen: false, consentSeen: false },
    orders: [],
    stats: {
      totalPets: 0,
      totalStars: 0,
      totalCoins: 0,
      threeStarClients: 0,
      totalPanics: 0,
      petsGiven: 0,
      cabinetUses: 0,
      dryerUses: 0,
      perfectDays: 0,
      daysPlayed: 0,
      bestDayCoins: 0,
      earsCleaned: 0,
      nailsClipped: 0,
      scissorsUsed: 0,
      matsCombed: 0,
      careApplied: 0,
      careSteps: 0,
      adViews: 0,
      exoticServed: 0,
      exoticPerfect: 0,
      vipServed: 0,
      offlineClaims: 0,
    },
  };
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

/** Аккуратно совмещает сохранение с дефолтами (защита от старых/битых сейвов). */
export function sanitizeSave(raw: unknown): SaveData {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<SaveData> & Record<string, unknown>;
  const data: SaveData = {
    ...def,
    version: SAVE_VERSION,
    createdAt: num(r.createdAt, def.createdAt),
    updatedAt: num(r.updatedAt, def.updatedAt),
    coins: Math.max(0, Math.round(num(r.coins, def.coins))),
    stars: Math.max(0, Math.round(num(r.stars, def.stars))),
    xp: Math.max(0, Math.round(num(r.xp, def.xp))),
    day: Math.max(1, Math.round(num(r.day, 1))),
    servedToday: Math.max(0, Math.round(num(r.servedToday, 0))),
    dayCoins: Math.max(0, Math.round(num(r.dayCoins, 0))),
    dayStars: Math.max(0, Math.round(num(r.dayStars, 0))),
    dayBestStars: Math.min(3, Math.max(0, Math.round(num(r.dayBestStars, 0)))),
    daySlot: Math.min(16, Math.max(0, Math.round(num(r.daySlot, 0)))),
    dayClock: Math.min(24 * 60 + 5, Math.max(OPEN_MINUTE, Math.round(num(r.dayClock, OPEN_MINUTE)))),
    dayEnded: Boolean(r.dayEnded),
    dayCounted: Math.max(0, Math.round(num(r.dayCounted, 0))),
    dayPanics: Math.max(0, Math.round(num(r.dayPanics, 0))),
    questsDay: Math.max(1, Math.round(num(r.questsDay, 1))),
    claimedGoals: Array.isArray(r.claimedGoals) ? r.claimedGoals.filter((g): g is string => typeof g === 'string') : [],
    upgrades: { ...emptyUpgrades() },
    reno: emptyReno(),
    style: 'classic',
    stylesOwned: ['classic'],
    collection: [],
    social: { visitDay: 0, visited: [] },
    lastSeen: Math.max(0, num(r.lastSeen, 0)),
    metClients: Array.isArray(r.metClients) ? r.metClients.filter((x): x is string => typeof x === 'string').slice(-400) : [],
    metBreeds: Array.isArray(r.metBreeds) ? Array.from(new Set(r.metBreeds.filter((x): x is string => typeof x === 'string' && x.length > 0))).slice(0, 80) : [],
    weekGoals: { week: 0, goals: [] },
    dailyGift: {
      lastKey: typeof (r.dailyGift as SaveData['dailyGift'] | undefined)?.lastKey === 'string' ? String((r.dailyGift as SaveData['dailyGift']).lastKey) : '',
      streak: Math.max(0, Math.round(num((r.dailyGift as SaveData['dailyGift'] | undefined)?.streak, 0))),
    },
    ads: {
      day: Math.max(0, Math.round(num((r.ads as SaveData['ads'] | undefined)?.day, 0))),
      extraCoinsUsed: Math.max(0, Math.round(num((r.ads as SaveData['ads'] | undefined)?.extraCoinsUsed, 0))),
      dayBonusDay: Math.max(0, Math.round(num((r.ads as SaveData['ads'] | undefined)?.dayBonusDay, 0))),
      lastInterstitialDay: Math.max(0, Math.round(num((r.ads as SaveData['ads'] | undefined)?.lastInterstitialDay, 0))),
      bundleDay: Math.max(0, Math.round(num((r.ads as SaveData['ads'] | undefined)?.bundleDay, 0))),
    },
    inventory: {},
    decor: { owned: [], placed: {} },
    space: 0,
    employees: [],
    reputation: Math.min(5, Math.max(0, num(r.reputation, 3))),
    interest: Math.min(INTEREST_MAX, Math.max(0, Math.round(num(r.interest, INTEREST_DEFAULT)))),
    minigames: sanitizeMinigames(r.minigames),
    legendXp: Math.max(0, Math.round(num(r.legendXp, 0))),
    achievements: {},
    mgExtra: { day: 0, week: 0, dayPlays: 0, weekPlays: 0, dayClaimed: false, weekClaimed: false },
    weekConsolation: null,
    networkFund: Math.max(0, Math.round(num(r.networkFund, 0))),
    branches: sanitizeBranches(r.branches),
    profile: {
      id: sanitizePlayerId((r.profile as SaveData['profile'] | undefined)?.id),
      nick: sanitizeNickname(typeof (r.profile as SaveData['profile'] | undefined)?.nick === 'string' ? String((r.profile as SaveData['profile']).nick) : ''),
    },
    unlocks: defaultUnlocks(),
    tutorialSeen: Boolean(r.tutorialSeen),
    muted: Boolean(r.muted),
    musicVolume: Math.min(1, Math.max(0, num(r.musicVolume, def.musicVolume))),
    sfxVolume: Math.min(1, Math.max(0, num(r.sfxVolume, def.sfxVolume))),
    flags: {
      dryChoiceSeen: Boolean((r.flags as SaveData['flags'] | undefined)?.dryChoiceSeen),
      calmTipSeen: Boolean((r.flags as SaveData['flags'] | undefined)?.calmTipSeen),
      consentSeen: Boolean((r.flags as SaveData['flags'] | undefined)?.consentSeen),
    },
    orders: Array.isArray(r.orders) ? r.orders.filter((x): x is string => typeof x === 'string').slice(-50) : [],
    stats: { ...def.stats },
  };
  // Постепенные разблокировки (v1.27): если в сохранении поля ещё нет — это старый сейв;
  // игрок, который уже играл (день > 1, есть опыт или визиты), получает всё открытым сразу.
  {
    const rawU = r.unlocks as Partial<UnlockState> | undefined;
    if (rawU && typeof rawU === 'object') {
      for (const id of UNLOCK_IDS) data.unlocks[id] = Boolean(rawU[id]);
    } else {
      const progressed = data.day > 1 || data.servedToday > 0 || data.xp > 0 || data.tutorialSeen;
      for (const id of UNLOCK_IDS) data.unlocks[id] = progressed;
    }
  }
  if (r.upgrades && typeof r.upgrades === 'object') {
    for (const id of Object.keys(data.upgrades) as UpgradeId[]) {
      const def2 = UPGRADE_BY_ID[id];
      const lvl = Math.round(num((r.upgrades as Record<string, unknown>)[id], 0));
      data.upgrades[id] = Math.min(def2.maxLevel, Math.max(0, lvl));
    }
  }
  // «Лавка мелочей»: запас товаров. В старых сейвах инвентаря нет — выдаём стартовый набор
  if (r.inventory && typeof r.inventory === 'object') {
    for (const id of Object.keys(ITEM_BY_ID)) {
      if (id === 'care_base') continue;
      const n = Math.round(num((r.inventory as Record<string, unknown>)[id], 0));
      if (n > 0) data.inventory[id] = Math.min(999, n);
    }
  } else {
    data.inventory = { ...STARTER_ITEMS };
  }
  if (r.stats && typeof r.stats === 'object') {
    for (const k of Object.keys(data.stats) as Array<keyof SaveData['stats']>) {
      data.stats[k] = Math.max(0, Math.round(num((r.stats as Record<string, unknown>)[k], 0)));
    }
  }
  // v1.31: достижения со ступенями, экстра-цели мини-игр, утешительный бонус недели
  if (r.achievements && typeof r.achievements === 'object') {
    for (const a of ACHIEVEMENTS) {
      const t = Math.round(num((r.achievements as Record<string, unknown>)[a.id], 0));
      if (t > 0) data.achievements[a.id] = Math.min(3, t);
    }
  }
  if (r.mgExtra && typeof r.mgExtra === 'object') {
    const me = r.mgExtra as Partial<SaveData['mgExtra']>;
    data.mgExtra = {
      day: Math.max(0, Math.round(num(me.day, 0))),
      week: Math.max(0, Math.round(num(me.week, 0))),
      dayPlays: Math.min(50, Math.max(0, Math.round(num(me.dayPlays, 0)))),
      weekPlays: Math.min(200, Math.max(0, Math.round(num(me.weekPlays, 0)))),
      dayClaimed: Boolean(me.dayClaimed),
      weekClaimed: Boolean(me.weekClaimed),
    };
  }
  if (r.weekConsolation && typeof r.weekConsolation === 'object') {
    const wc = r.weekConsolation as Partial<NonNullable<SaveData['weekConsolation']>>;
    const week = Math.max(0, Math.round(num(wc.week, 0)));
    const coins = Math.max(0, Math.round(num(wc.coins, 0)));
    if (week > 0 && coins > 0) {
      data.weekConsolation = {
        week,
        coins,
        item: typeof wc.item === 'string' ? wc.item : '',
        count: Math.max(0, Math.round(num(wc.count, 0))),
        shown: Boolean(wc.shown),
      };
    }
  }
  // «Renovation 2.0»: ремонт зон, стили, коллекция, гости
  if (r.reno && typeof r.reno === 'object') {
    for (const id of ZONE_IDS) {
      const max = ZONE_BY_ID[id].levels.length;
      data.reno[id] = Math.min(max, Math.max(0, Math.round(num((r.reno as Record<string, unknown>)[id], 0))));
    }
  }
  if (Array.isArray(r.stylesOwned)) {
    const owned = new Set<StyleId>(['classic']);
    for (const s of r.stylesOwned) if (typeof s === 'string' && (STYLE_IDS as string[]).includes(s)) owned.add(s as StyleId);
    data.stylesOwned = [...owned];
  }
  if (typeof r.style === 'string' && (STYLE_IDS as string[]).includes(r.style)) data.style = r.style as StyleId;
  if (!data.stylesOwned.includes(data.style)) data.style = 'classic';
  if (Array.isArray(r.collection)) {
    data.collection = r.collection.filter((id): id is string => typeof id === 'string' && !!TROPHY_BY_ID[id]);
  }
  // «Обустройство салона»: расширение, мебель, сотрудники
  data.space = Math.min(MAX_SPACE, Math.max(0, Math.round(num(r.space, 0))));
  if (r.decor && typeof r.decor === 'object') {
    const rd = r.decor as { owned?: unknown; placed?: unknown };
    const owned = new Set<string>();
    if (Array.isArray(rd.owned)) {
      for (const id of rd.owned) if (typeof id === 'string' && DECOR_BY_ID[id]) owned.add(id);
    }
    data.decor.owned = DECOR_ITEMS.filter((it) => owned.has(it.id)).map((it) => it.id);
    if (rd.placed && typeof rd.placed === 'object') {
      const used = new Set<string>();
      for (const slot of DECOR_SLOTS) {
        if (slot.reqSpace > data.space) continue;
        const itemId = (rd.placed as Record<string, unknown>)[slot.id];
        if (typeof itemId !== 'string') continue;
        const item = DECOR_BY_ID[itemId];
        if (!item || !owned.has(itemId) || used.has(itemId)) continue;
        if (item.kind !== slot.kind || !decorFitsSlot(slot, item)) continue;
        data.decor.placed[slot.id] = itemId;
        used.add(itemId);
      }
    }
  }
  if (Array.isArray(r.employees)) {
    const hired = new Set<string>();
    for (const id of r.employees) if (typeof id === 'string' && EMPLOYEE_BY_ID[id]) hired.add(id);
    const cap = employeeCapacity(data.space);
    data.employees = EMPLOYEES.filter((e) => hired.has(e.id)).slice(0, cap).map((e) => e.id);
  }
  if (r.social && typeof r.social === 'object') {
    const s = r.social as Partial<SocialSave>;
    data.social = {
      visitDay: Math.max(0, Math.round(num(s.visitDay, 0))),
      visited: Array.isArray(s.visited) ? s.visited.filter((x): x is string => typeof x === 'string') : [],
    };
  }
  data.level = levelForXp(data.xp);
  // Старые сейвы (до v1.20) не хранили прогресс смены: день начинался заново при каждом запуске.
  // Чтобы обновление не задвоило награды уже начатого дня, такой день стартует с чистого листа.
  if (typeof r.daySlot !== 'number') {
    data.servedToday = 0;
    data.dayCoins = 0;
    data.dayStars = 0;
    data.dayBestStars = 0;
    data.daySlot = 0;
    data.dayClock = OPEN_MINUTE;
    data.dayEnded = false;
    data.dayPanics = 0;
    data.questsDay = data.day;
    data.quests = generateDailyQuests(data.day, data.level);
  }
  if (!Array.isArray(r.quests) || r.quests.length === 0 || data.questsDay !== data.day) {
    data.quests = generateDailyQuests(data.day, data.level);
    data.questsDay = data.day;
  } else {
    data.quests = r.quests
      .filter((q): q is QuestState => Boolean(q) && typeof q === 'object' && typeof (q as QuestState).templateId === 'string')
      .map((q) => {
        const tpl = QUEST_BY_ID[q.templateId];
        const target = Math.max(1, Math.round(num(q.target, tpl?.targets[0] ?? 1)));
        return {
          templateId: q.templateId,
          title: typeof q.title === 'string' ? q.title : (tpl?.title(target) ?? i18n('Задание')),
          target,
          progress: Math.min(target, Math.max(0, Math.round(num(q.progress, 0)))),
          reward: Math.max(0, Math.round(num(q.reward, tpl?.rewardBase ?? 0))),
          claimed: Boolean(q.claimed),
        };
      });
    if (data.quests.length === 0) {
      data.quests = generateDailyQuests(data.day, data.level);
    }
  }
  // Недельные заказы (v1.21): из сейва, если та же игровая неделя; иначе — свежие на текущую неделю
  {
    const wk = weekOfDay(data.day);
    const rawW = (r.weekGoals as { week?: unknown; goals?: unknown } | undefined) ?? {};
    const rawGoals = Array.isArray(rawW.goals) ? (rawW.goals as QuestState[]) : [];
    const savedWeek = Math.max(0, Math.round(num(rawW.week, 0)));
    if (savedWeek === wk && rawGoals.length > 0) {
      data.weekGoals = {
        week: wk,
        goals: rawGoals
          .filter((q) => Boolean(q) && typeof q === 'object' && typeof q.templateId === 'string' && QUEST_BY_ID[q.templateId])
          .slice(0, 3)
          .map((q) => {
            const target = Math.max(1, Math.round(num(q.target, 1)));
            return {
              templateId: q.templateId,
              title: typeof q.title === 'string' ? q.title : (QUEST_BY_ID[q.templateId]?.title(target) ?? i18n('Заказ')),
              target,
              progress: Math.min(target, Math.max(0, Math.round(num(q.progress, 0)))),
              reward: Math.max(0, Math.round(num(q.reward, 0))),
              claimed: Boolean(q.claimed),
            };
          }),
      };
    } else {
      // v1.31: прошла новая неделя, пока игрока не было — начисляем утешительный бонус за неполную
      if (savedWeek > 0 && savedWeek < wk && rawGoals.length > 0) {
        const oldGoals = rawGoals
          .filter((q) => Boolean(q) && typeof q === 'object' && typeof (q as QuestState).templateId === 'string')
          .map((q) => ({
            templateId: String(q.templateId),
            title: '',
            target: Math.max(1, Math.round(num(q.target, 1))),
            progress: Math.max(0, Math.round(num(q.progress, 0))),
            reward: Math.max(0, Math.round(num(q.reward, 0))),
            claimed: Boolean(q.claimed),
          }));
        const cons = weeklyConsolation(oldGoals);
        if (cons.coins > 0) {
          data.coins += cons.coins;
          data.stats.totalCoins += cons.coins;
        }
        for (const [id, n] of Object.entries(cons.items)) {
          if (ITEM_BY_ID[id]) data.inventory[id] = Math.min(999, (data.inventory[id] ?? 0) + n);
        }
        if (cons.coins > 0 || Object.keys(cons.items).length > 0) {
          data.weekConsolation = { week: savedWeek, coins: cons.coins, item: Object.keys(cons.items)[0] ?? '', count: cons.items.care_balm ?? 0, shown: false };
        }
      }
      data.weekGoals = { week: wk, goals: generateWeeklyGoals(wk, data.level) };
    }
    if (data.weekGoals.goals.length === 0) data.weekGoals = { week: wk, goals: generateWeeklyGoals(wk, data.level) };
  }
  return data;
}

/** Хранилище прогресса в памяти + отложенное сохранение через адаптер площадки. */
export class GameStore {
  data: SaveData;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private dirty = false;
  /** Пассивный доход, накопленный до этого запуска (считается один раз при загрузке). */
  private offlineAtLoad: OfflineInfo | null = null;

  private constructor(
    data: SaveData,
    public readonly adapter: StorageAdapter,
  ) {
    this.data = data;
  }

  static async load(adapter: StorageAdapter, mutedDefault = false): Promise<GameStore> {
    let raw: string | null = null;
    try {
      raw = await adapter.load();
    } catch {
      raw = null;
    }
    let data: SaveData;
    if (raw) {
      try {
        data = sanitizeSave(JSON.parse(raw));
      } catch {
        data = createDefaultSave(mutedDefault);
      }
    } else {
      data = createDefaultSave(mutedDefault);
    }
    const store = new GameStore(data, adapter);
    store.data.level = levelForXp(store.data.xp);
    // пассивный доход считаем от lastSeen из сейва ДО того, как saveNow обновит его
    const off = computeOfflineIncome(data, Date.now(), computeBonuses(data.upgrades, data.level).rewardMult);
    store.offlineAtLoad = off.coins > 0 ? off : null;
    return store;
  }

  get bonuses(): Bonuses {
    return computeBonuses(this.data.upgrades, this.data.level);
  }

  /* ------------------------- таблица лидеров мини-игр (v1.25) ------------------------- */

  /** Сохранить ник для таблицы лидеров (уже очищенный; пустая строка — сброс). */
  setNickname(nick: string): void {
    this.data.profile.nick = sanitizeNickname(nick);
    this.requestSave();
  }

  /** Лучший счёт в мини-игре — то, что уходит в таблицу лидеров. */
  bestMinigame(game: 'match3' | 'tetris'): number {
    return game === 'match3' ? this.data.minigames.bestMatch3 : this.data.minigames.bestTetris;
  }

  /* ------------------------- постепенные разблокировки (v1.27) ------------------------- */

  /** Открыта ли система салона: флаг из сохранения или уже выполнено условие «день ИЛИ уровень». */
  isUnlocked(id: UnlockId): boolean {
    if (this.data.unlocks[id]) return true;
    return unlockMet(id, this.data.day, this.data.level);
  }

  /** Фиксирует в сохранении разблокировки, условие которых выполнено; возвращает только что открытые. */
  syncUnlocks(): UnlockId[] {
    const fresh: UnlockId[] = [];
    for (const id of UNLOCK_IDS) {
      if (this.data.unlocks[id]) continue;
      if (unlockMet(id, this.data.day, this.data.level)) {
        this.data.unlocks[id] = true;
        fresh.push(id);
      }
    }
    if (fresh.length) this.requestSave();
    return fresh;
  }

  requestSave(): void {
    this.dirty = true;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.saveNow();
    }, 350);
  }

  async saveNow(): Promise<void> {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.data.updatedAt = Date.now();
    this.data.lastSeen = this.data.updatedAt;
    this.data.level = levelForXp(this.data.xp);
    const payload = JSON.stringify(this.data);
    this.dirty = false;
    this.saving = this.saving
      .then(() => this.adapter.save(payload))
      .catch(() => {
        /* сохранение не должно ломать игру */
      });
    await this.saving;
  }

  async flush(): Promise<void> {
    if (this.dirty || this.saveTimer) await this.saveNow();
    await this.saving;
    await this.adapter.flush();
  }

  /* ------------------------- Валюты и опыт ------------------------- */

  addCoins(n: number): void {
    const amount = Math.round(n);
    this.data.coins = Math.max(0, this.data.coins + amount);
    if (amount > 0) {
      this.data.dayCoins += amount;
      this.data.stats.totalCoins += amount;
    }
    this.requestSave();
  }

  spendCoins(n: number): boolean {
    if (this.data.coins < n) return false;
    this.data.coins -= n;
    this.requestSave();
    return true;
  }

  addStars(n: number): void {
    const amount = Math.round(n);
    this.data.stars += amount;
    this.data.dayStars += amount;
    this.data.stats.totalStars += amount;
    this.requestSave();
  }

  /**
   * Добавляет опыт; возвращает информацию о повышении уровня.
   * v1.31: после потолка уровней (9) опыт копит ранги легенды (legendXp) — без сброса прогресса.
   */
  addXp(n: number): { oldLevel: number; newLevel: number; leveledUp: boolean; legendUp: boolean; legendRank: number } {
    const oldLevel = this.data.level;
    const add = Math.max(0, Math.round(n));
    const wasMax = oldLevel >= MAX_LEVEL;
    this.data.xp += add;
    this.data.level = levelForXp(this.data.xp);
    let legendUp = false;
    if (wasMax) {
      const oldRank = legendRankForXp(this.data.legendXp ?? 0);
      this.data.legendXp = Math.max(0, (this.data.legendXp ?? 0) + add);
      legendUp = legendRankForXp(this.data.legendXp) > oldRank;
    }
    this.requestSave();
    return {
      oldLevel,
      newLevel: this.data.level,
      leveledUp: this.data.level > oldLevel,
      legendUp,
      legendRank: legendRankForXp(this.data.legendXp ?? 0),
    };
  }

  /* ------------------------- Задания дня ------------------------- */

  ensureQuests(): void {
    if (this.data.questsDay !== this.data.day || this.data.quests.length === 0) {
      this.data.quests = generateDailyQuests(this.data.day, this.data.level);
      this.data.questsDay = this.data.day;
      this.requestSave();
    }
  }

  /** Продвигает ежедневные и недельные задания по метрике (served, starsEarned, petsGiven, ...). */
  questProgress(metric: QuestMetric, amount = 1): void {
    let changed = false;
    for (const q of this.data.quests) {
      const tpl = QUEST_BY_ID[q.templateId];
      if (!tpl || tpl.metric !== metric || q.claimed || q.progress >= q.target) continue;
      q.progress = Math.min(q.target, q.progress + amount);
      changed = true;
    }
    // недельные заказы (v1.21) идут по тем же метрикам
    this.ensureWeekGoals();
    for (const q of this.data.weekGoals.goals) {
      const tpl = QUEST_BY_ID[q.templateId];
      if (!tpl || tpl.metric !== metric || q.claimed || q.progress >= q.target) continue;
      q.progress = Math.min(q.target, q.progress + amount);
      changed = true;
    }
    if (changed) this.requestSave();
  }

  questsClaimable(): number {
    return this.data.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
  }

  claimQuest(index: number): number | null {
    const q = this.data.quests[index];
    if (!q || q.claimed || q.progress < q.target) return null;
    q.claimed = true;
    this.data.coins += q.reward;
    this.data.dayCoins += q.reward;
    this.data.stats.totalCoins += q.reward;
    this.requestSave();
    return q.reward;
  }

  /* ------------------------- Недельные заказы (v1.21) ------------------------- */

  /** Актуальные недельные заказы: при смене игровой недели — три новых задания. */
  ensureWeekGoals(): void {
    const wk = weekOfDay(this.data.day);
    const prev = this.data.weekGoals;
    if (!prev || prev.week !== wk || prev.goals.length === 0) {
      // v1.31: неделя сменилась — начисляем гуманный утешительный бонус за недоделанные заказы
      if (prev && prev.week > 0 && prev.week < wk && prev.goals.length > 0) {
        this.grantWeekConsolation(prev.week, prev.goals);
      }
      this.data.weekGoals = { week: wk, goals: generateWeeklyGoals(wk, this.data.level) };
      this.requestSave();
    }
  }

  /** Утешительный бонус за неполную неделю: часть монет пропорционально прогрессу + средства ухода. */
  private grantWeekConsolation(week: number, goals: QuestState[]): void {
    const cons = weeklyConsolation(goals);
    const itemIds = Object.keys(cons.items);
    if (cons.coins <= 0 && itemIds.length === 0) return;
    if (cons.coins > 0) {
      this.data.coins += cons.coins;
      this.data.stats.totalCoins += cons.coins;
      analytics.track('week_consolation', { coins: Math.min(9999, cons.coins) });
    }
    for (const id of itemIds) {
      if (ITEM_BY_ID[id]) this.data.inventory[id] = Math.min(999, (this.data.inventory[id] ?? 0) + cons.items[id]);
    }
    this.data.weekConsolation = { week, coins: cons.coins, item: itemIds[0] ?? '', count: cons.items[itemIds[0]] ?? 0, shown: false };
  }

  /** Забрать уведомление об утешительном бонусе (показывается один раз). null — нечего показывать. */
  takeWeekConsolation(): SaveData['weekConsolation'] {
    const c = this.data.weekConsolation;
    if (!c || c.shown) return null;
    c.shown = true;
    this.requestSave();
    return c;
  }

  weeklyClaimable(): number {
    this.ensureWeekGoals();
    return this.data.weekGoals.goals.filter((q) => !q.claimed && q.progress >= q.target).length;
  }

  claimWeekGoal(index: number): number | null {
    this.ensureWeekGoals();
    const q = this.data.weekGoals.goals[index];
    if (!q || q.claimed || q.progress < q.target) return null;
    q.claimed = true;
    this.data.coins += q.reward;
    this.data.stats.totalCoins += q.reward;
    this.requestSave();
    return q.reward;
  }

  /* ------------------------- Цели салона ------------------------- */

  goalState(goal: GoalDef): { value: number; target: number; done: boolean; claimed: boolean } {
    const p = goal.progress(this.data);
    return { ...p, done: p.value >= p.target, claimed: this.data.claimedGoals.includes(goal.id) };
  }

  goalsClaimable(): number {
    return GOALS.filter((g) => {
      const st = this.goalState(g);
      return st.done && !st.claimed;
    }).length;
  }

  claimGoal(id: string): number | null {
    const goal = GOALS.find((g) => g.id === id);
    if (!goal) return null;
    const st = this.goalState(goal);
    if (!st.done || st.claimed) return null;
    this.data.claimedGoals.push(id);
    this.data.coins += goal.reward;
    this.data.dayCoins += goal.reward;
    this.data.stats.totalCoins += goal.reward;
    this.requestSave();
    return goal.reward;
  }

  /* ------------------------- Апгрейды ------------------------- */

  canBuyUpgrade(id: UpgradeId): { ok: boolean; reason: 'ok' | 'locked' | 'max' | 'coins'; cost: number } {
    const def = UPGRADE_BY_ID[id];
    const lvl = this.data.upgrades[id];
    if (this.data.level < def.reqLevel) return { ok: false, reason: 'locked', cost: 0 };
    if (lvl >= def.maxLevel) return { ok: false, reason: 'max', cost: 0 };
    const cost = def.costs[lvl];
    if (this.data.coins < cost) return { ok: false, reason: 'coins', cost };
    return { ok: true, reason: 'ok', cost };
  }

  buyUpgrade(id: UpgradeId): boolean {
    const check = this.canBuyUpgrade(id);
    if (!check.ok) return false;
    this.data.coins -= check.cost;
    this.data.upgrades[id] += 1;
    analytics.track('purchase', { upgrade: 1 });
    if (id === 'interior') {
      // декор обновляется в SalonScene по уровню interior
    }
    this.requestSave();
    return true;
  }

  staffHired(): boolean {
    return this.data.upgrades.staff > 0;
  }

  /* ------------------------- Renovation 2.0 ------------------------- */

  canRenovate(zone: ZoneId): { ok: boolean; reason: 'ok' | 'max' | 'level' | 'coins'; cost: number; next: number } {
    const def = ZONE_BY_ID[zone];
    const lvl = this.data.reno[zone] ?? 0;
    if (lvl >= def.levels.length) return { ok: false, reason: 'max', cost: 0, next: lvl };
    if (this.data.level < def.reqLevel) return { ok: false, reason: 'level', cost: 0, next: lvl + 1 };
    const cost = def.levels[lvl].cost;
    if (this.data.coins < cost) return { ok: false, reason: 'coins', cost, next: lvl + 1 };
    return { ok: true, reason: 'ok', cost, next: lvl + 1 };
  }

  buyRenovation(zone: ZoneId): boolean {
    const chk = this.canRenovate(zone);
    if (!chk.ok) return false;
    this.data.coins -= chk.cost;
    this.data.reno[zone] = chk.next;
    analytics.track('purchase', { reno: 1 });
    this.requestSave();
    return true;
  }

  canBuyStyle(id: StyleId): { ok: boolean; reason: 'ok' | 'owned' | 'level' | 'coins'; cost: number } {
    const def = STYLE_BY_ID[id];
    if (this.data.stylesOwned.includes(id)) return { ok: false, reason: 'owned', cost: def.cost };
    if (this.data.level < def.reqLevel) return { ok: false, reason: 'level', cost: def.cost };
    if (this.data.coins < def.cost) return { ok: false, reason: 'coins', cost: def.cost };
    return { ok: true, reason: 'ok', cost: def.cost };
  }

  buyStyle(id: StyleId): boolean {
    const chk = this.canBuyStyle(id);
    if (!chk.ok) return false;
    this.data.coins -= chk.cost;
    this.data.stylesOwned.push(id);
    this.data.style = id;
    analytics.track('purchase', { style: 1 });
    this.requestSave();
    return true;
  }

  setStyle(id: StyleId): boolean {
    if (!this.data.stylesOwned.includes(id)) return false;
    if (this.data.style === id) return true;
    this.data.style = id;
    this.requestSave();
    return true;
  }

  /** Выдаёт новые трофеи коллекции (с наградой монетами) и возвращает их id. */
  ensureCollection(): string[] {
    const fresh: string[] = [];
    for (const t of TROPHIES) {
      if (this.data.collection.includes(t.id)) continue;
      const p = t.progress(this.data);
      if (p.value >= p.target) {
        this.data.collection.push(t.id);
        this.data.coins += t.reward;
        this.data.dayCoins += t.reward;
        this.data.stats.totalCoins += t.reward;
        fresh.push(t.id);
      }
    }
    if (fresh.length) this.requestSave();
    return fresh;
  }

  /* ------------------------- Гости ------------------------- */

  guestsVisitedToday(): string[] {
    return this.data.social.visitDay === this.data.day ? this.data.social.visited : [];
  }

  /** Навестить гостя (до 3 визитов в день): подарок монетами. */
  visitGuest(id: string, gift: number): boolean {
    const s = this.data.social;
    if (s.visitDay !== this.data.day) {
      s.visitDay = this.data.day;
      s.visited = [];
    }
    if (s.visited.includes(id) || s.visited.length >= GUESTS_PER_DAY) return false;
    s.visited.push(id);
    this.addCoins(gift);
    this.requestSave();
    return true;
  }

  /* ------------------------- Книга знакомств ------------------------- */

  /** Встречался ли клиент раньше. */
  hasMetClient(id: string): boolean {
    return this.data.metClients.includes(id);
  }

  /** Записать нового знакомого (и его породу в альбом); возвращает true, если он действительно новый. */
  meetClient(id: string, breed?: string): boolean {
    if (this.data.metBreeds === undefined) this.data.metBreeds = [];
    // в сохранении порода хранится каноническим русским ключом (v1.23) — не зависит от языка игрока
    const key = breed ? canonicalRu(breed) : '';
    if (key && !this.data.metBreeds.includes(key)) this.data.metBreeds.push(key);
    if (this.data.metClients.includes(id)) {
      if (breed) this.requestSave();
      return false;
    }
    this.data.metClients.push(id);
    if (this.data.metClients.length > 400) this.data.metClients.splice(0, this.data.metClients.length - 400);
    this.requestSave();
    return true;
  }

  /* ------------------------- Лавка мелочей ------------------------- */

  itemCount(id: string): number {
    return this.data.inventory[id] ?? 0;
  }

  /** Выдать товар(ы) в запас (без списания монет). */
  addItem(id: string, n = 1): void {
    if (id === 'care_base' || !ITEM_BY_ID[id] || n <= 0) return;
    this.data.inventory[id] = Math.min(999, (this.data.inventory[id] ?? 0) + Math.round(n));
    this.requestSave();
  }

  /** Потратить одну штуку товара; true — если он был в наличии. */
  useItem(id: string): boolean {
    if (id === 'care_base') return true;
    const have = this.data.inventory[id] ?? 0;
    if (have <= 0) return false;
    this.data.inventory[id] = have - 1;
    this.requestSave();
    return true;
  }

  canBuyItem(id: string): { ok: boolean; reason: 'ok' | 'nosale' | 'level' | 'coins'; price: number; reqLevel: number } {
    const def = ITEM_BY_ID[id];
    if (!def || id === 'care_base' || def.price <= 0) return { ok: false, reason: 'nosale', price: 0, reqLevel: 0 };
    const reqLevel = def.reqLevel ?? 1;
    if (this.data.level < reqLevel) return { ok: false, reason: 'level', price: def.price, reqLevel };
    if (this.data.coins < def.price) return { ok: false, reason: 'coins', price: def.price, reqLevel };
    return { ok: true, reason: 'ok', price: def.price, reqLevel };
  }

  buyItem(id: string): boolean {
    const chk = this.canBuyItem(id);
    if (!chk.ok) return false;
    if (!this.spendCoins(chk.price)) return false;
    this.addItem(id, 1);
    return true;
  }

  /** Доступен ли подарочный набор за рекламу сегодня. */
  adBundleAvailable(): boolean {
    return this.data.ads.bundleDay !== this.data.day;
  }

  /** Выдать подарочный набор за рекламу (1 раз в игровой день); вернёт список id или null. */
  grantAdBundle(): string[] | null {
    if (!this.adBundleAvailable()) return null;
    this.data.ads.bundleDay = this.data.day;
    const ids = Object.keys(AD_BUNDLE);
    for (const id of ids) this.addItem(id, AD_BUNDLE[id]);
    this.requestSave();
    return ids;
  }

  /* ------------------------- Обустройство салона ------------------------- */

  decorOwned(id: string): boolean {
    return this.data.decor.owned.includes(id);
  }

  decorPlacedAt(slotId: string): string | null {
    return this.data.decor.placed[slotId] ?? null;
  }

  /** Где сейчас стоит предмет (id места) или null. */
  decorSlotOf(itemId: string): string | null {
    for (const [slot, id] of Object.entries(this.data.decor.placed)) if (id === itemId) return slot;
    return null;
  }

  canBuyDecor(id: string): { ok: boolean; reason: 'ok' | 'owned' | 'level' | 'coins'; price: number; reqLevel: number } {
    const def = DECOR_BY_ID[id];
    if (!def) return { ok: false, reason: 'owned', price: 0, reqLevel: 1 };
    const reqLevel = def.reqLevel;
    if (this.data.decor.owned.includes(id)) return { ok: false, reason: 'owned', price: def.price, reqLevel };
    if (this.data.level < reqLevel) return { ok: false, reason: 'level', price: def.price, reqLevel };
    if (this.data.coins < def.price) return { ok: false, reason: 'coins', price: def.price, reqLevel };
    return { ok: true, reason: 'ok', price: def.price, reqLevel };
  }

  buyDecor(id: string): boolean {
    const chk = this.canBuyDecor(id);
    if (!chk.ok) return false;
    if (!this.spendCoins(chk.price)) return false;
    this.data.decor.owned.push(id);
    analytics.track('purchase', { decor: 1 });
    this.requestSave();
    return true;
  }

  /** Можно ли поставить предмет в место (itemId = null — убрать). */
  canPlaceDecor(slotId: string, itemId: string | null): { ok: boolean; reason: 'ok' | 'slot' | 'locked' | 'item' | 'kind' | 'owned' | 'size' } {
    const slot = DECOR_SLOT_BY_ID[slotId];
    if (!slot) return { ok: false, reason: 'slot' };
    if (slot.reqSpace > this.data.space) return { ok: false, reason: 'locked' };
    if (itemId === null) return { ok: true, reason: 'ok' };
    const item = DECOR_BY_ID[itemId];
    if (!item) return { ok: false, reason: 'item' };
    if (!this.data.decor.owned.includes(itemId)) return { ok: false, reason: 'owned' };
    if (item.kind !== slot.kind) return { ok: false, reason: 'kind' };
    if (!decorFitsSlot(slot, item)) return { ok: false, reason: 'size' };
    return { ok: true, reason: 'ok' };
  }

  /** Поставить предмет в место (или убрать, если itemId = null). Предмет переносится из старого места. */
  placeDecor(slotId: string, itemId: string | null): boolean {
    const chk = this.canPlaceDecor(slotId, itemId);
    if (!chk.ok) return false;
    if (itemId === null) {
      if (!(slotId in this.data.decor.placed)) return true;
      delete this.data.decor.placed[slotId];
      this.requestSave();
      return true;
    }
    if (this.data.decor.placed[slotId] === itemId) return true;
    const prev = this.decorSlotOf(itemId);
    if (prev) delete this.data.decor.placed[prev];
    this.data.decor.placed[slotId] = itemId;
    this.requestSave();
    return true;
  }

  /* ------------------------- Расширение зала ------------------------- */

  /** Проверка покупки следующего расширения. */
  canBuySpace(): { ok: boolean; reason: 'ok' | 'max' | 'level' | 'coins'; cost: number; reqLevel: number; next: number } {
    const cur = this.data.space;
    if (cur >= MAX_SPACE) return { ok: false, reason: 'max', cost: 0, reqLevel: 0, next: cur };
    const def = SPACE_TIERS[cur + 1];
    if (this.data.level < def.reqLevel) return { ok: false, reason: 'level', cost: def.cost, reqLevel: def.reqLevel, next: cur + 1 };
    if (this.data.coins < def.cost) return { ok: false, reason: 'coins', cost: def.cost, reqLevel: def.reqLevel, next: cur + 1 };
    return { ok: true, reason: 'ok', cost: def.cost, reqLevel: def.reqLevel, next: cur + 1 };
  }

  buySpace(): boolean {
    const chk = this.canBuySpace();
    if (!chk.ok) return false;
    if (!this.spendCoins(chk.cost)) return false;
    this.data.space = chk.next;
    this.requestSave();
    return true;
  }

  /* ------------------------- Сотрудники ------------------------- */

  /** Состояние найма сотрудника и текст кнопки. */
  canHireEmployee(id: string): { ok: boolean; reason: 'ok' | 'hired' | 'level' | 'space' | 'cap' | 'coins'; cost: number; reqLevel: number } {
    const def = EMPLOYEE_BY_ID[id];
    if (!def) return { ok: false, reason: 'hired', cost: 0, reqLevel: 1 };
    if (this.data.employees.includes(id)) return { ok: false, reason: 'hired', cost: def.hireCost, reqLevel: def.reqLevel };
    if (this.data.level < def.reqLevel) return { ok: false, reason: 'level', cost: def.hireCost, reqLevel: def.reqLevel };
    // рабочее место сотрудника открывается, когда зал расширен на def.workplace уровней
    if (this.data.space < def.workplace) return { ok: false, reason: 'space', cost: def.hireCost, reqLevel: def.reqLevel };
    if (this.data.employees.length >= employeeCapacity(this.data.space)) {
      return { ok: false, reason: 'cap', cost: def.hireCost, reqLevel: def.reqLevel };
    }
    if (this.data.coins < def.hireCost) return { ok: false, reason: 'coins', cost: def.hireCost, reqLevel: def.reqLevel };
    return { ok: true, reason: 'ok', cost: def.hireCost, reqLevel: def.reqLevel };
  }

  hireEmployee(id: string): boolean {
    const chk = this.canHireEmployee(id);
    if (!chk.ok) return false;
    if (!this.spendCoins(chk.cost)) return false;
    this.data.employees.push(id);
    if (this.data.employees.length > 8) this.data.employees.length = 8;
    this.requestSave();
    return true;
  }

  /** Бонусы расставленной мебели (спад спокойствия, чаевые, опыт, репутация). */
  get decorBonuses(): DecorBonuses {
    return decorBonuses(this.data.decor.placed);
  }

  /** Бонусы нанятых сотрудников и их базовый пассивный доход. */
  get employeeBonuses(): EmployeeBonuses {
    return employeeBonuses(this.data.employees);
  }

  /** Пассивный доход в час с учётом всех множителей (ваш салон + все филиалы сети, v1.33). */
  passiveRatePerHour(): number {
    const b = computeBonuses(this.data.upgrades, this.data.level);
    return networkRatePerHour(this.data, b.rewardMult);
  }

  /* ------------------------- «Мои филиалы»: сеть салонов (v1.33) ------------------------- */

  /** Открыта ли вкладка «Мои филиалы» (с 9 уровня салона). */
  branchesUnlocked(): boolean {
    return this.data.level >= BRANCHES_UNLOCK_LEVEL;
  }

  private ensureBranches(): BranchesSave {
    return (this.data.branches ??= defaultBranches());
  }

  /**
   * Можно ли открыть район: `cost` — полная цена, `fromFund` — сколько спишется из фонда
   * развития сети, `needCoins` — сколько нужно монет сверху.
   */
  canOpenBranch(id: DistrictId): { ok: boolean; reason: 'ok' | 'locked' | 'owned' | 'coins'; cost: number; fromFund: number; needCoins: number } {
    const def = DISTRICT_BY_ID[id];
    const cost = def?.cost ?? 0;
    const b = this.data.branches;
    const owned = !!b?.owned?.[id];
    const fund = Math.max(0, Math.round(this.data.networkFund ?? 0));
    const fromFund = owned ? 0 : Math.min(fund, cost);
    const needCoins = owned ? 0 : Math.max(0, cost - fromFund);
    if (!def || id === 'sunny') return { ok: false, reason: 'owned', cost: 0, fromFund: 0, needCoins: 0 };
    if (owned) return { ok: false, reason: 'owned', cost, fromFund: 0, needCoins: 0 };
    if (!this.branchesUnlocked()) return { ok: false, reason: 'locked', cost, fromFund, needCoins };
    if (this.data.coins < needCoins) return { ok: false, reason: 'coins', cost, fromFund, needCoins };
    return { ok: true, reason: 'ok', cost, fromFund, needCoins };
  }

  /** Открыть район: сначала списывается фонд развития сети, затем монеты. */
  openBranch(id: DistrictId): boolean {
    const chk = this.canOpenBranch(id);
    if (!chk.ok) return false;
    if (chk.needCoins > 0 && !this.spendCoins(chk.needCoins)) return false;
    if (chk.fromFund > 0) this.data.networkFund = Math.max(0, Math.round(this.data.networkFund ?? 0) - chk.fromFund);
    const b = this.ensureBranches();
    b.owned[id] = defaultBranchState(DISTRICT_BY_ID[id]);
    analytics.track('branch_open', { id, fund: Math.min(9999, chk.fromFund) });
    this.requestSave();
    return true;
  }

  /** Повысить уровень точки (1..maxLevel). */
  upgradeBranch(id: DistrictId): boolean {
    const def = DISTRICT_BY_ID[id];
    const st = this.data.branches?.owned?.[id];
    if (!def || !st) return false;
    const cost = branchLevelCost(def, st.level);
    if (cost === null || !this.spendCoins(cost)) return false;
    st.level += 1;
    analytics.track('branch_upgrade', { id, level: st.level });
    this.requestSave();
    return true;
  }

  /** Нанять сотрудника в свободный слот филиала (уровень обучения 1). */
  hireBranchStaff(id: DistrictId, slot: number): boolean {
    const def = DISTRICT_BY_ID[id];
    const st = this.data.branches?.owned?.[id];
    if (!def || !st) return false;
    const cost = branchHireCost(def, st, slot);
    if (cost === null || !this.spendCoins(cost)) return false;
    st.staff[slot] = 1;
    analytics.track('branch_hire', { id, slot });
    this.requestSave();
    return true;
  }

  /** Обучить сотрудника слота филиала до следующего уровня (+25% к его ставке за уровень). */
  trainBranchStaff(id: DistrictId, slot: number): boolean {
    const def = DISTRICT_BY_ID[id];
    const st = this.data.branches?.owned?.[id];
    if (!def || !st) return false;
    const cost = branchTrainCost(def, st, slot);
    if (cost === null || !this.spendCoins(cost)) return false;
    st.staff[slot] = Math.min(def.staffMaxLevel, (st.staff[slot] ?? 0) + 1);
    analytics.track('branch_train', { id, slot, level: st.staff[slot] });
    this.requestSave();
    return true;
  }

  /** Сменить скин/вывеску филиала (постоянный бонус к доходу района). */
  setBranchSkin(id: DistrictId, skin: BranchSkinId): boolean {
    const def = DISTRICT_BY_ID[id];
    const st = this.data.branches?.owned?.[id];
    if (!def || !st) return false;
    if (st.skin === skin) return false;
    const cost = branchSkinCost(def, st, skin);
    if (cost === null || !this.spendCoins(cost)) return false;
    st.skin = skin;
    analytics.track('branch_skin', { id, skin });
    this.requestSave();
    return true;
  }

  /** Суммарный доход филиалов за час (без вашего салона). */
  branchIncome(): number {
    return branchIncomePerHour(this.data);
  }

  /** Уровень сети: сумма уровней открытых филиалов. */
  networkLevel(): number {
    return networkLevel(this.data);
  }

  /** Состояние VIP-заказа сети (самый дорогой открытый район, гонорары, кулдаун). */
  vipOrder(): VipOrderState {
    return vipOrderState(this.data);
  }

  /** Взять VIP-заказ «Провести самому»: следующий необслуженный гость дня станет VIP-заказом сети. */
  startVipOrderManual(): boolean {
    const s = vipOrderState(this.data);
    if (!s.available || !s.district) return false;
    const b = this.ensureBranches();
    const count = b.vip && b.vip.day === this.data.day ? b.vip.count : 0;
    b.vip = { lastAt: Date.now(), manual: true, day: this.data.day, count: Math.min(VIP_DAILY_LIMIT, count + 1) };
    analytics.track('network_vip', { manual: 1 });
    this.requestSave();
    return true;
  }

  /** Визит по VIP-заказу обслужен — заказ закрыт (кулдаун уже идёт с момента взятия). */
  completeVipOrderManual(): void {
    const v = this.data.branches?.vip;
    if (!v || !v.manual) return;
    v.manual = false;
    this.requestSave();
  }

  /** Делегировать VIP-заказ персоналу: мгновенная ставка без захода в салон. Возвращает монеты или null. */
  delegateVipOrder(): number | null {
    const s = vipOrderState(this.data);
    if (!s.available || !s.district) return null;
    const b = this.ensureBranches();
    const count = b.vip && b.vip.day === this.data.day ? b.vip.count : 0;
    b.vip = { lastAt: Date.now(), manual: false, day: this.data.day, count: Math.min(VIP_DAILY_LIMIT, count + 1) };
    this.addCoins(s.delegateReward);
    analytics.track('network_vip', { manual: 0 });
    this.requestSave();
    return s.delegateReward;
  }

  /* ------------------------- Возвращение: подарок и пассивный доход ------------------------- */

  dailyGift(): DailyGiftInfo {
    return dailyGiftInfo(this.data, Date.now());
  }

  /** Забрать ежедневный подарок; возвращает начисленную сумму (0 — уже получен сегодня). */
  claimDailyGift(): number {
    const got = applyDailyGift(this.data, Date.now());
    if (got > 0) this.requestSave();
    return got;
  }

  /** Пассивный доход, накопленный, пока игрока не было (или null). */
  pendingOffline(): OfflineInfo | null {
    return this.offlineAtLoad;
  }

  /** Забрать пассивный доход; doubled=true — ×2 за просмотр рекламы. */
  collectOffline(doubled = false): number {
    const off = this.offlineAtLoad;
    if (!off) return 0;
    const amount = off.coins * (doubled ? 2 : 1);
    this.offlineAtLoad = null;
    this.data.coins += amount;
    this.data.stats.totalCoins += amount;
    this.data.stats.offlineClaims = (this.data.stats.offlineClaims ?? 0) + 1;
    this.data.lastSeen = Date.now();
    analytics.track('offline_claim', { doubled: doubled ? 1 : 0, coins: Math.min(99999, amount) });
    this.requestSave();
    return amount;
  }

  /* ------------------------- Реклама (Rewarded) ------------------------- */

  private ensureAdsDay(): void {
    if (this.data.ads.day !== this.data.day) {
      this.data.ads.day = this.data.day;
      this.data.ads.extraCoinsUsed = 0;
    }
  }

  adExtraLeft(): number {
    this.ensureAdsDay();
    return Math.max(0, AD_EXTRA_COINS_PER_DAY - this.data.ads.extraCoinsUsed);
  }

  /** Начислить бесплатные монеты за рекламу (не больше 3 раз в день). */
  grantAdExtraCoins(): number {
    if (this.adExtraLeft() <= 0) return 0;
    this.data.ads.extraCoinsUsed += 1;
    this.addCoins(AD_EXTRA_COINS);
    return AD_EXTRA_COINS;
  }

  dayBonusAvailable(): boolean {
    return this.data.ads.dayBonusDay !== this.data.day;
  }

  grantDayBonus(amount: number): boolean {
    if (!this.dayBonusAvailable()) return false;
    this.data.ads.dayBonusDay = this.data.day;
    this.addCoins(amount);
    return true;
  }

  /** Межстраничная реклама — не чаще, чем раз в 2 дня, начиная с 3 дня. */
  shouldShowInterstitial(): boolean {
    return this.data.day >= 3 && this.data.day - this.data.ads.lastInterstitialDay >= 2;
  }

  markInterstitialShown(): void {
    this.data.ads.lastInterstitialDay = this.data.day;
    this.requestSave();
  }

  recordAdView(): void {
    this.data.stats.adViews += 1;
    this.requestSave();
  }

  /* ------------------------- Покупки за голоса VK (v1.14) ------------------------- */

  /**
   * Начисляет «Набор мастера» за заказ площадки. Повторный вызов с тем же
   * идентификатором заказа ничего не начисляет (защита от повторной выдачи).
   */
  grantKit(orderId: string): { granted: boolean; coins: number; items: Record<string, number> } | null {
    const id = String(orderId || '').slice(0, 64);
    if (!id) return null;
    const orders = (this.data.orders ??= []);
    if (orders.includes(id)) return null;
    orders.push(id);
    if (orders.length > 50) orders.splice(0, orders.length - 50);
    const coins = VK_KIT.coins;
    this.data.coins = Math.max(0, this.data.coins + coins);
    this.data.stats.totalCoins += coins;
    for (const [itemId, n] of Object.entries(VK_KIT.items)) {
      if (ITEM_BY_ID[itemId]) this.addItem(itemId, n);
    }
    this.requestSave();
    return { granted: true, coins, items: { ...VK_KIT.items } };
  }

  /* ------------------------- Мини-игры (v1.13) ------------------------- */

  private ensureMinigamesDay(): void {
    if (this.data.minigames.day !== this.data.day) {
      this.data.minigames.day = this.data.day;
      this.data.minigames.paidWins = 0;
    }
  }

  /** Сколько оплачиваемых побед в мини-играх ещё осталось сегодня. */
  mgRewardsLeft(): number {
    this.ensureMinigamesDay();
    return Math.max(0, MG_DAILY_LIMIT - this.data.minigames.paidWins);
  }

  /**
   * Итог партии в мини-игре (v1.16): обновляет рекорд по очкам и начисляет монеты
   * за результативную партию (result ≥ MG_PAY_MIN, пока не исчерпан дневной лимит).
   * result — очки за партию (для всех трёх игр теперь больше — лучше).
   */
  addMinigameWin(game: GameId, result: number): { coins: number; paid: boolean; best: boolean; base: number; levelBonus: number; networkBonus: number } {
    this.ensureMinigamesDay();
    const mg = this.data.minigames;
    const v = Math.max(0, Math.round(result));
    let best = false;
    if (game === 'match3') {
      if (v > mg.bestMatch3) {
        mg.bestMatch3 = v;
        best = true;
      }
    } else if (game === 'tetris') {
      if (v > mg.bestTetris) {
        mg.bestTetris = v;
        best = true;
      }
    } else if (v > mg.bestPuzzle) {
      mg.bestPuzzle = v;
      best = true;
    }
    let coins = 0;
    let base = 0;
    let levelBonus = 0;
    let networkBonus = 0;
    // результативная партия (набраны минимальные очки) — и есть запас наград на сегодня
    if (v >= MG_PAY_MIN[game]) {
      mg.totalWins += 1;
      if (mg.paidWins < MG_DAILY_LIMIT) {
        mg.paidWins += 1;
        base = GAME_INFO[game].reward;
        // v1.31: прогрессивный бонус за партию — растёт с уровнем салона и рангом легенды
        levelBonus = mgLevelBonus(base, this.data.level, legendRankForXp(this.data.legendXp ?? 0));
        // v1.33: бонус сети — растёт от суммарного дохода филиалов (без филиалов — 0)
        networkBonus = mgNetworkBonus(base, branchIncomePerHour(this.data));
        coins = base + levelBonus + networkBonus;
        this.addCoins(coins);
      }
      // v1.31: засчитываем необязательную экстра-цель дня/недели (на основные награды не влияет)
      this.trackMinigameExtra();
    }
    this.requestSave();
    return { coins, paid: coins > 0, best, base, levelBonus, networkBonus };
  }

  /* ------------------------- Экстра-цели мини-игр (v1.31) ------------------------- */

  /** Актуальные экстра-цели дня и недели (сбрасываются по дню/неделе). */
  private ensureMgExtra(): SaveData['mgExtra'] {
    const e = (this.data.mgExtra ??= { day: 0, week: 0, dayPlays: 0, weekPlays: 0, dayClaimed: false, weekClaimed: false });
    const wk = weekOfDay(this.data.day);
    if (e.day !== this.data.day) {
      e.day = this.data.day;
      e.dayPlays = 0;
      e.dayClaimed = false;
    }
    if (e.week !== wk) {
      e.week = wk;
      e.weekPlays = 0;
      e.weekClaimed = false;
    }
    return e;
  }

  /** Отметить результативную партию в мини-игре (для экстра-цели дня и недели). */
  private trackMinigameExtra(): void {
    const e = this.ensureMgExtra();
    e.dayPlays = Math.min(mgExtraDayTarget(this.data.level), e.dayPlays + 1);
    e.weekPlays = Math.min(mgExtraWeekTarget(this.data.level), e.weekPlays + 1);
  }

  /** Состояние экстра-награды мини-игр: прогресс, цели и награды (зависят от уровня/ранга). */
  mgExtraInfo(): {
    dayPlays: number;
    dayTarget: number;
    dayClaimed: boolean;
    dayClaimable: boolean;
    dayReward: number;
    weekPlays: number;
    weekTarget: number;
    weekClaimed: boolean;
    weekClaimable: boolean;
    weekReward: number;
  } {
    const e = this.ensureMgExtra();
    const rank = legendRankForXp(this.data.legendXp ?? 0);
    const dayTarget = mgExtraDayTarget(this.data.level);
    const weekTarget = mgExtraWeekTarget(this.data.level);
    return {
      dayPlays: Math.min(dayTarget, e.dayPlays),
      dayTarget,
      dayClaimed: e.dayClaimed,
      dayClaimable: !e.dayClaimed && e.dayPlays >= dayTarget,
      dayReward: mgExtraReward('day', this.data.level, rank),
      weekPlays: Math.min(weekTarget, e.weekPlays),
      weekTarget,
      weekClaimed: e.weekClaimed,
      weekClaimable: !e.weekClaimed && e.weekPlays >= weekTarget,
      weekReward: mgExtraReward('week', this.data.level, rank),
    };
  }

  /** Получить награду экстра-цели мини-игр ('day' | 'week'); null — ещё не выполнено или уже получено. */
  claimMgExtra(kind: 'day' | 'week'): number | null {
    const info = this.mgExtraInfo();
    const e = this.ensureMgExtra();
    if (kind === 'day') {
      if (!info.dayClaimable) return null;
      e.dayClaimed = true;
      this.addCoins(info.dayReward);
      analytics.track('mg_extra_claim', { day: 1 });
      this.requestSave();
      return info.dayReward;
    }
    if (!info.weekClaimable) return null;
    e.weekClaimed = true;
    this.addCoins(info.weekReward);
    analytics.track('mg_extra_claim', { week: 1 });
    this.requestSave();
    return info.weekReward;
  }

  /* ------------------------- Фонд развития сети (v1.32) ------------------------- */

  /** Внести монеты в фонд развития сети (сток монет в эндгейме). true — взнос принят. */
  donateNetworkFund(amount: number): boolean {
    const a = Math.max(1, Math.round(amount));
    if (!this.spendCoins(a)) return false;
    this.data.networkFund = Math.max(0, Math.min(999999, (this.data.networkFund ?? 0) + a));
    analytics.track('network_fund', { coins: Math.min(9999, a) });
    this.requestSave();
    return true;
  }

  /* ------------------------- Достижения со ступенями (v1.31) ------------------------- */

  /**
   * Проверяет достижения и начисляет награды за новые ступени (бронза/серебро/золото).
   * Возвращает только что открытые ступени — вызывающий показывает тосты.
   */
  ensureAchievements(): Array<{ id: string; tier: number; reward: number }> {
    const fresh: Array<{ id: string; tier: number; reward: number }> = [];
    const have = (this.data.achievements ??= {});
    for (const a of ACHIEVEMENTS) {
      const value = a.progress(this.data);
      const tier = achievementTier(a, value);
      const prev = Math.max(0, Math.min(3, Math.round(have[a.id] ?? 0)));
      if (tier > prev) {
        have[a.id] = tier;
        const reward = a.rewards[tier - 1];
        this.data.coins += reward;
        this.data.dayCoins += reward;
        this.data.stats.totalCoins += reward;
        fresh.push({ id: a.id, tier, reward });
      }
    }
    if (fresh.length) this.requestSave();
    return fresh;
  }

  /* ------------------------- Энергия мини-игр (v1.19) ------------------------- */

  /** Применяет восстановление лапок и сбрасывает дневные счётчики лапок. */
  private mgEnergyTick(): MinigamesSave {
    this.ensureMinigamesDay();
    const mg = this.data.minigames;
    if (mg.energyDay !== this.data.day) {
      mg.energyDay = this.data.day;
      mg.energyAdUsed = 0;
      mg.energyCoinUsed = 0;
    }
    if (mgRegenEnergy(mg, Date.now()) > 0) this.requestSave();
    return mg;
  }

  /** Состояние энергии мини-игр: запас, время до следующей лапки, лимит рекламы и цена. */
  mgEnergyInfo(): { energy: number; max: number; nextInMs: number; adLeft: number; adLimit: number; coinPrice: number } {
    const mg = this.mgEnergyTick();
    const nextInMs = mg.energy >= MG_ENERGY_MAX ? 0 : Math.max(0, (mg.nextEnergyAt || Date.now() + MG_ENERGY_REGEN_MS) - Date.now());
    return {
      energy: Math.min(MG_ENERGY_MAX, mg.energy),
      max: MG_ENERGY_MAX,
      nextInMs,
      adLeft: Math.max(0, MG_ENERGY_AD_LIMIT - mg.energyAdUsed),
      adLimit: MG_ENERGY_AD_LIMIT,
      coinPrice: MG_ENERGY_COIN_PRICE,
    };
  }

  /** Списать лапку за новую партию. false — лапок нет. */
  mgSpendEnergy(n = 1): boolean {
    const mg = this.mgEnergyTick();
    const ok = mgSpendEnergy(mg, Date.now(), n);
    if (ok) this.requestSave();
    return ok;
  }

  /** Лапки за просмотренную рекламу (+MG_ENERGY_AD_REWARD, не больше MG_ENERGY_AD_LIMIT раз в день). false — лимит исчерпан. */
  mgAddEnergyForAd(): boolean {
    const mg = this.mgEnergyTick();
    if (mg.energyAdUsed >= MG_ENERGY_AD_LIMIT) return false;
    mg.energyAdUsed += 1;
    mgAddEnergy(mg, Date.now(), MG_ENERGY_AD_REWARD);
    this.requestSave();
    return true;
  }

  /** +1 лапка за монеты (MG_ENERGY_COIN_PRICE). false — не хватило монет или запас полон. */
  mgBuyEnergy(): boolean {
    const mg = this.mgEnergyTick();
    if (mg.energy >= MG_ENERGY_MAX) return false;
    if (!this.spendCoins(MG_ENERGY_COIN_PRICE)) return false;
    mg.energyCoinUsed += 1;
    mgAddEnergy(mg, Date.now(), 1);
    this.requestSave();
    return true;
  }

  /* ------------------------- Дни ------------------------- */

  currentSchedule(): Slot[] {
    const slots = buildDaySchedule(
      this.data.day,
      this.data.level,
      this.data.upgrades.mode247 > 0,
      this.data.reputation,
      this.data.interest,
      legendRankForXp(this.data.legendXp ?? 0),
    );
    // v1.33: VIP-заказ сети «Провести самому» — следующий необслуженный гость дня становится VIP-заказом
    if (this.data.branches?.vip?.manual && slots.length > 0) {
      const idx = Math.min(slots.length - 1, Math.max(0, this.data.daySlot));
      const s = slots[idx];
      if (s) {
        s.vip = true;
        s.vipOrder = true;
      }
    }
    return slots;
  }

  /** Начислить интерес клиентов (0..100) и вернуть новое значение. */
  addInterest(n: number): number {
    if (!Number.isFinite(n) || n === 0) return this.data.interest;
    this.data.interest = Math.min(INTEREST_MAX, Math.max(0, Math.round(this.data.interest + n)));
    this.requestSave();
    return this.data.interest;
  }

  /** Обновляет репутацию салона по звёздам за заказ (скользящее среднее; weight — вес визита). */
  updateReputation(stars: number, weight = 1): number {
    const r = this.data.reputation;
    const k = Math.min(0.9, 0.22 * Math.max(0.1, weight));
    this.data.reputation = Math.min(5, Math.max(0, r + (stars - r) * k));
    this.requestSave();
    return this.data.reputation;
  }

  dayEndMinute(): number {
    // Смена 24/7 длится до 00:05, обычный день закрывается в 22:00.
    return this.data.upgrades.mode247 > 0 ? 24 * 60 + 5 : 22 * 60;
  }

  /** Начать новый день: сброс дневной статистики и генерация заданий. */
  startNewDay(): void {
    this.data.day += 1;
    // интерес клиентов без внимания постепенно возвращается к уровню репутации
    this.data.interest = decayInterest(this.data.interest, this.data.reputation);
    this.data.servedToday = 0;
    this.data.dayCoins = 0;
    this.data.dayStars = 0;
    this.data.dayBestStars = 0;
    this.data.daySlot = 0;
    this.data.dayClock = OPEN_MINUTE;
    this.data.dayEnded = false;
    this.data.dayPanics = 0;
    this.data.dayCounted = this.data.day;
    this.data.stats.daysPlayed += 1;
    this.data.questsDay = this.data.day;
    this.data.quests = generateDailyQuests(this.data.day, this.data.level);
    this.ensureWeekGoals();
    this.requestSave();
  }

  /**
   * Подготовка текущего дня при входе в игру.
   * С v1.20 прогресс смены (обслуженные клиенты, выручка, задания) сохраняется между запусками:
   * игрок может закрыть игру посреди дня и продолжить с того же места.
   */
  prepareDay(): void {
    const d = this.data;
    if (d.questsDay !== d.day || d.quests.length === 0) {
      d.questsDay = d.day;
      d.quests = generateDailyQuests(d.day, d.level);
    }
    if (d.dayCounted !== d.day) {
      d.dayCounted = d.day;
      d.stats.daysPlayed += 1;
    }
    this.ensureWeekGoals();
    this.requestSave();
  }

  /** Запомнить позицию в смене (v1.20): сколько клиентов уже обслужено, время дня и паники за день. */
  saveDayProgress(slot: number, clockMinute: number, panics = this.data.dayPanics): void {
    const d = this.data;
    const s = Math.min(16, Math.max(0, Math.round(slot)));
    const c = Math.min(24 * 60 + 5, Math.max(OPEN_MINUTE, Math.round(clockMinute)));
    const p = Math.max(0, Math.round(panics));
    if (d.daySlot === s && d.dayClock === c && d.dayPanics === p) return;
    d.daySlot = s;
    d.dayClock = c;
    d.dayPanics = p;
    this.requestSave();
  }

  /**
   * Отметить, что смена завершена (итоги дня показаны). true — если завершаем впервые:
   * бонус за идеальный день и статистика начисляются один раз, даже если игрок перезагрузит страницу на итогах.
   */
  markDayEnded(): boolean {
    if (this.data.dayEnded) return false;
    this.data.dayEnded = true;
    this.requestSave();
    return true;
  }

  openMinute(): number {
    return OPEN_MINUTE;
  }

  resetAll(): void {
    const muted = this.data.muted;
    const musicVolume = this.data.musicVolume;
    const sfxVolume = this.data.sfxVolume;
    this.data = createDefaultSave(muted);
    this.data.musicVolume = musicVolume;
    this.data.sfxVolume = sfxVolume;
    this.requestSave();
  }
}

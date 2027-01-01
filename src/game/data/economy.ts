/**
 * Экономика возвращения и рекламы:
 *  - ежедневный подарок со «стриком» (7 дней подряд);
 *  - пассивный доход помощников, пока игрока нет (режим 24/7 усиливает его);
 *  - размещения Rewarded-рекламы (подключены к PlatformHooks.showRewarded).
 */
import type { SaveData } from '../systems/Save';
import { EMPLOYEE_BY_ID } from './decor';
import { i18n } from '../i18n';

/* ============================ Ежедневный подарок ============================ */

export const DAILY_GIFT_REWARDS = [25, 35, 50, 70, 95, 125, 170];

/** Локальная дата в формате YYYY-MM-DD (для «сегодня/вчера»). */
export function dateKey(ts: number = Date.now()): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Сколько календарных дней прошло между двумя ключами дат (b − a). */
export function daysBetweenKeys(a: string, b: string): number {
  const pa = a.split('-').map(Number);
  const pb = b.split('-').map(Number);
  if (pa.length !== 3 || pb.length !== 3 || pa.some(Number.isNaN) || pb.some(Number.isNaN)) return 999;
  const ta = Date.UTC(pa[0], pa[1] - 1, pa[2]);
  const tb = Date.UTC(pb[0], pb[1] - 1, pb[2]);
  return Math.round((tb - ta) / 86400000);
}

export interface DailyGiftInfo {
  available: boolean;
  /** День серии 1..7, который будет выдан при получении. */
  streakDay: number;
  reward: number;
  /** Уже полученный сегодня подарок (для подписи). */
  claimedToday: boolean;
  streak: number;
}

export function dailyGiftInfo(data: SaveData, now: number = Date.now()): DailyGiftInfo {
  const today = dateKey(now);
  const g = data.dailyGift;
  if (g.lastKey === today) {
    const streakDay = Math.min(7, Math.max(1, g.streak));
    return { available: false, streakDay, reward: DAILY_GIFT_REWARDS[streakDay - 1], claimedToday: true, streak: g.streak };
  }
  const diff = g.lastKey ? daysBetweenKeys(g.lastKey, today) : 999;
  const nextStreak = diff === 1 ? Math.min(7, g.streak + 1) : 1;
  const streakDay = ((nextStreak - 1) % 7) + 1;
  return { available: true, streakDay, reward: DAILY_GIFT_REWARDS[streakDay - 1], claimedToday: false, streak: nextStreak };
}

/** Применяет получение ежедневного подарка к сейву; возвращает награду. */
export function applyDailyGift(data: SaveData, now: number = Date.now()): number {
  const info = dailyGiftInfo(data, now);
  if (!info.available) return 0;
  data.dailyGift = { lastKey: dateKey(now), streak: info.streak };
  data.coins += info.reward;
  data.stats.totalCoins += info.reward;
  return info.reward;
}

/* ============================ Пассивный доход помощников ============================ */

export const OFFLINE_MIN_HOURS = 0.25; // меньше 15 минут — не показываем «С возвращением»
/**
 * v1.32: баланс пассивного дохода. Раньше было 4 ч (24/7 — 8 ч, +2 ч за помощницу 3 ур.)'
 * и ставка ×1,5 — к середине игры «зайти раз в день» приносило больше, чем активная смена,
 * и активная игра обесценивалась. Теперь пассив — приятная добавка (примерно 25–50% дневного
 * дохода): 2 ч базово, 24/7 — 4 ч, помощница 3 ур. — ещё +1 ч, без множителя ×1,5.
 */
export const OFFLINE_BASE_CAP_HOURS = 2;
/** Множитель ставки пассивного дохода (v1.32: 1.0 — ставка ровно как в описании улучшений). */
export const OFFLINE_RATE_MULT = 1.0;

export interface OfflineInfo {
  coins: number;
  hours: number;
  capHours: number;
  /** Монет в час. */
  rate: number;
  capped: boolean;
  hasStaff: boolean;
  mode247: boolean;
}

/**
 * Доход, накопленный салоном, пока игрока не было.
 * Работает, только если нанят помощник (масштабируется от его уровня) или куплен режим 24/7.
 * Режим 24/7 поднимает лимит накопления (2 ч → 4 ч), помощник 3 ур. — ещё +1 ч.
 */
export function computeOfflineIncome(data: SaveData, now: number, rewardMult: number): OfflineInfo {
  const staff = data.upgrades.staff;
  const mode247 = data.upgrades.mode247 > 0;
  // сотрудники «Обустройства салона» (наёмные работники на рабочие места) тоже приносят доход
  let empRate = 0;
  for (const id of data.employees ?? []) {
    const e = EMPLOYEE_BY_ID[id];
    if (e) empRate += e.rate;
  }
  const hasStaff = staff > 0 || empRate > 0;
  const rateBase = staff * 15 + empRate + (mode247 ? 25 : 0);
  const rate = rateBase * rewardMult * OFFLINE_RATE_MULT;
  const capHours = OFFLINE_BASE_CAP_HOURS + (mode247 ? 2 : 0) + (staff >= 3 ? 1 : 0);
  const last = data.lastSeen || 0;
  if (!hasStaff && !mode247) return { coins: 0, hours: 0, capHours, rate, capped: false, hasStaff, mode247 };
  if (last <= 0 || now <= last) return { coins: 0, hours: 0, capHours, rate, capped: false, hasStaff, mode247 };
  const rawHours = (now - last) / 3600000;
  if (rawHours < OFFLINE_MIN_HOURS) return { coins: 0, hours: rawHours, capHours, rate, capped: false, hasStaff, mode247 };
  const hours = Math.min(rawHours, capHours);
  const coins = Math.floor(rate * hours);
  return { coins, hours, capHours, rate, capped: rawHours > capHours, hasStaff, mode247 };
}

/* ============================ Реклама (Rewarded) ============================ */

/** Идентификаторы размещений для площадок (Яндекс Игры / VK). */
export const AD_PLACEMENTS = {
  /** Экран награды за клиента: ×2 монеты. */
  resultX2: 'result_x2',
  /** Возвращение в игру: ×2 пассивный доход. */
  offlineX2: 'offline_x2',
  /** Магазин: бесплатные монеты (3 раза в день). */
  extraCoins: 'extra_coins',
  /** Итоги дня: дополнительный бонус. */
  dayBonus: 'day_bonus',
  /** Лавка: подарочный набор средств, лакомств, игрушек и украшений (1 раз в день). */
  itemBundle: 'item_bundle',
  /** Мини-игра «Блоки»: продолжить партию после поражения (1 раз за партию). */
  minigameRevive: 'minigame_revive',
  /** Игровой уголок: +1 лапка энергии (не больше 4 раз в день). */
  minigameEnergy: 'minigame_energy',
  /** Мини-игры (v1.24): подсказка, когда бесплатные на партию кончились (+2 подсказки, одна сразу тратится). */
  minigameHint: 'minigame_hint',
} as const;

export type AdPlacementId = (typeof AD_PLACEMENTS)[keyof typeof AD_PLACEMENTS];

export const AD_EXTRA_COINS = 50;
export const AD_EXTRA_COINS_PER_DAY = 3;

/** Бонус к итогам дня за просмотр рекламы. */
export function dayAdBonus(dayCoins: number): number {
  return Math.max(40, Math.round(dayCoins * 0.4));
}

/* ============================ Набор мастера (VK Votes) ============================ */

/**
 * Необязательный виртуальный набор за голоса VK (VKWebAppShowOrderBox, товар `groomer_kit`).
 * Доступен только в VK Mini Apps; покупатель получает монеты и расходные товары.
 * Цена задаётся в панели управления приложением VK (в игре не показывается).
 */
export const VK_KIT = {
  id: 'groomer_kit',
  name: i18n('Набор мастера'),
  desc: i18n('Монеты и запас товаров для идеального визита'),
  coins: 250,
  items: {
    care_balm: 3,
    treat_biscuit: 3,
    bow_pink: 2,
  } as Record<string, number>,
  note: i18n('Покупка за голоса VK (VK Votes) — необязательна и ни на что не влияет: всё в игре можно получить бесплатно.'),
};

import type { UpgradeId } from '../types';
import { i18n } from '../i18n';

/**
 * Порог опыта для каждого уровня салона (уровни 1..9).
 * v1.28: первые уровни приходят быстрее (2 ур. — уже после второго гостя, 3 ур. — в первый день),
 * чтобы новичок видел прогресс и открытие новых разделов в первой же сессии.
 */
export const XP_THRESHOLDS = [0, 80, 200, 400, 700, 1100, 1600, 2300, 3200];

export const MAX_LEVEL = XP_THRESHOLDS.length;

/**
 * «Бесконечный хвост» (v1.31): после потолка уровней (9) опыт копит ранги легенды.
 * Ранг растёт без потолка и не сбрасывает прогресс — даёт бейдж в лидербордах,
 * ускоренное появление редких гостей и шаги к «развитию сети» (см. data/achievements.ts).
 */
export const LEGEND_XP_STEP = 500;

/** Ранг легенды по накопленному опыту (1 — сразу после 9 уровня). */
export function legendRankForXp(legendXp: number): number {
  return 1 + Math.floor(Math.max(0, legendXp) / LEGEND_XP_STEP);
}

/** Прогресс до следующего ранга легенды. */
export function legendProgress(legendXp: number): { rank: number; current: number; need: number; ratio: number } {
  const xp = Math.max(0, legendXp);
  const rank = legendRankForXp(xp);
  const current = xp % LEGEND_XP_STEP;
  return { rank, current, need: LEGEND_XP_STEP, ratio: current / LEGEND_XP_STEP };
}

/** Подпись ранга для лидербордов и карточек. */
export function legendTitle(rank: number): string {
  return i18n('Легенда · ранг {0}', [rank]);
}

export function levelForXp(xp: number): number {
  let level = 1;
  for (let i = 0; i < XP_THRESHOLDS.length; i++) {
    if (xp >= XP_THRESHOLDS[i]) level = i + 1;
  }
  return Math.min(level, MAX_LEVEL);
}

export function levelProgress(xp: number): { level: number; current: number; need: number; ratio: number } {
  const level = levelForXp(xp);
  const start = XP_THRESHOLDS[level - 1];
  const next = level < MAX_LEVEL ? XP_THRESHOLDS[level] : start;
  const need = Math.max(1, next - start);
  const current = Math.min(need, xp - start);
  return { level, current, need, ratio: level < MAX_LEVEL ? current / need : 1 };
}

/** Что открывается на уровне (для поздравлений и подсказок). */
export const LEVEL_UNLOCKS: Record<number, string> = {
  2: i18n('Открыта ароматерапия и более сложные заказы'),
  3: i18n('Можно нанять помощника-грумера — он работает сам и приносит доход, пока вас нет!'),
  4: i18n('Клиенты стали щедрее: в заданиях дня больше наград'),
  5: i18n('Открыт режим 24/7 и расширение зала: больше мест для мебели и второе рабочее место!'),
  6: i18n('VIP-клиенты приносят больше опыта'),
  7: i18n('Салон гремит на весь город: +5% к доходу'),
  8: i18n('Большое расширение зала и наём сотрудников: больше рабочих мест и пассивного дохода!'),
  9: i18n('Легендарный салон! Вы — лучший грумер города'),
};

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  subtitle: string;
  icon: string;
  accent: string;
  maxLevel: number;
  /** Стоимость покупки каждого следующего уровня. */
  costs: number[];
  reqLevel: number;
  effectText: (level: number) => string;
}

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'clipper',
    name: i18n('Умная машинка'),
    subtitle: i18n('Оборудование'),
    icon: 'icon_clipper',
    accent: '#ff9aa8',
    maxLevel: 3,
    costs: [80, 160, 280],
    reqLevel: 1,
    effectText: (l) => (l <= 0 ? i18n('Скорость стрижки +15% за уровень') : i18n('Скорость стрижки +{0}%', [l * 15])),
  },
  {
    id: 'shampoo',
    name: i18n('Шампунь «Облачко»'),
    subtitle: i18n('Оборудование'),
    icon: 'icon_sponge',
    accent: '#8fd0f0',
    maxLevel: 3,
    costs: [70, 150, 250],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0 ? i18n('Мытьё быстрее на 12% и меньше стресса от воды') : i18n('Мытьё +{0}%, стресс от воды −{1}%', [l * 12, l * 12]),
  },
  {
    id: 'towel',
    name: i18n('Пушистые полотенца'),
    subtitle: i18n('Оборудование'),
    icon: 'icon_towel',
    accent: '#8fdcc4',
    maxLevel: 3,
    costs: [60, 130, 220],
    reqLevel: 1,
    effectText: (l) => (l <= 0 ? i18n('Скорость вытирания +20% за уровень') : i18n('Скорость вытирания +{0}%', [l * 20])),
  },
  {
    id: 'dryer',
    name: i18n('Тихий фен'),
    subtitle: i18n('Оборудование'),
    icon: 'icon_dryer',
    accent: '#c7b3f2',
    maxLevel: 3,
    costs: [90, 180, 300],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0 ? i18n('Фен сушит быстрее и пугает на 15% меньше за уровень') : i18n('Фен +{0}%, страх фена −{1}%', [l * 10, l * 15]),
  },
  {
    id: 'cabinet',
    name: i18n('Сушильный шкаф Pro'),
    subtitle: i18n('Оборудование'),
    icon: 'icon_cabinet',
    accent: '#f3b5d3',
    maxLevel: 3,
    costs: [100, 200, 330],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0
        ? i18n('Тихий шкаф сохнет быстрее и успокаивает питомца (+0.4/с за уровень)')
        : i18n('Шкаф +{0}%, спокойствие в шкафу +{1}/с', [l * 20, (l * 0.4).toFixed(1)]),
  },
  {
    id: 'interior',
    name: i18n('Уютный интерьер'),
    subtitle: i18n('Салон'),
    icon: 'icon_home',
    accent: '#ffcf8a',
    maxLevel: 3,
    costs: [120, 230, 380],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0 ? i18n('Декор салона, +10% дохода и −5% усталости за уровень') : i18n('+{0}% к доходу, −{1}% к спаду спокойствия', [l * 10, l * 5]),
  },
  {
    id: 'aroma',
    name: i18n('Ароматерапия'),
    subtitle: i18n('Салон'),
    icon: 'icon_leaf',
    accent: '#a9d99a',
    maxLevel: 2,
    costs: [140, 270],
    reqLevel: 2,
    effectText: (l) => (l <= 0 ? i18n('Спокойствие тает на 8% медленнее за уровень') : i18n('Спад спокойствия −{0}%', [l * 8])),
  },
  {
    id: 'staff',
    name: i18n('Помощник-грумер Таня'),
    subtitle: i18n('Персонал'),
    icon: 'icon_staff',
    accent: '#f9a8c4',
    maxLevel: 3,
    costs: [250, 450, 700],
    reqLevel: 3,
    effectText: (l) =>
      l <= 0
        ? i18n('Нанять с 3 ур.: помогает в работе и приносит 15 монет/ч за ур., пока вас нет')
        : i18n('Работа +{0}%, авто-поглаживания +{1}/с{2}', [l * 10, [0, 1.0, 1.6, 2.2][l].toFixed(1), l >= 3 ? i18n(', чаевые +5%') : '']),
  },
  {
    id: 'mode247',
    name: i18n('Режим 24/7'),
    subtitle: i18n('Особое'),
    icon: 'icon_24',
    accent: '#b7b1ef',
    maxLevel: 1,
    costs: [600],
    reqLevel: 5,
    effectText: (l) =>
      l <= 0
        ? i18n('Ночная смена 22:00–00:05 (+25% награды) и доход 24/7: лимит пассивного дохода 4 ч')
        : i18n('Режим 24/7: ночные клиенты (+25% награды) и пассивный доход до 4 часов (с помощницей 3 ур. — до 5 ч)'),
  },
];

export const UPGRADE_BY_ID: Record<UpgradeId, UpgradeDef> = UPGRADES.reduce(
  (acc, u) => {
    acc[u.id] = u;
    return acc;
  },
  {} as Record<UpgradeId, UpgradeDef>,
);

export type UpgradesMap = Record<UpgradeId, number>;

export function emptyUpgrades(): UpgradesMap {
  return {
    clipper: 0,
    shampoo: 0,
    towel: 0,
    dryer: 0,
    cabinet: 0,
    interior: 0,
    aroma: 0,
    staff: 0,
    mode247: 0,
  };
}

export function nextCost(id: UpgradeId, currentLevel: number): number | null {
  const def = UPGRADE_BY_ID[id];
  if (currentLevel >= def.maxLevel) return null;
  return def.costs[currentLevel];
}

export interface Bonuses {
  cutSpeed: number;
  washSpeed: number;
  careSpeed: number;
  waterDecay: number;
  towelSpeed: number;
  dryerSpeed: number;
  dryerFear: number;
  cabinetSpeed: number;
  cabinetCalm: number;
  rewardMult: number;
  calmDecay: number;
  staffSpeed: number;
  staffCalmRate: number;
  staffCalmThreshold: number;
  staffTip: number;
}

/** Сводные бонусы от всех апгрейдов и уровня салона. */
export function computeBonuses(u: UpgradesMap, level: number): Bonuses {
  const staff = u.staff;
  let rewardMult = 1 + 0.1 * u.interior + (staff >= 3 ? 0.05 : 0);
  if (level >= 7) rewardMult += 0.05;
  if (level >= 8) rewardMult += 0.05;
  return {
    cutSpeed: 1 + 0.15 * u.clipper,
    washSpeed: 1 + 0.12 * u.shampoo,
    careSpeed: 1 + 0.1 * u.shampoo,
    waterDecay: Math.max(0.4, 1 - 0.12 * u.shampoo),
    towelSpeed: 1 + 0.2 * u.towel,
    dryerSpeed: 1 + 0.1 * u.dryer,
    dryerFear: Math.max(0.35, 1 - 0.15 * u.dryer),
    cabinetSpeed: 1 + 0.2 * u.cabinet,
    cabinetCalm: 0.4 * u.cabinet,
    rewardMult,
    calmDecay: (1 - 0.05 * u.interior) * (1 - 0.08 * u.aroma),
    staffSpeed: 1 + 0.1 * staff,
    staffCalmRate: [0, 1.0, 1.6, 2.2][staff] ?? 0,
    staffCalmThreshold: [0, 55, 65, 75][staff] ?? 0,
    staffTip: staff >= 3 ? 0.05 : 0,
  };
}

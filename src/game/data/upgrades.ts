import type { UpgradeId } from '../types';

/** Порог опыта для каждого уровня салона (уровни 1..9). */
export const XP_THRESHOLDS = [0, 110, 300, 600, 1000, 1550, 2250, 3100, 4100];

export const MAX_LEVEL = XP_THRESHOLDS.length;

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
  2: 'Открыта ароматерапия и более сложные заказы',
  3: 'Можно нанять помощника-грумера — он работает сам и приносит доход, пока вас нет!',
  4: 'Клиенты стали щедрее: в заданиях дня больше наград',
  5: 'Открыт режим 24/7 и расширение зала: больше мест для мебели и второе рабочее место!',
  6: 'VIP-клиенты приносят больше опыта',
  7: 'Салон гремит на весь город: +5% к доходу',
  8: 'Большое расширение зала и наём сотрудников: больше рабочих мест и пассивного дохода!',
  9: 'Легендарный салон! Вы — лучший грумер города',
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
    name: 'Умная машинка',
    subtitle: 'Оборудование',
    icon: 'icon_clipper',
    accent: '#ff9aa8',
    maxLevel: 3,
    costs: [80, 160, 280],
    reqLevel: 1,
    effectText: (l) => (l <= 0 ? 'Скорость стрижки +15% за уровень' : `Скорость стрижки +${l * 15}%`),
  },
  {
    id: 'shampoo',
    name: 'Шампунь «Облачко»',
    subtitle: 'Оборудование',
    icon: 'icon_sponge',
    accent: '#8fd0f0',
    maxLevel: 3,
    costs: [70, 150, 250],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0 ? 'Мытьё быстрее на 12% и меньше стресса от воды' : `Мытьё +${l * 12}%, стресс от воды −${l * 12}%`,
  },
  {
    id: 'towel',
    name: 'Пушистые полотенца',
    subtitle: 'Оборудование',
    icon: 'icon_towel',
    accent: '#8fdcc4',
    maxLevel: 3,
    costs: [60, 130, 220],
    reqLevel: 1,
    effectText: (l) => (l <= 0 ? 'Скорость вытирания +20% за уровень' : `Скорость вытирания +${l * 20}%`),
  },
  {
    id: 'dryer',
    name: 'Тихий фен',
    subtitle: 'Оборудование',
    icon: 'icon_dryer',
    accent: '#c7b3f2',
    maxLevel: 3,
    costs: [90, 180, 300],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0 ? 'Фен сушит быстрее и пугает на 15% меньше за уровень' : `Фен +${l * 10}%, страх фена −${l * 15}%`,
  },
  {
    id: 'cabinet',
    name: 'Сушильный шкаф Pro',
    subtitle: 'Оборудование',
    icon: 'icon_cabinet',
    accent: '#f3b5d3',
    maxLevel: 3,
    costs: [100, 200, 330],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0
        ? 'Тихий шкаф сохнет быстрее и успокаивает питомца (+0.4/с за уровень)'
        : `Шкаф +${l * 20}%, спокойствие в шкафу +${(l * 0.4).toFixed(1)}/с`,
  },
  {
    id: 'interior',
    name: 'Уютный интерьер',
    subtitle: 'Салон',
    icon: 'icon_home',
    accent: '#ffcf8a',
    maxLevel: 3,
    costs: [120, 230, 380],
    reqLevel: 1,
    effectText: (l) =>
      l <= 0 ? 'Декор салона, +10% дохода и −5% усталости за уровень' : `+${l * 10}% к доходу, −${l * 5}% к спаду спокойствия`,
  },
  {
    id: 'aroma',
    name: 'Ароматерапия',
    subtitle: 'Салон',
    icon: 'icon_leaf',
    accent: '#a9d99a',
    maxLevel: 2,
    costs: [140, 270],
    reqLevel: 2,
    effectText: (l) => (l <= 0 ? 'Спокойствие тает на 8% медленнее за уровень' : `Спад спокойствия −${l * 8}%`),
  },
  {
    id: 'staff',
    name: 'Помощник-грумер Таня',
    subtitle: 'Персонал',
    icon: 'icon_staff',
    accent: '#f9a8c4',
    maxLevel: 3,
    costs: [250, 450, 700],
    reqLevel: 3,
    effectText: (l) =>
      l <= 0
        ? 'Нанять с 3 ур.: помогает в работе и приносит 15 монет/ч за ур., пока вас нет'
        : `Работа +${l * 10}%, авто-поглаживания +${[0, 1.0, 1.6, 2.2][l].toFixed(1)}/с${l >= 3 ? ', чаевые +5%' : ''}`,
  },
  {
    id: 'mode247',
    name: 'Режим 24/7',
    subtitle: 'Особое',
    icon: 'icon_24',
    accent: '#b7b1ef',
    maxLevel: 1,
    costs: [600],
    reqLevel: 5,
    effectText: (l) =>
      l <= 0
        ? 'Ночная смена 22:00–00:05 (+25% награды), доход 24/7 и лимит пассивного дохода 8 ч'
        : 'Режим 24/7: ночные клиенты и пассивный доход помощников ×1.25 (до 8 ч офлайна)',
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

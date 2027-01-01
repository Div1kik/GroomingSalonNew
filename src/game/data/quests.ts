import type { QuestState } from '../types';
import type { SaveData } from '../systems/Save';
import { i18n } from '../i18n';

export type QuestMetric =
  | 'served'
  | 'starsEarned'
  | 'petsGiven'
  | 'noPanicClients'
  | 'cabinetUses'
  | 'threeStarClients'
  | 'nailsClipped';

export interface QuestTemplate {
  id: string;
  metric: QuestMetric;
  title: (n: number) => string;
  targets: [number, number];
  rewardBase: number;
}

export const QUEST_TEMPLATES: QuestTemplate[] = [
  { id: 'serve', metric: 'served', title: (n) => i18n('Обслужи {0} питомцев', [n]), targets: [3, 4], rewardBase: 40 },
  { id: 'stars', metric: 'starsEarned', title: (n) => i18n('Собери {0} звёзд за день', [n]), targets: [6, 8], rewardBase: 50 },
  { id: 'calm', metric: 'petsGiven', title: (n) => i18n('Погладь питомцев {0} раз', [n]), targets: [10, 14], rewardBase: 30 },
  { id: 'nopanic', metric: 'noPanicClients', title: (n) => i18n('Обслужи {0} питомцев без паники', [n]), targets: [2, 3], rewardBase: 60 },
  { id: 'cabinet', metric: 'cabinetUses', title: (n) => i18n('Используй сушильный шкаф {0} раза', [n]), targets: [2, 2], rewardBase: 35 },
  { id: 'three', metric: 'threeStarClients', title: (n) => i18n('Получи {0}× три звезды за клиента', [n]), targets: [1, 2], rewardBase: 45 },
  { id: 'nails', metric: 'nailsClipped', title: (n) => i18n('Подстриги коготки {0} раз', [n]), targets: [4, 6], rewardBase: 35 },
];

export const QUEST_BY_ID: Record<string, QuestTemplate> = QUEST_TEMPLATES.reduce(
  (acc, q) => {
    acc[q.id] = q;
    return acc;
  },
  {} as Record<string, QuestTemplate>,
);

/**
 * Название задания на текущем языке (v1.23): собирается по шаблону и цели,
 * чтобы после смены языка сохранённые задания не оставались на прежнем языке.
 */
export function questTitle(q: QuestState): string {
  const tpl = QUEST_BY_ID[q.templateId];
  return tpl ? tpl.title(q.target) : q.title;
}

/** Детерминированный ГПСЧ (mulberry32) — чтобы задания дня были одинаковыми после перезагрузки. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Три ежедневных задания, зависят от номера дня и уровня салона. */
export function generateDailyQuests(day: number, level: number): QuestState[] {
  const rnd = seededRandom(day * 7919 + 17);
  const tier = level >= 4 ? 1 : 0;
  const picked: string[] = ['serve'];
  if (day === 1) {
    picked.push('calm', 'stars');
  } else {
    const pool = QUEST_TEMPLATES.map((q) => q.id).filter((id) => id !== 'serve' && !(id === 'cabinet' && day < 2));
    while (picked.length < 3 && pool.length > 0) {
      const idx = Math.floor(rnd() * pool.length);
      picked.push(pool.splice(idx, 1)[0]);
    }
  }
  return picked.map((id) => {
    const tpl = QUEST_BY_ID[id];
    const target = tpl.targets[tier];
    const reward = tpl.rewardBase + Math.min(40, (level - 1) * 5);
    return { templateId: id, title: tpl.title(target), target, progress: 0, reward, claimed: false };
  });
}

/* =========================================================================
 *  Недельные заказы (v1.21): три крупные цели на игровую неделю (7 дней).
 *  Повторяемая цель для D30+: прогресс идёт по тем же метрикам, что и у заданий дня.
 * ========================================================================= */

/** Цели недельных заказов [обычный уровень, уровень 4+]. */
export const WEEKLY_TARGETS: Record<string, [number, number]> = {
  serve: [14, 18],
  stars: [30, 42],
  calm: [55, 75],
  nopanic: [10, 14],
  cabinet: [8, 10],
  three: [6, 9],
  nails: [20, 28],
};

/** Номер игровой недели (день 1–7 — неделя 1, 8–14 — неделя 2, …). */
export function weekOfDay(day: number): number {
  return Math.floor((Math.max(1, Math.round(day)) - 1) / 7) + 1;
}

/** Три недельных заказа, детерминированы номером недели и уровнем салона. */
export function generateWeeklyGoals(week: number, level: number): QuestState[] {
  const rnd = seededRandom(week * 104729 + 91);
  const tier = level >= 4 ? 1 : 0;
  const picked: string[] = ['serve'];
  const pool = QUEST_TEMPLATES.map((q) => q.id).filter((id) => id !== 'serve' && !(id === 'cabinet' && week < 2));
  while (picked.length < 3 && pool.length > 0) {
    const idx = Math.floor(rnd() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked.map((id) => {
    const tpl = QUEST_BY_ID[id];
    const target = WEEKLY_TARGETS[id]?.[tier] ?? tpl.targets[tier] * 5;
    const reward = tpl.rewardBase * 4 + Math.min(80, (level - 1) * 8);
    return { templateId: id, title: tpl.title(target), target, progress: 0, reward, claimed: false };
  });
}

/**
 * v1.31: гуманный утешительный бонус за неполную неделю.
 * Вызывается при смене игровой недели: выполненные, но не забранные заказы
 * засчитываются полностью, а за недоделанные начисляется 20% награды пропорционально
 * прогрессу (утешительный приз) — прогресс не сгорает впустую.
 */
export function weeklyConsolation(goals: QuestState[]): { coins: number; items: Record<string, number> } {
  let coins = 0;
  const items: Record<string, number> = {};
  let partial = 0;
  for (const q of goals) {
    if (q.claimed) continue;
    const ratio = Math.max(0, Math.min(1, q.progress / Math.max(1, q.target)));
    if (ratio <= 0) continue;
    if (ratio >= 1) {
      coins += q.reward;
    } else {
      const part = Math.floor(q.reward * 0.2 * ratio);
      coins += part;
      if (part > 0) partial += 1;
    }
  }
  // + небольшой запас средств ухода, если неделя шла, но до конца не дотянули
  if (partial > 0 || coins > 0) {
    items.care_balm = Math.min(3, Math.max(1, Math.ceil(partial / 2)));
  }
  return { coins, items };
}

export interface GoalDef {
  id: string;
  title: string;
  desc: string;
  reward: number;
  progress: (s: SaveData) => { value: number; target: number };
}

export const GOALS: GoalDef[] = [
  {
    id: 'level3',
    title: i18n('Растущий салон'),
    desc: i18n('Достигни 3 уровня салона'),
    reward: 100,
    progress: (s) => ({ value: s.level, target: 3 }),
  },
  {
    id: 'staff',
    title: i18n('Команда мечты'),
    desc: i18n('Найми помощника-грумера Таню'),
    reward: 120,
    progress: (s) => ({ value: s.upgrades.staff > 0 ? 1 : 0, target: 1 }),
  },
  {
    id: 'pets10',
    title: i18n('Лапки в надёжных руках'),
    desc: i18n('Обслужи 10 питомцев'),
    reward: 80,
    progress: (s) => ({ value: s.stats.totalPets, target: 10 }),
  },
  {
    id: 'level5',
    title: i18n('Звёздный грумер'),
    desc: i18n('Достигни 5 уровня салона'),
    reward: 180,
    progress: (s) => ({ value: s.level, target: 5 }),
  },
  {
    id: 'perfect3',
    title: i18n('Идеальный день'),
    desc: i18n('Получи 3 звезды за 3 клиентов'),
    reward: 100,
    progress: (s) => ({ value: s.stats.threeStarClients, target: 3 }),
  },
  {
    id: 'mode247',
    title: i18n('Салон не спит'),
    desc: i18n('Открой режим 24/7'),
    reward: 250,
    progress: (s) => ({ value: s.upgrades.mode247 > 0 ? 1 : 0, target: 1 }),
  },
  {
    id: 'pets25',
    title: i18n('Лучший салон района'),
    desc: i18n('Обслужи 25 питомцев'),
    reward: 160,
    progress: (s) => ({ value: s.stats.totalPets, target: 25 }),
  },
  {
    id: 'upgrades3',
    title: i18n('Мастер апгрейдов'),
    desc: i18n('Купи 3 улучшения'),
    reward: 80,
    progress: (s) => ({
      value: Object.values(s.upgrades).reduce((a, b) => a + b, 0),
      target: 3,
    }),
  },
];

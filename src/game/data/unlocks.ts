import { i18n } from '../i18n';

/**
 * Постепенное открытие систем салона (v1.27).
 *
 * Первые визиты знакомят игрока с игрой по одному блоку за раз, а закрытые кнопки
 * остаются на экране (приглушёнными) и показывают горизонт: «Откроется на 2-й день
 * или на 2 уровне» — так новичок не тонет в восьми окнах сразу и видит, что впереди
 * есть рост. Условие открытия — день ИЛИ уровень, что наступит раньше.
 * Старые сохранения с прогрессом получают всё открытым сразу (см. sanitizeSave).
 */
export type UnlockId = 'reno' | 'quests' | 'games' | 'upgrades' | 'decor';

export interface UnlockDef {
  id: UnlockId;
  /** С какого игрового дня открывается система. */
  day: number;
  /** С какого уровня открывается система. */
  level: number;
  /** Иконка для тоста и подсказки. */
  icon: string;
}

export type UnlockState = Record<UnlockId, boolean>;

export const UNLOCK_IDS: UnlockId[] = ['reno', 'quests', 'games', 'upgrades', 'decor'];

export const UNLOCK_DEFS: Record<UnlockId, UnlockDef> = {
  reno: { id: 'reno', day: 2, level: 2, icon: 'icon_roller' },
  quests: { id: 'quests', day: 3, level: 3, icon: 'icon_quest' },
  games: { id: 'games', day: 4, level: 4, icon: 'icon_games' },
  upgrades: { id: 'upgrades', day: 5, level: 5, icon: 'icon_shop' },
  decor: { id: 'decor', day: 5, level: 5, icon: 'icon_roller' },
};

export function defaultUnlocks(): UnlockState {
  return { reno: false, quests: false, games: false, upgrades: false, decor: false };
}

/** Выполнено ли условие открытия системы (день или уровень). */
export function unlockMet(id: UnlockId, day: number, level: number): boolean {
  const d = UNLOCK_DEFS[id];
  return day >= d.day || level >= d.level;
}

/** Локализованный заголовок системы для тоста «Открылось: …». */
export function unlockTitle(id: UnlockId): string {
  switch (id) {
    case 'reno':
      return i18n('Ремонт и гости');
    case 'quests':
      return i18n('Задания');
    case 'games':
      return i18n('Игровой уголок');
    case 'upgrades':
      return i18n('Улучшения');
    case 'decor':
      return i18n('Обустройство салона');
  }
}

/** Текст для закрытой кнопки: «Откроется на 2-й день или на 2 уровне». */
export function unlockRequirementText(id: UnlockId): string {
  const d = UNLOCK_DEFS[id];
  return i18n('Откроется на {0}-й день или на {1} уровне', [d.day, d.level]);
}

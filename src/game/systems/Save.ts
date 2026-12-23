import type { QuestState, UpgradeId } from '../types';
import { emptyUpgrades, levelForXp, UPGRADE_BY_ID, computeBonuses, type Bonuses } from '../data/upgrades';
import { generateDailyQuests, GOALS, QUEST_BY_ID, type GoalDef, type QuestMetric } from '../data/quests';
import { OPEN_MINUTE, buildDaySchedule, type Slot } from '../data/schedule';
import type { StorageAdapter } from './Storage';

export const SAVE_VERSION = 1;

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
  questsDay: number;
  quests: QuestState[];
  claimedGoals: string[];
  upgrades: Record<UpgradeId, number>;
  tutorialSeen: boolean;
  muted: boolean;
  /** Громкость музыки и эмбиента, 0..1. */
  musicVolume: number;
  /** Громкость эффектов и голосов питомцев, 0..1. */
  sfxVolume: number;
  flags: { dryChoiceSeen: boolean; calmTipSeen: boolean };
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
    questsDay: 1,
    quests: generateDailyQuests(1, 1),
    claimedGoals: [],
    upgrades: emptyUpgrades(),
    tutorialSeen: false,
    muted,
    musicVolume: 0.7,
    sfxVolume: 0.8,
    flags: { dryChoiceSeen: false, calmTipSeen: false },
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
    questsDay: Math.max(1, Math.round(num(r.questsDay, 1))),
    claimedGoals: Array.isArray(r.claimedGoals) ? r.claimedGoals.filter((g): g is string => typeof g === 'string') : [],
    upgrades: { ...emptyUpgrades() },
    tutorialSeen: Boolean(r.tutorialSeen),
    muted: Boolean(r.muted),
    musicVolume: Math.min(1, Math.max(0, num(r.musicVolume, def.musicVolume))),
    sfxVolume: Math.min(1, Math.max(0, num(r.sfxVolume, def.sfxVolume))),
    flags: {
      dryChoiceSeen: Boolean((r.flags as SaveData['flags'] | undefined)?.dryChoiceSeen),
      calmTipSeen: Boolean((r.flags as SaveData['flags'] | undefined)?.calmTipSeen),
    },
    stats: { ...def.stats },
  };
  if (r.upgrades && typeof r.upgrades === 'object') {
    for (const id of Object.keys(data.upgrades) as UpgradeId[]) {
      const def2 = UPGRADE_BY_ID[id];
      const lvl = Math.round(num((r.upgrades as Record<string, unknown>)[id], 0));
      data.upgrades[id] = Math.min(def2.maxLevel, Math.max(0, lvl));
    }
  }
  if (r.stats && typeof r.stats === 'object') {
    for (const k of Object.keys(data.stats) as Array<keyof SaveData['stats']>) {
      data.stats[k] = Math.max(0, Math.round(num((r.stats as Record<string, unknown>)[k], 0)));
    }
  }
  data.level = levelForXp(data.xp);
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
          title: typeof q.title === 'string' ? q.title : (tpl?.title(target) ?? 'Задание'),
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
  return data;
}

/** Хранилище прогресса в памяти + отложенное сохранение через адаптер площадки. */
export class GameStore {
  data: SaveData;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saving: Promise<void> = Promise.resolve();
  private dirty = false;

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
    return store;
  }

  get bonuses(): Bonuses {
    return computeBonuses(this.data.upgrades, this.data.level);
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

  /** Добавляет опыт; возвращает информацию о повышении уровня. */
  addXp(n: number): { oldLevel: number; newLevel: number; leveledUp: boolean } {
    const oldLevel = this.data.level;
    this.data.xp += Math.max(0, Math.round(n));
    this.data.level = levelForXp(this.data.xp);
    this.requestSave();
    return { oldLevel, newLevel: this.data.level, leveledUp: this.data.level > oldLevel };
  }

  /* ------------------------- Задания дня ------------------------- */

  ensureQuests(): void {
    if (this.data.questsDay !== this.data.day || this.data.quests.length === 0) {
      this.data.quests = generateDailyQuests(this.data.day, this.data.level);
      this.data.questsDay = this.data.day;
      this.requestSave();
    }
  }

  /** Продвигает ежедневные задания по метрике (served, starsEarned, petsGiven, ...). */
  questProgress(metric: QuestMetric, amount = 1): void {
    let changed = false;
    for (const q of this.data.quests) {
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
    if (id === 'interior') {
      // декор обновляется в SalonScene по уровню interior
    }
    this.requestSave();
    return true;
  }

  staffHired(): boolean {
    return this.data.upgrades.staff > 0;
  }

  /* ------------------------- Дни ------------------------- */

  currentSchedule(): Slot[] {
    return buildDaySchedule(this.data.day, this.data.level, this.data.upgrades.mode247 > 0);
  }

  dayEndMinute(): number {
    // Смена 24/7 длится до 00:05, обычный день закрывается в 22:00.
    return this.data.upgrades.mode247 > 0 ? 24 * 60 + 5 : 22 * 60;
  }

  /** Начать новый день: сброс дневной статистики и генерация заданий. */
  startNewDay(): void {
    this.data.day += 1;
    this.data.servedToday = 0;
    this.data.dayCoins = 0;
    this.data.dayStars = 0;
    this.data.dayBestStars = 0;
    this.data.questsDay = this.data.day;
    this.data.quests = generateDailyQuests(this.data.day, this.data.level);
    this.requestSave();
  }

  /** Подготовка текущего дня при входе в игру. */
  prepareDay(): void {
    this.data.servedToday = 0;
    this.data.dayCoins = 0;
    this.data.dayStars = 0;
    this.data.dayBestStars = 0;
    this.data.stats.daysPlayed += 1;
    this.data.questsDay = this.data.day;
    this.data.quests = generateDailyQuests(this.data.day, this.data.level);
    this.requestSave();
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

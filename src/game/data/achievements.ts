/**
 * Система достижений со ступенями (v1.31): бронза / серебро / золото.
 *
 * В отличие от трофеев коллекции (data/renovation.ts — одноразовые вехи), достижения
 * покрывают всю дугу прогресса и дают цели после потолка уровней: ручной и элитный
 * груминг, команда и доход «24/7 по кнопке», мини-игры, редкие/VIP-гости, салон и
 * ранги легенды. У каждого достижения три ступени с видимым прогрессом; открытые
 * ступени начисляют монеты автоматически (store.ensureAchievements()).
 */
import type { SaveData } from '../systems/Save';
import { MAX_LEVEL, legendRankForXp } from './upgrades';
import { OPENABLE_DISTRICTS, branchCount, branchIncomePerHour, networkLevel } from './branches';
import { i18n } from '../i18n';

export type AchievementCategory = 'grooming' | 'staff' | 'games' | 'guests' | 'salon' | 'network';

export interface AchievementCategoryDef {
  id: AchievementCategory;
  title: string;
}

export const ACH_CATEGORIES: AchievementCategoryDef[] = [
  { id: 'grooming', title: i18n('Груминг') },
  { id: 'staff', title: i18n('Команда') },
  { id: 'games', title: i18n('Мини-игры') },
  { id: 'guests', title: i18n('Гости') },
  { id: 'salon', title: i18n('Салон') },
  { id: 'network', title: i18n('Сеть') },
];

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  title: string;
  desc: string;
  icon: string;
  /** Пороги ступеней: [бронза, серебро, золото]. */
  tiers: [number, number, number];
  /** Награда монетами за каждую ступень: [бронза, серебро, золото]. */
  rewards: [number, number, number];
  /** Текущее значение прогресса из сейва. */
  progress: (d: SaveData) => number;
}

/** Ранг легенды для прогресса: до 9 уровня считается 0 (ранги ещё не открыты). */
export function legendRankValue(d: SaveData): number {
  return d.level >= MAX_LEVEL ? legendRankForXp(d.legendXp ?? 0) : 0;
}

/** Число очков команды: уровень помощницы Тани + нанятые мастера (каждый по 2). */
export function staffPoints(d: SaveData): number {
  return (d.upgrades?.staff ?? 0) + (d.employees?.length ?? 0) * 2;
}

/** Лучший результат среди всех мини-игр. */
export function bestMinigameScore(d: SaveData): number {
  const m = d.minigames;
  return Math.max(m?.bestMatch3 ?? 0, m?.bestTetris ?? 0, m?.bestPuzzle ?? 0);
}

/** «Уют салона»: уровни ремонта зон + купленная мебель. */
export function salonBeauty(d: SaveData): number {
  const reno = Object.values(d.reno ?? {}).reduce((a, b) => a + (b || 0), 0);
  return reno + (d.decor?.owned?.length ?? 0);
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // ---------- груминг ----------
  {
    id: 'groom_pets',
    category: 'grooming',
    title: i18n('Лапки в надёжных руках'),
    desc: i18n('Обслуживайте питомцев — каждая пара лапок в надёжных руках'),
    icon: 'icon_paw',
    tiers: [5, 40, 150],
    rewards: [30, 90, 200],
    progress: (d) => d.stats.totalPets,
  },
  {
    id: 'groom_three',
    category: 'grooming',
    title: i18n('Мастер трёх звёзд'),
    desc: i18n('Получайте 3★ за заказы — идеальный визит без единой паники'),
    icon: 'icon_star',
    tiers: [1, 20, 75],
    rewards: [30, 100, 220],
    progress: (d) => d.stats.threeStarClients,
  },
  {
    id: 'groom_care',
    category: 'grooming',
    title: i18n('Тонкая работа'),
    desc: i18n('Выполняйте процедуры ухода: глазки, коготки, ножницы, средства'),
    icon: 'icon_sparkle',
    tiers: [10, 80, 300],
    rewards: [30, 90, 200],
    progress: (d) => d.stats.careSteps,
  },
  {
    id: 'groom_perfect',
    category: 'grooming',
    title: i18n('Идеальная смена'),
    desc: i18n('Проводите идеальные дни — 3+ клиента и ни одной паники'),
    icon: 'icon_heart',
    tiers: [1, 10, 40],
    rewards: [40, 110, 240],
    progress: (d) => d.stats.perfectDays,
  },
  {
    id: 'groom_elite',
    category: 'grooming',
    title: i18n('Элитный мастер'),
    desc: i18n('Обслуживайте эксклюзивных клиентов на 3★ без паник'),
    icon: 'icon_scissors',
    tiers: [1, 3, 12],
    rewards: [40, 120, 260],
    progress: (d) => d.stats.exoticPerfect,
  },
  // ---------- команда ----------
  {
    id: 'staff_team',
    category: 'staff',
    title: i18n('Дружная команда'),
    desc: i18n('Растите и обучайте персонал: уровень помощницы Тани и нанятые мастера'),
    icon: 'icon_staff',
    tiers: [1, 3, 5],
    rewards: [40, 110, 240],
    progress: (d) => staffPoints(d),
  },
  {
    id: 'staff_night',
    category: 'staff',
    title: i18n('Ночная смена 24/7'),
    desc: i18n('Забирайте доход, накопленный в ваше отсутствие, по кнопке'),
    icon: 'icon_24',
    tiers: [1, 10, 40],
    rewards: [30, 100, 220],
    progress: (d) => d.stats.offlineClaims ?? 0,
  },
  // ---------- мини-игры ----------
  {
    id: 'mg_rounds',
    category: 'games',
    title: i18n('Игротека'),
    desc: i18n('Играйте в «Три в ряд», «Блоки» и «Пазл» в свободную минутку'),
    icon: 'icon_games',
    tiers: [5, 25, 100],
    rewards: [30, 90, 200],
    progress: (d) => d.minigames?.totalWins ?? 0,
  },
  {
    id: 'mg_record',
    category: 'games',
    title: i18n('Рекордсмен уголка'),
    desc: i18n('Бейте личные рекорды в мини-играх'),
    icon: 'icon_trophy',
    tiers: [300, 1500, 4000],
    rewards: [40, 120, 260],
    progress: (d) => bestMinigameScore(d),
  },
  // ---------- гости ----------
  {
    id: 'guest_meet',
    category: 'guests',
    title: i18n('Книга знакомств'),
    desc: i18n('Знакомьтесь с новыми клиентами салона'),
    icon: 'icon_friends',
    tiers: [5, 20, 50],
    rewards: [30, 90, 200],
    progress: (d) => d.metClients.length,
  },
  {
    id: 'guest_breed',
    category: 'guests',
    title: i18n('Знаток пород'),
    desc: i18n('Пополняйте альбом пород — разные питомцы заглядывают в салон'),
    icon: 'icon_heart',
    tiers: [5, 12, 25],
    rewards: [30, 90, 200],
    progress: (d) => (d.metBreeds ?? []).length,
  },
  {
    id: 'guest_vip',
    category: 'guests',
    title: i18n('Почётный гость'),
    desc: i18n('Обслуживайте VIP-клиентов — они приходят с пожеланиями и щедры'),
    icon: 'icon_trophy',
    tiers: [1, 10, 30],
    rewards: [40, 110, 240],
    progress: (d) => d.stats.vipServed ?? 0,
  },
  // ---------- салон и легенда ----------
  {
    id: 'salon_level',
    category: 'salon',
    title: i18n('Растущий салон'),
    desc: i18n('Повышайте уровень салона'),
    icon: 'icon_arrow',
    tiers: [3, 6, MAX_LEVEL],
    rewards: [40, 110, 260],
    progress: (d) => d.level,
  },
  {
    id: 'salon_beauty',
    category: 'salon',
    title: i18n('Уютный салон'),
    desc: i18n('Делайте ремонт зон и обустраивайте зал мебелью'),
    icon: 'icon_home',
    tiers: [4, 12, 24],
    rewards: [40, 110, 240],
    progress: (d) => salonBeauty(d),
  },
  {
    id: 'salon_legend',
    category: 'salon',
    title: i18n('Легенда района'),
    desc: i18n('После 9 уровня опыт копит ранги легенды — без сброса прогресса'),
    icon: 'icon_24',
    tiers: [1, 3, 6],
    rewards: [60, 150, 320],
    progress: (d) => legendRankValue(d),
  },
  // ---------- сеть салонов (v1.33) ----------
  {
    id: 'net_points',
    category: 'network',
    title: i18n('Первая точка'),
    desc: i18n('Открывайте филиалы в «Моих филиалах» — от Тихого дворика до Золотой набережной'),
    icon: 'icon_home',
    tiers: [1, 3, 4],
    rewards: [60, 150, 320],
    progress: (d) => branchCount(d),
  },
  {
    id: 'net_build',
    category: 'network',
    title: i18n('Строитель сети'),
    desc: i18n('Повышайте уровни филиалов — уровень сети растёт от суммы уровней точек'),
    icon: 'icon_sparkle',
    tiers: [5, 15, 26],
    rewards: [60, 160, 340],
    progress: (d) => networkLevel(d),
  },
  {
    id: 'net_income',
    category: 'network',
    title: i18n('Доход сети'),
    desc: i18n('Растите доход филиалов: он копится вместе с салоном и усиливает бонус мини-игр'),
    icon: 'icon_coin',
    tiers: [100, 700, 2500],
    rewards: [60, 160, 360],
    progress: (d) => branchIncomePerHour(d),
  },
];

export const ACHIEVEMENT_BY_ID: Record<string, AchievementDef> = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Ступень достижения по значению: 0 — закрыто, 1 — бронза, 2 — серебро, 3 — золото. */
export function achievementTier(def: AchievementDef, value: number): number {
  let t = 0;
  for (let i = 0; i < 3; i++) if (value >= def.tiers[i]) t = i + 1;
  return t;
}

export function tierName(tier: number): string {
  if (tier >= 3) return i18n('Золото');
  if (tier === 2) return i18n('Серебро');
  if (tier === 1) return i18n('Бронза');
  return i18n('Не открыто');
}

export function tierColor(tier: number): string {
  if (tier >= 3) return '#B0791E';
  if (tier === 2) return '#7E8AA8';
  if (tier === 1) return '#A86A3C';
  return '#A08B80';
}

/** Сколько ступеней достижения открыто в сейве (с учётом уже начисленных). */
export function storedTier(d: SaveData, id: string): number {
  return Math.max(0, Math.min(3, Math.round(d.achievements?.[id] ?? 0)));
}

/* =========================================================================
 *  «Развитие сети» (v1.31): горизонт развития после потолка — будущие районы
 *  и филиалы показываются как понятный прогресс с порогами (без мёртвых кнопок).
 * ========================================================================= */

export interface NetworkStage {
  id: string;
  title: string;
  desc: string;
  value: number;
  target: number;
  ratio: number;
  done: boolean;
  /** Текст порога: «Репутация 3.6» и т. п. */
  thresholdText: string;
}

const OPENABLE_COUNT = OPENABLE_DISTRICTS.length;

function stage(id: string, title: string, desc: string, value: number, target: number, thresholdText: string): NetworkStage {
  const v = Math.max(0, value);
  return { id, title, desc, value: v, target, ratio: Math.min(1, v / Math.max(1e-6, target)), done: v >= target - 1e-6, thresholdText };
}

/** v1.32: цель и шаг добровольного «фонда развития сети» (сток монет в эндгейме). */
export const NETWORK_FUND_GOAL = 3000;
export const NETWORK_FUND_STEP = 100;

export function networkFund(d: SaveData): number {
  return Math.max(0, Math.round(d.networkFund ?? 0));
}

/** Этапы развития сети: от «уютного салона» к будущему второму району. */
export function networkHorizon(d: SaveData): NetworkStage[] {
  const rep = d.reputation ?? 0;
  const rank = legendRankValue(d);
  const golds = ACHIEVEMENTS.filter((a) => storedTier(d, a.id) >= 3).length;
  const net = networkReadiness(d);
  return [
    stage('popular', i18n('Популярный салон'), i18n('Репутация салона 3.6 — клиенты идут чаще'), rep, 3.6, i18n('репутация {0} / {1}', [rep.toFixed(1), '3.6'])),
    stage('dream', i18n('Салон мечты'), i18n('Репутация салона 4.3 — щедрые чаевые и полный зал'), rep, 4.3, i18n('репутация {0} / {1}', [rep.toFixed(1), '4.3'])),
    stage('legend', i18n('Легенда района'), i18n('Ранг легенды 3 — опыт после 9 уровня открывает ранги'), rank, 3, i18n('ранг легенды {0} / {1}', [rank, 3])),
    // v1.33: этап «Второй район» закрыт, как только открыт первый филиал во вкладке «Мои филиалы»
    (() => {
      const opened = branchCount(d);
      if (opened > 0) {
        return {
          ...stage(
            'branch',
            i18n('Второй район'),
            i18n('Сеть открыта: филиалы работают — уровень сети растёт от суммы уровней точек, а фонд идёт в оплату новых районов'),
            6,
            6,
            i18n('филиалов {0} из {1} · уровень сети {2}', [opened, OPENABLE_COUNT, networkLevel(d)]),
          ),
          done: true,
        };
      }
      return {
        ...stage(
          'branch',
          i18n('Второй район'),
          i18n('Городская сеть: ранг легенды 6, репутация 4.3, 6 золотых достижений и фонд сети 3000 монет — фонд идёт в оплату первого филиала во вкладке «Мои филиалы»'),
          net.ratio * 6,
          6,
          i18n('ранг {0} / {1} · золотых {2} / {3} · фонд {4} / {5}', [rank, 6, golds, 6, networkFund(d), NETWORK_FUND_GOAL]),
        ),
        done: net.ready,
      };
    })(),
  ];
}

/**
 * Готовность к «городской сети»: ранг легенды 6, репутация 4.3, 6 золотых достижений
 * и «фонд развития сети» (взносы монетами). Готовность — среднее четырёх шкал.
 */
export function networkReadiness(d: SaveData): { rank: number; golds: number; fund: number; ratio: number; ready: boolean } {
  const rank = legendRankValue(d);
  const golds = ACHIEVEMENTS.filter((a) => storedTier(d, a.id) >= 3).length;
  const fund = networkFund(d);
  const rep = Math.max(0, d.reputation ?? 0);
  const a = Math.min(1, rank / 6);
  const b = Math.min(1, golds / 6);
  const c = Math.min(1, fund / NETWORK_FUND_GOAL);
  const e = Math.min(1, rep / 4.3);
  const ratio = (a + b + c + e) / 4;
  const ready = rank >= 6 && golds >= 6 && fund >= NETWORK_FUND_GOAL && rep >= 4.3;
  return { rank, golds, fund, ratio, ready };
}

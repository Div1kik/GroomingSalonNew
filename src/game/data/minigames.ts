/**
 * Мини-игры «Игрового уголка» (v1.13 → v1.19): «Три в ряд», «Блоки» (поле 9×9 из девяти
 * квадратов 3×3, фигурки перетаскивают на поле) и «Пазл» (бесконечная череда портретов).
 * Чистая игровая логика без Phaser: доска три-в-ряд, поле и фигурки «Блоков» с генератором
 * наборов, перемешивание пазла, награды и рекорды (сохраняются в сейве).
 *
 * v1.16: мини-игры стали «таймкиллерами» без коротких лимитов — партии бесконечные,
 * а рекорд (лучшие очки) растёт по-настоящему долго.
 * v1.17: в «Трёх в ряд» появились раунды с целью и запасом ходов (проигрыш → «Продолжить
 * за рекламу»), поэтому рекламное продолжение есть во всех мини-играх с поражением.
 */
import type { PetId } from '../types';
import { i18n } from '../i18n';

export type GameId = 'match3' | 'tetris' | 'puzzle';

export interface GameInfo {
  id: GameId;
  name: string;
  tag: string;
  desc: string;
  rules: string;
  /** Ключ иконки 64×64. */
  icon: string;
  /** Пастельный цвет карточки. */
  color: number;
  /** Награда в монетах за результативную партию (пока не исчерпан дневной лимит). */
  reward: number;
}

/** Сколько результативных партий в день приносят монеты (дальше — просто для удовольствия). */
export const MG_DAILY_LIMIT = 5;

/** Минимальные очки партии, с которых она считается результативной и приносит монеты. */
export const MG_PAY_MIN: Record<GameId, number> = { match3: 150, tetris: 150, puzzle: 150 };

export const GAMES_ORDER: GameId[] = ['match3', 'tetris', 'puzzle'];

export const GAME_INFO: Record<GameId, GameInfo> = {
  match3: {
    id: 'match3',
    name: i18n('Три в ряд'),
    tag: i18n('Зверята в ряд'),
    desc: i18n('Меняйте местами соседних зверят и собирайте ряды'),
    rules: i18n('Нажмите на зверька, затем на соседнего, чтобы поменять их местами. Ряды из трёх и больше лопаются и приносят очки, каскады — больше. Успейте набрать цель раунда за отведённые ходы — тогда начнётся новый раунд, а за сэкономленные ходы дадут бонус. Кончились ходы — партия окончена, но её можно продолжить за рекламу.'),
    icon: 'icon_match',
    color: 0xffd6e1,
    reward: 12,
  },
  tetris: {
    id: 'tetris',
    name: i18n('Блоки'),
    tag: i18n('Девять квадратов'),
    desc: i18n('Перетаскивайте фигурки на поле 9×9 и заполняйте ряды'),
    rules: i18n('Перетащите фигурку из зверят с подноса на поле 9×9. Полностью заполненные ряд, столбец или квадрат 3×3 исчезают и приносят очки. Партия длится, пока хотя бы одна из трёх фигурок помещается на поле.'),
    icon: 'icon_tetris',
    color: 0xcdeaff,
    reward: 12,
  },
  puzzle: {
    id: 'puzzle',
    name: i18n('Пазл'),
    tag: i18n('Портреты любимцев'),
    desc: i18n('Собирайте портреты гостей из 16 кусочков подряд'),
    rules: i18n('Выберите кусочек-пазл на подносе и нажмите на его место на картине. Собранный портрет сразу сменяется следующим, а очки копятся без конца. Нажмите «Закончить», когда захотите.'),
    icon: 'icon_puzzle',
    color: 0xe2d9fb,
    reward: 10,
  },
};

/* =========================================================================
 *  Энергия мини-игр (v1.19): «лапки». Одна партия стоит 1 лапку, запас
 *  восстанавливается со временем; лапку можно получить за рекламу или купить за монеты.
 * ========================================================================= */

/** Максимальный запас лапок. */
export const MG_ENERGY_MAX = 5;
/** Через сколько миллисекунд восстанавливается одна лапка (8 минут, полный запас — 40 минут). */
export const MG_ENERGY_REGEN_MS = 8 * 60 * 1000;
/** Сколько лапок стоит одна партия. */
export const MG_ENERGY_COST = 1;
/** Сколько раз в день можно получить лапки за рекламу. */
export const MG_ENERGY_AD_LIMIT = 4;
/** Сколько лапок даёт один рекламный ролик (v1.20: +2 вместо +1 — награда за ролик заметнее). */
export const MG_ENERGY_AD_REWARD = 2;
/** Цена одной лапки в монетах (v1.20: 20 вместо 30 — лапка выгоднее партии за 10–12 монет). */
export const MG_ENERGY_COIN_PRICE = 20;

/* =========================================================================
 *  Подсказки мини-игр (v1.24): ограниченный запас на партию, а когда он
 *  кончился — подсказка за просмотр рекламного ролика.
 * ========================================================================= */

/** Сколько бесплатных подсказок даётся на одну партию. */
export const MG_HINTS_PER_RUN = 3;
/** Сколько подсказок даёт один рекламный ролик (одна тратится сразу на показ подсказки). */
export const MG_HINT_AD_GRANT = 2;

/* =========================================================================
 *  Прогрессивный бонус за партию и экстра-цели дня/недели (v1.31)
 *  Бонус уровня — надбавка к оплате за результативную партию: растёт с уровнем
 *  салона (со 2-го) и с рангом легенды. На 1 уровне и без ранга бонуса нет —
 *  награда за партию остаётся прежней (12/12/10 монет).
 * ========================================================================= */

/** Прогрессивный бонус к награде за партию: доля от базовой награды (0.05 за уровень выше 1 + 0.03 за ранг легенды). */
export function mgLevelBonus(base: number, level: number, legendRank = 1): number {
  const pct = Math.max(0, level - 1) * 0.05 + Math.max(0, legendRank - 1) * 0.03;
  if (pct <= 0) return 0;
  return Math.round(base * Math.min(1, pct));
}

/**
 * v1.33: бонус сети к награде за партию — растёт от суммарного дохода филиалов (без вашего салона).
 * 0 монет, пока филиалов нет; +100% к базе за каждые 300 монет/ч дохода сети, не больше ×4 к базе.
 */
export function mgNetworkBonus(base: number, branchIncome: number): number {
  if (branchIncome <= 0) return 0;
  const pct = Math.min(4, branchIncome / 300);
  return Math.round(base * pct);
}

/** Сколько результативных партий нужно для экстра-цели дня. */
export function mgExtraDayTarget(level: number): number {
  return level >= 4 ? 3 : 2;
}

/** Сколько результативных партий нужно для экстра-цели недели. */
export function mgExtraWeekTarget(level: number): number {
  return level >= 4 ? 9 : 6;
}

/** Награда экстра-цели (монеты): прогрессирует с уровнем салона и рангом легенды. */
export function mgExtraReward(kind: 'day' | 'week', level: number, legendRank = 1): number {
  const base = kind === 'day' ? 25 + 5 * level : 100 + 20 * level;
  const legend = Math.max(0, legendRank - 1) * (kind === 'day' ? 5 : 20);
  return base + legend;
}

/** Сохранение мини-игр (внутри SaveData). */
export interface MinigamesSave {
  /** День, к которому относится счётчик paidWins. */
  day: number;
  /** Сколько оплачиваемых партий уже получено сегодня. */
  paidWins: number;
  /** Всего результативных партий за всё время. */
  totalWins: number;
  /** Лучшие результаты — очки за партию (чем больше, тем лучше). */
  bestMatch3: number;
  bestTetris: number;
  bestPuzzle: number;
  /** Запас «лапок» — энергия мини-игр (v1.19), 0..MG_ENERGY_MAX. */
  energy: number;
  /** Время (ms) следующего восстановления лапки; 0 — запас полон или таймер ещё не запущен. */
  nextEnergyAt: number;
  /** День, к которому относятся счётчики лапок за рекламу и монеты. */
  energyDay: number;
  /** Сколько лапок сегодня получено за рекламу. */
  energyAdUsed: number;
  /** Сколько лапок сегодня куплено за монеты. */
  energyCoinUsed: number;
}

export function defaultMinigames(): MinigamesSave {
  return {
    day: 0,
    paidWins: 0,
    totalWins: 0,
    bestMatch3: 0,
    bestTetris: 0,
    bestPuzzle: 0,
    energy: MG_ENERGY_MAX,
    nextEnergyAt: 0,
    energyDay: 0,
    energyAdUsed: 0,
    energyCoinUsed: 0,
  };
}

function toInt(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : fallback;
}

export function sanitizeMinigames(raw: unknown): MinigamesSave {
  const def = defaultMinigames();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<MinigamesSave>;
  // До v1.16 рекорд «Пазла» считался в ходах (9–25). Теперь это очки за партию (≥ 1000 за портрет),
  // поэтому старые маленькие значения сбрасываем — иначе они выглядели бы как «рекорд 9 очков».
  const oldPuzzle = toInt(r.bestPuzzle, 0);
  // Старые сейвы (до v1.19) без энергии получают полный запас лапок.
  const energy = r.energy === undefined ? MG_ENERGY_MAX : Math.min(MG_ENERGY_MAX, toInt(r.energy, MG_ENERGY_MAX));
  const nextEnergyAt = energy >= MG_ENERGY_MAX ? 0 : toInt(r.nextEnergyAt, 0);
  return {
    day: toInt(r.day, 0),
    paidWins: Math.min(MG_DAILY_LIMIT, toInt(r.paidWins, 0)),
    totalWins: toInt(r.totalWins, 0),
    bestMatch3: toInt(r.bestMatch3, 0),
    bestTetris: toInt(r.bestTetris, 0),
    bestPuzzle: oldPuzzle >= 100 ? oldPuzzle : 0,
    energy,
    nextEnergyAt,
    energyDay: toInt(r.energyDay, 0),
    energyAdUsed: Math.min(MG_ENERGY_AD_LIMIT, toInt(r.energyAdUsed, 0)),
    energyCoinUsed: toInt(r.energyCoinUsed, 0),
  };
}

/**
 * Применяет накопленное восстановление лапок (мутирует сохранение). Возвращает, сколько лапок добавилось.
 * Таймер идёт, пока запас не полон; каждая лапка — MG_ENERGY_REGEN_MS.
 */
export function mgRegenEnergy(mg: MinigamesSave, now: number): number {
  if (mg.energy >= MG_ENERGY_MAX) {
    mg.nextEnergyAt = 0;
    return 0;
  }
  if (!mg.nextEnergyAt || mg.nextEnergyAt <= 0) {
    mg.nextEnergyAt = now + MG_ENERGY_REGEN_MS;
    return 0;
  }
  let added = 0;
  while (mg.energy < MG_ENERGY_MAX && now >= mg.nextEnergyAt) {
    mg.energy += 1;
    added += 1;
    mg.nextEnergyAt += MG_ENERGY_REGEN_MS;
  }
  if (mg.energy >= MG_ENERGY_MAX) mg.nextEnergyAt = 0;
  return added;
}

/** Списать лапки за партию (мутирует сохранение). false — лапок не хватило. */
export function mgSpendEnergy(mg: MinigamesSave, now: number, n = MG_ENERGY_COST): boolean {
  mgRegenEnergy(mg, now);
  if (mg.energy < n) return false;
  mg.energy -= n;
  if (!mg.nextEnergyAt) mg.nextEnergyAt = now + MG_ENERGY_REGEN_MS;
  return true;
}

/** Добавить лапки (за рекламу или монеты; мутирует сохранение). */
export function mgAddEnergy(mg: MinigamesSave, now: number, n = 1): void {
  mgRegenEnergy(mg, now);
  mg.energy = Math.min(MG_ENERGY_MAX, mg.energy + n);
  if (mg.energy >= MG_ENERGY_MAX) mg.nextEnergyAt = 0;
  else if (!mg.nextEnergyAt) mg.nextEnergyAt = now + MG_ENERGY_REGEN_MS;
}

/** Детерминированный ГПСЧ (для воспроизводимых партий в тестах). */
export function makeRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* =========================================================================
 *  «Три в ряд» — раунды с целью: запас ходов на раунд, цель растёт, проигрыш — когда
 *  ходы кончились раньше цели. Партия тянется, пока игрок проходит раунды подряд.
 * ========================================================================= */

export const M3_COLS = 8;
export const M3_ROWS = 8;
export const M3_KINDS = 6;
/** Сколько ходов даётся на раунд (v1.24: 16 вместо 18 — каждый ход на счету). */
export const M3_ROUND_MOVES = 16;
/** Сколько ходов добавляет «Продолжить за рекламу». */
export const M3_REVIVE_MOVES = 10;
/** Очки, которые нужно набрать за раунд (в начале партии) и рост цели с каждым раундом. */
// v1.24: цель первого раунда поднята с 250 до 420 — раньше первый раунд закрывался за 4 хода,
// а вся партия (симуляция «лучшего хода» на 400 сидах) длилась 5 раундов. Теперь раунд 1 —
// разминка на ~7 ходов из 16, раунд 2 — с запасом ~1–2 хода, а третий раунд проходят
// меньше половины партий: именно там «Продолжить за рекламу» (+10 ходов) реально спасает.
const M3_GOAL_BASE = 420;
const M3_GOAL_GROWTH = 1.5;

/** Цель раунда (номер с 1): 420 → 630 → 950 → 1420 → 2130 → 3200 → 4790 → 7190 … */
export function m3RoundGoal(round: number): number {
  const r = Math.max(1, Math.floor(round));
  return Math.round((M3_GOAL_BASE * Math.pow(M3_GOAL_GROWTH, r - 1)) / 10) * 10;
}
/** Бонус за длинный ряд: 4 в ряд и 5+. */
const M3_RUN4 = 10;
const M3_RUN5 = 20;

export function m3Idx(c: number, r: number, cols = M3_COLS): number {
  return r * cols + c;
}

/** Все клетки, входящие в горизонтальные/вертикальные ряды от 3 одинаковых. */
export function m3FindMatches(b: number[], cols = M3_COLS, rows = M3_ROWS): number[] {
  const out = new Set<number>();
  for (let r = 0; r < rows; r++) {
    let run = 1;
    for (let c = 1; c <= cols; c++) {
      const same = c < cols && b[r * cols + c] === b[r * cols + c - 1];
      if (same) run++;
      else {
        if (run >= 3) for (let k = c - run; k < c; k++) out.add(r * cols + k);
        run = 1;
      }
    }
  }
  for (let c = 0; c < cols; c++) {
    let run = 1;
    for (let r = 1; r <= rows; r++) {
      const same = r < rows && b[r * cols + c] === b[(r - 1) * cols + c];
      if (same) run++;
      else {
        if (run >= 3) for (let k = r - run; k < r; k++) out.add(k * cols + c);
        run = 1;
      }
    }
  }
  return [...out].sort((a, x) => a - x);
}

/** Есть ли на доске ход: обмен двух соседних клеток даёт совпадение. */
export function m3FindHint(b: number[], cols = M3_COLS, rows = M3_ROWS): [number, number] | null {
  const t = [...b];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c + 1 < cols) {
        const j = i + 1;
        if (t[i] !== t[j]) {
          [t[i], t[j]] = [t[j], t[i]];
          if (m3FindMatches(t, cols, rows).length > 0) return [i, j];
          [t[i], t[j]] = [t[j], t[i]];
        }
      }
      if (r + 1 < rows) {
        const j = i + cols;
        if (t[i] !== t[j]) {
          [t[i], t[j]] = [t[j], t[i]];
          if (m3FindMatches(t, cols, rows).length > 0) return [i, j];
          [t[i], t[j]] = [t[j], t[i]];
        }
      }
    }
  }
  return null;
}

export function m3HasMove(b: number[], cols = M3_COLS, rows = M3_ROWS): boolean {
  return m3FindHint(b, cols, rows) !== null;
}

/** Новая доска без готовых совпадений и хотя бы с одним доступным ходом. */
export function m3MakeBoard(rand: () => number, cols = M3_COLS, rows = M3_ROWS, kinds = M3_KINDS): number[] {
  for (let attempt = 0; attempt < 60; attempt++) {
    const b: number[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let k = Math.floor(rand() * kinds) % kinds;
        for (let guard = 0; guard < 30; guard++) {
          const h = c >= 2 && b[r * cols + c - 1] === k && b[r * cols + c - 2] === k;
          const v = r >= 2 && b[(r - 1) * cols + c] === k && b[(r - 2) * cols + c] === k;
          if (!h && !v) break;
          k = (k + 1 + Math.floor(rand() * (kinds - 1))) % kinds;
        }
        b.push(k);
      }
    }
    if (m3FindMatches(b, cols, rows).length === 0 && m3HasMove(b, cols, rows)) return b;
  }
  // запасной вариант: полосатый узор без троек, гарантированно с ходами
  const b: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) b.push((c + r * 2) % kinds);
  return b;
}

/** Перемешивает цвета клеток (когда ходов не осталось): без совпадений и с ходами. */
export function m3Shuffle(b: number[], rand: () => number, cols = M3_COLS, rows = M3_ROWS): number[] {
  const kinds = [...b];
  for (let attempt = 0; attempt < 80; attempt++) {
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    if (m3FindMatches(kinds, cols, rows).length === 0 && m3HasMove(kinds, cols, rows)) return [...kinds];
  }
  return m3MakeBoard(rand, cols, rows);
}

/** Очки за один «взрыв»: 10 за клетку, ×1.5 за каждое следующее каскадное совпадение, бонус за длинный ряд. */
export function m3Score(cleared: number, chain: number): number {
  const base = Math.round(cleared * 10 * (1 + 0.5 * Math.max(0, chain - 1)));
  const bonus = cleared >= 5 ? M3_RUN5 : cleared >= 4 ? M3_RUN4 : 0;
  return base + bonus;
}

/** Сдвиг клеток вниз после удаления (работает с массивом «пустых» клеток: -1 — дырка). */
export function m3Collapse(b: number[], cols = M3_COLS, rows = M3_ROWS): void {
  for (let c = 0; c < cols; c++) {
    let write = rows - 1;
    for (let r = rows - 1; r >= 0; r--) {
      const v = b[r * cols + c];
      if (v >= 0) {
        b[write * cols + c] = v;
        if (write !== r) b[r * cols + c] = -1;
        write--;
      }
    }
    for (let r = write; r >= 0; r--) b[r * cols + c] = -1;
  }
}

/* =========================================================================
 *  «Блоки» (v1.16, вместо «Тетриса»): поле 9×9 из девяти квадратов 3×3,
 *  три фигурки на подносе. Полный ряд, столбец или квадрат 3×3 исчезает.
 * ========================================================================= */

export const BP_N = 9;
/** Сторона малого квадрата: поле 9×9 — это 3×3 квадрата по 3×3 клетки. */
export const BP_BLOCK = 3;
export const BP_KINDS = 7;
export const BP_BOARD_CELLS = BP_N * BP_N;

export interface BpShape {
  id: string;
  /** Клетки фигурки относительно левого верхнего угла. */
  cells: Array<[number, number]>;
  w: number;
  h: number;
  size: number;
  /** 1 — простая фигурка, 5 — каверзная (появляется чаще на высокой сложности). */
  difficulty: number;
}

// [id, ряды фигурки, сложность]
const BP_DEFS: Array<[string, string[], number]> = [
  ['1', ['X'], 1],
  ['2h', ['XX'], 1],
  ['2v', ['X', 'X'], 1],
  ['3h', ['XXX'], 1.5],
  ['3v', ['X', 'X', 'X'], 1.5],
  ['4h', ['XXXX'], 2.4],
  ['4v', ['X', 'X', 'X', 'X'], 2.4],
  ['5h', ['XXXXX'], 3.6],
  ['5v', ['X', 'X', 'X', 'X', 'X'], 3.6],
  ['o2', ['XX', 'XX'], 2],
  ['r23', ['XXX', 'XXX'], 3],
  ['r32', ['XX', 'XX', 'XX'], 3],
  ['o3', ['XXX', 'XXX', 'XXX'], 4.2],
  ['c1', ['XX', 'X.'], 2],
  ['c2', ['XX', '.X'], 2],
  ['c3', ['X.', 'XX'], 2],
  ['c4', ['.X', 'XX'], 2],
  ['l1', ['XXX', 'X..'], 2.8],
  ['l2', ['XXX', '..X'], 2.8],
  ['l3', ['X..', 'XXX'], 2.8],
  ['l4', ['..X', 'XXX'], 2.8],
  ['l5', ['X.', 'X.', 'XX'], 2.8],
  ['l6', ['.X', '.X', 'XX'], 2.8],
  ['l7', ['XX', 'X.', 'X.'], 2.8],
  ['l8', ['XX', '.X', '.X'], 2.8],
  ['t1', ['XXX', '.X.'], 3.2],
  ['t2', ['.X.', 'XXX'], 3.2],
  ['t3', ['X.', 'XX', 'X.'], 3.2],
  ['t4', ['.X', 'XX', '.X'], 3.2],
  ['z1', ['.XX', 'XX.'], 3.4],
  ['z2', ['XX.', '.XX'], 3.4],
  ['z3', ['X.', 'XX', '.X'], 3.4],
  ['z4', ['.X', 'XX', 'X.'], 3.4],
];

/** Все фигурки «Блоков» (без поворотов — каждая ориентация задана отдельно). */
export const BP_SHAPES: BpShape[] = BP_DEFS.map(([id, rows, difficulty]) => {
  const cells: Array<[number, number]> = [];
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      if (ch === 'X') cells.push([c, r]);
    });
  });
  return {
    id,
    cells,
    w: Math.max(...cells.map((p) => p[0])) + 1,
    h: Math.max(...cells.map((p) => p[1])) + 1,
    size: cells.length,
    difficulty,
  };
});

/** Фигурка на подносе: форма (индекс в BP_SHAPES) и «мордочка»-цвет. */
export interface BpPiece {
  shape: number;
  kind: number;
}

export function bpIdx(c: number, r: number, n = BP_N): number {
  return r * n + c;
}

/** Можно ли поставить фигурку левым верхним углом в (col, row). */
export function bpCanPlace(board: number[], shape: BpShape, col: number, row: number, n = BP_N): boolean {
  if (col < 0 || row < 0 || col + shape.w > n || row + shape.h > n) return false;
  for (const [c, r] of shape.cells) if (board[(row + r) * n + col + c] >= 0) return false;
  return true;
}

/** Есть ли на поле хоть одно место для фигурки. */
export function bpAnyPlacement(board: number[], shape: BpShape, n = BP_N): boolean {
  for (let r = 0; r <= n - shape.h; r++) {
    for (let c = 0; c <= n - shape.w; c++) {
      if (bpCanPlace(board, shape, c, r, n)) return true;
    }
  }
  return false;
}

/** Первое (верхнее-левое) подходящее место для фигурки — подсказка, авто-игра и тесты. */
export function bpFindPlacement(board: number[], shape: BpShape, n = BP_N): { col: number; row: number } | null {
  for (let r = 0; r <= n - shape.h; r++) {
    for (let c = 0; c <= n - shape.w; c++) {
      if (bpCanPlace(board, shape, c, r, n)) return { col: c, row: r };
    }
  }
  return null;
}

/** Поставить фигурку на поле (мутирует board). Возвращает индексы занятых клеток. */
export function bpPlace(board: number[], shape: BpShape, col: number, row: number, kind: number, n = BP_N): number[] {
  const out: number[] = [];
  for (const [c, r] of shape.cells) {
    const i = (row + r) * n + col + c;
    board[i] = kind;
    out.push(i);
  }
  return out;
}

export interface BpFull {
  rows: number[];
  cols: number[];
  /** Индексы полных квадратов 3×3: by * (n / 3) + bx. */
  blocks: number[];
}

/** Полные ряды, столбцы и квадраты 3×3. */
export function bpFullLines(board: number[], n = BP_N): BpFull {
  const rows: number[] = [];
  const cols: number[] = [];
  const blocks: number[] = [];
  for (let r = 0; r < n; r++) {
    let ok = true;
    for (let c = 0; c < n; c++) if (board[r * n + c] < 0) ok = false;
    if (ok) rows.push(r);
  }
  for (let c = 0; c < n; c++) {
    let ok = true;
    for (let r = 0; r < n; r++) if (board[r * n + c] < 0) ok = false;
    if (ok) cols.push(c);
  }
  const b = BP_BLOCK;
  const per = n / b;
  for (let by = 0; by < per; by++) {
    for (let bx = 0; bx < per; bx++) {
      let ok = true;
      for (let r = 0; r < b && ok; r++) {
        for (let c = 0; c < b; c++) {
          if (board[(by * b + r) * n + bx * b + c] < 0) {
            ok = false;
            break;
          }
        }
      }
      if (ok) blocks.push(by * per + bx);
    }
  }
  return { rows, cols, blocks };
}

export function bpFullCount(f: BpFull): number {
  return f.rows.length + f.cols.length + f.blocks.length;
}

/** Убирает клетки полных рядов, столбцов и квадратов (мутирует board), возвращает их индексы. */
export function bpClearLines(board: number[], full: BpFull, n = BP_N): number[] {
  const set = new Set<number>();
  const b = BP_BLOCK;
  const per = n / b;
  for (const r of full.rows) for (let c = 0; c < n; c++) set.add(r * n + c);
  for (const c of full.cols) for (let r = 0; r < n; r++) set.add(r * n + c);
  for (const blk of full.blocks) {
    const bx = blk % per;
    const by = Math.floor(blk / per);
    for (let r = 0; r < b; r++) for (let c = 0; c < b; c++) set.add((by * b + r) * n + bx * b + c);
  }
  const out = [...set].sort((a, x) => a - x);
  for (const i of out) board[i] = -1;
  return out;
}

/** Очки за ход: 2 за клетку + бонус за число одновременных линий/квадратов. */
export function bpScore(cells: number, lines: number): number {
  const bonus = lines <= 0 ? 0 : lines === 1 ? 100 : lines === 2 ? 300 : lines === 3 ? 600 : 600 + (lines - 3) * 400;
  return cells * 2 + bonus;
}

/**
 * «Продолжить за рекламу»: очищает самые загруженные квадраты 3×3 (по умолчанию два) —
 * поле снова «дышит», и у игрока есть честный шанс догнать рекорд. Возвращает очищенные клетки.
 */
export function bpReviveClear(board: number[], count = 2, n = BP_N): number[] {
  const b = BP_BLOCK;
  const per = n / b;
  const blocks: Array<{ id: number; filled: number }> = [];
  for (let blk = 0; blk < per * per; blk++) {
    const bx = blk % per;
    const by = Math.floor(blk / per);
    let filled = 0;
    for (let r = 0; r < b; r++) for (let c = 0; c < b; c++) if (board[(by * b + r) * n + bx * b + c] >= 0) filled++;
    blocks.push({ id: blk, filled });
  }
  blocks.sort((a, x) => x.filled - a.filled || a.id - x.id);
  const cleared: number[] = [];
  for (const blk of blocks.slice(0, count)) {
    const bx = blk.id % per;
    const by = Math.floor(blk.id / per);
    for (let r = 0; r < b; r++) {
      for (let c = 0; c < b; c++) {
        const i = (by * b + r) * n + bx * b + c;
        if (board[i] >= 0) {
          board[i] = -1;
          cleared.push(i);
        }
      }
    }
  }
  return cleared.sort((a, x) => a - x);
}

function bpWeight(sh: BpShape, difficulty: number): number {
  return Math.exp(-Math.abs(sh.difficulty - difficulty) * 1.15) + (sh.difficulty <= difficulty ? 0.12 : 0);
}

/**
 * Набор из трёх фигурок под текущее поле.
 * difficulty ≈ 1..5: в начале партии — мелкие и простые, ближе к рекорду — крупнее и каверзнее.
 * Первая фигурка набора ВСЕГДА помещается на поле (если хоть что-то помещается) — мгновенного
 * несправедливого проигрыша не бывает. mercy — «передышка» после рекламного продолжения:
 * три лёгкие фигурки, минимум две гарантированно помещаются.
 */
export function bpGenTriple(rand: () => number, board: number[], difficulty: number, mercy = false, n = BP_N): BpPiece[] {
  const pick = (pool: BpShape[], d: number): BpShape => {
    let total = 0;
    for (const sh of pool) total += bpWeight(sh, d);
    let x = rand() * total;
    for (const sh of pool) {
      x -= bpWeight(sh, d);
      if (x <= 0) return sh;
    }
    return pool[pool.length - 1];
  };
  const out: BpPiece[] = [];
  const used = new Set<number>();
  const easy = BP_SHAPES.filter((sh) => sh.difficulty <= 2);
  const boardSnapshot = [...board];
  const fitsNow = (idx: number): boolean => bpAnyPlacement(boardSnapshot, BP_SHAPES[idx], n);
  const unused = (list: BpShape[]): BpShape[] => list.filter((sh) => !used.has(BP_SHAPES.indexOf(sh)));
  for (let i = 0; i < 3; i++) {
    let sh: BpShape;
    if (mercy) {
      const freeEasy = unused(easy);
      const fitting = i < 2 ? freeEasy.filter((s) => fitsNow(BP_SHAPES.indexOf(s))) : freeEasy;
      sh = pick(fitting.length > 0 ? fitting : freeEasy.length > 0 ? freeEasy : easy, 1.1);
    } else if (i === 0) {
      const free = BP_SHAPES.filter((s, idx) => !used.has(idx));
      const fitting = free.filter((s) => fitsNow(BP_SHAPES.indexOf(s)));
      sh = pick(fitting.length > 0 ? fitting : free, difficulty);
    } else {
      const free = BP_SHAPES.filter((s, idx) => !used.has(idx));
      sh = pick(free.length > 0 ? free : BP_SHAPES, difficulty);
    }
    const idx = BP_SHAPES.indexOf(sh);
    used.add(idx);
    out.push({ shape: idx, kind: Math.floor(rand() * BP_KINDS) % BP_KINDS });
  }
  return out;
}

/**
 * Сложность следующего набора: растёт с очками; на «финишной прямой» у личного рекорда
 * (80–100% рекорда) добавляется напряжение, а сразу после побитого рекорда — короткая передышка,
 * чтобы рекорд брался с боем, но честно.
 */
export function bpDifficulty(score: number, best: number): number {
  let d = 1.2 + Math.min(2.4, score / 900);
  if (best > 0) {
    if (score >= best * 0.8 && score < best) d += 0.9;
    else if (score >= best) d -= 0.5;
  }
  return Math.max(0.8, Math.min(4.6, d));
}

/* =========================================================================
 *  «Пазл» (v1.16): бесконечная череда портретов 4×4
 * ========================================================================= */

/** Сторона пазла: 4×4 = 16 кусочков. */
export const PZ_N = 4;
export const PZ_COUNT = PZ_N * PZ_N;
/** Очки за правильно поставленный кусочек и за собранный портрет целиком. */
export const PZ_PIECE_SCORE = 15;
export const PZ_PORTRAIT_BONUS = 100;
/** Кошки-героини портретов пазла. */
export const PZ_PETS: PetId[] = ['luna', 'barsik', 'mia', 'archi'];

/** Порядок кусочков на подносе (tray[слот подноса] = номер кусочка). Не совпадает с собранным. */
export function pzShuffle(rand: () => number, count = PZ_COUNT): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let attempt = 0; attempt < 20; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.some((v, i) => v !== i)) return [...arr];
  }
  [arr[0], arr[1]] = [arr[1], arr[0]];
  return arr;
}

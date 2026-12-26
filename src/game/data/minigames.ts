/**
 * Мини-игры «Игровой минутки» (v1.13): «Три в ряд», «Тетрис» и «Пазл».
 * Чистая игровая логика без Phaser: доска три-в-ряд, фигуры и поле тетриса,
 * перемешивание пазла, награды и лимит побед в день (сохраняется в сейве).
 */
import type { PetId } from '../types';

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
  /** Награда в монетах за победу (пока не исчерпан дневной лимит). */
  reward: number;
}

/** Сколько побед в день приносят монеты (дальше — просто для удовольствия). */
export const MG_DAILY_LIMIT = 5;

export const GAMES_ORDER: GameId[] = ['match3', 'tetris', 'puzzle'];

export const GAME_INFO: Record<GameId, GameInfo> = {
  match3: {
    id: 'match3',
    name: 'Три в ряд',
    tag: 'Зверята в ряд',
    desc: 'Меняйте местами соседних зверят и собирайте ряды из трёх и больше',
    rules: 'Цель — 460 очков за 20 ходов. Нажмите на зверька, затем на соседнего, чтобы поменять их местами.',
    icon: 'icon_match',
    color: 0xffd6e1,
    reward: 12,
  },
  tetris: {
    id: 'tetris',
    name: 'Тетрис',
    tag: 'Зверята-кирпичики',
    desc: 'Укладывайте фигурки из зверят так, чтобы ряды заполнялись целиком',
    rules: 'Цель — собрать 4 полных ряда. Стрелки двигают фигурку, ↑ поворачивает, пробел роняет.',
    icon: 'icon_tetris',
    color: 0xcdeaff,
    reward: 12,
  },
  puzzle: {
    id: 'puzzle',
    name: 'Пазл',
    tag: 'Портрет любимца',
    desc: 'Соберите портрет пушистого гостя из девяти кусочков',
    rules: 'Выберите кусочек справа и нажмите на подходящее место на картине. Чем меньше промахов, тем лучше результат.',
    icon: 'icon_puzzle',
    color: 0xe2d9fb,
    reward: 10,
  },
};

/** Сохранение мини-игр (внутри SaveData). */
export interface MinigamesSave {
  /** День, к которому относится счётчик paidWins. */
  day: number;
  /** Сколько оплачиваемых побед уже получено сегодня. */
  paidWins: number;
  /** Всего побед за всё время. */
  totalWins: number;
  /** Лучшие результаты: очки в «Три в ряд» и «Тетрисе», меньшее число ходов в «Пазле» (0 — ещё не собирали). */
  bestMatch3: number;
  bestTetris: number;
  bestPuzzle: number;
}

export function defaultMinigames(): MinigamesSave {
  return { day: 0, paidWins: 0, totalWins: 0, bestMatch3: 0, bestTetris: 0, bestPuzzle: 0 };
}

function toInt(v: unknown, fallback = 0): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.round(v)) : fallback;
}

export function sanitizeMinigames(raw: unknown): MinigamesSave {
  const def = defaultMinigames();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Partial<MinigamesSave>;
  return {
    day: toInt(r.day, 0),
    paidWins: Math.min(MG_DAILY_LIMIT, toInt(r.paidWins, 0)),
    totalWins: toInt(r.totalWins, 0),
    bestMatch3: toInt(r.bestMatch3, 0),
    bestTetris: toInt(r.bestTetris, 0),
    bestPuzzle: toInt(r.bestPuzzle, 0),
  };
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
 *  «Три в ряд»
 * ========================================================================= */

export const M3_COLS = 8;
export const M3_ROWS = 8;
export const M3_KINDS = 6;
/** Сколько ходов даётся на партию. */
export const M3_MOVES = 20;
/** Цель по очкам. */
export const M3_TARGET = 460;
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
 *  «Тетрис»
 * ========================================================================= */

export const T_COLS = 10;
export const T_ROWS = 16;
/** Сколько полных рядов нужно собрать для победы. */
export const T_GOAL_LINES = 4;
export const T_KINDS = 7;

const SHAPE_DEFS: string[][] = [
  ['....', 'XXXX', '....', '....'], // 0 — «палочка»
  ['XX', 'XX'], // 1 — «квадратик»
  ['.X.', 'XXX', '...'], // 2 — «горка»
  ['.XX', 'XX.', '...'], // 3
  ['XX.', '.XX', '...'], // 4
  ['X..', 'XXX', '...'], // 5
  ['..X', 'XXX', '...'], // 6
];

function rotateCW(m: string[][]): string[][] {
  const h = m.length;
  const w = m[0].length;
  const out: string[][] = [];
  for (let c = 0; c < w; c++) {
    const row: string[] = [];
    for (let r = h - 1; r >= 0; r--) row.push(m[r][c]);
    out.push(row);
  }
  return out;
}

function cellsOf(m: string[][]): Array<[number, number]> {
  const cells: Array<[number, number]> = [];
  for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c] === 'X') cells.push([c, r]);
  // нормализуем: верхняя и левая пустые строки/столбцы не учитываются
  const minC = Math.min(...cells.map((p) => p[0]));
  const minR = Math.min(...cells.map((p) => p[1]));
  return cells.map(([c, r]) => [c - minC, r - minR] as [number, number]);
}

/** Формы всех фигур по 4 поворота: клетки относительно левого верхнего угла фигуры. */
export const T_SHAPES: Array<Array<Array<[number, number]>>> = SHAPE_DEFS.map((def) => {
  const rots: Array<Array<[number, number]>> = [];
  let m = def.map((row) => row.split(''));
  for (let k = 0; k < 4; k++) {
    rots.push(cellsOf(m));
    m = rotateCW(m);
  }
  return rots;
});

export function tCells(kind: number, rot: number): Array<[number, number]> {
  const rots = T_SHAPES[kind] ?? T_SHAPES[0];
  return rots[((rot % 4) + 4) % 4];
}

export function tPieceSize(kind: number, rot: number): { w: number; h: number } {
  const cells = tCells(kind, rot);
  return { w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 };
}

/** Можно ли поставить фигуру верхним левым углом в (px, py): в пределах поля и не поверх занятых клеток. */
export function tCanPlace(board: number[], kind: number, rot: number, px: number, py: number, cols = T_COLS, rows = T_ROWS): boolean {
  for (const [c, r] of tCells(kind, rot)) {
    const x = px + c;
    const y = py + r;
    if (x < 0 || x >= cols || y >= rows) return false;
    if (y >= 0 && board[y * cols + x] >= 0) return false;
  }
  return true;
}

/** Индексы заполненных рядов. */
export function tFullRows(board: number[], cols = T_COLS, rows = T_ROWS): number[] {
  const full: number[] = [];
  for (let r = 0; r < rows; r++) {
    let ok = true;
    for (let c = 0; c < cols; c++) if (board[r * cols + c] < 0) ok = false;
    if (ok) full.push(r);
  }
  return full;
}

/** Убирает полные ряды и опускает всё, что выше. Возвращает новое поле. */
export function tCollapseRows(board: number[], cols: number, rows: number, full: number[]): number[] {
  const set = new Set(full);
  const next: number[] = [];
  for (let r = 0; r < rows; r++) if (!set.has(r)) next.push(...board.slice(r * cols, (r + 1) * cols));
  while (next.length < cols * rows) next.unshift(...new Array<number>(cols).fill(-1));
  return next;
}

export function tScoreForLines(n: number): number {
  return n <= 0 ? 0 : n === 1 ? 100 : n === 2 ? 300 : n === 3 ? 600 : 1000;
}

export interface TBestMove {
  rot: number;
  x: number;
}

/**
 * Жадный выбор лучшего хода (подсказка и авто-игра в тестах): перебирает повороты и столбцы,
 * максимизирует число собранных рядов, затем минимизирует высоту, «дыры» и перепады.
 */
export function tBestMove(board: number[], kind: number, cols = T_COLS, rows = T_ROWS): TBestMove {
  let best: TBestMove = { rot: 0, x: Math.floor(cols / 2) };
  let bestScore = -Infinity;
  for (let rot = 0; rot < 4; rot++) {
    const cells = tCells(kind, rot);
    const maxC = Math.max(...cells.map((c) => c[0]));
    for (let x = 0; x + maxC < cols; x++) {
      if (!tCanPlace(board, kind, rot, x, 0, cols, rows)) continue;
      let y = 0;
      while (tCanPlace(board, kind, rot, x, y + 1, cols, rows)) y++;
      const b = [...board];
      for (const [c, r] of cells) b[(y + r) * cols + (x + c)] = kind;
      const full = tFullRows(b, cols, rows);
      const nb = tCollapseRows(b, cols, rows, full);
      // оценка получившейся башни
      const heights: number[] = [];
      let holes = 0;
      for (let c = 0; c < cols; c++) {
        let h = 0;
        let holeHere = 0;
        let seenBlock = false;
        for (let r = 0; r < rows; r++) {
          if (nb[r * cols + c] >= 0) {
            if (!seenBlock) {
              seenBlock = true;
              h = rows - r;
            }
          } else if (seenBlock) holeHere++;
        }
        heights.push(h);
        holes += holeHere;
      }
      const agg = heights.reduce((a, v) => a + v, 0);
      let bump = 0;
      for (let c = 0; c + 1 < cols; c++) bump += Math.abs(heights[c] - heights[c + 1]);
      const topOut = Math.max(...heights) >= rows - 1 ? 1 : 0;
      const score = full.length * 100 - agg * 2 - holes * 10 - bump * 2 - topOut * 80;
      if (score > bestScore) {
        bestScore = score;
        best = { rot, x };
      }
    }
  }
  return best;
}

/* =========================================================================
 *  «Пазл»
 * ========================================================================= */

/** Сторона пазла: 3×3 = 9 кусочков. */
export const PZ_N = 3;
export const PZ_COUNT = PZ_N * PZ_N;
/** Кошки-героини портретов пазла. */
export const PZ_PETS: PetId[] = ['luna', 'barsik', 'mia', 'archi'];

/** Порядок кусочков на подносе (tray[слот подноса] = номер кусочка). Не совпадает с собранным. */
export function pzShuffle(rand: () => number): number[] {
  const arr = Array.from({ length: PZ_COUNT }, (_, i) => i);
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

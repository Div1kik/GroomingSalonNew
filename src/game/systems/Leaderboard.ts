/**
 * Таблицы лидеров мини-игр (v1.25): кросс-платформенный сервер Supabase.
 *
 * Используется тот же проект студии, что и у Rock Lab (таблица `rocklab_leaderboard`),
 * но со своей таблицей `gs_leaderboard` — рекорды игр друг другу не мешают
 * (строки разделены колонкой `game`). Работает одинаково в браузере, APK (RuStore/Google Play),
 * VK Mini Apps и Яндекс Играх: обычные HTTPS-запросы к REST-API Supabase (PostgREST),
 * без SDK и лишних зависимостей. Ключ `anon` — публичный клиентский (как в Rock Lab).
 *
 * Безопасность: таблица читается всем (только SELECT), а запись идёт через
 * RPC-функцию `gs_submit_score` (security definer): она проверяет игру, длину ника и
 * диапазон счёта и хранит только максимум игрока. SQL — `docs/leaderboard.sql`,
 * его нужно один раз выполнить в SQL Editor проекта Supabase.
 *
 * Игрок определяется обезличенным `playerId` (генерируется на устройстве и хранится
 * в сохранении) и ником, который игрок вводит сам; без ника рекорды не отправляются.
 */
import { i18n } from '../i18n';

export type LeaderboardGame = 'match3' | 'tetris';
export const LEADERBOARD_GAMES: LeaderboardGame[] = ['match3', 'tetris'];

export interface LeaderboardRow {
  playerId: string;
  name: string;
  score: number;
}

export const SUPABASE_URL = 'https://oybvcejgsooezgdcidnc.supabase.co';
/** Публичный клиентский ключ anon (тот же проект, что у Rock Lab; не секрет). */
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YnZjZWpnc29vZXpnZGNpZG5jIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY1MjUwNDIsImV4cCI6MjExMjEwMTA0Mn0.AnVk16GR8ypeIXIfPQw4D3zvtJe-jhz3T86gbaqqPOU';

const TABLE = 'gs_leaderboard';
/** Сколько строк таблицы запрашиваем (топ-50; в интерфейсе показываем первые 20). */
export const LEADERBOARD_FETCH_LIMIT = 50;
/** Сколько строк показываем в окне. */
export const LEADERBOARD_TOP_SHOWN = 20;
/** Максимальная длина ника. */
export const NICK_MAX = 20;
/** Ник по умолчанию, если игрок ничего не ввёл (используется в подписи, на сервер не уходит без ввода). */
export const NICK_FALLBACK = 'Игрок';
/** Максимальный счёт, который сервер примет (защита от явно завышенных значений). */
export const SCORE_MAX = 1000000;

/* ============================ ник и id игрока ============================ */

/** Генерирует обезличенный id игрока (хранится только в сохранении устройства). */
export function newPlayerId(): string {
  try {
    const c = (globalThis as { crypto?: Crypto }).crypto;
    if (c && typeof c.getRandomValues === 'function') {
      const buf = new Uint8Array(12);
      c.getRandomValues(buf);
      return 'gs-' + Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    /* ignore */
  }
  const rnd = () => Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0');
  return `gs-${Date.now().toString(36)}${rnd()}${rnd()}`;
}

/** Проверка id из сохранения: формат и длина, иначе — новый. */
export function sanitizePlayerId(raw: unknown): string {
  if (typeof raw === 'string' && /^[a-z0-9_-]{8,64}$/.test(raw)) return raw;
  return newPlayerId();
}

/** Слова, которые не пропускаем в ники (подстроки после нормализации: нижний регистр, ё → е). */
const NICK_BLOCKLIST = [
  'хуй', 'хуя', 'хуе', 'хуи', 'пизд', 'бляд', 'блят', 'еба', 'еби', 'ебу', 'ебо',
  'сука', 'суки', 'залуп', 'мудак', 'мудил', 'гандон', 'гондон', 'долбо', 'елда', 'манда', 'шлюх',
  'порн', 'секс', 'пидор', 'пидар', 'педик', 'гомик', 'чурк', 'фашист', 'нацист', 'хентай',
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigg', 'fag', 'porn', 'sex', 'asshole', 'bastard',
];

/** Убирает лишние символы из ника: буквы/цифры/пробел/-/_ , без ссылок и разметки. */
export function sanitizeNickname(raw: string): string {
  let s = String(raw ?? '');
  try {
    s = s.normalize('NFKC');
  } catch {
    /* ignore */
  }
  // только буквы (любых алфавитов), цифры, пробел, дефис и подчёркивание
  s = s.replace(/[^\p{L}\p{N} _-]+/gu, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  // без ссылок и доменов: «http», «www», «.ru/.com» и т. п. (точки уже вырезаны, но на всякий случай)
  s = s.replace(/\b(https?|www|t\.me|vk\.com|telegram)\b/gi, '').trim();
  return s.slice(0, NICK_MAX).trim();
}

export type NickCheck = { ok: boolean; value: string; reason: 'ok' | 'empty' | 'blocked' };

/** Проверка ника перед сохранением и отправкой в таблицу. */
export function validateNickname(raw: string): NickCheck {
  const value = sanitizeNickname(raw);
  if (!value) return { ok: false, value: '', reason: 'empty' };
  const probe = value.toLowerCase().replace(/ё/g, 'е').replace(/[\s_-]+/g, '');
  if (NICK_BLOCKLIST.some((w) => probe.includes(w))) return { ok: false, value: '', reason: 'blocked' };
  return { ok: true, value, reason: 'ok' };
}

/* ============================ запросы к Supabase ============================ */

function headers(extra?: Record<string, string>): Record<string, string> {
  return { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, ...extra };
}

function isConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY) && !SUPABASE_URL.includes('YOUR-PROJECT');
}

/** Топ рекордов игры (до 50 строк). null — сервер недоступен/ошибка. */
export async function fetchScores(game: LeaderboardGame): Promise<LeaderboardRow[] | null> {
  if (!isConfigured()) return null;
  try {
    const url =
      `${SUPABASE_URL}/rest/v1/${TABLE}?select=player_id,name,score&game=eq.${encodeURIComponent(game)}` +
      `&order=score.desc,updated_at.asc&limit=${LEADERBOARD_FETCH_LIMIT}`;
    const res = await fetch(url, { headers: headers(), cache: 'no-store' });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ player_id?: unknown; name?: unknown; score?: unknown }>;
    if (!Array.isArray(rows)) return null;
    return rows
      .filter((r) => typeof r.player_id === 'string')
      .map((r) => ({ playerId: String(r.player_id), name: String(r.name ?? NICK_FALLBACK).slice(0, NICK_MAX), score: Math.max(0, Math.round(Number(r.score) || 0)) }));
  } catch {
    return null;
  }
}

/** Отправить рекорд (сервер сам хранит максимум игрока). true — принят. */
export async function submitScore(game: LeaderboardGame, playerId: string, name: string, score: number): Promise<boolean> {
  if (!isConfigured()) return false;
  const s = Math.max(0, Math.min(SCORE_MAX, Math.round(score)));
  if (s <= 0 || !playerId) return false;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/gs_submit_score`, {
      method: 'POST',
      headers: headers({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ p_game: game, p_player_id: playerId, p_name: name || NICK_FALLBACK, p_score: s }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/* ============================ локальный кэш последних загруженных таблиц ============================ */

const CACHE_PREFIX = 'grooming-salon-lb-v1-';

export function cacheScores(game: LeaderboardGame, rows: LeaderboardRow[]): void {
  try {
    localStorage.setItem(CACHE_PREFIX + game, JSON.stringify(rows.slice(0, LEADERBOARD_FETCH_LIMIT)));
  } catch {
    /* ignore */
  }
}

export function readCachedScores(game: LeaderboardGame): LeaderboardRow[] | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + game);
    if (!raw) return null;
    const arr = JSON.parse(raw) as Array<{ playerId?: unknown; name?: unknown; score?: unknown }>;
    if (!Array.isArray(arr)) return null;
    return arr
      .filter((r) => typeof r.playerId === 'string')
      .map((r) => ({ playerId: String(r.playerId), name: String(r.name ?? NICK_FALLBACK), score: Math.max(0, Math.round(Number(r.score) || 0)) }));
  } catch {
    return null;
  }
}

/** Доступна ли таблица (для тестов и подсказок). */
export function leaderboardConfigured(): boolean {
  return isConfigured();
}

/** Название игры для интерфейса таблицы лидеров. */
export function leaderboardGameLabel(game: LeaderboardGame): string {
  return game === 'match3' ? i18n('Три в ряд') : i18n('Блоки');
}

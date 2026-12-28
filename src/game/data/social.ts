import { i18n } from '../i18n';
/**
 * Социальный слой: «гости» (визиты к другим грумерам за подарками) и
 * таблица лидеров. Сейчас данные генерируются локально и детерминированно,
 * а при подключении SDK площадки (Яндекс Игры / VK) их заменит PlatformHooks —
 * интерфейс LeaderRow/GuestDef остаётся тем же (см. Storage.ts).
 */

export interface GuestDef {
  id: string;
  name: string;
  salon: string;
  pet: string;
  /** Цвета аватара-облачка. */
  color: string;
  accent: string;
  /** Подарок за визит (монеты). */
  gift: number;
  note: string;
}

const GUEST_POOL: GuestDef[] = [
  { id: 'nastya', name: i18n('Настя'), salon: i18n('«Пушистый домик»'), pet: i18n('Мотик'), color: '#FFD3E0', accent: '#F27FA2', gift: 16, note: i18n('Обожает твою Луну и её бантик!') },
  { id: 'maks', name: i18n('Максим'), salon: i18n('«Хвост трубой»'), pet: i18n('Рыжик'), color: '#FFE2B8', accent: '#F0A53A', gift: 20, note: i18n('Говорит, у тебя самый уютный зал в районе') },
  { id: 'sonya', name: i18n('Соня'), salon: i18n('«Лапка в лапку»'), pet: i18n('Плюшка'), color: '#D9E6FF', accent: '#6E9BE8', gift: 18, note: i18n('Переняла твой рецепт шампуня «Облачко»') },
  { id: 'kirill', name: i18n('Кирилл'), salon: i18n('«Бархатные лапы»'), pet: i18n('Бублик'), color: '#D6F3E6', accent: '#4FB894', gift: 22, note: i18n('В восторге от твоего сушильного шкафа') },
  { id: 'alisa', name: i18n('Алиса'), salon: i18n('«Мяу-студия»'), pet: i18n('Клякса'), color: '#E9DCFF', accent: '#9B7FE6', gift: 15, note: i18n('Прислала лукошко игрушек для Мии') },
  { id: 'timur', name: i18n('Тимур'), salon: i18n('«Гав-гав сервис»'), pet: i18n('Шарик'), color: '#FFE0D2', accent: '#F0825A', gift: 19, note: i18n('Хвалит твою выдержку с пугливыми питомцами') },
  { id: 'lera', name: i18n('Лера'), salon: i18n('«Облако шерсти»'), pet: i18n('Пушок'), color: '#D2F1FB', accent: '#4AA8D8', gift: 17, note: i18n('Мечтает о таком же ковре, как у тебя') },
  { id: 'denis', name: i18n('Денис'), salon: i18n('«Коготь и бант»'), pet: i18n('Тимка'), color: '#F6E4B8', accent: '#D9A52E', gift: 21, note: i18n('Зовёт тебя на городской чемпионат грумеров') },
];

const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Сколько гостей можно навестить за один день. */
export const GUESTS_PER_DAY = 3;

/** Гости текущего дня: 4 человека, детерминированно зависят от номера дня. */
export function guestsForDay(day: number): GuestDef[] {
  const picked: GuestDef[] = [];
  const used = new Set<number>();
  let k = 0;
  while (picked.length < 4 && k < 40) {
    const idx = Math.floor(hash(day * 31 + k * 17 + 5) * GUEST_POOL.length) % GUEST_POOL.length;
    if (!used.has(idx)) {
      used.add(idx);
      picked.push(GUEST_POOL[idx]);
    }
    k++;
  }
  return picked;
}

/* ============================ Таблица лидеров ============================ */

export interface LeaderRow {
  id: string;
  name: string;
  salon: string;
  color: string;
  accent: string;
  score: number;
  me?: boolean;
}

const RIVAL_POOL: Array<{ id: string; name: string; salon: string; color: string; accent: string }> = [
  { id: 'r_irina', name: i18n('Ирина'), salon: i18n('«Кошачья нежность»'), color: '#FFD3E0', accent: '#F27FA2' },
  { id: 'r_pavel', name: i18n('Павел'), salon: i18n('«Стрижка и точка»'), color: '#D9E6FF', accent: '#6E9BE8' },
  { id: 'r_vika', name: i18n('Вика'), salon: i18n('«Мокрый нос»'), color: '#D6F3E6', accent: '#4FB894' },
  { id: 'r_artem', name: i18n('Артём'), salon: i18n('«Пушистый барон»'), color: '#FFE2B8', accent: '#E8962E' },
  { id: 'r_dasha', name: i18n('Даша'), salon: i18n('«Кудри и лапы»'), color: '#E9DCFF', accent: '#9B7FE6' },
  { id: 'r_gleb', name: i18n('Глеб'), salon: i18n('«Хвостатый рай»'), color: '#D2F1FB', accent: '#4AA8D8' },
  { id: 'r_olya', name: i18n('Оля'), salon: i18n('«Мягкие лапки»'), color: '#FFE0D2', accent: '#F0825A' },
  { id: 'r_semyon', name: i18n('Семён'), salon: i18n('«Бант и коготь»'), color: '#F6E4B8', accent: '#D9A52E' },
];

/**
 * Таблица лидеров недели: соперники подстраиваются под лучший результат игрока,
 * чтобы борьба была интересной, но их очки детерминированы (не «прыгают»).
 * Счёт идёт по лучшей дневной выручке — stats.bestDayCoins.
 */
export function buildLeaderboard(day: number, bestDayCoins: number, level: number): LeaderRow[] {
  const week = Math.floor((day - 1) / 7);
  const base = Math.max(90, bestDayCoins);
  const mults = [1.55, 1.28, 1.1, 0.94, 0.82, 0.68, 0.55, 0.42];
  const rows: LeaderRow[] = RIVAL_POOL.map((r, i) => {
    const jitter = 0.9 + hash(week * 53 + i * 19 + 3) * 0.2;
    const score = Math.max(20, Math.round(base * mults[i] * jitter + level * 6));
    return { ...r, score };
  });
  rows.push({ id: 'me', name: i18n('Вы'), salon: i18n('«Лапки и бантики»'), color: '#FFE9F0', accent: '#F27FA2', score: Math.round(bestDayCoins), me: true });
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

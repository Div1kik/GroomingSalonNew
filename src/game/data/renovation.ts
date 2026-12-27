/**
 * «Renovation 2.0»: ремонт зон салона, стили интерьера и коллекция трофеев.
 * Все данные декларативные — визуальные слои читает art/salon.ts,
 * окно ремонта строит ui-сцена SalonScene.
 */
import type { SaveData } from '../systems/Save';

export type ZoneId = 'walls' | 'floor' | 'windows' | 'lighting' | 'lounge';
export type StyleId = 'classic' | 'mint' | 'lavender' | 'sunny' | 'forest';

export const ZONE_IDS: ZoneId[] = ['walls', 'floor', 'windows', 'lighting', 'lounge'];
export const STYLE_IDS: StyleId[] = ['classic', 'mint', 'lavender', 'sunny', 'forest'];

export interface ZoneLevelDef {
  name: string;
  desc: string;
  cost: number;
}

export interface ZoneDef {
  id: ZoneId;
  name: string;
  icon: string;
  accent: string;
  reqLevel: number;
  levels: ZoneLevelDef[];
}

export const ZONES: ZoneDef[] = [
  {
    id: 'walls',
    name: 'Стены и обои',
    icon: 'icon_home',
    accent: '#f7b6c8',
    reqLevel: 1,
    levels: [
      { name: 'Полосатые обои', desc: 'Свежая полосатая покраска вместо старых обоев в горошек', cost: 120 },
      { name: 'Обои с узором', desc: 'Цветочный узор и нарядный бордюр под потолком', cost: 240 },
    ],
  },
  {
    id: 'floor',
    name: 'Пол и ковёр',
    icon: 'icon_paw',
    accent: '#f0c48a',
    reqLevel: 1,
    levels: [
      { name: 'Светлый паркет', desc: 'Обновлённые половицы с мягким блеском', cost: 140 },
      { name: 'Паркет «ёлочка»', desc: 'Классический паркет и пушистый ковёр с золотой каймой', cost: 280 },
    ],
  },
  {
    id: 'windows',
    name: 'Окна',
    icon: 'icon_sun',
    accent: '#9ad0f0',
    reqLevel: 1,
    levels: [
      { name: 'Цветочные ящики', desc: 'Ящики с цветами на каждом подоконнике', cost: 130 },
      { name: 'Ламбрекен и огоньки', desc: 'Фестоны-занавески над окнами и тёплая гирлянда', cost: 260 },
    ],
  },
  {
    id: 'lighting',
    name: 'Освещение',
    icon: 'icon_lamp',
    accent: '#ffcf8a',
    reqLevel: 2,
    levels: [
      { name: 'Тёплые бра', desc: 'Настенные светильники и мягкое свечение ламп', cost: 150 },
      { name: 'Праздничная гирлянда', desc: 'Гирлянда лампочек под потолком по всему салону', cost: 300 },
    ],
  },
  {
    id: 'lounge',
    name: 'Уголок отдыха',
    icon: 'icon_heart',
    accent: '#c7b3f2',
    reqLevel: 2,
    levels: [
      { name: 'Плетёная корзинка', desc: 'Мягкая лежанка с подушкой-сердечком для уставших хвостиков', cost: 160 },
      { name: 'Кошачий комплекс', desc: 'Игровой столбик с полками, домиком и игрушкой на верёвочке', cost: 320 },
    ],
  },
];

export const ZONE_BY_ID: Record<ZoneId, ZoneDef> = Object.fromEntries(ZONES.map((z) => [z.id, z])) as Record<ZoneId, ZoneDef>;

export interface StyleDef {
  id: StyleId;
  name: string;
  desc: string;
  cost: number;
  reqLevel: number;
  /** Палитра для карточки-образца: [стена, узор, штора]. */
  swatch: [string, string, string];
}

export const STYLES: StyleDef[] = [
  {
    id: 'classic',
    name: 'Розовая классика',
    desc: 'Тёплые стены и кремово-розовые шторы — уютный салон, с которого всё началось',
    cost: 0,
    reqLevel: 1,
    swatch: ['#FDE4E7', '#F9C9D4', '#FFD6E1'],
  },
  {
    id: 'mint',
    name: 'Мятный бриз',
    desc: 'Свежие мятные стены, бирюзовые шторы и прохладные полы',
    cost: 220,
    reqLevel: 2,
    swatch: ['#E6F7F0', '#B7E2D2', '#8FDCC4'],
  },
  {
    id: 'lavender',
    name: 'Лавандовый вечер',
    desc: 'Сиреневые стены, пудровые шторы и сливовый ковёр',
    cost: 320,
    reqLevel: 3,
    swatch: ['#EFE7FD', '#D6C7F0', '#B39BEA'],
  },
  {
    id: 'sunny',
    name: 'Солнечный апельсин',
    desc: 'Абрикосовые стены, мандариновые шторы и тёплый ковёр',
    cost: 280,
    reqLevel: 3,
    swatch: ['#FFF3E2', '#FFE0C2', '#FFB85C'],
  },
  {
    id: 'forest',
    name: 'Лесная сказка',
    desc: 'Шалфейные стены, хвойные шторы и мягкий зелёный ковёр',
    cost: 280,
    reqLevel: 3,
    swatch: ['#EEF7E8', '#D6EBCB', '#8FBF7E'],
  },
];

export const STYLE_BY_ID: Record<StyleId, StyleDef> = Object.fromEntries(STYLES.map((s) => [s.id, s])) as Record<StyleId, StyleDef>;

/** Суммарный уровень ремонта всех зон (для трофея «Дизайнер салона»). */
export function totalRenoLevel(d: SaveData): number {
  return ZONE_IDS.reduce((sum, id) => sum + (d.reno?.[id] ?? 0), 0);
}

/** Максимально возможный уровень ремонта. */
export const MAX_RENO = ZONE_IDS.reduce((sum, id) => sum + ZONE_BY_ID[id].levels.length, 0);

/* ============================ Коллекция трофеев ============================ */

export interface TrophyDef {
  id: string;
  name: string;
  desc: string;
  reward: number;
  progress: (d: SaveData) => { value: number; target: number };
}

export const TROPHIES: TrophyDef[] = [
  { id: 'first_star', name: 'Первая звёздочка', desc: 'Получить первую звезду за заказ', reward: 20, progress: (d) => ({ value: d.stats.totalStars, target: 1 }) },
  { id: 'three_star', name: 'Идеальный заказ', desc: 'Обслужить 3 клиентов на 3★', reward: 40, progress: (d) => ({ value: d.stats.threeStarClients, target: 3 }) },
  { id: 'ten_pets', name: 'Дюжина хвостов', desc: 'Подстричь 12 питомцев', reward: 50, progress: (d) => ({ value: d.stats.totalPets, target: 12 }) },
  { id: 'calm_master', name: 'Мастер спокойствия', desc: 'Провести идеальный день (3+ клиента без паник)', reward: 60, progress: (d) => ({ value: d.stats.perfectDays, target: 1 }) },
  { id: 'cabinet_fan', name: 'Тихий уголок', desc: 'Просушить 5 питомцев в шкафу', reward: 40, progress: (d) => ({ value: d.stats.cabinetUses, target: 5 }) },
  { id: 'renovator', name: 'Дизайнер салона', desc: 'Выполнить 4 ремонта зон', reward: 80, progress: (d) => ({ value: totalRenoLevel(d), target: 4 }) },
  { id: 'rich_day', name: 'Золотой день', desc: 'Заработать 150 монет за один день', reward: 60, progress: (d) => ({ value: d.stats.bestDayCoins, target: 150 }) },
  { id: 'level5', name: 'Звезда района', desc: 'Достичь 5 уровня салона', reward: 80, progress: (d) => ({ value: d.level, target: 5 }) },
  { id: 'care_master', name: 'Мастер ухода', desc: 'Выполнить 15 процедур ухода (глазки, коготки, ножницы, средства)', reward: 50, progress: (d) => ({ value: d.stats.careSteps, target: 15 }) },
  { id: 'exotic_master', name: 'Эксклюзивный мастер', desc: 'Обслужить 3 эксклюзивных клиентов на 3★ без паник', reward: 120, progress: (d) => ({ value: d.stats.exoticPerfect, target: 3 }) },
  { id: 'meet10', name: 'Новые знакомые', desc: 'Познакомиться с 10 разными клиентами', reward: 60, progress: (d) => ({ value: d.metClients.length, target: 10 }) },
  { id: 'meet25', name: 'Душа компании', desc: 'Познакомиться с 25 клиентами', reward: 100, progress: (d) => ({ value: d.metClients.length, target: 25 }) },
  { id: 'meet50', name: 'Легенда района', desc: 'Познакомиться с 50 клиентами', reward: 160, progress: (d) => ({ value: d.metClients.length, target: 50 }) },
  // Альбом пород (v1.21): считаем разные породы гостей (фиксированные + сгенерированные + экзотика)
  { id: 'breed5', name: 'Знаток пород', desc: 'Познакомиться с 5 разными породами', reward: 50, progress: (d) => ({ value: (d.metBreeds ?? []).length, target: 5 }) },
  { id: 'breed12', name: 'Кинолог-любитель', desc: 'Познакомиться с 12 разными породами', reward: 90, progress: (d) => ({ value: (d.metBreeds ?? []).length, target: 12 }) },
  { id: 'breed25', name: 'Эксперт пород', desc: 'Познакомиться с 25 разными породами', reward: 160, progress: (d) => ({ value: (d.metBreeds ?? []).length, target: 25 }) },
];

export const TROPHY_BY_ID: Record<string, TrophyDef> = Object.fromEntries(TROPHIES.map((t) => [t.id, t]));

/**
 * «Renovation 2.0»: ремонт зон салона, стили интерьера и коллекция трофеев.
 * Все данные декларативные — визуальные слои читает art/salon.ts,
 * окно ремонта строит ui-сцена SalonScene.
 */
import type { SaveData } from '../systems/Save';
import { i18n } from '../i18n';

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
    name: i18n('Стены и обои'),
    icon: 'icon_home',
    accent: '#f7b6c8',
    reqLevel: 1,
    levels: [
      { name: i18n('Полосатые обои'), desc: i18n('Свежая полосатая покраска вместо старых обоев в горошек'), cost: 120 },
      { name: i18n('Обои с узором'), desc: i18n('Цветочный узор и нарядный бордюр под потолком'), cost: 240 },
    ],
  },
  {
    id: 'floor',
    name: i18n('Пол и ковёр'),
    icon: 'icon_paw',
    accent: '#f0c48a',
    reqLevel: 1,
    levels: [
      { name: i18n('Светлый паркет'), desc: i18n('Обновлённые половицы с мягким блеском'), cost: 140 },
      { name: i18n('Паркет «ёлочка»'), desc: i18n('Классический паркет и пушистый ковёр с золотой каймой'), cost: 280 },
    ],
  },
  {
    id: 'windows',
    name: i18n('Окна'),
    icon: 'icon_sun',
    accent: '#9ad0f0',
    reqLevel: 1,
    levels: [
      { name: i18n('Цветочные ящики'), desc: i18n('Ящики с цветами на каждом подоконнике'), cost: 130 },
      { name: i18n('Ламбрекен и огоньки'), desc: i18n('Фестоны-занавески над окнами и тёплая гирлянда'), cost: 260 },
    ],
  },
  {
    id: 'lighting',
    name: i18n('Освещение'),
    icon: 'icon_lamp',
    accent: '#ffcf8a',
    reqLevel: 2,
    levels: [
      { name: i18n('Тёплые бра'), desc: i18n('Настенные светильники и мягкое свечение ламп'), cost: 150 },
      { name: i18n('Праздничная гирлянда'), desc: i18n('Гирлянда лампочек под потолком по всему салону'), cost: 300 },
    ],
  },
  {
    id: 'lounge',
    name: i18n('Уголок отдыха'),
    icon: 'icon_heart',
    accent: '#c7b3f2',
    reqLevel: 2,
    levels: [
      { name: i18n('Плетёная корзинка'), desc: i18n('Мягкая лежанка с подушкой-сердечком для уставших хвостиков'), cost: 160 },
      { name: i18n('Кошачий комплекс'), desc: i18n('Игровой столбик с полками, домиком и игрушкой на верёвочке'), cost: 320 },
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
    name: i18n('Розовая классика'),
    desc: i18n('Тёплые стены и кремово-розовые шторы — уютный салон, с которого всё началось'),
    cost: 0,
    reqLevel: 1,
    swatch: ['#FDE4E7', '#F9C9D4', '#FFD6E1'],
  },
  {
    id: 'mint',
    name: i18n('Мятный бриз'),
    desc: i18n('Свежие мятные стены, бирюзовые шторы и прохладные полы'),
    cost: 220,
    reqLevel: 2,
    swatch: ['#E6F7F0', '#B7E2D2', '#8FDCC4'],
  },
  {
    id: 'lavender',
    name: i18n('Лавандовый вечер'),
    desc: i18n('Сиреневые стены, пудровые шторы и сливовый ковёр'),
    cost: 320,
    reqLevel: 3,
    swatch: ['#EFE7FD', '#D6C7F0', '#B39BEA'],
  },
  {
    id: 'sunny',
    name: i18n('Солнечный апельсин'),
    desc: i18n('Абрикосовые стены, мандариновые шторы и тёплый ковёр'),
    cost: 280,
    reqLevel: 3,
    swatch: ['#FFF3E2', '#FFE0C2', '#FFB85C'],
  },
  {
    id: 'forest',
    name: i18n('Лесная сказка'),
    desc: i18n('Шалфейные стены, хвойные шторы и мягкий зелёный ковёр'),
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
  { id: 'first_star', name: i18n('Первая звёздочка'), desc: i18n('Получить первую звезду за заказ'), reward: 20, progress: (d) => ({ value: d.stats.totalStars, target: 1 }) },
  { id: 'three_star', name: i18n('Идеальный заказ'), desc: i18n('Обслужить 3 клиентов на 3★'), reward: 40, progress: (d) => ({ value: d.stats.threeStarClients, target: 3 }) },
  { id: 'ten_pets', name: i18n('Дюжина хвостов'), desc: i18n('Подстричь 12 питомцев'), reward: 50, progress: (d) => ({ value: d.stats.totalPets, target: 12 }) },
  { id: 'calm_master', name: i18n('Мастер спокойствия'), desc: i18n('Провести идеальный день (3+ клиента без паник)'), reward: 60, progress: (d) => ({ value: d.stats.perfectDays, target: 1 }) },
  { id: 'cabinet_fan', name: i18n('Тихий уголок'), desc: i18n('Просушить 5 питомцев в шкафу'), reward: 40, progress: (d) => ({ value: d.stats.cabinetUses, target: 5 }) },
  { id: 'renovator', name: i18n('Дизайнер салона'), desc: i18n('Выполнить 4 ремонта зон'), reward: 80, progress: (d) => ({ value: totalRenoLevel(d), target: 4 }) },
  { id: 'rich_day', name: i18n('Золотой день'), desc: i18n('Заработать 150 монет за один день'), reward: 60, progress: (d) => ({ value: d.stats.bestDayCoins, target: 150 }) },
  { id: 'level5', name: i18n('Звезда района'), desc: i18n('Достичь 5 уровня салона'), reward: 80, progress: (d) => ({ value: d.level, target: 5 }) },
  { id: 'care_master', name: i18n('Мастер ухода'), desc: i18n('Выполнить 15 процедур ухода (глазки, коготки, ножницы, средства)'), reward: 50, progress: (d) => ({ value: d.stats.careSteps, target: 15 }) },
  { id: 'exotic_master', name: i18n('Эксклюзивный мастер'), desc: i18n('Обслужить 3 эксклюзивных клиентов на 3★ без паник'), reward: 120, progress: (d) => ({ value: d.stats.exoticPerfect, target: 3 }) },
  { id: 'meet10', name: i18n('Новые знакомые'), desc: i18n('Познакомиться с 10 разными клиентами'), reward: 60, progress: (d) => ({ value: d.metClients.length, target: 10 }) },
  { id: 'meet25', name: i18n('Душа компании'), desc: i18n('Познакомиться с 25 клиентами'), reward: 100, progress: (d) => ({ value: d.metClients.length, target: 25 }) },
  { id: 'meet50', name: i18n('Легенда района'), desc: i18n('Познакомиться с 50 клиентами'), reward: 160, progress: (d) => ({ value: d.metClients.length, target: 50 }) },
  // Альбом пород (v1.21): считаем разные породы гостей (фиксированные + сгенерированные + экзотика)
  { id: 'breed5', name: i18n('Знаток пород'), desc: i18n('Познакомиться с 5 разными породами'), reward: 50, progress: (d) => ({ value: (d.metBreeds ?? []).length, target: 5 }) },
  { id: 'breed12', name: i18n('Кинолог-любитель'), desc: i18n('Познакомиться с 12 разными породами'), reward: 90, progress: (d) => ({ value: (d.metBreeds ?? []).length, target: 12 }) },
  { id: 'breed25', name: i18n('Эксперт пород'), desc: i18n('Познакомиться с 25 разными породами'), reward: 160, progress: (d) => ({ value: (d.metBreeds ?? []).length, target: 25 }) },
];

export const TROPHY_BY_ID: Record<string, TrophyDef> = Object.fromEntries(TROPHIES.map((t) => [t.id, t]));

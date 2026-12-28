/**
 * Мини-события дня (v1.12): каждый день со второго начинается с особого повода,
 * который меняет один из параметров смены. Событие детерминировано номером дня,
 * поэтому одинаково отображается в меню, заданиях и итогах.
 */
import { seededRandom } from './quests';
import { i18n } from '../i18n';

export type DayEventId = 'none' | 'generous_tips' | 'word_of_mouth' | 'wish_festival' | 'spa_day' | 'vip_day';

export interface DayEventDef {
  id: DayEventId;
  name: string;
  desc: string;
  icon: string;
  /** Цвет акцента (для плашек и текста). */
  fg: string;
  bg: string;
  /** Надбавка к чаевым (доля от оплаты). */
  tipBonus?: number;
  /** Множитель прироста интереса клиентов. */
  interestMult?: number;
  /** Монеты за каждое исполненное пожелание. */
  wishCoins?: number;
  /** Множитель спада спокойствия (меньше 1 — спокойствие тает медленнее). */
  calmDecayMult?: number;
  /** Гарантированный VIP-гость в расписании дня. */
  vipGuaranteed?: boolean;
}

export const DAY_EVENTS: Record<DayEventId, DayEventDef> = {
  none: {
    id: 'none',
    name: i18n('Обычный день'),
    desc: i18n('Без особых событий — просто хорошая смена'),
    icon: 'icon_calendar',
    fg: '#8A6A58',
    bg: '#f7ebe2',
  },
  generous_tips: {
    id: 'generous_tips',
    name: i18n('Щедрый день'),
    desc: i18n('Все чаевые сегодня +15%'),
    icon: 'icon_coin',
    fg: '#B0791E',
    bg: '#fff3d0',
    tipBonus: 0.15,
  },
  word_of_mouth: {
    id: 'word_of_mouth',
    name: i18n('Сарафанное радио'),
    desc: i18n('Интерес клиентов растёт в 1,5 раза быстрее'),
    icon: 'icon_sparkle',
    fg: '#7E68C8',
    bg: '#efeaff',
    interestMult: 1.5,
  },
  wish_festival: {
    id: 'wish_festival',
    name: i18n('День исполнения желаний'),
    desc: i18n('За каждое исполненное пожелание гостя +12 монет'),
    icon: 'icon_heart',
    fg: '#B6547C',
    bg: '#fdeaf2',
    wishCoins: 12,
  },
  spa_day: {
    id: 'spa_day',
    name: i18n('Спа-день'),
    desc: i18n('Спокойствие питомцев тает на 20% медленнее'),
    icon: 'icon_leaf',
    fg: '#2F7D62',
    bg: '#e8f8f1',
    calmDecayMult: 0.8,
  },
  vip_day: {
    id: 'vip_day',
    name: i18n('День VIP-гостя'),
    desc: i18n('В салон придёт VIP-гость: два пожелания и +30% к награде'),
    icon: 'icon_star',
    fg: '#B0791E',
    bg: '#fff3d0',
    vipGuaranteed: true,
  },
};

const EVENT_POOL: DayEventId[] = ['generous_tips', 'word_of_mouth', 'wish_festival', 'spa_day', 'vip_day'];

/** Событие дня: первый день — знакомство без событий, дальше — детерминированный выбор. */
export function eventForDay(day: number): DayEventId {
  if (day <= 1) return 'none';
  const rnd = seededRandom(day * 31337 + 11);
  return EVENT_POOL[Math.floor(rnd() * EVENT_POOL.length) % EVENT_POOL.length];
}

export function eventDefForDay(day: number): DayEventDef {
  return DAY_EVENTS[eventForDay(day)];
}

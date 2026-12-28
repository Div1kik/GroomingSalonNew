import { i18n } from '../i18n';
/**
 * «Интерес клиентов» — показатель салона 0..100 (v1.12).
 *
 * Растёт от отличных отзывов, исполненных пожеланий гостей, новых знакомств,
 * VIP и эксклюзивных клиентов, а также от обустройства салона (мебель, стили,
 * ремонт, сотрудники). Каждый новый день показатель мягко тянется к уровню
 * репутации — салон нужно радовать гостей, чтобы оставаться интересным.
 *
 * Порог интереса влияет на поток клиентов (+1 гость в день), шанс эксклюзивных
 * гостей и VIP-клиентов, а также на чаевые.
 */
export interface InterestTierDef {
  min: number;
  label: string;
  hint: string;
  /** Надбавка к чаевым (доля от оплаты). */
  tipPct: number;
  /** Дополнительный клиент в расписании дня. */
  extraClient: boolean;
  /** Надбавка к шансу эксклюзивного гостя. */
  exoticBonus: number;
  /** Шанс VIP-гостя среди обычных клиентов дня. */
  vipChance: number;
}

export const INTEREST_MAX = 100;
export const INTEREST_DEFAULT = 20;

export const INTEREST_TIERS: InterestTierDef[] = [
  {
    min: 0,
    label: i18n('Слух по району'),
    hint: i18n('Клиенты присматриваются к салону'),
    tipPct: 0,
    extraClient: false,
    exoticBonus: 0,
    vipChance: 0,
  },
  {
    min: 35,
    label: i18n('Любопытные гости'),
    hint: i18n('+2% к чаевым, выше шанс VIP-гостя'),
    tipPct: 0.02,
    extraClient: false,
    exoticBonus: 0.05,
    vipChance: 0.12,
  },
  {
    min: 60,
    label: i18n('Мода на салон'),
    hint: i18n('+1 клиент в день, +4% к чаевым, чаще эксклюзивные гости и VIP'),
    tipPct: 0.04,
    extraClient: true,
    exoticBonus: 0.12,
    vipChance: 0.24,
  },
  {
    min: 85,
    label: i18n('Местная знаменитость'),
    hint: i18n('+1 клиент в день, +6% к чаевым, много эксклюзивных гостей и VIP'),
    tipPct: 0.06,
    extraClient: true,
    exoticBonus: 0.2,
    vipChance: 0.36,
  },
];

export function interestTier(value: number): InterestTierDef {
  let cur = INTEREST_TIERS[0];
  for (const t of INTEREST_TIERS) if (value >= t.min) cur = t;
  return cur;
}

/** Уровень «по инерции»: к нему интерес тянется в начале нового дня. */
export function interestBaseline(reputation: number): number {
  return Math.round(Math.min(50, Math.max(10, reputation * 10)));
}

/** Мягкое затухание интереса к началу нового дня (не ниже уровня репутации). */
export function decayInterest(interest: number, reputation: number): number {
  const base = interestBaseline(reputation);
  if (interest <= base) return Math.round(interest);
  return Math.max(base, Math.round(base + (interest - base) * 0.85));
}

export const INTEREST_HOWTO =
  i18n('Интерес растёт от отзывов, исполненных пожеланий, новых гостей, VIP и обустройства салона. С высоким интересом приходит больше клиентов, чаще заглядывают эксклюзивы и VIP, а чаевые щедрее.');

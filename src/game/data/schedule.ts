import type { PetId, ThemeId } from '../types';
import { genClientId, genExoticId } from './generator';
import { EXOTIC_ORDER, PET_ORDER } from './pets';
import { seededRandom } from './quests';
import { interestTier } from './interest';
import { DAY_EVENTS, eventForDay } from './events';
import { getLang, i18n } from '../i18n';

/** Доля «старых знакомых» (фиксированные питомцы) среди обычных клиентов дня. */
const FIXED_CHANCE = 0.35;

export interface Slot {
  /** Время прихода клиента в игровых минутах от полуночи (может быть > 1440 для ночной смены). */
  minute: number;
  petId: PetId;
  night: boolean;
  /** VIP-гость (v1.12): два пожелания, +30% монет, больше опыта и репутации. */
  vip?: boolean;
  /** VIP-заказ сети (v1.33): клиент из лучшего филиала, «Провести самому» — крупный гонорар сверху. */
  vipOrder?: boolean;
}

export const OPEN_MINUTE = 10 * 60; // 10:00
export const CLOSE_MINUTE = 22 * 60; // 22:00
export const NIGHT_END_MINUTE = 24 * 60 + 5; // 00:05 следующих суток

const DAY_START = 10 * 60;
const DAY_LAST_SLOT = 20 * 60 + 50; // 20:50

/** Репутация салона (0..5) определяет поток клиентов и размер чаевых. */
export function reputationTier(rep: number): { label: string; hint: string } {
  if (rep >= 4.3) return { label: i18n('Салон мечты'), hint: i18n('Клиенты идут потоком, чаевые щедрые') };
  if (rep >= 3.6) return { label: i18n('Популярный салон'), hint: i18n('+1 клиент в день и больше чаевых') };
  if (rep >= 2.9) return { label: i18n('Уютный салон'), hint: i18n('Стабильный поток клиентов') };
  return { label: i18n('Новичок'), hint: i18n('Чаевых меньше — держите 3★ без паник; выше репутацию ведут украшения, уход, мебель и эксклюзивы') };
}

/** Надбавка к чаевым от репутации (доля от базовой оплаты). */
export function reputationTip(rep: number): number {
  if (rep >= 4.3) return 0.08;
  if (rep >= 3.6) return 0.05;
  if (rep >= 2.9) return 0.02;
  return -0.04;
}

/**
 * Расписание клиентов на день: детерминировано для дня, уровня, репутации
 * и интереса клиентов (v1.12: высокий интерес добавляет гостя, эксклюзивов и VIP).
 */
export function buildDaySchedule(day: number, level: number, mode247: boolean, reputation = 3, interest = 20, legendRank = 1): Slot[] {
  const iTier = interestTier(interest);
  const rnd = seededRandom(day * 104729 + 7);
  const slots: Slot[] = [];

  if (day === 1) {
    // Первый день — знакомство со всеми четырьмя питомцами.
    const minutes = [600, 795, 990, 1185]; // 10:00, 13:15, 16:30, 19:45
    const pets: PetId[] = ['luna', 'barsik', 'mia', 'archi'];
    minutes.forEach((m, i) => slots.push({ minute: m, petId: pets[i], night: false }));
    return slots;
  }

  let count = 4;
  if (level >= 2) count += 1;
  if (reputation >= 3.6) count += 1; // высокая репутация приводит дополнительного клиента
  if (level >= 4 && day % 3 === 0) count += 1;
  if (iTier.extraClient) count += 1; // «Мода на салон» и выше: +1 гость в день
  count = Math.min(count, 8);

  const gap = count > 1 ? (DAY_LAST_SLOT - DAY_START) / (count - 1) : 0;
  let prev: PetId | null = null;
  for (let i = 0; i < count; i++) {
    // старые знакомые (фиксированные питомцы) чередуются со свежими сгенерированными клиентами
    const pet: PetId = rnd() < FIXED_CHANCE ? pickPet(rnd, prev) : genClientId(day * 10007 + i * 7919 + 13);
    prev = pet;
    const minute = Math.round((DAY_START + gap * i) / 5) * 5;
    slots.push({ minute, petId: pet, night: false });
  }

  // эксклюзивные экзотические клиенты — с 3 уровня, не в первый день
  // VIP-гость: гарантирован в «День VIP-гостя», иначе — шанс от интереса клиентов
  assignVipSlot(slots, day, level, iTier.vipChance);

  slots.push(...exoticSlotsForDay(day, level, interest, legendRank));

  if (mode247) {
    const nightPets = nightShiftPets(day);
    slots.push({ minute: 22 * 60 + 5, petId: nightPets[0], night: true });
    slots.push({ minute: 23 * 60 + 20, petId: nightPets[1], night: true });
  }
  slots.sort((a, b) => a.minute - b.minute);
  return slots;
}

/** Минимальный уровень салона для эксклюзивных клиентов. */
export const EXOTIC_MIN_LEVEL = 3;

/**
 * Эксклюзивные клиенты дня (экзотика: енот, агама, морская свинка).
 * Появляются с 3 уровня: шанс растёт с уровнем (45% → 80%), с 6 уровня может прийти второй.
 * Детерминированы днём и уровнем.
 */
export function exoticSlotsForDay(day: number, level: number, interest = 20, legendRank = 1): Slot[] {
  if (day < 2 || level < EXOTIC_MIN_LEVEL) return [];
  const rnd = seededRandom(day * 4099 + 31);
  // v1.31: ранги легенды (опыт после 9 уровня) приводят редких гостей чаще
  const legendBonus = Math.max(0, Math.min(4, legendRank - 1)) * 0.05;
  const chance = Math.min(0.95, 0.45 + 0.1 * (level - EXOTIC_MIN_LEVEL) + interestTier(interest).exoticBonus + legendBonus);
  if (rnd() > chance) return [];
  const out: Slot[] = [];
  // экзотика генерируется (енота, агамы, свинки, кролики, ежи) — изредка заглядывают и старые знакомые
  const pickExotic = (k: number): PetId => {
    if (rnd() < 0.25) {
      const pool = k === 0 ? EXOTIC_ORDER : EXOTIC_ORDER.filter((p) => p !== out[0]?.petId);
      return pool[Math.floor(rnd() * pool.length) % pool.length];
    }
    return genExoticId(day * 131071 + k * 7919 + 97);
  };
  // второй элитный "слот" — вечером, до закрытия (21:15 и 21:45)
  const minutes = [21 * 60 + 15, 21 * 60 + 45];
  out.push({ minute: minutes[0], petId: pickExotic(0), night: false });
  if ((level >= 6 || legendRank >= 3) && rnd() < Math.min(0.8, 0.35 + Math.max(0, legendRank - 1) * 0.08)) {
    out.push({ minute: minutes[1], petId: pickExotic(1), night: false });
  }
  return out;
}

/** Помечает одного обычного гостя дня как VIP (не трогая порядок остальных клиентов). */
function assignVipSlot(slots: Slot[], day: number, level: number, vipChance: number): void {
  if (day < 2 || slots.length === 0) return;
  let idx = -1;
  if (DAY_EVENTS[eventForDay(day)].vipGuaranteed) {
    idx = Math.floor(slots.length / 2);
  } else if (level >= 2 && vipChance > 0) {
    const rnd = seededRandom(day * 7919 + 53);
    if (rnd() < vipChance) idx = Math.floor(rnd() * slots.length) % slots.length;
  }
  if (idx >= 0 && slots[idx]) slots[idx].vip = true;
}

function pickPet(rnd: () => number, prev: PetId | null): PetId {
  const pool = prev ? PET_ORDER.filter((p) => p !== prev) : PET_ORDER;
  return pool[Math.floor(rnd() * pool.length)];
}

export function nightShiftPets(day: number): [PetId, PetId] {
  // ночная смена тоже с новыми клиентами
  return [genClientId(day * 50021 + 401), genClientId(day * 50021 + 977)];
}

/** Тема освещения по игровым часам. */
export function themeForClock(clock: number): ThemeId {
  const m = ((clock % 1440) + 1440) % 1440;
  const h = m / 60;
  if (h >= 22 || h < 5) return 'night';
  if (h < 13) return 'morning';
  if (h < 17) return 'day';
  return 'evening';
}

export function formatClock(clock: number): string {
  const total = Math.floor(((clock % 1440) + 1440) % 1440);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const START_DATE_UTC = Date.UTC(2026, 11, 23); // день 1 — 23 декабря 2026
const DAY_MS = 24 * 60 * 60 * 1000;

/** Дата игрового дня: «23 декабря, ср». */
export function formatDate(day: number): string {
  const date = new Date(START_DATE_UTC + (day - 1) * DAY_MS);
  const en = getLang() === 'en';
  try {
    const fmt = new Intl.DateTimeFormat(en ? 'en-US' : 'ru-RU', {
      day: 'numeric',
      month: 'long',
      weekday: 'short',
      timeZone: 'UTC',
    }).format(date);
    return en ? fmt : fmt.replace(' г.', '');
  } catch {
    return i18n('День {0}', [day]);
  }
}

/** Ближайший подходящий слот для старта дня (для тестов и отладки). */
export function slotsSummary(slots: Slot[]): string {
  return slots.map((s) => `${formatClock(s.minute)} ${s.petId}${s.night ? i18n(' (ночь)') : ''}`).join(' → ');
}

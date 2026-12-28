/**
 * «Пожелания гостей» (v1.12): у каждого клиента на визит есть личная просьба
 * (у VIP и эксклюзивных гостей — две). Пожелание видно в карточке клиента слева
 * и в окне заказа, отмечается галочкой, как только выполнено.
 *
 * За каждое исполненное пожелание гость щедрее: +8% к чаевым, +10% к опыту,
 * +4 к интересу клиентов; некоторые события дня дают ещё и монеты.
 * Пожелания выбираются детерминированно (день + слот) из доступных игроку:
 * лакомства, игрушки, украшения и специальный уход предлагаются только если
 * они есть в запасе.
 */
import type { PetDef } from '../types';
import { seededRandom } from './quests';
import { i18n } from '../i18n';

export type WishId =
  | 'petting'
  | 'calm'
  | 'swift'
  | 'no_panic'
  | 'treat'
  | 'toy'
  | 'accessory'
  | 'care_premium'
  | 'cabinet'
  | 'dryer';

/** Состояние визита, по которому определяется выполнение пожелания. */
export interface WishContext {
  petCount: number;
  calmAvg: number;
  elapsed: number;
  parTime: number;
  panics: number;
  treatUsed: boolean;
  toyUsed: boolean;
  styleId: string | null;
  careId: string | null;
  dryMethod: 'dryer' | 'cabinet' | null;
}

/** Что из «лавки мелочей» есть в запасе у игрока. */
export interface WishAvail {
  treat: boolean;
  toy: boolean;
  accessory: boolean;
  care: boolean;
}

export interface WishDef {
  id: WishId;
  /** Короткая подпись для планшета клиента (≤ 12 символов). */
  short: string;
  /** Полный текст пожелания для окна заказа. */
  label: (def: PetDef) => string;
  icon: string;
  bg: string;
  fg: string;
  hint: string;
  /** Требуемый товар из лавки (если есть). */
  needs?: keyof WishAvail;
  done: (c: WishContext) => boolean;
}

export const WISH_PETTING = 5;
export const WISH_CALM = 78;
export const WISH_REWARD_TIP = 0.08;
export const WISH_REWARD_XP = 0.1;
export const WISH_REWARD_INTEREST = 4;

export const WISHES: Record<WishId, WishDef> = {
  petting: {
    id: 'petting',
    short: i18n('Почеши 5 раз'),
    label: () => i18n('Почеши за ушком {0} раз', [WISH_PETTING]),
    icon: 'icon_heart',
    bg: '#fdeaf2',
    fg: '#b6547c',
    hint: i18n('Гладь питомца в пузыре-сердечке'),
    done: (c) => c.petCount >= WISH_PETTING,
  },
  calm: {
    id: 'calm',
    short: i18n('Спокойствие'),
    label: () => i18n('Проведи визит со спокойствием {0}%+', [WISH_CALM]),
    icon: 'icon_sun',
    bg: '#fff2dc',
    fg: '#b06a1e',
    hint: i18n('Следи за шкалой спокойствия'),
    done: (c) => c.calmAvg >= WISH_CALM,
  },
  swift: {
    id: 'swift',
    short: i18n('Успей в срок'),
    label: (def) => i18n('Уложись в {0} секунд', [def.parTime]),
    icon: 'icon_clock',
    bg: '#e6f4fe',
    fg: '#2f7cb8',
    hint: i18n('Работай без пауз'),
    done: (c) => c.elapsed <= c.parTime,
  },
  no_panic: {
    id: 'no_panic',
    short: i18n('Без паник'),
    label: () => i18n('Ни одной паники за визит'),
    icon: 'icon_star',
    bg: '#eef7e9',
    fg: '#3e8f6b',
    hint: i18n('Не доводи питомца до паники'),
    done: (c) => c.panics === 0,
  },
  treat: {
    id: 'treat',
    short: i18n('Лакомство'),
    label: () => i18n('Угости питомца лакомством'),
    icon: 'icon_gift',
    bg: '#fff0df',
    fg: '#c06a26',
    hint: i18n('Кнопка лакомства под сердечком'),
    needs: 'treat',
    done: (c) => c.treatUsed,
  },
  toy: {
    id: 'toy',
    short: i18n('Игрушка'),
    label: () => i18n('Поиграй с питомцем игрушкой'),
    icon: 'icon_sparkle',
    bg: '#eef0ff',
    fg: '#5a66c8',
    hint: i18n('Кнопка игрушки под сердечком'),
    needs: 'toy',
    done: (c) => c.toyUsed,
  },
  accessory: {
    id: 'accessory',
    short: i18n('Украшение'),
    label: () => i18n('Надень украшение в финале'),
    icon: 'icon_star',
    bg: '#fdeaf2',
    fg: '#b6547c',
    hint: i18n('Выбери украшение в конце визита'),
    needs: 'accessory',
    done: (c) => !!c.styleId,
  },
  care_premium: {
    id: 'care_premium',
    short: i18n('Средство'),
    label: () => i18n('Нанеси специальное средство ухода'),
    icon: 'icon_care',
    bg: '#eafaf4',
    fg: '#2f7d62',
    hint: i18n('На этапе «Уход» выбери средство из лавки'),
    needs: 'care',
    done: (c) => !!c.careId && c.careId !== 'care_base',
  },
  cabinet: {
    id: 'cabinet',
    short: i18n('Шкаф'),
    label: () => i18n('Высуши в тихом сушильном шкафу'),
    icon: 'icon_cabinet',
    bg: '#eafaf4',
    fg: '#2f7d62',
    hint: i18n('Тихий шкаф на этапе сушки'),
    done: (c) => c.dryMethod === 'cabinet',
  },
  dryer: {
    id: 'dryer',
    short: i18n('Фен'),
    label: () => i18n('Высуши тёплым феном'),
    icon: 'icon_dryer',
    bg: '#eef0ff',
    fg: '#5a66c8',
    hint: i18n('Обычный фен на этапе сушки'),
    done: (c) => c.dryMethod === 'dryer',
  },
};

export const WISH_ORDER: WishId[] = [
  'petting',
  'calm',
  'swift',
  'no_panic',
  'treat',
  'toy',
  'accessory',
  'care_premium',
  'cabinet',
  'dryer',
];

export function wishLabel(id: WishId, def: PetDef): string {
  return WISHES[id].label(def);
}

/** Детерминированный выбор пожеланий визита из доступных игроку. */
export function pickWishes(def: PetDef, seed: number, count: number, avail: WishAvail): WishId[] {
  void def;
  const pool = WISH_ORDER.filter((id) => {
    const w = WISHES[id];
    return !w.needs || avail[w.needs];
  });
  const rnd = seededRandom(Math.max(1, Math.floor(seed)));
  const out: WishId[] = [];
  const limit = Math.min(count, pool.length);
  while (out.length < limit && pool.length > 0) {
    const idx = Math.floor(rnd() * pool.length) % pool.length;
    const id = pool[idx];
    pool.splice(idx, 1);
    // сушка феном и тихим шкафом — взаимоисключающие пожелания
    if ((id === 'dryer' && out.includes('cabinet')) || (id === 'cabinet' && out.includes('dryer'))) continue;
    out.push(id);
  }
  return out;
}

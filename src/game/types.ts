/** Общие типы игры «Груминг-салон «Лапки и бантики»». */

export type PetId = string;

export type PetKind = 'cat' | 'dog';

/** Архетип рисования питомца (обычные породы и экзотика). */
export type PetArchetype =
  | 'cat'
  | 'catFluffy'
  | 'dogCorgi'
  | 'dogPoodle'
  | 'dogBulldog'
  | 'dogSpitz'
  | 'raccoon'
  | 'lizard'
  | 'guinea'
  | 'rabbit'
  | 'hedgehog';

export type CoatPattern = 'plain' | 'stripes' | 'socks' | 'tuxedo' | 'patches' | 'points';

/** Палитра и узор окраса для генерируемых клиентов. */
export interface PetCoat {
  fur: [string, string, string];
  belly: [string, string];
  pom: [string, string];
  iris: [string, string];
  collar: [string, string];
  accent?: [string, string];
  stripe?: [string, string];
  pattern?: CoatPattern;
  /** Словесное описание окраса («рыжий полосатый»). */
  desc?: string;
}

/** Особенности характера питомца, влияющие на геймплей. */
export type TriggerId = 'dryer_fear' | 'water_dislike' | 'impatient' | 'love_petting' | 'water_lover' | 'heat_lover';

/**
 * Этапы обслуживания одного клиента.
 * Маршрут у каждого визита свой (см. data/routine.ts): гигиена, стрижка, уход.
 */
export type StageId =
  | 'intro'
  | 'ears'
  | 'nails'
  | 'cut'
  | 'scissors'
  | 'comb'
  | 'wash'
  | 'care'
  | 'towel'
  | 'dry'
  | 'cabinet'
  | 'finish';

export type Expression = 'happy' | 'normal' | 'worried' | 'scared';

export type ThemeId = 'morning' | 'day' | 'evening' | 'night';

export type FurState = 'shaggy' | 'trimmed';

export type DryMethod = 'dryer' | 'cabinet';

export type UpgradeId =
  | 'clipper'
  | 'shampoo'
  | 'towel'
  | 'dryer'
  | 'cabinet'
  | 'interior'
  | 'aroma'
  | 'staff'
  | 'mode247';

export interface PetDef {
  id: PetId;
  name: string;
  /** Имя в родительном падеже («шерсть Луны»). */
  nameGen: string;
  kind: PetKind;
  breed: string;
  blurb: string;
  triggers: TriggerId[];
  likes: string;
  collarColor: string;
  /** Длинная шерсть: питомцу нужна финальная ровность ножницами. */
  longHair: boolean;
  /** Уходовое средство, которое наносим после мытья. */
  careProduct: string;
  /** Архетип арта и окрас (для сгенерированных клиентов). */
  archetype?: PetArchetype;
  coat?: PetCoat;
  /** Эксклюзивный клиент (экзотический питомец): приходит в мид/лейтгейме и даёт больше наград. */
  exotic?: boolean;
  /** Множитель опыта за отличный визит эксклюзивного клиента. */
  xpMult?: number;
  /** Вес обновления репутации (эксклюзивы влияют сильнее). */
  repWeight?: number;
  /** Базовая награда монетами за визит. */
  reward: number;
  /** Эталонное время обслуживания (сек) для бонуса за скорость. */
  parTime: number;
  reviews: Record<1 | 2 | 3, string>;
}

export interface RewardResult {
  stars: 1 | 2 | 3;
  coins: number;
  baseCoins: number;
  tip: number;
  bonus: number;
  xp: number;
  avgCalm: number;
  panics: number;
  elapsed: number;
  review: string;
  dryMethod: DryMethod;
  triggerBonus: number;
  night: boolean;
  /** Маршрут процедур этого визита (для истории/тестов). */
  route?: StageId[];
  /** Эксклюзивный клиент и получен ли эксклюзивный бонус (всё прошло хорошо). */
  exotic?: boolean;
  exoticBonus?: boolean;
  /** Вес обновления репутации за этот визит. */
  repWeight?: number;
  /** Первая встреча с клиентом (новый знакомый). */
  firstMeet?: boolean;
  clientId?: string;
  /** Выбранное уходовое средство и украшение (лавка мелочей). */
  careId?: string;
  styleId?: string;
  /** Бонус к опыту от средства и украшения (доля: 0.15 = +15%). */
  bonusXpPct?: number;
  /** Дополнительный бонус к репутации за средства и украшения. */
  repExtra?: number;
  /** Пожелания гостя этого визита и выполнены ли они (v1.12). */
  wishes?: Array<{ id: string; label: string; done: boolean; icon: string }>;
  wishesDone?: number;
  wishesTotal?: number;
  /** VIP-гость: два пожелания и +30% к награде. */
  vip?: boolean;
  vipBonus?: boolean;
  /** Событие дня и его вклад (монеты за пожелания). */
  eventId?: string;
  wishCoins?: number;
  /** Интерес клиентов: сколько прибавилось за визит и итоговое значение. */
  interestGain?: number;
  interest?: number;
  /** Первый визит дня (v1.29): доплата ×2 к оплате за визит (сколько монет добавлено сверху). */
  firstVisitBonus?: number;
  /** VIP-заказ сети (v1.33): гость из самого дорогого филиала и его гонорар за личный визит. */
  vipOrder?: boolean;
  vipOrderBonus?: number;
}

export interface QuestState {
  templateId: string;
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
}

export interface PawSnapshot {
  x: number;
  y: number;
  done: boolean;
}

export interface Snapshot {
  scene: string;
  modal: string | null;
  day: number;
  clock: number;
  theme: ThemeId;
  coins: number;
  stars: number;
  level: number;
  xp: number;
  stage: StageId | null;
  petId: PetId | null;
  fur: number;
  /** Колтуны (v1.21): 1 → 0, пока пуходёрка не распутала. */
  comb: number;
  dirt: number;
  wet: number;
  dry: number;
  calm: number;
  panics: number;
  drying: DryMethod | null;
  servedToday: number;
  queueLeft: number;
  modalOpen: boolean;
  /** Открыта ли немодальная карточка заказа (этап intro). */
  clientCardOpen: boolean;
  /** Карточка клиента слева (клипборд) свёрнута за левый край (остался только язычок со стрелочкой). */
  clipboardCollapsed: boolean;
  /** Камера салона: центр обзора (в мировых единицах), масштаб относительно базового и минимальный масштаб (обзор зала). */
  camX: number;
  camY: number;
  camZoom: number;
  camMinZoom: number;
  /** Вьюпорт вкладки «Обстановка»: текущий масштаб и центр обзора. */
  decorZoom: number;
  decorViewX: number;
  decorViewY: number;
  /** Маршрут текущего клиента и индекс текущего этапа. */
  route: StageId[];
  routeIdx: number;
  /** Прогресс текущего этапа 0..1 (для универсальных проверок). */
  stepProgress: number;
  /** Зона «простоя» между клиентами (свободное время на обустройство). */
  idle: boolean;
  idleLeft: number;
  /** Виден ли питомец на сцене (v1.30: обслуженный гость уходит из зала). */
  petVisible: boolean;
  /** Коготки: сколько подстрижено из 4 и координаты целей. */
  nailsDone: number;
  paws: PawSnapshot[];
  /** Эксклюзивный ли клиент и его особенности характера. */
  exotic: boolean;
  triggers: TriggerId[];
  /** v1.12: интерес клиентов салона, событие дня, VIP-гость и его пожелания. */
  interest: number;
  interestTier: string;
  eventId: string;
  eventName: string;
  vip: boolean;
  wishes: Array<{ id: string; short: string; label: string; done: boolean }>;
  /** Свобода выбора: средство на этапе ухода, украшение в финале, лакомство/игрушка. */
  careId: string | null;
  styleId: string | null;
  treatUsed: boolean;
  toyUsed: boolean;
  /** «Обустройство салона»: расширение, расстановка мебели, сотрудники. */
  space: number;
  decorPlaced: Record<string, string>;
  decorOwned: string[];
  employees: string[];
  decorBonuses: { calmDecay: number; tipPct: number; xpPct: number; rep: number };
  lastReward: RewardResult | null;
  lastError: string | null;
}

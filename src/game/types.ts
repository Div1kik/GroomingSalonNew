/** Общие типы игры «Груминг-салон «Лапки и бантики»». */

export type PetId = 'luna' | 'barsik' | 'mia' | 'archi';

export type PetKind = 'cat' | 'dog';

/** Особенности характера питомца, влияющие на геймплей. */
export type TriggerId = 'dryer_fear' | 'water_dislike' | 'impatient' | 'love_petting';

/** Этапы обслуживания одного клиента. */
export type StageId = 'intro' | 'cut' | 'wash' | 'towel' | 'dry' | 'cabinet' | 'finish';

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
  kind: PetKind;
  breed: string;
  blurb: string;
  triggers: TriggerId[];
  likes: string;
  collarColor: string;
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
}

export interface QuestState {
  templateId: string;
  title: string;
  target: number;
  progress: number;
  reward: number;
  claimed: boolean;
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
  lastReward: RewardResult | null;
  lastError: string | null;
}

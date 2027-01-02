import Phaser from 'phaser';
import { analytics } from '../systems/Analytics';
import { addSvgTexture, avatarKey, decorTexturesReady, ensureDecorTextures, ensurePetTextures, ensureWearTextures, EQ_SIZE, evictPetTextures, salonBackgroundView, shelfItemDefs, shelfItemSpots, shelfLayout, SHELF_ITEM_ART, SHELF_ITEM_KEYS, type BgView, type ShelfItemId, type ShelfItemSpot } from '../art';
import { ALL_PET_ORDER, getPetDef, TRIGGERS } from '../data/pets';
import {
  STAGE_INFO,
  routineIndex,
  isWorkStage,
  routineFor,
  routineText,
  type WorkStageId,
} from '../data/routine';
import { AD_EXTRA_COINS, AD_EXTRA_COINS_PER_DAY, AD_PLACEMENTS, VK_KIT, dayAdBonus, type AdPlacementId } from '../data/economy';
import { UNLOCK_DEFS, UNLOCK_IDS, unlockRequirementText, unlockTitle, type UnlockId } from '../data/unlocks';
import { AGE_RATING, COMPANY_NAME } from '../company';
import {
  AD_BUNDLE,
  AD_BUNDLE_IDS,
  CARE_ORDER,
  ITEM_BY_ID,
  SHOP_ORDER,
  STYLE_ORDER,
  TOY_ORDER,
  TREAT_ORDER,
  calmItemGain,
  itemEffectText,
  type ItemDef,
} from '../data/items';
import { GOALS, questTitle, weekOfDay } from '../data/quests';
import { MAX_RENO, STYLES, TROPHIES, TROPHY_BY_ID, ZONES, type StyleId, type ZoneId } from '../data/renovation';
import { ACHIEVEMENT_BY_ID, tierName } from '../data/achievements';
import { GUESTS_PER_DAY, buildLeaderboard, guestsForDay, type GuestDef } from '../data/social';
import {
  DECOR_BY_ID,
  DECOR_ITEMS,
  DECOR_KIND_LABEL,
  DECOR_PACK_LABEL,
  DECOR_PACK_ORDER,
  DECOR_SLOTS,
  DECOR_SLOT_BY_ID,
  EMPLOYEES,
  EMPLOYEE_BY_ID,
  MAX_SPACE,
  SPACE_TIERS,
  decorEffectText,
  decorFitsSlot,
  employeeCapacity,
  employeeEffectText,
  unlockedSlotCount,
  type DecorSlotDef,
} from '../data/decor';
import { OPEN_MINUTE, formatClock, formatDate, reputationTier, reputationTip, themeForClock, type Slot } from '../data/schedule';
import { LEVEL_UNLOCKS, MAX_LEVEL, UPGRADES, legendProgress, levelProgress } from '../data/upgrades';
import { interestTier } from '../data/interest';
import { DAY_EVENTS, eventDefForDay, eventForDay, type DayEventId } from '../data/events';
import {
  WISHES,
  WISH_REWARD_INTEREST,
  WISH_REWARD_TIP,
  WISH_REWARD_XP,
  pickWishes,
  wishLabel,
  type WishAvail,
  type WishContext,
  type WishId,
} from '../data/wishes';
import { Fx } from '../gameplay/Fx';
import { PetActor } from '../gameplay/PetActor';
import { audio, type LoopName } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import type { PlatformHooks } from '../systems/Storage';
import { resetOverlay, viewport } from '../systems/Viewport';
import type { PetDef, PetId, StageId, ThemeId, RewardResult, Snapshot, DryMethod, PawSnapshot } from '../types';
import { addCard, addCloseButton, addModalHeader, openHowToModal } from '../ui/infoModals';
import { addSoundControls } from '../ui/soundPanel';
import { MinigamesUI } from '../ui/minigames';
import { addText, bakePanel, COLORS, drawPanel, ensureBarTexture, ensureRingTexture, iconButton, ModalHost, showToast, UIButton } from '../ui/widgets';
import { canonicalRu, i18n, lc } from '../i18n';

/* ============================ Константы сцены ============================ */

const STAGE_X = 640;
const TABLE_BOTTOM_Y = 650;
const TABLE_FEET_Y = 476;
const MAT_CENTER_Y = 612;
const FLOOR_FEET_Y = 604;
const TUB_BOTTOM_Y = 668;
const TUB_FEET_Y = 634;
const CAB_BOTTOM_Y = 670;
const CAB_FEET_Y = 640;
const STAFF_X = 452;
const STAFF_FEET_Y = 664;
/** Рабочие места наёмных сотрудников в зале: справа от столика, чуть глубже переднего плана. */
const EMPLOYEE_SPOTS: Record<string, { x: number; feetY: number; scale: number; depth: number }> = {
  liza: { x: 952, feetY: 606, scale: 0.6, depth: 258 },
  max: { x: 1225, feetY: 614, scale: 0.63, depth: 259 },
};
const CALM_X = 842;
const CALM_Y = 336;
/** Смещение рабочей части инструмента от центра его картинки 160×160 (в единицах текстуры). */
const TOOL_ANCHOR: Record<string, { x: number; y: number }> = {
  // смещение рабочей части (лезвия, губки, полотенца, сопла) от центра картинки 160×160
  tool_clipper: { x: -18, y: -36 },
  tool_sponge: { x: 3, y: 17 },
  tool_towel: { x: 0, y: -4 },
  tool_dryer: { x: -46, y: 2 },
  tool_cotton: { x: -4, y: -4 },
  tool_nails: { x: -12, y: -8 },
  tool_scissors: { x: -28, y: 10 },
  tool_comb: { x: -14, y: -4 },
  tool_care: { x: -14, y: -4 },
};
const BUBBLE_RADIUS = 60;
/** Зона, в которой «работает» инструмент (питомец в центре сцены). */
const WORK_RECT = new Phaser.Geom.Rectangle(516, 170, 250, 440);
/**
 * Зона ватного диска (v1.15): чистим мордочку, а не всю шерсть.
 * Голова питомца на столике (STAGE_X, TABLE_FEET_Y) занимает примерно 584..696 × 224..338 —
 * овальная зона с запасом на щёчки и ушки.
 */
const FACE_ZONE = { x: STAGE_X, y: 292, rx: 72, ry: 66 };
function inFaceZone(x: number, y: number): boolean {
  const dx = (x - FACE_ZONE.x) / FACE_ZONE.rx;
  const dy = (y - FACE_ZONE.y) / FACE_ZONE.ry;
  return dx * dx + dy * dy <= 1;
}
/** Точки лапок для стрижки когтей: смещения от «ног» питомца на столике. */
const PAW_OFFSETS: Array<{ x: number; y: number }> = [
  { x: -46, y: -44 },
  { x: 46, y: -44 },
  { x: -88, y: -16 },
  { x: 88, y: -16 },
];
const PAW_RADIUS = 46;

/** Вкладки окна «Ремонт и гости». */
type RenoTab = 'zones' | 'styles' | 'collection' | 'social' | 'items';
/** Вкладки окна «Обустройство салона». */
type DecorTab = 'place' | 'shop' | 'space';
/**
 * Вкладка «Обстановка»: окно-вьюпорт салона. Квадрат 720×405 (16:9) показывает базовый
 * зал 1280×720 (масштаб PV_FIT); колесо/кнопки/щипок меняют масштаб, перетаскивание
 * двигает обзор по всему салону (вместе с расширенными крыльями).
 */
const PV_X0 = -524;
const PV_Y0 = -166;
const PV_W = 720;
const PV_H = 405;
const PV_FIT = PV_W / 1280;
const PV_ZOOM_MIN = 1;
const PV_ZOOM_MAX = 3;
/** Правая панель выбора мебели во вкладке «Обстановка». */
const DP_X = 210;
const DP_Y = PV_Y0;
const DP_W = 336;
const DP_H = 466;

/**
 * Камера салона: «мир» растёт вместе с расширением зала, а масштаб обзора уменьшается.
 * zoom — минимальный (и стартовый) масштаб относительно базовой вписанной раскладки:
 * 1 — весь базовый зал 1280×720; меньше единицы — больше обзора (видны крылья салона).
 */
const CAM_WORLD: Array<{ left: number; top: number; right: number; bottom: number; zoom: number }> = [
  { left: 0, top: 0, right: 1280, bottom: 720, zoom: 1 },
  { left: -443, top: 0, right: 1550, bottom: 880, zoom: 0.9 },
  { left: -800, top: 0, right: 1890, bottom: 1020, zoom: 0.82 },
];
/**
 * Сколько игровых минут проходит за секунду реального времени.
 * Замедлено (было 0.9): день идёт неспешно, между клиентами есть «свободная минутка».
 */
const MIN_PER_SEC = 0.45;
/** «Свободная минутка» между клиентами: сколько реальных секунд ждём следующего гостя. */
const IDLE_SEC = 16;
/** Размеры планшета клиента (карточка слева внизу). */
const CLIP_W = 314;
const CLIP_H = 338;
/** Бонус монетами за первый визит нового клиента (книга знакомств). */
const NEW_CLIENT_BONUS = 15;
/**
 * Работа инструментом засчитывается, только если им реально водят:
 * «зажать и ждать» больше не продвигает процедуру. Скользящее окно ~0.14 с
 * накапливает пройденный указателем путь; порог — 8 px за окно (≈ 57 px/с).
 */
const MOVE_WINDOW_SEC = 0.14;
const MOVE_MIN = 8;
/** Небольшой бонус к скорости за активное движение — компенсирует паузы между взмахами. */
const WORK_MOVE_BOOST = 1.15;
/** Кнопки «лакомство» и «игрушка» под сердечком-пузырём. */
const TRAY_Y = CALM_Y + 108;
const TRAY_DX = 37;

const hex = (c: string): number => Phaser.Display.Color.HexStringToColor(c).color;

/** Событие дня по его номеру (v1.12). */
function todayEvent(day: number) {
  return eventDefForDay(day);
}

interface ClientRuntime {
  petId: PetId;
  def: PetDef;
  slot: Slot;
  stage: StageId;
  /** Индивидуальный маршрут процедур и индекс текущего этапа в нём. */
  route: StageId[];
  routeIdx: number;
  /** 1 — лохматый, 0 — подстрижен. */
  fur: number;
  /** 1 — грязный, 0 — чистый. */
  dirt: number;
  /** 1 — мокрый, 0 — вытертый. */
  wet: number;
  /** 1 — мокрый, 0 — сухой. */
  dry: number;
  /** Прогресс новых этапов: 1 → 0 (глазки/ушки, колтуны, ножницы, уходовое средство). */
  ears: number;
  comb: number;
  scissors: number;
  care: number;
  /** Коготки: 0..1 — доля подстриженных лапок. */
  nailsDone: number;
  nails: boolean[];
  calm: number;
  calmSum: number;
  calmTime: number;
  panics: number;
  panicked: boolean;
  panicTimer: number;
  stressTimer: number;
  stageTime: number;
  totalTime: number;
  petCount: number;
  dryMethod: DryMethod | null;
  panicDuringWash: boolean;
  /** За рекламу уже начислен ×2 бонус за этого клиента. */
  adDoubled: boolean;
  /** Лавка мелочей: выбранное средство, украшение, использованные лакомство/игрушка. */
  careId: string | null;
  styleId: string | null;
  styleChosen: boolean;
  treatUsed: boolean;
  toyUsed: boolean;
  /** Игрушка: остаток секунд «антистресса» и множитель потерь спокойствия. */
  guardTimer: number;
  guardMult: number;
  /** Пожелания гостя на визит (v1.12) и их живое состояние. */
  wishes: WishId[];
  wishLive: boolean[];
  wishAnnounced: boolean[];
}

/**
 * Основная игровая сцена: рабочий день салона 10:00–22:00,
 * обслуживание клиентов (стрижка → мытьё → вытирание → сушка),
 * механика спокойствия, награды, задания, апгрейды, персонал и режим 24/7.
 *
 * Адаптивность: мир 1280×720 + «вылет» фона, камера вписывает безопасную зону,
 * HUD собран в контейнеры с якорями (левый/центр/правый/нижний край видимой области).
 */
/** Подсказка-обучалка первого визита для этапа ухода (v1.27): одна короткая фраза о механике. */
function tutTipFor(stage: string): string | null {
  switch (stage) {
    case 'ears':
      return i18n('Зажми и веди ватным диском по мордочке — прогресс идёт, только пока двигаешь');
    case 'nails':
      return i18n('Нажимай на подушечки лапок по очереди');
    case 'cut':
      return i18n('Веди машинку по шёрстке. Если питомец волнуется — гладь сердечко справа');
    case 'scissors':
      return i18n('Води ножницами по шерсти — края подравниваются');
    case 'comb':
      return i18n('Води пуходёркой по колтунам, пока они не распутаются');
    case 'wash':
      return i18n('Намыль губкой, а потом смывай пену — загрязнения уходят');
    case 'care':
      return i18n('Веди флаконом по шёрстке — уход впитывается');
    case 'towel':
      return i18n('Промокай полотенцем — влажная шёрстка высыхает');
    case 'dry':
      return i18n('Выбери фен (быстро) или тихий шкаф (долго, но спокойно)');
    case 'finish':
      return i18n('Выбери украшение — и визит завершён!');
    default:
      return null;
  }
}

export class SalonScene extends Phaser.Scene {
  private store!: GameStore;
  private hooks!: PlatformHooks;
  private fx!: Fx;
  private modal!: ModalHost;
  private pet!: PetActor;

  /* --- адаптивный фон --- */
  private bgImg: Phaser.GameObjects.Image | null = null;
  private bgImgKey = '';
  private bgFadeImg: Phaser.GameObjects.Image | null = null;
  private bgFadeKey = '';
  private bgKey = '';
  private bgToken = 0;
  private loadedPetId: PetId | null = null;
  /* --- «живой» декор полок (v1.26): флакон-гель, пудра, свеча --- */
  private shelfDecorRoot: Phaser.GameObjects.Container | null = null;
  private shelfDecorSig = '';
  /** Горит ли свеча на полках (состояние сцены; переключается кликом). */
  private shelfCandleLit = true;

  /* --- камера салона: панорама, масштаб, обзор за расширением --- */
  /** Центр обзора камеры в мировых единицах (базовый зал — 640, 360). */
  private camCX = 640;
  private camCY = 360;
  /**
   * Масштаб обзора относительно базовой вписанной раскладки: всегда равен минимальному
   * для текущего размера зала (зума в салоне нет — только панорама влево-вправо и немного вверх-вниз).
   */
  private camZ = 1;
  private camTween: Phaser.Tweens.Tween | null = null;
  private pan: { id: number; sx: number; sy: number; lx: number; ly: number; active: boolean } | null = null;
  /** Идёт перетаскивание камеры — инструмент в этот момент не работает. */
  private camDragging = false;
  private camCtl: Phaser.GameObjects.Container | null = null;
  private camBtnFit: Phaser.GameObjects.Container | null = null;

  /* --- адаптивный HUD --- */
  private compact = false;
  private uiScale = 1;
  private topBg!: Phaser.GameObjects.Graphics;
  private topLeftBox!: Phaser.GameObjects.Container;
  private topCenterBox!: Phaser.GameObjects.Container;
  private topRightBox!: Phaser.GameObjects.Container;
  private clipRoot!: Phaser.GameObjects.Container;
  private promptRoot!: Phaser.GameObjects.Container;

  /* --- оборудование и персонал --- */
  private stationBack!: Phaser.GameObjects.Image;
  private stationFront!: Phaser.GameObjects.Image;
  private matImg!: Phaser.GameObjects.Image;
  private staffImg: Phaser.GameObjects.Image | null = null;
  /** Наёмные сотрудники в зале (спрайт + подпись с именем). */
  private empActors: Array<{ id: string; img: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text; baseScaleX: number; baseScaleY: number }> = [];
  private empFxTimer = 0;
  private empRetry = 0;

  /* --- инструмент и подсказки --- */
  private toolBox!: Phaser.GameObjects.Container;
  private toolImg!: Phaser.GameObjects.Image;
  private toolRing!: Phaser.GameObjects.Image;
  private toolShown = false;
  private cursorHidden = false;
  private toolKey = '';
  private hintHand!: Phaser.GameObjects.Image;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleLabel!: Phaser.GameObjects.Text;

  /* --- HUD: верхняя панель --- */
  private topLevelNum: Phaser.GameObjects.Text | null = null;
  private topLevelText: Phaser.GameObjects.Text | null = null;
  private topXpBar: Phaser.GameObjects.Graphics | null = null;
  private topCoinText!: Phaser.GameObjects.Text;
  private topStarText!: Phaser.GameObjects.Text;
  private topClockText!: Phaser.GameObjects.Text;
  private topDateText!: Phaser.GameObjects.Text;
  private topSun!: Phaser.GameObjects.Image;
  private soundBtn: Phaser.GameObjects.Container | null = null;
  private questBadge: Phaser.GameObjects.Container | null = null;
  private questBadgeText: Phaser.GameObjects.Text | null = null;
  private shopBadge: Phaser.GameObjects.Container | null = null;
  private shopBadgeText: Phaser.GameObjects.Text | null = null;
  private renoBadge: Phaser.GameObjects.Container | null = null;
  private renoBadgeText: Phaser.GameObjects.Text | null = null;

  /* --- «Ремонт и гости» --- */
  private renoTab: RenoTab = 'zones';
  private renoContent: Phaser.GameObjects.Container | null = null;
  private renoNote: Phaser.GameObjects.Text | null = null;
  private renoTabBtns: Array<{ id: RenoTab; btn: UIButton }> = [];
  private renoFresh: string[] = [];
  private renoMsg = '';
  private pendingTrophyToasts: string[] = [];
  /** v1.31: открытые ступени достижений (бронза/серебро/золото) — показываются тостами. */
  private pendingAchToasts: Array<{ id: string; tier: number; reward: number }> = [];

  // «Обустройство салона»: расставленная мебель и окно обстановки
  private decorImgs: Phaser.GameObjects.Image[] = [];
  private decorTab: DecorTab = 'place';
  private decorContent: Phaser.GameObjects.Container | null = null;
  private decorNote: Phaser.GameObjects.Text | null = null;
  private decorTabBtns: Array<{ id: DecorTab; btn: UIButton }> = [];
  private decorSelected: string | null = null;
  private decorMsg = '';
  /* вьюпорт превью во вкладке «Обстановка»: масштаб и центр обзора (в мировых единицах) */
  private decorView = { zoom: 1, cx: 640, cy: 360 };
  private decorPvRoot: Phaser.GameObjects.Container | null = null;
  private decorPvMarkers: Array<{ slot: DecorSlotDef; c: Phaser.GameObjects.Container }> = [];
  private decorMaskG: Phaser.GameObjects.Graphics | null = null;
  private decorZoomText: Phaser.GameObjects.Text | null = null;
  private decorBtnIn: Phaser.GameObjects.Container | null = null;
  private decorBtnOut: Phaser.GameObjects.Container | null = null;
  private decorViewTween: Phaser.Tweens.Tween | null = null;
  private decorDrag: { id: number; lx: number; ly: number; moved: number } | null = null;
  private decorPinch: { dist: number; mx: number; my: number } | null = null;
  /** Ключ текстуры фона превью (общий кэш SVG-фона на область мира). */
  private decorPvBgKey = '';
  /** Отложенная уборка маски/фона превью — выполняется, когда закрытая панель уже уничтожена. */
  private decorPendingCleanup: (() => void) | null = null;

  /* --- HUD: кнопка мини-игр (v1.13) --- */
  private gamesBtn: Phaser.GameObjects.Container | null = null;
  private gamesCtl: Phaser.GameObjects.Container | null = null;
  private gamesUI: MinigamesUI | null = null;

  /* --- постепенные разблокировки систем (v1.27) --- */
  private topQuestsBtn: Phaser.GameObjects.Container | null = null;
  private topShopBtn: Phaser.GameObjects.Container | null = null;
  private topRenoBtn: Phaser.GameObjects.Container | null = null;
  private idlePlayBtn: Phaser.GameObjects.Container | null = null;
  private idleDecorBtn: Phaser.GameObjects.Container | null = null;
  private idleCallBtn: Phaser.GameObjects.Container | null = null;
  /* --- подсказки-обучалки первого визита (v1.27) --- */
  private tutTipRoot: Phaser.GameObjects.Container | null = null;
  private tutTipStage: string | null = null;
  private tutTipTimer: Phaser.Time.TimerEvent | null = null;
  private tutTipSeen = new Set<string>();

  /* --- HUD: карточка клиента --- */
  private clipAvatar!: Phaser.GameObjects.Image;
  private clipName!: Phaser.GameObjects.Text;
  private clipBreed!: Phaser.GameObjects.Text;
  private clipTriggers!: Phaser.GameObjects.Container;
  private clipStageDots: Phaser.GameObjects.Graphics[] = [];
  private clipStageLabels: Phaser.GameObjects.Text[] = [];
  private clipCalmBar!: Phaser.GameObjects.Image;
  private clipCalmFill!: Phaser.GameObjects.Image;
  private clipCalmText!: Phaser.GameObjects.Text;
  private lastCalmDrawn = -1;
  /** Чипы пожеланий гостя в верхней строке планшета (v1.12). */
  private clipWish!: Phaser.GameObjects.Container;

  /* --- HUD: нижняя подсказка --- */
  private promptIcon!: Phaser.GameObjects.Image;
  private promptHint!: Phaser.GameObjects.Text;
  private promptBarFill!: Phaser.GameObjects.Image;
  private promptPct!: Phaser.GameObjects.Text;
  private lastPromptHint = '';
  private lastPromptPct = '';
  private lastPromptBarKey = '';

  /* --- немодальная карточка заказа --- */
  private clientCard!: Phaser.GameObjects.Container;
  private clientCardOpen = false;
  /** Логический масштаб карточки заказа (1 — обычный); экранный делится на масштаб камеры. */
  private clientCardScale = 1;
  /* --- карточка клиента слева (клипборд): сворачивается влево стрелочкой-язычком --- */
  /** Карточка клиента слева свёрнута за левый край экрана (остался только язычок со стрелочкой). */
  private clipboardCollapsed = false;
  private clipTab!: Phaser.GameObjects.Container;
  private clipTabArrow!: Phaser.GameObjects.Image;

  /* --- состояние смены --- */
  private schedule: Slot[] = [];
  private slotIndex = 0;
  private clock = OPEN_MINUTE;
  private theme: ThemeId = 'morning';
  private closing = false;
  private current: ClientRuntime | null = null;
  private transitioning = false;
  private timeScale = 1;
  private flowToken = 0;
  private started = false;

  /* --- свободная минутка между клиентами --- */
  private idleActive = false;
  private idleLeft = 0;
  private idleClockFrom = 0;
  private idleClockTo = 0;
  /**
   * Отложенный запуск «свободной минутки» (v1.16): ждёт, пока закроется открытое окно,
   * и не теряется, если игрок успел что-то открыть в первые мгновения после входа в салон.
   */
  private pendingIdle = false;
  private idleRoot!: Phaser.GameObjects.Container;

  /* --- коготки и реклама --- */
  private pawMarkers: Phaser.GameObjects.Container[] = [];
  /** Мягкое кольцо-подсказка вокруг мордочки на этапе глазок и ушек (v1.15). */
  private faceMarker: Phaser.GameObjects.Container | null = null;
  private prevPointerDown = false;
  private adBusy = false;
  private lastPawAt = 0;

  /* --- лавка мелочей: кнопки лакомства/игрушки у пузыря --- */
  private trayTreat!: Phaser.GameObjects.Container;
  private trayToy!: Phaser.GameObjects.Container;
  private trayTreatCount!: Phaser.GameObjects.Text;
  private trayToyCount!: Phaser.GameObjects.Text;

  /* --- движение указателя (работа только при активном ведении инструмента) --- */
  private moveAccum = 0;
  private workingNow = false;

  /* --- ввод --- */
  private petHold = false;
  private lastPetAt = -9999;
  private lastPtrX = -999;
  private lastPtrY = -999;

  /* --- прочее --- */
  private dayPanics = 0;
  private kitBusy = false;
  private pendingLevel: { from: number; to: number } | null = null;
  /** Разделы, открывшиеся вместе с повышением уровня: их покажет окно «Новый уровень!» (v1.28). */
  private pendingLevelUnlocks: UnlockId[] = [];
  private lastReward: RewardResult | null = null;
  private workLoop: LoopName | null = null;
  private cabinetLoopOn = false;
  private fxTimer = 0;
  private staffHeartTimer = 0;
  private cabinetSteamTimer = 0;
  private lastClockStr = '';
  private questRefreshFns: Array<() => void> = [];

  constructor() {
    super('Salon');
  }

  /* ======================================================================
   *  СОЗДАНИЕ СЦЕНЫ
   * ==================================================================== */

  create(): void {
    this.store = this.registry.get('store') as GameStore;
    this.hooks = this.registry.get('hooks') as PlatformHooks;
    this.fx = new Fx(this, 3600);
    this.modal = new ModalHost(this);
    this.modal.onChange = (open) => this.onModalChange(open);

    // сброс локального состояния (сцена перезапускается при выходе из меню)
    this.schedule = this.store.currentSchedule();
    // v1.20: продолжаем смену с того места, где игрок её прервал (прогресс дня сохраняется)
    this.slotIndex = Math.min(this.schedule.length, Math.max(0, this.store.data.daySlot));
    this.clock = Phaser.Math.Clamp(this.store.data.dayClock, OPEN_MINUTE, this.store.dayEndMinute());
    this.theme = themeForClock(this.clock);
    this.closing = false;
    this.current = null;
    this.transitioning = false;
    this.flowToken = 0;
    this.started = false;
    this.petHold = false;
    this.idleActive = false;
    this.pendingIdle = false;
    this.idleLeft = 0;
    this.idleClockFrom = 0;
    this.idleClockTo = 0;
    this.pawMarkers = [];
    this.prevPointerDown = false;
    this.adBusy = false;
    this.lastPawAt = 0;
    this.moveAccum = 0;
    this.workingNow = false;
    this.dayPanics = Math.max(0, this.store.data.dayPanics || 0);
    this.kitBusy = false;
    this.pendingLevel = null;
    this.pendingLevelUnlocks = [];
    this.lastReward = null;
    this.workLoop = null;
    this.cabinetLoopOn = false;
    this.toolKey = '';
    this.lastCalmDrawn = -1;
    this.lastPromptHint = '';
    this.lastPromptPct = '';
    this.lastPromptBarKey = '';
    this.lastClockStr = '';
    this.lastPtrX = -999;
    this.lastPtrY = -999;
    this.staffImg = null;
    this.empActors = [];
    this.empFxTimer = 0;
    this.empRetry = 0;
    this.bgImg = null;
    this.bgImgKey = '';
    this.bgFadeImg = null;
    this.bgFadeKey = '';
    this.bgKey = '';
    this.bgToken = 0;
    this.loadedPetId = null;
    this.clientCardOpen = false;
    this.clientCardScale = 1;
    this.clipboardCollapsed = false;
    this.camCX = 640;
    this.camCY = 360;
    this.camZ = this.camZMin();
    this.camTween = null;
    this.pan = null;
    this.camDragging = false;
    this.camCtl = null;
    this.camBtnFit = null;
    this.gamesBtn = null;
    this.gamesCtl = null;
    this.gamesUI = null;
    this.topQuestsBtn = null;
    this.topShopBtn = null;
    this.topRenoBtn = null;
    this.idlePlayBtn = null;
    this.idleDecorBtn = null;
    this.idleCallBtn = null;
    this.tutTipRoot = null;
    this.tutTipStage = null;
    this.tutTipTimer = null;
    this.tutTipSeen = new Set<string>();
    this.decorView = { zoom: 1, cx: 640, cy: 360 };
    this.decorPvRoot = null;
    this.decorPvMarkers = [];
    this.decorMaskG = null;
    this.decorZoomText = null;
    this.decorBtnIn = null;
    this.decorBtnOut = null;
    this.decorViewTween = null;
    this.decorDrag = null;
    this.decorPinch = null;
    this.decorPvBgKey = '';
    this.decorPendingCleanup = null;
    this.compact = viewport.layout.compact;
    this.uiScale = viewport.uiScale;
    this.clipStageDots = [];
    this.clipStageLabels = [];
    this.topLevelNum = null;
    this.topLevelText = null;
    this.topXpBar = null;
    this.soundBtn = null;
    this.questBadge = null;
    this.questBadgeText = null;
    this.shopBadge = null;
    this.shopBadgeText = null;
    this.questRefreshFns = [];
    this.decorImgs = [];
    this.decorContent = null;
    this.decorTabBtns = [];
    this.decorSelected = null;
    this.decorMsg = '';
    this.decorTab = 'place';

    // камера салона: центр обзора зависит от расширения зала
    this.clampCam();
    this.cameras.main.setBackgroundColor('#F6DAD2');

    this.buildStationsAndPet();
    this.refreshDecorations();
    // v1.22: текстуры мебели грузятся по требованию — дорисуем расставленное, когда они придут
    {
      const placedIds = Object.values(this.store.data.decor.placed);
      if (placedIds.length > 0) {
        void ensureDecorTextures(this, placedIds).then(() => {
          if (this.scene.isActive()) this.refreshDecorations();
        });
      }
    }
    this.buildToolAndBubble();
    this.buildItemTray();
    this.buildHintHand();
    this.buildPromptBar();
    this.buildIdlePanel();
    this.buildTutTip();
    this.buildTopBar();
    this.buildClipboard();
    this.buildCameraControls();
    this.buildGamesButton();
    this.buildClientCard();
    this.refreshStaff();
    this.refreshClipboardEmpty();
    this.refreshHudBadges();
    this.refreshClockUI();
    this.refreshTopBar();
    this.applyCameraView();
    // второй палец для щипкового масштаба превью в окне «Обстановка»
    this.input.addPointer(1);
    this.setPrompt(i18n('Добро пожаловать! Салон открывается…'), 0, 'icon_sun', 0xffc24a);

    this.bindInput();
    this.events.on('layout-changed', () => this.onLayoutChanged());

    this.cameras.main.fadeIn(320, 255, 240, 230);
    audio.setScene('salon');
    audio.setTimeTheme(this.theme);
    audio.setIntensity(0);
    if (audio.unlocked) audio.startAmbient();
    this.hooks.gameplayStart();
    // баннер площадки живёт только в главном меню
    void this.hooks.hideBanner();

    if (window.__GS_DEBUG__) window.__GS_DEBUG__.salon = this;
    // v1.31: досчитываем достижения и показываем утешительный бонус за прошлую неделю, если он есть
    this.collectAchievements();
    this.time.delayedCall(1500, () => this.flushWeekConsolation(0));

    this.events.once('shutdown', () => {
      audio.stopAllLoops();
      // возвращаем «экранную подложку» в исходное состояние (меню и другие сцены не панорамируют)
      resetOverlay();
      this.empActors = [];
      this.dropDecorPvBg();
      this.decorMaskG?.destroy();
      this.decorMaskG = null;
      const pendingDecor = this.decorPendingCleanup;
      this.decorPendingCleanup = null;
      pendingDecor?.();
      this.bgToken += 1;
      if (this.bgFadeImg) {
        this.tweens.killTweensOf(this.bgFadeImg);
        this.bgFadeImg.destroy();
        this.bgFadeImg = null;
      }
      for (const k of [this.bgImgKey, this.bgFadeKey, this.bgKey]) {
        if (k && this.textures.exists(k)) this.textures.remove(k);
      }
      this.bgKey = '';
      this.bgImgKey = '';
      this.bgFadeKey = '';
      this.bgImg = null;
      if (this.loadedPetId) {
        evictPetTextures(this, this.loadedPetId);
        this.loadedPetId = null;
      }
      this.gamesUI?.dispose();
      this.gamesUI = null;
      this.destroyShelfDecor();
      if (window.__GS_DEBUG__?.salon === this) window.__GS_DEBUG__.salon = null;
    });

    // старт первого дня: свободная минутка включается сразу, не дожидаясь тяжёлой отрисовки фона —
    // фон проявится сам, когда будет готов (v1.16: убрали «зависание» на экране «Салон открывается…»).
    // Гостя приглашает сам игрок, поэтому мини-игры и обустройство доступны с первой секунды.
    this.started = true;
    const d = this.store.data;
    showToast(this, i18n('День {0} · {1} — салон открыт!', [d.day, formatDate(d.day)]), { icon: 'icon_calendar', y: 96 });
    this.flowToken += 1;
    this.pendingIdle = true;
    this.announceUnlocks();
    void this.refreshBg(this.theme, true);
  }

  private onModalChange(open: boolean): void {
    // всплывающие подписи — под модальным окном, частицы/конфетти — поверх
    this.fx.setTextDepth(open ? 2900 : 3610);
  }

  /* ======================================================================
   *  АДАПТИВНЫЙ ФОН
   * ==================================================================== */

  /**
   * Строит/обновляет фон салона под текущий «мир» камеры (весь зал с крыльями расширений)
   * и тему. Плотность растра — под максимальный обзор, но не больше 2880 px по стороне.
   * instant=true — мгновенная замена без кроссфейда (resize, новый день, расширение).
   */
  private refreshBg(theme: ThemeId, instant = false): Promise<void> {
    const l = viewport.layout;
    const w = this.camWorldRect();
    const worldW = w.right - w.left;
    const worldH = w.bottom - w.top;
    const worldCX = (w.left + w.right) / 2;
    const worldCY = (w.top + w.bottom) / 2;
    // плотность растра: как при максимальном обзоре (минимальном масштабе), с ограничением размера текстуры
    const px = Math.max(0.6, Math.min(l.zoom * this.camZMin(), 2880 / Math.max(worldW, worldH)));
    const decor = this.store.data.upgrades.interior;
    const def = salonBackgroundView({
      theme,
      decor,
      reno: this.store.data.reno,
      style: this.store.data.style,
      view: w,
      px,
      // интерактивные предметы полок (гель-флакон, пудра, свеча) рисует сцена поверх фона
      bakeShelfItems: false,
    });
    const key = def.key;
    const finishLook = (): void => {
      this.theme = theme;
      this.topSun?.setTexture(theme === 'night' ? 'icon_moon' : 'icon_sun');
    };
    const place = (img: Phaser.GameObjects.Image): void => {
      img.setPosition(worldCX, worldCY).setDisplaySize(worldW, worldH);
    };
    // этот фон уже показан или плавно проявляется — ничего не делаем
    if (!instant && key === this.bgKey && (this.bgImg !== null || this.bgFadeImg !== null)) {
      finishLook();
      return Promise.resolve();
    }
    const token = ++this.bgToken;
    return addSvgTexture(this, key, def.svg).then(() => {
      if (token !== this.bgToken || !this.scene.isActive()) return;
      const oldKey = this.bgImgKey;
      const oldImg = this.bgImg;
      this.bgKey = key;
      finishLook();
      // декор полок привязан к той же раскладке shelfLayout(view), что и фон
      this.syncShelfDecor(w);

      // отменяем незавершённый кроссфейд (если он был)
      const cancelFade = (): void => {
        if (!this.bgFadeImg) return;
        const fk = this.bgFadeKey;
        this.tweens.killTweensOf(this.bgFadeImg);
        this.bgFadeImg.destroy();
        this.bgFadeImg = null;
        this.bgFadeKey = '';
        if (fk && fk !== this.bgImgKey && fk !== key && this.textures.exists(fk)) this.textures.remove(fk);
      };

      if (instant || !oldImg) {
        cancelFade();
        const img = this.add.image(worldCX, worldCY, key).setDepth(0);
        place(img);
        if (oldImg) oldImg.destroy();
        const prevKey = this.bgImgKey;
        this.bgImg = img;
        this.bgImgKey = key;
        if (prevKey && prevKey !== key && prevKey !== this.bgFadeKey && this.textures.exists(prevKey)) this.textures.remove(prevKey);
        if (oldKey !== prevKey && oldKey && oldKey !== key && oldKey !== this.bgFadeKey && this.textures.exists(oldKey)) this.textures.remove(oldKey);
        return;
      }

      // плавная смена времени суток / интерьера
      cancelFade();
      const next = this.add.image(worldCX, worldCY, key).setDepth(1).setAlpha(0);
      place(next);
      place(oldImg);
      this.bgFadeImg = next;
      this.bgFadeKey = key;
      this.tweens.add({
        targets: next,
        alpha: 1,
        duration: 700,
        ease: 'Sine.easeInOut',
        onComplete: () => {
          if (this.bgFadeImg !== next) {
            next.destroy();
            return;
          }
          this.bgFadeImg = null;
          this.bgFadeKey = '';
          oldImg.destroy();
          const prevKey = this.bgImgKey;
          this.bgImg = next;
          this.bgImgKey = key;
          next.setDepth(0).setAlpha(1);
          if (prevKey && prevKey !== key && this.textures.exists(prevKey)) this.textures.remove(prevKey);
        },
      });
    });
  }

  private refreshDecor(): void {
    // «Уютный интерьер» встроен в фон — просто перерисовываем его
    void this.refreshBg(this.theme, false);
  }

  /* ======================================================================
   *  «ЖИВОЙ» ДЕКОР ПОЛОК (v1.26): гель-флакон, пудра, свеча
   * ==================================================================== */

  /** Уничтожает слой интерактивного декора полок (при смене раскладки/закрытии сцены). */
  private destroyShelfDecor(): void {
    const root = this.shelfDecorRoot;
    this.shelfDecorRoot = null;
    this.shelfDecorSig = '';
    if (!root) return;
    root.list.forEach((o) => this.tweens.killTweensOf(o));
    root.destroy(true);
  }

  /**
   * Синхронизирует предметы на полках с текущей раскладкой (та же shelfLayout, что рисует фон).
   * При расширении зала / смене экрана набор полок меняется — слой пересобирается; если раскладка
   * прежняя (смена темы, дня, декора) — ничего не трогаем. Предметы живут в мировых координатах
   * полки, поэтому при расширении территории не «уплывают» и не зависят от перерисовки фона.
   */
  private syncShelfDecor(view: BgView): void {
    const shelves = shelfLayout(view);
    const sig = shelves.map((s) => `${s.zone}:${Math.round(s.x)}:${s.kind}`).join('|');
    if (sig === this.shelfDecorSig && this.shelfDecorRoot) return;
    this.destroyShelfDecor();
    this.shelfDecorSig = sig;
    const root = this.add.container(0, 0).setDepth(5);
    this.shelfDecorRoot = root;
    const missing = shelfItemDefs().filter((d) => !this.textures.exists(d.key));
    const populate = (): void => {
      if (!this.scene.isActive() || this.shelfDecorRoot !== root) return;
      for (const sh of shelves) {
        for (const spot of shelfItemSpots(sh)) this.addShelfItem(root, spot);
      }
    };
    if (missing.length === 0) populate();
    else void Promise.all(missing.map((d) => addSvgTexture(this, d.key, d.svg))).then(populate);
  }

  private addShelfItem(root: Phaser.GameObjects.Container, spot: ShelfItemSpot): void {
    const key =
      spot.id === 'pump'
        ? SHELF_ITEM_KEYS.pump
        : spot.id === 'powder'
          ? SHELF_ITEM_KEYS.powder
          : this.shelfCandleLit
            ? SHELF_ITEM_KEYS.candleLit
            : SHELF_ITEM_KEYS.candleOut;
    if (!this.textures.exists(key)) return;
    const art = SHELF_ITEM_ART[spot.id];
    const img = this.add.image(spot.x, spot.y, key).setOrigin(art.ax / art.w, art.ay / art.h);
    img.setInteractive({ useHandCursor: true });
    img.setData('shelfItem', spot.id);
    img.setData('baseY', spot.y);
    img.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.onShelfItemTap(spot.id, img, spot);
    });
    root.add(img);
    if (spot.id === 'candle' && this.shelfCandleLit) this.startCandleFlicker(img);
  }

  /** Клик по предмету полки: свеча горит/потухла, флакон подпрыгивает, пудра осыпается. */
  private onShelfItemTap(id: ShelfItemId, img: Phaser.GameObjects.Image, spot: ShelfItemSpot): void {
    if (this.modal.isOpen) return;
    audio.play('click');
    if (id === 'candle') {
      this.shelfCandleLit = !this.shelfCandleLit;
      this.tweens.killTweensOf(img);
      img.setTexture(this.shelfCandleLit ? SHELF_ITEM_KEYS.candleLit : SHELF_ITEM_KEYS.candleOut);
      img.setOrigin(SHELF_ITEM_ART.candle.ax / SHELF_ITEM_ART.candle.w, SHELF_ITEM_ART.candle.ay / SHELF_ITEM_ART.candle.h);
      img.setAlpha(1).setScale(1.12);
      this.tweens.add({ targets: img, scale: 1, duration: 200, ease: 'Back.easeOut' });
      if (this.shelfCandleLit) this.startCandleFlicker(img);
      return;
    }
    if (id === 'pump') {
      // лёгкий прыжок-отскок флакона с гелем
      this.tweens.killTweensOf(img);
      img.setY(spot.y).setScale(1);
      this.tweens.add({ targets: img, y: spot.y - 9, scale: 1.05, duration: 120, yoyo: true, ease: 'Quad.easeOut' });
      return;
    }
    // пудра: баночка «приседает», из неё осыпаются лёгкие частицы
    this.tweens.killTweensOf(img);
    img.setScale(1);
    this.tweens.add({ targets: img, scaleX: 1.06, scaleY: 0.92, duration: 90, yoyo: true, ease: 'Sine.easeInOut' });
    this.spawnPowderDust(spot);
  }

  /** Дрожание пламени свечи (лёгкая пульсация прозрачности). */
  private startCandleFlicker(img: Phaser.GameObjects.Image): void {
    this.tweens.add({
      targets: img,
      alpha: { from: 1, to: 0.86 },
      duration: 420 + Math.random() * 320,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      delay: Math.random() * 200,
    });
  }

  /** Осыпание пудры: несколько частиц падают от баночки и тают (удаляются сами). */
  private spawnPowderDust(spot: ShelfItemSpot): void {
    const root = this.shelfDecorRoot;
    if (!root || !this.textures.exists(SHELF_ITEM_KEYS.puff)) return;
    for (let i = 0; i < 9; i++) {
      const p = this.add
        .image(spot.x + Phaser.Math.Between(-14, 14), spot.y - 50 + Phaser.Math.Between(-4, 6), SHELF_ITEM_KEYS.puff)
        .setDisplaySize(Phaser.Math.Between(6, 11), Phaser.Math.Between(6, 11))
        .setAlpha(0);
      root.add(p);
      this.tweens.add({
        targets: p,
        x: p.x + Phaser.Math.Between(-16, 22),
        y: p.y + Phaser.Math.Between(20, 44),
        alpha: { from: 0.95, to: 0 },
        scale: p.scale * 0.5,
        delay: i * 28 + Phaser.Math.Between(0, 60),
        duration: 420 + Phaser.Math.Between(0, 260),
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (p.active) p.destroy();
        },
      });
    }
  }

  /** Отладочная сводка «живого» декора полок (smoke-тест). */
  debugShelf(): {
    items: Array<{ id: string; x: number; y: number; dy: number; tex: string }>;
    particles: number;
    candleLit: boolean;
    sig: string;
  } {
    const items: Array<{ id: string; x: number; y: number; dy: number; tex: string }> = [];
    let particles = 0;
    this.shelfDecorRoot?.list.forEach((o) => {
      const img = o as Phaser.GameObjects.Image;
      const id = img.getData?.('shelfItem');
      if (id) {
        const baseY = (img.getData('baseY') as number | undefined) ?? img.y;
        items.push({ id, x: Math.round(img.x), y: Math.round(img.y), dy: Math.round((img.y - baseY) * 10) / 10, tex: img.texture.key });
      } else {
        particles += 1;
      }
    });
    return { items, particles, candleLit: this.shelfCandleLit, sig: this.shelfDecorSig };
  }

  private onLayoutChanged(): void {
    const l = viewport.layout;
    const prevCompact = this.compact;
    this.compact = l.compact;
    this.uiScale = viewport.uiScale;
    if (prevCompact !== this.compact) this.rebuildTopBar();
    // обзор всегда «весь зал» текущего размера (зума нет), пересобираем мир под новый экран
    this.camZ = this.camZMin();
    this.clampCam();
    this.applyCameraView();
    const w = this.camWorldRect();
    const worldW = w.right - w.left;
    const worldH = w.bottom - w.top;
    const worldCX = (w.left + w.right) / 2;
    const worldCY = (w.top + w.bottom) / 2;
    if (this.bgImg) this.bgImg.setDisplaySize(worldW, worldH).setPosition(worldCX, worldCY);
    if (this.bgFadeImg) this.bgFadeImg.setDisplaySize(worldW, worldH).setPosition(worldCX, worldCY);
    void this.refreshBg(this.theme, true);
  }

  /* ======================================================================
   *  КАМЕРА САЛОНА: ПАНОРАМА, МАСШТАБ, ОБЗОР ЗА РАСШИРЕНИЕ
   * ==================================================================== */

  private camTier(): number {
    return Phaser.Math.Clamp(this.store.data.space, 0, MAX_SPACE);
  }

  /** Минимальный (он же стартовый) масштаб камеры: чем больше зал, тем шире обзор. */
  private camZMin(): number {
    return CAM_WORLD[this.camTier()].zoom;
  }

  /**
   * «Мир» салона в мировых единицах: базовый зал + крылья, открытые расширениями,
   * и не меньше текущей видимой области (плюс небольшой запас для сдвига).
   */
  private camWorldRect(): { left: number; top: number; right: number; bottom: number } {
    const l = viewport.layout;
    const base = CAM_WORLD[this.camTier()];
    const viewW = l.worldW / base.zoom;
    const viewH = l.worldH / base.zoom;
    let left = Math.min(base.left, l.left);
    let right = Math.max(base.right, l.right);
    let top = Math.min(base.top, l.top);
    let bottom = Math.max(base.bottom, l.bottom);
    if (right - left < viewW - 0.5) {
      left = Math.min(left, 640 - viewW / 2);
      right = Math.max(right, 640 + viewW / 2);
    }
    if (bottom - top < viewH + 40) bottom = top + viewH + 40;
    return { left, top, right, bottom };
  }

  /** Ограничивает центр камеры «миром» салона так, чтобы за его края не было видно пустоты. */
  private clampCam(): void {
    const l = viewport.layout;
    const w = this.camWorldRect();
    const vw = l.worldW / this.camZ;
    const vh = l.worldH / this.camZ;
    if (w.right - w.left <= vw) this.camCX = (w.left + w.right) / 2;
    else this.camCX = Phaser.Math.Clamp(this.camCX, w.left + vw / 2, w.right - vw / 2);
    if (w.bottom - w.top <= vh) this.camCY = (w.top + w.bottom) / 2;
    else this.camCY = Phaser.Math.Clamp(this.camCY, w.top + vh / 2, w.bottom - vh / 2);
  }

  /** Мировая точка для координаты экранной раскладки (старые координаты 1280×720). */
  private hudToWorld(xOld: number, yOld: number): { x: number; y: number } {
    return { x: this.camCX + (xOld - 640) / this.camZ, y: this.camCY + (yOld - 360) / this.camZ };
  }

  /** Масштаб камеры в пикселях буфера на одну мировую единицу. */
  private camPxPerUnit(): number {
    return viewport.layout.zoom * this.camZ;
  }

  private syncDecorMask(): void {
    const g = this.decorMaskG;
    if (!g) return;
    const z = this.camZ;
    g.setPosition(this.camCX - 640 / z, this.camCY - 360 / z);
    g.setScale(1 / z);
  }

  private syncClientCardView(): void {
    this.clientCard.setPosition(this.camCX, this.camCY).setScale(this.clientCardScale / this.camZ);
  }

  /**
   * Применяет состояние камеры: масштаб/центр, привязка HUD и экранных окон
   * (модалки, карточка заказа, тосты) к экрану, координаты мира не трогаются.
   */
  private applyCameraView(): void {
    const l = viewport.layout;
    const z = this.camZ;
    const cam = this.cameras.main;
    cam.setZoom(l.zoom * z);
    cam.centerOn(this.camCX, this.camCY);
    // «экранная подложка» для окон и тостов
    viewport.overlay.cx = this.camCX;
    viewport.overlay.cy = this.camCY;
    viewport.overlay.z = z;
    this.modal.applyView(this.camCX, this.camCY, z);
    this.syncDecorMask();
    if (this.clientCard) this.syncClientCardView();
    this.layoutHud();
    this.refreshCamButtons();
  }

  /** Плавно/мгновенно переводит камеру к обзору по умолчанию (весь зал текущего размера). */
  private resetCameraView(smooth: boolean): void {
    this.tweenCamera({ cx: 640, cy: 360 }, smooth ? 360 : 0);
  }

  /** Анимирует камеру к целевому центру; масштаб — всегда обзор всего зала (зума в салоне нет). */
  private tweenCamera(target: { cx: number; cy: number }, dur: number): void {
    if (this.camTween) {
      this.camTween.stop();
      this.camTween = null;
    }
    const zEnd = this.camZMin();
    if (dur <= 0) {
      this.camZ = zEnd;
      this.camCX = target.cx;
      this.camCY = target.cy;
      this.clampCam();
      this.applyCameraView();
      return;
    }
    const from = { z: this.camZ, cx: this.camCX, cy: this.camCY };
    const proxy = { t: 0 };
    this.camTween = this.tweens.add({
      targets: proxy,
      t: 1,
      duration: dur,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        const t = proxy.t;
        this.camZ = Phaser.Math.Linear(from.z, zEnd, t);
        this.camCX = Phaser.Math.Linear(from.cx, target.cx, t);
        this.camCY = Phaser.Math.Linear(from.cy, target.cy, t);
        this.clampCam();
        this.applyCameraView();
      },
      onComplete: () => {
        this.camTween = null;
        this.camZ = zEnd;
        this.camCX = target.cx;
        this.camCY = target.cy;
        this.clampCam();
        this.applyCameraView();
      },
    });
  }

  /** Расширение зала куплено: мир вырос, обзор шире — плавно отъезжаем к новому виду. */
  private onSpaceExpanded(): void {
    this.tweenCamera({ cx: 640, cy: 360 }, 420);
    void this.refreshBg(this.theme, true);
  }

  /** Кнопка камеры справа: вернуть общий вид зала (после панорамы). */
  private buildCameraControls(): void {
    const c = this.add.container(0, 0).setDepth(1002);
    const b = this.add.container(0, 0);
    b.add(
      bakePanel(this, 'btn_cam_fit', { x: -22, y: -22, w: 44, h: 52 }, (g) => {
        drawPanel(g, -20, -20, 40, 40, {
          radius: 20,
          fill: 0xfff9f2,
          fillAlpha: 0.94,
          border: 0xefc8b6,
          strokeWidth: 2.5,
          shadow: true,
          shadowAlpha: 0.16,
          highlight: false,
        });
      }),
    );
    b.add(this.add.image(0, 0, 'icon_fullscreen').setDisplaySize(22, 22).setTint(0x8a5a6a));
    b.setSize(40, 40);
    b.setInteractive(new Phaser.Geom.Rectangle(0, 0, 40, 40), Phaser.Geom.Rectangle.Contains);
    b.input!.cursor = 'pointer';
    b.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
    });
    b.on('pointerup', () => {
      if (this.modal.isOpen) return;
      audio.play('click');
      this.resetCameraView(true);
    });
    c.add(b);
    this.camBtnFit = b;
    this.camCtl = c;
  }

  private refreshCamButtons(): void {
    // кнопка «весь зал» ярче, когда камера сдвинута панорамой
    const centered = Math.abs(this.camCX - 640) < 1.5 && Math.abs(this.camCY - 360) < 1.5;
    this.camBtnFit?.setAlpha(centered ? 0.55 : 1);
    this.refreshGamesButton();
  }

  /* ------------------------- Мини-игры (v1.13) ------------------------- */

  /** Круглая кнопка «Игры» на правой кромке экрана: активна в свободную минутку между гостями. */
  private buildGamesButton(): void {
    const c = this.add.container(0, 0).setDepth(1002);
    const b = this.add.container(0, 0);
    b.add(
      bakePanel(this, 'btn_games', { x: -25, y: -25, w: 50, h: 58 }, (g) => {
        drawPanel(g, -23, -23, 46, 46, {
          radius: 23,
          fill: 0xf3efff,
          fillAlpha: 0.96,
          border: 0xb9a7e8,
          strokeWidth: 2.5,
          shadow: true,
          shadowAlpha: 0.18,
          highlight: false,
        });
      }),
    );
    b.add(this.add.image(0, 0, 'icon_games').setDisplaySize(28, 28));
    b.setSize(46, 46);
    b.setInteractive(new Phaser.Geom.Rectangle(0, 0, 46, 46), Phaser.Geom.Rectangle.Contains);
    b.input!.cursor = 'pointer';
    b.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
    });
    b.on('pointerup', () => this.onGamesButton());
    c.add(b);
    this.gamesBtn = b;
    this.gamesCtl = c;
    this.refreshGamesButton();
  }

  /** Кнопка «Игры» яркая, когда можно играть (свободная минутка), иначе приглушена; закрыта до разблокировки. */
  private refreshGamesButton(): void {
    const locked = !this.store.isUnlocked('games');
    this.gamesBtn?.setAlpha(locked ? 0.4 : this.idleActive ? 1 : 0.5);
  }

  private onGamesButton(): void {
    if (this.modal.isOpen) return;
    if (!this.store.isUnlocked('games')) {
      audio.play('error');
      showToast(this, unlockRequirementText('games'), { icon: 'icon_lock', y: 144, duration: 2600 });
      return;
    }
    if (!this.idleActive) {
      audio.play('error');
      const msg = this.current
        ? i18n('Сначала закончите уход за гостем — поиграть можно в свободную минутку')
        : i18n('Мини-игры ждут в свободную минутку между гостями');
      showToast(this, msg, { icon: 'icon_games', y: 144, duration: 2600 });
      return;
    }
    audio.play('click');
    this.openMinigames();
  }

  /** Открывает «Игровой уголок» (мини-игры). Доступно в свободную минутку между гостями. */
  private openMinigames(): void {
    if (this.modal.isOpen) return;
    analytics.track('minigames_open', { salon: 1 });
    this.stopWorkLoop();
    audio.stopAllLoops();
    const ui = new MinigamesUI(this, this.modal, this.store, {
      onCoins: () => {
        this.refreshTopBar();
        this.refreshHudBadges();
      },
      onClosed: () => {
        if (this.gamesUI === ui) this.gamesUI = null;
        this.refreshGamesButton();
      },
      // v1.16: реклама в мини-играх — «продолжить за рекламу» после поражения в «Блоках»
      // и редкая межстраничная между долгими партиями (только на площадках с рекламой)
      watchAd: (placement) => this.hooks.showRewarded(placement as AdPlacementId),
      showInterstitial: () => this.hooks.showInterstitial(),
      adsAvailable: this.hooks.adsAvailable,
    });
    this.gamesUI = ui;
    ui.open();
  }

  private refreshStaff(): void {
    const hired = this.store.data.upgrades.staff > 0;
    if (hired && !this.staffImg) {
      const img = this.add.image(STAFF_X, STAFF_FEET_Y, 'staff').setOrigin(0.5, 1).setDepth(340);
      const sz = EQ_SIZE.staff;
      img.setDisplaySize(sz.w * 0.8, sz.h * 0.8);
      const baseY = img.scaleY;
      this.tweens.add({ targets: img, scaleY: baseY * 1.035, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.staffImg = img;
    } else if (!hired && this.staffImg) {
      this.staffImg.destroy();
      this.staffImg = null;
    } else if (hired && this.staffImg) {
      const sz = EQ_SIZE.staff;
      this.staffImg.setVisible(true).setDisplaySize(sz.w * 0.8, sz.h * 0.8);
    }
    this.refreshEmployees();
  }

  /** Показывает/прячет наёмных сотрудников в зале: каждый стоит на своём рабочем месте. */
  private refreshEmployees(): void {
    const hired = this.store.data.employees;
    const sz = EQ_SIZE.staff;
    for (const e of EMPLOYEES) {
      const spot = EMPLOYEE_SPOTS[e.id];
      if (!spot) continue;
      const present = hired.includes(e.id);
      const idx = this.empActors.findIndex((a) => a.id === e.id);
      if (present && idx < 0) {
        const key = `staff_${e.id}`;
        if (!this.textures.exists(key)) continue;
        const img = this.add.image(spot.x, spot.feetY, key).setOrigin(0.5, 1).setDepth(spot.depth).setFlipX(true);
        img.setDisplaySize(sz.w * spot.scale, sz.h * spot.scale);
        const baseScaleX = img.scaleX;
        const baseScaleY = img.scaleY;
        // подпись с именем над головой (в стиле подписи «Погладить»)
        const label = addText(this, spot.x, spot.feetY - sz.h * spot.scale + 12, e.name, 12.5, COLORS.brown, {
          stroke: '#FFFFFF',
          strokeThickness: 4,
        })
          .setOrigin(0.5)
          .setDepth(345);
        img.setAlpha(0).setScale(baseScaleX * 0.86, baseScaleY * 0.86);
        label.setAlpha(0);
        // появление с лёгким «подскоком», затем спокойное дыхание
        this.tweens.add({
          targets: img,
          scaleX: baseScaleX,
          scaleY: baseScaleY,
          alpha: 1,
          duration: 340,
          ease: 'Back.easeOut',
          onComplete: () => {
            if (!img.active) return;
            this.tweens.add({ targets: img, scaleY: baseScaleY * 1.03, duration: 1500 + this.empActors.length * 260, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          },
        });
        this.tweens.add({ targets: label, alpha: 1, duration: 340 });
        this.empActors.push({ id: e.id, img, label, baseScaleX, baseScaleY });
      } else if (!present && idx >= 0) {
        const a = this.empActors[idx];
        this.tweens.killTweensOf(a.img);
        this.tweens.killTweensOf(a.label);
        a.img.destroy();
        a.label.destroy();
        this.empActors.splice(idx, 1);
      }
    }
  }

  /** Изредка роняет искорку/сердечко над наёмным сотрудником — зал выглядит живым. */
  private updateEmployeesFx(dt: number): void {
    if (this.empActors.length === 0) {
      // если текстуры сотрудников догрузились позже — повторяем попытку
      if (this.store.data.employees.length > 0 && !this.modal.isOpen) {
        this.empRetry -= dt;
        if (this.empRetry <= 0) {
          this.empRetry = 0.5;
          this.refreshEmployees();
        }
      }
      return;
    }
    if (this.modal.isOpen) return;
    this.empFxTimer -= dt;
    if (this.empFxTimer > 0) return;
    this.empFxTimer = 2.8 + Math.random() * 1.8;
    const a = this.empActors[Math.floor(Math.random() * this.empActors.length)];
    const top = a.img.y - a.img.displayHeight + 26;
    const dx = Phaser.Math.Between(-34, 34);
    if (Math.random() < 0.45) this.fx.hearts(a.img.x + dx, top, 1);
    else this.fx.sparkles(a.img.x + dx, top, 1);
  }

  private applyEqSize(img: Phaser.GameObjects.Image, key: string): void {
    const size = EQ_SIZE[key];
    if (size) img.setDisplaySize(size.w, size.h);
  }

  private buildStationsAndPet(): void {
    this.stationBack = this.add.image(STAGE_X, TUB_BOTTOM_Y, 'eq_tub_back').setOrigin(0.5, 1).setDepth(240).setVisible(false);
    this.applyEqSize(this.stationBack, 'eq_tub_back');
    this.matImg = this.add.image(STAGE_X, MAT_CENTER_Y, 'eq_mat').setDepth(250).setVisible(false);
    this.applyEqSize(this.matImg, 'eq_mat');
    this.stationFront = this.add.image(STAGE_X, TUB_BOTTOM_Y, 'eq_tub_front').setOrigin(0.5, 1).setDepth(320).setVisible(false);
    this.applyEqSize(this.stationFront, 'eq_tub_front');
    this.pet = new PetActor(this, STAGE_X, FLOOR_FEET_Y, this.schedule[0]?.petId ?? 'luna', 300);
    this.pet.setVisible(false);
  }

  private buildToolAndBubble(): void {
    // инструмент-курсор: точка контакта инструмента ставится ровно под курсор/палец
    this.toolBox = this.add.container(820, 430).setDepth(700).setVisible(false);
    this.toolImg = this.add.image(0, 0, 'tool_clipper').setDisplaySize(156, 156);
    this.toolBox.add(this.toolImg);
    // кольцо-прицел точки касания — поверх инструмента (v1.34: картинка-текстура вместо Graphics в кадре)
    ensureRingTexture(this, 'tool_ring', 34, 4, 0.22);
    this.toolRing = this.add.image(0, 0, 'tool_ring').setDisplaySize(56, 56).setVisible(false);
    this.toolBox.add(this.toolRing);

    // сердечко-кнопка «Погладить»
    this.bubble = this.add.container(CALM_X, CALM_Y).setDepth(1050).setVisible(false);
    const glow = this.add.circle(0, 0, 66, 0xffc2d8, 0.22);
    this.bubble.add(glow);
    const img = this.add.image(0, 0, 'calm_bubble').setDisplaySize(124, 124);
    this.bubble.add(img);
    this.bubbleLabel = addText(this, 0, 66, i18n('Погладить'), 15, '#D95F86', { stroke: '#FFFFFF', strokeThickness: 5 }).setOrigin(0.5);
    this.bubble.add(this.bubbleLabel);
    // без setSize(): displayOrigin контейнера остаётся (0,0), круг зоны совпадает с центром пузыря
    this.bubble.setInteractive(new Phaser.Geom.Circle(0, 0, BUBBLE_RADIUS), Phaser.Geom.Circle.Contains);
    this.bubble.input!.cursor = 'pointer';
    this.bubble.on(
      'pointerdown',
      (_p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        this.petHold = true;
        this.tryPet(this.time.now);
      },
    );
    this.tweens.add({ targets: img, angle: 4, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Две круглые кнопки под сердечком: дать лакомство или игрушку (снижают стресс). */
  private buildItemTray(): void {
    const mk = (x: number, icon: string, onClick: () => void): { c: Phaser.GameObjects.Container; count: Phaser.GameObjects.Text } => {
      const c = this.add.container(x, TRAY_Y).setDepth(1050).setVisible(false);
      // v1.34: круглая подложка — запечённая текстура
      c.add(
        bakePanel(this, 'tray_btn', { x: -31, y: -29, w: 62, h: 66 }, (g) => {
          g.fillStyle(0x6b3f52, 0.22);
          g.fillCircle(0, 3, 27);
          g.fillStyle(0xfff3e8, 0.97);
          g.fillCircle(0, 0, 27);
          g.lineStyle(3, 0xe3b6a4, 1);
          g.strokeCircle(0, 0, 27);
          g.fillStyle(0xffffff, 0.4);
          g.fillEllipse(-6, -15, 24, 11);
        }),
      );
      c.add(this.add.image(0, -2, icon).setDisplaySize(34, 34));
      const t = addText(this, 17, 16, '0', 14, '#5B4636', { stroke: '#FFFFFF', strokeThickness: 4 }).setOrigin(0.5);
      c.add(t);
      c.setInteractive(new Phaser.Geom.Rectangle(0, 0, 58, 58), Phaser.Geom.Rectangle.Contains);
      c.input!.cursor = 'pointer';
      c.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        onClick();
      });
      return { c, count: t };
    };
    const treat = mk(CALM_X - TRAY_DX, 'item_treat_biscuit', () => this.giveCalmItem('treat'));
    this.trayTreat = treat.c;
    this.trayTreatCount = treat.count;
    const toy = mk(CALM_X + TRAY_DX, 'item_toy_ball', () => this.giveCalmItem('toy'));
    this.trayToy = toy.c;
    this.trayToyCount = toy.count;
  }

  private buildHintHand(): void {
    this.hintHand = this.add.image(760, 460, 'hand_hint').setDisplaySize(86, 86).setDepth(1200).setVisible(false).setAlpha(0.95);
  }

  private bindInput(): void {
    // мгновенная реакция на нажатие (важно для быстрых тапов по лапкам и на телефоне)
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.onPointerDown(p);
      this.onScenePointerDown(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onScenePointerMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.petHold = false;
      this.onScenePointerUp(p);
    });
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => {
      this.petHold = false;
      this.onScenePointerUp(p);
    });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _over: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
      this.onSceneWheel(p, dy);
    });
    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (this.modal.isOpen) {
          const n = this.modal.name;
          if (n === 'shop' || n === 'quests' || n === 'pause' || n === 'howto' || n === 'confirm' || n === 'renovation' || n === 'decor' || n === 'games' || n === 'kit') this.modal.close();
        } else if (this.clientCardOpen) {
          this.closeClientCard();
        } else {
          this.openPause();
        }
      } else if (ev.key === ' ' || ev.code === 'Space') {
        if (!this.modal.isOpen) this.tryPet(this.time.now);
      } else if (ev.key === 'Enter') {
        if (this.modal.isOpen) this.modal.primaryAction?.();
        else if (this.clientCardOpen) this.onIntroStart();
        else if (this.current?.stage === 'intro') this.openClientCard();
      } else if (!this.modal.isOpen && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight' || ev.key === 'ArrowUp' || ev.key === 'ArrowDown')) {
        // стрелки — сдвиг камеры по салону
        const step = 70 / this.camZ;
        if (ev.key === 'ArrowLeft') this.camCX -= step;
        else if (ev.key === 'ArrowRight') this.camCX += step;
        else if (ev.key === 'ArrowUp') this.camCY -= step;
        else this.camCY += step;
        if (this.camTween) {
          this.camTween.stop();
          this.camTween = null;
        }
        this.clampCam();
        this.applyCameraView();
      } else if (!this.modal.isOpen && (ev.key === 'Home' || ev.key === '0')) {
        this.resetCameraView(true);
      }
    });
    // сворачивание вкладки / потеря фокуса — авто-пауза (требование площадок)
    this.events.on('app-hidden', () => this.autoPause());
    this.events.on('app-blur', () => this.autoPause());
  }

  /** Точка экрана (в координатах раскладки 1280×720) лежит на неподвижном HUD? */
  private isOverHud(sxOld: number, syOld: number): boolean {
    const l = viewport.layout;
    const s = this.uiScale;
    // верхняя панель
    if (syOld <= l.top + (this.compact ? 76 : 68) + 8) return true;
    // карточка клиента слева (с язычком) или сам язычок, когда карточка свёрнута
    const cy = this.clipboardY();
    if (!this.clipboardCollapsed) {
      if (sxOld >= l.left - 4 && sxOld <= l.left + (CLIP_W + 40) * s && Math.abs(syOld - cy) <= (CLIP_H / 2) * s + 8) return true;
    } else if (sxOld <= l.left + 52 * s && Math.abs(syOld - cy) <= 54 * s) {
      return true;
    }
    // полоса подсказки внизу
    if (Math.abs(sxOld - 640) <= 316 * s && syOld >= l.bottom - 8 - 70 * s) return true;
    // кнопки «свободной минутки»
    if (this.idleActive && Math.abs(sxOld - 640) <= 286 * s && Math.abs(syOld - (l.bottom - 8 - 100 * s)) <= 32 * s) return true;
    // кнопка камеры справа («весь зал»)
    if (Math.abs(sxOld - (l.right - 28 * s)) <= 26 * s && Math.abs(syOld - (l.top + 300)) <= 26 * s) return true;
    return false;
  }

  /**
   * Начало жеста: запоминаем возможное перетаскивание камеры. Панорамирование разрешено
   * только по «пустой» сцене — не по HUD/окнам и не в рабочей зоне инструмента.
   */
  private onScenePointerDown(p: Phaser.Input.Pointer): void {
    if (this.modal.isOpen || this.pan) return;
    p.updateWorldPoint(this.cameras.main);
    const wx = p.worldX;
    const wy = p.worldY;
    // экранные координаты раскладки: HUD и окна приклеены к экрану и не панорамируются
    const sxOld = (wx - this.camCX) * this.camZ + 640;
    const syOld = (wy - this.camCY) * this.camZ + 360;
    if (this.isOverHud(sxOld, syOld)) return;
    const c = this.current;
    const stage = c?.stage;
    const isWork = !!c && isWorkStage(stage) && !(stage === 'dry' && c.dryMethod === 'cabinet');
    // панораму не начинаем по всей рабочей зоне (в т.ч. по шёрстке рядом с мордочкой на этапе глазок/ушек)
    if (isWork && WORK_RECT.contains(wx, wy)) return;
    if (stage === 'nails' && c && !this.transitioning && !c.panicked) {
      for (let i = 0; i < 4; i++) {
        if (c.nails[i]) continue;
        const off = PAW_OFFSETS[i];
        if (Phaser.Math.Distance.Between(wx, wy, STAGE_X + off.x, TABLE_FEET_Y + off.y) <= PAW_RADIUS) return;
      }
    }
    this.pan = { id: p.id, sx: p.x, sy: p.y, lx: p.x, ly: p.y, active: false };
  }

  private onScenePointerMove(p: Phaser.Input.Pointer): void {
    // перетаскивание внутри превью обстановки
    if (this.decorDrag && p.id === this.decorDrag.id && p.isDown) {
      if (this.modal.name !== 'decor' || this.decorTab !== 'place' || !this.decorPvRoot) {
        this.decorDrag = null;
      } else {
        const px = this.camPxPerUnit();
        const dx = (p.x - this.decorDrag.lx) / px;
        const dy = (p.y - this.decorDrag.ly) / px;
        this.decorDrag.lx = p.x;
        this.decorDrag.ly = p.y;
        this.decorDrag.moved += Math.hypot(dx, dy);
        const v = this.decorView;
        const sc = PV_FIT * v.zoom;
        v.cx -= dx / sc;
        v.cy -= dy / sc;
        this.clampDecorView();
        this.applyDecorView();
      }
    }
    // панорамирование камеры салона
    const pan = this.pan;
    if (!pan || pan.id !== p.id || !p.isDown) return;
    if (!pan.active) {
      const dpr = viewport.layout.dpr;
      if (Math.hypot(p.x - pan.sx, p.y - pan.sy) < 7 * dpr) return;
      pan.active = true;
      pan.lx = p.x;
      pan.ly = p.y;
    }
    const px = this.camPxPerUnit();
    const dx = (p.x - pan.lx) / px;
    const dy = (p.y - pan.ly) / px;
    pan.lx = p.x;
    pan.ly = p.y;
    if (dx === 0 && dy === 0) return;
    if (this.camTween) {
      this.camTween.stop();
      this.camTween = null;
    }
    this.camDragging = true;
    this.camCX -= dx;
    this.camCY -= dy;
    this.clampCam();
    this.applyCameraView();
  }

  private onScenePointerUp(p: Phaser.Input.Pointer): void {
    if (this.decorDrag && p.id === this.decorDrag.id) {
      const moved = this.decorDrag.moved;
      this.decorDrag = null;
      if (moved < 6 && this.modal.name === 'decor' && this.decorTab === 'place' && this.decorSelected) {
        // клик по пустому месту превью снимает выбор места
        this.decorSelected = null;
        this.buildDecorTab();
      }
    }
    if (this.pan && p.id === this.pan.id) {
      this.pan = null;
      this.camDragging = false;
    }
  }

  private onSceneWheel(p: Phaser.Input.Pointer, dy: number): void {
    if (dy === 0) return;
    if (this.modal.isOpen) {
      // колесо над превью обстановки — масштаб превью
      if (this.modal.name === 'decor' && this.decorTab === 'place' && this.decorPvRoot) {
        const pt = this.pointerInModal(p);
        if (pt && this.inPreview(pt.x, pt.y)) {
          const f = Math.exp(-dy * 0.0016);
          this.decorZoomAt(pt.x, pt.y, this.decorView.zoom * f);
        }
      }
    }
    // в салоне колесо мыши камеру не масштабирует — только панорама перетаскиванием
  }

  /** Нажатие по экрану: на этапе коготков проверяем попадание в лапку. */
  private onPointerDown(p: Phaser.Input.Pointer): void {
    const c = this.current;
    if (!c || c.stage !== 'nails' || this.transitioning || c.panicked || this.modal.isOpen || this.petHold) return;
    p.updateWorldPoint(this.cameras.main);
    const wx = p.worldX;
    const wy = p.worldY;
    if (this.time.now - this.lastPawAt < 140) return;
    for (let i = 0; i < 4; i++) {
      if (c.nails[i]) continue;
      const off = PAW_OFFSETS[i];
      if (Phaser.Math.Distance.Between(wx, wy, STAGE_X + off.x, TABLE_FEET_Y + off.y) <= PAW_RADIUS) {
        this.lastPawAt = this.time.now;
        this.clipNail(c, i);
        break;
      }
    }
  }

  private autoPause(): void {
    if (!this.started || !this.current || this.modal.isOpen) return;
    if (this.current.stage === 'finish') return;
    this.openPause();
  }

  /* ======================================================================
   *  ВЕРХНЯЯ ПАНЕЛЬ (якорный контейнер, обычный и компактный режим)
   * ==================================================================== */

  private buildTopBar(): void {
    this.topBg = this.add.graphics().setDepth(1000);
    this.buildTopBarContent();
  }

  private rebuildTopBar(): void {
    this.topLeftBox?.destroy();
    this.topCenterBox?.destroy();
    this.topRightBox?.destroy();
    this.topLevelNum = null;
    this.topLevelText = null;
    this.topXpBar = null;
    this.soundBtn = null;
    this.questBadge = null;
    this.questBadgeText = null;
    this.shopBadge = null;
    this.shopBadgeText = null;
    this.renoBadge = null;
    this.renoBadgeText = null;
    this.buildTopBarContent();
    this.refreshHudBadges();
    this.refreshTopBar();
  }

  private makeBadge(x: number, y: number, color: number, textColor: string): { c: Phaser.GameObjects.Container; t: Phaser.GameObjects.Text } {
    const c = this.add.container(x, y).setVisible(false);
    const bg = this.add.graphics();
    bg.fillStyle(color, 1);
    bg.fillCircle(0, 0, 11);
    bg.lineStyle(2.5, 0xffffff, 1);
    bg.strokeCircle(0, 0, 11);
    c.add(bg);
    const t = addText(this, 0, 0, '1', 13, textColor).setOrigin(0.5);
    c.add(t);
    return { c, t };
  }

  private buildTopBarContent(): void {
    const compact = this.compact;
    this.topLeftBox = this.add.container(0, 0).setDepth(1005);
    this.topCenterBox = this.add.container(0, 0).setDepth(1005);
    this.topRightBox = this.add.container(0, 0).setDepth(1005);

    // ---------- левая группа: уровень + монеты + звёзды ----------
    const L = this.topLeftBox;
    const coinsX = compact ? 68 : 214;
    const coinW = compact ? 132 : 136;
    const coinH = compact ? 46 : 44;
    const starsX = compact ? 210 : 358;
    const starsW = compact ? 120 : 104;
    // v1.34: подложка группы — запечённая текстура (раньше Graphics с 5 скруглёнными фигурами в каждом кадре)
    L.add(
      bakePanel(this, `top_badge_${compact ? 'c' : 'd'}`, { x: -4, y: -32, w: starsX + starsW + 8, h: 64 }, (g) => {
        g.fillStyle(0xd9ccf7, 1);
        g.fillCircle(compact ? 30 : 36, 0, compact ? 27 : 25);
        g.lineStyle(3, 0xa08be4, 1);
        g.strokeCircle(compact ? 30 : 36, 0, compact ? 27 : 25);
        g.fillStyle(0xffffff, 0.45);
        g.fillEllipse(compact ? 22 : 29, -11, compact ? 24 : 22, 11);
        // пилюли
        g.fillStyle(0xfff3d0, 1);
        g.fillRoundedRect(coinsX, -coinH / 2, coinW, coinH, coinH / 2);
        g.lineStyle(2.5, 0xf0c97a, 1);
        g.strokeRoundedRect(coinsX, -coinH / 2, coinW, coinH, coinH / 2);
        g.fillStyle(0xefeaFF, 1);
        g.fillRoundedRect(starsX, -coinH / 2, starsW, coinH, coinH / 2);
        g.lineStyle(2.5, 0xc9b8f2, 1);
        g.strokeRoundedRect(starsX, -coinH / 2, starsW, coinH, coinH / 2);
      }),
    );

    this.topLevelNum = addText(this, compact ? 30 : 36, 0, '1', compact ? 28 : 26, '#6A54B0').setOrigin(0.5);
    L.add(this.topLevelNum);

    if (!compact) {
      this.topLevelText = addText(this, 72, -13, i18n('Ур. 1'), 16, COLORS.brown).setOrigin(0, 0.5);
      L.add(this.topLevelText);
      this.topXpBar = this.add.graphics();
      L.add(this.topXpBar);
    }

    L.add(this.add.image(coinsX + (compact ? 26 : 26), 0, 'icon_coin').setDisplaySize(compact ? 34 : 32, compact ? 34 : 32));
    this.topCoinText = addText(this, coinsX + (compact ? 46 : 48), 0, '0', compact ? 25 : 22, '#7A5220').setOrigin(0, 0.5);
    L.add(this.topCoinText);
    L.add(this.add.image(starsX + (compact ? 25 : 24), 0, 'icon_star').setDisplaySize(compact ? 32 : 30, compact ? 32 : 30));
    this.topStarText = addText(this, starsX + (compact ? 45 : 44), 0, '0', compact ? 25 : 22, '#6A54B0').setOrigin(0, 0.5);
    L.add(this.topStarText);

    // ---------- центр: часы и дата ----------
    const C = this.topCenterBox;
    const pw = compact ? 244 : 216;
    const ph = compact ? 56 : 52;
    C.add(
      bakePanel(this, `top_clock_${compact ? 'c' : 'd'}`, { x: -pw / 2 - 3, y: -ph / 2 - 3, w: pw + 6, h: ph + 6 }, (g) => {
        g.fillStyle(0xffffff, 0.95);
        g.fillRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
        g.lineStyle(2.5, 0xf0c9b8, 1);
        g.strokeRoundedRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
      }),
    );
    this.topSun = this.add.image(compact ? -92 : -80, 0, 'icon_sun').setDisplaySize(compact ? 32 : 28, compact ? 32 : 28);
    C.add(this.topSun);
    this.topClockText = addText(this, compact ? -68 : -58, compact ? -11 : -10, '10:00', compact ? 27 : 24, COLORS.brown).setOrigin(0, 0.5);
    C.add(this.topClockText);
    this.topDateText = addText(this, compact ? -68 : -58, compact ? 13 : 12, '', compact ? 15 : 12, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
    C.add(this.topDateText);

    // ---------- правая группа: задания, улучшения, звук, пауза ----------
    const R = this.topRightBox;
    if (compact) {
      // компактный режим: три крупные иконочные кнопки, звук — в меню паузы
      const pauseB = iconButton(this, -44, 0, 'icon_pause', () => this.openPause(), { size: 54, silent: false });
      const questsB = iconButton(this, -106, 0, 'icon_quest', () => this.tryOpen('quests', () => this.openQuests()), { size: 54 });
      const shopB = iconButton(this, -168, 0, 'icon_shop', () => this.tryOpen('upgrades', () => this.openShop()), { size: 54 });
      const renoB = iconButton(this, -230, 0, 'icon_roller', () => this.tryOpen('reno', () => this.openRenovation()), { size: 54 });
      this.topQuestsBtn = questsB;
      this.topShopBtn = shopB;
      this.topRenoBtn = renoB;
      R.add([pauseB, questsB, shopB, renoB]);
      const qb = this.makeBadge(-106 + 19, -19, 0xe84f7a, '#FFFFFF');
      this.questBadge = qb.c;
      this.questBadgeText = qb.t;
      R.add(this.questBadge);
      const sb = this.makeBadge(-168 + 19, -19, 0xffb52e, '#7A4E16');
      this.shopBadge = sb.c;
      this.shopBadgeText = sb.t;
      R.add(this.shopBadge);
      const rb = this.makeBadge(-230 + 19, -19, 0xffb52e, '#7A4E16');
      this.renoBadge = rb.c;
      this.renoBadgeText = rb.t;
      R.add(this.renoBadge);
      this.soundBtn = null;
    } else {
      const questsBtn = new UIButton(this, {
        x: -479,
        y: 0,
        w: 124,
        h: 44,
        icon: 'icon_quest',
        label: i18n('Задания'),
        color: 'cream',
        fontSize: 16,
        radius: 22,
        onClick: () => this.tryOpen('quests', () => this.openQuests()),
      });
      const shopBtn = new UIButton(this, {
        x: -337,
        y: 0,
        w: 148,
        h: 44,
        icon: 'icon_shop',
        label: i18n('Улучшения'),
        color: 'cream',
        fontSize: 16,
        radius: 22,
        onClick: () => this.tryOpen('upgrades', () => this.openShop()),
      });
      const renoBtn = new UIButton(this, {
        x: -197,
        y: 0,
        w: 120,
        h: 44,
        icon: 'icon_roller',
        label: i18n('Ремонт'),
        color: 'cream',
        fontSize: 16,
        radius: 22,
        onClick: () => this.tryOpen('reno', () => this.openRenovation()),
      });
      const sound = iconButton(this, -108, 0, this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on', () => this.toggleSound(), { size: 46 });
      const pause = iconButton(this, -54, 0, 'icon_pause', () => this.openPause(), { size: 46 });
      this.topQuestsBtn = questsBtn;
      this.topShopBtn = shopBtn;
      this.topRenoBtn = renoBtn;
      R.add([questsBtn, shopBtn, renoBtn, sound, pause]);
      this.soundBtn = sound;
      const qb = this.makeBadge(-479 + 62, -18, 0xe84f7a, '#FFFFFF');
      this.questBadge = qb.c;
      this.questBadgeText = qb.t;
      R.add(this.questBadge);
      const sb = this.makeBadge(-337 + 70, -18, 0xffb52e, '#7A4E16');
      this.shopBadge = sb.c;
      this.shopBadgeText = sb.t;
      R.add(this.shopBadge);
      const rb = this.makeBadge(-152, -15, 0xffb52e, '#7A4E16');
      this.renoBadge = rb.c;
      this.renoBadgeText = rb.t;
      R.add(this.renoBadge);
    }
  }

  /**
   * Позиционирует якорные HUD-контейнеры под текущую видимую область экрана.
   * Координаты считаются в привычной раскладке 1280×720 (как раньше), а затем
   * переносятся в мир с компенсацией панорамы/масштаба камеры — HUD всегда приклеен к экрану.
   */
  private layoutHud(): void {
    const l = viewport.layout;
    const s = this.uiScale;
    const z = this.camZ;
    const ox = this.camCX - 640 / z;
    const oy = this.camCY - 360 / z;
    const hx = (xOld: number): number => ox + xOld / z;
    const hy = (yOld: number): number => oy + yOld / z;
    const topH = this.compact ? 76 : 68;
    const g = this.topBg;
    g.clear();
    g.fillStyle(0xfff8f1, 0.95);
    g.fillRect(l.left - 24, l.top - 24, l.worldW + 48, topH + 24);
    g.fillStyle(0x6b3f52, 0.1);
    g.fillRect(l.left - 24, l.top + topH, l.worldW + 48, 7);
    g.lineStyle(3, 0xf3d3c3, 1);
    g.lineBetween(l.left - 24, l.top + topH, l.right + 24, l.top + topH);
    g.setPosition(ox, oy).setScale(1 / z);

    const cy = l.top + (this.compact ? 38 : 34);
    this.topLeftBox.setPosition(hx(l.left + 10), hy(cy)).setScale(1 / z);
    // на десктопе часы чуть левее центра, чтобы справа поместились все кнопки без наложений
    this.topCenterBox.setPosition(hx(this.compact ? 640 : 602), hy(cy)).setScale(1 / z);
    this.topRightBox.setPosition(hx(l.right - 8), hy(cy)).setScale(1 / z);

    // на телефоне приподнимаем карточку клиента, чтобы она не пересекалась с подсказкой;
    // свёрнутая карточка при смене камеры/раскладки остаётся за левым краем экрана
    this.tweens.killTweensOf(this.clipRoot);
    this.clipRoot
      .setPosition(hx(this.clipboardCollapsed ? this.clipboardCollapsedX() : this.clipboardExpandedX()), hy(this.clipboardY()))
      .setScale(s / z);
    // язычок карточки клиента: прижат к её правому краю, а в свёрнутом виде — к левому краю экрана
    if (this.clipTab) {
      this.tweens.killTweensOf(this.clipTab);
      const tabXOld = this.clipboardCollapsed ? l.left + 20 : this.clipboardExpandedX() + (CLIP_W / 2) * s + 16;
      this.clipTab.setPosition(hx(tabXOld), hy(this.clipboardY())).setScale(1 / z);
    }
    this.promptRoot.setPosition(hx(640), hy(l.bottom - 8)).setScale(s / z);
    // кнопки «свободной минутки» — над полосой подсказки
    this.idleRoot?.setPosition(hx(640), hy(l.bottom - 8 - 100 * s)).setScale(s / z);
    // подсказка-обучалка первого визита — над полосой подсказки (вместо кнопок свободной минутки)
    this.tutTipRoot?.setPosition(hx(640), hy(l.bottom - 8 - 108 * s)).setScale(s / z);
    // кнопки камеры и мини-игр: правая кромка экрана, чуть ниже верхней панели
    this.camCtl?.setPosition(hx(l.right - 28 * s), hy(l.top + 300)).setScale(s / z);
    this.gamesCtl?.setPosition(hx(l.right - 28 * s), hy(l.top + 246)).setScale(s / z);
  }

  private refreshTopBar(): void {
    const d = this.store.data;
    const bounds = this.xpBounds();
    this.topLevelNum?.setText(String(d.level));
    this.topLevelText?.setText(i18n('Ур. {0}', [d.level]));
    const bar = this.topXpBar;
    if (bar) {
      bar.clear();
      bar.fillStyle(0xf3dcd2, 1);
      bar.fillRoundedRect(72, -1, 132, 14, 7);
      if (bounds.ratio > 0.01) {
        bar.fillStyle(0xffc24a, 1);
        bar.fillRoundedRect(72, -1, Math.max(14, 132 * bounds.ratio), 14, 7);
        bar.fillStyle(0xffffff, 0.45);
        bar.fillRoundedRect(78, 1, Math.max(4, 132 * bounds.ratio - 12), 4, 2);
      }
    }
    this.topCoinText.setText(String(d.coins));
    this.topStarText.setText(String(d.stars));
    this.topDateText.setText(i18n('День {0} · {1}', [d.day, formatDate(d.day)]));
    this.refreshClockUI();
  }

  private xpBounds(): { ratio: number } {
    return { ratio: levelProgress(this.store.data.xp).ratio };
  }

  /* ------------------------- постепенные разблокировки (v1.27) ------------------------- */

  /** Открыть раздел, если система уже доступна; иначе — подсказка, когда она откроется. */
  private tryOpen(id: UnlockId, fn: () => void): void {
    if (this.store.isUnlocked(id)) {
      fn();
      return;
    }
    audio.play('error');
    showToast(this, unlockRequirementText(id), { icon: 'icon_lock', y: 96, duration: 2600 });
  }

  /**
   * Приглушает кнопки ещё закрытых систем: они остаются на экране как видимый горизонт
   * прогресса («вот что откроется дальше»), но не открывают раздел до условия.
   */
  private refreshUnlockVisuals(): void {
    const dim = (c: Phaser.GameObjects.Container | null, id: UnlockId): void => {
      if (c) c.setAlpha(this.store.isUnlocked(id) ? 1 : 0.45);
    };
    dim(this.topQuestsBtn, 'quests');
    dim(this.topShopBtn, 'upgrades');
    dim(this.topRenoBtn, 'reno');
    dim(this.idlePlayBtn, 'games');
    dim(this.idleDecorBtn, 'decor');
    this.refreshGamesButton();
  }

  /** Фиксирует выполненные условия открытия и показывает тост «Открылось: …» за каждую новую систему. */
  private announceUnlocks(): void {
    const fresh = this.store.syncUnlocks();
    this.refreshUnlockVisuals();
    if (!fresh.length || !this.scene.isActive()) return;
    // v1.28: если визит повысил уровень, новые разделы покажет окно «Новый уровень!» — без дубля тостами
    if (this.pendingLevel) {
      this.pendingLevelUnlocks.push(...fresh);
      return;
    }
    fresh.forEach((id, i) => {
      this.time.delayedCall(1300 + i * 2700, () => {
        if (!this.scene.isActive()) return;
        showToast(this, i18n('Открылось: {0}', [unlockTitle(id)]), { icon: UNLOCK_DEFS[id].icon, color: 'gold', y: 96, duration: 2700 });
        audio.play('stage');
      });
    });
  }

  private refreshHudBadges(): void {
    this.refreshUnlockVisuals();
    const q = this.store.questsClaimable() + this.store.weeklyClaimable() + this.store.goalsClaimable();
    this.questBadge?.setVisible(q > 0);
    this.questBadgeText?.setText(String(q));
    // подсказка о доступной покупке
    let canBuy = 0;
    for (const def of UPGRADES) {
      if (this.store.canBuyUpgrade(def.id).ok) canBuy++;
    }
    this.shopBadge?.setVisible(canBuy > 0);
    this.shopBadgeText?.setText('!');
    // подсказка о доступном ремонте или стиле
    let canReno = 0;
    for (const z of ZONES) if (this.store.canRenovate(z.id).ok) canReno++;
    for (const s of STYLES) if (this.store.canBuyStyle(s.id).ok) canReno++;
    this.renoBadge?.setVisible(canReno > 0);
    this.renoBadgeText?.setText('!');
  }

  private toggleSound(): void {
    const muted = !this.store.data.muted;
    this.store.data.muted = muted;
    audio.setMuted(muted);
    this.store.requestSave();
    if (!muted) {
      audio.unlock();
      audio.startAmbient();
    }
    const img = this.soundBtn?.list.find((o) => o instanceof Phaser.GameObjects.Image) as Phaser.GameObjects.Image | undefined;
    img?.setTexture(muted ? 'icon_sound_off' : 'icon_sound_on');
  }

  private refreshClockText(): void {
    const str = formatClock(this.clock);
    if (str !== this.lastClockStr) {
      this.lastClockStr = str;
      this.topClockText?.setText(str);
    }
  }

  private refreshClockUI(): void {
    this.refreshClockText();
    const t = themeForClock(this.clock);
    if (t !== this.theme) this.setTheme(t);
  }

  private setTheme(t: ThemeId): void {
    if (t === this.theme) return;
    this.theme = t;
    audio.setTimeTheme(t);
    this.topSun?.setTexture(t === 'night' ? 'icon_moon' : 'icon_sun');
    void this.refreshBg(t, false);
  }

  private setClockInstant(minute: number): void {
    this.clock = minute;
    this.lastClockStr = '';
    const t = themeForClock(minute);
    this.theme = t;
    audio.setTimeTheme(t);
    this.topSun?.setTexture(t === 'night' ? 'icon_moon' : 'icon_sun');
    this.refreshClockUI();
    void this.refreshBg(t, true);
  }

  private tickClock(dt: number): void {
    const end = this.store.dayEndMinute();
    if (this.clock >= end) {
      this.closing = true;
      return;
    }
    this.clock = Math.min(end, this.clock + dt * MIN_PER_SEC);
    if (this.clock >= end) this.closing = true;
    this.refreshClockUI();
  }

  /* ======================================================================
   *  КАРТОЧКА КЛИЕНТА (КЛИПБОРД) — якорь «левый нижний угол»
   * ==================================================================== */

  private buildClipboard(): void {
    this.clipRoot = this.add.container(0, 0).setDepth(1000);
    this.clipStageDots = [];
    this.clipStageLabels = [];

    // планшет стал выше: в нём помещается весь индивидуальный маршрут (до 8 процедур)
    // v1.34: статичная основа планшета запечена в текстуру (в кадре — картинка, а не перерисовка Graphics)
    this.clipRoot.add(
      bakePanel(
        this,
        `clip_panel_${CLIP_W}x${CLIP_H}`,
        { x: -CLIP_W / 2 - 6, y: -CLIP_H / 2 - 14, w: CLIP_W + 12, h: CLIP_H + 30 },
        (g) => {
          drawPanel(g, -CLIP_W / 2 - 2, -CLIP_H / 2 - 1, CLIP_W + 4, CLIP_H + 2, { radius: 26, fill: 0xfffbf6, fillAlpha: 0.96, border: 0xefc8b6 });
          // «зажим» планшета
          g.fillStyle(0xffb6cc, 1);
          g.fillRoundedRect(-33, -CLIP_H / 2 - 11, 66, 20, 10);
          g.lineStyle(2.5, 0xe885a4, 1);
          g.strokeRoundedRect(-33, -CLIP_H / 2 - 11, 66, 20, 10);
          g.fillStyle(0xfff8f2, 1);
          g.fillCircle(0, -CLIP_H / 2 - 1, 5);
        },
      ),
    );

    this.clipRoot.add(addText(this, -141, -CLIP_H / 2 + 14, i18n('КЛИЕНТ'), 13, '#B48C7C', { fontStyle: 'normal' }));

    // круглый аватар (текстура уже с обрезкой по кругу — без масок)
    const avRing = this.add.graphics();
    avRing.fillStyle(0xffe9ef, 1);
    avRing.fillCircle(-99, -86, 45);
    this.clipRoot.add(avRing);
    this.clipAvatar = this.add.image(-99, -86, avatarKey('luna')).setDisplaySize(90, 90);
    this.clipRoot.add(this.clipAvatar);

    this.clipName = addText(this, -44, -126, '', 24, COLORS.brown);
    this.clipRoot.add(this.clipName);
    this.clipBreed = addText(this, -44, -94, '', 13, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 186 }, lineSpacing: 0 });
    this.clipRoot.add(this.clipBreed);

    this.clipTriggers = this.add.container(0, 0);
    this.clipRoot.add(this.clipTriggers);

    // чипы пожеланий гостя (v1.12) — в верхней строке планшета, справа от «КЛИЕНТ»
    this.clipWish = this.add.container(0, -155);
    this.clipRoot.add(this.clipWish);

    // строка «ухода» (дин. список маршрута создаётся в renderClipStages)
    this.clipRoot.add(addText(this, -141, 106, i18n('Спокойствие'), 13, '#B48C7C', { fontStyle: 'normal' }));
    this.clipRoot.add(this.add.image(-130, 131, 'icon_heart').setDisplaySize(22, 22));
    // полоса спокойствия: желоб и заливка — картинки-текстуры (v1.34, без перерисовки Graphics в кадре)
    ensureBarTexture(this, 'bg', 196, 16, 8);
    ensureBarTexture(this, 'fill', 196, 16, 8);
    this.clipCalmBar = this.add.image(-13, 131, 'bar_bg_196x16_8').setDisplaySize(198, 18);
    this.clipRoot.add(this.clipCalmBar);
    this.clipCalmFill = this.add.image(-111, 131, 'bar_fill_196x16_8').setOrigin(0, 0.5).setDisplaySize(196, 16).setVisible(false);
    this.clipRoot.add(this.clipCalmFill);
    this.clipCalmText = addText(this, 133, 131, '—', 18, COLORS.pinkDeep).setOrigin(1, 0.5);
    this.clipRoot.add(this.clipCalmText);

    // клик по карточке вновь открывает окно заказа (если оно было закрыто)
    this.clipRoot.setSize(CLIP_W, CLIP_H);
    this.clipRoot.setInteractive(new Phaser.Geom.Rectangle(0, 0, CLIP_W, CLIP_H), Phaser.Geom.Rectangle.Contains);
    this.clipRoot.input!.cursor = 'pointer';
    this.clipRoot.on('pointerup', () => {
      const c = this.current;
      if (!c || this.modal.isOpen) return;
      if (c.stage === 'intro' && !this.clientCardOpen) {
        audio.play('click');
        this.openClientCard();
      }
    });

    // «язычок»-стрелочка сбоку карточки клиента: сворачивает её влево и возвращает обратно
    const tab = this.add.container(0, 0).setDepth(1001).setVisible(true);
    tab.add(
      bakePanel(this, 'btn_clip_tab', { x: -22, y: -46, w: 44, h: 100 }, (g) => {
        drawPanel(g, -20, -44, 40, 88, {
          radius: 20,
          fill: 0xfff8f2,
          border: 0xf3b8cb,
          strokeWidth: 2.5,
          shadow: true,
          shadowAlpha: 0.2,
          highlight: false,
        });
      }),
    );
    this.clipTabArrow = this.add.image(0, 0, 'icon_arrow').setDisplaySize(20, 20).setTint(0xd95f86);
    tab.add(this.clipTabArrow);
    tab.setSize(40, 88);
    tab.setInteractive(new Phaser.Geom.Rectangle(0, 0, 40, 88), Phaser.Geom.Rectangle.Contains);
    tab.input!.cursor = 'pointer';
    tab.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
    });
    tab.on('pointerup', () => {
      // v1.16: карточку можно свернуть и в «свободную минутку», когда клиента ещё нет
      if (this.modal.isOpen) return;
      this.toggleClipboard();
    });
    tab.on('pointerover', () => {
      this.tweens.add({ targets: tab, scale: 1.08 / this.camZ, duration: 110 });
    });
    tab.on('pointerout', () => {
      this.tweens.add({ targets: tab, scale: 1 / this.camZ, duration: 110 });
    });
    this.clipTab = tab;
    this.refreshClipTab();
  }

  private clipboardY(): number {
    const l = viewport.layout;
    const s = this.uiScale;
    const clipLift = this.compact ? 108 : 0;
    return l.bottom - 10 - (CLIP_H / 2) * s - clipLift;
  }

  private clipboardExpandedX(): number {
    return viewport.layout.left + 16 + (CLIP_W / 2) * this.uiScale;
  }

  private clipboardCollapsedX(): number {
    return viewport.layout.left - (CLIP_W / 2) * this.uiScale - 16;
  }

  /** Стрелка показывает, куда «уедет» карточка: влево (свернуть) или вправо (развернуть). */
  private refreshClipTab(): void {
    this.clipTabArrow.setFlipX(!this.clipboardCollapsed);
  }

  private toggleClipboard(): void {
    if (this.clipboardCollapsed) this.expandClipboard();
    else this.collapseClipboard();
  }

  /** Свернуть карточку клиента слева вбок: она уезжает за левый край, остаётся аккуратный язычок со стрелочкой. */
  private collapseClipboard(): void {
    if (this.clipboardCollapsed) return;
    this.clipboardCollapsed = true;
    audio.play('click');
    this.tweens.killTweensOf(this.clipRoot);
    this.tweens.killTweensOf(this.clipTab);
    const leftTarget = this.hudToWorld(viewport.layout.left + 20, this.clipboardY());
    this.tweens.add({ targets: this.clipRoot, x: this.hudToWorld(this.clipboardCollapsedX(), this.clipboardY()).x, duration: 230, ease: 'Cubic.easeIn' });
    this.tweens.add({ targets: this.clipTab, x: leftTarget.x, scale: 1 / this.camZ, duration: 230, ease: 'Cubic.easeOut' });
    this.refreshClipTab();
    if (this.current) this.setPromptFor(this.current);
  }

  /** Развернуть свёрнутую карточку клиента слева обратно. */
  private expandClipboard(): void {
    if (!this.clipboardCollapsed) return;
    this.clipboardCollapsed = false;
    audio.play('click');
    this.tweens.killTweensOf(this.clipRoot);
    this.tweens.killTweensOf(this.clipTab);
    const xOld = this.clipboardExpandedX();
    const tabXOld = xOld + (CLIP_W / 2) * this.uiScale + 16;
    this.tweens.add({ targets: this.clipRoot, x: this.hudToWorld(xOld, this.clipboardY()).x, duration: 250, ease: 'Back.easeOut' });
    this.tweens.add({ targets: this.clipTab, x: this.hudToWorld(tabXOld, this.clipboardY()).x, scale: 1 / this.camZ, duration: 230, ease: 'Cubic.easeOut' });
    this.refreshClipTab();
    if (this.current) this.setPromptFor(this.current);
  }

  /** Возвращает карточку клиента слева в развёрнутое положение без анимации (новый клиент, сброс сцены). */
  private resetClipboardCollapse(showTab: boolean): void {
    this.clipboardCollapsed = false;
    this.tweens.killTweensOf(this.clipRoot);
    this.tweens.killTweensOf(this.clipTab);
    const xOld = this.clipboardExpandedX();
    const tabXOld = xOld + (CLIP_W / 2) * this.uiScale + 16;
    const p = this.hudToWorld(xOld, this.clipboardY());
    const tp = this.hudToWorld(tabXOld, this.clipboardY());
    this.clipRoot.setPosition(p.x, p.y);
    this.clipTab.setPosition(tp.x, tp.y);
    this.clipTab.setVisible(showTab).setScale(1 / this.camZ);
    this.refreshClipTab();
  }

  /** Перерисовывает список процедур под маршрут конкретного клиента (2 колонки × до 4 строк). */
  private renderClipStages(route: StageId[]): void {
    for (const d of this.clipStageDots) d.destroy();
    for (const l of this.clipStageLabels) l.destroy();
    this.clipStageDots = [];
    this.clipStageLabels = [];
    // строки этапов занимают место между триггерами (y≈-8) и подписью «Спокойствие» (y=106)
    const rowsY = [14, 36, 58, 80];
    route.forEach((stage, i) => {
      if (i >= 8) return;
      const col = i % 2;
      const x = col === 0 ? -141 : -1;
      const y = rowsY[Math.floor(i / 2)];
      const dot = this.add.graphics();
      const info = isWorkStage(stage) ? STAGE_INFO[stage as WorkStageId] : null;
      const label = addText(this, x + 22, y, info?.short ?? stage, 13.5, COLORS.brown).setOrigin(0, 0.5);
      this.clipRoot.add(dot);
      this.clipRoot.add(label);
      this.clipStageDots.push(dot);
      this.clipStageLabels.push(label);
      void x;
    });
  }

  private refreshClipboardEmpty(): void {
    this.resetClipboardCollapse(true);
    this.clipAvatar.setVisible(false);
    this.clipName.setText(i18n('Ждём клиента'));
    this.clipBreed.setText(i18n('Ждём нового гостя'));
    this.clipTriggers.removeAll(true);
    this.clipWish?.removeAll(true);
    this.renderClipStages([]);
    this.setStageStates(-1);
    this.lastCalmDrawn = -1;
    this.drawCalm(0);
    this.clipCalmText.setText('—');
  }

  private refreshClipboardFor(def: PetDef, route: StageId[]): void {
    this.resetClipboardCollapse(true);
    this.clipAvatar.setTexture(avatarKey(def.id)).setDisplaySize(90, 90).setVisible(true);
    const vip = !!this.current?.slot.vip;
    const vipOrder = !!this.current?.slot.vipOrder;
    this.clipName.setText(def.name);
    this.clipBreed.setText(
      def.exotic
        ? i18n('★ Эксклюзив · {0}', [def.breed])
        : vipOrder
          ? i18n('★ VIP-заказ сети · {0}', [def.breed])
          : vip
            ? i18n('★ VIP-гость · {0}', [def.breed])
            : def.breed,
    );
    this.clipBreed.setColor(def.exotic || vip ? '#B0791E' : COLORS.brownSoft);
    this.clipTriggers.removeAll(true);
    let cx = -145;
    for (const t of def.triggers) {
      const tr = TRIGGERS[t];
      const w = this.addChip(this.clipTriggers, cx, -26, tr.icon, tr.label, tr.bg, tr.fg);
      cx += w + 5;
    }
    this.renderClipStages(route);
    this.setStageStates(0);
    this.lastCalmDrawn = -1;
    this.drawCalm(0);
    if (this.current) this.drawClipWishes(this.current);
  }

  /** Маленькая цветная «фишка» с иконкой (координаты — локальные для родителя). Возвращает ширину. */
  private addChip(
    parent: Phaser.GameObjects.Container,
    x: number,
    y: number,
    icon: string,
    label: string,
    bg: string,
    fg: string,
  ): number {
    const t = addText(this, 0, 0, label, 13, fg, { fontStyle: 'bold' });
    const w = 26 + t.width + 10;
    // v1.34: подложка «фишки» — запечённая текстура (раньше несколько Graphics-чипов в кадре давали заметный earcut)
    parent.add(
      bakePanel(this, `chip_${Math.round(w)}_${bg.replace('#', '')}_${fg.replace('#', '')}`, { x: x - 2, y: y - 16, w: w + 4, h: 32 }, (g) => {
        g.fillStyle(hex(bg), 1);
        g.fillRoundedRect(x, y - 14, w, 28, 14);
        g.lineStyle(2, hex(fg), 0.35);
        g.strokeRoundedRect(x, y - 14, w, 28, 14);
      }),
    );
    const ic = this.add.image(x + 16, y, icon).setDisplaySize(17, 17);
    parent.add(ic);
    t.setPosition(x + 26, y).setOrigin(0, 0.5);
    parent.add(t);
    return w;
  }

  /** Событие текущего дня (v1.12). */
  private dayEvent() {
    return eventDefForDay(this.store.data.day);
  }

  /* ------------------------- пожелания гостя (v1.12) ------------------------- */

  /** Контекст визита для проверки пожеланий. */
  private wishCtxFor(c: ClientRuntime): WishContext {
    return {
      petCount: c.petCount,
      calmAvg: c.calmTime > 0 ? c.calmSum / c.calmTime : 0,
      elapsed: c.totalTime,
      parTime: c.def.parTime,
      panics: c.panics,
      treatUsed: c.treatUsed,
      toyUsed: c.toyUsed,
      styleId: c.styleId,
      careId: c.careId,
      dryMethod: c.dryMethod,
    };
  }

  /** Что из лавки мелочей есть в запасе — такие пожелания и предлагаем. */
  private wishAvail(): WishAvail {
    let treat = false;
    let toy = false;
    let accessory = false;
    let care = false;
    for (const id of TREAT_ORDER) if (this.store.itemCount(id) > 0) treat = true;
    for (const id of TOY_ORDER) if (this.store.itemCount(id) > 0) toy = true;
    for (const id of STYLE_ORDER) if (this.store.itemCount(id) > 0) accessory = true;
    for (const id of CARE_ORDER) if (id !== 'care_base' && this.store.itemCount(id) > 0) care = true;
    return { treat, toy, accessory, care };
  }

  /** Пожелания визита: одно обычному гостю, два — VIP и эксклюзивным. */
  private pickVisitWishes(def: PetDef, slot: Slot): WishId[] {
    const count = slot.vip || def.exotic ? 2 : 1;
    const seed = this.store.data.day * 100000 + Math.max(0, this.slotIndex - 1) * 977 + 5;
    return pickWishes(def, seed, count, this.wishAvail());
  }

  private resetWishState(c: ClientRuntime): void {
    const ctx = this.wishCtxFor(c);
    c.wishLive = c.wishes.map((id) => WISHES[id].done(ctx));
    // уже выполненные на старте не «объявляем» заново
    c.wishAnnounced = [...c.wishLive];
  }

  /** Живая проверка пожеланий во время визита; о первом выполнении — искорки и подпись. */
  private updateWishLive(c: ClientRuntime): void {
    if (!c.wishes.length) return;
    const ctx = this.wishCtxFor(c);
    let changed = false;
    c.wishes.forEach((id, i) => {
      const done = WISHES[id].done(ctx);
      if (done !== c.wishLive[i]) {
        c.wishLive[i] = done;
        changed = true;
      }
      if (done && !c.wishAnnounced[i]) {
        c.wishAnnounced[i] = true;
        if (!this.modal.isOpen && this.current === c && c.stage !== 'intro') {
          audio.play('quest');
          this.fx.sparkles(STAGE_X, 300, 8);
          this.fx.floatText(STAGE_X, 252, i18n('Пожелание исполнено!'), '#FFB52E', 24, '#FFFFFF');
        }
      }
    });
    if (changed) this.drawClipWishes(c);
  }

  /** Компактные чипы пожеланий в верхней строке планшета (✓ — выполнено). */
  private drawClipWishes(c: ClientRuntime): void {
    const box = this.clipWish;
    if (!box) return;
    box.removeAll(true);
    if (!c || c.wishes.length === 0) return;
    const items = c.wishes.map((id, i) => ({ id, def: WISHES[id], done: !!c.wishLive[i] }));
    const measure = (label: string): number => {
      const t = addText(this, 0, 0, label, 10, '#000000', { fontStyle: 'bold' });
      const w = 21 + t.width + 8;
      t.destroy();
      return w;
    };
    const makeChip = (it: { def: (typeof WISHES)[WishId]; done: boolean }, x: number, label: string): number => {
      const fg = it.done ? '#2F7D62' : it.def.fg;
      const bg = it.done ? '#e6f8f0' : it.def.bg;
      const t = addText(this, 0, 0, label, 10, fg, { fontStyle: 'bold' });
      const wd = 21 + t.width + 8;
      // v1.34: подложка чипа пожелания — запечённая текстура
      box.add(
        bakePanel(this, `wishchip_${Math.round(wd)}_${it.def.icon}_${it.done ? 'd' : 'n'}`, { x: x - 2, y: -13, w: wd + 4, h: 26 }, (g) => {
          g.fillStyle(hex(bg), 1);
          g.fillRoundedRect(x, -11, wd, 22, 11);
          g.lineStyle(1.8, hex(it.done ? '#63c79c' : it.def.fg), 0.5);
          g.strokeRoundedRect(x, -11, wd, 22, 11);
        }),
      );
      box.add(this.add.image(x + 11, 0, it.done ? 'icon_check' : it.def.icon).setDisplaySize(13, 13));
      t.setPosition(x + 20, 0).setOrigin(0, 0.5);
      box.add(t);
      return wd;
    };
    const gap = 4;
    // правый край чипов не заходит под окно заказа (оно перекрывает правый край планшета)
    const rightX = 127;
    const availW = 204;
    const total = items.reduce((sum, it) => sum + measure(it.def.short), 0) + gap * (items.length - 1);
    if (total > availW) {
      const doneN = items.filter((it) => it.done).length;
      const label = i18n('{0}/{1} желания', [doneN, items.length]);
      const wd = measure(label);
      makeChip({ def: items[0].def, done: doneN === items.length }, rightX - wd, label);
      return;
    }
    let x = rightX - total;
    for (const it of items) x += makeChip(it, x, it.def.short) + gap;
  }

  /** Индекс текущего этапа в маршруте клиента (для галочек на планшете). */
  private stageIndex(c: ClientRuntime): number {
    return c.stage === 'finish' ? c.route.length : c.routeIdx;
  }

  private setStageStates(activeIndex: number): void {
    const rowsY = [14, 36, 58, 80];
    for (let i = 0; i < this.clipStageDots.length; i++) {
      const col = i % 2;
      const x = (col === 0 ? -141 : -1) + 9;
      const y = rowsY[Math.floor(i / 2)];
      const dot = this.clipStageDots[i];
      if (!dot) continue;
      dot.clear();
      let state: 'done' | 'active' | 'pending' = 'pending';
      if (activeIndex > i) state = 'done';
      else if (activeIndex === i) state = 'active';
      const color = state === 'done' ? 0x63c79c : state === 'active' ? 0xf27fa2 : 0xe6d5ca;
      dot.fillStyle(color, 1);
      dot.fillCircle(x, y, 9);
      dot.lineStyle(2.5, state === 'pending' ? 0xd2bfb3 : 0xffffff, state === 'pending' ? 1 : 0.95);
      dot.strokeCircle(x, y, 9);
      if (state === 'active') {
        dot.fillStyle(0xffffff, 0.95);
        dot.fillCircle(x, y, 3.6);
      } else if (state === 'done') {
        dot.lineStyle(2.6, 0xffffff, 1);
        dot.beginPath();
        dot.moveTo(x - 4, y);
        dot.lineTo(x - 1, y + 3.2);
        dot.lineTo(x + 4.4, y - 3.4);
        dot.strokePath();
      }
      const label = this.clipStageLabels[i];
      if (!label) continue;
      label.setColor(state === 'active' ? COLORS.brown : state === 'done' ? '#7A9A8C' : '#B9A79C');
      label.setFontStyle(state === 'active' ? 'bold' : 'normal');
    }
  }

  private refreshClipboardStages(): void {
    const c = this.current;
    this.setStageStates(c ? this.stageIndex(c) : -1);
  }

  private drawCalm(calm: number): void {
    const pct = Math.round(Phaser.Math.Clamp(calm, 0, 100));
    if (pct === this.lastCalmDrawn) return;
    this.lastCalmDrawn = pct;
    if (pct > 0) {
      const color = pct > 60 ? 0x7fd3a8 : pct > 30 ? 0xffc24a : 0xf27f8f;
      this.clipCalmFill.setVisible(true).setTint(color);
      this.clipCalmFill.setCrop(0, 0, Math.min(196, Math.max(14, Math.round(196 * (pct / 100)))), 16);
    } else if (this.clipCalmFill.visible) {
      this.clipCalmFill.setVisible(false);
    }
    this.clipCalmText.setText(`${pct}%`);
    this.clipCalmText.setColor(pct > 60 ? '#3E9F7C' : pct > 30 ? '#B0791E' : '#D9506E');
  }

  /* ======================================================================
   *  НИЖНЯЯ ПОДСКАЗКА — якорь «нижний центр»
   * ==================================================================== */

  private buildPromptBar(): void {
    this.promptRoot = this.add.container(640, 712).setDepth(1000);
    // v1.34: панель подсказки — запечённая текстура
    this.promptRoot.add(
      bakePanel(this, 'prompt_panel', { x: -314, y: -69, w: 628, h: 70 }, (g) => {
        drawPanel(g, -310, -66, 620, 58, { radius: 29, fill: 0xfff9f2, fillAlpha: 0.94, border: 0xefc8b6 });
      }),
    );
    this.promptIcon = this.add.image(-276, -37, 'icon_paw').setDisplaySize(40, 40);
    this.promptRoot.add(this.promptIcon);
    this.promptHint = addText(this, -246, -37, '', 17, COLORS.brown).setOrigin(0, 0.5);
    this.promptRoot.add(this.promptHint);
    // полоса прогресса этапа: статичный желоб + заливка-картинка с crop по прогрессу (v1.34)
    ensureBarTexture(this, 'bg', 132, 18, 9);
    ensureBarTexture(this, 'fill', 132, 18, 9);
    this.promptRoot.add(this.add.image(176, -37, 'bar_bg_132x18_9').setDisplaySize(134, 20));
    this.promptBarFill = this.add.image(110, -37, 'bar_fill_132x18_9').setOrigin(0, 0.5).setDisplaySize(132, 18).setVisible(false);
    this.promptRoot.add(this.promptBarFill);
    // v1.15: «100%» не должно упираться в край панели — индикатор сдвинут левее
    this.promptPct = addText(this, 252, -37, '', 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
    this.promptRoot.add(this.promptPct);
  }

  private setPrompt(hint: string, progress: number, icon = 'icon_paw', color = 0x7fd3a8): void {
    const p = Phaser.Math.Clamp(progress, 0, 1);
    if (hint !== this.lastPromptHint) {
      this.lastPromptHint = hint;
      this.promptHint.setText(hint);
    }
    if (this.promptIcon.texture.key !== icon) {
      this.promptIcon.setTexture(icon);
      this.promptIcon.setDisplaySize(40, 40);
    }
    const pctStr = `${Math.round(p * 100)}%`;
    const key = `${Math.round(p * 200)}_${color}`;
    if (key !== this.lastPromptBarKey) {
      this.lastPromptBarKey = key;
      if (p > 0.005) {
        this.promptBarFill.setVisible(true).setTint(color);
        this.promptBarFill.setCrop(0, 0, Math.min(132, Math.max(14, Math.round(132 * p))), 18);
      } else if (this.promptBarFill.visible) {
        this.promptBarFill.setVisible(false);
      }
    }
    if (pctStr !== this.lastPromptPct) {
      this.lastPromptPct = pctStr;
      this.promptPct.setText(pctStr);
    }
  }

  /** Прогресс текущего этапа 0..1 (для полосы подсказки и тестов). */
  private stepProgress(c: ClientRuntime): number {
    switch (c.stage) {
      case 'ears':
        return 1 - c.ears;
      case 'nails':
        return c.nailsDone / 4;
      case 'cut':
        return 1 - c.fur;
      case 'comb':
        return 1 - c.comb;
      case 'scissors':
        return 1 - c.scissors;
      case 'wash':
        return 1 - c.dirt;
      case 'care':
        return 1 - c.care;
      case 'towel':
        return 1 - c.wet;
      case 'dry':
      case 'cabinet':
        return 1 - c.dry;
      case 'finish':
        return 1;
      default:
        return 0;
    }
  }

  /** Следующий этап маршрута (или null, если визит почти завершён). */
  private nextStageOf(c: ClientRuntime): StageId | null {
    return c.route[c.routeIdx + 1] ?? null;
  }

  private setPromptFor(c: ClientRuntime): void {
    const name = c.def.name;
    if (c.panicked) {
      this.setPrompt(i18n('{0} в панике! Скорее погладь!', [name]), c.calm / 100, 'icon_warning', 0xf27f8f);
      return;
    }
    if (c.stage === 'intro') {
      this.setPrompt(
        this.clipboardCollapsed
          ? i18n('Свёрнуто — нажми на стрелку слева')
          : this.clientCardOpen
            ? i18n('Нажми «Начать уход» или закрой окно')
            : i18n('Нажми на карточку клиента слева'),
        0,
        'icon_paw',
        0xf59bb0,
      );
      return;
    }
    if (c.stage === 'dry' && c.dryMethod === 'cabinet') {
      this.setPrompt(i18n('Тихий шкаф сушит и успокаивает…'), 1 - c.dry, 'icon_cabinet', 0xb7a3ef);
      return;
    }
    if (c.stage === 'cabinet') {
      this.setPrompt(i18n('Тихий шкаф сушит и успокаивает…'), 1 - c.dry, 'icon_cabinet', 0xb7a3ef);
      return;
    }
    if (c.stage === 'finish') {
      this.setPrompt(i18n('{0} сияет от счастья!', [name]), 1, 'icon_heart', 0xf59bb0);
      return;
    }
    if (isWorkStage(c.stage)) {
      const info = STAGE_INFO[c.stage as WorkStageId];
      if (c.stage === 'nails') {
        this.setPrompt(info.prompt(c.def), c.nailsDone / 4, info.icon, info.color);
      } else {
        // если игрок просто зажал кнопку и не двигает — мягко подсказываем, что инструмент нужно водить
        const p = this.input.activePointer;
        const holding = p.isDown && this.workZoneContains(c.stage, p.worldX, p.worldY) && !this.petHold && !c.panicked && !this.camDragging;
        const hint = holding && !this.workingNow ? i18n('Двигай инструментом!') : info.prompt(c.def);
        this.setPrompt(hint, this.stepProgress(c), info.icon, info.color);
      }
      return;
    }
    this.setPrompt(i18n('Клиент входит в салон…'), 0, 'icon_paw', 0x7fd3a8);
  }

  /* ======================================================================
   *  НЕМОДАЛЬНАЯ КАРТОЧКА ЗАКАЗА (открывается/закрывается, не блокирует игру)
   * ==================================================================== */

  private buildClientCard(): void {
    this.clientCard = this.add.container(640, 360).setDepth(2000).setVisible(false);
    // перехватываем клики по области карточки, чтобы инструмент не «работал» сквозь неё
    this.clientCard.setSize(690, 526);
    this.clientCard.setInteractive(new Phaser.Geom.Rectangle(0, 0, 690, 526), Phaser.Geom.Rectangle.Contains);
    this.clientCard.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
    });
  }

  /** Отрисовывает содержимое карточки заказа для текущего клиента на этапе intro. */
  private renderClientCard(def: PetDef, route: StageId[]): void {
    const card = this.clientCard;
    card.removeAll(true);
    const w = 680;
    const h = 520;
    const top = -h / 2;
    const vip = !!this.current?.slot.vip;
    const vipOrder = !!this.current?.slot.vipOrder;

    const g = this.add.graphics();
    drawPanel(g, -w / 2, -h / 2, w, h, { radius: 32, shadow: true, shadowAlpha: 0.24 });
    g.lineStyle(2, 0xf6dccd, 0.9);
    g.strokeRoundedRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 24);
    card.add(g);

    // v1.27: первый визит — компактная обучающая карточка без «стены текста»
    if (!this.store.data.tutorialSeen) {
      this.renderTutorialCard(card, def, route, w, h, top);
      return;
    }

    card.add(addText(this, 0, top + 42, i18n('Заказ клиента'), 31, COLORS.pinkDeep).setOrigin(0.5));
    const isNewClient = !this.store.hasMetClient(def.id);
    if (def.exotic) {
      card.add(
        addText(
          this,
          0,
          top + 74,
          i18n('★ Эксклюзивный клиент · повышенные опыт, монеты и репутация{0}', [isNewClient ? i18n(' · новичок') : '']),
          15,
          '#B0791E',
          { fontStyle: 'bold' },
        ).setOrigin(0.5),
      );
    } else if (vipOrder) {
      card.add(
        addText(this, 0, top + 74, i18n('★ VIP-заказ сети · +{0} монет за личный визит{1}', [this.store.vipOrder().manualReward, isNewClient ? i18n(' · новичок') : '']), 15, '#B0791E', { fontStyle: 'bold' }).setOrigin(0.5),
      );
    } else if (vip) {
      card.add(
        addText(this, 0, top + 74, i18n('★ VIP-гость · два пожелания и +30% к награде{0}', [isNewClient ? i18n(' · новичок') : '']), 15, '#B0791E', { fontStyle: 'bold' }).setOrigin(0.5),
      );
    } else if (isNewClient) {
      card.add(
        addText(this, 0, top + 74, i18n('Новый знакомый · +{0} монет за первый визит', [NEW_CLIENT_BONUS]), 15, '#3E9F7C', { fontStyle: 'bold' }).setOrigin(0.5),
      );
    }
    card.add(
      new UIButton(this, {
        x: w / 2 - 42,
        y: top + 42,
        w: 46,
        h: 46,
        icon: 'icon_close',
        color: 'cream',
        radius: 23,
        onClick: () => this.closeClientCard(),
      }),
    );

    // аватар и имя
    const av = this.add.image(-w / 2 + 106, top + 140, avatarKey(def.id)).setDisplaySize(116, 116);
    card.add(av);
    card.add(addText(this, -w / 2 + 186, top + 102, def.name, 34, COLORS.brown).setOrigin(0, 0.5));
    card.add(addText(this, -w / 2 + 186, top + 140, def.breed, 18, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    card.add(addText(this, -w / 2 + 186, top + 170, i18n('Любит: {0}', [def.likes]), 15, '#9C8AE0', { fontStyle: 'normal' }).setOrigin(0, 0.5));

    // описание
    card.add(
      addText(this, -w / 2 + 44, top + 198, def.blurb, 15, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w - 88 },
        lineSpacing: 1,
      }).setOrigin(0, 0),
    );

    // особенности
    card.add(addText(this, -w / 2 + 44, top + 258, i18n('Особенности:'), 15, COLORS.brown).setOrigin(0, 0.5));
    let cx = -w / 2 + 150;
    for (const tId of def.triggers) {
      const tr = TRIGGERS[tId];
      const labelText = addText(this, 0, 0, tr.label, 14, tr.fg, { fontStyle: 'bold' });
      const chipW = 34 + labelText.width + 14;
      const cg = this.add.graphics();
      cg.fillStyle(hex(tr.bg), 1);
      cg.fillRoundedRect(cx, top + 244, chipW, 30, 15);
      cg.lineStyle(2.5, hex(tr.fg), 0.4);
      cg.strokeRoundedRect(cx, top + 244, chipW, 30, 15);
      card.add(cg);
      card.add(this.add.image(cx + 19, top + 259, tr.icon).setDisplaySize(18, 18));
      labelText.setPosition(cx + 33, top + 259).setOrigin(0, 0.5);
      card.add(labelText);
      cx += chipW + 8;
    }

    // пожелания гостя (v1.12)
    const wishIds = this.current?.wishes ?? [];
    const wishTop = top + 280;
    const wb = this.add.graphics();
    drawPanel(wb, -w / 2 + 40, wishTop, w - 80, 50, {
      radius: 16,
      fill: 0xfff8e6,
      border: 0xf0c060,
      shadow: false,
      highlight: false,
      strokeWidth: 2.5,
    });
    card.add(wb);
    card.add(this.add.image(-w / 2 + 72, wishTop + 25, wishIds.length ? WISHES[wishIds[0]].icon : 'icon_heart').setDisplaySize(26, 26));
    const wishText =
      wishIds.length > 1
        ? i18n('Пожелания: {0}', [wishIds.map((id) => WISHES[id].short).join(' · ')])
        : wishIds.length === 1
          ? i18n('Пожелание: {0}', [wishLabel(wishIds[0], def)])
          : i18n('Без особых пожеланий');
    card.add(addText(this, -w / 2 + 96, wishTop + 16, wishText, 15, '#8A5E2E', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    card.add(
      addText(
        this,
        -w / 2 + 96,
        wishTop + 36,
        i18n('За каждое исполненное: чаевые +{0}%, опыт +{1}% и +{2} к интересу клиентов', [Math.round(WISH_REWARD_TIP * 100), Math.round(WISH_REWARD_XP * 100), WISH_REWARD_INTEREST]),
        11,
        '#B0791E',
        { fontStyle: 'normal' },
      ).setOrigin(0, 0.5),
    );

    // индивидуальный маршрут процедур (каждый визит свой!)
    const routeLabel = addText(this, 0, top + 352, i18n('Порядок ухода: {0}', [routineText(route)]), 13.5, '#7E68C8', {
      fontStyle: 'normal',
      align: 'center',
      wordWrap: { width: w - 80 },
      lineSpacing: 0,
    }).setOrigin(0.5);
    card.add(routeLabel);

    // совет
    const tipText = def.triggers.length
      ? i18n('Совет: {0}', [def.triggers.map((tId) => TRIGGERS[tId].tip).join(' ')])
      : i18n('Совет: работай аккуратно и не забывай поглаживать питомца.');
    const tipBox = this.add.graphics();
    drawPanel(tipBox, -w / 2 + 40, top + 373, w - 80, 46, {
      radius: 15,
      fill: 0xfff3e0,
      border: 0xf3d3a8,
      shadow: false,
      highlight: false,
      strokeWidth: 2,
    });
    card.add(tipBox);
    card.add(
      addText(this, 0, top + 396, tipText, 11.5, '#8A5E2E', {
        fontStyle: 'normal',
        align: 'center',
        wordWrap: { width: w - 116 },
        lineSpacing: 0,
      }).setOrigin(0.5),
    );

    // кнопка старта
    card.add(
      new UIButton(this, {
        x: 0,
        y: h / 2 - 50,
        w: 330,
        h: 62,
        icon: 'icon_paw',
        label: i18n('Начать уход'),
        color: 'pink',
        fontSize: 24,
        onClick: () => this.onIntroStart(),
      }),
    );
  }

  /**
   * Компактная карточка первого визита (v1.27): только имя, суть и порядок этапов —
   * без особенностей, пожеланий и советов, чтобы новичок не читал «стену текста» до
   * первого действия. Подсказки по ходу визита показывает updateTutorialTip().
   */
  private renderTutorialCard(card: Phaser.GameObjects.Container, def: PetDef, route: StageId[], w: number, h: number, top: number): void {
    card.add(addText(this, 0, top + 42, i18n('Первый гость'), 31, COLORS.pinkDeep).setOrigin(0.5));
    card.add(
      addText(this, 0, top + 76, i18n('Новый знакомый · +{0} монет за первый визит', [NEW_CLIENT_BONUS]), 15, '#3E9F7C', { fontStyle: 'bold' }).setOrigin(0.5),
    );
    card.add(
      new UIButton(this, {
        x: w / 2 - 42,
        y: top + 42,
        w: 46,
        h: 46,
        icon: 'icon_close',
        color: 'cream',
        radius: 23,
        onClick: () => this.closeClientCard(),
      }),
    );
    card.add(this.add.image(-w / 2 + 106, top + 152, avatarKey(def.id)).setDisplaySize(116, 116));
    card.add(addText(this, -w / 2 + 186, top + 126, def.name, 34, COLORS.brown).setOrigin(0, 0.5));
    card.add(addText(this, -w / 2 + 186, top + 162, def.breed, 18, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    card.add(addText(this, -w / 2 + 186, top + 190, i18n('Сейчас ты — мастер груминга'), 15, '#9C8AE0', { fontStyle: 'normal' }).setOrigin(0, 0.5));

    // короткое пояснение, что будет происходить
    const g = this.add.graphics();
    drawPanel(g, -w / 2 + 40, top + 222, w - 80, 94, {
      radius: 18,
      fill: 0xfff8e6,
      border: 0xf0c060,
      shadow: false,
      highlight: false,
      strokeWidth: 2.5,
    });
    card.add(g);
    card.add(
      addText(this, 0, top + 269, i18n('Проведи гостя через все этапы ухода — я буду подсказывать, что делать. Нажми «Начать уход».'), 16, '#8A5E2E', {
        align: 'center',
        wordWrap: { width: w - 140 },
        lineSpacing: 2,
      }).setOrigin(0.5),
    );

    card.add(
      addText(this, 0, top + 338, i18n('Порядок ухода: {0}', [routineText(route)]), 13.5, '#7E68C8', {
        fontStyle: 'normal',
        align: 'center',
        wordWrap: { width: w - 80 },
        lineSpacing: 0,
      }).setOrigin(0.5),
    );

    card.add(
      new UIButton(this, {
        x: 0,
        y: h / 2 - 74,
        w: 340,
        h: 62,
        icon: 'icon_paw',
        label: i18n('Начать уход'),
        color: 'pink',
        fontSize: 24,
        onClick: () => this.onIntroStart(),
      }),
    );

    // «Пропустить обучение» — для тех, кто уже знает игру: после клика показывается полная карточка
    const skip = addText(this, 0, h / 2 - 22, i18n('Пропустить обучение'), 14.5, '#9C8AE0', { fontStyle: 'bold' }).setOrigin(0.5);
    skip.setInteractive({ useHandCursor: true });
    skip.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      audio.play('click');
      this.store.data.tutorialSeen = true;
      this.store.requestSave();
      this.hideTutTip();
      this.renderClientCard(def, route);
    });
    card.add(skip);
  }

  /** Открыть окно заказа (повторно) — доступно на этапе intro. */
  private openClientCard(): void {
    const c = this.current;
    if (!c || c.stage !== 'intro' || this.modal.isOpen) return;
    this.renderClientCard(c.def, c.route);
    this.clientCardOpen = true;
    // пока открыто окно заказа, оно перекрывает язычок карточки клиента — прячем его на время окна
    // (если карточка уже свёрнута, язычок стоит у левого края экрана и окном не перекрывается)
    if (!this.clipboardCollapsed) this.clipTab?.setVisible(false);
    this.tweens.killTweensOf(this.clientCard);
    this.clientCardScale = 0.86;
    this.clientCard.setVisible(true).setAlpha(0);
    this.syncClientCardView();
    const proxy = { s: 0.86 };
    this.tweens.add({
      targets: proxy,
      s: 1,
      duration: 240,
      ease: 'Back.easeOut',
      onUpdate: () => {
        this.clientCardScale = proxy.s;
        this.syncClientCardView();
      },
      onComplete: () => {
        this.clientCardScale = 1;
        this.syncClientCardView();
      },
    });
    this.tweens.add({ targets: this.clientCard, alpha: 1, duration: 240, ease: 'Back.easeOut' });
    audio.play('open');
    this.setPromptFor(c);
  }

  /** Закрыть окно заказа: игра продолжается, открыть снова — кликом по карточке слева. */
  private closeClientCard(): void {
    if (!this.clientCardOpen) return;
    this.clientCardOpen = false;
    if (!this.clipboardCollapsed) this.clipTab?.setVisible(true);
    audio.play('close');
    this.tweens.killTweensOf(this.clientCard);
    this.clientCard.setVisible(true).setAlpha(1);
    this.clientCardScale = 1;
    this.syncClientCardView();
    const proxy = { s: 1 };
    this.tweens.add({
      targets: proxy,
      s: 0.9,
      duration: 130,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        this.clientCardScale = proxy.s;
        this.syncClientCardView();
      },
      onComplete: () => {
        this.clientCardScale = 1;
        this.syncClientCardView();
        if (!this.clientCardOpen) this.clientCard.setVisible(false);
      },
    });
    this.tweens.add({
      targets: this.clientCard,
      alpha: 0,
      duration: 130,
      ease: 'Quad.easeIn',
      onComplete: () => {
        if (!this.clientCardOpen) this.clientCard.setVisible(false);
      },
    });
    if (this.current) this.setPromptFor(this.current);
  }

  private hideClientCardNow(): void {
    this.clientCardOpen = false;
    this.clipTab?.setVisible(true);
    this.tweens.killTweensOf(this.clientCard);
    this.clientCardScale = 1;
    this.clientCard.setVisible(false).setAlpha(1);
    this.syncClientCardView();
  }

  /* ======================================================================
   *  ИГРОВОЙ ЦИКЛ
   * ==================================================================== */

  override update(time: number, delta: number): void {
    // ограничение 0.1 с защищает от «прыжков» после сворачивания вкладки,
    // но не замедляет игру на слабых устройствах (10+ fps)
    const rawDt = Math.min(delta / 1000, 0.1);
    const dt = rawDt * this.timeScale;
    // жесты превью обстановки работают и при открытом окне (окно ставит игру на паузу)
    this.updateDecorGestures();
    this.pet.update(dt);
    this.updateTool(rawDt);
    this.updateBubble(time);
    this.updateTray(this.modal.pausesGame || this.idleActive ? null : this.current);

    if (this.modal.pausesGame) {
      this.stopWorkLoop();
      return;
    }
    if (!this.started) return;
    this.updateEmployeesFx(rawDt);

    // отложенный старт «свободной минутки»: срабатывает, как только закрыты все окна
    if (this.pendingIdle && !this.modal.isOpen) {
      this.pendingIdle = false;
      if (!this.idleActive && !this.current && !this.closing) {
        // смена уже обслужена полностью, а игрок перезапустил игру на итогах — показываем итоги снова (без повторных бонусов)
        if (this.slotIndex >= this.schedule.length) this.endDay();
        else this.enterIdle();
      }
    }

    // «свободная минутка» между клиентами: время на обустройство салона
    if (this.idleActive) {
      this.updateIdle(dt);
      return;
    }

    this.tickClock(dt);

    const c = this.current;
    if (!c) return;
    this.workingNow = false;
    if (c.guardTimer > 0) c.guardTimer = Math.max(0, c.guardTimer - dt);

    // удержание сердечка — авто-поглаживания
    const p = this.input.activePointer;
    p.updateWorldPoint(this.cameras.main);
    if (this.petHold && p.isDown && this.isOverBubble(p.worldX, p.worldY)) this.tryPet(time);

    // паника: таймер восстановления
    if (c.panicked) {
      c.panicTimer -= dt;
      if (c.panicTimer <= 0) {
        c.panicked = false;
        c.calm = Math.max(c.calm, 22);
        c.stressTimer = 2.6;
        if (c.stage === 'wash' || c.stage === 'dry') this.fx.floatText(STAGE_X, 280, i18n('Успокоился…'), '#8A6A58', 24, '#FFFFFF');
      }
    }

    if (this.transitioning) {
      this.setPromptFor(c);
      return;
    }

    switch (c.stage) {
      case 'ears':
      case 'comb':
      case 'cut':
      case 'scissors':
      case 'wash':
      case 'care':
      case 'towel':
        this.updateWorkStage(c, dt);
        break;
      case 'nails':
        this.updateNails(c, dt);
        break;
      case 'dry':
        if (c.dryMethod === 'cabinet') this.updateCabinet(c, dt);
        else this.updateWorkStage(c, dt);
        break;
      case 'cabinet':
        this.updateCabinet(c, dt);
        break;
      case 'finish':
        break;
      default:
        break;
    }

    this.updateStaff(c, dt);
    this.updatePetVisuals(c);
    this.setPromptFor(c);
    this.drawCalm(c.calm);
    this.updateWishLive(c);
    this.updateHints(c, time);
    const pulse = c.stage === 'intro' && !this.clientCardOpen && !this.clipboardCollapsed ? 1 + Math.sin(time / 190) * 0.022 : 1;
    this.clipRoot.setScale((this.uiScale / this.camZ) * pulse);
  }

  /** Куда попадает инструмент: ватный диск работает только по мордочке, остальные — по всей рабочей зоне. */
  private workZoneContains(stage: StageId | null | undefined, x: number, y: number): boolean {
    if (stage === 'ears') return inFaceZone(x, y);
    return WORK_RECT.contains(x, y);
  }

  private updateWorkStage(c: ClientRuntime, dt: number): void {
    const p = this.input.activePointer;
    // pointer.x/y — экранные пиксели буфера; в мир переводим через камеру (zoom/scroll)
    p.updateWorldPoint(this.cameras.main);
    const wx = p.worldX;
    const wy = p.worldY;
    const dist = Phaser.Math.Distance.Between(wx, wy, this.lastPtrX, this.lastPtrY);
    this.lastPtrX = wx;
    this.lastPtrY = wy;
    const inZone = this.workZoneContains(c.stage, wx, wy);
    const down = p.isDown && inZone && !this.petHold && !c.panicked && !this.modal.isOpen && !this.camDragging;
    // Процедура идёт, только пока инструментом реально водят: «зажать и держать» не работает.
    // Скользящее окно накапливает пройденный путь и затухает, если палец/мышь замерли.
    this.workingNow = false;
    const wasDown = this.prevPointerDown;
    this.prevPointerDown = down;
    if (!down) {
      this.moveAccum = 0;
    } else if (!wasDown) {
      // первый кадр нажатия: только запоминаем точку, скачок курсора до касания не считается работой
      this.moveAccum = 0;
    } else {
      this.moveAccum = Math.min(80, this.moveAccum * Math.exp(-dt / MOVE_WINDOW_SEC) + dist);
    }
    const working = down && wasDown && this.moveAccum >= MOVE_MIN;
    this.workingNow = working;

    this.setWorkLoop(working ? this.loopForStage(c) : null);
    const b = this.store.bonuses;
    const u = this.store.data.upgrades;

    if (working) {
      const stage = c.stage as WorkStageId;
      const info = STAGE_INFO[stage];
      c.stageTime += dt;
      c.totalTime += dt;
      const speed =
        stage === 'cut'
          ? b.cutSpeed
          : stage === 'comb'
            ? 1 + 0.08 * u.clipper
            : stage === 'scissors'
              ? 1 + 0.08 * u.clipper
            : stage === 'wash'
              ? b.washSpeed
              : stage === 'care'
                ? b.careSpeed
                : stage === 'towel'
                  ? b.towelSpeed
                  : stage === 'dry'
                    ? b.dryerSpeed
                    : 1;
      let rate = (1 / info.baseSec) * speed * b.staffSpeed * WORK_MOVE_BOOST;
      if (c.calm <= 25) rate *= 0.55;
      const step = rate * dt;

      if (stage === 'cut') c.fur = Math.max(0, c.fur - step);
      else if (stage === 'comb') c.comb = Math.max(0, c.comb - step);
      else if (stage === 'scissors') c.scissors = Math.max(0, c.scissors - step);
      else if (stage === 'wash') c.dirt = Math.max(0, c.dirt - step);
      else if (stage === 'care') c.care = Math.max(0, c.care - step);
      else if (stage === 'towel') c.wet = Math.max(0, c.wet - step);
      else if (stage === 'dry') c.dry = Math.max(0, c.dry - step);
      else if (stage === 'ears') c.ears = Math.max(0, c.ears - step);

      this.fxTimer -= dt;
      if (this.fxTimer <= 0) {
        this.fxTimer = 0.08;
        const px = stage === 'ears' ? Phaser.Math.Clamp(wx, 580, 700) : Phaser.Math.Clamp(wx, 560, 720);
        const py = stage === 'ears' ? Phaser.Math.Clamp(wy, 236, 350) : Phaser.Math.Clamp(wy, 290, 480);
        if (stage === 'cut') {
          this.fx.fur(px, py, 3);
          if (Math.random() < 0.3) audio.play('snip');
        } else if (stage === 'comb') {
          // распутываем колтуны: клочки шерсти и искорки
          this.fx.fur(px, py, 1);
          if (Math.random() < 0.35) this.fx.sparkles(px + Phaser.Math.Between(-18, 18), py - 8, 1);
          if (Math.random() < 0.22) audio.play('snip');
        } else if (stage === 'scissors') {
          this.fx.fur(px, py, 2);
          if (Math.random() < 0.4) audio.play('snip');
        } else if (stage === 'ears') {
          this.fx.sparkles(px, py - 18, 1);
          if (Math.random() < 0.16) this.fx.bubbles(px, py - 10, 1);
        } else if (stage === 'wash') {
          this.fx.foam(px, py, 2);
          this.fx.bubbles(px, py + 30, 1);
          if (Math.random() < 0.35) audio.play('foam');
        } else if (stage === 'care') {
          // облачко средства и блеск шёрстки
          this.fx.steam(px, py - 6, 1);
          if (Math.random() < 0.5) this.fx.sparkles(px + Phaser.Math.Between(-24, 24), py - 10, 1);
          if (Math.random() < 0.22) audio.play('foam');
        } else if (stage === 'towel') {
          this.fx.drops(px, py + 26, 2);
          if (Math.random() < 0.3) audio.play('towel');
        } else {
          this.fx.air(px, py, 3);
          if (Math.random() < 0.25) this.fx.sparkles(px, py, 1);
        }
      }

      this.updateCalmMeters(c, dt, true);
      this.checkStageProgress(c);
    } else {
      this.updateCalmMeters(c, dt, false);
    }
  }

  /** Стрижка когтей: спокойствие питомца мягко тает, пока он ждёт щипцы (сам клик ловит onPointerDown). */
  private updateNails(c: ClientRuntime, dt: number): void {
    this.setWorkLoop(null);
    this.updateCalmMeters(c, dt, false);
  }

  private clipNail(c: ClientRuntime, i: number): void {
    if (c.nails[i]) return;
    c.nails[i] = true;
    c.nailsDone += 1;
    c.totalTime += 0.45;
    c.stageTime += 0.45;
    c.calm = Math.min(100, c.calm + 1.5);
    const off = PAW_OFFSETS[i];
    const tx = STAGE_X + off.x;
    const ty = TABLE_FEET_Y + off.y;
    this.fx.sparkles(tx, ty - 6, 5);
    this.fx.pulse(tx, ty, 0xffd35c, 26, 1.8);
    audio.play('snip');
    const m = this.pawMarkers[i];
    if (m) {
      this.tweens.add({
        targets: m,
        scale: 0,
        alpha: 0,
        duration: 180,
        ease: 'Back.easeIn',
        onComplete: () => m.setVisible(false),
      });
    }
    this.setPromptFor(c);
    if (c.nailsDone >= 4) {
      this.completeStage(i18n('Коготки готовы!'));
    }
  }

  private showPawTargets(c: ClientRuntime): void {
    this.hidePawTargets();
    for (let i = 0; i < 4; i++) {
      const off = PAW_OFFSETS[i];
      const m = this.add.container(STAGE_X + off.x, TABLE_FEET_Y + off.y).setDepth(335);
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(0, 0, 24);
      g.lineStyle(4, 0xffc24a, 1);
      g.strokeCircle(0, 0, 24);
      g.lineStyle(2, 0xffffff, 0.8);
      g.strokeCircle(0, 0, 17);
      m.add(g);
      const ic = this.add.image(0, 0, 'icon_nails').setDisplaySize(30, 30);
      m.add(ic);
      m.setData('done', !!c.nails[i]);
      if (c.nails[i]) m.setVisible(false);
      this.pawMarkers.push(m);
      this.tweens.add({ targets: m, scale: { from: 0.7, to: 1 }, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: m, scale: 1.08, duration: 620, yoyo: true, repeat: -1, delay: 260, ease: 'Sine.easeInOut' });
    }
  }

  private hidePawTargets(): void {
    for (const m of this.pawMarkers) m.destroy();
    this.pawMarkers = [];
  }

  /** Мягкое пульсирующее колечко вокруг мордочки: подсказывает, где работать ватным диском. */
  private showFaceMarker(): void {
    this.hideFaceMarker();
    const m = this.add.container(FACE_ZONE.x, FACE_ZONE.y).setDepth(361);
    const g = this.add.graphics();
    g.lineStyle(5, 0xffffff, 0.7);
    g.strokeEllipse(0, 0, FACE_ZONE.rx * 2, FACE_ZONE.ry * 2);
    g.lineStyle(3, 0xf59bb0, 0.65);
    g.strokeEllipse(0, 0, FACE_ZONE.rx * 2 - 9, FACE_ZONE.ry * 2 - 9);
    m.add(g);
    this.faceMarker = m;
    this.tweens.add({ targets: m, scale: { from: 0.9, to: 1.02 }, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private hideFaceMarker(): void {
    if (!this.faceMarker) return;
    this.tweens.killTweensOf(this.faceMarker);
    this.faceMarker.destroy();
    this.faceMarker = null;
  }

  private loopForStage(c: ClientRuntime): LoopName | null {
    if (c.stage === 'cut') return 'clipper';
    if (c.stage === 'wash') return 'water';
    if (c.stage === 'dry') return 'dryer';
    return null;
  }

  private setWorkLoop(name: LoopName | null): void {
    if (this.workLoop === name) return;
    if (this.workLoop) audio.stopLoop(this.workLoop);
    this.workLoop = name;
    // во время активной работы музыка добавляет ритмичный слой (адаптивность)
    audio.setIntensity(name ? 1 : 0);
    if (name) audio.startLoop(name);
  }

  private stopWorkLoop(): void {
    this.setWorkLoop(null);
  }

  private updateCalmMeters(c: ClientRuntime, dt: number, working: boolean): void {
    const b = this.store.bonuses;
    const d = c.def;
    let activeTrigger = false;
    // приятные процедуры: уходовое средство, купание для водолюбов, тёплый фен для теплолюбов
    const waterLover = d.triggers.includes('water_lover') && c.stage === 'wash';
    const heatLover = d.triggers.includes('heat_lover') && c.stage === 'dry' && c.dryMethod === 'dryer';
    const spa = working && (c.stage === 'care' || waterLover || heatLover);
    const careDef = c.careId ? ITEM_BY_ID[c.careId] : undefined;
    const guard = c.guardTimer > 0;
    if (spa) {
      // успокаивающий бальзам/масло усиливают спа-эффект уходового средства
      const gain = waterLover ? 0.7 : heatLover ? 0.55 : 1.1 + (careDef?.careCalm ?? 0);
      c.calm = Math.min(100, c.calm + gain * dt);
    } else if (working) {
      let decay = 1;
      if (c.stage === 'ears') decay = 0.7;
      else if (c.stage === 'nails') decay = 0.5;
      else if (c.stage === 'cut') decay = 1.0;
      else if (c.stage === 'comb') decay = 0.9;
      else if (c.stage === 'scissors') decay = 0.8;
      else if (c.stage === 'wash') decay = 1.5;
      else if (c.stage === 'towel') decay = 0.85;
      else decay = 1.9;
      if (d.triggers.includes('impatient')) decay *= 1.5;
      if (d.triggers.includes('water_dislike') && c.stage === 'wash') {
        decay *= 1.6 * b.waterDecay;
        activeTrigger = true;
      }
      if (d.triggers.includes('dryer_fear') && c.stage === 'dry') {
        decay *= 1.9 * b.dryerFear;
        activeTrigger = true;
      }
      // мебель в зале (гирлянды, лежанки, фикус) дополнительно снижает спад спокойствия
      decay *= b.calmDecay * (1 - this.store.decorBonuses.calmDecay);
      // ромашковый бальзам: после нанесения спад спокойствия замедляется до конца визита
      decay *= 1 - (careDef?.calmDecayCut ?? 0);
      // игрушка: питомец отвлечён и спокойнее переносит процедуры
      if (guard) decay *= c.guardMult;
      // «Спа-день»: спокойствие тает медленнее
      decay *= this.dayEvent().calmDecayMult ?? 1;
      if (c.calm <= 25) decay *= 1.25;
      c.calm = Math.max(0, c.calm - decay * dt);
    } else if (!c.panicked) {
      const idleDecay = c.stage === 'nails' ? 0.5 : 1;
      c.calm = Math.max(
        0,
        c.calm -
          0.3 *
            idleDecay *
            b.calmDecay *
            (1 - this.store.decorBonuses.calmDecay) *
            (1 - (careDef?.calmDecayCut ?? 0)) *
            (guard ? c.guardMult : 1) *
            (this.dayEvent().calmDecayMult ?? 1) *
            dt,
      );
    }
    c.calmSum += c.calm * dt;
    c.calmTime += dt;

    // внезапные «капризы»: питомец нервничает (во время спа-ухода не капризничает)
    c.stressTimer -= dt;
    if (c.stressTimer <= 0 && !c.panicked && !spa) {
      const interval = Phaser.Math.FloatBetween(3.8, 5.6) * (activeTrigger ? 0.62 : 1) * (c.calm < 35 ? 0.72 : 1) * (guard ? 1.5 : 1);
      c.stressTimer = Phaser.Math.Clamp(interval, 1.5, 6.2);
      if (working) {
        const drop = Math.round((activeTrigger ? 9 : 4) * (guard ? 0.5 : 1));
        c.calm = Math.max(0, c.calm - drop);
        this.fx.floatText(STAGE_X + 104, 276, `−${drop}`, '#E8688E', 28, '#FFFFFF');
        audio.voice(c.def.id, c.def.kind, 'upset');
        if (activeTrigger) {
          const word = c.stage === 'dry' ? i18n('Шумно!') : c.stage === 'wash' ? i18n('Вода!') : i18n('Ой!');
          const col = c.stage === 'dry' ? '#E08A2E' : '#3F96CC';
          this.fx.floatText(STAGE_X - 104, 306, word, col, 26, '#FFFFFF');
        }
      }
    }
    if (c.calm <= 0 && !c.panicked) this.triggerPanic(c);
  }

  private triggerPanic(c: ClientRuntime): void {
    c.panicked = true;
    c.panicTimer = 2.4;
    c.panics += 1;
    this.dayPanics += 1;
    this.store.data.stats.totalPanics += 1;
    if (c.stage === 'wash') c.panicDuringWash = true;
    this.stopWorkLoop();
    audio.play('panic');
    this.pet.setExpression('scared');
    this.fx.floatText(STAGE_X, 268, i18n('Паника!'), '#E0567E', 38, '#FFFFFF');
    this.fx.pulse(STAGE_X, 360, 0xff7090, 60, 2.4);
    this.cameras.main.shake(240, 0.006);
    this.store.requestSave();
  }

  private checkStageProgress(c: ClientRuntime): void {
    if (this.transitioning) return;
    if (c.stage === 'comb' && c.comb <= 0) {
      c.comb = 0;
      this.completeStage(i18n('Колтуны распутаны!'));
    } else if (c.stage === 'cut' && c.fur <= 0) {
      c.fur = 0;
      this.completeStage(i18n('Стрижка готова!'));
    } else if (c.stage === 'scissors' && c.scissors <= 0) {
      c.scissors = 0;
      this.completeStage(i18n('Ровненько!'));
    } else if (c.stage === 'ears' && c.ears <= 0) {
      c.ears = 0;
      this.completeStage(i18n('Глазки и ушки чистые!'));
    } else if (c.stage === 'wash' && c.dirt <= 0) {
      c.dirt = 0;
      c.wet = 1;
      this.completeStage(i18n('Чистюля!'));
    } else if (c.stage === 'care' && c.care <= 0) {
      c.care = 0;
      this.completeStage(i18n('Уход нанесён!'));
    } else if (c.stage === 'towel' && c.wet <= 0) {
      c.wet = 0;
      this.completeStage(i18n('Вытерли насухо!'));
    } else if (c.stage === 'dry' && c.dryMethod === 'dryer' && c.dry <= 0) {
      c.dry = 0;
      this.completeDry();
    }
  }

  private completeStage(label: string): void {
    if (this.transitioning) return;
    const c = this.current;
    if (!c) return;
    this.transitioning = true;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.fx.sparkles(STAGE_X, 360, 10);
    this.fx.pulse(STAGE_X, 380, 0xffd35c, 60, 2.2);
    audio.play('stage');
    // подпись всплывает над головой питомца, а не поверх мордочки
    this.fx.floatText(STAGE_X, Math.min(286, this.pet.y - 346), label, '#FFFFFF', 34);
    this.pet.hop(20, 240);
    // фиксируем итог этапа и статистику ухода
    const finished = c.stage;
    const st = this.store.data.stats;
    switch (finished) {
      case 'cut':
        c.fur = 0;
        break;
      case 'comb':
        c.comb = 0;
        st.matsCombed += 1;
        st.careSteps += 1;
        break;
      case 'scissors':
        c.scissors = 0;
        st.scissorsUsed += 1;
        st.careSteps += 1;
        break;
      case 'ears':
        c.ears = 0;
        st.earsCleaned += 1;
        st.careSteps += 1;
        break;
      case 'nails':
        st.nailsClipped += 1;
        st.careSteps += 1;
        this.store.questProgress('nailsClipped', 1);
        break;
      case 'wash':
        c.dirt = 0;
        c.wet = 1;
        // питомец помыт — маску загрязнения снимаем сразу, без плавного затухания (v1.15);
        // v1.26: clearDirt() обнуляет и целевое состояние, и возможные твины маски
        this.pet.setOverlays({ dirt: 0, foam: 0 }, false);
        this.pet.clearDirt();
        break;
      case 'care':
        c.care = 0;
        st.careApplied += 1;
        st.careSteps += 1;
        break;
      case 'towel':
        c.wet = 0;
        break;
      default:
        break;
    }
    if (finished === 'nails' || finished === 'ears' || finished === 'comb' || finished === 'scissors' || finished === 'care') {
      this.store.requestSave();
    }
    this.hidePawTargets();
    this.hideFaceMarker();
    this.setStageStates(c.routeIdx + 1);
    const next = this.nextStageOf(c);
    this.time.delayedCall(430, () => {
      if (this.current !== c) return;
      this.transitioning = false;
      if (next === 'dry') {
        this.openDryChoice();
      } else if (next) {
        c.routeIdx += 1;
        this.setStage(next);
      } else {
        c.routeIdx = c.route.length;
        this.finishClient(c);
      }
    });
  }

  private completeDry(): void {
    if (this.transitioning) return;
    const c = this.current;
    if (!c) return;
    this.transitioning = true;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.cabinetLoopOn = false;
    this.hidePawTargets();
    // после сушки маршрут может продолжаться (финальные ножницы) или вести к финишу
    const next = this.nextStageOf(c);
    if (next) {
      this.time.delayedCall(320, () => {
        if (this.current !== c) return;
        this.transitioning = false;
        c.routeIdx += 1;
        this.setStage(next);
      });
    } else {
      this.finishClient(c);
    }
  }

  /* ======================================================================
   *  ЭТАПЫ И ОБОРУДОВАНИЕ
   * ==================================================================== */

  private hideStations(): void {
    this.stationBack.setVisible(false);
    this.stationFront.setVisible(false);
    this.matImg.setVisible(false);
    this.hideFaceMarker();
  }

  private showStation(backKey: string, bottomY: number, withFront: boolean): void {
    this.stationBack.setTexture(backKey).setPosition(STAGE_X, bottomY).setOrigin(0.5, 1).setVisible(true);
    this.applyEqSize(this.stationBack, backKey);
    if (withFront) {
      const frontKey = backKey === 'eq_tub_back' ? 'eq_tub_front' : 'eq_cab_front';
      this.stationFront.setTexture(frontKey).setPosition(STAGE_X, bottomY).setOrigin(0.5, 1).setVisible(true);
      this.applyEqSize(this.stationFront, frontKey);
    } else {
      this.stationFront.setVisible(false);
    }
  }

  private showTool(key: string): void {
    if (this.toolKey !== key) {
      this.toolKey = key;
      this.toolImg.setTexture(key);
      this.toolImg.setDisplaySize(156, 156);
    }
    // смещаем картинку так, чтобы рабочая часть (лезвие, губка, сопло) была в точке курсора
    const a = TOOL_ANCHOR[key] ?? { x: 0, y: 0 };
    const k = 156 / 160;
    this.toolImg.setPosition(-a.x * k, -a.y * k);
    this.toolShown = false;
    this.toolBox.setVisible(true);
  }

  private setStage(stage: StageId): void {
    const c = this.current;
    if (!c) return;
    c.stage = stage;
    c.stageTime = 0;
    this.transitioning = false;
    this.prevPointerDown = false;
    this.hideStations();
    this.hidePawTargets();
    this.toolBox.setVisible(false);
    switch (stage) {
      case 'ears':
      case 'comb':
      case 'cut':
      case 'scissors':
      case 'nails':
        this.showStation('eq_table', TABLE_BOTTOM_Y, false);
        this.pet.moveTo(STAGE_X, TABLE_FEET_Y, 380, 'Back.easeOut');
        this.showTool(STAGE_INFO[stage].tool);
        if (stage === 'nails') this.showPawTargets(c);
        if (stage === 'ears') this.showFaceMarker();
        break;
      case 'wash':
        this.showStation('eq_tub_back', TUB_BOTTOM_Y, true);
        this.pet.moveTo(STAGE_X, TUB_FEET_Y, 420, 'Back.easeOut');
        this.showTool('tool_sponge');
        break;
      case 'care':
        this.matImg.setVisible(true);
        this.pet.moveTo(STAGE_X, FLOOR_FEET_Y, 420, 'Back.easeOut');
        this.showTool('tool_care');
        this.fx.sparkles(STAGE_X, 380, 6);
        // свобода выбора: перед нанесением игрок выбирает уходовое средство
        this.openCareChoice(c);
        break;
      case 'towel':
        this.matImg.setVisible(true);
        this.pet.moveTo(STAGE_X, FLOOR_FEET_Y, 420, 'Back.easeOut');
        this.showTool('tool_towel');
        break;
      case 'dry':
        this.matImg.setVisible(true);
        this.pet.moveTo(STAGE_X, FLOOR_FEET_Y, 380, 'Back.easeOut');
        this.showTool('tool_dryer');
        break;
      case 'cabinet':
        this.showStation('eq_cab_back', CAB_BOTTOM_Y, true);
        this.pet.moveTo(STAGE_X, CAB_FEET_Y, 420, 'Back.easeOut');
        this.cabinetSteamTimer = 0;
        this.cabinetLoopOn = true;
        audio.startLoop('cabinet');
        if (c.def.triggers.includes('heat_lover')) {
          this.time.delayedCall(650, () => {
            if (this.current === c && c.stage === 'cabinet') this.fx.floatText(STAGE_X - 96, 306, i18n('Холодно…'), '#3F96CC', 26, '#FFFFFF');
          });
        }
        break;
      default:
        break;
    }
    this.refreshClipboardStages();
    this.updatePetVisuals(c, true);
    this.setPromptFor(c);
  }

  private updatePetVisuals(c: ClientRuntime, snap = false): void {
    // шерсть
    this.pet.setFur(c.fur >= 0.5 ? 'shaggy' : 'trimmed', !snap);

    // наложения
    let dirt = c.dirt;
    let wet = 0;
    let foam = 0;
    if (c.stage === 'ears' || c.stage === 'nails' || c.stage === 'comb' || c.stage === 'cut' || c.stage === 'scissors') {
      wet = 0;
    } else if (c.stage === 'care') {
      // после мытья: чистый, слегка влажный, покрыт уходовым средством (блеск);
      // маски грязи и остатков пены на чистом питомце нет (v1.15)
      dirt = 0;
      wet = 1;
      foam = 0;
    } else if (c.stage === 'towel') {
      dirt = 0;
      wet = c.wet;
    } else if (c.stage === 'wash') {
      const cleaned = 1 - c.dirt;
      dirt = c.dirt;
      wet = Phaser.Math.Clamp(cleaned * 1.1, 0, 1);
      foam = Phaser.Math.Clamp(Math.sin(cleaned * Math.PI) * 1.2, 0, 1);
    } else if (c.stage === 'dry') {
      dirt = 0;
      wet = c.dry * 0.8;
    } else if (c.stage === 'cabinet') {
      dirt = 0;
      wet = c.dry * 0.85;
    } else if (c.stage === 'finish' || c.stage === 'intro') {
      dirt = c.stage === 'intro' ? 1 : 0;
      wet = 0;
      foam = 0;
    }
    // v1.34: коготки видны, пока мастер не подстриг их; глянец ухоженной шерсти появляется
    // после уходового средства, остаётся при сушке и на финале визита
    const claws = c.stage === 'intro' || c.stage === 'ears' || c.stage === 'comb' || c.stage === 'cut' || c.stage === 'scissors' || (c.stage === 'nails' && c.nailsDone < 4) ? 1 : 0;
    let gloss = 0;
    if (c.stage === 'care') gloss = 0.9;
    else if (c.stage === 'towel') gloss = 0.6;
    else if (c.stage === 'dry' || c.stage === 'cabinet') gloss = 0.75;
    else if (c.stage === 'finish') gloss = 0.9;
    this.pet.setOverlays({ dirt, wet, foam, claws, gloss }, !snap);

    // эмоции
    let expr: 'happy' | 'normal' | 'worried' | 'scared';
    if (c.panicked) expr = 'scared';
    else if (c.calm >= 64) expr = 'happy';
    else if (c.calm >= 40) expr = 'normal';
    else if (c.calm >= 18) expr = 'worried';
    else expr = 'scared';
    this.pet.setExpression(expr);
  }

  private updateCabinet(c: ClientRuntime, dt: number): void {
    const b = this.store.bonuses;
    c.stageTime += dt;
    c.totalTime += dt;
    if (!this.cabinetLoopOn) {
      this.cabinetLoopOn = true;
      audio.startLoop('cabinet');
    }
    const rate = (1 / 11) * b.cabinetSpeed;
    c.dry = Math.max(0, c.dry - rate * dt);
    // теплолюбивым (рептилиям) тихий шкаф кажется холодным — почти не успокаивает
    const cold = c.def.triggers.includes('heat_lover');
    c.calm = Math.min(100, c.calm + (cold ? 0.15 : 1.2 + b.cabinetCalm) * dt);
    c.calmSum += c.calm * dt;
    c.calmTime += dt;
    this.cabinetSteamTimer -= dt;
    if (this.cabinetSteamTimer <= 0) {
      this.cabinetSteamTimer = 0.42;
      this.fx.steam(STAGE_X + Phaser.Math.Between(-46, 46), 430, 2);
      this.fx.sparkles(STAGE_X + Phaser.Math.Between(-60, 60), 470, 1);
    }
    if (c.dry <= 0) {
      c.dry = 0;
      this.completeDry();
    }
  }

  private updateStaff(c: ClientRuntime, dt: number): void {
    const lvl = this.store.data.upgrades.staff;
    if (lvl <= 0 || c.panicked) return;
    if (c.stage === 'intro' || c.stage === 'finish' || c.stage === 'cabinet') return;
    const b = this.store.bonuses;
    if (c.calm < b.staffCalmThreshold) {
      c.calm = Math.min(100, c.calm + b.staffCalmRate * dt);
      this.staffHeartTimer -= dt;
      if (this.staffHeartTimer <= 0) {
        this.staffHeartTimer = 1.25;
        if (this.staffImg) this.fx.hearts(STAFF_X + 34, STAFF_FEET_Y - 250, 1);
      }
    }
  }

  private updateTool(rawDt: number): void {
    const c = this.current;
    const stage = c?.stage;
    const isWorkTool = !!c && isWorkStage(stage) && !(stage === 'dry' && c.dryMethod === 'cabinet');
    if (!isWorkTool || this.modal.isOpen || this.transitioning) {
      this.toolBox.setVisible(false);
      this.toolShown = false;
      if (this.cursorHidden) {
        this.input.setDefaultCursor('default');
        this.cursorHidden = false;
      }
      return;
    }
    this.toolBox.setVisible(true);
    const p = this.input.activePointer;
    // мировые координаты точки касания (pointer.x/y — пиксели буфера, на телефоне с zoom ≠ 1 дают смещение)
    p.updateWorldPoint(this.cameras.main);
    const wx = p.worldX;
    const wy = p.worldY;
    // инструмент приклеен к точке касания без сглаживания и «полёта»
    const vx = this.toolShown ? wx - this.toolBox.x : 0;
    this.toolBox.setPosition(wx, wy);
    this.toolShown = true;
    if (!this.cursorHidden) {
      this.input.setDefaultCursor('none');
      this.cursorHidden = true;
    }
    const working = p.isDown && this.workZoneContains(stage, wx, wy) && !this.petHold && !this.camDragging;
    // лёгкий наклон по направлению движения (вокруг точки касания)
    let angle = Phaser.Math.Clamp(vx * 0.9, -10, 10);
    if (working) angle += Math.sin(this.time.now / 34) * 4;
    this.toolBox.angle = Phaser.Math.Linear(this.toolBox.angle, angle, 0.35);
    const s = working ? 0.94 + Math.sin(this.time.now / 42) * 0.03 : 0.86;
    this.toolBox.setScale(s);
    // пульсирующее кольцо в точке касания, пока инструмент работает (текстура, радиус 34 → масштаб под r)
    if (working) {
      const r = 20 + Math.sin(this.time.now / 60) * 3;
      const side = (r / 34) * 80;
      this.toolRing.setVisible(true).setDisplaySize(side, side);
    } else if (this.toolRing.visible) {
      this.toolRing.setVisible(false);
    }
  }

  private updateBubble(time: number): void {
    const c = this.current;
    const show = !!c && !this.modal.isOpen && c.stage !== 'intro' && c.stage !== 'cabinet' && c.stage !== 'finish';
    this.bubble.setVisible(show);
    if (!c || !show) return;
    const base = 0.86 * this.uiScale;
    const low = c.calm < 42 || c.panicked;
    this.bubble.setScale(base + Math.sin(time / 280) * 0.03 + (low ? Math.sin(time / 105) * 0.045 : 0));
    const label = c.panicked ? i18n('Успокоить!') : i18n('Погладить');
    if (this.bubbleLabel.text !== label) this.bubbleLabel.setText(label);
  }

  private isOverBubble(x: number, y: number): boolean {
    return Phaser.Math.Distance.Between(x, y, CALM_X, CALM_Y) <= BUBBLE_RADIUS + 8;
  }

  private updateHints(c: ClientRuntime, time: number): void {
    this.updateTutorialTip(c);
    const z = this.camZ;
    if (c.stage === 'intro') {
      // окно заказа закрыто — подсказываем нажать на карточку клиента слева (или на язычок, если она свёрнута)
      if (this.clipboardCollapsed) {
        const l = viewport.layout;
        const p = this.hudToWorld(l.left + 58 + Math.sin(time / 210) * 7, this.clipboardY() + 48);
        this.hintHand.setVisible(true);
        this.hintHand.setTexture('hand_hint').setDisplaySize(72 / z, 72 / z);
        this.hintHand.setPosition(p.x, p.y);
        this.hintHand.setFlipX(false);
      } else if (!this.clientCardOpen) {
        const l = viewport.layout;
        const p = this.hudToWorld(
          l.left + 16 + 314 * this.uiScale + 42 + Math.sin(time / 210) * 8,
          l.bottom - 10 - 150 * this.uiScale + 10,
        );
        this.hintHand.setVisible(true);
        this.hintHand.setTexture('hand_hint').setDisplaySize(80 / z, 80 / z);
        this.hintHand.setPosition(p.x, p.y);
        this.hintHand.setFlipX(false);
      } else {
        this.hintHand.setVisible(false);
      }
      return;
    }
    const tutorial = !this.store.data.tutorialSeen;
    const workHint = tutorial && c.stage === 'cut' && c.fur > 0.62 && !c.panicked;
    // v1.20: обучение первого клиента — пока игрок ни разу не погладил, рука-подсказка сразу указывает на сердечко
    const teachPet = tutorial && c.petCount === 0 && !c.panicked && c.stage !== 'finish';
    const calmHint =
      !workHint &&
      !c.panicked &&
      c.petCount === 0 &&
      ((c.calm < 52 && (c.stage === 'comb' || c.stage === 'cut' || c.stage === 'wash' || c.stage === 'towel' || c.stage === 'dry')) ||
        (teachPet && !(c.stage === 'cut' && c.fur > 0.62)));
    if (workHint) {
      this.hintHand.setVisible(true);
      this.hintHand.setTexture('hand_hint').setDisplaySize(86 / z, 86 / z);
      this.hintHand.setPosition(760 + Math.sin(time / 240) * 12, 458 + Math.cos(time / 290) * 7);
      this.hintHand.setFlipX(false);
    } else if (calmHint) {
      this.hintHand.setVisible(true);
      this.hintHand.setTexture('hand_hint').setDisplaySize(80 / z, 80 / z);
      this.hintHand.setPosition(CALM_X + 92 + Math.sin(time / 210) * 9, CALM_Y + 12);
      this.hintHand.setFlipX(true);
    } else {
      this.hintHand.setVisible(false);
    }
    void c;
  }

  /* ======================================================================
   *  ПОГЛАЖИВАНИЕ (МЕХАНИКА СПОКОЙСТВИЯ)
   * ==================================================================== */

  private tryPet(time: number): void {
    const c = this.current;
    if (!c || this.modal.isOpen || this.transitioning) return;
    if (c.stage === 'intro' || c.stage === 'finish') return;
    if (time - this.lastPetAt < 280) return;
    this.lastPetAt = time;

    const d = c.def;
    const gain = d.triggers.includes('love_petting') ? 15 : 10;
    const before = c.calm;
    c.calm = Math.min(100, c.calm + (c.panicked ? gain * 1.4 : gain));
    const real = Math.round(c.calm - before);
    c.petCount += 1;
    this.store.questProgress('petsGiven', 1);
    this.store.data.stats.petsGiven += 1;

    this.pet.flashHappy(1.05);
    this.fx.hearts(CALM_X - 28, CALM_Y - 30, 4);
    this.fx.pulse(CALM_X, CALM_Y, 0xffb6cc, 38, 1.9);
    if (real > 0) this.fx.floatText(CALM_X, CALM_Y - 78, `+${real}`, '#FF7FA6', 30, '#FFFFFF');
    audio.play('heart');
    if (Math.random() < 0.45) audio.voice(d.id, d.kind, 'happy');
    if (d.triggers.includes('love_petting') && Math.random() < 0.5) this.fx.notes(CALM_X - 20, CALM_Y - 40, 1);
    if (!this.store.data.flags.calmTipSeen) {
      this.store.data.flags.calmTipSeen = true;
      this.store.requestSave();
    }
  }

  /* ======================================================================
   *  ЛАВКА МЕЛОЧЕЙ: ЛАКОМСТВА И ИГРУШКИ У ПУЗЫРЯ
   * ==================================================================== */

  /** Показывает/прячет кнопки лакомства и игрушки и обновляет счётчики запаса. */
  private updateTray(c: ClientRuntime | null): void {
    const show = !!c && c.stage !== 'finish';
    this.trayTreat.setVisible(show);
    this.trayToy.setVisible(show);
    if (!c || !show) return;
    let treats = 0;
    for (const id of TREAT_ORDER) treats += this.store.itemCount(id);
    let toys = 0;
    for (const id of TOY_ORDER) toys += this.store.itemCount(id);
    const tt = c.treatUsed ? '✓' : String(treats);
    const tT = c.toyUsed ? '✓' : String(toys);
    if (this.trayTreatCount.text !== tt) this.trayTreatCount.setText(tt);
    if (this.trayToyCount.text !== tT) this.trayToyCount.setText(tT);
    this.trayTreat.setAlpha(c.treatUsed ? 0.45 : treats > 0 ? 1 : 0.6);
    this.trayToy.setAlpha(c.toyUsed ? 0.45 : toys > 0 ? 1 : 0.6);
  }

  /** Дать лакомство или игрушку (по одному разу каждого вида за визит): снижает стресс. */
  private giveCalmItem(kind: 'treat' | 'toy'): void {
    const c = this.current;
    if (!c || this.modal.isOpen || c.stage === 'finish') return;
    if (kind === 'treat' && c.treatUsed) {
      showToast(this, i18n('{0} уже получил лакомство', [c.def.name]), { icon: 'icon_heart', y: this.toastY() });
      return;
    }
    if (kind === 'toy' && c.toyUsed) {
      showToast(this, i18n('{0} уже наигрался', [c.def.name]), { icon: 'icon_heart', y: this.toastY() });
      return;
    }
    // из запаса берём самое «сильное» лакомство/игрушку
    const order = kind === 'treat' ? TREAT_ORDER : TOY_ORDER;
    let chosen: ItemDef | null = null;
    for (let i = order.length - 1; i >= 0; i--) {
      if (this.store.itemCount(order[i]) > 0) {
        chosen = ITEM_BY_ID[order[i]];
        break;
      }
    }
    const tx = CALM_X + (kind === 'toy' ? TRAY_DX : -TRAY_DX);
    if (!chosen) {
      audio.play('error');
      showToast(this, i18n('Нет в запасе: загляни в «Ремонт → Лавка» или возьми набор за рекламу'), { icon: 'icon_shop', y: this.toastY(), duration: 2600 });
      return;
    }
    this.store.useItem(chosen.id);
    const gain = calmItemGain(chosen, c.def.kind);
    const before = c.calm;
    c.calm = Math.min(100, c.calm + gain);
    const real = Math.round(c.calm - before);
    // небольшой перерыв перед следующим «капризом»
    c.stressTimer = Math.max(c.stressTimer, 3.2);
    if (chosen.guardSec) {
      c.guardTimer = Math.max(c.guardTimer, chosen.guardSec);
      c.guardMult = chosen.guardMult ?? 0.7;
    }
    if (kind === 'treat') c.treatUsed = true;
    else c.toyUsed = true;
    this.pet.flashHappy(1.1);
    audio.play('heart');
    if (Math.random() < 0.5) audio.voice(c.def.id, c.def.kind, 'happy');
    this.fx.hearts(tx - 18, TRAY_Y - 24, 4);
    this.fx.sparkles(tx, TRAY_Y - 6, 5);
    if (real > 0) this.fx.floatText(tx, TRAY_Y - 58, `+${real}`, '#FF7FA6', 28, '#FFFFFF');
    const word = kind === 'treat' ? i18n('Вкусняшка!') : i18n('Играем!');
    this.fx.floatText(STAGE_X + 110, 250, word, '#7E68C8', 26, '#FFFFFF');
    this.store.requestSave();
    this.updateTray(c);
  }

  /* ======================================================================
   *  ПОТОК КЛИЕНТОВ
   * ==================================================================== */

  private clearClient(): void {
    this.flowToken += 1;
    this.hideClientCardNow();
    this.current = null;
    this.transitioning = false;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.cabinetLoopOn = false;
    this.toolBox.setVisible(false);
    this.bubble.setVisible(false);
    this.hintHand.setVisible(false);
    this.hidePawTargets();
    this.hideStations();
    this.pet.setOverlays({ dirt: 0, wet: 0, foam: 0 }, false);
    this.pet.setAccessory(null);
    this.updateTray(null);
    this.hideTutTip();
    this.refreshClipboardEmpty();
    this.dismissPet();
    this.setPrompt(i18n('Салон открыт — ждём следующего гостя…'), 0, 'icon_paw', 0x7fd3a8);
  }

  /**
   * v1.30: обслуженный питомец уходит из зала — счастливо убегает к двери и тает.
   * Раньше он оставался стоять на сцене во время «свободной минутки» и поверх итогов дня.
   */
  private dismissPet(): void {
    const root = this.pet.root;
    if (!root.visible) return;
    this.tweens.killTweensOf(root);
    root.setAlpha(1);
    this.tweens.add({ targets: root, x: 150, duration: 420, ease: 'Sine.easeIn' });
    this.tweens.add({
      targets: root,
      alpha: 0,
      duration: 220,
      delay: 200,
      ease: 'Sine.easeIn',
      onComplete: () => {
        // если за это время уже начался следующий гость — его не трогаем
        if (this.current) return;
        root.setVisible(false);
        root.setAlpha(1);
      },
    });
  }

  /* ------------------------- «Свободная минутка» ------------------------- */

  private buildIdlePanel(): void {
    this.idleRoot = this.add.container(640, 600).setDepth(1005).setVisible(false);
    // v1.27: главный призыв «свободной минутки» — крупная кнопка «Позвать гостя»;
    // «Поиграть» и «Обустроить салон» — вторичные, меньше, и приглушены, пока не открыты
    const btnPlay = new UIButton(this, {
      x: -300,
      y: 0,
      w: 190,
      h: 46,
      icon: 'icon_games',
      label: i18n('Поиграть'),
      color: 'lavender',
      fontSize: 17,
      radius: 23,
      onClick: () => {
        if (this.idleActive && !this.modal.isOpen) this.tryOpen('games', () => this.openMinigames());
      },
    });
    const btnReno = new UIButton(this, {
      x: -80,
      y: 0,
      w: 230,
      h: 46,
      icon: 'icon_roller',
      label: i18n('Обустроить салон'),
      color: 'cream',
      fontSize: 17,
      radius: 23,
      onClick: () => {
        if (this.idleActive && !this.modal.isOpen) this.tryOpen('decor', () => this.openDecorModal());
      },
    });
    // v1.30: кнопка «Позвать гостя» по размеру ближе к соседним (была заметно крупнее и спорила с ними)
    const btnCall = new UIButton(this, {
      x: 185,
      y: 0,
      w: 250,
      h: 54,
      icon: 'icon_arrow',
      label: i18n('Позвать гостя'),
      color: 'pink',
      fontSize: 20,
      radius: 27,
      onClick: () => {
        if (this.idleActive) {
          audio.play('open');
          this.finishIdle(true);
        }
      },
    });
    this.idlePlayBtn = btnPlay;
    this.idleDecorBtn = btnReno;
    this.idleCallBtn = btnCall;
    this.idleRoot.add([btnPlay, btnReno, btnCall]);
  }

  /* ------------------------- подсказки первого визита (v1.27) ------------------------- */

  /** Слой подсказки-обучалки: короткий текст о механике этапа над полосой подсказки. */
  private buildTutTip(): void {
    this.tutTipRoot = this.add.container(0, 0).setDepth(1005).setVisible(false);
  }

  /**
   * Показывает подсказку о механике этапа в первом визите (один раз на этап, пока игрок
   * не завершил обучение). Подсказка тает сама или при смене этапа; пока открыто модальное
   * окно (выбор средства/сушки) — ждёт, чтобы её не закрыло затемнение.
   */
  private updateTutorialTip(c: ClientRuntime): void {
    const root = this.tutTipRoot;
    if (!root) return;
    const stage = c.stage;
    if (this.tutTipStage && this.tutTipStage !== stage && root.visible) this.hideTutTip();
    const text = !this.store.data.tutorialSeen ? tutTipFor(stage) : null;
    if (!text || this.tutTipSeen.has(stage)) return;
    if (this.modal.isOpen) return;
    this.tutTipSeen.add(stage);
    this.showTutTip(text, stage);
  }

  private showTutTip(text: string, stage: string): void {
    const root = this.tutTipRoot;
    if (!root) return;
    this.hideTutTip(true);
    this.tutTipStage = stage;
    const t = addText(this, 0, 0, text, 15.5, COLORS.brown, {
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 540 },
      lineSpacing: 2,
    }).setOrigin(0.5);
    const iconSize = 24;
    const padX = 18;
    const w = Math.max(240, Math.min(660, t.width + iconSize + padX * 2 + 12));
    const h = Math.max(48, t.height + 20);
    const g = this.add.graphics();
    drawPanel(g, -w / 2, -h / 2, w, h, {
      radius: 18,
      fill: 0xfffdf8,
      fillAlpha: 0.97,
      border: 0xf2b8cc,
      strokeWidth: 2.5,
      shadow: true,
      shadowAlpha: 0.18,
      highlight: false,
    });
    const ic = this.add.image(-w / 2 + padX + iconSize / 2, 0, 'icon_sparkle').setDisplaySize(iconSize, iconSize);
    t.setPosition(iconSize / 2 + 4, 0);
    root.add([g, ic, t]);
    root.setVisible(true).setAlpha(0);
    this.tweens.killTweensOf(root);
    this.tweens.add({ targets: root, alpha: 1, duration: 180 });
    this.tutTipTimer?.remove();
    this.tutTipTimer = this.time.delayedCall(5400, () => this.hideTutTip());
  }

  private hideTutTip(keepStage = false): void {
    this.tutTipTimer?.remove();
    this.tutTipTimer = null;
    const root = this.tutTipRoot;
    if (root) {
      this.tweens.killTweensOf(root);
      root.setVisible(false);
      root.removeAll(true);
    }
    if (!keepStage) this.tutTipStage = null;
  }

  /** Игрок нажал «Следующий клиент»: начинается свободная минутка перед приходом гостя. */
  private enterIdle(): void {
    const slot = this.schedule[this.slotIndex];
    if (!slot) {
      this.endDay();
      return;
    }
    this.idleActive = true;
    this.idleLeft = IDLE_SEC;
    this.refreshGamesButton();
    this.idleClockFrom = this.clock;
    this.idleClockTo = Math.max(this.clock, slot.minute - 4);
    this.idleRoot.setVisible(true).setScale(this.uiScale / this.camZ);
    this.idleRoot.setAlpha(0);
    this.tweens.add({ targets: this.idleRoot, alpha: 1, duration: 240 });
    this.refreshHudBadges();
    this.updateIdle(0);
    // v1.20: позиция в смене сохраняется — если закрыть игру в свободную минутку, гость придёт на том же месте
    this.store.saveDayProgress(this.slotIndex, this.clock, this.dayPanics);
    // пока идёт «свободная минутка», заранее готовим текстуры следующего гостя —
    // тогда его приход не вызывает подтормаживаний
    void this.preloadUpcoming();
  }

  /** Фоновая подготовка текстур следующего клиента (шерсть «лохматая» и «подстриженная»). */
  private async preloadUpcoming(): Promise<void> {
    const slot = this.schedule[this.slotIndex];
    if (!slot) return;
    const def = getPetDef(slot.petId);
    if (!def) return;
    const wanted = (): boolean => this.scene.isActive() && (this.idleActive || this.current?.def.id === def.id);
    await ensurePetTextures(this, def.id, 'shaggy');
    if (!wanted()) return;
    await ensurePetTextures(this, def.id, 'trimmed');
  }

  private updateIdle(dt: number): void {
    this.idleLeft = Math.max(0, this.idleLeft - dt);
    const t = Phaser.Math.Clamp(1 - this.idleLeft / IDLE_SEC, 0, 1);
    this.clock = Phaser.Math.Linear(this.idleClockFrom, this.idleClockTo, t);
    this.refreshClockUI();
    const sec = Math.max(0, Math.ceil(this.idleLeft / Math.max(0.1, this.timeScale)));
    const mm = Math.floor(sec / 60);
    const ss = String(sec % 60).padStart(2, '0');
    this.setPrompt(i18n('Свободная минутка · гость через {0}:{1}', [mm, ss]), t, 'icon_gift', 0xffc24a);
    if (this.idleLeft <= 0) this.finishIdle(false);
  }

  private finishIdle(_skipped: boolean): void {
    if (!this.idleActive) return;
    this.idleActive = false;
    this.pendingIdle = false;
    this.idleRoot.setVisible(false);
    this.refreshGamesButton();
    const slot = this.schedule[this.slotIndex];
    if (slot && this.clock < slot.minute) this.clock = slot.minute;
    this.lastClockStr = '';
    this.refreshClockUI();
    const token = ++this.flowToken;
    this.setPrompt(i18n('Гость на пороге!'), 1, 'icon_paw', 0x7fd3a8);
    audio.play('open');
    void this.startNextClient(token);
  }

  private async startNextClient(token: number): Promise<void> {
    if (token !== this.flowToken) return;
    this.flushTrophyToasts();
    if (this.slotIndex >= this.schedule.length) {
      this.endDay();
      return;
    }
    const slot = this.schedule[this.slotIndex];
    // время к приходу гостя уже доведено «свободной минуткой» (или стартом дня)
    if (this.clock < slot.minute) this.clock = slot.minute;
    if (token !== this.flowToken) return;
    if (this.closing || this.clock >= this.store.dayEndMinute()) {
      this.endDay();
      return;
    }
    const def = getPetDef(slot.petId);
    if (!def) {
      this.slotIndex += 1;
      void this.startNextClient(token);
      return;
    }
    this.slotIndex += 1;
    analytics.track('visit_start', { day: this.store.data.day });

    // ленивая генерация текстур питомца + освобождение текстур предыдущего
    // сначала только лохматый вид — он нужен сразу; подстриженный догружаем фоном, пока идёт стрижка
    await ensurePetTextures(this, def.id, 'shaggy');
    void ensurePetTextures(this, def.id, 'trimmed').then(() => {
      if (this.current?.def.id === def.id && this.pet) this.pet.refresh();
    });
    if (token !== this.flowToken) return;
    if (this.loadedPetId && this.loadedPetId !== def.id) {
      this.pet.prepareSwitch();
      evictPetTextures(this, this.loadedPetId);
    }
    this.loadedPetId = def.id;

    // индивидуальный маршрут ухода для этого визита
    const route = routineFor(def, this.store.data.day, this.slotIndex - 1, routineIndex(def.id));
    // украшения понадобятся в финальном штрихе — начинаем догрузку в фоне уже сейчас (v1.22)
    void ensureWearTextures(this);

    // готовим питомца у входа; камера возвращается к обзору всего зала
    this.resetCameraView(true);
    this.hideClientCardNow();
    this.hideStations();
    this.hidePawTargets();
    this.toolBox.setVisible(false);
    // v1.30: могли остаться твины ухода предыдущего питомца — новый гость всегда приходит у двери видимым
    this.tweens.killTweensOf(this.pet.root);
    this.pet.root.setAlpha(1);
    this.pet.setPet(def.id);
    this.pet.root.setPosition(150, FLOOR_FEET_Y);
    this.pet.setOverlays({ dirt: 1, wet: 0, foam: 0 }, false);
    this.pet.setVisible(true);
    const wishes = this.pickVisitWishes(def, slot);
    const runtime: ClientRuntime = {
      petId: def.id,
      def,
      slot,
      stage: 'intro',
      route,
      routeIdx: 0,
      fur: 1,
      dirt: 1,
      wet: 1,
      dry: 1,
      ears: 1,
      comb: 1,
      scissors: 1,
      care: 1,
      nailsDone: 0,
      nails: [false, false, false, false],
      calm: 78,
      calmSum: 0,
      calmTime: 0,
      panics: 0,
      panicked: false,
      panicTimer: 0,
      stressTimer: 3.6,
      stageTime: 0,
      totalTime: 0,
      petCount: 0,
      dryMethod: null,
      panicDuringWash: false,
      adDoubled: false,
      careId: null,
      styleId: null,
      styleChosen: false,
      treatUsed: false,
      toyUsed: false,
      guardTimer: 0,
      guardMult: 1,
      wishes,
      wishLive: [],
      wishAnnounced: [],
    };
    this.current = runtime;
    this.resetWishState(runtime);
    this.refreshClipboardFor(def, route);
    this.setStageStates(-1);
    this.drawCalm(78);
    this.setPromptFor(this.current);
    this.pet.moveTo(STAGE_X, FLOOR_FEET_Y, 720, 'Sine.easeInOut', () => {
      if (token !== this.flowToken || !this.current) return;
      audio.voice(def.id, def.kind, 'greet');
      this.pet.hop(18, 220);
      this.openClientCard();
    });
  }

  private onIntroStart(): void {
    const c = this.current;
    if (!c || c.stage !== 'intro') return;
    this.hideClientCardNow();
    audio.play('click');
    this.beginClient(c);
  }

  private beginClient(c: ClientRuntime): void {
    // перед началом ухода возвращаем камеру к обзору зала (если игрок разглядывал салон)
    this.resetCameraView(true);
    this.pet.setFur('shaggy', false);
    this.pet.setOverlays({ dirt: 1, wet: 0, foam: 0 }, false);
    c.routeIdx = 0;
    this.setStage(c.route[0]);
    audio.play('stage');
    // питомец за это время доезжает до столика — подпись появляется над головой
    this.time.delayedCall(340, () => this.fx.floatText(STAGE_X, 168, i18n('За работу!'), '#FFFFFF', 34));
  }

  /* ======================================================================
   *  ВЫБОР СУШКИ
   * ==================================================================== */

  private openDryChoice(): void {
    const c = this.current;
    if (!c) return;
    this.stopWorkLoop();
    const afraid = c.def.triggers.includes('dryer_fear');
    const heat = c.def.triggers.includes('heat_lover');
    const impatient = c.def.triggers.includes('impatient');
    const w = 780;
    const h = 480;
    this.modal.open({
      name: 'dryChoice',
      w,
      h,
      build: (content) => {
        const title = addText(this, 0, -h / 2 + 44, i18n('Как будем сушить?'), 34, COLORS.pinkDeep);
        title.setOrigin(0.5);
        content.add(title);
        const sub = addText(this, 0, -h / 2 + 82, i18n('Осталось высушить {0}. Выбери способ:', [c.def.name]), 17, COLORS.brownSoft, { fontStyle: 'normal' });
        sub.setOrigin(0.5);
        content.add(sub);
        if (afraid || heat) {
          const chip = afraid
            ? { text: i18n('Боится фена!'), fg: '#C06A26', bg: '#FFF0DF', border: '#F6A96B', icon: 'icon_warning' }
            : { text: i18n('Любит тепло — выбирай фен!'), fg: '#B06A1E', bg: '#FFF2DC', border: '#F6B04A', icon: 'icon_sun' };
          const wt = this.add.text(0, 0, chip.text, { fontFamily: 'Nunito, Segoe UI, Arial Rounded MT Bold, sans-serif', fontSize: '15px', fontStyle: 'bold', color: chip.fg });
          const cw = 40 + wt.width + 14;
          const g = this.add.graphics();
          g.fillStyle(hex(chip.bg), 1);
          g.fillRoundedRect(-cw / 2, -h / 2 + 98, cw, 30, 15);
          g.lineStyle(2, hex(chip.border), 0.7);
          g.strokeRoundedRect(-cw / 2, -h / 2 + 98, cw, 30, 15);
          content.add(g);
          content.add(this.add.image(-cw / 2 + 20, -h / 2 + 113, chip.icon).setDisplaySize(18, 18));
          wt.setPosition(-cw / 2 + 34, -h / 2 + 113).setOrigin(0, 0.5);
          content.add(wt);
        }

        const cardW = (w - 96 - 20) / 2;
        const cardTop = -h / 2 + 140;
        const cardH = 320;

        // ---- Фен ----
        const xA = -w / 2 + 48;
        addCard(content, this, xA, cardTop, cardW, cardH, {
          fill: 0xf4efff,
          fillAlpha: 0.9,
          border: afraid ? 0xf0a35e : 0xc7b3f2,
          radius: 24,
        });
        content.add(this.add.image(xA + cardW / 2, cardTop + 58, 'icon_dryer').setDisplaySize(84, 84));
        content.add(addText(this, xA + cardW / 2, cardTop + 122, i18n('Обычный фен'), 24, COLORS.brown).setOrigin(0.5));
        content.add(
          addText(this, xA + cardW / 2, cardTop + 160, i18n('Быстро и эффективно, но шумно: спокойствие тает быстрее.'), 15, COLORS.brownSoft, {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: cardW - 44 },
            lineSpacing: 2,
          }).setOrigin(0.5, 0),
        );
        if (afraid) {
          content.add(
            addText(this, xA + cardW / 2, cardTop + 226, i18n('Сильный стресс: боится фена!'), 15, '#D0562E', {
              align: 'center',
              wordWrap: { width: cardW - 40 },
            }).setOrigin(0.5, 0),
          );
        }
        content.add(
          new UIButton(this, {
            x: xA + cardW / 2,
            y: cardTop + 282,
            w: 244,
            h: 54,
            icon: 'icon_dryer',
            label: i18n('Сушить феном'),
            color: 'lavender',
            fontSize: 20,
            onClick: () => this.onDryChoice('dryer'),
          }),
        );

        // ---- Шкаф ----
        const xB = w / 2 - 48 - cardW;
        addCard(content, this, xB, cardTop, cardW, cardH, {
          fill: 0xeafaf4,
          fillAlpha: 0.9,
          border: 0xa7e0cb,
          radius: 24,
        });
        content.add(this.add.image(xB + cardW / 2, cardTop + 58, 'icon_cabinet').setDisplaySize(84, 84));
        content.add(addText(this, xB + cardW / 2, cardTop + 122, i18n('Тихий сушильный шкаф'), 24, COLORS.brown).setOrigin(0.5));
        content.add(
          addText(this, xB + cardW / 2, cardTop + 160, i18n('Медленнее, зато уютно: питомец отдыхает, а спокойствие растёт.'), 15, COLORS.brownSoft, {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: cardW - 44 },
            lineSpacing: 2,
          }).setOrigin(0.5, 0),
        );
        if (impatient) {
          content.add(
            addText(this, xB + cardW / 2, cardTop + 226, i18n('Нетерпеливым может быть долго'), 15, '#B0791E', {
              align: 'center',
              wordWrap: { width: cardW - 40 },
            }).setOrigin(0.5, 0),
          );
        }
        content.add(
          new UIButton(this, {
            x: xB + cardW / 2,
            y: cardTop + 282,
            w: 264,
            h: 54,
            icon: 'icon_cabinet',
            label: i18n('В сушильный шкаф'),
            color: 'mint',
            fontSize: 20,
            onClick: () => this.onDryChoice('cabinet'),
          }),
        );

        this.modal.primaryAction = () => this.onDryChoice(afraid ? 'cabinet' : 'dryer');
      },
    });
  }

  private onDryChoice(method: DryMethod): void {
    const c = this.current;
    if (!c) return;
    this.modal.closeSilent();
    c.dryMethod = method;
    c.routeIdx += 1; // этап маршрута «Сушка» начинается
    this.store.data.flags.dryChoiceSeen = true;
    this.store.requestSave();
    if (method === 'dryer') {
      this.setStage('dry');
      audio.play('stage');
    } else {
      this.setStage('cabinet');
      audio.play('stage');
      this.fx.sparkles(STAGE_X, 420, 8);
    }
  }

  /* ======================================================================
   *  СВОБОДА ВЫБОРА: СРЕДСТВО УХОДА И ФИНАЛЬНОЕ УКРАШЕНИЕ
   * ==================================================================== */

  /** Окно выбора уходового средства (открывается в начале этапа «Уход»). */
  private openCareChoice(c: ClientRuntime): void {
    this.stopWorkLoop();
    const w = 880;
    const h = 560;
    const cardW = 156;
    const gap = 10;
    const startX = -410;
    const top = -h / 2 + 104;
    const cardH = 352;
    this.modal.open({
      name: 'careChoice',
      w,
      h,
      build: (content) => {
        content.add(addText(this, 0, -h / 2 + 40, i18n('Чем ухаживаем?'), 34, COLORS.pinkDeep).setOrigin(0.5));
        content.add(
          addText(this, 0, -h / 2 + 76, i18n('Для {0}: выбери средство — у каждого свой бонус', [c.def.nameGen]), 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5),
        );
        CARE_ORDER.forEach((id, i) => {
          const def = ITEM_BY_ID[id];
          if (!def) return;
          const x = startX + i * (cardW + gap);
          const cx = x + cardW / 2;
          const count = id === 'care_base' ? Infinity : this.store.itemCount(id);
          const chk = this.store.canBuyItem(id);
          addCard(content, this, x, top, cardW, cardH, {
            fill: count > 0 ? 0xfbfffd : 0xffffff,
            fillAlpha: 0.9,
            border: count > 0 ? 0xa7e0cb : 0xf0d5c6,
            radius: 22,
          });
          content.add(this.add.image(cx, top + 48, def.icon).setDisplaySize(66, 66));
          content.add(
            addText(this, cx, top + 92, def.name, 15, COLORS.brown, { align: 'center', wordWrap: { width: cardW - 16 }, lineSpacing: 0 }).setOrigin(0.5, 0),
          );
          content.add(
            addText(this, cx, top + 142, def.desc, 12.5, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: cardW - 18 }, lineSpacing: 1 }).setOrigin(0.5, 0),
          );
          const eff = itemEffectText(def) || i18n('Без бонусов');
          content.add(
            addText(this, cx, top + 216, eff, 12.5, '#3E9F7C', { align: 'center', wordWrap: { width: cardW - 18 }, lineSpacing: 1 }).setOrigin(0.5, 0),
          );
          const stockStr = id === 'care_base' ? i18n('Всегда в наличии') : count > 0 ? i18n('В запасе: {0}', [count]) : i18n('Нет в наличии');
          content.add(addText(this, cx, top + 274, stockStr, 13, count > 0 ? '#3E9F7C' : '#B0791E', { fontStyle: 'normal' }).setOrigin(0.5));
          let label = i18n('Нанести');
          let color: 'mint' | 'gold' | 'cream' = 'mint';
          let enabled = true;
          if (id !== 'care_base' && count <= 0) {
            if (chk.ok) {
              label = i18n('Купить · {0}', [def.price]);
              color = 'gold';
            } else if (chk.reason === 'level') {
              label = i18n('С {0} ур.', [chk.reqLevel]);
              color = 'cream';
              enabled = false;
            } else {
              label = i18n('Нужно {0}', [def.price]);
              color = 'cream';
              enabled = false;
            }
          }
          const btn = new UIButton(this, {
            x: cx,
            y: top + 318,
            w: 136,
            h: 40,
            label,
            color,
            fontSize: 15,
            radius: 20,
            onClick: () => this.pickCare(id),
          });
          if (!enabled) btn.setEnabled(false);
          content.add(btn);
        });
        content.add(
          addText(this, 0, h / 2 - 24, i18n('Средство расходуется. Пополнить запас — «Ремонт → Лавка» или подарочный набор за рекламу'), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5),
        );
        this.modal.primaryAction = () => this.pickCare('care_base');
      },
    });
  }

  /** Применить выбранное средство (при необходимости — купить в один клик) и начать этап ухода. */
  private pickCare(id: string): void {
    const c = this.current;
    if (!c || this.modal.name !== 'careChoice') return;
    const def = ITEM_BY_ID[id];
    if (!def) return;
    if (id !== 'care_base') {
      if (this.store.itemCount(id) <= 0) {
        if (!this.store.buyItem(id)) {
          audio.play('error');
          return;
        }
        audio.play('coin');
      }
      if (!this.store.useItem(id)) return;
    }
    c.careId = id;
    this.modal.closeSilent();
    audio.play('click');
    this.fx.sparkles(STAGE_X, 360, 8);
    this.fx.floatText(STAGE_X, 268, id === 'care_base' ? i18n('Уход начат!') : `${def.name}!`, '#FFFFFF', 28);
    this.setPromptFor(c);
  }

  /** Финальное окно: надеть украшение (влияет на опыт/репутацию/чаевые) или оставить как есть. */
  private openStyleChoice(c: ClientRuntime): void {
    this.stopWorkLoop();
    audio.stopAllLoops();
    // v1.22: украшения грузятся по требованию — к выбору финального штриха они уже обычно готовы
    void ensureWearTextures(this);
    const w = 920;
    const h = 580;
    const gap = 10;
    const cardW = 134;
    const startX = -427;
    const top = -h / 2 + 104;
    const cardH = 358;
    const ids = ['style_none', ...STYLE_ORDER];
    this.modal.open({
      name: 'styleChoice',
      w,
      h,
      build: (content) => {
        content.add(addText(this, 0, -h / 2 + 40, i18n('Финальный штрих!'), 34, COLORS.pinkDeep).setOrigin(0.5));
        content.add(
          addText(this, 0, -h / 2 + 76, i18n('Образ для {0}: украшение добавит опыта, чаевых или репутации', [c.def.name]), 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5),
        );
        ids.forEach((id, i) => {
          const none = id === 'style_none';
          const def = none ? null : ITEM_BY_ID[id];
          if (!none && !def) return;
          const x = startX + i * (cardW + gap);
          const cx = x + cardW / 2;
          const count = none ? Infinity : this.store.itemCount(id);
          const chk = none ? null : this.store.canBuyItem(id);
          addCard(content, this, x, top, cardW, cardH, {
            fill: count > 0 ? 0xfffbfd : 0xffffff,
            fillAlpha: 0.9,
            border: count > 0 ? 0xf2b6cc : 0xf0d5c6,
            radius: 22,
          });
          content.add(this.add.image(cx, top + 46, none ? 'icon_heart' : def!.icon).setDisplaySize(60, 60));
          content.add(
            addText(this, cx, top + 86, none ? i18n('Без украшения') : def!.name, 14, COLORS.brown, { align: 'center', wordWrap: { width: cardW - 14 }, lineSpacing: 0 }).setOrigin(0.5, 0),
          );
          const eff = none ? i18n('Чистый и ухоженный — без бонусов') : itemEffectText(def!);
          content.add(
            addText(this, cx, top + 134, eff, 12, '#3E9F7C', { align: 'center', wordWrap: { width: cardW - 16 }, lineSpacing: 1 }).setOrigin(0.5, 0),
          );
          const stockStr = none ? '' : count > 0 ? i18n('В запасе: {0}', [count]) : i18n('Нет в наличии');
          if (stockStr) content.add(addText(this, cx, top + 254, stockStr, 12.5, count > 0 ? '#3E9F7C' : '#B0791E', { fontStyle: 'normal' }).setOrigin(0.5));
          let label = none ? i18n('Готово') : i18n('Надеть');
          let color: 'mint' | 'pink' | 'gold' | 'cream' = none ? 'mint' : 'pink';
          let enabled = true;
          if (!none && count <= 0) {
            if (chk && chk.ok) {
              label = i18n('Купить · {0}', [def!.price]);
              color = 'gold';
            } else if (chk && chk.reason === 'level') {
              label = i18n('С {0} ур.', [chk.reqLevel]);
              color = 'cream';
              enabled = false;
            } else {
              label = i18n('Нужно {0}', [def!.price]);
              color = 'cream';
              enabled = false;
            }
          }
          const btn = new UIButton(this, {
            x: cx,
            y: top + 318,
            w: 118,
            h: 40,
            label,
            color,
            fontSize: 15,
            radius: 20,
            onClick: () => this.pickStyle(id),
          });
          if (!enabled) btn.setEnabled(false);
          content.add(btn);
        });
        content.add(
          addText(this, 0, h / 2 - 26, i18n('Украшение расходуется. Купить ещё — «Ремонт → Лавка» или набор за рекламу'), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5),
        );
        this.modal.primaryAction = () => this.pickStyle('style_none');
      },
    });
  }

  /** Надеть украшение (при необходимости — купить) и перейти к завершению визита. */
  private pickStyle(id: string): void {
    const c = this.current;
    if (!c || c.styleChosen || this.modal.name !== 'styleChoice') return;
    let styleId: string | null = null;
    if (id !== 'style_none') {
      const def = ITEM_BY_ID[id];
      if (!def) return;
      if (this.store.itemCount(id) <= 0) {
        if (!this.store.buyItem(id)) {
          audio.play('error');
          return;
        }
        audio.play('coin');
      }
      if (!this.store.useItem(id)) return;
      styleId = id;
    }
    c.styleId = styleId;
    c.styleChosen = true;
    this.modal.closeSilent();
    audio.play('click');
    this.pet.setAccessory(styleId);
    if (styleId) {
      this.fx.sparkles(STAGE_X, 250, 10);
      this.fx.floatText(STAGE_X, 260, `${ITEM_BY_ID[styleId].name}!`, '#FF7FA6', 28, '#FFFFFF');
    }
    this.finishClient(c);
  }

  /* ======================================================================
   *  ЗАВЕРШЕНИЕ ВИЗИТА И НАГРАДЫ
   * ==================================================================== */

  private finishClient(c: ClientRuntime): void {
    // финальный штрих: сначала выбираем украшение (или отказываемся), затем — награда
    if (!c.styleChosen) {
      this.transitioning = false;
      this.openStyleChoice(c);
      return;
    }
    c.stage = 'finish';
    c.stageTime = 0;
    this.transitioning = true;
    this.toolBox.setVisible(false);
    this.hidePawTargets();
    this.hideStations();
    this.matImg.setVisible(true);
    this.pet.setFur('trimmed', false);
    this.pet.setOverlays({ dirt: 0, wet: 0, foam: 0 }, false);
    this.pet.setExpression('happy');
    this.pet.moveTo(STAGE_X, FLOOR_FEET_Y, 380, 'Back.easeOut');
    this.pet.hop(26, 260);
    this.fx.sparkles(STAGE_X, 380, 14);
    this.fx.confetti(STAGE_X, 300, 28);
    audio.play('success');
    this.refreshClipboardStages();
    this.setPromptFor(c);
    this.drawCalm(c.calm);
    this.time.delayedCall(950, () => {
      if (this.current !== c) return;
      const result = this.computeReward(c);
      this.lastReward = result;
      const xpInfo = this.applyReward(result, c.def.breed);
      if (xpInfo.leveledUp) this.pendingLevel = { from: xpInfo.oldLevel, to: xpInfo.newLevel };
      this.transitioning = false;
      this.openResult(c, result);
    });
  }

  private computeReward(c: ClientRuntime): RewardResult {
    const b = this.store.bonuses;
    const avgCalm = c.calmTime > 0 ? c.calmSum / c.calmTime : c.calm;
    let triggerBonus = 0;
    if (c.def.triggers.includes('dryer_fear') && c.dryMethod === 'cabinet') triggerBonus += 10;
    else if (c.def.triggers.includes('dryer_fear') && c.dryMethod === 'dryer' && c.panics === 0) triggerBonus += 4;
    if (c.def.triggers.includes('water_dislike') && !c.panicDuringWash) triggerBonus += 5;
    if (c.def.triggers.includes('water_lover') && !c.panicDuringWash) triggerBonus += 8;
    if (c.def.triggers.includes('heat_lover')) {
      if (c.dryMethod === 'dryer' && c.panics === 0) triggerBonus += 10;
      else if (c.dryMethod === 'cabinet') triggerBonus -= 6; // холодный шкаф — не для теплолюбивых
    }
    if (c.def.triggers.includes('impatient') && c.totalTime <= c.def.parTime) triggerBonus += 5;

    const score = avgCalm - c.panics * 14 + triggerBonus;
    let stars: 1 | 2 | 3;
    if (score >= 74 && c.panics === 0) stars = 3;
    else if (score >= 46 && c.panics <= 1) stars = 2;
    else stars = 1;

    // «Лавка мелочей»: выбранные средство ухода и украшение дают бонусы к награде
    const careDef = c.careId ? ITEM_BY_ID[c.careId] : undefined;
    const styleDef = c.styleId ? ITEM_BY_ID[c.styleId] : undefined;
    // «Обустройство салона»: расставленная мебель и нанятые сотрудники тоже добавляют бонусы
    const dec = this.store.decorBonuses;
    const emp = this.store.employeeBonuses;
    const bonusXpPct = (careDef?.xpPct ?? 0) + (styleDef?.xpPct ?? 0) + dec.xpPct + emp.xpPct;
    const repExtra = (careDef?.rep ?? 0) + (styleDef?.rep ?? 0) + dec.rep;

    // v1.12: событие дня, интерес клиентов, VIP-гость и пожелания
    const event = todayEvent(this.store.data.day);
    const tier = interestTier(this.store.data.interest);
    const vip = !!c.slot.vip;
    const wCtx = this.wishCtxFor(c);
    const wishResults = c.wishes.map((id) => ({
      id,
      label: wishLabel(id, c.def),
      icon: WISHES[id].icon,
      done: WISHES[id].done(wCtx),
    }));
    const wishesDone = wishResults.filter((w) => w.done).length;
    const wishTip = WISH_REWARD_TIP * wishesDone;
    const wishXpPct = WISH_REWARD_XP * wishesDone;

    const starMult = stars === 3 ? 1.35 : stars === 2 ? 1.0 : 0.7;
    const base = c.def.reward;
    let coins = base * starMult * b.rewardMult;
    const tipRate =
      (avgCalm >= 85 ? 0.15 : 0) +
      b.staffTip +
      (c.totalTime <= c.def.parTime ? 0.05 : 0) +
      reputationTip(this.store.data.reputation) +
      tier.tipPct +
      (event.tipBonus ?? 0) +
      wishTip +
      (careDef?.tipPct ?? 0) +
      (styleDef?.tipPct ?? 0) +
      dec.tipPct +
      emp.tipPct;
    const nightMult = c.slot.night ? 1.25 : 1;
    // эксклюзивный клиент: если всё прошло хорошо (2–3★ без паник) — +25% монет и множитель опыта
    const exotic = !!c.def.exotic;
    const good = stars >= 2 && c.panics === 0;
    const exoticBonus = exotic && good;
    const exoticCoinMult = exoticBonus ? 1.25 : 1;
    // VIP-гость: +30% к оплате и +20% опыта при хорошем визите
    const vipBonus = vip && good;
    const vipCoinMult = vipBonus ? 1.3 : 1;
    const wishCoins = (event.wishCoins ?? 0) * wishesDone;
    const gross = Math.round((coins + coins * tipRate) * nightMult * exoticCoinMult * vipCoinMult);
    const baseTotal = Math.max(1, gross + wishCoins);
    // v1.29: первый визит каждого дня оплачивается вдвое — ежедневный повод заходить и лёгкий старт дня
    const firstVisitToday = this.store.data.servedToday === 0;
    const firstVisitBonus = firstVisitToday ? baseTotal : 0;
    // v1.33: VIP-заказ сети («Провести самому») — щедрый гонорар филиала сверху к оплате визита
    const vipOrder = !!c.slot.vipOrder;
    const vipOrderBonus = vipOrder ? this.store.vipOrder().manualReward : 0;
    const total = baseTotal + firstVisitBonus + vipOrderBonus;
    const tip = Math.round(baseTotal - Math.round(coins * nightMult));
    // опыт намеренно неспешный: уровни приходят медленнее, чтобы было время обустраивать салон;
    // бонус первого визита дня (×2 монеты) на опыт не влияет — иначе первый же гость давал бы 2-й уровень
    const xpBase = baseTotal * 0.45 + stars * 7 + c.def.triggers.length * 2;
    const xp = Math.round(
      xpBase * (exoticBonus ? (c.def.xpMult ?? 1.8) : 1) * (vipBonus ? 1.2 : 1) * (1 + bonusXpPct + wishXpPct),
    );
    return {
      stars,
      coins: total,
      baseCoins: Math.round(coins * nightMult),
      tip: Math.max(0, tip),
      bonus: triggerBonus,
      xp,
      avgCalm: Math.round(avgCalm),
      panics: c.panics,
      elapsed: Math.round(c.totalTime),
      review: c.def.reviews[stars],
      dryMethod: c.dryMethod ?? 'cabinet',
      triggerBonus,
      night: c.slot.night,
      route: [...c.route],
      exotic,
      exoticBonus,
      repWeight: (c.def.repWeight ?? 1) * (vip ? 1.3 : 1),
      firstMeet: !this.store.hasMetClient(c.petId),
      clientId: c.petId,
      careId: c.careId ?? undefined,
      styleId: c.styleId ?? undefined,
      bonusXpPct,
      repExtra,
      wishes: wishResults,
      wishesDone,
      wishesTotal: wishResults.length,
      vip,
      vipBonus,
      eventId: event.id,
      wishCoins,
      interestGain: 0,
      interest: this.store.data.interest,
      firstVisitBonus,
      vipOrder,
      vipOrderBonus,
    };
  }

  private applyReward(r: RewardResult, breed?: string): { oldLevel: number; newLevel: number; leveledUp: boolean } {
    const s = this.store;
    const d = s.data;
    s.addCoins(r.coins);
    s.addStars(r.stars);
    d.servedToday += 1;
    d.dayBestStars = Math.max(d.dayBestStars, r.stars);
    d.stats.totalPets += 1;
    if (r.stars === 3) d.stats.threeStarClients += 1;
    if (r.dryMethod === 'cabinet') d.stats.cabinetUses += 1;
    else d.stats.dryerUses += 1;
    s.questProgress('served', 1);
    s.questProgress('starsEarned', r.stars);
    if (r.stars === 3) s.questProgress('threeStarClients', 1);
    if (r.dryMethod === 'cabinet') s.questProgress('cabinetUses', 1);
    if (r.panics === 0) s.questProgress('noPanicClients', 1);
    if (r.exotic) {
      d.stats.exoticServed += 1;
      if (r.exoticBonus && r.stars === 3) d.stats.exoticPerfect += 1;
    }
    if (r.vip) d.stats.vipServed = (d.stats.vipServed ?? 0) + 1;
    // v1.33: личный визит по VIP-заказу сети закрывает заказ (кулдаун уже идёт с момента взятия)
    if (r.vipOrder) s.completeVipOrderManual();
    // книга знакомств: первый визит нового клиента — запись в альбом и бонус монетами
    if (r.firstMeet && r.clientId) {
      s.meetClient(r.clientId, breed);
      s.addCoins(NEW_CLIENT_BONUS);
    }
    // репутация салона тянется к свежей оценке клиента (эксклюзивы влияют сильнее)
    s.updateReputation(r.stars, r.repWeight ?? 1);
    if (r.exoticBonus) s.updateReputation(5, 0.16); // довольный эксклюзивный гость — сарафанное радио
    if (r.repExtra && r.repExtra > 0) s.updateReputation(5, r.repExtra); // блеск и украшения работают на репутацию
    // v1.12: интерес клиентов растёт от отзывов, пожеланий, новых знакомств, VIP, эксклюзивов и ухода
    const ev = DAY_EVENTS[(r.eventId as DayEventId | undefined) ?? 'none'] ?? DAY_EVENTS.none;
    const interestBase =
      (r.stars === 3 ? 5 : r.stars === 2 ? 2 : 0) +
      (r.wishesDone ?? 0) * WISH_REWARD_INTEREST +
      (r.firstMeet ? 4 : 0) +
      (r.exotic ? 4 : 0) +
      (r.vip ? 5 : 0) +
      (r.careId && r.careId !== 'care_base' ? 1 : 0) +
      (r.styleId ? 1 : 0);
    r.interestGain = Math.round(interestBase * (ev.interestMult ?? 1));
    r.interest = s.addInterest(r.interestGain);
    const xpInfo = s.addXp(r.xp);
    if (!d.tutorialSeen && d.servedToday >= 1) d.tutorialSeen = true;
    // v1.27: визит мог поднять уровень/начать новый день — фиксируем и анонсируем новые разделы
    this.time.delayedCall(60, () => this.announceUnlocks());
    // коллекция: новые трофеи за достижения (награда монетами начисляется сразу)
    const freshTrophies = s.ensureCollection();
    if (freshTrophies.length) this.pendingTrophyToasts.push(...freshTrophies);
    // v1.31: достижения со ступенями (бронза/серебро/золото) — награды начисляются сразу
    this.collectAchievements();
    // продуктовые счётчики (v1.22): локальная аналитика воронки
    analytics.track('visit_done', {
      stars: r.stars,
      coins: Math.min(9999, r.coins),
      sec: Math.round(r.elapsed),
      exotic: r.exotic ? 1 : 0,
      vip: r.vip ? 1 : 0,
      new: r.firstMeet ? 1 : 0,
      panics: r.panics,
    });
    // визит обслужен: следующая точка возврата — следующий клиент дня
    s.saveDayProgress(this.slotIndex, this.clock, this.dayPanics);
    this.refreshTopBar();
    this.refreshHudBadges();
    void s.saveNow();
    return xpInfo;
  }

  /** Rewarded-реклама: показывает ролик площадки и начисляет награду только при полном просмотре. */
  private async watchRewarded(placement: AdPlacementId, onReward: () => void): Promise<void> {
    if (this.adBusy) return;
    this.adBusy = true;
    let ok = false;
    try {
      ok = await this.hooks.showRewarded(placement);
    } catch {
      ok = false;
    }
    this.adBusy = false;
    if (!this.scene.isActive()) return;
    if (ok) {
      this.store.recordAdView();
      audio.play('coin');
      onReward();
    } else {
      showToast(this, i18n('Реклама сейчас недоступна — попробуйте позже'), { icon: 'icon_ad', y: this.toastY() });
    }
  }

  private openResult(c: ClientRuntime, r: RewardResult): void {
    const w = 760;
    // v1.29: +24 px под строку «следующая цель» (опыт до уровня и следующий гость)
    const h = 704;
    const b = this.store.bonuses;
    void b;
    this.modal.open({
      name: 'result',
      w,
      h,
      build: (content) => {
        const head =
          r.stars === 3 ? i18n('Идеальная работа!') : r.stars === 2 ? i18n('Хорошая работа!') : i18n('Можно и лучше!');
        const title = addText(this, 0, -h / 2 + 48, head, 36, COLORS.pinkDeep);
        title.setOrigin(0.5);
        content.add(title);
        if (r.exotic) {
          const badge = addText(
            this,
            0,
            -h / 2 + 82,
            r.exoticBonus ? i18n('★ Эксклюзивный клиент в восторге! ★') : i18n('Эксклюзивный клиент'),
            15.5,
            r.exoticBonus ? '#B0791E' : '#8A6A58',
            { fontStyle: 'bold' },
          ).setOrigin(0.5);
          content.add(badge);
        }

        // звёзды
        const starY = -h / 2 + 136;
        [-104, 0, 104].forEach((sx, i) => {
          const base = this.add.image(sx, starY, 'icon_star').setDisplaySize(84, 84).setAlpha(0.32).setTint(0xb9a89e);
          content.add(base);
          if (i < r.stars) {
            const lit = this.add.image(sx, starY, 'icon_star').setDisplaySize(90, 90);
            const fullScale = lit.scaleX;
            lit.setScale(0);
            content.add(lit);
            const delay = 320 + i * 230;
            this.tweens.add({
              targets: lit,
              scale: { from: 0, to: fullScale },
              duration: 320,
              delay,
              ease: 'Back.easeOut',
              onStart: () => {
                audio.play('star');
                this.fx.stars(640 + sx, 360 + starY, 8);
              },
            });
          }
        });

        // клиент
        const av = this.add.image(-w / 2 + 122, -h / 2 + 280, avatarKey(c.petId)).setDisplaySize(104, 104);
        content.add(av);
        const frame = this.add.graphics();
        frame.lineStyle(4.5, 0xf4a7bc, 1);
        frame.strokeRoundedRect(-w / 2 + 62, -h / 2 + 220, 120, 120, 28);
        content.add(frame);
        content.add(addText(this, -w / 2 + 204, -h / 2 + 250, c.def.name, 30, COLORS.brown).setOrigin(0, 0.5));
        content.add(addText(this, -w / 2 + 204, -h / 2 + 284, c.def.breed, 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
        const statsLine = i18n('Спокойствие: {0}% · Время: {1} с · Паник: {2}', [r.avgCalm, r.elapsed, r.panics]);
        content.add(addText(this, -w / 2 + 204, -h / 2 + 314, statsLine, 15, '#8A6A58', { fontStyle: 'normal' }).setOrigin(0, 0.5));

        // отзыв (v1.29: блок на 8 px выше, чтобы под строками «цели» и кнопкой рекламы был воздух)
        const reviewY = -h / 2 + 336;
        const box = this.add.graphics();
        drawPanel(box, -w / 2 + 46, reviewY, w - 92, 80, {
          radius: 22,
          fill: 0xfff4ea,
          border: 0xf3d3c0,
          shadow: false,
          highlight: false,
          strokeWidth: 2.5,
        });
        content.add(box);
        const rev = addText(this, 0, reviewY + 40, `«${r.review}»`, 18, COLORS.brown, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: w - 140 },
          lineSpacing: 2,
        }).setOrigin(0.5);
        content.add(rev);

        // награды
        const rewY = reviewY + 112;
        const coinIcon = this.add.image(-176, rewY, 'icon_coin').setDisplaySize(44, 44);
        content.add(coinIcon);
        const coinTxt = addText(this, -144, rewY, '+0', 38, '#B0791E').setOrigin(0, 0.5);
        content.add(coinTxt);
        const counter = { v: 0 };
        this.tweens.add({
          targets: counter,
          v: r.coins,
          duration: 700,
          delay: 380,
          ease: 'Cubic.easeOut',
          onStart: () => audio.play('coin'),
          onUpdate: () => coinTxt.setText(`+${Math.round(counter.v)}`),
          onComplete: () => {
            coinTxt.setText(`+${r.coins}`);
            coinTxt.setScale(1.15);
            this.tweens.add({ targets: coinTxt, scale: 1, duration: 180, ease: 'Back.easeOut' });
          },
        });
        const xpIcon = this.add.image(52, rewY, 'icon_sparkle').setDisplaySize(40, 40);
        content.add(xpIcon);
        content.add(addText(this, 80, rewY, i18n('+{0} опыта', [r.xp]), 26, '#7E68C8').setOrigin(0, 0.5));

        // бонусы-подписи
        const bonusBits: string[] = [];
        if (r.firstMeet) bonusBits.push(i18n('новичок +{0}', [NEW_CLIENT_BONUS]));
        if (r.tip > 0) bonusBits.push(i18n('чаевые +{0}', [r.tip]));
        if (r.triggerBonus > 0) bonusBits.push(i18n('учёт характера +{0}', [r.triggerBonus]));
        if (r.exoticBonus) bonusBits.push(i18n('эксклюзив: +25% монет, ×{0} опыта', [c.def.xpMult ?? 1.8]));
        else if (r.exotic) bonusBits.push(i18n('эксклюзив: без бонуса — нужно 2★+ без паник'));
        if (r.night) bonusBits.push(i18n('ночная смена ×1.25'));
        if (r.careId && r.careId !== 'care_base') bonusBits.push(i18n('уход: {0}', [ITEM_BY_ID[r.careId]?.short ?? r.careId]));
        if (r.styleId) bonusBits.push(i18n('украшение: {0}', [ITEM_BY_ID[r.styleId]?.short ?? r.styleId]));
        if ((r.bonusXpPct ?? 0) > 0) bonusBits.push(i18n('+{0}% опыта', [Math.round((r.bonusXpPct ?? 0) * 100)]));
        if (r.wishes && r.wishes.length > 0) {
          bonusBits.push(
            i18n('пожелания: {0}', [r.wishes.map((w) => `${w.done ? '✓' : '✗'} ${WISHES[w.id as WishId]?.short ?? w.label}`).join(' · ')]),
          );
        }
        if (r.vipBonus) bonusBits.push(i18n('VIP: +30% монет, +20% опыта'));
        if ((r.vipOrderBonus ?? 0) > 0) bonusBits.push(i18n('VIP-заказ сети: +{0} монет', [r.vipOrderBonus]));
        if ((r.firstVisitBonus ?? 0) > 0) bonusBits.push(i18n('первый визит дня ×2 (+{0})', [r.firstVisitBonus]));
        const evR = DAY_EVENTS[(r.eventId as DayEventId | undefined) ?? 'none'];
        if (evR && evR.id !== 'none') bonusBits.push(i18n('событие «{0}»', [evR.name]));
        if (r.wishCoins && r.wishCoins > 0) bonusBits.push(i18n('+{0} монет за пожелания', [r.wishCoins]));
        if ((r.interestGain ?? 0) > 0) bonusBits.push(i18n('интерес клиентов +{0} ({1}/100)', [r.interestGain, r.interest ?? Math.round(this.store.data.interest)]));
        let bonusBottom = rewY + 22;
        if (bonusBits.length > 0) {
          const bitsT = addText(this, 0, rewY + 30, bonusBits.join(' · '), 12.5, '#3E9F7C', {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: w - 70 },
            lineSpacing: 1,
          }).setOrigin(0.5, 0);
          content.add(bitsT);
          bonusBottom = rewY + 30 + bitsT.height;
        }

        // v1.29: «следующая цель» — сколько опыта до уровня и кто следующий гость дня
        let goalBottom = bonusBottom;
        const sd = this.store.data;
        if (sd.level < MAX_LEVEL) {
          const p = levelProgress(sd.xp);
          const gt = addText(this, 0, goalBottom + 10, i18n('До {0} уровня: {1} опыта', [sd.level + 1, Math.max(0, p.need - p.current)]), 15.5, '#7E68C8', {
            fontStyle: 'normal',
          }).setOrigin(0.5, 0);
          content.add(gt);
          goalBottom += 10 + gt.height;
        } else {
          // v1.31: потолок уровней — опыт копит ранги легенды (бесконечный хвост)
          const lp = legendProgress(sd.legendXp ?? 0);
          const gt = addText(this, 0, goalBottom + 10, i18n('Ранг легенды {0} · до следующего ранга: {1} опыта', [lp.rank, lp.need - lp.current]), 15.5, '#B0791E', {
            fontStyle: 'normal',
          }).setOrigin(0.5, 0);
          content.add(gt);
          goalBottom += 10 + gt.height;
        }
        const nextSlot = this.slotIndex < this.schedule.length ? this.schedule[this.slotIndex] : null;
        const nd = nextSlot ? getPetDef(nextSlot.petId) : undefined;
        if (nd) {
          const nt = addText(this, 0, goalBottom + 5, i18n('Следующий гость: {0} · {1}', [nd.name, nd.breed]), 15.5, '#8A6A58', {
            fontStyle: 'normal',
          }).setOrigin(0.5, 0);
          content.add(nt);
          goalBottom += 5 + nt.height;
        }

        // кнопка «Далее» и кнопка рекламы: реклама ставится сразу ПОД подписями о бонусах/цели
        // (по их фактической высоте) и никогда не перекрывает текст и кнопку «Далее»
        const nextY = h / 2 - 42;
        const nextTop = nextY - 31 - 6;
        const adH = 42;
        const adY = Math.min(nextTop - 8 - adH / 2, goalBottom + 16 + adH / 2);

        // Rewarded-реклама: ×2 монеты за визит (один раз на клиента); v1.32 — только на площадках с рекламой
        if (this.hooks.adsAvailable && !c.adDoubled) {
          const adBtn = new UIButton(this, {
            x: 0,
            y: adY,
            w: 360,
            h: adH,
            icon: 'icon_ad',
            label: i18n('×2 монеты: +{0} за рекламу', [r.coins]),
            color: 'gold',
            fontSize: 17,
            radius: 21,
            onClick: () => {
              if (c.adDoubled) return;
              void this.watchRewarded(AD_PLACEMENTS.resultX2, () => {
                c.adDoubled = true;
                this.store.addCoins(r.coins);
                this.refreshTopBar();
                showToast(this, i18n('Бонус за рекламу: +{0} монет!', [r.coins]), { icon: 'icon_coin', color: 'gold', y: this.toastY() });
                adBtn.setColor('mint').setEnabled(false).setLabel(i18n('Бонус ×2 получен!'));
              });
            },
          });
          content.add(adBtn);
        } else {
          content.add(
            addText(this, 0, adY, i18n('Бонус за рекламу получен: +{0} монет', [r.coins]), 16, '#3E9F7C', { fontStyle: 'normal' }).setOrigin(0.5),
          );
        }

        // кнопка
        const hasMore = this.slotIndex < this.schedule.length;
        const nextLabel = hasMore && !this.closing ? i18n('Следующий клиент') : i18n('Завершить день');
        const btn = new UIButton(this, {
          x: 0,
          y: nextY,
          w: 360,
          h: 62,
          icon: 'icon_arrow',
          label: nextLabel,
          color: 'pink',
          fontSize: 25,
          onClick: () => this.onResultContinue(),
        });
        content.add(btn);
        this.modal.primaryAction = () => this.onResultContinue();
      },
    });
  }

  private onResultContinue(): void {
    this.modal.closeSilent();
    if (this.pendingLevel) {
      const p = this.pendingLevel;
      this.pendingLevel = null;
      this.openLevelUp(p.from, p.to);
      return;
    }
    this.continueAfterResult();
  }

  private continueAfterResult(): void {
    if (this.closing || this.slotIndex >= this.schedule.length) {
      this.endDay();
      return;
    }
    this.clearClient();
    const slot = this.schedule[this.slotIndex];
    // «свободная минутка»: время обустроить салон перед приходом следующего гостя
    if (slot && slot.minute - this.clock > 4) {
      this.enterIdle();
      return;
    }
    const token = ++this.flowToken;
    void this.startNextClient(token);
  }

  private openLevelUp(from: number, to: number): void {
    const w = 640;
    // v1.28: вместе с поздравлением показываем открывшиеся разделы и сколько опыта до следующего уровня
    const opened = this.pendingLevelUnlocks.slice();
    this.pendingLevelUnlocks = [];
    const prog = levelProgress(this.store.data.xp);
    const atMax = this.store.data.level >= MAX_LEVEL;
    const nextXp = atMax ? 0 : Math.max(0, prog.need - prog.current);
    const h = 480 + opened.length * 34 + (atMax ? 0 : 28);
    analytics.track('level_up', { level: to });
    audio.play('levelup');
    this.fx.confetti(640, 180, 34);
    const bonusCoins = (to - from) * 25;
    this.store.addCoins(bonusCoins);
    this.refreshTopBar();
    this.refreshHudBadges();
    void this.store.saveNow();
    this.modal.open({
      name: 'levelup',
      w,
      h,
      build: (content) => {
        const title = addText(this, 0, -h / 2 + 52, i18n('Новый уровень!'), 38, '#B0791E');
        title.setOrigin(0.5);
        content.add(title);
        const badge = this.add.graphics();
        badge.fillStyle(0xffe69a, 1);
        badge.fillCircle(0, -h / 2 + 142, 48);
        badge.lineStyle(4, 0xe09a22, 1);
        badge.strokeCircle(0, -h / 2 + 142, 48);
        badge.fillStyle(0xffffff, 0.45);
        badge.fillEllipse(-14, -h / 2 + 122, 40, 18);
        content.add(badge);
        content.add(addText(this, 0, -h / 2 + 142, String(to), 46, '#8A5A1E').setOrigin(0.5));

        const lines: string[] = [];
        for (let l = from + 1; l <= to; l++) {
          const unlock = LEVEL_UNLOCKS[l];
          lines.push(unlock ? i18n('{0} уровень: {1}', [l, unlock]) : i18n('Уровень {0} достигнут!', [l]));
        }
        let y = -h / 2 + 224;
        for (const line of lines) {
          const t = addText(this, 0, y, line, 20, COLORS.brown, { align: 'center', wordWrap: { width: w - 110 }, lineSpacing: 2 }).setOrigin(0.5);
          content.add(t);
          y += Math.max(34, t.height + 10);
        }
        for (const id of opened) {
          const t = addText(this, 0, y, i18n('Открылось: {0}', [unlockTitle(id)]), 20, '#B0791E', { fontStyle: 'bold', align: 'center', wordWrap: { width: w - 110 }, lineSpacing: 2 }).setOrigin(0.5);
          content.add(t);
          y += Math.max(34, t.height + 10);
        }
        const rewardY = Math.min(y + 6, h / 2 - 140);
        content.add(addText(this, 0, rewardY, i18n('Награда за уровень: +{0} монет', [bonusCoins]), 18, '#4FA987').setOrigin(0.5));
        if (!atMax) {
          const progText = i18n('До {0} уровня: {1} опыта', [this.store.data.level + 1, nextXp]);
          content.add(addText(this, 0, Math.min(rewardY + 28, h / 2 - 108), progText, 16, '#7E68C8', { fontStyle: 'normal' }).setOrigin(0.5));
        }

        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 54,
          w: 280,
          h: 62,
          label: i18n('Здорово!'),
          icon: 'icon_star',
          color: 'gold',
          fontSize: 26,
          onClick: () => this.onLevelUpContinue(),
        });
        content.add(btn);
        this.modal.primaryAction = () => this.onLevelUpContinue();
      },
    });
  }

  private onLevelUpContinue(): void {
    this.modal.closeSilent();
    this.continueAfterResult();
  }

  /* ======================================================================
   *  КОНЕЦ ДНЯ
   * ==================================================================== */

  private nextUnlockHint(): string {
    const d = this.store.data;
    const parts: string[] = [];
    if (d.level < MAX_LEVEL) {
      const p = levelProgress(d.xp);
      parts.push(i18n('До {0} уровня: {1} опыта', [d.level + 1, Math.max(0, p.need - p.current)]));
    } else {
      // v1.31: после потолка — прогресс ранга легенды вместо «до уровня»
      const lp = legendProgress(d.legendXp ?? 0);
      parts.push(i18n('Ранг легенды {0} · до следующего ранга: {1} опыта', [lp.rank, lp.need - lp.current]));
    }
    // ближайшая ещё закрытая система — чтобы после итогов дня было видно, к чему идти дальше
    const nextId = UNLOCK_IDS.find((id) => !this.store.isUnlocked(id));
    if (nextId) {
      parts.push(i18n('{0}: {1}', [unlockTitle(nextId), lc(unlockRequirementText(nextId))]));
    } else {
      for (let l = d.level + 1; l <= MAX_LEVEL; l++) {
        if (LEVEL_UNLOCKS[l]) {
          parts.push(i18n('На {0} уровне: {1}', [l, lc(LEVEL_UNLOCKS[l])]));
          break;
        }
      }
    }
    return parts.join(' · ');
  }

  private endDay(): void {
    this.flowToken += 1;
    this.idleActive = false;
    this.idleRoot?.setVisible(false);
    this.clearClient();
    this.hooks.gameplayStop();
    const d = this.store.data;
    const served = d.servedToday;
    const stars = d.dayStars;
    const best = d.dayBestStars;
    const panics = this.dayPanics;
    // v1.20: итоги дня и бонус за идеальный день начисляются один раз —
    // перезапуск игры на экране итогов не даёт повторного бонуса
    const firstEnd = this.store.markDayEnded();
    this.store.saveDayProgress(this.schedule.length, this.clock, panics);
    let bonus = 0;
    const perfect = served >= 3 && panics === 0;
    if (firstEnd) analytics.track('day_done', { day: d.day, served, coins: Math.min(99999, d.dayCoins), perfect: perfect ? 1 : 0 });
    if (firstEnd && perfect) {
      bonus = 50;
      this.store.addCoins(bonus);
      d.stats.perfectDays += 1;
    }
    const coins = d.dayCoins;
    d.stats.bestDayCoins = Math.max(d.stats.bestDayCoins ?? 0, coins);
    // таблица лидеров площадки: отправляем лучший результат дня (при подключении SDK)
    void this.hooks.submitLeaderboardScore(d.stats.bestDayCoins, { day: d.day, level: d.level });
    const freshEnd = this.store.ensureCollection();
    if (freshEnd.length) this.pendingTrophyToasts.push(...freshEnd);
    this.collectAchievements();
    void this.store.saveNow();
    this.refreshTopBar();
    this.refreshHudBadges();

    const w = 780;
    const h = 690;
    this.modal.open({
      name: 'summary',
      w,
      h,
      build: (content) => {
        const evSum = this.dayEvent();
        addModalHeader(
          content,
          this,
          w,
          h,
          i18n('День {0} завершён!', [d.day]),
          evSum.id !== 'none' ? i18n('{0} · событие «{1}»', [formatDate(d.day), evSum.name]) : formatDate(d.day),
        );
        const rows: Array<[string, string, string]> = [
          ['icon_paw', i18n('Обслужено питомцев'), `${served}`],
          ['icon_coin', i18n('Заработано монет'), `${coins}`],
          ['icon_star', i18n('Собрано звёзд'), `${stars}`],
          ['icon_trophy', i18n('Лучший рейтинг'), best > 0 ? '★'.repeat(best) + '☆'.repeat(3 - best) : '—'],
          ['icon_heart', i18n('Репутация салона'), `${d.reputation.toFixed(1)} · ${reputationTier(d.reputation).label}`],
          ['icon_sparkle', i18n('Интерес клиентов'), `${Math.round(d.interest)}/100 · ${interestTier(d.interest).label}`],
          ['icon_warning', i18n('Паник за день'), `${panics}`],
        ];
        rows.forEach(([icon, label, val], i) => {
          const y = -h / 2 + 130 + i * 44;
          const g = this.add.graphics();
          drawPanel(g, -w / 2 + 64, y - 19, w - 128, 38, {
            radius: 15,
            fill: 0xffffff,
            fillAlpha: 0.75,
            border: 0xf0d5c6,
            shadow: false,
            highlight: false,
            strokeWidth: 2,
          });
          content.add(g);
          content.add(this.add.image(-w / 2 + 96, y, icon).setDisplaySize(26, 26));
          content.add(addText(this, -w / 2 + 122, y, label, 18, COLORS.brown).setOrigin(0, 0.5));
          content.add(addText(this, w / 2 - 90, y, val, 19, COLORS.pinkDeep).setOrigin(1, 0.5));
        });
        const noteY = -h / 2 + 130 + rows.length * 44 + 16;
        let noteBottom = noteY;
        if (perfect) {
          const t = addText(this, 0, noteY, i18n('Идеальный день! Ни одной паники — бонус +{0} монет!', [bonus]), 19, '#3E9F7C', {
            align: 'center',
            wordWrap: { width: w - 110 },
            lineSpacing: 2,
          }).setOrigin(0.5, 0);
          content.add(t);
          noteBottom = noteY + t.height;
        } else {
          const t = addText(this, 0, noteY + 4, i18n('Завтра салон снова откроется в 10:00 и ждёт гостей!'), 18, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: w - 110 } }).setOrigin(0.5, 0);
          content.add(t);
          noteBottom = noteY + 4 + t.height;
        }
        const hint = this.nextUnlockHint();
        let hintBottom = noteBottom;
        if (hint) {
          const ht = addText(this, 0, noteBottom + 14, hint, 16, '#7E68C8', { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 110 } }).setOrigin(0.5, 0);
          content.add(ht);
          hintBottom = noteBottom + 14 + ht.height;
        }
        // Rewarded-реклама: дополнительный бонус к итогам дня (раз в день).
        // Кнопка ставится под текстом и с зазором от кнопки «Новый день», чтобы ничего не перекрывать.
        const adBonus = dayAdBonus(coins);
        const newDayY = h / 2 - 46;
        const newDayTop = newDayY - 32 - 6;
        const dayAdH = 44;
        const dayAdY = Math.min(newDayTop - 10 - dayAdH / 2, Math.max(206, hintBottom + 16 + dayAdH / 2));
        if (this.store.dayBonusAvailable() && this.hooks.adsAvailable) {
          const adBtn = new UIButton(this, {
            x: 0,
            y: dayAdY,
            w: 350,
            h: dayAdH,
            icon: 'icon_ad',
            label: i18n('Бонус дня +{0} за рекламу', [adBonus]),
            color: 'gold',
            fontSize: 17,
            radius: 22,
            onClick: () => {
              void this.watchRewarded(AD_PLACEMENTS.dayBonus, () => {
                if (this.store.grantDayBonus(adBonus)) {
                  this.refreshTopBar();
                  showToast(this, i18n('Бонус дня: +{0} монет!', [adBonus]), { icon: 'icon_coin', color: 'gold', y: this.toastY() });
                  adBtn.setColor('mint').setEnabled(false).setLabel(i18n('Бонус дня получен!'));
                }
              });
            },
          });
          content.add(adBtn);
        }
        const btn = new UIButton(this, {
          x: 0,
          y: newDayY,
          w: 320,
          h: 62,
          icon: 'icon_sun',
          label: i18n('Новый день'),
          color: 'pink',
          fontSize: 26,
          onClick: () => this.onNextDay(),
        });
        content.add(btn);
        this.modal.primaryAction = () => this.onNextDay();
      },
    });
  }

  private onNextDay(): void {
    this.modal.closeSilent();
    // межстраничная реклама — только в естественной паузе между днями и не каждый день
    if (this.store.shouldShowInterstitial()) {
      this.store.markInterstitialShown();
      void this.hooks.showInterstitial().then(() => this.beginNewDay());
      return;
    }
    this.beginNewDay();
  }

  private beginNewDay(): void {
    if (!this.scene.isActive()) return;
    this.store.startNewDay();
    this.slotIndex = 0;
    this.dayPanics = 0;
    this.closing = false;
    this.schedule = this.store.currentSchedule();
    this.clearClient();
    this.setClockInstant(OPEN_MINUTE);
    this.refreshStaff();
    this.refreshTopBar();
    this.refreshHudBadges();
    this.setStageStates(-1);
    const d = this.store.data;
    showToast(this, i18n('День {0} · {1} — салон открыт!', [d.day, formatDate(d.day)]), { icon: 'icon_calendar', y: 96 });
    this.announceUnlocks();
    this.collectAchievements();
    this.flushTrophyToasts();
    this.flushWeekConsolation(1300);
    const evDay = this.dayEvent();
    if (evDay.id !== 'none') {
      this.time.delayedCall(950, () => {
        if (!this.scene.isActive()) return;
        showToast(this, i18n('Событие дня «{0}»: {1}', [evDay.name, evDay.desc]), { icon: evDay.icon, color: 'gold', y: 144, duration: 3600 });
      });
    }
    audio.play('open');
    void this.store.saveNow();
    // v1.15: новый день тоже начинается со свободной минутки — гостя приглашает игрок
    // v1.16: запуск отложенный и «липкий» — не теряется, если в этот момент открыто окно
    const token = ++this.flowToken;
    this.pendingIdle = false;
    this.time.delayedCall(450, () => {
      if (token !== this.flowToken) return;
      this.pendingIdle = true;
    });
  }

  /* ======================================================================
   *  РЕМОНТ 2.0, КОЛЛЕКЦИЯ, ГОСТИ И ТАБЛИЦА ЛИДЕРОВ
   * ==================================================================== */

  private flushTrophyToasts(): void {
    const trophies = this.pendingTrophyToasts.splice(0).filter((id) => !!TROPHY_BY_ID[id]);
    const achs = this.pendingAchToasts.splice(0);
    trophies.forEach((id, i) => {
      const t = TROPHY_BY_ID[id];
      if (!t) return;
      this.time.delayedCall(i * 1100, () => {
        if (!this.scene.isActive()) return;
        showToast(this, i18n('Новый трофей: «{0}» — +{1} монет!', [t.name, t.reward]), { icon: 'icon_trophy', color: 'gold', y: this.toastY(), duration: 2600 });
        audio.play('quest');
      });
    });
    achs.forEach((a, i) => {
      const def = ACHIEVEMENT_BY_ID[a.id];
      if (!def) return;
      this.time.delayedCall((trophies.length + i) * 1100, () => {
        if (!this.scene.isActive()) return;
        showToast(this, i18n('Достижение «{0}» — {1}! +{2} монет', [def.title, tierName(a.tier), a.reward]), { icon: 'icon_trophy', color: 'gold', y: this.toastY(), duration: 2600 });
        audio.play('quest');
      });
    });
  }

  /** v1.31: проверка ступеней достижений — новые награды копятся для тостов. */
  private collectAchievements(): void {
    const fresh = this.store.ensureAchievements();
    if (fresh.length) this.pendingAchToasts.push(...fresh);
  }

  /** v1.31: утешительный бонус за неполную неделю — показываем один раз. */
  private flushWeekConsolation(delay = 0): void {
    const c = this.store.takeWeekConsolation();
    if (!c) return;
    const text =
      c.item && c.count > 0
        ? i18n('Утешительный бонус за неделю {0}: +{1} монет и {2} бальзама', [c.week, c.coins, c.count])
        : i18n('Утешительный бонус за неделю {0}: +{1} монет', [c.week, c.coins]);
    this.time.delayedCall(delay, () => {
      if (!this.scene.isActive()) return;
      showToast(this, text, { icon: 'icon_gift', color: 'gold', y: 144, duration: 3200 });
      audio.play('coin');
    });
  }

  private openRenovation(tab: RenoTab = 'zones'): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.renoTab = tab;
    this.renoMsg = '';
    this.renoFresh = this.store.ensureCollection();
    if (this.renoFresh.length) audio.play('quest');
    this.collectAchievements();
    const w = 1100;
    const h = 680;
    this.renoTabBtns = [];
    this.modal.open({
      name: 'renovation',
      w,
      h,
      dismissible: true,
      onClose: () => {
        this.renoContent = null;
        this.renoNote = null;
        this.renoTabBtns = [];
        this.refreshTopBar();
        this.refreshHudBadges();
      },
      build: (content) => {
        addModalHeader(content, this, w, h, i18n('Ремонт и гости салона'));
        addCloseButton(content, this, w, h, () => this.modal.close());
        content.add(
          new UIButton(this, {
            x: -420,
            y: -h / 2 + 44,
            w: 200,
            h: 38,
            icon: 'icon_home',
            label: i18n('Обустройство'),
            color: 'cream',
            fontSize: 15,
            radius: 19,
            onClick: () => {
              this.modal.closeSilent();
              this.openDecorModal('place');
            },
          }),
        );
        const tabs: Array<[RenoTab, string]> = [
          ['zones', i18n('Ремонт зон')],
          ['styles', i18n('Стили')],
          ['collection', i18n('Коллекция')],
          ['social', i18n('Гости и рейтинг')],
          ['items', i18n('Лавка')],
        ];
        tabs.forEach(([id, label], i) => {
          const btn = new UIButton(this, {
            x: -436 + i * 218,
            y: -h / 2 + 104,
            w: 206,
            h: 42,
            label,
            color: 'cream',
            fontSize: 18,
            radius: 21,
            silent: true,
            onClick: () => {
              if (this.renoTab === id) return;
              this.renoTab = id;
              this.renoMsg = '';
              audio.play('click');
              this.refreshRenoTabs();
              this.buildRenoTab();
            },
          });
          this.renoTabBtns.push({ id, btn });
          content.add(btn);
        });
        this.renoContent = this.add.container(0, 0);
        content.add(this.renoContent);
        this.renoNote = addText(this, 0, h / 2 - 30, '', 17, '#B0791E').setOrigin(0.5);
        content.add(this.renoNote);
        this.refreshRenoTabs();
        this.buildRenoTab();
        this.modal.primaryAction = () => this.modal.close();
      },
    });
  }

  private refreshRenoTabs(): void {
    this.renoTabBtns.forEach(({ id, btn }) => btn.setSelected(id === this.renoTab));
  }

  private buildRenoTab(): void {
    const c = this.renoContent;
    if (!c) return;
    c.removeAll(true);
    if (this.renoNote) {
      let msg = this.renoMsg;
      if (this.renoFresh.length) {
        msg = this.renoFresh
          .map((id) => {
            const t = TROPHY_BY_ID[id];
            return t ? i18n('Новый трофей: «{0}» — +{1} монет!', [t.name, t.reward]) : '';
          })
          .filter(Boolean)
          .join('   ');
      }
      this.renoNote.setText(msg);
    }
    this.renoFresh = [];
    switch (this.renoTab) {
      case 'zones':
        this.buildRenoZonesTab(c);
        break;
      case 'styles':
        this.buildRenoStylesTab(c);
        break;
      case 'collection':
        this.buildRenoCollectionTab(c);
        break;
      case 'social':
        this.buildRenoSocialTab(c);
        break;
      case 'items':
        this.buildRenoItemsTab(c);
        break;
    }
  }

  private drawAvatar(c: Phaser.GameObjects.Container, x: number, y: number, r: number, color: string, accent: string, letter: string): void {
    const g = this.add.graphics();
    g.fillStyle(0x6b3f52, 0.14);
    g.fillCircle(x, y + 2, r);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(color).color, 1);
    g.fillCircle(x, y, r);
    g.lineStyle(3, Phaser.Display.Color.HexStringToColor(accent).color, 1);
    g.strokeCircle(x, y, r - 1.5);
    c.add(g);
    c.add(addText(this, x, y, letter, Math.round(r * 0.95), '#6B4A42').setOrigin(0.5));
  }

  private buildRenoZonesTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    const cardW = 500;
    const cardH = 150;
    ZONES.forEach((z, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = -516 + col * 526;
      const y = -200 + row * 164;
      addCard(c, this, x, y, cardW, cardH, { fill: 0xffffff, fillAlpha: 0.82 });
      // иконка зоны
      const ig = this.add.graphics();
      ig.fillStyle(0xfff1e6, 1);
      ig.fillCircle(x + 44, y + 46, 28);
      ig.lineStyle(3, 0xf2cdb9, 1);
      ig.strokeCircle(x + 44, y + 46, 28);
      c.add(ig);
      c.add(this.add.image(x + 44, y + 46, z.icon).setDisplaySize(30, 30));
      c.add(addText(this, x + 84, y + 26, z.name, 21, COLORS.brown).setOrigin(0, 0.5));

      // уровни-пипсы
      const lvl = d.reno[z.id] ?? 0;
      const pg = this.add.graphics();
      for (let k = 0; k < z.levels.length; k++) {
        const px = x + 92 + k * 24;
        const py = y + 54;
        pg.fillStyle(k < lvl ? 0x63c79c : 0xefe2d9, 1);
        pg.fillCircle(px, py, 7.5);
        pg.lineStyle(2, k < lvl ? 0xffffff : 0xd9c7bb, 1);
        pg.strokeCircle(px, py, 7.5);
      }
      c.add(pg);
      for (let k = 0; k < lvl; k++) c.add(this.add.image(x + 92 + k * 24, y + 54, 'icon_check').setDisplaySize(11, 11));
      c.add(addText(this, x + 180, y + 54, `${lvl} / ${z.levels.length}`, 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));

      if (lvl >= z.levels.length) {
        c.add(addText(this, x + 22, y + 86, i18n('Зона отремонтирована!'), 16, '#3E9F7C').setOrigin(0, 0.5));
        c.add(
          addText(this, x + 22, y + 110, z.levels.map((l) => l.name).join(' · '), 14, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: cardW - 240 } }).setOrigin(0, 0),
        );
        const done = new UIButton(this, { x: x + cardW - 112, y: y + 78, w: 190, h: 48, icon: 'icon_check', label: i18n('Готово'), color: 'gold', fontSize: 19, radius: 24, onClick: () => undefined });
        done.setEnabled(false);
        c.add(done);
      } else {
        const next = z.levels[lvl];
        const chk = this.store.canRenovate(z.id);
        // подпись не залезает под кнопку покупки: короткий префикс и перенос по ширине
        c.add(addText(this, x + 22, y + 86, i18n('Дальше: {0}', [next.name]), 16.5, COLORS.brown, { wordWrap: { width: cardW - 238 }, lineSpacing: -1 }).setOrigin(0, 0.5));
        c.add(addText(this, x + 22, y + 110, next.desc, 14, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: cardW - 238 }, lineSpacing: 1 }).setOrigin(0, 0));
        let label = String(next.cost);
        let icon = 'icon_coin';
        let color: 'mint' | 'cream' = chk.ok ? 'mint' : 'cream';
        if (chk.reason === 'level') {
          label = i18n('С {0} ур.', [z.reqLevel]);
          icon = '';
          color = 'cream';
        }
        const btn = new UIButton(this, {
          x: x + cardW - 112,
          y: y + 74,
          w: 190,
          h: 50,
          icon: icon || undefined,
          label,
          color,
          fontSize: 20,
          radius: 25,
          onClick: () => this.doRenovation(z.id),
        });
        if (!chk.ok) btn.setEnabled(false);
        c.add(btn);
      }
    });
  }

  private buildRenoStylesTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    const cardW = 320;
    // карточка выше: описание стиля (до трёх строк) помещается над кнопкой без наложения
    const cardH = 236;
    const pos: Array<[number, number]> = [];
    for (let i = 0; i < STYLES.length; i++) {
      if (i < 3) pos.push([-500 + i * 340, -196]);
      else pos.push([STYLES.length === 5 ? -330 + (i - 3) * 340 : -500 + (i - 3) * 340, 50]);
    }
    STYLES.forEach((s, i) => {
      const [x, y] = pos[i];
      addCard(c, this, x, y, cardW, cardH, { fill: 0xffffff, fillAlpha: 0.85 });
      // образец палитры
      const g = this.add.graphics();
      const c0 = Phaser.Display.Color.HexStringToColor(s.swatch[0]).color;
      const c1 = Phaser.Display.Color.HexStringToColor(s.swatch[1]).color;
      const c2 = Phaser.Display.Color.HexStringToColor(s.swatch[2]).color;
      g.fillStyle(c0, 1);
      g.fillRoundedRect(x + 18, y + 16, cardW - 36, 56, 14);
      g.fillStyle(c1, 1);
      for (let k = 0; k < 5; k++) g.fillCircle(x + 44 + k * 52, y + 44, 6.5);
      g.lineStyle(3, 0xf0d5c6, 1);
      g.strokeRoundedRect(x + 18, y + 16, cardW - 36, 56, 14);
      g.fillStyle(c2, 1);
      g.fillRoundedRect(x + 18, y + 78, (cardW - 36) * 0.56, 14, 7);
      g.fillStyle(c1, 1);
      g.fillRoundedRect(x + 18 + (cardW - 36) * 0.56 + 10, y + 78, (cardW - 36) * 0.44 - 10, 14, 7);
      c.add(g);
      c.add(addText(this, x + cardW / 2, y + 110, s.name, 20, COLORS.brown).setOrigin(0.5));
      c.add(
        addText(this, x + cardW / 2, y + 130, s.desc, 12.5, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: cardW - 36 }, lineSpacing: 1 }).setOrigin(0.5, 0),
      );
      const owned = d.stylesOwned.includes(s.id);
      const active = d.style === s.id;
      if (active) {
        const btn = new UIButton(this, { x: x + cardW / 2, y: y + cardH - 32, w: 210, h: 40, icon: 'icon_check', label: i18n('Выбран'), color: 'gold', fontSize: 18, radius: 20, onClick: () => undefined });
        btn.setEnabled(false);
        c.add(btn);
      } else if (owned) {
        c.add(new UIButton(this, { x: x + cardW / 2, y: y + cardH - 32, w: 210, h: 40, label: i18n('Выбрать'), color: 'mint', fontSize: 18, radius: 20, onClick: () => this.doStyleSelect(s.id) }));
      } else {
        const chk = this.store.canBuyStyle(s.id);
        let label = String(s.cost);
        let icon: string | undefined = 'icon_coin';
        if (chk.reason === 'level') {
          label = i18n('С {0} ур.', [s.reqLevel]);
          icon = undefined;
        }
        const btn = new UIButton(this, {
          x: x + cardW / 2,
          y: y + cardH - 32,
          w: 210,
          h: 40,
          icon,
          label,
          color: chk.ok ? 'mint' : 'cream',
          fontSize: 18,
          radius: 20,
          onClick: () => this.doStyleBuy(s.id),
        });
        if (!chk.ok) btn.setEnabled(false);
        c.add(btn);
      }
    });
  }

  private buildRenoCollectionTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    // «Книга знакомств»: сколько разных клиентов уже встретили — повод возвращаться за новыми
    c.add(
      addText(this, 0, -158, i18n('Книга знакомств: {0} клиентов, пород: {1} · каждая встреча с новым питомцем приносит +15 монет и приближает трофеи', [d.metClients.length, (d.metBreeds ?? []).length]), 15, '#7E68C8', {
        fontStyle: 'normal',
        align: 'center',
        wordWrap: { width: 1000 },
      }).setOrigin(0.5),
    );
    const cols = 5;
    const cardW = 200;
    const cardH = 148;
    TROPHIES.forEach((t, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = -514 + col * 206;
      const y = -134 + row * 152;
      const got = d.collection.includes(t.id);
      addCard(c, this, x, y, cardW, cardH, { fill: got ? 0xfff8e6 : 0xffffff, fillAlpha: 0.86 });
      c.add(this.add.image(x + cardW / 2, y + 26, got ? 'icon_trophy' : 'icon_lock').setDisplaySize(34, 34).setAlpha(got ? 1 : 0.45));
      c.add(addText(this, x + cardW / 2, y + 46, t.name, 14.5, got ? '#B0791E' : COLORS.brown, { align: 'center', wordWrap: { width: cardW - 18 } }).setOrigin(0.5, 0));
      c.add(
        addText(this, x + cardW / 2, y + 70, t.desc, 11, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: cardW - 20 }, lineSpacing: 0 }).setOrigin(0.5, 0),
      );
      const p = t.progress(d);
      const ratio = Math.min(1, p.value / p.target);
      const bg = this.add.graphics();
      bg.fillStyle(0xf3dcd2, 1);
      bg.fillRoundedRect(x + 20, y + cardH - 34, cardW - 40, 12, 6);
      if (ratio > 0.01) {
        bg.fillStyle(got ? 0xffc24a : 0xf27fa2, 1);
        bg.fillRoundedRect(x + 20, y + cardH - 34, Math.max(12, (cardW - 40) * ratio), 12, 6);
      }
      c.add(bg);
      c.add(addText(this, x + cardW / 2, y + cardH - 14, got ? i18n('Получено · +{0} монет', [t.reward]) : `${Math.min(p.value, p.target)} / ${p.target}`, 12.5, got ? '#3E9F7C' : COLORS.brownSoft).setOrigin(0.5));
    });
  }

  private buildRenoSocialTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    const visited = this.store.guestsVisitedToday();
    const leftX = -520;
    const colW = 500;
    // ---------- соседи по району: виртуальные салоны, в которые можно сходить в гости (v1.20 — честная подпись) ----------
    c.add(addText(this, leftX, -186, i18n('Соседи по району · день {0}', [d.day]), 21, COLORS.brown).setOrigin(0, 0.5));
    c.add(addText(this, leftX + colW, -186, i18n('виртуальные гости · подарки: {0} / {1}', [visited.length, GUESTS_PER_DAY]), 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    const guests = guestsForDay(d.day);
    guests.forEach((g, i) => {
      const y = -158 + i * 98;
      addCard(c, this, leftX, y, colW, 90, { fill: 0xffffff, fillAlpha: 0.82 });
      this.drawAvatar(c, leftX + 46, y + 45, 27, g.color, g.accent, g.name.charAt(0));
      c.add(addText(this, leftX + 86, y + 20, g.name, 19, COLORS.brown).setOrigin(0, 0.5));
      c.add(addText(this, leftX + 86, y + 42, i18n('{0} · питомец {1}', [g.salon, g.pet]), 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      c.add(addText(this, leftX + 86, y + 66, g.note, 13, '#9A7C6A', { fontStyle: 'normal', wordWrap: { width: colW - 250 } }).setOrigin(0, 0.5));
      const wasVisited = visited.includes(g.id);
      const btn = new UIButton(this, {
        x: leftX + colW - 86,
        y: y + 45,
        w: 140,
        h: 44,
        icon: wasVisited ? 'icon_check' : 'icon_home',
        label: wasVisited ? i18n('В гостях') : i18n('В гости'),
        color: wasVisited ? 'cream' : 'mint',
        fontSize: 17,
        radius: 22,
        onClick: () => void this.openGuestSalon(g),
      });
      c.add(btn);
    });

    // ---------- интерес клиентов и событие дня (v1.12): компактная лента под колонками ----------
    const tier = interestTier(d.interest);
    const by = 246;
    addCard(c, this, leftX, by, colW * 2 + 32, 54, { fill: 0xfff8f6, fillAlpha: 0.9, border: 0xf3c9d6, radius: 16 });
    c.add(addText(this, leftX + 16, by + 16, i18n('Интерес клиентов: {0}/100 · {1}', [Math.round(d.interest), tier.label]), 14, '#B6547C', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    const barX = leftX + 366;
    const barW = 150;
    const ib = this.add.graphics();
    ib.fillStyle(0xf3dcd2, 1);
    ib.fillRoundedRect(barX, by + 10, barW, 13, 6.5);
    if (d.interest > 0) {
      ib.fillStyle(0xf27fa2, 1);
      ib.fillRoundedRect(barX, by + 10, Math.max(13, (barW * Math.min(100, d.interest)) / 100), 13, 6.5);
    }
    ib.lineStyle(1.8, 0xe6c5b8, 1);
    ib.strokeRoundedRect(barX, by + 10, barW, 13, 6.5);
    c.add(ib);
    c.add(addText(this, leftX + 16, by + 38, tier.hint, 11, '#3E7C63', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    const evSocial = this.dayEvent();
    const evX = leftX + 542;
    c.add(this.add.image(evX + 14, by + 27, evSocial.icon).setDisplaySize(22, 22));
    c.add(addText(this, evX + 34, by + 17, i18n('Событие дня: «{0}»', [evSocial.name]), 13.5, evSocial.fg, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    c.add(addText(this, evX + 34, by + 37, evSocial.desc, 11.5, '#7A5A4A', { fontStyle: 'normal' }).setOrigin(0, 0.5));

    // ---------- таблица лидеров ----------
    const rx = 16;
    const rw = 500;
    c.add(addText(this, rx, -186, i18n('Лучшие салоны района · неделя'), 21, COLORS.brown).setOrigin(0, 0.5));
    c.add(addText(this, rx + rw, -186, i18n('виртуальные соперники · счёт — лучшая выручка за день'), 13, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    const rows = buildLeaderboard(d.day, d.stats.bestDayCoins, d.level);
    rows.forEach((r, i) => {
      const y = -154 + i * 44;
      addCard(c, this, rx, y, rw, 40, {
        fill: r.me ? 0xfff3d0 : 0xffffff,
        fillAlpha: r.me ? 0.95 : 0.8,
        border: r.me ? 0xf0c060 : 0xf0d5c6,
        radius: 14,
      });
      c.add(addText(this, rx + 24, y + 20, String(i + 1), 18, i === 0 ? '#D9982E' : COLORS.brownSoft).setOrigin(0.5));
      this.drawAvatar(c, rx + 58, y + 20, 14, r.color, r.accent, r.name.charAt(0));
      c.add(addText(this, rx + 82, y + 12, r.me ? i18n('Вы') : r.name, 16, COLORS.brown).setOrigin(0, 0.5));
      c.add(addText(this, rx + 82, y + 29, r.salon, 12, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      c.add(this.add.image(rx + rw - 74, y + 20, 'icon_coin').setDisplaySize(20, 20));
      c.add(addText(this, rx + rw - 18, y + 20, String(r.score), 18, r.me ? '#B0791E' : '#7A5220').setOrigin(1, 0.5));
    });
  }

  /**
   * Вкладка «Лавка»: витрина расходуемых товаров (средства ухода, лакомства, игрушки, украшения),
   * покупка за монеты и подарочный набор за просмотр рекламы (1 раз в день).
   */
  private buildRenoItemsTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    // шапка: кошелёк слева, подарочный набор за рекламу справа.
    // Строка шапки опущена ниже вкладок и подобрана так, чтобы кнопка рекламы не наезжала на них.
    const headY = -181;
    c.add(this.add.image(-514, headY, 'icon_coin').setDisplaySize(26, 26));
    c.add(addText(this, -494, headY, `${d.coins}`, 21, '#7A5220').setOrigin(0, 0.5));
    c.add(
      addText(this, -424, headY, i18n('Лавка мелочей: выбери уход, угости питомца и укрась его в финале'), 14, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: 560 },
        lineSpacing: 0,
      }).setOrigin(0, 0.5),
    );

    const bundleAvail = this.store.adBundleAvailable();
    const adBtn = this.hooks.adsAvailable ? new UIButton(this, {
      x: 370,
      y: headY,
      w: 330,
      h: 36,
      icon: 'icon_ad',
      label: bundleAvail ? i18n('Подарочный набор за рекламу (1/день)') : i18n('Набор на сегодня получен'),
      color: bundleAvail ? 'gold' : 'cream',
      fontSize: 14,
      radius: 18,
      onClick: () => {
        if (!this.store.adBundleAvailable()) return;
        void this.watchRewarded(AD_PLACEMENTS.itemBundle, () => {
          const got = this.store.grantAdBundle();
          if (got) {
            audio.play('quest');
            this.renoMsg = i18n('Набор получен: {0}', [got.map((id) => ITEM_BY_ID[id].name).join(', ')]);
            this.refreshTopBar();
            this.buildRenoTab();
          }
        });
      },
    }) : null;
    if (adBtn) {
      if (!bundleAvail) adBtn.setEnabled(false);
      c.add(adBtn);
    }

    // витрина: 5 колонок × 3 ряда. Карточка выше (146), а тексты внутри неё
    // укладываются по фактической высоте: название → эффект → кнопка покупки внизу.
    const cols = 5;
    const cardW = 200;
    const cardH = 146;
    SHOP_ORDER.forEach((id, i) => {
      const def = ITEM_BY_ID[id];
      if (!def) return;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = -512 + col * 206;
      const y = -152 + row * 150;
      const cx = x + cardW / 2;
      const have = this.store.itemCount(id);
      const chk = this.store.canBuyItem(id);
      addCard(c, this, x, y, cardW, cardH, { fill: have > 0 ? 0xfffdf9 : 0xffffff, fillAlpha: 0.86, border: chk.ok ? 0xa7e0cb : 0xf0d5c6, radius: 18 });
      c.add(this.add.image(cx, y + 21, def.icon).setDisplaySize(30, 30));
      const nameT = addText(this, cx, y + 38, def.name, 13, COLORS.brown, { align: 'center', wordWrap: { width: cardW - 20 }, lineSpacing: 0 }).setOrigin(0.5, 0);
      c.add(nameT);
      const effT = addText(this, cx, y + 38 + nameT.height + 2, itemEffectText(def), 10.5, '#3E9F7C', {
        fontStyle: 'normal',
        align: 'center',
        wordWrap: { width: cardW - 20 },
        lineSpacing: 0,
      }).setOrigin(0.5, 0);
      c.add(effT);
      // наличие — компактной плашкой «×N» в правом верхнем углу карточки (не мешает описанию и кнопке)
      if (have > 0) {
        const bw = 28 + String(Math.min(have, 99)).length * 8;
        const bg = this.add.graphics();
        bg.fillStyle(0xdff5eb, 0.97);
        bg.fillRoundedRect(x + cardW - bw - 6, y + 6, bw, 18, 9);
        bg.lineStyle(1.8, 0x63c79c, 0.9);
        bg.strokeRoundedRect(x + cardW - bw - 6, y + 6, bw, 18, 9);
        c.add(bg);
        c.add(addText(this, x + cardW - 6 - bw / 2, y + 15, `×${have}`, 11, '#2F7D62', { fontStyle: 'bold' }).setOrigin(0.5));
      }
      let label = i18n('Купить · {0}', [def.price]);
      let enabled = chk.ok;
      if (chk.reason === 'level') label = i18n('С {0} ур.', [chk.reqLevel]);
      else if (chk.reason === 'coins') label = i18n('Нужно {0}', [def.price]);
      const btn = new UIButton(this, {
        x: cx,
        y: y + cardH - 19,
        w: 170,
        h: 28,
        label,
        color: chk.ok ? 'mint' : 'cream',
        fontSize: 13.5,
        radius: 14,
        onClick: () => {
          if (!this.store.buyItem(id)) {
            audio.play('error');
            return;
          }
          audio.play('upgrade');
          this.renoMsg = i18n('Куплено: {0} — в запасе {1}', [def.name, this.store.itemCount(id)]);
          this.refreshTopBar();
          this.buildRenoTab();
        },
      });
      if (!enabled) btn.setEnabled(false);
      c.add(btn);
    });
  }

  /* ======================================================================
   *  ОБУСТРОЙСТВО САЛОНА: мебель, расстановка, расширение, сотрудники
   * ==================================================================== */

  /** Перерисовывает расставленную мебель в зале поверх фона. */
  private refreshDecorations(): void {
    for (const img of this.decorImgs) img.destroy();
    this.decorImgs = [];
    if (!this.scene.isActive()) return;
    for (const [slotId, itemId] of Object.entries(this.store.data.decor.placed)) {
      const slot = DECOR_SLOT_BY_ID[slotId];
      const item = DECOR_BY_ID[itemId];
      if (!slot || !item) continue;
      const key = `decor_${item.id}`;
      if (!this.textures.exists(key)) continue;
      const img = this.add.image(slot.x, slot.y, key).setOrigin(0.5, item.anchorY).setDisplaySize(item.w, item.h).setDepth(slot.depth);
      this.decorImgs.push(img);
    }
  }

  /** «Обустройство салона»: сначала догружаем текстуры мебели (v1.22 — только по требованию), затем открываем окно. */
  private openDecorModal(tab: DecorTab = 'place'): void {
    if (this.modal.isOpen) return;
    if (decorTexturesReady(this)) {
      this.openDecorModalNow(tab);
      return;
    }
    this.stopWorkLoop();
    audio.stopAllLoops();
    void ensureDecorTextures(this).then(() => {
      if (!this.scene.isActive() || this.modal.isOpen) return;
      this.openDecorModalNow(tab);
    });
  }

  private openDecorModalNow(tab: DecorTab = 'place'): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.decorTab = tab;
    this.decorMsg = '';
    this.decorSelected = null;
    this.decorView = { zoom: 1, cx: 640, cy: 360 };
    const w = 1120;
    const h = 700;
    this.decorTabBtns = [];
    this.modal.open({
      name: 'decor',
      w,
      h,
      dismissible: false,
      onClose: () => {
        this.decorContent = null;
        this.decorNote = null;
        this.decorTabBtns = [];
        this.decorSelected = null;
        this.decorPvRoot = null;
        this.decorPvMarkers = [];
        this.decorZoomText = null;
        this.decorBtnIn = null;
        this.decorBtnOut = null;
        this.decorDrag = null;
        this.decorPinch = null;
        if (this.decorViewTween) {
          this.decorViewTween.stop();
          this.decorViewTween = null;
        }
        // панель ещё доигрывает анимацию закрытия: маску и текстуру фона снимаем только
        // после её уничтожения (afterClose), иначе кадр закрытия рисует уже удалённую текстуру
        const mask = this.decorMaskG;
        const bgKey = this.decorPvBgKey;
        this.decorMaskG = null;
        this.decorPvBgKey = '';
        this.decorPendingCleanup = () => {
          if (mask) mask.destroy();
          if (bgKey && this.textures.exists(bgKey)) this.textures.remove(bgKey);
        };
        this.refreshTopBar();
        this.refreshHudBadges();
      },
      afterClose: () => {
        const f = this.decorPendingCleanup;
        this.decorPendingCleanup = null;
        f?.();
      },
      build: (content) => {
        addModalHeader(content, this, w, h, i18n('Обустройство салона'), i18n('Покупайте мебель, расставляйте её по местам и расширяйте зал'));
        addCloseButton(content, this, w, h, () => this.modal.close());
        const tabs: Array<[DecorTab, string]> = [
          ['place', i18n('Обстановка')],
          ['shop', i18n('Мебель')],
          ['space', i18n('Расширение и штат')],
        ];
        tabs.forEach(([id, label], i) => {
          const btn = new UIButton(this, {
            x: -330 + i * 330,
            y: -h / 2 + 132,
            w: 310,
            h: 42,
            label,
            color: 'cream',
            fontSize: 18,
            radius: 21,
            silent: true,
            onClick: () => {
              if (this.decorTab === id) return;
              this.decorTab = id;
              this.decorMsg = '';
              // при возврате в «Обстановку» показываем весь зал целиком
              if (id === 'place') this.decorView = { zoom: 1, cx: 640, cy: 360 };
              else this.decorSelected = null;
              audio.play('click');
              this.refreshDecorTabs();
              this.buildDecorTab();
            },
          });
          this.decorTabBtns.push({ id, btn });
          content.add(btn);
        });
        this.decorContent = this.add.container(0, 0);
        content.add(this.decorContent);
        this.decorNote = addText(this, 0, h / 2 - 30, '', 17, '#B0791E').setOrigin(0.5);
        content.add(this.decorNote);
        this.refreshDecorTabs();
        this.buildDecorTab();
        this.modal.primaryAction = () => this.modal.close();
      },
    });
  }

  private refreshDecorTabs(): void {
    this.decorTabBtns.forEach(({ id, btn }) => btn.setSelected(id === this.decorTab));
  }

  private buildDecorTab(): void {
    const c = this.decorContent;
    if (!c) return;
    c.removeAll(true);
    this.decorPvRoot = null;
    this.decorPvMarkers = [];
    this.decorZoomText = null;
    this.decorBtnIn = null;
    this.decorBtnOut = null;
    this.decorDrag = null;
    // старое содержимое вкладки (вместе с маскированным контейнером) уже уничтожено removeAll
    this.disposeDecorMask(0);
    this.decorPinch = null;
    if (this.decorViewTween) {
      this.decorViewTween.stop();
      this.decorViewTween = null;
    }
    if (this.decorNote) this.decorNote.setText(this.decorMsg);
    this.decorMsg = '';
    if (this.decorTab === 'place') this.buildDecorPlaceTab(c);
    else if (this.decorTab === 'shop') this.buildDecorShopTab(c);
    else this.buildDecorSpaceTab(c);
  }

  /* ------------------------- Вьюпорт «Обстановки»: панорама и масштаб ------------------------- */

  /** Уничтожает графику маски превью; с задержкой — чтобы не оборвать закрывающуюся панель. */
  private disposeDecorMask(delayMs = 0): void {
    const m = this.decorMaskG;
    this.decorMaskG = null;
    if (!m) return;
    if (delayMs > 0) this.time.delayedCall(delayMs, () => m.destroy());
    else m.destroy();
  }

  /**
   * Убирает текстуру фона превью (общий кэш ключа фона). С задержкой — когда закрывающаяся
   * панель ещё доигрывает анимацию и картинка фона всё ещё участвует в отрисовке.
   */
  private dropDecorPvBg(delayMs = 0): void {
    const k = this.decorPvBgKey;
    this.decorPvBgKey = '';
    if (!k) return;
    const remove = (): void => {
      if (this.textures.exists(k)) this.textures.remove(k);
    };
    if (delayMs > 0) this.time.delayedCall(delayMs, remove);
    else remove();
  }

  /** Точка указателя в координатах окна «Обустройство» (центр окна — 0,0) с учётом камеры салона. */
  private pointerInModal(p: Phaser.Input.Pointer): { x: number; y: number } | null {
    if (!this.modal.isOpen) return null;
    p.updateWorldPoint(this.cameras.main);
    return { x: (p.worldX - this.camCX) * this.camZ, y: (p.worldY - this.camCY) * this.camZ };
  }

  private inPreview(lx: number, ly: number): boolean {
    return lx >= PV_X0 && lx <= PV_X0 + PV_W && ly >= PV_Y0 && ly <= PV_Y0 + PV_H;
  }

  /**
   * Минимальный масштаб превью: 1 — весь базовый зал; после расширения можно отдалиться,
   * чтобы охватить взглядом расширенный салон (но без пустых полей за краями мира).
   */
  private pvZoomMin(): number {
    const w = this.camWorldRect();
    return Math.min(PV_ZOOM_MIN, Math.max(1280 / (w.right - w.left), 720 / (w.bottom - w.top)));
  }

  /** Обзор всего доступного салона во вьюпорте «Обстановки». */
  private fitDecorView(smooth: boolean): void {
    const w = this.camWorldRect();
    // по центру расширенного салона; по вертикали — базовый зал (clampDecorView поправит при нехватке места)
    this.tweenDecorView({ zoom: this.pvZoomMin(), cx: (w.left + w.right) / 2, cy: 360 }, smooth ? 280 : 0);
  }

  /** Ограничивает обзор превью «миром» салона: за края зала не уезжаем. */
  private clampDecorView(): void {
    const v = this.decorView;
    v.zoom = Phaser.Math.Clamp(v.zoom, this.pvZoomMin(), PV_ZOOM_MAX);
    const w = this.camWorldRect();
    const halfW = 640 / v.zoom;
    const halfH = 360 / v.zoom;
    if (w.right - w.left <= halfW * 2) v.cx = (w.left + w.right) / 2;
    else v.cx = Phaser.Math.Clamp(v.cx, w.left + halfW, w.right - halfW);
    if (w.bottom - w.top <= halfH * 2) v.cy = (w.top + w.bottom) / 2;
    else v.cy = Phaser.Math.Clamp(v.cy, w.top + halfH, w.bottom - halfH);
  }

  /** Применяет масштаб/сдвиг вьюпорта к содержимому превью. */
  private applyDecorView(): void {
    const root = this.decorPvRoot;
    if (!root) return;
    const v = this.decorView;
    const sc = PV_FIT * v.zoom;
    root.setPosition(PV_X0 + PV_W / 2 - (v.cx - 640) * sc, PV_Y0 + PV_H / 2 - (v.cy - 360) * sc);
    root.setScale(sc);
    // маркеры мест живут поверх вьюпорта в постоянном размере (как кнопки на плане)
    const cx0 = PV_X0 + PV_W / 2;
    const cy0 = PV_Y0 + PV_H / 2;
    for (const m of this.decorPvMarkers) {
      const sx = cx0 + (m.slot.x - v.cx) * sc;
      const sy = cy0 + (m.slot.y - v.cy) * sc;
      m.c.setPosition(sx, sy);
      const inside = sx >= PV_X0 - 8 && sx <= PV_X0 + PV_W + 8 && sy >= PV_Y0 - 8 && sy <= PV_Y0 + PV_H + 8;
      m.c.setVisible(inside);
    }
    this.decorZoomText?.setText(`×${v.zoom.toFixed(1)}`);
    this.decorBtnIn?.setAlpha(v.zoom >= PV_ZOOM_MAX - 0.005 ? 0.4 : 1);
    this.decorBtnOut?.setAlpha(v.zoom <= this.pvZoomMin() + 0.005 ? 0.4 : 1);
  }

  /** Плавно/мгновенно переводит вьюпорт превью к { zoom, cx, cy }. */
  private tweenDecorView(target: { zoom: number; cx: number; cy: number }, dur: number): void {
    if (this.decorViewTween) {
      this.decorViewTween.stop();
      this.decorViewTween = null;
    }
    const apply = (z: number, cx: number, cy: number): void => {
      this.decorView.zoom = z;
      this.decorView.cx = cx;
      this.decorView.cy = cy;
      this.clampDecorView();
      this.applyDecorView();
    };
    if (dur <= 0) {
      apply(target.zoom, target.cx, target.cy);
      return;
    }
    const from = { ...this.decorView };
    const proxy = { t: 0 };
    this.decorViewTween = this.tweens.add({
      targets: proxy,
      t: 1,
      duration: dur,
      ease: 'Cubic.easeOut',
      onUpdate: () => {
        apply(
          Phaser.Math.Linear(from.zoom, target.zoom, proxy.t),
          Phaser.Math.Linear(from.cx, target.cx, proxy.t),
          Phaser.Math.Linear(from.cy, target.cy, proxy.t),
        );
      },
      onComplete: () => {
        this.decorViewTween = null;
        apply(target.zoom, target.cx, target.cy);
      },
    });
  }

  /** Масштаб превью к targetZ с сохранением точки (px, py) на месте (координаты окна). */
  private decorZoomAt(px: number, py: number, targetZ: number): void {
    const v = this.decorView;
    const zNew = Phaser.Math.Clamp(targetZ, this.pvZoomMin(), PV_ZOOM_MAX);
    if (Math.abs(zNew - v.zoom) < 0.001) return;
    const sc0 = PV_FIT * v.zoom;
    const rx = v.cx + (px - (PV_X0 + PV_W / 2)) / sc0;
    const ry = v.cy + (py - (PV_Y0 + PV_H / 2)) / sc0;
    const sc1 = PV_FIT * zNew;
    const nx = rx - (px - (PV_X0 + PV_W / 2)) / sc1;
    const ny = ry - (py - (PV_Y0 + PV_H / 2)) / sc1;
    this.tweenDecorView({ zoom: zNew, cx: nx, cy: ny }, 0);
  }

  /** Наводит вьюпорт превью на выбранное место с увеличением. */
  private focusDecorSlot(slot: DecorSlotDef): void {
    const z = Math.max(this.decorView.zoom, 1.9);
    const w = this.camWorldRect();
    const halfW = 640 / z;
    const halfH = 360 / z;
    const cx = w.right - w.left <= halfW * 2 ? (w.left + w.right) / 2 : Phaser.Math.Clamp(slot.x, w.left + halfW, w.right - halfW);
    const cy = w.bottom - w.top <= halfH * 2 ? (w.top + w.bottom) / 2 : Phaser.Math.Clamp(slot.y - 12, w.top + halfH, w.bottom - halfH);
    this.tweenDecorView({ zoom: z, cx, cy }, 300);
  }

  /** Жест щипка внутри превью «Обстановки» (вызывается каждый кадр из update). */
  private updateDecorGestures(): void {
    if (this.modal.name !== 'decor' || this.decorTab !== 'place' || !this.decorPvRoot) {
      this.decorPinch = null;
      return;
    }
    const p1 = this.input.pointer1;
    const p2 = this.input.pointer2;
    const two = !!p1 && !!p2 && p1.isDown && p2.isDown;
    if (!two) {
      this.decorPinch = null;
      return;
    }
    p1.updateWorldPoint(this.cameras.main);
    p2.updateWorldPoint(this.cameras.main);
    const ax = (p1.worldX - this.camCX) * this.camZ;
    const ay = (p1.worldY - this.camCY) * this.camZ;
    const bx = (p2.worldX - this.camCX) * this.camZ;
    const by = (p2.worldY - this.camCY) * this.camZ;
    if (!this.inPreview(ax, ay) || !this.inPreview(bx, by)) return;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const dist = Math.hypot(ax - bx, ay - by);
    if (this.decorPinch) {
      const v = this.decorView;
      const k = this.decorPinch.dist > 4 ? dist / this.decorPinch.dist : 1;
      const zOld = v.zoom;
      const zNew = Phaser.Math.Clamp(zOld * k, this.pvZoomMin(), PV_ZOOM_MAX);
      const sc0 = PV_FIT * zOld;
      const rx = v.cx + (mx - (PV_X0 + PV_W / 2)) / sc0 - (mx - this.decorPinch.mx) / sc0;
      const ry = v.cy + (my - (PV_Y0 + PV_H / 2)) / sc0 - (my - this.decorPinch.my) / sc0;
      const sc1 = PV_FIT * zNew;
      v.zoom = zNew;
      v.cx = rx - (mx - (PV_X0 + PV_W / 2)) / sc1;
      v.cy = ry - (my - (PV_Y0 + PV_H / 2)) / sc1;
      this.clampDecorView();
      this.applyDecorView();
    }
    this.decorPinch = { dist, mx, my };
    this.decorDrag = null;
  }

  /** Круглая кнопка управления вьюпортом (масштаб/обзор). */
  private pvRoundButton(
    parent: Phaser.GameObjects.Container,
    x: number,
    y: number,
    kind: 'in' | 'out' | 'fit',
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const b = this.add.container(x, y);
    const g = this.add.graphics();
    drawPanel(g, -16, -16, 32, 32, {
      radius: 16,
      fill: 0xfffdf9,
      fillAlpha: 0.96,
      border: 0xefc8b6,
      strokeWidth: 2.5,
      shadow: true,
      shadowAlpha: 0.16,
      highlight: false,
    });
    b.add(g);
    if (kind === 'fit') {
      b.add(this.add.image(0, 0, 'icon_fullscreen').setDisplaySize(18, 18).setTint(0x8a5a6a));
    } else {
      const l = this.add.graphics();
      l.lineStyle(3.5, 0x8a5a6a, 1);
      l.lineBetween(-6, 0, 6, 0);
      if (kind === 'in') l.lineBetween(0, -6, 0, 6);
      b.add(l);
    }
    b.setSize(32, 32);
    b.setInteractive(new Phaser.Geom.Rectangle(0, 0, 32, 32), Phaser.Geom.Rectangle.Contains);
    b.input!.cursor = 'pointer';
    b.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
    });
    b.on('pointerup', () => {
      if (this.modal.name !== 'decor') return;
      audio.play('click');
      onClick();
    });
    parent.add(b);
    return b;
  }

  /** Вкладка «Обстановка»: вьюпорт зала (панорама/масштаб) и выбор мебели по местам. */
  private buildDecorPlaceTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    this.decorPvRoot = null;
    this.decorPvMarkers = [];
    this.decorZoomText = null;
    this.decorBtnIn = null;
    this.decorBtnOut = null;

    // рамка вьюпорта
    addCard(c, this, PV_X0 - 6, PV_Y0 - 6, PV_W + 12, PV_H + 12, { fill: 0xfff4ea, fillAlpha: 0.9, radius: 18 });

    // зона перетаскивания (ниже маркеров в порядке ввода: маркеры лежат внутри pvRoot)
    const zone = this.add.zone(PV_X0 + PV_W / 2, PV_Y0 + PV_H / 2, PV_W, PV_H).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      if (this.modal.name !== 'decor') return;
      this.decorDrag = { id: p.id, lx: p.x, ly: p.y, moved: 0 };
    });
    c.add(zone);

    // содержимое вьюпорта: фон всего салона, расставленная мебель, маркеры мест
    const pvRoot = this.add.container(0, 0);
    this.decorPvRoot = pvRoot;
    c.add(pvRoot);

    const w = this.camWorldRect();
    const worldW = w.right - w.left;
    const worldH = w.bottom - w.top;
    const bgDef = salonBackgroundView({
      theme: this.theme,
      decor: d.upgrades.interior,
      reno: d.reno,
      style: d.style,
      view: w,
      px: 0.9,
    });
    const bgKey = `pv_${bgDef.key}`;
    if (this.decorPvBgKey && this.decorPvBgKey !== bgKey) this.dropDecorPvBg();
    this.decorPvBgKey = bgKey;
    if (this.textures.exists(bgKey)) {
      pvRoot.add(
        this.add
          .image((w.left + w.right) / 2 - 640, (w.top + w.bottom) / 2 - 360, bgKey)
          .setDisplaySize(worldW, worldH),
      );
    } else {
      // фон ещё растеризуется — покажем подложку и перерисуем вкладку, когда будет готово
      pvRoot.add(this.add.rectangle(0, 0, worldW, worldH, 0xfff0e2).setStrokeStyle(2, 0xf0d5c6));
      void addSvgTexture(this, bgKey, bgDef.svg).then(() => {
        if (this.scene.isActive() && this.modal.name === 'decor' && this.decorTab === 'place' && this.decorPvRoot && this.decorPvBgKey === bgKey) {
          this.buildDecorTab();
        } else if (this.decorPvBgKey !== bgKey && this.textures.exists(bgKey)) {
          // окно уже закрыто или вкладка сменилась — не копим неиспользуемую текстуру
          this.textures.remove(bgKey);
        }
      });
    }
    // расставленная мебель
    for (const [slotId, itemId] of Object.entries(d.decor.placed)) {
      const slot = DECOR_SLOT_BY_ID[slotId];
      const item = DECOR_BY_ID[itemId];
      if (!slot || !item) continue;
      const key = `decor_${item.id}`;
      if (!this.textures.exists(key)) continue;
      pvRoot.add(this.add.image(slot.x - 640, slot.y - 360, key).setOrigin(0.5, item.anchorY).setDisplaySize(item.w, item.h));
    }
    // тонкая рамка поверх краёв превью
    const frame = this.add.graphics();
    frame.lineStyle(3, 0xf0d5c6, 1);
    frame.strokeRoundedRect(PV_X0, PV_Y0, PV_W, PV_H, 14);
    c.add(frame);

    // наёмные сотрудники на своих рабочих местах (на плане видно, кто уже в команде)
    for (const e of EMPLOYEES) {
      const spot = EMPLOYEE_SPOTS[e.id];
      const key = `staff_${e.id}`;
      if (!spot || !d.employees.includes(e.id) || !this.textures.exists(key)) continue;
      pvRoot.add(
        this.add
          .image(spot.x - 640, spot.feetY - 360, key)
          .setOrigin(0.5, 1)
          .setDisplaySize(EQ_SIZE.staff.w * spot.scale, EQ_SIZE.staff.h * spot.scale)
          .setFlipX(true),
      );
    }
    // слой маркеров: поверх вьюпорта и рамки, не обрезается маской (клик — выбрать место и приблизить его)
    const mkRoot = this.add.container(0, 0);
    c.add(mkRoot);
    for (const slot of DECOR_SLOTS) {
      const unlocked = slot.reqSpace <= d.space;
      const placedId = d.decor.placed[slot.id];
      const mk = this.add.container(0, 0);
      const g = this.add.graphics();
      if (unlocked) {
        if (placedId) {
          g.fillStyle(0xffffff, 0.95);
          g.fillCircle(0, 0, 15);
          g.lineStyle(3, 0x7fd3a8, 1);
          g.strokeCircle(0, 0, 15);
        } else {
          g.fillStyle(0xfff9f2, 0.94);
          g.lineStyle(3, 0xe58aa8, 1);
          g.strokeCircle(0, 0, 14);
          g.lineBetween(-6, 0, 6, 0);
          g.lineBetween(0, -6, 0, 6);
        }
      } else {
        g.fillStyle(0xd9cfc9, 0.94);
        g.fillCircle(0, 0, 14);
        g.lineStyle(2.5, 0xb7a9a1, 1);
        g.strokeCircle(0, 0, 14);
      }
      if (this.decorSelected === slot.id) {
        g.lineStyle(4, 0xffc24a, 1);
        g.strokeCircle(0, 0, 19);
      }
      mk.add(g);
      if (!unlocked) mk.add(this.add.image(0, 0, 'icon_lock').setDisplaySize(16, 16).setAlpha(0.85));
      else if (placedId && DECOR_BY_ID[placedId]) mk.add(this.add.image(0, 0, DECOR_BY_ID[placedId].icon).setDisplaySize(22, 22));
      mk.setSize(42, 42);
      mk.setInteractive(new Phaser.Geom.Rectangle(0, 0, 42, 42), Phaser.Geom.Rectangle.Contains);
      mk.input!.cursor = 'pointer';
      mk.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
      });
      mk.on('pointerup', () => {
        if (this.modal.name !== 'decor' || this.decorTab !== 'place') return;
        audio.play('click');
        this.decorSelected = slot.id;
        this.decorMsg = '';
        this.buildDecorTab();
        this.focusDecorSlot(slot);
      });
      mkRoot.add(mk);
      this.decorPvMarkers.push({ slot, c: mk });
    }

    // маска вьюпорта: не даём увеличенному залу вылезти за рамку превью
    // (GeometryMask не учитывает трансформацию контейнеров, поэтому позицию/масштаб маски
    // синхронизируем вручную с «экранной подложкой» окна — см. syncDecorMask)
    this.decorMaskG?.destroy();
    // графика маски должна быть в списке отображения (иначе пайплайн рендера не инициализирован);
    // она лежит под фоном, поэтому сама по себе не видна — служит только трафаретом
    const maskG = this.add.graphics().setDepth(-50);
    maskG.fillStyle(0xffffff, 1);
    maskG.fillRect(640 + PV_X0, 360 + PV_Y0, PV_W, PV_H);
    this.decorMaskG = maskG;
    this.syncDecorMask();
    pvRoot.setMask(maskG.createGeometryMask());

    // индикатор масштаба и кнопки управления вьюпортом
    this.decorZoomText = addText(this, PV_X0 + 14, PV_Y0 + 22, `×${this.decorView.zoom.toFixed(1)}`, 13, COLORS.brown, {
      stroke: '#FFFFFF',
      strokeThickness: 4,
    }).setOrigin(0, 0.5);
    c.add(this.decorZoomText);
    const fitX = PV_X0 + PV_W - 26;
    const btnY = PV_Y0 + 24;
    const pvCenterX = PV_X0 + PV_W / 2;
    const pvCenterY = PV_Y0 + PV_H / 2;
    this.decorBtnOut = this.pvRoundButton(c, fitX - 76, btnY, 'out', () => this.decorZoomAt(pvCenterX, pvCenterY, this.decorView.zoom / 1.35));
    this.decorBtnIn = this.pvRoundButton(c, fitX - 38, btnY, 'in', () => this.decorZoomAt(pvCenterX, pvCenterY, this.decorView.zoom * 1.35));
    this.pvRoundButton(c, fitX, btnY, 'fit', () => this.fitDecorView(true));

    // подписи под превью
    const b = this.store.decorBonuses;
    const bits: string[] = [];
    if (b.calmDecay > 0) bits.push(i18n('−{0}% спад спокойствия', [Math.round(b.calmDecay * 100)]));
    if (b.tipPct > 0) bits.push(i18n('+{0}% чаевых', [Math.round(b.tipPct * 100)]));
    if (b.xpPct > 0) bits.push(i18n('+{0}% опыта', [Math.round(b.xpPct * 100)]));
    if (b.rep > 0) bits.push(i18n('+{0} репутации', [b.rep.toFixed(2)]));
    c.add(
      addText(this, PV_X0 + PV_W / 2, 258, i18n('Мебель в зале: {0} из {1} мест', [Object.keys(d.decor.placed).length, unlockedSlotCount(d.space)]), 15.5, COLORS.brown).setOrigin(0.5),
    );
    c.add(
      addText(this, PV_X0 + PV_W / 2, 278, bits.length ? i18n('Бонусы обстановки: {0}', [bits.join(' · ')]) : i18n('Нажмите на маркер места, чтобы выбрать мебель'), 13.5, bits.length ? '#3E9F7C' : COLORS.brownSoft, {
        fontStyle: 'normal',
      }).setOrigin(0.5),
    );
    c.add(
      addText(this, PV_X0 + PV_W / 2, 297, i18n('Перетаскивайте зал · масштаб — колесо, щипок или кнопки'), 11.5, COLORS.brownSoft, {
        fontStyle: 'normal',
      }).setOrigin(0.5),
    );

    // правая панель выбора предмета
    const px = DP_X;
    const py = DP_Y;
    const pw = DP_W;
    addCard(c, this, px, py, pw, DP_H, { fill: 0xffffff, fillAlpha: 0.9, radius: 20 });
    const slot = this.decorSelected ? DECOR_SLOT_BY_ID[this.decorSelected] : null;
    if (!slot) {
      c.add(addText(this, px + pw / 2, py + 28, i18n('Куда поставить мебель?'), 20, COLORS.brown).setOrigin(0.5));
      c.add(
        addText(this, px + pw / 2, py + 58, i18n('Нажмите на маркер на плане салона — откроются подходящие предметы из вашей коллекции.'), 13.5, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: pw - 40 },
        }).setOrigin(0.5, 0),
      );
      const placedList = Object.entries(d.decor.placed)
        .map(([sid, iid]) => `${DECOR_SLOT_BY_ID[sid]?.name ?? sid} — ${DECOR_BY_ID[iid]?.name ?? iid}`)
        .join('\n');
      c.add(
        addText(this, px + pw / 2, py + 124, placedList || i18n('Пока в зале пусто. Загляните во вкладку «Мебель»!'), 13.5, placedList ? COLORS.brown : '#B0791E', {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: pw - 34 },
          lineSpacing: 5,
        }).setOrigin(0.5, 0),
      );
    } else {
      c.add(addText(this, px + 16, py + 24, slot.name, 18, COLORS.brown).setOrigin(0, 0.5));
      c.add(addText(this, px + 16, py + 45, DECOR_KIND_LABEL[slot.kind], 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      const toggle = new UIButton(this, {
        x: px + pw - 52,
        y: py + 26,
        w: 72,
        h: 28,
        label: i18n('Назад'),
        color: 'cream',
        fontSize: 13,
        radius: 14,
        onClick: () => {
          this.decorSelected = null;
          this.buildDecorTab();
        },
      });
      c.add(toggle);
      const sep = this.add.graphics();
      sep.lineStyle(2, 0xf3e4da, 1);
      sep.lineBetween(px + 14, py + 64, px + pw - 14, py + 64);
      c.add(sep);
      if (slot.reqSpace > d.space) {
        const tier = SPACE_TIERS[slot.reqSpace];
        c.add(
          addText(this, px + pw / 2, py + 130, i18n('Место закрыто.\nНужно расширение «{0}» ({1} ур.).\nЗагляните во вкладку «Расширение и штат».', [tier.name, tier.reqLevel]), 15, '#B0791E', {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: pw - 40 },
            lineSpacing: 4,
          }).setOrigin(0.5, 0),
        );
      } else {
        const ownedKind = DECOR_ITEMS.filter((it) => it.kind === slot.kind && d.decor.owned.includes(it.id));
        const items = ownedKind.filter((it) => decorFitsSlot(slot, it));
        if (items.length === 0) {
          const tooWide = ownedKind.length > 0;
          c.add(
            addText(
              this,
              px + pw / 2,
              py + 120,
              tooWide
                ? i18n('Для этого узкого места предметы из коллекции широковаты.\nШирокая гирлянда помещается на «Стену под полкой слева/справа».')
                : i18n('Для этого места пока нет подходящей мебели.\nКупите её во вкладке «Мебель» — подойдёт: {0}.', [lc(DECOR_KIND_LABEL[slot.kind])]),
              14.5,
              '#B0791E',
              {
                fontStyle: 'normal',
                align: 'center',
                wordWrap: { width: pw - 40 },
                lineSpacing: 3,
              },
            ).setOrigin(0.5, 0),
          );
        }
        // сетка 2×3 крупных карточек предметов
        const cw = 150;
        const ch = 124;
        const x0 = px + (pw - (cw * 2 + 8)) / 2;
        items.slice(0, 6).forEach((it, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = x0 + col * (cw + 8);
          const y = py + 72 + row * 128;
          const here = d.decor.placed[slot.id] === it.id;
          const elsewhere = this.store.decorSlotOf(it.id);
          const cx = x + cw / 2;
          addCard(c, this, x, y, cw, ch, { fill: here ? 0xfff8e6 : 0xffffff, fillAlpha: 0.92, border: here ? 0xf0c060 : 0xf0d5c6, radius: 14 });
          c.add(this.add.image(cx, y + 24, it.icon).setDisplaySize(42, 42));
          const nameT = addText(this, cx, y + 48, it.name, 13, COLORS.brown, { align: 'center', wordWrap: { width: cw - 14 }, lineSpacing: -1 }).setOrigin(0.5, 0);
          if (nameT.height > 21) nameT.setFontSize(11.5);
          c.add(nameT);
          const effY = y + 48 + nameT.height + 1;
          const effT = addText(this, cx, effY, decorEffectText(it), 10.5, '#3E9F7C', { fontStyle: 'normal', align: 'center', wordWrap: { width: cw - 14 }, lineSpacing: -1 }).setOrigin(0.5, 0);
          if (effY + effT.height > y + 93) effT.setFontSize(9.5);
          c.add(effT);
          const label = here ? i18n('Убрать') : elsewhere ? i18n('Перенести') : i18n('Поставить');
          const btn = new UIButton(this, {
            x: cx,
            y: y + 110,
            w: cw - 22,
            h: 28,
            label,
            color: here ? 'cream' : 'mint',
            fontSize: 12.5,
            radius: 14,
            onClick: () => {
              const ok = this.store.placeDecor(slot.id, here ? null : it.id);
              if (!ok) {
                audio.play('error');
                return;
              }
              audio.play(here ? 'click' : 'upgrade');
              this.decorMsg = here ? i18n('Убрано: {0}', [it.name]) : i18n('{0} — на месте «{1}»', [it.name, slot.name]);
              this.refreshDecorations();
              this.refreshTopBar();
              this.buildDecorTab();
            },
          });
          c.add(btn);
        });
      }
    }

    // применяем текущий масштаб/сдвиг превью (сохраняется при перерисовке вкладки)
    this.clampDecorView();
    this.applyDecorView();
  }

  /** Вкладка «Мебель»: витрина предметов по наборам (обычные и праздничные). */
  private buildDecorShopTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    c.add(this.add.image(-508, -176, 'icon_coin').setDisplaySize(26, 26));
    c.add(addText(this, -488, -176, `${d.coins}`, 21, '#7A5220').setOrigin(0, 0.5));
    c.add(addText(this, -420, -176, i18n('· Купите мебель и расставьте её во вкладке «Обстановка»'), 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));

    const cols = 6;
    const cw = 166;
    const ch = 122;
    let y = -150;
    for (const pack of DECOR_PACK_ORDER) {
      const items = DECOR_ITEMS.filter((it) => it.pack === pack);
      if (!items.length) continue;
      if (y > -148) y += 12;
      c.add(addText(this, -516, y, DECOR_PACK_LABEL[pack], 16.5, pack === 'newyear' ? '#C2557A' : COLORS.brown).setOrigin(0, 0.5));
      y += 8;
      items.forEach((it, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = -516 + col * 172;
        const cy = y + row * 128;
        const cx = x + cw / 2;
        const owned = d.decor.owned.includes(it.id);
        const placed = this.store.decorSlotOf(it.id) !== null;
        const chk = this.store.canBuyDecor(it.id);
        addCard(c, this, x, cy, cw, ch, { fill: owned ? 0xfffdf9 : 0xffffff, fillAlpha: 0.86, border: chk.ok ? 0xa7e0cb : 0xf0d5c6, radius: 16 });
        c.add(this.add.image(cx, cy + 20, it.icon).setDisplaySize(34, 34));
        c.add(addText(this, cx, cy + 38, it.name, 12, COLORS.brown, { align: 'center', wordWrap: { width: cw - 12 }, lineSpacing: -1 }).setOrigin(0.5, 0));
        c.add(
          addText(this, cx, cy + 66, decorEffectText(it), 9.8, '#3E9F7C', { fontStyle: 'normal', align: 'center', wordWrap: { width: cw - 14 }, lineSpacing: -1 }).setOrigin(0.5, 0),
        );
        let label = owned ? (placed ? i18n('В обстановке') : i18n('Куплено')) : i18n('Купить · {0}', [it.price]);
        let enabled = chk.ok;
        if (!owned) {
          if (chk.reason === 'level') label = i18n('С {0} ур.', [chk.reqLevel]);
          else if (chk.reason === 'coins') label = i18n('Нужно {0}', [it.price]);
        }
        const btn = new UIButton(this, {
          x: cx,
          y: cy + 106,
          w: cw - 20,
          h: 26,
          label,
          color: chk.ok ? 'mint' : owned ? 'gold' : 'cream',
          fontSize: 12.5,
          radius: 13,
          onClick: () => {
            if (!this.store.buyDecor(it.id)) {
              audio.play('error');
              return;
            }
            audio.play('upgrade');
            this.store.addInterest(1);
            this.decorMsg = i18n('Куплено: {0}. Теперь его можно поставить во вкладке «Обстановка»', [it.name]);
            this.refreshTopBar();
            this.buildDecorTab();
          },
        });
        if (!enabled) btn.setEnabled(false);
        c.add(btn);
      });
      y += Math.ceil(items.length / cols) * 128 + 4;
    }
  }

  /** Вкладка «Расширение и штат»: покупка расширений зала и наём сотрудников (с 8 ур.). */
  private buildDecorSpaceTab(c: Phaser.GameObjects.Container): void {
    const d = this.store.data;
    const leftX = -520;
    const colW = 500;
    c.add(addText(this, leftX, -176, i18n('Пространство салона · мест для мебели: {0}', [unlockedSlotCount(d.space)]), 19, COLORS.brown).setOrigin(0, 0.5));
    SPACE_TIERS.forEach((t, i) => {
      // карточки выше и с большим шагом: описание (до 4 строк) не заходит под кнопку справа
      const y = -150 + i * 142;
      const owned = d.space >= t.tier;
      const isNext = d.space + 1 === t.tier;
      addCard(c, this, leftX, y, colW, 132, { fill: owned ? 0xf1fbf6 : 0xffffff, fillAlpha: 0.86, border: owned ? 0xa7e0cb : 0xf0d5c6, radius: 18 });
      c.add(addText(this, leftX + 20, y + 24, t.name, 19, COLORS.brown).setOrigin(0, 0.5));
      c.add(
        addText(this, leftX + 20, y + 46, `${t.workplaces} ${t.workplaces === 1 ? i18n('рабочее место') : i18n('рабочих места')}${i > 0 ? i18n(' · с {0} ур.', [t.reqLevel]) : ''}`, 13, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5),
      );
      c.add(
        addText(this, leftX + 20, y + 64, t.desc, 12.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: colW - 240 }, lineSpacing: 1 }).setOrigin(0, 0),
      );
      if (t.tier === 0) {
        c.add(addText(this, leftX + colW - 20, y + 98, owned ? i18n('Текущий зал') : '', 15, '#3E9F7C').setOrigin(1, 0.5));
      } else if (owned) {
        c.add(addText(this, leftX + colW - 20, y + 98, i18n('Расширено'), 16, '#3E9F7C').setOrigin(1, 0.5));
      } else {
        const chk = this.store.canBuySpace();
        let label = i18n('Расширить · {0}', [t.cost]);
        let enabled = false;
        if (!isNext) label = i18n('Сначала предыдущее');
        else if (chk.reason === 'level') label = i18n('С {0} ур.', [t.reqLevel]);
        else if (chk.reason === 'coins') label = i18n('Нужно {0}', [t.cost]);
        else enabled = true;
        const btn = new UIButton(this, {
          x: leftX + colW - 104,
          y: y + 96,
          w: 176,
          h: 34,
          icon: enabled ? 'icon_coin' : undefined,
          label,
          color: enabled ? 'mint' : 'cream',
          fontSize: 14,
          radius: 17,
          onClick: () => {
            if (!this.store.buySpace()) {
              audio.play('error');
              return;
            }
            audio.play('upgrade');
            this.store.addInterest(3);
            this.decorMsg = i18n('Зал расширен: «{0}»! Открыто мест для мебели: {1}', [t.name, unlockedSlotCount(this.store.data.space)]);
            this.refreshDecorations();
            this.onSpaceExpanded();
            this.refreshTopBar();
            this.refreshHudBadges();
            this.buildDecorTab();
          },
        });
        if (!enabled) btn.setEnabled(false);
        c.add(btn);
      }
    });

    // правая колонка: штат и пассивный доход
    const rx = leftX + colW + 22;
    const rw = 500;
    const cap = employeeCapacity(d.space);
    c.add(addText(this, rx, -176, i18n('Штат и пассивный доход · сотрудников: {0} / {1}', [d.employees.length, cap]), 19, COLORS.brown).setOrigin(0, 0.5));
    EMPLOYEES.forEach((e, i) => {
      // карточка выше; тексты ограничены по ширине левее кнопки найма (её левый край — rx + 339)
      const y = -146 + i * 118;
      const hired = d.employees.includes(e.id);
      const chk = this.store.canHireEmployee(e.id);
      addCard(c, this, rx, y, rw, 110, { fill: hired ? 0xf1fbf6 : 0xffffff, fillAlpha: 0.86, border: hired ? 0xa7e0cb : 0xf0d5c6, radius: 18 });
      this.drawAvatar(c, rx + 42, y + 55, 26, e.color, e.accent, e.letter);
      c.add(addText(this, rx + 80, y + 22, e.name, 18, COLORS.brown).setOrigin(0, 0.5));
      c.add(addText(this, rx + 80, y + 43, i18n('{0} · место №{1}', [e.role, e.workplace]), 12, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 250 } }).setOrigin(0, 0.5));
      c.add(addText(this, rx + 80, y + 64, employeeEffectText(e), 12, '#3E9F7C', { fontStyle: 'normal', wordWrap: { width: 250 }, lineSpacing: 0 }).setOrigin(0, 0));
      if (hired) {
        c.add(addText(this, rx + rw - 18, y + 55, i18n('Работает'), 16, '#3E9F7C').setOrigin(1, 0.5));
      } else {
        let label = i18n('Нанять · {0}', [e.hireCost]);
        if (chk.reason === 'level') label = i18n('С {0} ур.', [chk.reqLevel]);
        else if (chk.reason === 'space') label = i18n('Нужно место №{0}', [e.workplace]);
        else if (chk.reason === 'cap') label = i18n('Нет рабочих мест');
        else if (chk.reason === 'coins') label = i18n('Нужно {0}', [e.hireCost]);
        const btn = new UIButton(this, {
          x: rx + rw - 86,
          y: y + 55,
          w: 150,
          h: 40,
          icon: chk.ok ? 'icon_coin' : undefined,
          label,
          color: chk.ok ? 'gold' : 'cream',
          fontSize: 13.5,
          radius: 20,
          onClick: () => {
            if (!this.store.hireEmployee(e.id)) {
              audio.play('error');
              return;
            }
            audio.play('upgrade');
            this.store.addInterest(2);
            this.decorMsg = i18n('{0} — в команде! Пассивный доход: {1} монет/ч', [e.name, this.store.passiveRatePerHour()]);
            this.refreshEmployees();
            this.refreshTopBar();
            this.buildDecorTab();
          },
        });
        if (!chk.ok) btn.setEnabled(false);
        c.add(btn);
      }
    });
    // сводка дохода
    const sy = -146 + EMPLOYEES.length * 118;
    addCard(c, this, rx, sy, rw, 116, { fill: 0xfff8e6, fillAlpha: 0.9, border: 0xf0c060, radius: 18 });
    const rate = this.store.passiveRatePerHour();
    const staff = d.upgrades.staff;
    const empRate = this.store.employeeBonuses.rate;
    const mode247 = d.upgrades.mode247 > 0;
    c.add(addText(this, rx + 18, sy + 22, i18n('Пассивный доход: {0} монет/ч', [rate]), 18, '#B0791E').setOrigin(0, 0.5));
    c.add(
      addText(
        this,
        rx + 18,
        sy + 46,
        i18n('Помощник Таня: {0} в час · сотрудники: {1} в час{2}', [staff * 15, empRate, mode247 ? i18n(' · режим 24/7: +25 в час, ×1.25') : '']),
        12.5,
        COLORS.brownSoft,
        { fontStyle: 'normal', wordWrap: { width: rw - 36 }, lineSpacing: 1 },
      ).setOrigin(0, 0),
    );
    c.add(
      addText(this, rx + 18, sy + 84, i18n('Доход копится, пока вас нет в игре (до 2 часов, 24/7 — до 4 часов, помощница 3 ур. — ещё +1 ч). Рабочие места открываются расширением зала.'), 11.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: rw - 36 },
        lineSpacing: 1,
      }).setOrigin(0, 0),
    );
  }

  private doRenovation(zone: ZoneId): void {
    if (!this.store.buyRenovation(zone)) {
      audio.play('error');
      return;
    }
    audio.play('upgrade');
    const fresh = this.store.ensureCollection();
    if (fresh.length) {
      this.renoFresh.push(...fresh);
      audio.play('quest');
    }
    this.renoMsg = '';
    this.store.addInterest(1);
    void this.refreshBg(this.theme, false);
    this.refreshTopBar();
    this.refreshHudBadges();
    this.buildRenoTab();
  }

  private doStyleBuy(id: StyleId): void {
    if (!this.store.buyStyle(id)) {
      audio.play('error');
      return;
    }
    audio.play('upgrade');
    const fresh = this.store.ensureCollection();
    if (fresh.length) this.renoFresh.push(...fresh);
    this.renoMsg = i18n('Стиль «{0}» выбран!', [STYLES.find((s) => s.id === id)?.name ?? '']);
    this.store.addInterest(2);
    void this.refreshBg(this.theme, false);
    this.refreshTopBar();
    this.refreshHudBadges();
    this.buildRenoTab();
  }

  private doStyleSelect(id: StyleId): void {
    if (!this.store.setStyle(id)) return;
    audio.play('click');
    this.renoMsg = i18n('Стиль «{0}» выбран!', [STYLES.find((s) => s.id === id)?.name ?? '']);
    void this.refreshBg(this.theme, false);
    this.refreshTopBar();
    this.buildRenoTab();
  }

  /** Салон другого игрока (детерминированно из его id и дня): тема, стиль, ремонт, питомец. */
  private guestSalonSpec(g: GuestDef): { theme: ThemeId; style: StyleId; reno: Record<ZoneId, number>; decor: number; pet: PetId; level: number } {
    const hs = (n: number): number => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const seed = g.id.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) + this.store.data.day * 3;
    const themes: ThemeId[] = ['morning', 'day', 'evening'];
    const styles: StyleId[] = ['classic', 'mint', 'lavender', 'sunny', 'forest'];
    return {
      theme: themes[Math.floor(hs(seed) * themes.length) % themes.length],
      style: styles[Math.floor(hs(seed + 11) * styles.length) % styles.length],
      reno: {
        walls: Math.floor(hs(seed + 1) * 3) % 3,
        floor: Math.floor(hs(seed + 2) * 3) % 3,
        windows: Math.floor(hs(seed + 3) * 3) % 3,
        lighting: Math.floor(hs(seed + 4) * 3) % 3,
        lounge: Math.floor(hs(seed + 5) * 3) % 3,
      },
      decor: 1 + (Math.floor(hs(seed + 6) * 3) % 3),
      pet: ALL_PET_ORDER[Math.floor(hs(seed + 7) * ALL_PET_ORDER.length) % ALL_PET_ORDER.length],
      level: 2 + (Math.floor(hs(seed + 8) * 6) % 6),
    };
  }

  /** «Сходить в гости»: показываем салон другого игрока; раз в день — подарок-сувенир. */
  private async openGuestSalon(g: GuestDef): Promise<void> {
    if (this.modal.isOpen) this.modal.closeSilent();
    audio.play('open');
    const spec = this.guestSalonSpec(g);
    const def = salonBackgroundView({
      theme: spec.theme,
      decor: spec.decor,
      reno: spec.reno,
      style: spec.style,
      view: { left: 0, top: 0, right: 1280, bottom: 720 },
      px: 1,
    });
    await addSvgTexture(this, def.key, def.svg);
    if (!this.scene.isActive()) return;
    const w = 1100;
    const h = 680;
    this.modal.open({
      name: 'guestSalon',
      w,
      h,
      dismissible: true,
      onClose: () => {
        // текстуру убираем чуть позже, чтобы не мигала картинка во время анимации закрытия
        const key = def.key;
        window.setTimeout(() => {
          if (key && this.textures.exists(key)) this.textures.remove(key);
        }, 450);
        this.refreshTopBar();
        this.refreshHudBadges();
      },
      build: (content) => {
        // салон гостя
        const img = this.add.image(0, 14, def.key).setDisplaySize(1012, 569);
        content.add(img);
        // рамка-паспарту
        const frame = this.add.graphics();
        frame.lineStyle(5, 0xffffff, 0.95);
        frame.strokeRoundedRect(-510, 14 - 288, 1020, 576, 18);
        content.add(frame);
        // плашка с именем и сведениями
        const plate = this.add.graphics();
        drawPanel(plate, -490, -h / 2 + 22, 540, 62, { radius: 22, fill: 0xfff9f2, fillAlpha: 0.94 });
        content.add(plate);
        const av = this.add.container(0, 0);
        this.drawAvatar(av, -490 + 38, -h / 2 + 53, 22, g.color, g.accent, g.name.charAt(0));
        content.add(av);
        content.add(addText(this, -490 + 72, -h / 2 + 43, `${g.name} · ${g.salon}`, 21, COLORS.brown).setOrigin(0, 0.5));
        const renoSum = Object.values(spec.reno).reduce((a, b) => a + b, 0);
        content.add(
          addText(this, -490 + 72, -h / 2 + 68, i18n('Уровень {0} · питомец {1} · ремонт {2}/{3}', [spec.level, g.pet, renoSum, MAX_RENO]), 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5),
        );
        // вторая плашка — комментарий/записка гостя
        const note = this.add.graphics();
        drawPanel(note, 60, -h / 2 + 22, 430, 62, { radius: 22, fill: 0xfff9f2, fillAlpha: 0.9 });
        content.add(note);
        content.add(
          addText(this, 275, -h / 2 + 53, `«${g.note}»`, 15, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: 390 }, lineSpacing: 1 }).setOrigin(0.5),
        );

        // нижняя плашка-панель: подарок и закрытие
        const bar = this.add.graphics();
        drawPanel(bar, -320, h / 2 - 74, 640, 66, { radius: 26, fill: 0xfff9f2, fillAlpha: 0.95, shadow: false });
        content.add(bar);
        const noteTxt = addText(this, 0, h / 2 - 92, '', 17, '#2F7D62', { stroke: '#FFFFFF', strokeThickness: 5 }).setOrigin(0.5);
        content.add(noteTxt);
        const giftBtn = new UIButton(this, {
          x: -146,
          y: h / 2 - 41,
          w: 286,
          h: 48,
          icon: 'icon_coin',
          label: i18n('Подарок +{0}', [g.gift]),
          color: 'mint',
          fontSize: 19,
          radius: 24,
          onClick: () => {
            const ok = this.store.visitGuest(g.id, g.gift);
            if (!ok) {
              audio.play('error');
              giftBtn.setEnabled(false);
              giftBtn.setLabel(i18n('Подарок уже получен'));
              noteTxt.setText(visitedCount() >= GUESTS_PER_DAY ? i18n('На сегодня подарки закончились — заходите завтра!') : i18n('Вы уже заходили к этому гостю сегодня'));
              return;
            }
            audio.play('coin');
            giftBtn.setEnabled(false);
            giftBtn.setIconVisible(false);
            giftBtn.setLabel(i18n('Подарок получен!'));
            noteTxt.setText(i18n('Спасибо за визит! {0} дарит +{1} монет на новые идеи для салона.', [g.name, g.gift]));
            this.refreshTopBar();
            this.refreshHudBadges();
            const fresh = this.store.ensureCollection();
            if (fresh.length) this.renoFresh.push(...fresh);
          },
        });
        const visitedCount = (): number => this.store.guestsVisitedToday().length;
        const already = visitedCount() >= GUESTS_PER_DAY;
        if (already) {
          giftBtn.setEnabled(false);
          giftBtn.setLabel(i18n('Подарки на сегодня закончились'));
          giftBtn.setIconVisible(false);
        }
        content.add(giftBtn);
        content.add(
          new UIButton(this, {
            x: 176,
            y: h / 2 - 41,
            w: 190,
            h: 48,
            icon: 'icon_close',
            label: i18n('Назад'),
            color: 'cream',
            fontSize: 19,
            radius: 24,
            onClick: () => {
              this.modal.closeSilent();
              this.openRenovation('social');
            },
          }),
        );
        this.modal.primaryAction = () => {
          this.modal.closeSilent();
          this.openRenovation('social');
        };
      },
    });
  }

  /**
   * Окно покупки «Набора мастера» за голоса VK (VKWebAppShowOrderBox).
   * Открывается поверх окна улучшений (которое при этом закрывается), а после
   * покупки, отмены или закрытия окно «Улучшения» открывается заново.
   */
  private openKitModal(): void {
    const w = 620;
    const h = 480;
    this.modal.open({
      name: 'kit',
      w,
      h,
      dismissible: true,
      onClose: () => {
        if (this.scene.isActive() && !this.closing) this.openShop();
      },
      build: (content) => {
        addModalHeader(content, this, w, h, VK_KIT.name, i18n('Необязательный набор за голоса VK'));
        addCloseButton(content, this, w, h, () => this.modal.close());
        const rows: Array<[string, string]> = [
          ['icon_coin', i18n('+{0} монет', [VK_KIT.coins])],
          ...Object.entries(VK_KIT.items).map(([id, n]) => [ITEM_BY_ID[id]?.icon ?? 'icon_gift', `${ITEM_BY_ID[id]?.name ?? id} ×${n}`] as [string, string]),
        ];
        rows.forEach(([icon, label], i) => {
          const y = -h / 2 + 128 + i * 40;
          addCard(content, this, -w / 2 + 70, y - 18, w - 140, 36, { fill: 0xffffff, fillAlpha: 0.85, radius: 14 });
          content.add(this.add.image(-w / 2 + 98, y, icon).setDisplaySize(26, 26));
          content.add(addText(this, -w / 2 + 122, y, label, 17, COLORS.brown).setOrigin(0, 0.5));
        });
        content.add(
          addText(this, 0, h / 2 - 122, VK_KIT.note, 13, COLORS.brownSoft, {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: w - 90 },
            lineSpacing: 2,
          }).setOrigin(0.5),
        );
        const buy = (): void => {
          if (this.kitBusy) return;
          this.kitBusy = true;
          void this.hooks.purchaseItem(VK_KIT.id).then((res) => {
            this.kitBusy = false;
            if (!this.scene.isActive()) return;
            this.modal.closeSilent();
            if (res.ok) {
              const grant = this.store.grantKit(res.orderId || `vk-${Date.now()}`);
              if (grant) {
                audio.play('coin');
                showToast(this, i18n('Набор мастера получен: +{0} монет и товары!', [grant.coins]), { icon: 'icon_gift', color: 'gold', y: 92, duration: 2800 });
              } else {
                showToast(this, i18n('Этот заказ уже был получен ранее'), { icon: 'icon_check', y: 92 });
              }
              this.refreshTopBar();
              this.refreshHudBadges();
            } else if (res.reason === 'cancel') {
              showToast(this, i18n('Покупка отменена'), { icon: 'icon_info', y: 92 });
            } else {
              showToast(this, i18n('Покупка сейчас недоступна — попробуйте позже'), { icon: 'icon_warning', y: 92 });
            }
          });
        };
        content.add(
          new UIButton(this, {
            x: -116,
            y: h / 2 - 54,
            w: 200,
            h: 50,
            label: i18n('Отмена'),
            color: 'cream',
            fontSize: 19,
            onClick: () => this.modal.close(),
          }),
        );
        content.add(
          new UIButton(this, {
            x: 116,
            y: h / 2 - 54,
            w: 220,
            h: 50,
            icon: 'icon_coin',
            label: i18n('Купить'),
            color: 'gold',
            fontSize: 20,
            onClick: buy,
          }),
        );
        this.modal.primaryAction = null;
      },
    });
  }

  /* ======================================================================
   *  ПАУЗА И «КАК ИГРАТЬ»
   * ==================================================================== */

  private openPause(): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.hooks.gameplayStop();
    const w = 520;
    const h = 610;
    this.modal.open({
      name: 'pause',
      w,
      h,
      dismissible: true,
      onClose: () => {
        this.hooks.gameplayStart();
      },
      build: (content) => {
        addModalHeader(content, this, w, h, i18n('Пауза'));
        const y0 = -h / 2 + 112;
        const step = 64;
        content.add(
          new UIButton(this, {
            x: 0,
            y: y0,
            w: 330,
            h: 56,
            icon: 'icon_play',
            label: i18n('Продолжить'),
            color: 'pink',
            fontSize: 23,
            onClick: () => this.modal.close(),
          }),
        );
        content.add(
          new UIButton(this, {
            x: 0,
            y: y0 + step,
            w: 330,
            h: 52,
            icon: 'icon_info',
            label: i18n('Как играть'),
            color: 'cream',
            fontSize: 20,
            onClick: () => {
              this.modal.closeSilent();
              openHowToModal(this.modal, this, () => this.openPause(), 900, 640);
            },
          }),
        );
        content.add(
          new UIButton(this, {
            x: 0,
            y: y0 + step * 2,
            w: 330,
            h: 52,
            icon: 'icon_home',
            label: i18n('В главное меню'),
            color: 'cream',
            fontSize: 20,
            onClick: () => {
              void this.store.saveNow();
              this.hooks.gameplayStop();
              audio.stopAllLoops();
              this.modal.closeSilent();
              this.scene.start('Menu');
            },
          }),
        );
        // настройки звука: громкость музыки и эффектов + mute
        const ctl = addSoundControls(this, this.store, { y: 34, onMute: () => this.toggleSoundIconRefresh() });
        content.add(ctl.root);
        const note = addText(this, 0, h / 2 - 30, i18n('Прогресс сохраняется автоматически · © {0} · {1}', [COMPANY_NAME, AGE_RATING]), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5);
        content.add(note);
        this.modal.primaryAction = () => this.modal.close();
      },
    });
  }

  /** Обновляет иконку динамика в топбаре (после смены mute из окна паузы). */
  private toggleSoundIconRefresh(): void {
    const img = this.soundBtn?.list.find((o) => o instanceof Phaser.GameObjects.Image) as Phaser.GameObjects.Image | undefined;
    img?.setTexture(this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on');
  }

  /* ======================================================================
   *  МАГАЗИН УЛУЧШЕНИЙ
   * ==================================================================== */

  private openShop(): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    const w = 1180;
    const h = 640;
    const refreshers: Array<() => void> = [];
    const refreshAll = (): void => {
      refreshers.forEach((f) => f());
      this.refreshTopBar();
      this.refreshHudBadges();
    };
    this.modal.open({
      name: 'shop',
      w,
      h,
      dismissible: true,
      build: (content) => {
        addModalHeader(content, this, w, h, i18n('Улучшения салона'));
        addCloseButton(content, this, w, h, () => this.modal.close());

        // монеты в шапке
        const hc = this.add.image(w / 2 - 196, -h / 2 + 44, 'icon_coin').setDisplaySize(30, 30);
        content.add(hc);
        const hcText = addText(this, w / 2 - 174, -h / 2 + 44, '0', 22, '#7A5220').setOrigin(0, 0.5);
        content.add(hcText);
        refreshers.push(() => hcText.setText(String(this.store.data.coins)));

        // Rewarded-реклама: бесплатные монеты (до 3 раз в день) — только на площадках с рекламой (v1.32)
        let adCoinBtn: UIButton | null = null;
        if (this.hooks.adsAvailable) {
          adCoinBtn = new UIButton(this, {
            x: -w / 2 + 158,
            y: -h / 2 + 44,
            w: 236,
            h: 40,
            icon: 'icon_ad',
            label: i18n('Реклама: +{0} монет', [AD_EXTRA_COINS]),
            color: 'gold',
            fontSize: 14,
            radius: 20,
            onClick: () => {
              if (this.store.adExtraLeft() <= 0) return;
              void this.watchRewarded(AD_PLACEMENTS.extraCoins, () => {
                const got = this.store.grantAdExtraCoins();
                if (got > 0) {
                  showToast(this, i18n('За просмотр рекламы: +{0} монет!', [got]), { icon: 'icon_coin', color: 'gold', y: this.toastY() });
                  refreshAll();
                }
              });
            },
          });
          content.add(adCoinBtn);
        }
        // «Набор мастера» — необязательная покупка за голоса VK (только во VK Mini Apps)
        if (this.hooks.paymentsAvailable) {
          content.add(
            new UIButton(this, {
              x: 272,
              y: -h / 2 + 44,
              w: 196,
              h: 40,
              icon: 'icon_gift',
              label: i18n('Набор мастера'),
              color: 'lavender',
              fontSize: 15,
              radius: 20,
              onClick: () => {
                audio.play('click');
                this.openKitModal();
              },
            }),
          );
        }
        if (adCoinBtn) {
          const adc = adCoinBtn;
          refreshers.push(() => {
            const left = this.store.adExtraLeft();
            // короткая подпись для выключенной кнопки — длинная вылезала за её края
            if (left <= 0) adc.setColor('cream').setEnabled(false).setIconVisible(false).setLabel(i18n('Бонус на сегодня получен'));
            else adc.setColor('gold').setEnabled(true).setIconVisible(true).setLabel(i18n('Реклама: +{0} монет ({1}/{2})', [AD_EXTRA_COINS, left, AD_EXTRA_COINS_PER_DAY]));
          });
        }

        const colW = 548;
        const rowH = 94;
        const gapY = 8;
        const topY = -h / 2 + 100;

        UPGRADES.forEach((def, i) => {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const x = -w / 2 + 30 + col * (colW + 16);
          const y = topY + row * (rowH + gapY);

          const card = this.add.graphics();
          content.add(card);
          const iconBg = this.add.graphics();
          content.add(iconBg);
          const icon = this.add.image(x + 46, y + rowH / 2 - 5, def.icon).setDisplaySize(42, 42);
          content.add(icon);
          const nameT = addText(this, x + 88, y + 12, def.name, 19, COLORS.brown);
          content.add(nameT);
          const subT = addText(this, x + 88, y + 36, def.subtitle.toUpperCase(), 11, '#B48C7C', { fontStyle: 'normal' });
          subT.setLetterSpacing(1);
          content.add(subT);
          // ширина текста ограничена так, чтобы он не доходил до кнопки покупки (её левый край — x + 394)
          const effT = addText(this, x + 88, y + 51, '', 12.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 292 }, lineSpacing: 0 });
          content.add(effT);
          const pips = this.add.graphics();
          content.add(pips);

          const btn = new UIButton(this, {
            x: x + colW - 82,
            y: y + rowH / 2,
            w: 144,
            h: 48,
            icon: 'icon_coin',
            label: '',
            color: 'mint',
            fontSize: 18,
            radius: 22,
            onClick: () => {
              const ok = this.store.buyUpgrade(def.id);
              if (!ok) {
                audio.play('error');
                return;
              }
              const lvl = this.store.data.upgrades[def.id];
              audio.play('upgrade');
              const label = def.maxLevel > 1 ? i18n('{0} — ур. {1}', [def.name, lvl]) : i18n('{0}: активировано!', [def.name]);
              showToast(this, label, { icon: def.icon, y: this.toastY() });
              if (def.id === 'interior') this.refreshDecor();
              if (def.id === 'staff') {
                this.refreshStaff();
                if (lvl === 1) {
                  showToast(this, i18n('Таня выходит на смену! Она сама успокаивает питомцев'), { icon: 'icon_staff', y: this.toastY() + 54, duration: 2600 });
                }
              }
              if (def.id === 'mode247' && lvl === 1) {
                showToast(this, i18n('Режим 24/7 куплен! Ночная смена начнётся со следующего дня'), { icon: 'icon_24', y: this.toastY() + 54, duration: 2800 });
              }
              refreshAll();
            },
          });
          content.add(btn);

          const update = (): void => {
            const lvl = this.store.data.upgrades[def.id];
            const chk = this.store.canBuyUpgrade(def.id);
            effT.setText(def.effectText(lvl));

            // фон карточки
            card.clear();
            drawPanel(card, x, y, colW, rowH, {
              radius: 18,
              fill: chk.ok ? 0xfffdf9 : 0xffffff,
              fillAlpha: 0.85,
              border: chk.ok ? 0xa7e0cb : 0xf0d5c6,
              shadow: false,
              highlight: false,
              strokeWidth: 2.5,
            });

            // иконка
            iconBg.clear();
            iconBg.fillStyle(hex(def.accent), 0.35);
            iconBg.fillCircle(x + 46, y + rowH / 2 - 5, 29);
            iconBg.lineStyle(2.5, 0xffffff, 0.9);
            iconBg.strokeCircle(x + 46, y + rowH / 2 - 5, 29);

            // уровни (под иконкой)
            pips.clear();
            const pipGap = def.maxLevel <= 2 ? 18 : 15;
            for (let k = 0; k < def.maxLevel; k++) {
              const px = x + 46 + (k - (def.maxLevel - 1) / 2) * pipGap;
              const py = y + rowH - 14;
              pips.fillStyle(k < lvl ? hex(def.accent) : 0xefe2d9, 1);
              pips.fillCircle(px, py, 5.5);
              pips.lineStyle(1.8, k < lvl ? 0xffffff : 0xd9c7bb, 1);
              pips.strokeCircle(px, py, 5.5);
            }

            // кнопка покупки
            if (chk.reason === 'locked') {
              btn.setColor('cream').setEnabled(false).setIconVisible(false).setLabel(i18n('С {0} ур.', [def.reqLevel]));
            } else if (chk.reason === 'max') {
              btn.setColor('gold').setEnabled(false).setIcon('icon_check').setLabel(i18n('Максимум'));
            } else if (chk.reason === 'coins') {
              btn.setColor('cream').setEnabled(false).setIcon('icon_coin').setIconVisible(true).setLabel(String(chk.cost));
            } else {
              btn.setColor('mint').setEnabled(true).setIcon('icon_coin').setIconVisible(true).setLabel(String(chk.cost));
            }
          };
          refreshers.push(update);
          update();
        });
        refreshAll();
        this.modal.primaryAction = null;
      },
    });
  }

  /* ======================================================================
   *  ЗАДАНИЯ И ЦЕЛИ
   * ==================================================================== */

  /** Вкладка окна заданий: задания дня + цели салона («day») или недельные заказы и альбом пород («week»). */
  private questTab: 'day' | 'week' = 'day';

  private openQuests(tab: 'day' | 'week' = 'day'): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.questTab = tab;
    // v1.21: окно чуть выше (680) — под вкладки «День» / «Неделя»
    const w = 1100;
    const h = 680;
    this.questRefreshFns = [];
    const refreshModal = (): void => {
      this.questRefreshFns.forEach((f) => f());
      this.refreshTopBar();
      this.refreshHudBadges();
    };
    this.modal.open({
      name: 'quests',
      w,
      h,
      dismissible: true,
      build: (root) => {
        addModalHeader(root, this, w, h, i18n('Задания и цели салона'));
        addCloseButton(root, this, w, h, () => this.modal.close());
        // вкладки: «День» (задания дня и цели салона) и «Неделя» (недельные заказы + альбом пород)
        const tabY = -h / 2 + 92;
        const mkTab = (id: 'day' | 'week', x: number, label: string): void => {
          const b = new UIButton(this, {
            x,
            y: tabY,
            w: 200,
            h: 38,
            label,
            color: id === this.questTab ? 'pink' : 'cream',
            fontSize: 17,
            radius: 19,
            onClick: () => {
              if (id === this.questTab) return;
              audio.play('click');
              this.modal.closeSilent();
              this.openQuests(id);
            },
          });
          root.add(b);
        };
        mkTab('day', -w / 2 + 134, i18n('День'));
        mkTab('week', -w / 2 + 344, i18n('Неделя'));
        // контент сдвинут ниже вкладок
        const body = this.add.container(0, 30);
        root.add(body);
        if (this.questTab === 'week') {
          this.buildQuestsWeek(body, w, h, refreshModal);
        } else {

          const leftX = -w / 2 + 34;
          const colW = 496;
          const rightX = 16;
          const rightW = 496;

          // ----- Задания дня -----
          body.add(addText(this, leftX, -h / 2 + 106, i18n('Задания дня {0}', [this.store.data.day]), 22, COLORS.brown).setOrigin(0, 0.5));
          body.add(
            addText(this, leftX + colW, -h / 2 + 106, formatDate(this.store.data.day), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5),
          );
          this.store.data.quests.forEach((q0, idx) => {
            const y = -h / 2 + 126 + idx * 142;
            const ch = 130;
            addCard(body, this, leftX, y, colW, ch, { fill: 0xffffff, fillAlpha: 0.82 });
            body.add(addText(this, leftX + 20, y + 16, questTitle(q0), 20, COLORS.brown, { wordWrap: { width: colW - 170 } }));
            const rw = addText(this, leftX + colW - 20, y + 28, `+${q0.reward}`, 20, '#B0791E').setOrigin(1, 0.5);
            body.add(rw);
            body.add(this.add.image(leftX + colW - 20 - rw.width - 16, y + 28, 'icon_coin').setDisplaySize(26, 26));
            const bar = this.add.graphics();
            body.add(bar);
            const ptxt = addText(this, leftX + 20, y + 98, '', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
            body.add(ptxt);
            const btn = new UIButton(this, {
              x: leftX + colW - 88,
              y: y + 96,
              w: 146,
              h: 44,
              label: i18n('Получить'),
              color: 'mint',
              fontSize: 17,
              radius: 20,
              onClick: () => {
                const reward = this.store.claimQuest(idx);
                if (reward) {
                  audio.play('quest');
                  showToast(this, i18n('Награда получена: +{0} монет!', [reward]), { icon: 'icon_coin', y: this.toastY() });
                  this.fx.coins(640, 420, 10);
                  refreshModal();
                }
              },
            });
            body.add(btn);
            const update = (): void => {
              const qq = this.store.data.quests[idx];
              if (!qq) return;
              // полоса прогресса заканчивается левее кнопки «Получить» (её левый край — leftX + 327)
              const barW = colW - 212;
              bar.clear();
              bar.fillStyle(0xf3dcd2, 1);
              bar.fillRoundedRect(leftX + 20, y + 74, barW, 14, 7);
              const ratio = Phaser.Math.Clamp(qq.progress / qq.target, 0, 1);
              if (ratio > 0) {
                bar.fillStyle(qq.claimed ? 0xa7e0cb : 0xffc24a, 1);
                bar.fillRoundedRect(leftX + 20, y + 74, Math.max(14, barW * ratio), 14, 7);
              }
              ptxt.setText(i18n('Прогресс: {0} / {1}{2}', [Math.min(qq.progress, qq.target), qq.target, qq.claimed ? i18n(' · получено') : '']));
              btn.setVisible(!qq.claimed);
              btn.setEnabled(qq.progress >= qq.target);
            };
            this.questRefreshFns.push(update);
            update();
          });

          // ----- v1.31: дополнительная (необязательная) цель мини-игр — не блокирует награды дня -----
          {
            const exY = 206;
            const exH = 92;
            addCard(body, this, leftX, exY, colW, exH, { fill: 0xfff8ea, fillAlpha: 0.94, border: 0xf0c060 });
            body.add(addText(this, leftX + 18, exY + 16, i18n('Дополнительно · мини-игры'), 16, '#B0791E').setOrigin(0, 0.5));
            const exTxt = addText(this, leftX + 18, exY + 40, '', 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
            body.add(exTxt);
            const exBar = this.add.graphics();
            body.add(exBar);
            const exBtn = new UIButton(this, {
              x: leftX + colW - 80,
              y: exY + 64,
              w: 136,
              h: 40,
              label: i18n('Получить'),
              color: 'gold',
              fontSize: 16,
              radius: 20,
              onClick: () => {
                const reward = this.store.claimMgExtra('day');
                if (reward) {
                  audio.play('quest');
                  showToast(this, i18n('Экстра-награда за мини-игры: +{0} монет!', [reward]), { icon: 'icon_games', y: this.toastY() });
                  this.fx.coins(640, 420, 8);
                  refreshModal();
                }
              },
            });
            body.add(exBtn);
            const exUpdate = (): void => {
              const info = this.store.mgExtraInfo();
              const status = info.dayClaimed ? i18n(' · получено') : '';
              exTxt.setText(
                i18n('Сыграйте результативных партий: {0} / {1} · награда {2} монет{3}', [info.dayPlays, info.dayTarget, info.dayReward, status]),
              );
              const bw = colW - 190;
              exBar.clear();
              exBar.fillStyle(0xf3dcd2, 1);
              exBar.fillRoundedRect(leftX + 18, exY + 58, bw, 12, 6);
              const ratio = Phaser.Math.Clamp(info.dayPlays / Math.max(1, info.dayTarget), 0, 1);
              if (ratio > 0) {
                exBar.fillStyle(info.dayClaimed ? 0xa7e0cb : 0xffc24a, 1);
                exBar.fillRoundedRect(leftX + 18, exY + 58, Math.max(12, bw * ratio), 12, 6);
              }
              exBtn.setVisible(!info.dayClaimed);
              exBtn.setEnabled(info.dayClaimable);
              exBtn.setLabel(info.dayClaimable ? i18n('Получить +{0}', [info.dayReward]) : i18n('Получить'));
            };
            this.questRefreshFns.push(exUpdate);
            exUpdate();
          }

          // ----- Цели салона -----
          body.add(addText(this, rightX, -h / 2 + 106, i18n('Цели салона'), 22, COLORS.brown).setOrigin(0, 0.5));
          GOALS.forEach((goal, idx) => {
            const y = -h / 2 + 124 + idx * 59;
            const ch = 52;
            addCard(body, this, rightX, y, rightW, ch, { fill: 0xffffff, fillAlpha: 0.76, radius: 16 });
            body.add(addText(this, rightX + 16, y + 8, goal.desc, 15, COLORS.brown, { wordWrap: { width: rightW - 160 } }));
            const ptxt = addText(this, rightX + 16, y + 32, '', 13, COLORS.brownSoft, { fontStyle: 'normal' });
            body.add(ptxt);
            const btn = new UIButton(this, {
              x: rightX + rightW - 72,
              y: y + ch / 2,
              w: 118,
              h: 38,
              label: '',
              color: 'gold',
              fontSize: 15,
              radius: 18,
              onClick: () => {
                const reward = this.store.claimGoal(goal.id);
                if (reward) {
                  audio.play('quest');
                  showToast(this, i18n('Цель достигнута: +{0} монет!', [reward]), { icon: 'icon_trophy', y: this.toastY() });
                  this.fx.stars(640, 420, 10);
                  refreshModal();
                }
              },
            });
            body.add(btn);
            const update = (): void => {
              const st = this.store.goalState(goal);
              ptxt.setText(i18n('{0} / {1} · награда {2}', [Math.min(st.value, st.target), st.target, goal.reward]));
              if (st.claimed) {
                btn.setColor('cream').setEnabled(false).setLabel(i18n('Готово'));
              } else if (st.done) {
                btn.setColor('gold').setEnabled(true).setLabel(`+${goal.reward}`);
              } else {
                btn.setColor('cream').setEnabled(false).setLabel('…');
              }
            };
            this.questRefreshFns.push(update);
            update();
          });

        }
        this.modal.primaryAction = null;
      },
    });
  }

  /** Вкладка «Неделя» (v1.21): три недельных заказа и альбом пород гостей. */
  private buildQuestsWeek(body: Phaser.GameObjects.Container, w: number, h: number, refreshModal: () => void): void {
    const leftX = -w / 2 + 34;
    const colW = w - 68;
    const wk = weekOfDay(this.store.data.day);
    const firstDay = (wk - 1) * 7 + 1;
    body.add(addText(this, leftX, -h / 2 + 106, i18n('Недельные заказы · неделя {0}', [wk]), 22, COLORS.brown).setOrigin(0, 0.5));
    const cons = this.store.data.weekConsolation;
    if (cons) {
      const ctext =
        cons.item && cons.count > 0
          ? i18n('за неделю {0} — утешительный бонус: +{1} монет и {2} бальзама', [cons.week, cons.coins, cons.count])
          : i18n('за неделю {0} — утешительный бонус: +{1} монет', [cons.week, cons.coins]);
      body.add(addText(this, leftX + colW, -h / 2 + 106, ctext, 15, '#B0791E', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    } else {
      body.add(
        addText(this, leftX + colW, -h / 2 + 106, i18n('дни {0}–{1} · обновляются каждую неделю', [firstDay, firstDay + 6]), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5),
      );
    }
    this.store.ensureWeekGoals();
    const goals = this.store.data.weekGoals.goals;
    goals.forEach((q0, idx) => {
      const y = -h / 2 + 126 + idx * 118;
      const ch = 108;
      addCard(body, this, leftX, y, colW, ch, { fill: 0xffffff, fillAlpha: 0.86 });
      body.add(addText(this, leftX + 22, y + 14, questTitle(q0), 20, COLORS.brown, { wordWrap: { width: colW - 200 } }));
      const rw = addText(this, leftX + colW - 22, y + 26, `+${q0.reward}`, 20, '#B0791E').setOrigin(1, 0.5);
      body.add(rw);
      body.add(this.add.image(leftX + colW - 22 - rw.width - 16, y + 26, 'icon_coin').setDisplaySize(26, 26));
      const bar = this.add.graphics();
      body.add(bar);
      const ptxt = addText(this, leftX + 22, y + 86, '', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
      body.add(ptxt);
      const btn = new UIButton(this, {
        x: leftX + colW - 92,
        y: y + 84,
        w: 150,
        h: 44,
        label: i18n('Получить'),
        color: 'mint',
        fontSize: 17,
        radius: 20,
        onClick: () => {
          const reward = this.store.claimWeekGoal(idx);
          if (reward) {
            audio.play('quest');
            showToast(this, i18n('Недельный заказ выполнен: +{0} монет!', [reward]), { icon: 'icon_coin', y: this.toastY() });
            this.fx.coins(640, 420, 12);
            refreshModal();
          }
        },
      });
      body.add(btn);
      const update = (): void => {
        const qq = this.store.data.weekGoals.goals[idx];
        if (!qq) return;
        const barW = colW - 240;
        bar.clear();
        bar.fillStyle(0xf3dcd2, 1);
        bar.fillRoundedRect(leftX + 22, y + 60, barW, 14, 7);
        const ratio = Phaser.Math.Clamp(qq.progress / qq.target, 0, 1);
        if (ratio > 0) {
          bar.fillStyle(qq.claimed ? 0xa7e0cb : 0xffc24a, 1);
          bar.fillRoundedRect(leftX + 22, y + 60, Math.max(14, barW * ratio), 14, 7);
        }
        ptxt.setText(i18n('Прогресс за неделю: {0} / {1}{2}', [Math.min(qq.progress, qq.target), qq.target, qq.claimed ? i18n(' · получено') : '']));
        btn.setVisible(!qq.claimed);
        btn.setEnabled(qq.progress >= qq.target);
      };
      this.questRefreshFns.push(update);
      update();
    });
    // Альбом пород (v1.21): какие породы уже встречались
    const ay = -h / 2 + 126 + goals.length * 118 + 4;
    // v1.31: альбом компактнее — под ним необязательная недельная экстра-цель мини-игр (в пределах окна)
    const ah = 92;
    addCard(body, this, leftX, ay, colW, ah, { fill: 0xfff8ea, fillAlpha: 0.92, radius: 18 });
    const breeds = this.store.data.metBreeds ?? [];
    body.add(addText(this, leftX + 22, ay + 14, i18n('Альбом пород: {0}', [breeds.length]), 20, COLORS.brown).setOrigin(0, 0));
    body.add(
      addText(this, leftX + 22, ay + 44, breeds.length > 0 ? breeds.slice(-16).map((b) => i18n(canonicalRu(b))).join(' · ') : i18n('Познакомьтесь с первым гостем — его порода появится здесь'), 14, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: colW - 300 },
        lineSpacing: 2,
      }).setOrigin(0, 0),
    );
    body.add(addText(this, leftX + colW - 22, ay + 18, i18n('за новые породы — трофеи в «Ремонт → Коллекция»'), 14, '#B0791E', { fontStyle: 'normal' }).setOrigin(1, 0));

    // ----- v1.31: дополнительная (необязательная) недельная цель мини-игр -----
    {
      const ey = ay + ah + 4;
      const eh = Math.min(58, Math.max(46, h / 2 - 36 - ey));
      addCard(body, this, leftX, ey, colW, eh, { fill: 0xfff8ea, fillAlpha: 0.94, border: 0xf0c060, radius: 16 });
      body.add(addText(this, leftX + 20, ey + 14, i18n('Дополнительно · мини-игры за неделю'), 15, '#B0791E').setOrigin(0, 0.5));
      const wyTxt = addText(this, leftX + 20, ey + 33, '', 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
      body.add(wyTxt);
      const wyBar = this.add.graphics();
      body.add(wyBar);
      const wyBtn = new UIButton(this, {
        x: leftX + colW - 86,
        y: ey + eh / 2,
        w: 146,
        h: 36,
        label: i18n('Получить'),
        color: 'gold',
        fontSize: 14.5,
        radius: 18,
        onClick: () => {
          const reward = this.store.claimMgExtra('week');
          if (reward) {
            audio.play('quest');
            showToast(this, i18n('Экстра-награда за мини-игры: +{0} монет!', [reward]), { icon: 'icon_games', y: this.toastY() });
            this.fx.coins(640, 420, 10);
            refreshModal();
          }
        },
      });
      body.add(wyBtn);
      const wyUpdate = (): void => {
        const info = this.store.mgExtraInfo();
        const status = info.weekClaimed ? i18n(' · получено') : '';
        wyTxt.setText(
          i18n('Результативных партий за неделю: {0} / {1} · награда {2} монет{3}', [info.weekPlays, info.weekTarget, info.weekReward, status]),
        );
        const bw = colW - 210;
        wyBar.clear();
        wyBar.fillStyle(0xf3dcd2, 1);
        wyBar.fillRoundedRect(leftX + 20, ey + eh - 13, bw, 10, 5);
        const ratio = Phaser.Math.Clamp(info.weekPlays / Math.max(1, info.weekTarget), 0, 1);
        if (ratio > 0) {
          wyBar.fillStyle(info.weekClaimed ? 0xa7e0cb : 0xffc24a, 1);
          wyBar.fillRoundedRect(leftX + 20, ey + eh - 13, Math.max(12, bw * ratio), 10, 5);
        }
        wyBtn.setVisible(!info.weekClaimed);
        wyBtn.setEnabled(info.weekClaimable);
        wyBtn.setLabel(info.weekClaimable ? i18n('Получить +{0}', [info.weekReward]) : i18n('Получить'));
      };
      this.questRefreshFns.push(wyUpdate);
      wyUpdate();
    }
  }

  /* ======================================================================
   *  ОТЛАДКА (используется автотестом и консолью разработчика)
   * ==================================================================== */

  /** Y всплывающего тоста: над модалкой, если она открыта, иначе под топбаром. */
  private toastY(): number {
    return this.modal.isOpen ? Math.max(34, 360 - this.modal.height / 2 - 6) : 92;
  }

  getSnapshot(): Snapshot {
    const c = this.current;
    const errors = window.__GS_DEBUG__?.errors ?? [];
    const paws: PawSnapshot[] = c
      ? PAW_OFFSETS.map((o, i) => ({ x: STAGE_X + o.x, y: TABLE_FEET_Y + o.y, done: !!c.nails[i] }))
      : [];
    return {
      scene: 'salon',
      modal: this.modal.name,
      day: this.store.data.day,
      clock: this.clock,
      theme: this.theme,
      coins: this.store.data.coins,
      stars: this.store.data.stars,
      level: this.store.data.level,
      xp: this.store.data.xp,
      stage: c ? c.stage : null,
      petId: c ? c.petId : null,
      fur: c ? c.fur : 0,
      comb: c ? c.comb : 0,
      dirt: c ? c.dirt : 0,
      wet: c ? c.wet : 0,
      dry: c ? c.dry : 0,
      calm: c ? c.calm : 0,
      panics: c ? c.panics : 0,
      drying: c ? c.dryMethod : null,
      servedToday: this.store.data.servedToday,
      queueLeft: Math.max(0, this.schedule.length - this.slotIndex),
      modalOpen: this.modal.isOpen,
      clientCardOpen: this.clientCardOpen,
      clipboardCollapsed: this.clipboardCollapsed,
      camX: this.camCX,
      camY: this.camCY,
      camZoom: this.camZ,
      camMinZoom: this.camZMin(),
      decorZoom: this.decorView.zoom,
      decorViewX: this.decorView.cx,
      decorViewY: this.decorView.cy,
      route: c ? [...c.route] : [],
      routeIdx: c ? c.routeIdx : 0,
      stepProgress: c ? this.stepProgress(c) : 0,
      idle: this.idleActive,
      idleLeft: this.idleActive ? this.idleLeft : 0,
      petVisible: this.pet.root.visible,
      nailsDone: c ? c.nailsDone : 0,
      paws,
      exotic: c ? !!c.def.exotic : false,
      triggers: c ? [...c.def.triggers] : [],
      interest: this.store.data.interest,
      interestTier: interestTier(this.store.data.interest).label,
      eventId: eventForDay(this.store.data.day),
      eventName: eventDefForDay(this.store.data.day).name,
      vip: c ? !!c.slot.vip : false,
      wishes: c
        ? c.wishes.map((id, i) => ({ id, short: WISHES[id].short, label: wishLabel(id, c.def), done: !!c.wishLive[i] }))
        : [],
      careId: c ? c.careId : null,
      styleId: c ? c.styleId : null,
      treatUsed: c ? c.treatUsed : false,
      toyUsed: c ? c.toyUsed : false,
      space: this.store.data.space,
      decorPlaced: { ...this.store.data.decor.placed },
      decorOwned: [...this.store.data.decor.owned],
      employees: [...this.store.data.employees],
      decorBonuses: { ...this.store.decorBonuses },
      lastReward: this.lastReward,
      lastError: errors.length > 0 ? errors[errors.length - 1] : null,
    };
  }

  setTimeScale(n: number): void {
    this.timeScale = Phaser.Math.Clamp(n, 0.1, 10);
  }
}

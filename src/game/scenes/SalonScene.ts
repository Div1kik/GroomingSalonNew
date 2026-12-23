import Phaser from 'phaser';
import { avatarKey } from '../art';
import { PETS, TRIGGERS } from '../data/pets';
import { GOALS } from '../data/quests';
import { OPEN_MINUTE, formatClock, formatDate, themeForClock, type Slot } from '../data/schedule';
import { LEVEL_UNLOCKS, MAX_LEVEL, UPGRADES, levelProgress } from '../data/upgrades';
import { Fx } from '../gameplay/Fx';
import { PetActor } from '../gameplay/PetActor';
import { audio, type LoopName } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import type { PlatformHooks } from '../systems/Storage';
import type { PetDef, PetId, StageId, ThemeId, RewardResult, Snapshot, DryMethod } from '../types';
import { addCard, addCloseButton, addModalHeader, openHowToModal } from '../ui/infoModals';
import { addText, COLORS, drawPanel, iconButton, ModalHost, showToast, UIButton } from '../ui/widgets';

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
const CALM_X = 842;
const CALM_Y = 336;
const BUBBLE_RADIUS = 60;
/** Зона, в которой «работает» инструмент (питомец в центре сцены). */
const WORK_RECT = new Phaser.Geom.Rectangle(516, 170, 250, 440);
/** Сколько игровых минут проходит за секунду реального времени во время работы. */
const MIN_PER_SEC = 0.9;
const PET_ORIGIN_Y = 500 / 520;

const STAGE_ORDER: StageId[] = ['cut', 'wash', 'towel', 'dry'];
const STAGE_LABELS = ['Стрижка', 'Мытьё', 'Вытирание', 'Сушка'];

const hex = (c: string): number => Phaser.Display.Color.HexStringToColor(c).color;

interface ClientRuntime {
  petId: PetId;
  def: PetDef;
  slot: Slot;
  stage: StageId;
  /** 1 — лохматый, 0 — подстрижен. */
  fur: number;
  /** 1 — грязный, 0 — чистый. */
  dirt: number;
  /** 1 — мокрый, 0 — вытертый. */
  wet: number;
  /** 1 — мокрый, 0 — сухой. */
  dry: number;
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
}

/**
 * Основная игровая сцена: рабочий день салона 10:00–22:00,
 * обслуживание клиентов (стрижка → мытьё → вытирание → сушка),
 * механика спокойствия, награды, задания, апгрейды, персонал и режим 24/7.
 */
export class SalonScene extends Phaser.Scene {
  private store!: GameStore;
  private hooks!: PlatformHooks;
  private fx!: Fx;
  private modal!: ModalHost;
  private pet!: PetActor;

  /* --- фон и оборудование --- */
  private bgCur!: Phaser.GameObjects.Image;
  private decorImgs: Phaser.GameObjects.Image[] = [];
  private stationBack!: Phaser.GameObjects.Image;
  private stationFront!: Phaser.GameObjects.Image;
  private matImg!: Phaser.GameObjects.Image;
  private staffImg: Phaser.GameObjects.Image | null = null;

  /* --- инструмент и подсказки --- */
  private toolBox!: Phaser.GameObjects.Container;
  private toolImg!: Phaser.GameObjects.Image;
  private toolKey = '';
  private hintHand!: Phaser.GameObjects.Image;
  private bubble!: Phaser.GameObjects.Container;
  private bubbleLabel!: Phaser.GameObjects.Text;

  /* --- HUD: верхняя панель --- */
  private topLevelNum!: Phaser.GameObjects.Text;
  private topLevelText!: Phaser.GameObjects.Text;
  private topXpBar!: Phaser.GameObjects.Graphics;
  private topCoinText!: Phaser.GameObjects.Text;
  private topStarText!: Phaser.GameObjects.Text;
  private topClockText!: Phaser.GameObjects.Text;
  private topDateText!: Phaser.GameObjects.Text;
  private topSun!: Phaser.GameObjects.Image;
  private soundBtn!: Phaser.GameObjects.Container;
  private questBadge!: Phaser.GameObjects.Container;
  private questBadgeText!: Phaser.GameObjects.Text;
  private shopBadge!: Phaser.GameObjects.Container;
  private shopBadgeText!: Phaser.GameObjects.Text;

  /* --- HUD: карточка клиента --- */
  private clipAvatar!: Phaser.GameObjects.Image;
  private clipName!: Phaser.GameObjects.Text;
  private clipBreed!: Phaser.GameObjects.Text;
  private clipTriggers!: Phaser.GameObjects.Container;
  private clipStageDots: Phaser.GameObjects.Graphics[] = [];
  private clipStageLabels: Phaser.GameObjects.Text[] = [];
  private clipCalmBar!: Phaser.GameObjects.Graphics;
  private clipCalmText!: Phaser.GameObjects.Text;
  private lastCalmDrawn = -1;

  /* --- HUD: нижняя подсказка --- */
  private promptIcon!: Phaser.GameObjects.Image;
  private promptHint!: Phaser.GameObjects.Text;
  private promptBarFill!: Phaser.GameObjects.Graphics;
  private promptPct!: Phaser.GameObjects.Text;
  private lastPromptHint = '';
  private lastPromptPct = '';
  private promptColor = 0x7fd3a8;
  private lastPromptBarKey = '';

  /* --- состояние смены --- */
  private schedule: Slot[] = [];
  private slotIndex = 0;
  private clock = OPEN_MINUTE;
  private theme: ThemeId = 'morning';
  private closing = false;
  private current: ClientRuntime | null = null;
  private transitioning = false;
  private fastForwarding = false;
  private timeScale = 1;
  private flowToken = 0;
  private started = false;

  /* --- ввод --- */
  private petHold = false;
  private lastPetAt = -9999;
  private lastPtrX = -999;
  private lastPtrY = -999;

  /* --- прочее --- */
  private dayPanics = 0;
  private pendingLevel: { from: number; to: number } | null = null;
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

    // сброс локального состояния (сцена может перезапускаться из меню)
    this.schedule = this.store.currentSchedule();
    this.slotIndex = 0;
    this.clock = OPEN_MINUTE;
    this.theme = 'morning';
    this.closing = false;
    this.current = null;
    this.transitioning = false;
    this.fastForwarding = false;
    this.flowToken = 0;
    this.started = false;
    this.petHold = false;
    this.petCountSessionReset();
    this.dayPanics = 0;
    this.pendingLevel = null;
    this.lastReward = null;
    this.workLoop = null;
    this.cabinetLoopOn = false;
    this.toolKey = '';
    this.lastCalmDrawn = -1;
    this.lastPromptHint = '';
    this.lastPromptPct = '';
    this.lastPromptBarKey = '';
    this.lastClockStr = '';
    this.staffImg = null;
    this.decorImgs = [];

    this.buildBackdrop();
    this.buildPetAndStations();
    this.buildToolAndBubble();
    this.buildTopBar();
    this.buildClipboard();
    this.buildPromptBar();
    this.buildHintHand();

    this.refreshDecor();
    this.refreshStaff();
    this.refreshClipboardEmpty();
    this.refreshTopBar();
    this.refreshHudBadges();
    this.refreshClockUI();
    this.setPrompt('Добро пожаловать! Салон открывается…', 0, 'icon_sun', 0xffc24a);

    this.bindInput();

    this.cameras.main.fadeIn(320, 255, 240, 230);
    if (audio.unlocked) audio.startAmbient();
    this.hooks.gameplayStart();

    if (window.__GS_DEBUG__) window.__GS_DEBUG__.salon = this;

    this.events.once('shutdown', () => {
      audio.stopAllLoops();
      this.fx.setDepth(3600);
      if (window.__GS_DEBUG__?.salon === this) window.__GS_DEBUG__.salon = null;
    });

    // старт первого дня
    this.started = true;
    const d = this.store.data;
    showToast(this, `День ${d.day} · ${formatDate(d.day)} — салон открыт!`, { icon: 'icon_calendar', y: 96 });
    const token = ++this.flowToken;
    this.time.delayedCall(750, () => void this.startNextClient(token));
  }

  private petCountSessionReset(): void {
    /* зарезервировано под статистику сессии */
  }

  private buildBackdrop(): void {
    this.theme = themeForClock(this.clock);
    this.bgCur = this.add.image(640, 360, `bg_${this.theme}`).setDepth(0);

    // неуловимое «дыхание» фона
    this.tweens.add({
      targets: this.bgCur,
      scale: 1.012,
      duration: 9000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private refreshDecor(): void {
    this.decorImgs.forEach((i) => i.destroy());
    this.decorImgs = [];
    const lvl = this.store.data.upgrades.interior;
    for (let l = 1; l <= lvl; l++) {
      this.decorImgs.push(this.add.image(640, 360, `decor_${l}`).setDepth(5 + l).setAlpha(0));
      const img = this.decorImgs[this.decorImgs.length - 1];
      this.tweens.add({ targets: img, alpha: 1, duration: 400 });
    }
  }

  private refreshStaff(): void {
    const hired = this.store.data.upgrades.staff > 0;
    if (hired && !this.staffImg) {
      this.staffImg = this.add.image(STAFF_X, STAFF_FEET_Y, 'staff').setOrigin(0.5, 1).setScale(0.8).setDepth(340);
      this.tweens.add({ targets: this.staffImg, scaleY: 0.83, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (!hired && this.staffImg) {
      this.staffImg.destroy();
      this.staffImg = null;
    }
  }

  private buildPetAndStations(): void {
    this.stationBack = this.add.image(STAGE_X, TUB_BOTTOM_Y, 'eq_tub_back').setOrigin(0.5, 1).setDepth(240).setVisible(false);
    this.matImg = this.add.image(STAGE_X, MAT_CENTER_Y, 'eq_mat').setDepth(250).setVisible(false);
    this.stationFront = this.add.image(STAGE_X, TUB_BOTTOM_Y, 'eq_tub_front').setOrigin(0.5, 1).setDepth(320).setVisible(false);
    this.pet = new PetActor(this, STAGE_X, FLOOR_FEET_Y, this.schedule[0]?.petId ?? 'luna', 300);
    this.pet.setVisible(false);
  }

  private buildToolAndBubble(): void {
    // инструмент-курсор
    this.toolBox = this.add.container(820, 430).setDepth(700).setVisible(false);
    this.toolImg = this.add.image(0, 0, 'tool_clipper').setDisplaySize(156, 156);
    this.toolBox.add(this.toolImg);

    // сердечко-кнопка «Погладить»
    this.bubble = this.add.container(CALM_X, CALM_Y).setDepth(1050).setVisible(false);
    const glow = this.add.circle(0, 0, 66, 0xffc2d8, 0.22);
    this.bubble.add(glow);
    const img = this.add.image(0, 0, 'calm_bubble').setDisplaySize(124, 124);
    this.bubble.add(img);
    this.bubbleLabel = addText(this, 0, 66, 'Погладить', 15, '#D95F86', { stroke: '#FFFFFF', strokeThickness: 5 }).setOrigin(0.5);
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

  private buildHintHand(): void {
    this.hintHand = this.add.image(760, 460, 'hand_hint').setDisplaySize(86, 86).setDepth(1200).setVisible(false).setAlpha(0.95);
  }

  private bindInput(): void {
    this.input.on('pointerup', () => {
      this.petHold = false;
    });
    this.input.on('pointerupoutside', () => {
      this.petHold = false;
    });
    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        if (this.modal.isOpen) {
          const n = this.modal.name;
          if (n === 'shop' || n === 'quests' || n === 'pause' || n === 'howto') this.modal.close();
        } else {
          this.openPause();
        }
      } else if (ev.key === ' ' || ev.code === 'Space') {
        if (!this.modal.isOpen) this.tryPet(this.time.now);
      } else if (ev.key === 'Enter') {
        if (this.modal.isOpen) this.modal.primaryAction?.();
      }
    });
  }

  /* ======================================================================
   *  ВЕРХНЯЯ ПАНЕЛЬ
   * ==================================================================== */

  private buildTopBar(): void {
    const g = this.add.graphics().setDepth(1000);
    g.fillStyle(0xfff8f1, 0.95);
    g.fillRect(0, 0, 1280, 68);
    g.fillStyle(0x6b3f52, 0.1);
    g.fillRect(0, 68, 1280, 7);
    g.lineStyle(3, 0xf3d3c3, 1);
    g.lineBetween(0, 68, 1280, 68);

    // бейдж уровня
    const badge = this.add.graphics().setDepth(1001);
    badge.fillStyle(0xd9ccf7, 1);
    badge.fillCircle(46, 34, 25);
    badge.lineStyle(3, 0xa08be4, 1);
    badge.strokeCircle(46, 34, 25);
    badge.fillStyle(0xffffff, 0.45);
    badge.fillEllipse(39, 23, 22, 11);
    this.topLevelNum = addText(this, 46, 34, '1', 26, '#6A54B0').setOrigin(0.5).setDepth(1002);
    this.topLevelText = addText(this, 82, 21, 'Ур. 1', 16, COLORS.brown).setOrigin(0, 0.5).setDepth(1002);
    this.topXpBar = this.add.graphics().setDepth(1001);

    // монеты
    const pill = this.add.graphics().setDepth(1001);
    pill.fillStyle(0xfff3d0, 1);
    pill.fillRoundedRect(246, 12, 142, 44, 22);
    pill.lineStyle(2.5, 0xf0c97a, 1);
    pill.strokeRoundedRect(246, 12, 142, 44, 22);
    this.add.image(272, 34, 'icon_coin').setDisplaySize(32, 32).setDepth(1002);
    this.topCoinText = addText(this, 294, 34, '0', 22, '#7A5220').setOrigin(0, 0.5).setDepth(1002);

    // звёзды
    const pill2 = this.add.graphics().setDepth(1001);
    pill2.fillStyle(0xefeaFF, 1);
    pill2.fillRoundedRect(400, 12, 120, 44, 22);
    pill2.lineStyle(2.5, 0xc9b8f2, 1);
    pill2.strokeRoundedRect(400, 12, 120, 44, 22);
    this.add.image(424, 34, 'icon_star').setDisplaySize(30, 30).setDepth(1002);
    this.topStarText = addText(this, 444, 34, '0', 22, '#6A54B0').setOrigin(0, 0.5).setDepth(1002);

    // часы и дата
    const clockPill = this.add.graphics().setDepth(1001);
    clockPill.fillStyle(0xffffff, 0.95);
    clockPill.fillRoundedRect(528, 8, 226, 52, 26);
    clockPill.lineStyle(2.5, 0xf0c9b8, 1);
    clockPill.strokeRoundedRect(528, 8, 226, 52, 26);
    this.topSun = this.add.image(556, 34, 'icon_sun').setDisplaySize(30, 30).setDepth(1002);
    this.topClockText = addText(this, 578, 24, '10:00', 24, COLORS.brown).setOrigin(0, 0.5).setDepth(1002);
    this.topDateText = addText(this, 578, 46, '', 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5).setDepth(1002);

    // кнопки
    const questsBtn = new UIButton(this, {
      x: 812,
      y: 34,
      w: 148,
      h: 44,
      icon: 'icon_quest',
      label: 'Задания',
      color: 'cream',
      fontSize: 17,
      radius: 22,
      onClick: () => this.openQuests(),
    });
    questsBtn.setDepth(1005);
    this.questBadge = this.add.container(812 + 62, 34 - 18).setDepth(1010).setVisible(false);
    const qbg = this.add.graphics();
    qbg.fillStyle(0xe84f7a, 1);
    qbg.fillCircle(0, 0, 11);
    qbg.lineStyle(2.5, 0xffffff, 1);
    qbg.strokeCircle(0, 0, 11);
    this.questBadge.add(qbg);
    this.questBadgeText = addText(this, 0, 0, '1', 13, '#FFFFFF').setOrigin(0.5);
    this.questBadge.add(this.questBadgeText);

    const shopBtn = new UIButton(this, {
      x: 968,
      y: 34,
      w: 164,
      h: 44,
      icon: 'icon_shop',
      label: 'Улучшения',
      color: 'cream',
      fontSize: 17,
      radius: 22,
      onClick: () => this.openShop(),
    });
    shopBtn.setDepth(1005);
    this.shopBadge = this.add.container(968 + 70, 34 - 18).setDepth(1010).setVisible(false);
    const sbg = this.add.graphics();
    sbg.fillStyle(0xffb52e, 1);
    sbg.fillCircle(0, 0, 11);
    sbg.lineStyle(2.5, 0xffffff, 1);
    sbg.strokeCircle(0, 0, 11);
    this.shopBadge.add(sbg);
    this.shopBadgeText = addText(this, 0, 0, '1', 13, '#7A4E16').setOrigin(0.5);
    this.shopBadge.add(this.shopBadgeText);

    this.soundBtn = iconButton(this, 1172, 34, this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on', () => this.toggleSound(), { size: 46 });
    this.soundBtn.setDepth(1005);
    const pauseBtn = iconButton(this, 1226, 34, 'icon_pause', () => this.openPause(), { size: 46 });
    pauseBtn.setDepth(1005);
  }

  private refreshTopBar(): void {
    const d = this.store.data;
    const bounds = this.xpBounds();
    this.topLevelNum.setText(String(d.level));
    this.topLevelText.setText(`Ур. ${d.level}`);
    this.topXpBar.clear();
    this.topXpBar.fillStyle(0xf3dcd2, 1);
    this.topXpBar.fillRoundedRect(82, 33, 148, 14, 7);
    if (bounds.ratio > 0.01) {
      this.topXpBar.fillStyle(0xffc24a, 1);
      this.topXpBar.fillRoundedRect(82, 33, Math.max(14, 148 * bounds.ratio), 14, 7);
      this.topXpBar.fillStyle(0xffffff, 0.45);
      this.topXpBar.fillRoundedRect(88, 35, Math.max(4, 148 * bounds.ratio - 12), 4, 2);
    }
    this.topCoinText.setText(String(d.coins));
    this.topStarText.setText(String(d.stars));
    this.topDateText.setText(`День ${d.day} · ${formatDate(d.day)}`);
    this.refreshClockUI();
  }

  private xpBounds(): { ratio: number } {
    return { ratio: levelProgress(this.store.data.xp).ratio };
  }

  private refreshHudBadges(): void {
    const q = this.store.questsClaimable() + this.store.goalsClaimable();
    this.questBadge.setVisible(q > 0);
    this.questBadgeText.setText(String(q));
    // подсказка о доступной покупке
    let canBuy = 0;
    for (const def of UPGRADES) {
      if (this.store.canBuyUpgrade(def.id).ok) canBuy++;
    }
    this.shopBadge.setVisible(canBuy > 0);
    this.shopBadgeText.setText('!');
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
    const img = this.soundBtn.list.find((o) => o instanceof Phaser.GameObjects.Image) as Phaser.GameObjects.Image | undefined;
    img?.setTexture(muted ? 'icon_sound_off' : 'icon_sound_on');
  }

  private refreshClockUI(): void {
    const str = formatClock(this.clock);
    if (str !== this.lastClockStr) {
      this.lastClockStr = str;
      this.topClockText.setText(str);
    }
    const t = themeForClock(this.clock);
    if (t !== this.theme) this.setTheme(t);
  }

  private setTheme(t: ThemeId): void {
    this.theme = t;
    const next = this.add.image(640, 360, `bg_${t}`).setDepth(1).setAlpha(0);
    this.tweens.add({
      targets: next,
      alpha: 1,
      duration: 900,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.bgCur) this.bgCur.destroy();
        this.bgCur = next;
        next.setDepth(0).setAlpha(1);
      },
    });
    this.topSun.setTexture(t === 'night' ? 'icon_moon' : 'icon_sun');
  }

  private setClockInstant(minute: number): void {
    this.clock = minute;
    this.lastClockStr = '';
    this.refreshClockUI();
    const t = themeForClock(minute);
    if (t !== this.theme) {
      this.theme = t;
      if (this.bgCur) this.bgCur.destroy();
      this.bgCur = this.add.image(640, 360, `bg_${t}`).setDepth(0);
      this.topSun.setTexture(t === 'night' ? 'icon_moon' : 'icon_sun');
    }
  }

  private tickClock(dt: number): void {
    if (this.fastForwarding) return;
    const end = this.store.dayEndMinute();
    if (this.clock >= end) {
      this.closing = true;
      return;
    }
    this.clock = Math.min(end, this.clock + dt * MIN_PER_SEC);
    if (this.clock >= end) this.closing = true;
    this.refreshClockUI();
  }

  private fastForwardTo(target: number): Promise<void> {
    return new Promise((resolve) => {
      const start = this.clock;
      if (target <= start + 0.5) {
        resolve();
        return;
      }
      this.fastForwarding = true;
      const dur = Phaser.Math.Clamp((target - start) * 2.2, 260, 950);
      audio.play('open');
      const proxy = { t: start };
      this.tweens.add({
        targets: proxy,
        t: target,
        duration: dur,
        ease: 'Sine.easeInOut',
        onUpdate: () => {
          this.clock = proxy.t;
          this.refreshClockUI();
        },
        onComplete: () => {
          this.clock = target;
          this.fastForwarding = false;
          this.refreshClockUI();
          resolve();
        },
      });
    });
  }

  /* ======================================================================
   *  КАРТОЧКА КЛИЕНТА (КЛИПБОРД)
   * ==================================================================== */

  private buildClipboard(): void {
    const g = this.add.graphics().setDepth(1000);
    drawPanel(g, 16, 352, 314, 300, { radius: 26, fill: 0xfffbf6, fillAlpha: 0.96, border: 0xefc8b6 });
    // «зажим» планшета
    g.fillStyle(0xffb6cc, 1);
    g.fillRoundedRect(140, 342, 66, 20, 10);
    g.lineStyle(2.5, 0xe885a4, 1);
    g.strokeRoundedRect(140, 342, 66, 20, 10);
    g.fillStyle(0xfff8f2, 1);
    g.fillCircle(173, 352, 5);

    addText(this, 32, 366, 'КЛИЕНТ', 13, '#B48C7C', { fontStyle: 'normal' }).setDepth(1001);

    // аватар с круглой маской
    const avBg = this.add.graphics().setDepth(1001);
    avBg.fillStyle(0xffe9ef, 1);
    avBg.fillCircle(74, 432, 46);
    avBg.lineStyle(3.5, 0xf4a7bc, 1);
    avBg.strokeCircle(74, 432, 46);
    this.clipAvatar = this.add.image(74, 432, avatarKey('luna')).setDisplaySize(88, 88).setDepth(1002);
    const maskShape = this.make.graphics({}, false);
    maskShape.fillStyle(0xffffff, 1);
    maskShape.fillCircle(74, 432, 43);
    this.clipAvatar.setMask(maskShape.createGeometryMask());

    this.clipName = addText(this, 132, 394, '', 25, COLORS.brown).setDepth(1002);
    this.clipBreed = addText(this, 132, 428, '', 13.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 184 }, lineSpacing: 1 }).setDepth(1002);

    this.clipTriggers = this.add.container(0, 0).setDepth(1002);

    // этапы
    const rowsY = [528, 558];
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const x = col === 0 ? 32 : 172;
      const y = rowsY[Math.floor(i / 2)];
      const dot = this.add.graphics().setDepth(1001);
      const label = addText(this, x + 22, y, STAGE_LABELS[i], 15, COLORS.brown).setOrigin(0, 0.5).setDepth(1001);
      this.clipStageDots.push(dot);
      this.clipStageLabels.push(label);
    }

    addText(this, 32, 586, 'Спокойствие', 13, '#B48C7C', { fontStyle: 'normal' }).setDepth(1001);
    this.add.image(43, 618, 'icon_heart').setDisplaySize(24, 24).setDepth(1001);
    this.clipCalmBar = this.add.graphics().setDepth(1001);
    this.clipCalmText = addText(this, 304, 618, '—', 18, COLORS.pinkDeep).setOrigin(1, 0.5).setDepth(1001);
  }

  private refreshClipboardEmpty(): void {
    this.clipAvatar.setVisible(false);
    this.clipName.setText('Ждём клиента');
    this.clipBreed.setText('Ждём нового гостя');
    this.clipTriggers.removeAll(true);
    this.setStageStates(-1);
    this.drawCalm(0);
    this.clipCalmText.setText('—');
  }

  private refreshClipboardFor(def: PetDef, _stage: StageId): void {
    this.clipAvatar.setTexture(avatarKey(def.id)).setVisible(true);
    this.clipName.setText(def.name);
    this.clipBreed.setText(def.breed);
    this.clipTriggers.removeAll(true);
    let cx = 32;
    for (const t of def.triggers) {
      const tr = TRIGGERS[t];
      const w = this.addChip(this.clipTriggers, cx, 496, tr.icon, tr.label, tr.bg, tr.fg);
      cx += w + 6;
    }
    this.setStageStates(0);
    this.drawCalm(0);
  }

  /** Маленькая цветная «фишка» с иконкой. Возвращает ширину. */
  private addChip(
    parent: Phaser.GameObjects.Container,
    x: number,
    y: number,
    icon: string,
    label: string,
    bg: string,
    fg: string,
  ): number {
    const t = this.add.text(0, 0, label, { fontFamily: 'Nunito, Segoe UI, Arial Rounded MT Bold, sans-serif', fontSize: '13px', fontStyle: 'bold', color: fg });
    const w = 26 + t.width + 10;
    const g = this.add.graphics();
    g.fillStyle(hex(bg), 1);
    g.fillRoundedRect(x, y - 14, w, 28, 14);
    g.lineStyle(2, hex(fg), 0.35);
    g.strokeRoundedRect(x, y - 14, w, 28, 14);
    parent.add(g);
    const ic = this.add.image(x + 16, y, icon).setDisplaySize(17, 17);
    parent.add(ic);
    t.setPosition(x + 26, y).setOrigin(0, 0.5);
    parent.add(t);
    return w;
  }

  private stageIndex(stage: StageId): number {
    switch (stage) {
      case 'cut':
        return 0;
      case 'wash':
        return 1;
      case 'towel':
        return 2;
      case 'dry':
      case 'cabinet':
        return 3;
      case 'finish':
        return 4;
      default:
        return -1;
    }
  }

  private setStageStates(activeIndex: number): void {
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const x = (col === 0 ? 32 : 172) + 9;
      const y = i < 2 ? 528 : 558;
      const dot = this.clipStageDots[i];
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
      label.setColor(state === 'active' ? COLORS.brown : state === 'done' ? '#7A9A8C' : '#B9A79C');
      label.setFontStyle(state === 'active' ? 'bold' : 'normal');
    }
  }

  private refreshClipboardStages(): void {
    const c = this.current;
    this.setStageStates(c ? this.stageIndex(c.stage) : -1);
  }

  private drawCalm(calm: number): void {
    const pct = Math.round(Phaser.Math.Clamp(calm, 0, 100));
    if (pct === this.lastCalmDrawn) return;
    this.lastCalmDrawn = pct;
    const g = this.clipCalmBar;
    g.clear();
    g.fillStyle(0xf3dcd2, 1);
    g.fillRoundedRect(62, 609, 196, 18, 9);
    if (pct > 0) {
      const color = pct > 60 ? 0x7fd3a8 : pct > 30 ? 0xffc24a : 0xf27f8f;
      g.fillStyle(color, 1);
      g.fillRoundedRect(62, 609, Math.max(16, 196 * (pct / 100)), 18, 9);
      g.fillStyle(0xffffff, 0.4);
      g.fillRoundedRect(68, 611, Math.max(6, 196 * (pct / 100) - 14), 5, 2.5);
    }
    g.lineStyle(2, 0xe6c5b8, 1);
    g.strokeRoundedRect(62, 609, 196, 18, 9);
    this.clipCalmText.setText(`${pct}%`);
    this.clipCalmText.setColor(pct > 60 ? '#3E9F7C' : pct > 30 ? '#B0791E' : '#D9506E');
  }

  /* ======================================================================
   *  НИЖНЯЯ ПОДСКАЗКА
   * ==================================================================== */

  private buildPromptBar(): void {
    const g = this.add.graphics().setDepth(1000);
    drawPanel(g, 330, 654, 620, 58, { radius: 29, fill: 0xfff9f2, fillAlpha: 0.94, border: 0xefc8b6 });
    this.promptIcon = this.add.image(364, 683, 'icon_paw').setDisplaySize(40, 40).setDepth(1001);
    this.promptHint = addText(this, 394, 683, '', 17, COLORS.brown).setOrigin(0, 0.5).setDepth(1001);
    this.promptBarFill = this.add.graphics().setDepth(1001);
    this.promptPct = addText(this, 918, 683, '', 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5).setDepth(1001);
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
    this.promptColor = color;
    const pctStr = `${Math.round(p * 100)}%`;
    const key = `${Math.round(p * 200)}_${color}`;
    if (key !== this.lastPromptBarKey) {
      this.lastPromptBarKey = key;
      const g = this.promptBarFill;
      g.clear();
      g.fillStyle(0xf3dcd2, 1);
      g.fillRoundedRect(762, 674, 132, 18, 9);
      if (p > 0.005) {
        g.fillStyle(color, 1);
        g.fillRoundedRect(762, 674, Math.max(14, 132 * p), 18, 9);
        g.fillStyle(0xffffff, 0.42);
        g.fillRoundedRect(768, 677, Math.max(4, 132 * p - 12), 5, 2.5);
      }
      g.lineStyle(2, 0xe6c5b8, 1);
      g.strokeRoundedRect(762, 674, 132, 18, 9);
    }
    if (pctStr !== this.lastPromptPct) {
      this.lastPromptPct = pctStr;
      this.promptPct.setText(pctStr);
    }
  }

  private setPromptFor(c: ClientRuntime): void {
    const name = c.def.name;
    if (c.panicked) {
      this.setPrompt(`${name} в панике! Скорее погладь!`, c.calm / 100, 'icon_warning', 0xf27f8f);
      return;
    }
    switch (c.stage) {
      case 'cut':
        this.setPrompt(`Зажми и води машинкой по шерсти ${name}`, 1 - c.fur, 'icon_clipper', 0xf59bb0);
        break;
      case 'wash':
        this.setPrompt('Намыль и смой грязь губкой', 1 - c.dirt, 'icon_sponge', 0x7fc7f0);
        break;
      case 'towel':
        this.setPrompt('Вытри питомца пушистым полотенцем', 1 - c.wet, 'icon_towel', 0x7fd3a8);
        break;
      case 'dry':
        if (c.dryMethod === 'cabinet') this.setPrompt('Тихий шкаф сушит и успокаивает…', 1 - c.dry, 'icon_cabinet', 0xb7a3ef);
        else this.setPrompt('Суши феном — следи за спокойствием!', 1 - c.dry, 'icon_dryer', 0xb7a3ef);
        break;
      case 'cabinet':
        this.setPrompt('Тихий шкаф сушит и успокаивает…', 1 - c.dry, 'icon_cabinet', 0xb7a3ef);
        break;
      case 'finish':
        this.setPrompt(`${name} сияет от счастья!`, 1, 'icon_heart', 0xf59bb0);
        break;
      default:
        this.setPrompt('Клиент входит в салон…', 0, 'icon_paw', 0x7fd3a8);
    }
  }

  /* ======================================================================
   *  ИГРОВОЙ ЦИКЛ
   * ==================================================================== */

  override update(time: number, delta: number): void {
    // ограничение 0.1 с защищает от «прыжков» после сворачивания вкладки,
    // но не замедляет игру на слабых устройствах (10+ fps)
    const rawDt = Math.min(delta / 1000, 0.1);
    const dt = rawDt * this.timeScale;
    this.pet.update(dt);
    this.updateTool(rawDt);
    this.updateBubble(time);

    if (this.modal.isOpen) {
      this.stopWorkLoop();
      return;
    }
    if (!this.started) return;

    this.tickClock(dt);

    const c = this.current;
    if (!c) return;

    // удержание сердечка — авто-поглаживания
    const p = this.input.activePointer;
    if (this.petHold && p.isDown && this.isOverBubble(p.x, p.y)) this.tryPet(time);

    // паника: таймер восстановления
    if (c.panicked) {
      c.panicTimer -= dt;
      if (c.panicTimer <= 0) {
        c.panicked = false;
        c.calm = Math.max(c.calm, 22);
        c.stressTimer = 2.6;
        if (c.stage === 'wash' || c.stage === 'dry') this.fx.floatText(STAGE_X, 280, 'Успокоился…', '#8A6A58', 24, '#FFFFFF');
      }
    }

    if (this.transitioning) {
      this.setPromptFor(c);
      return;
    }

    switch (c.stage) {
      case 'cut':
      case 'wash':
      case 'towel':
        this.updateWorkStage(c, dt);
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
    this.updateHints(c, time);
  }

  private updateWorkStage(c: ClientRuntime, dt: number): void {
    const p = this.input.activePointer;
    const inZone = WORK_RECT.contains(p.x, p.y);
    const working = p.isDown && inZone && !this.petHold && !c.panicked && !this.modal.isOpen;
    const moved = Phaser.Math.Distance.Between(p.x, p.y, this.lastPtrX, this.lastPtrY) > 1.4;
    this.lastPtrX = p.x;
    this.lastPtrY = p.y;

    this.setWorkLoop(working ? this.loopForStage(c) : null);
    const b = this.store.bonuses;

    if (working) {
      c.stageTime += dt;
      c.totalTime += dt;
      const speed = c.stage === 'cut' ? b.cutSpeed : c.stage === 'wash' ? b.washSpeed : c.stage === 'towel' ? b.towelSpeed : b.dryerSpeed;
      const base = c.stage === 'cut' ? 1 / 9.5 : c.stage === 'wash' ? 1 / 10.5 : c.stage === 'towel' ? 1 / 7 : 1 / 9.5;
      let rate = base * speed * b.staffSpeed * (moved ? 1.2 : 0.9);
      if (c.calm <= 25) rate *= 0.55;

      if (c.stage === 'cut') c.fur = Math.max(0, c.fur - rate * dt);
      else if (c.stage === 'wash') c.dirt = Math.max(0, c.dirt - rate * dt);
      else if (c.stage === 'towel') c.wet = Math.max(0, c.wet - rate * dt);
      else c.dry = Math.max(0, c.dry - rate * dt);

      this.fxTimer -= dt;
      if (this.fxTimer <= 0) {
        this.fxTimer = 0.08;
        const px = Phaser.Math.Clamp(p.x, 560, 720);
        const py = Phaser.Math.Clamp(p.y, 290, 480);
        if (c.stage === 'cut') {
          this.fx.fur(px, py, 3);
          if (Math.random() < 0.3) audio.play('snip');
        } else if (c.stage === 'wash') {
          this.fx.foam(px, py, 2);
          this.fx.bubbles(px, py + 30, 1);
          if (Math.random() < 0.35) audio.play('foam');
        } else if (c.stage === 'towel') {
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
    if (name) audio.startLoop(name);
  }

  private stopWorkLoop(): void {
    this.setWorkLoop(null);
  }

  private updateCalmMeters(c: ClientRuntime, dt: number, working: boolean): void {
    const b = this.store.bonuses;
    const d = c.def;
    let activeTrigger = false;
    if (working) {
      let decay = 1;
      if (c.stage === 'cut') decay = 1.0;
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
      decay *= b.calmDecay;
      if (c.calm <= 25) decay *= 1.25;
      c.calm = Math.max(0, c.calm - decay * dt);
    } else if (!c.panicked) {
      c.calm = Math.max(0, c.calm - 0.3 * b.calmDecay * dt);
    }
    c.calmSum += c.calm * dt;
    c.calmTime += dt;

    // внезапные «капризы»: питомец нервничает
    c.stressTimer -= dt;
    if (c.stressTimer <= 0 && !c.panicked) {
      const interval = Phaser.Math.FloatBetween(3.8, 5.6) * (activeTrigger ? 0.62 : 1) * (c.calm < 35 ? 0.72 : 1);
      c.stressTimer = Phaser.Math.Clamp(interval, 1.5, 6.2);
      if (working) {
        const drop = activeTrigger ? 9 : 4;
        c.calm = Math.max(0, c.calm - drop);
        this.fx.floatText(STAGE_X + 104, 276, `−${drop}`, '#E8688E', 28, '#FFFFFF');
        audio.play('whine');
        if (activeTrigger) {
          const word = c.stage === 'dry' ? 'Шумно!' : c.stage === 'wash' ? 'Вода!' : 'Ой!';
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
    this.fx.floatText(STAGE_X, 268, 'Паника!', '#E0567E', 38, '#FFFFFF');
    this.fx.pulse(STAGE_X, 360, 0xff7090, 60, 2.4);
    this.cameras.main.shake(240, 0.006);
    this.store.requestSave();
  }

  private checkStageProgress(c: ClientRuntime): void {
    if (this.transitioning) return;
    if (c.stage === 'cut' && c.fur <= 0) {
      c.fur = 0;
      this.completeStage('wash', 'Стрижка готова!');
    } else if (c.stage === 'wash' && c.dirt <= 0) {
      c.dirt = 0;
      c.wet = 1;
      this.completeStage('towel', 'Чистюля!');
    } else if (c.stage === 'towel' && c.wet <= 0) {
      c.wet = 0;
      this.completeStage('dry', 'Вытерли насухо!');
    } else if (c.stage === 'dry' && c.dryMethod === 'dryer' && c.dry <= 0) {
      c.dry = 0;
      this.completeDry();
    }
  }

  private completeStage(next: StageId, label: string): void {
    if (this.transitioning) return;
    const c = this.current;
    if (!c) return;
    this.transitioning = true;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.fx.sparkles(STAGE_X, 360, 10);
    this.fx.pulse(STAGE_X, 380, 0xffd35c, 60, 2.2);
    audio.play('stage');
    this.fx.floatText(STAGE_X, 286, label, '#FFFFFF', 34);
    this.pet.hop(20, 240);
    // фиксируем итог этапа
    if (c.stage === 'cut') c.fur = 0;
    if (c.stage === 'wash') {
      c.dirt = 0;
      c.wet = 1;
    }
    if (c.stage === 'towel') c.wet = 0;
    this.setStageStates(this.stageIndex(c.stage) + 1);
    this.time.delayedCall(430, () => {
      if (this.current !== c) return;
      this.transitioning = false;
      if (next === 'dry') this.openDryChoice();
      else this.setStage(next);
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
    this.finishClient(c);
  }

  /* ======================================================================
   *  ЭТАПЫ И ОБОРУДОВАНИЕ
   * ==================================================================== */

  private hideStations(): void {
    this.stationBack.setVisible(false);
    this.stationFront.setVisible(false);
    this.matImg.setVisible(false);
  }

  private showStation(backKey: string, bottomY: number, withFront: boolean): void {
    this.stationBack.setTexture(backKey).setPosition(STAGE_X, bottomY).setOrigin(0.5, 1).setVisible(true);
    if (withFront) {
      const frontKey = backKey === 'eq_tub_back' ? 'eq_tub_front' : 'eq_cab_front';
      this.stationFront.setTexture(frontKey).setPosition(STAGE_X, bottomY).setOrigin(0.5, 1).setVisible(true);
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
    this.toolBox.setVisible(true);
  }

  private setStage(stage: StageId): void {
    const c = this.current;
    if (!c) return;
    c.stage = stage;
    c.stageTime = 0;
    this.transitioning = false;
    this.hideStations();
    this.toolBox.setVisible(false);
    switch (stage) {
      case 'cut':
        this.showStation('eq_table', TABLE_BOTTOM_Y, false);
        this.pet.moveTo(STAGE_X, TABLE_FEET_Y, 380, 'Back.easeOut');
        this.showTool('tool_clipper');
        break;
      case 'wash':
        this.showStation('eq_tub_back', TUB_BOTTOM_Y, true);
        this.pet.moveTo(STAGE_X, TUB_FEET_Y, 420, 'Back.easeOut');
        this.showTool('tool_sponge');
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
    if (c.stage === 'cut') {
      wet = 0;
    } else if (c.stage === 'towel') {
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
    this.pet.setOverlays({ dirt, wet, foam }, !snap);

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
    c.calm = Math.min(100, c.calm + (1.2 + b.cabinetCalm) * dt);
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
    const isWorkTool = !!c && (stage === 'cut' || stage === 'wash' || stage === 'towel' || (stage === 'dry' && c.dryMethod === 'dryer'));
    if (!isWorkTool || this.modal.isOpen || this.transitioning) {
      this.toolBox.setVisible(false);
      return;
    }
    this.toolBox.setVisible(true);
    const p = this.input.activePointer;
    const k = Math.min(1, rawDt * 24);
    const tx = this.toolBox.x + (p.x - this.toolBox.x) * k;
    const ty = this.toolBox.y + (p.y - this.toolBox.y) * k;
    const vx = tx - this.toolBox.x;
    this.toolBox.x = tx;
    this.toolBox.y = ty;
    const working = p.isDown && WORK_RECT.contains(p.x, p.y) && !this.petHold;
    let angle = Phaser.Math.Clamp(vx * 1.6, -20, 20);
    if (working) angle += Math.sin(this.time.now / 34) * 7;
    this.toolBox.angle = Phaser.Math.Linear(this.toolBox.angle, angle, 0.3);
    const s = working ? 0.97 + Math.sin(this.time.now / 42) * 0.035 : 0.88;
    this.toolBox.setScale(s);
  }

  private updateBubble(time: number): void {
    const c = this.current;
    const show = !!c && !this.modal.isOpen && c.stage !== 'intro' && c.stage !== 'cabinet' && c.stage !== 'finish';
    this.bubble.setVisible(show);
    if (!c || !show) return;
    const base = 0.86;
    const low = c.calm < 42 || c.panicked;
    this.bubble.setScale(base + Math.sin(time / 280) * 0.03 + (low ? Math.sin(time / 105) * 0.045 : 0));
    const label = c.panicked ? 'Успокоить!' : 'Погладить';
    if (this.bubbleLabel.text !== label) this.bubbleLabel.setText(label);
  }

  private isOverBubble(x: number, y: number): boolean {
    return Phaser.Math.Distance.Between(x, y, CALM_X, CALM_Y) <= BUBBLE_RADIUS + 8;
  }

  private updateHints(c: ClientRuntime, time: number): void {
    const tutorial = !this.store.data.tutorialSeen;
    const workHint = tutorial && c.stage === 'cut' && c.fur > 0.62 && !c.panicked;
    const calmHint = !workHint && !c.panicked && c.calm < 52 && c.petCount === 0 && (c.stage === 'cut' || c.stage === 'wash' || c.stage === 'towel' || c.stage === 'dry');
    if (workHint) {
      this.hintHand.setVisible(true);
      this.hintHand.setTexture('hand_hint').setDisplaySize(86, 86);
      this.hintHand.setPosition(760 + Math.sin(time / 240) * 12, 458 + Math.cos(time / 290) * 7);
      this.hintHand.setFlipX(false);
    } else if (calmHint) {
      this.hintHand.setVisible(true);
      this.hintHand.setTexture('hand_hint').setDisplaySize(80, 80);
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
    if (Math.random() < 0.4) audio.play(d.kind === 'cat' ? 'purr' : 'pop');
    if (d.triggers.includes('love_petting') && Math.random() < 0.5) this.fx.notes(CALM_X - 20, CALM_Y - 40, 1);
    if (!this.store.data.flags.calmTipSeen) {
      this.store.data.flags.calmTipSeen = true;
      this.store.requestSave();
    }
  }

  /* ======================================================================
   *  ПОТОК КЛИЕНТОВ
   * ==================================================================== */

  private clearClient(): void {
    this.flowToken += 1;
    this.current = null;
    this.transitioning = false;
    this.stopWorkLoop();
    audio.stopAllLoops();
    this.cabinetLoopOn = false;
    this.toolBox.setVisible(false);
    this.bubble.setVisible(false);
    this.hintHand.setVisible(false);
    this.hideStations();
    this.pet.setOverlays({ dirt: 0, wet: 0, foam: 0 });
    this.refreshClipboardEmpty();
    this.setPrompt('Салон открыт — ждём следующего гостя…', 0, 'icon_paw', 0x7fd3a8);
  }

  private async startNextClient(token: number): Promise<void> {
    if (token !== this.flowToken) return;
    if (this.slotIndex >= this.schedule.length) {
      this.endDay();
      return;
    }
    const slot = this.schedule[this.slotIndex];
    if (this.clock < slot.minute) await this.fastForwardTo(slot.minute);
    if (token !== this.flowToken) return;
    if (this.closing || this.clock >= this.store.dayEndMinute()) {
      this.endDay();
      return;
    }
    const def = PETS[slot.petId];
    this.slotIndex += 1;

    // готовим питомца у входа
    this.hideStations();
    this.toolBox.setVisible(false);
    this.pet.setPet(def.id);
    this.pet.root.setPosition(150, FLOOR_FEET_Y);
    this.pet.setOverlays({ dirt: 1, wet: 0, foam: 0 }, false);
    this.pet.setVisible(true);
    this.refreshClipboardFor(def, 'intro');
    this.setStageStates(-1);
    this.current = {
      petId: def.id,
      def,
      slot,
      stage: 'intro',
      fur: 1,
      dirt: 1,
      wet: 1,
      dry: 1,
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
    };
    this.drawCalm(78);
    this.setPromptFor(this.current);
    this.pet.moveTo(STAGE_X, FLOOR_FEET_Y, 720, 'Sine.easeInOut', () => {
      if (token !== this.flowToken || !this.current) return;
      audio.play(def.kind === 'cat' ? 'meow' : 'bark');
      this.pet.hop(18, 220);
      this.openIntroCard(def);
    });
  }

  private openIntroCard(def: PetDef): void {
    const w = 690;
    const h = 520;
    this.modal.open({
      name: 'intro',
      w,
      h,
      build: (content) => {
        const title = addText(this, 0, -h / 2 + 46, 'Новый клиент!', 36, COLORS.pinkDeep);
        title.setOrigin(0.5);
        content.add(title);

        // аватар и имя
        const av = this.add.image(-w / 2 + 118, -h / 2 + 160, avatarKey(def.id)).setDisplaySize(136, 136);
        content.add(av);
        const frame = this.add.graphics();
        frame.lineStyle(5, 0xf4a7bc, 1);
        frame.strokeRoundedRect(-w / 2 + 44, -h / 2 + 86, 148, 148, 34);
        content.add(frame);
        const nm = addText(this, -w / 2 + 214, -h / 2 + 140, def.name, 38, COLORS.brown).setOrigin(0, 0.5);
        content.add(nm);
        const br = addText(this, -w / 2 + 214, -h / 2 + 182, def.breed, 20, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
        content.add(br);
        const likes = addText(this, -w / 2 + 214, -h / 2 + 214, `Любит: ${def.likes}`, 16, '#9C8AE0', { fontStyle: 'normal' }).setOrigin(0, 0.5);
        content.add(likes);

        // описание
        const bl = addText(this, -w / 2 + 48, -h / 2 + 268, def.blurb, 18, COLORS.brownSoft, {
          fontStyle: 'normal',
          wordWrap: { width: w - 96 },
          lineSpacing: 3,
        });
        content.add(bl);

        // особенности
        const tl = addText(this, -w / 2 + 48, -h / 2 + 336, 'Особенности:', 16, COLORS.brown).setOrigin(0, 0.5);
        content.add(tl);
        let cx = -w / 2 + 160;
        for (const tId of def.triggers) {
          const tr = TRIGGERS[tId];
          const labelText = this.add.text(0, 0, tr.label, { fontFamily: 'Nunito, Segoe UI, Arial Rounded MT Bold, sans-serif', fontSize: '16px', fontStyle: 'bold', color: tr.fg });
          const chipW = 36 + labelText.width + 16;
          const g = this.add.graphics();
          g.fillStyle(hex(tr.bg), 1);
          g.fillRoundedRect(cx, -h / 2 + 319, chipW, 34, 17);
          g.lineStyle(2.5, hex(tr.fg), 0.4);
          g.strokeRoundedRect(cx, -h / 2 + 319, chipW, 34, 17);
          content.add(g);
          content.add(this.add.image(cx + 21, -h / 2 + 336, tr.icon).setDisplaySize(20, 20));
          labelText.setPosition(cx + 36, -h / 2 + 336).setOrigin(0, 0.5);
          content.add(labelText);
          cx += chipW + 10;
        }

        // совет
        const tipText = def.triggers.length
          ? `Совет: ${def.triggers.map((tId) => TRIGGERS[tId].tip).join(' ')}`
          : 'Совет: работай аккуратно и не забывай поглаживать питомца.';
        const tipBox = this.add.graphics();
        drawPanel(tipBox, -w / 2 + 44, -h / 2 + 366, w - 88, 66, {
          radius: 18,
          fill: 0xfff3e0,
          border: 0xf3d3a8,
          shadow: false,
          highlight: false,
          strokeWidth: 2.5,
        });
        content.add(tipBox);
        const tip = addText(this, 0, -h / 2 + 399, tipText, 15, '#8A5E2E', {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: w - 130 },
          lineSpacing: 2,
        }).setOrigin(0.5);
        content.add(tip);

        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 54,
          w: 340,
          h: 64,
          icon: 'icon_scissors',
          label: 'Начать стрижку',
          color: 'pink',
          fontSize: 25,
          onClick: () => this.onIntroStart(),
        });
        content.add(btn);
        this.modal.primaryAction = () => this.onIntroStart();
      },
    });
  }

  private onIntroStart(): void {
    const c = this.current;
    if (!c) {
      this.modal.closeSilent();
      return;
    }
    this.modal.closeSilent();
    this.beginClient(c);
  }

  private beginClient(c: ClientRuntime): void {
    this.pet.setFur('shaggy', false);
    this.pet.setOverlays({ dirt: 1, wet: 0, foam: 0 }, false);
    this.setStage('cut');
    audio.play('stage');
    this.fx.floatText(STAGE_X, 268, 'За работу!', '#FFFFFF', 34);
  }

  /* ======================================================================
   *  ВЫБОР СУШКИ
   * ==================================================================== */

  private openDryChoice(): void {
    const c = this.current;
    if (!c) return;
    this.stopWorkLoop();
    const afraid = c.def.triggers.includes('dryer_fear');
    const impatient = c.def.triggers.includes('impatient');
    const w = 780;
    const h = 480;
    this.modal.open({
      name: 'dryChoice',
      w,
      h,
      build: (content) => {
        const title = addText(this, 0, -h / 2 + 44, 'Как будем сушить?', 34, COLORS.pinkDeep);
        title.setOrigin(0.5);
        content.add(title);
        const sub = addText(this, 0, -h / 2 + 82, `Осталось высушить ${c.def.name}. Выбери способ:`, 17, COLORS.brownSoft, { fontStyle: 'normal' });
        sub.setOrigin(0.5);
        content.add(sub);
        if (afraid) {
          const wt = this.add.text(0, 0, 'Боится фена!', { fontFamily: 'Nunito, Segoe UI, Arial Rounded MT Bold, sans-serif', fontSize: '15px', fontStyle: 'bold', color: '#C06A26' });
          const cw = 40 + wt.width + 14;
          const g = this.add.graphics();
          g.fillStyle(hex('#FFF0DF'), 1);
          g.fillRoundedRect(-cw / 2, -h / 2 + 98, cw, 30, 15);
          g.lineStyle(2, hex('#F6A96B'), 0.7);
          g.strokeRoundedRect(-cw / 2, -h / 2 + 98, cw, 30, 15);
          content.add(g);
          content.add(this.add.image(-cw / 2 + 20, -h / 2 + 113, 'icon_warning').setDisplaySize(18, 18));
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
        content.add(addText(this, xA + cardW / 2, cardTop + 122, 'Обычный фен', 24, COLORS.brown).setOrigin(0.5));
        content.add(
          addText(this, xA + cardW / 2, cardTop + 160, 'Быстро и эффективно, но шумно: спокойствие тает быстрее.', 15, COLORS.brownSoft, {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: cardW - 44 },
            lineSpacing: 2,
          }).setOrigin(0.5, 0),
        );
        if (afraid) {
          content.add(
            addText(this, xA + cardW / 2, cardTop + 226, 'Сильный стресс: боится фена!', 15, '#D0562E', {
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
            label: 'Сушить феном',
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
        content.add(addText(this, xB + cardW / 2, cardTop + 122, 'Тихий сушильный шкаф', 24, COLORS.brown).setOrigin(0.5));
        content.add(
          addText(this, xB + cardW / 2, cardTop + 160, 'Медленнее, зато уютно: питомец отдыхает, а спокойствие растёт.', 15, COLORS.brownSoft, {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: cardW - 44 },
            lineSpacing: 2,
          }).setOrigin(0.5, 0),
        );
        if (impatient) {
          content.add(
            addText(this, xB + cardW / 2, cardTop + 226, 'Нетерпеливым может быть долго', 15, '#B0791E', {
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
            label: 'В сушильный шкаф',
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
   *  ЗАВЕРШЕНИЕ ВИЗИТА И НАГРАДЫ
   * ==================================================================== */

  private finishClient(c: ClientRuntime): void {
    c.stage = 'finish';
    c.stageTime = 0;
    this.toolBox.setVisible(false);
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
      const xpInfo = this.applyReward(result);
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
    if (c.def.triggers.includes('impatient') && c.totalTime <= c.def.parTime) triggerBonus += 5;

    const score = avgCalm - c.panics * 14 + triggerBonus;
    let stars: 1 | 2 | 3;
    if (score >= 74 && c.panics === 0) stars = 3;
    else if (score >= 46 && c.panics <= 1) stars = 2;
    else stars = 1;

    const starMult = stars === 3 ? 1.35 : stars === 2 ? 1.0 : 0.7;
    const base = c.def.reward;
    let coins = base * starMult * b.rewardMult;
    const tipRate =
      (avgCalm >= 85 ? 0.15 : 0) + b.staffTip + (c.totalTime <= c.def.parTime ? 0.05 : 0);
    const nightMult = c.slot.night ? 1.25 : 1;
    const total = Math.max(1, Math.round((coins + coins * tipRate) * nightMult));
    const tip = Math.round(total - Math.round(coins * nightMult));
    const xp = Math.round(total * 0.55 + stars * 8 + c.def.triggers.length * 2);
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
    };
  }

  private applyReward(r: RewardResult): { oldLevel: number; newLevel: number; leveledUp: boolean } {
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
    const xpInfo = s.addXp(r.xp);
    if (!d.tutorialSeen && d.servedToday >= 1) d.tutorialSeen = true;
    this.refreshTopBar();
    this.refreshHudBadges();
    void s.saveNow();
    return xpInfo;
  }

  private openResult(c: ClientRuntime, r: RewardResult): void {
    const w = 760;
    const h = 610;
    const b = this.store.bonuses;
    void b;
    this.modal.open({
      name: 'result',
      w,
      h,
      build: (content) => {
        const head =
          r.stars === 3 ? 'Идеальная работа!' : r.stars === 2 ? 'Хорошая работа!' : 'Можно и лучше!';
        const title = addText(this, 0, -h / 2 + 48, head, 36, COLORS.pinkDeep);
        title.setOrigin(0.5);
        content.add(title);

        // звёзды
        const starY = -h / 2 + 136;
        [-104, 0, 104].forEach((sx, i) => {
          const base = this.add.image(sx, starY, 'icon_star').setDisplaySize(88, 88).setAlpha(0.32).setTint(0xb9a89e);
          content.add(base);
          if (i < r.stars) {
            const lit = this.add.image(sx, starY, 'icon_star').setDisplaySize(96, 96);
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
        const statsLine = `Спокойствие: ${r.avgCalm}% · Время: ${r.elapsed} с · Паник: ${r.panics}`;
        content.add(addText(this, -w / 2 + 204, -h / 2 + 314, statsLine, 15, '#8A6A58', { fontStyle: 'normal' }).setOrigin(0, 0.5));

        // отзыв
        const reviewY = -h / 2 + 352;
        const box = this.add.graphics();
        drawPanel(box, -w / 2 + 46, reviewY, w - 92, 88, {
          radius: 22,
          fill: 0xfff4ea,
          border: 0xf3d3c0,
          shadow: false,
          highlight: false,
          strokeWidth: 2.5,
        });
        content.add(box);
        const rev = addText(this, 0, reviewY + 44, `«${r.review}»`, 18, COLORS.brown, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: w - 140 },
          lineSpacing: 2,
        }).setOrigin(0.5);
        content.add(rev);

        // награды
        const rewY = reviewY + 128;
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
        content.add(addText(this, 80, rewY, `+${r.xp} опыта`, 26, '#7E68C8').setOrigin(0, 0.5));

        // бонусы-подписи
        const bonusBits: string[] = [];
        if (r.tip > 0) bonusBits.push(`чаевые +${r.tip}`);
        if (r.triggerBonus > 0) bonusBits.push(`учёт характера +${r.triggerBonus}`);
        if (r.night) bonusBits.push('ночная смена ×1.25');
        if (bonusBits.length > 0) {
          content.add(
            addText(this, 0, rewY + 40, bonusBits.join(' · '), 15, '#3E9F7C', { fontStyle: 'normal', align: 'center' }).setOrigin(0.5),
          );
        }

        // кнопка
        const hasMore = this.slotIndex < this.schedule.length;
        const nextLabel = hasMore && !this.closing ? 'Следующий клиент' : 'Завершить день';
        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 42,
          w: 360,
          h: 64,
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
    const token = ++this.flowToken;
    void this.startNextClient(token);
  }

  private openLevelUp(from: number, to: number): void {
    const w = 640;
    const h = 480;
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
        const title = addText(this, 0, -h / 2 + 52, 'Новый уровень!', 38, '#B0791E');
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
          lines.push(unlock ? `${l} уровень: ${unlock}` : `Уровень ${l} достигнут!`);
        }
        let y = -h / 2 + 224;
        for (const line of lines) {
          const t = addText(this, 0, y, line, 20, COLORS.brown, { align: 'center', wordWrap: { width: w - 110 }, lineSpacing: 2 }).setOrigin(0.5);
          content.add(t);
          y += Math.max(34, t.height + 10);
        }
        content.add(addText(this, 0, Math.min(y + 6, h / 2 - 112), `Награда за уровень: +${bonusCoins} монет`, 18, '#4FA987').setOrigin(0.5));

        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 54,
          w: 280,
          h: 62,
          label: 'Здорово!',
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
    const lvl = this.store.data.level;
    for (let l = lvl + 1; l <= MAX_LEVEL; l++) {
      if (LEVEL_UNLOCKS[l]) return `На ${l} уровне: ${LEVEL_UNLOCKS[l].toLowerCase()}`;
    }
    return '';
  }

  private endDay(): void {
    this.flowToken += 1;
    this.clearClient();
    this.hooks.gameplayStop();
    const d = this.store.data;
    const served = d.servedToday;
    const stars = d.dayStars;
    const best = d.dayBestStars;
    const panics = this.dayPanics;
    let bonus = 0;
    const perfect = served >= 3 && panics === 0;
    if (perfect) {
      bonus = 50;
      this.store.addCoins(bonus);
      d.stats.perfectDays += 1;
    }
    const coins = d.dayCoins;
    void this.store.saveNow();
    this.refreshTopBar();
    this.refreshHudBadges();

    const w = 780;
    const h = 600;
    this.modal.open({
      name: 'summary',
      w,
      h,
      build: (content) => {
        addModalHeader(content, this, w, h, `День ${d.day} завершён!`, formatDate(d.day));
        const rows: Array<[string, string, string]> = [
          ['icon_paw', 'Обслужено питомцев', `${served}`],
          ['icon_coin', 'Заработано монет', `${coins}`],
          ['icon_star', 'Собрано звёзд', `${stars}`],
          ['icon_trophy', 'Лучший рейтинг', best > 0 ? '★'.repeat(best) + '☆'.repeat(3 - best) : '—'],
          ['icon_warning', 'Паник за день', `${panics}`],
        ];
        rows.forEach(([icon, label, val], i) => {
          const y = -h / 2 + 132 + i * 50;
          const g = this.add.graphics();
          drawPanel(g, -w / 2 + 64, y - 21, w - 128, 42, {
            radius: 16,
            fill: 0xffffff,
            fillAlpha: 0.75,
            border: 0xf0d5c6,
            shadow: false,
            highlight: false,
            strokeWidth: 2,
          });
          content.add(g);
          content.add(this.add.image(-w / 2 + 96, y, icon).setDisplaySize(28, 28));
          content.add(addText(this, -w / 2 + 122, y, label, 19, COLORS.brown).setOrigin(0, 0.5));
          content.add(addText(this, w / 2 - 90, y, val, 22, COLORS.pinkDeep).setOrigin(1, 0.5));
        });
        const noteY = -h / 2 + 132 + rows.length * 50 + 18;
        if (perfect) {
          content.add(
            addText(this, 0, noteY, `Идеальный день! Ни одной паники — бонус +${bonus} монет!`, 19, '#3E9F7C', {
              align: 'center',
              wordWrap: { width: w - 110 },
              lineSpacing: 2,
            }).setOrigin(0.5, 0),
          );
        } else {
          content.add(addText(this, 0, noteY + 4, 'Завтра салон снова откроется в 10:00 и ждёт гостей!', 18, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5, 0));
        }
        const hint = this.nextUnlockHint();
        if (hint) {
          content.add(addText(this, 0, noteY + 40, hint, 16, '#7E68C8', { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 110 } }).setOrigin(0.5, 0));
        }
        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 56,
          w: 320,
          h: 64,
          icon: 'icon_sun',
          label: 'Новый день',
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
    this.store.startNewDay();
    this.slotIndex = 0;
    this.dayPanics = 0;
    this.closing = false;
    this.schedule = this.store.currentSchedule();
    this.clearClient();
    this.setClockInstant(OPEN_MINUTE);
    this.refreshDecor();
    this.refreshStaff();
    this.refreshTopBar();
    this.refreshHudBadges();
    this.setStageStates(-1);
    const d = this.store.data;
    showToast(this, `День ${d.day} · ${formatDate(d.day)} — салон открыт!`, { icon: 'icon_calendar', y: 96 });
    audio.play('open');
    void this.store.saveNow();
    const token = ++this.flowToken;
    this.time.delayedCall(700, () => {
      if (!this.modal.isOpen) void this.startNextClient(token);
    });
  }

  /* ======================================================================
   *  ПАУЗА И «КАК ИГРАТЬ»
   * ==================================================================== */

  private openPause(): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    const w = 520;
    const h = 540;
    this.modal.open({
      name: 'pause',
      w,
      h,
      build: (content) => {
        addModalHeader(content, this, w, h, 'Пауза');
        const y0 = -h / 2 + 122;
        const step = 72;
        content.add(
          new UIButton(this, {
            x: 0,
            y: y0,
            w: 330,
            h: 60,
            icon: 'icon_play',
            label: 'Продолжить',
            color: 'pink',
            fontSize: 24,
            onClick: () => this.modal.close(),
          }),
        );
        content.add(
          new UIButton(this, {
            x: 0,
            y: y0 + step,
            w: 330,
            h: 56,
            icon: 'icon_info',
            label: 'Как играть',
            color: 'cream',
            fontSize: 21,
            onClick: () => {
              this.modal.closeSilent();
              openHowToModal(this.modal, this, () => this.openPause(), 900, 640);
            },
          }),
        );
        const sound = new UIButton(this, {
          x: 0,
          y: y0 + step * 2,
          w: 330,
          h: 56,
          icon: this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on',
          label: this.store.data.muted ? 'Звук: выключен' : 'Звук: включён',
          color: 'cream',
          fontSize: 21,
          onClick: () => {
            this.toggleSound();
            const muted = this.store.data.muted;
            sound.setLabel(muted ? 'Звук: выключен' : 'Звук: включён');
            sound.setIcon(muted ? 'icon_sound_off' : 'icon_sound_on');
          },
        });
        content.add(sound);
        content.add(
          new UIButton(this, {
            x: 0,
            y: y0 + step * 3,
            w: 330,
            h: 56,
            icon: 'icon_home',
            label: 'В главное меню',
            color: 'cream',
            fontSize: 21,
            onClick: () => {
              void this.store.saveNow();
              this.hooks.gameplayStop();
              audio.stopAllLoops();
              this.modal.closeSilent();
              this.scene.start('Menu');
            },
          }),
        );
        const note = addText(this, 0, h / 2 - 34, 'Прогресс сохраняется автоматически', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5);
        content.add(note);
        this.modal.primaryAction = () => this.modal.close();
      },
    });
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
      build: (content) => {
        addModalHeader(content, this, w, h, 'Улучшения салона');
        addCloseButton(content, this, w, h, () => this.modal.close());

        // монеты в шапке
        const hc = this.add.image(w / 2 - 196, -h / 2 + 44, 'icon_coin').setDisplaySize(30, 30);
        content.add(hc);
        const hcText = addText(this, w / 2 - 174, -h / 2 + 44, '0', 22, '#7A5220').setOrigin(0, 0.5);
        content.add(hcText);
        refreshers.push(() => hcText.setText(String(this.store.data.coins)));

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
          const effT = addText(this, x + 88, y + 51, '', 12.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 310 }, lineSpacing: 0 });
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
              const label = def.maxLevel > 1 ? `${def.name} — ур. ${lvl}` : `${def.name}: активировано!`;
              showToast(this, label, { icon: def.icon, y: 94 });
              if (def.id === 'interior') this.refreshDecor();
              if (def.id === 'staff') {
                this.refreshStaff();
                if (lvl === 1) {
                  showToast(this, 'Таня выходит на смену! Она сама успокаивает питомцев', { icon: 'icon_staff', y: 146, duration: 2600 });
                }
              }
              if (def.id === 'mode247' && lvl === 1) {
                showToast(this, 'Режим 24/7 куплен! Ночная смена начнётся со следующего дня', { icon: 'icon_24', y: 146, duration: 2800 });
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
              btn.setColor('cream').setEnabled(false).setIconVisible(false).setLabel(`С ${def.reqLevel} ур.`);
            } else if (chk.reason === 'max') {
              btn.setColor('gold').setEnabled(false).setIcon('icon_check').setLabel('Максимум');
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

  private openQuests(): void {
    if (this.modal.isOpen) return;
    this.stopWorkLoop();
    audio.stopAllLoops();
    const w = 1100;
    const h = 640;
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
      build: (content) => {
        addModalHeader(content, this, w, h, 'Задания и цели салона');
        addCloseButton(content, this, w, h, () => this.modal.close());

        const leftX = -w / 2 + 34;
        const colW = 496;
        const rightX = 16;
        const rightW = 496;

        // ----- Задания дня -----
        content.add(addText(this, leftX, -h / 2 + 106, `Задания дня ${this.store.data.day}`, 22, COLORS.brown).setOrigin(0, 0.5));
        content.add(
          addText(this, leftX + colW, -h / 2 + 106, formatDate(this.store.data.day), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5),
        );
        this.store.data.quests.forEach((q0, idx) => {
          const y = -h / 2 + 126 + idx * 142;
          const ch = 130;
          addCard(content, this, leftX, y, colW, ch, { fill: 0xffffff, fillAlpha: 0.82 });
          content.add(addText(this, leftX + 20, y + 16, q0.title, 20, COLORS.brown, { wordWrap: { width: colW - 170 } }));
          const rw = addText(this, leftX + colW - 20, y + 28, `+${q0.reward}`, 20, '#B0791E').setOrigin(1, 0.5);
          content.add(rw);
          content.add(this.add.image(leftX + colW - 20 - rw.width - 16, y + 28, 'icon_coin').setDisplaySize(26, 26));
          const bar = this.add.graphics();
          content.add(bar);
          const ptxt = addText(this, leftX + 20, y + 98, '', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
          content.add(ptxt);
          const btn = new UIButton(this, {
            x: leftX + colW - 88,
            y: y + 96,
            w: 146,
            h: 44,
            label: 'Получить',
            color: 'mint',
            fontSize: 17,
            radius: 20,
            onClick: () => {
              const reward = this.store.claimQuest(idx);
              if (reward) {
                audio.play('quest');
                showToast(this, `Награда получена: +${reward} монет!`, { icon: 'icon_coin', y: 96 });
                this.fx.coins(640, 420, 10);
                refreshModal();
              }
            },
          });
          content.add(btn);
          const update = (): void => {
            const qq = this.store.data.quests[idx];
            if (!qq) return;
            bar.clear();
            bar.fillStyle(0xf3dcd2, 1);
            bar.fillRoundedRect(leftX + 20, y + 74, colW - 40, 14, 7);
            const ratio = Phaser.Math.Clamp(qq.progress / qq.target, 0, 1);
            if (ratio > 0) {
              bar.fillStyle(qq.claimed ? 0xa7e0cb : 0xffc24a, 1);
              bar.fillRoundedRect(leftX + 20, y + 74, Math.max(14, (colW - 40) * ratio), 14, 7);
            }
            ptxt.setText(`Прогресс: ${Math.min(qq.progress, qq.target)} / ${qq.target}${qq.claimed ? ' · получено' : ''}`);
            btn.setVisible(!qq.claimed);
            btn.setEnabled(qq.progress >= qq.target);
          };
          this.questRefreshFns.push(update);
          update();
        });

        // ----- Цели салона -----
        content.add(addText(this, rightX, -h / 2 + 106, 'Цели салона', 22, COLORS.brown).setOrigin(0, 0.5));
        GOALS.forEach((goal, idx) => {
          const y = -h / 2 + 124 + idx * 59;
          const ch = 52;
          addCard(content, this, rightX, y, rightW, ch, { fill: 0xffffff, fillAlpha: 0.76, radius: 16 });
          content.add(addText(this, rightX + 16, y + 8, goal.desc, 15, COLORS.brown, { wordWrap: { width: rightW - 160 } }));
          const ptxt = addText(this, rightX + 16, y + 32, '', 13, COLORS.brownSoft, { fontStyle: 'normal' });
          content.add(ptxt);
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
                showToast(this, `Цель достигнута: +${reward} монет!`, { icon: 'icon_trophy', y: 96 });
                this.fx.stars(640, 420, 10);
                refreshModal();
              }
            },
          });
          content.add(btn);
          const update = (): void => {
            const st = this.store.goalState(goal);
            ptxt.setText(`${Math.min(st.value, st.target)} / ${st.target} · награда ${goal.reward}`);
            if (st.claimed) {
              btn.setColor('cream').setEnabled(false).setLabel('Готово');
            } else if (st.done) {
              btn.setColor('gold').setEnabled(true).setLabel(`+${goal.reward}`);
            } else {
              btn.setColor('cream').setEnabled(false).setLabel('…');
            }
          };
          this.questRefreshFns.push(update);
          update();
        });

        this.modal.primaryAction = null;
      },
    });
  }

  /* ======================================================================
   *  ОТЛАДКА (используется автотестом и консолью разработчика)
   * ==================================================================== */

  getSnapshot(): Snapshot {
    const c = this.current;
    const errors = window.__GS_DEBUG__?.errors ?? [];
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
      dirt: c ? c.dirt : 0,
      wet: c ? c.wet : 0,
      dry: c ? c.dry : 0,
      calm: c ? c.calm : 0,
      panics: c ? c.panics : 0,
      drying: c ? c.dryMethod : null,
      servedToday: this.store.data.servedToday,
      queueLeft: Math.max(0, this.schedule.length - this.slotIndex),
      modalOpen: this.modal.isOpen,
      lastReward: this.lastReward,
      lastError: errors.length > 0 ? errors[errors.length - 1] : null,
    };
  }

  setTimeScale(n: number): void {
    this.timeScale = Phaser.Math.Clamp(n, 0.1, 10);
  }
}

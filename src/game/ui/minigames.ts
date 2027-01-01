/**
 * «Игровой уголок» (v1.13 → v1.19): окно с мини-играми «Три в ряд», «Блоки» и «Пазл».
 * Доступно в свободную минутку между гостями. В v1.16 игры стали бесконечными
 * «таймкиллерами»: рекорд — лучшие очки за партию, награды — до 5 результативных партий
 * в день. В v1.17: «Блоки» — большое поле 9×9 (576 px) и плавное перетаскивание фигурок,
 * поднос просто лежит на фоне справа; «Пазл» — настоящие кусочки с замками и пупками,
 * слегка перемешанные на подносе; «Три в ряд» — раунды с целью и запасом ходов, так что
 * проиграть можно, и во всех играх с поражением есть «Продолжить за рекламу».
 * Всё нарисовано кодом в стиле игры: мордочки зверят, мягкие пастельные тона.
 */
import { addSvgTexture, hires } from '../art/svg';
import { mgFaceKey } from '../art/minigames';
import { petSVG } from '../art/pets';
import { getPetDef } from '../data/pets';
import { AD_PLACEMENTS } from '../data/economy';
import {
  BP_BLOCK,
  BP_N,
  BP_SHAPES,
  GAME_INFO,
  GAMES_ORDER,
  M3_COLS,
  M3_KINDS,
  M3_REVIVE_MOVES,
  M3_ROUND_MOVES,
  M3_ROWS,
  MG_DAILY_LIMIT,
  MG_ENERGY_AD_REWARD,
  MG_ENERGY_MAX,
  MG_HINTS_PER_RUN,
  MG_HINT_AD_GRANT,
  MG_PAY_MIN,
  PZ_COUNT,
  PZ_N,
  PZ_PETS,
  PZ_PIECE_SCORE,
  PZ_PORTRAIT_BONUS,
  bpAnyPlacement,
  bpCanPlace,
  bpClearLines,
  bpDifficulty,
  bpFindPlacement,
  bpFullCount,
  bpFullLines,
  bpGenTriple,
  bpPlace,
  bpReviveClear,
  bpScore,
  m3FindHint,
  m3FindMatches,
  m3HasMove,
  m3MakeBoard,
  m3RoundGoal,
  m3Score,
  m3Shuffle,
  makeRng,
  pzShuffle,
  type BpPiece,
  type BpShape,
  type GameId,
} from '../data/minigames';
import {
  LEADERBOARD_GAMES,
  LEADERBOARD_TOP_SHOWN,
  NICK_MAX,
  cacheScores,
  fetchScores,
  leaderboardGameLabel,
  readCachedScores,
  submitScore,
  validateNickname,
  type LeaderboardGame,
  type LeaderboardRow,
} from '../systems/Leaderboard';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import type { PetId } from '../types';
import { addCard, addCloseButton, addModalHeader } from './infoModals';
import { analytics } from '../systems/Analytics';
import { addText, COLORS, drawPanel, showToast, UIButton, type ModalHost } from './widgets';
import { i18n } from '../i18n';
import { legendRankForXp, MAX_LEVEL } from '../data/upgrades';

// v1.15: окно «Игрового уголка» почти во весь экран (1280×720) — поля и интерфейс крупнее
const MW = 1250;
const MH = 704;
const GOLD_TEXT = '#B0791E';

/**
 * Размер текстуры мордочки в пикселях (v1.26). Текстуры `mg_face_*` растрируются с запасом
 * `iconFactor()` — 96 px на 1280×720, 144/192 на HiDPI, поэтому масштаб спрайта нельзя
 * привязывать к константе 192: раньше на обычных экранах мордочки рисовались вдвое меньше
 * клетки и в скруглённом квадрате оставался пустой белый фон.
 */
function faceTexSize(scene: Phaser.Scene, kind = 0): number {
  const key = mgFaceKey(kind);
  if (!scene.textures.exists(key)) return 96;
  const src = scene.textures.get(key).getSourceImage() as { width?: number };
  return src?.width && src.width > 0 ? src.width : 96;
}

/* ============================ Общие помощники ============================ */

function wait(scene: Phaser.Scene, ms: number): Promise<void> {
  return new Promise((resolve) => {
    scene.time.delayedCall(ms, () => resolve());
  });
}

/** Разлетающиеся частицы (сердечки, звёздочки): добавляются в root и удаляются сами. */
function burst(
  scene: Phaser.Scene,
  root: Phaser.GameObjects.Container,
  x: number,
  y: number,
  keys: string[],
  n: number,
  spread = 60,
  size = 20,
  dur = 620,
): void {
  for (let i = 0; i < n; i++) {
    const img = scene.add.image(x, y, keys[Math.floor(Math.random() * keys.length)]).setDisplaySize(size, size);
    root.add(img);
    const a = Math.random() * Math.PI * 2;
    const d = spread * (0.45 + Math.random() * 0.75);
    scene.tweens.add({
      targets: img,
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d - spread * 0.35,
      angle: (Math.random() - 0.5) * 280,
      alpha: 0,
      duration: dur * (0.75 + Math.random() * 0.55),
      ease: 'Cubic.easeOut',
      onComplete: () => img.destroy(),
    });
  }
}

/** Всплывающая надпись (+очки, «Мимо!»), тает и исчезает. */
function floatText(
  scene: Phaser.Scene,
  root: Phaser.GameObjects.Container,
  x: number,
  y: number,
  str: string,
  color = '#D95F86',
  size = 24,
): Phaser.GameObjects.Text {
  const t = addText(scene, x, y, str, size, color, { stroke: '#FFFFFF', strokeThickness: 6 }).setOrigin(0.5);
  root.add(t);
  scene.tweens.add({ targets: t, y: y - 38, alpha: 0, duration: 820, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  return t;
}

type GameStatus = 'playing' | 'ended';
export interface WinResult {
  coins: number;
  paid: boolean;
  best: boolean;
  /** v1.31: базовая награда за партию и прогрессивный бонус уровня салона/легенды. */
  base?: number;
  levelBonus?: number;
  /** v1.33: бонус сети — растёт от суммарного дохода филиалов. */
  networkBonus?: number;
}

export interface MinigamesOpts {
  /** Начислены монеты — обновить топбар и подсказки. */
  onCoins?: () => void;
  /** Окно закрыто (очистить отладочную ссылку). */
  onClosed?: () => void;
  /** Rewarded-реклама площадки: true, только если ролик досмотрен до конца. */
  watchAd?: (placement: string) => Promise<boolean>;
  /** Межстраничная реклама площадки (сама игра зовёт её не чаще раза в 2 минуты). */
  showInterstitial?: () => Promise<void>;
  /** v1.32: есть ли на площадке реклама — без неё рекламные кнопки не показываются. */
  adsAvailable?: boolean;
}

/* =========================================================================
 *  Окно мини-игр: лобби с тремя карточками, запуск игры и общая плашка итогов
 * ========================================================================= */

export class MinigamesUI {
  screen: 'lobby' | GameId | 'leaders' = 'lobby';
  active: BaseGame | null = null;
  /** Экран таблицы лидеров (v1.25): выбранная вкладка, загруженные строки и состояния. */
  leadersGame: LeaderboardGame = 'match3';
  private leadersRows: Record<LeaderboardGame, LeaderboardRow[] | null> = { match3: null, tetris: null };
  private leadersLoading: Record<LeaderboardGame, boolean> = { match3: false, tetris: false };
  private leadersError: Record<LeaderboardGame, boolean> = { match3: false, tetris: false };
  private leadersSeq = 0;
  private nickOverlay: Phaser.GameObjects.Container | null = null;
  private nickInputEl: HTMLInputElement | null = null;
  private nickErrorText: Phaser.GameObjects.Text | null = null;
  private content: Phaser.GameObjects.Container | null = null;
  private disposed = false;
  private puzzleSeq = 0;
  /** Последняя межстраничная реклама между партиями (не чаще раза в 2 минуты). */
  private lastInterstitialAt = 0;
  /** Когда последний раз показывали рекламу (любую) — межстраничная не идёт сразу после rewarded (v1.20). */
  private lastAdAt = 0;
  // v1.19: энергия мини-игр («лапки») — обновление подписей раз в полсекунды и окно «Лапки закончились»
  private uiTick: Phaser.Time.TimerEvent | null = null;
  private energyOverlay: Phaser.GameObjects.Container | null = null;
  private pendingGame: GameId | null = null;
  private adBusy = false;
  private lobbyEnergyText: Phaser.GameObjects.Text | null = null;
  private lobbyEnergyTimer: Phaser.GameObjects.Text | null = null;
  private lobbyPaws: Phaser.GameObjects.Image[] = [];
  private lobbyAdBtn: UIButton | null = null;
  private lobbyCoinBtn: UIButton | null = null;
  private gameEnergyText: Phaser.GameObjects.Text | null = null;
  private dialogEnergyTimer: Phaser.GameObjects.Text | null = null;
  private dialogPaws: Phaser.GameObjects.Image[] = [];
  private dialogAdBtn: UIButton | null = null;
  private dialogCoinBtn: UIButton | null = null;

  constructor(
    readonly scene: Phaser.Scene,
    private modal: ModalHost,
    readonly store: GameStore,
    readonly opts: MinigamesOpts = {},
  ) {}

  /** Есть ли реклама на площадке (v1.32: без рекламы рекламные кнопки скрыты). */
  get hasAds(): boolean {
    return this.opts.adsAvailable !== false;
  }

  /** Открыть «Игровой уголок»: с лобби (по умолчанию) или сразу с таблицы лидеров (v1.26). */
  open(initial: 'lobby' | 'leaders' = 'lobby'): void {
    this.disposed = false;
    this.screen = initial;
    this.active = null;
    this.lastInterstitialAt = 0;
    this.puzzleSeq = Math.floor(Math.random() * PZ_PETS.length);
    this.modal.open({
      name: 'games',
      w: MW,
      h: MH,
      dismissible: false,
      onClose: () => this.dispose(),
      build: (content) => {
        this.content = content;
        if (initial === 'leaders') this.openLeaders('match3');
        else this.render();
      },
    });
    this.uiTick = this.scene.time.addEvent({ delay: 500, loop: true, callback: () => this.refreshEnergyUi() });
    if (window.__GS_DEBUG__) window.__GS_DEBUG__.games = this;
  }

  /** Закрытие окна: фиксируем незаконченную партию, останавливаем игру, освобождаем текстуры. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.uiTick?.remove();
    this.uiTick = null;
    this.hideEnergyDialog();
    this.closeNickDialog();
    this.active?.flushRun();
    this.active?.destroy();
    this.active = null;
    for (const id of PZ_PETS) {
      for (const key of [`mgpz_${id}`, `mgpzj_${id}`]) {
        if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
      }
    }
    if (window.__GS_DEBUG__ && window.__GS_DEBUG__.games === this) window.__GS_DEBUG__.games = null;
    this.opts.onClosed?.();
  }

  goLobby(): void {
    this.hideEnergyDialog();
    this.pendingGame = null;
    this.screen = 'lobby';
    this.render();
  }

  /** Запуск партии: стоит 1 лапку энергии. Нет лапок — окно «Лапки закончились» с вариантами. */
  startGame(id: GameId): void {
    if (!this.store.mgSpendEnergy()) {
      this.showEnergyDialog(id);
      return;
    }
    this.hideEnergyDialog();
    this.pendingGame = null;
    this.screen = id;
    analytics.track('minigame_start', { [id]: 1 });
    this.render();
  }

  /* ---------------- энергия мини-игр (v1.19) ---------------- */

  private static fmtTime(ms: number): string {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  }

  private paintPaws(paws: Phaser.GameObjects.Image[], energy: number): void {
    paws.forEach((img, i) => {
      if (img.active) img.setAlpha(i < energy ? 1 : 0.22);
    });
  }

  /** Обновляет счётчики лапок в лобби, в игре и в окне «Лапки закончились». */
  private refreshEnergyUi(): void {
    if (this.disposed) return;
    const info = this.store.mgEnergyInfo();
    const full = info.energy >= info.max;
    const timerStr = info.nextInMs > 0 ? i18n('следующая через {0}', [MinigamesUI.fmtTime(info.nextInMs)]) : i18n('запас полон');
    if (this.lobbyEnergyText) this.lobbyEnergyText.setText(i18n('Лапки: {0} из {1}', [info.energy, info.max]));
    if (this.lobbyEnergyTimer) this.lobbyEnergyTimer.setText(timerStr);
    this.paintPaws(this.lobbyPaws, info.energy);
    const roomForAd = info.energy <= info.max - MG_ENERGY_AD_REWARD;
    if (this.lobbyAdBtn) {
      this.lobbyAdBtn.setLabel(i18n('+{0} лапки за рекламу ({1})', [MG_ENERGY_AD_REWARD, info.adLeft]));
      this.lobbyAdBtn.setEnabled(roomForAd && info.adLeft > 0 && !this.adBusy);
    }
    if (this.lobbyCoinBtn) {
      this.lobbyCoinBtn.setLabel(i18n('+1 лапка за {0} монет', [info.coinPrice]));
      this.lobbyCoinBtn.setEnabled(!full && this.store.data.coins >= info.coinPrice);
    }
    if (this.gameEnergyText) this.gameEnergyText.setText(i18n('Лапки: {0} из {1}', [info.energy, info.max]));
    if (this.energyOverlay) {
      if (this.dialogEnergyTimer) this.dialogEnergyTimer.setText(info.nextInMs > 0 ? i18n('Следующая лапка через {0}', [MinigamesUI.fmtTime(info.nextInMs)]) : i18n('Запас лапок полон'));
      this.paintPaws(this.dialogPaws, info.energy);
      if (this.dialogAdBtn) {
        this.dialogAdBtn.setLabel(info.adLeft > 0 ? i18n('Смотреть рекламу: +{0} лапки ({1})', [MG_ENERGY_AD_REWARD, info.adLeft]) : i18n('Реклама на сегодня исчерпана'));
        this.dialogAdBtn.setEnabled(info.adLeft > 0 && !this.adBusy && roomForAd);
      }
      if (this.dialogCoinBtn) {
        this.dialogCoinBtn.setLabel(i18n('Купить за {0} монет', [info.coinPrice]));
        this.dialogCoinBtn.setEnabled(!full && this.store.data.coins >= info.coinPrice);
      }
      // лапка восстановилась сама, пока окно открыто, — запускаем партию, которую хотел игрок
      if (this.pendingGame && info.energy > 0 && !this.adBusy) {
        const g = this.pendingGame;
        this.startGame(g);
      }
    }
  }

  private hideEnergyDialog(): void {
    if (this.energyOverlay) {
      this.energyOverlay.destroy();
      this.energyOverlay = null;
    }
    this.dialogEnergyTimer = null;
    this.dialogPaws = [];
    this.dialogAdBtn = null;
    this.dialogCoinBtn = null;
    this.adBusy = false;
  }

  /** Окно «Лапки закончились»: подождать восстановления, получить лапку за рекламу или купить за монеты. */
  private showEnergyDialog(id: GameId): void {
    if (!this.content || this.disposed) return;
    this.pendingGame = id;
    if (this.energyOverlay) {
      this.refreshEnergyUi();
      return;
    }
    analytics.track('energy_empty');
    const sc = this.scene;
    const ov = sc.add.container(0, 0);
    this.content.add(ov);
    this.energyOverlay = ov;
    const shade = sc.add.rectangle(0, 0, MW, MH, 0x3a2636, 0.35).setInteractive();
    shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev.stopPropagation());
    ov.add(shade);
    const pw = 500;
    const ph = 392;
    const g = sc.add.graphics();
    drawPanel(g, -pw / 2, -ph / 2, pw, ph, { radius: 28, fill: 0xfffdf9, border: 0xf0c060, shadow: true, shadowAlpha: 0.24, highlight: false });
    ov.add(g);
    const cap = sc.add.graphics();
    cap.fillStyle(0xfff3d0, 0.9);
    cap.fillRoundedRect(-pw / 2 + 10, -ph / 2 + 10, pw - 20, 64, 22);
    ov.add(cap);
    ov.add(addText(sc, 0, -ph / 2 + 42, i18n('Лапки закончились'), 29, '#D95F86').setOrigin(0.5));
    ov.add(
      addText(sc, 0, -ph / 2 + 100, i18n('Каждая партия в мини-играх стоит 1 лапку.\nЛапки восстанавливаются сами — по одной каждые 8 минут.'), 15.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        align: 'center',
        lineSpacing: 3,
      }).setOrigin(0.5),
    );
    this.dialogEnergyTimer = addText(sc, 0, -ph / 2 + 150, '', 18, GOLD_TEXT).setOrigin(0.5);
    ov.add(this.dialogEnergyTimer);
    this.dialogPaws = [];
    for (let i = 0; i < MG_ENERGY_MAX; i++) {
      const paw = sc.add.image(-((MG_ENERGY_MAX - 1) * 36) / 2 + i * 36, -ph / 2 + 190, 'icon_paw').setDisplaySize(30, 30);
      ov.add(paw);
      this.dialogPaws.push(paw);
    }
    if (this.hasAds) {
      this.dialogAdBtn = new UIButton(sc, {
        x: 0,
        y: -ph / 2 + 246,
        w: pw - 72,
        h: 50,
        icon: 'icon_ad',
        label: i18n('Смотреть рекламу: +{0} лапки', [MG_ENERGY_AD_REWARD]),
        color: 'gold',
        fontSize: 18,
        radius: 25,
        onClick: () => {
          void this.onEnergyAd();
        },
      });
      ov.add(this.dialogAdBtn);
    }
    this.dialogCoinBtn = new UIButton(sc, {
      x: 0,
      y: -ph / 2 + (this.hasAds ? 306 : 250),
      w: pw - 72,
      h: 50,
      icon: 'icon_coin',
      label: i18n('Купить за 20 монет'),
      color: 'cream',
      fontSize: 18,
      radius: 25,
      onClick: () => this.onEnergyCoins(),
    });
    ov.add(this.dialogCoinBtn);
    ov.add(
      new UIButton(sc, {
        x: 0,
        y: -ph / 2 + 358,
        w: 200,
        h: 42,
        label: i18n('Назад'),
        color: 'cream',
        fontSize: 17,
        radius: 21,
        onClick: () => {
          audio.play('click');
          this.pendingGame = null;
          this.hideEnergyDialog();
        },
      }),
    );
    this.refreshEnergyUi();
  }

  /** «+2 лапки за рекламу» (и в лобби, и в окне «Лапки закончились»). */
  private async onEnergyAd(): Promise<void> {
    if (this.adBusy) return;
    const info = this.store.mgEnergyInfo();
    if (info.adLeft <= 0 || info.energy > info.max - MG_ENERGY_AD_REWARD) return;
    this.adBusy = true;
    this.refreshEnergyUi();
    const ok = await this.watchAd(AD_PLACEMENTS.minigameEnergy);
    this.adBusy = false;
    if (this.disposed) return;
    if (ok && this.store.mgAddEnergyForAd()) {
      analytics.track('energy_ad');
      this.opts.onCoins?.();
    }
    this.refreshEnergyUi();
  }

  /** «+1 лапка за монеты» (и в лобби, и в окне «Лапки закончились»). */
  private onEnergyCoins(): void {
    const info = this.store.mgEnergyInfo();
    if (info.energy >= info.max) return;
    if (!this.store.mgBuyEnergy()) {
      showToast(this.scene, i18n('Не хватает монет на лапку'), { icon: 'icon_coin', y: 96, duration: 1800 });
      return;
    }
    analytics.track('energy_coins');
    audio.play('coin');
    this.opts.onCoins?.();
    this.refreshEnergyUi();
  }

  /** Итог партии: рекорд и монеты (до 5 результативных партий в день). */
  submitRun(id: GameId, result: number): WinResult {
    const res = this.store.addMinigameWin(id, result);
    analytics.track('minigame_end', { [id]: 1, score: Math.min(99999, Math.max(0, Math.round(result))), coins: res.coins });
    if (res.coins > 0) {
      audio.play('coin');
      this.opts.onCoins?.();
    }
    // v1.25: новый личный рекорд в «Трёх в ряд» / «Блоках» — отправляем в таблицу лидеров (если задан ник)
    if (res.best && (id === 'match3' || id === 'tetris')) this.submitBest(id);
    return res;
  }

  /** Отправить лучший счёт игры в таблицу лидеров (только если игрок задал ник). */
  submitBest(game: LeaderboardGame): void {
    const prof = this.store.data.profile;
    const score = this.store.bestMinigame(game);
    if (!prof.nick || score <= 0) return;
    void submitScore(game, prof.id, prof.nick, score).then((ok) => {
      if (ok) analytics.track('leaderboard_submit', { [game]: 1 });
    });
  }

  /** Rewarded-ролик площадки (продолжить партию). В браузере/APK рекламы нет → false. */
  async watchAd(placement: string): Promise<boolean> {
    if (!this.opts.watchAd) return false;
    let ok = false;
    try {
      ok = await this.opts.watchAd(placement);
    } catch {
      ok = false;
    }
    if (ok) {
      this.store.recordAdView();
      audio.play('coin');
    } else {
      showToast(this.scene, i18n('Реклама сейчас недоступна — попробуйте позже'), { icon: 'icon_ad', y: 96, duration: 2400 });
    }
    this.lastAdAt = Date.now();
    return ok;
  }

  /**
   * Межстраничная реклама в естественной паузе между партиями (не чаще раза в 2 минуты).
   * v1.20: вызывается только при уходе с экрана итогов (а не в момент его появления — игрок
   * сначала видит результат) и не показывается сразу после rewarded-ролика.
   */
  async maybeInterstitial(): Promise<void> {
    if (!this.opts.showInterstitial) return;
    const now = Date.now();
    if (now - this.lastInterstitialAt < 120000) return;
    if (now - this.lastAdAt < 90000) return;
    this.lastInterstitialAt = now;
    try {
      await this.opts.showInterstitial();
    } catch {
      /* реклама не показалась — игра продолжается */
    }
  }

  private flushActive(): void {
    if (!this.active) return;
    this.active.flushRun();
    this.active.destroy();
    this.active = null;
  }

  private render(): void {
    if (!this.content || this.disposed) return;
    this.flushActive();
    this.hideEnergyDialog();
    this.closeNickDialog();
    this.content.removeAll(true);
    this.lobbyEnergyText = null;
    this.lobbyEnergyTimer = null;
    this.lobbyPaws = [];
    this.lobbyAdBtn = null;
    this.lobbyCoinBtn = null;
    this.gameEnergyText = null;
    if (this.screen === 'lobby') this.buildLobby(this.content);
    else if (this.screen === 'leaders') this.buildLeaders(this.content);
    else this.buildGame(this.content, this.screen);
    this.refreshEnergyUi();
  }

  /* =========================================================================
   *  Таблица лидеров мини-игр (v1.25): вкладки «Три в ряд» / «Блоки»,
   *  кросс-платформенный сервер Supabase, ник игрока вводится вручную.
   * ========================================================================= */

  /** Открыть экран таблицы лидеров (по умолчанию — вкладка «Три в ряд»). */
  openLeaders(game: LeaderboardGame = 'match3'): void {
    if (this.disposed) return;
    this.screen = 'leaders';
    this.leadersGame = game;
    this.leadersLoading[game] = true;
    this.leadersError[game] = false;
    this.render();
    void this.loadLeaders(game);
  }

  /** Отправить рекорды (если задан ник) и загрузить таблицу выбранной игры. */
  private async loadLeaders(game: LeaderboardGame): Promise<void> {
    const seq = ++this.leadersSeq;
    this.leadersLoading[game] = true;
    this.leadersError[game] = false;
    if (this.screen === 'leaders' && !this.nickOverlay) this.render();
    // отправляем текущие лучшие результаты обеих игр (сервер хранит максимум; без ника — не отправляем)
    const prof = this.store.data.profile;
    if (prof.nick) {
      await Promise.all(
        (['match3', 'tetris'] as LeaderboardGame[]).map((g) => {
          const sc = this.store.bestMinigame(g);
          return sc > 0 ? submitScore(g, prof.id, prof.nick, sc) : Promise.resolve(false);
        }),
      );
    }
    const rows = await fetchScores(game);
    if (seq !== this.leadersSeq) return;
    this.leadersLoading[game] = false;
    if (rows) {
      this.leadersRows[game] = rows;
      this.leadersError[game] = false;
      cacheScores(game, rows);
      analytics.track('leaderboard_open', { [game]: 1 });
    } else {
      if (!this.leadersRows[game]) this.leadersRows[game] = readCachedScores(game);
      this.leadersError[game] = true;
    }
    if (this.screen === 'leaders' && this.leadersGame === game) this.render();
  }

  private buildLeaders(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    addModalHeader(c, sc, MW, MH, i18n('Таблица лидеров'), i18n('Лучшие результаты игроков — «Три в ряд» и «Блоки»'));
    addCloseButton(c, sc, MW, MH, () => this.modal.close());
    c.add(
      new UIButton(sc, {
        x: -MW / 2 + 94,
        y: -MH / 2 + 44,
        w: 140,
        h: 42,
        icon: 'icon_left',
        label: i18n('К играм'),
        color: 'cream',
        fontSize: 15,
        radius: 21,
        onClick: () => {
          audio.play('click');
          this.goLobby();
        },
      }),
    );
    // вкладки игр
    for (const g of ['match3', 'tetris'] as LeaderboardGame[]) {
      const active = g === this.leadersGame;
      c.add(
        new UIButton(sc, {
          x: g === 'match3' ? -150 : 150,
          y: -204,
          w: 260,
          h: 46,
          label: leaderboardGameLabel(g),
          color: active ? 'pink' : 'cream',
          fontSize: 19,
          radius: 23,
          onClick: () => {
            if (this.leadersGame === g || this.nickOverlay) return;
            audio.play('click');
            this.leadersGame = g;
            this.leadersError[g] = false;
            if (!this.leadersRows[g]) this.leadersLoading[g] = true;
            this.render();
            void this.loadLeaders(g);
          },
        }),
      );
    }

    const game = this.leadersGame;
    const rows = this.leadersRows[game];
    const loading = this.leadersLoading[game];
    const failed = this.leadersError[game];
    const prof = this.store.data.profile;
    const self = prof.nick ? prof.id : '';
    const localBest = this.store.bestMinigame(game);

    // ---- левая колонка: таблица ----
    addCard(c, sc, -520, -160, 680, 478, { fill: 0xffffff, fillAlpha: 0.88, radius: 24 });
    c.add(addText(sc, -484, -136, '#', 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    c.add(addText(sc, -446, -136, leaderboardGameLabel(game), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 136, -136, i18n('Очки'), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    const line = sc.add.graphics();
    line.lineStyle(2, 0xf3e2ea, 1);
    line.lineBetween(-500, -122, 136, -122);
    c.add(line);

    if (rows && rows.length > 0) {
      const shown = rows.slice(0, LEADERBOARD_TOP_SHOWN);
      const selfIdx = self ? rows.findIndex((r) => r.playerId === self) : -1;
      shown.forEach((row, i) => {
        const y = -104 + i * 21.6;
        const mine = selfIdx === i;
        if (mine) {
          const hl = sc.add.graphics();
          hl.fillStyle(0xffe6f0, 0.95);
          hl.fillRoundedRect(-504, y - 10.5, 648, 21, 8);
          c.add(hl);
        }
        c.add(addText(sc, -484, y, String(i + 1), 15, mine ? '#D95F86' : COLORS.brownSoft, { fontStyle: mine ? 'bold' : 'normal' }).setOrigin(0.5));
        const dNow = this.store.data;
        const myLabel =
          mine && dNow.level >= MAX_LEVEL
            ? `★${legendRankForXp(dNow.legendXp ?? 0)} ` + i18n('{0} (вы)', [row.name])
            : mine
              ? i18n('{0} (вы)', [row.name])
              : row.name;
        c.add(addText(sc, -446, y, myLabel, 15.5, mine ? '#D95F86' : COLORS.brown).setOrigin(0, 0.5));
        c.add(addText(sc, 136, y, String(row.score), 15.5, mine ? '#D95F86' : GOLD_TEXT).setOrigin(1, 0.5));
      });
      if (failed) {
        c.add(addText(sc, -180, 300, i18n('Нет связи — показаны последние загруженные рекорды'), 13, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
      }
    } else if (loading) {
      c.add(addText(sc, -180, -24, i18n('Загружаем рекорды…'), 19, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    } else if (failed) {
      c.add(
        addText(sc, -180, -30, i18n('Не удалось загрузить таблицу — проверьте соединение'), 18, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: 600 },
        }).setOrigin(0.5),
      );
      c.add(
        addText(sc, -180, 30, i18n('Лучшие результаты можно посмотреть позже — рекорд сохраняется на устройстве.'), 13.5, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: 600 },
        }).setOrigin(0.5),
      );
    } else {
      c.add(addText(sc, -180, -24, i18n('Пока рекордов нет — станьте первым!'), 19, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
      c.add(
        addText(sc, -180, 16, i18n('Задайте ник в правой колонке — и ваш рекорд появится здесь.'), 14, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: 600 },
        }).setOrigin(0.5),
      );
    }

    // ---- правая колонка: рекорд игрока, ник и обновление ----
    addCard(c, sc, 180, -160, 420, 232, { fill: 0xffffff, fillAlpha: 0.88, radius: 24 });
    c.add(addText(sc, 204, -138, i18n('Ваш рекорд'), 14.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 204, -112, String(localBest), 34, COLORS.brown).setOrigin(0, 0).setName('lb-best'));
    // место в таблице (если игрок в топе)
    let rankLine = '';
    if (self && rows) {
      const idx = rows.findIndex((r) => r.playerId === self);
      if (idx >= 0) rankLine = i18n('Место в таблице: {0}', [idx + 1]);
      else if (rows.length > 0 && localBest > 0) rankLine = i18n('Вне топ-{0}', [LEADERBOARD_TOP_SHOWN]);
    }
    if (rankLine) c.add(addText(sc, 576, -126, rankLine, 14.5, '#B0791E').setOrigin(1, 0.5));
    c.add(addText(sc, 204, -56, i18n('Ваш ник'), 14.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 204, -32, prof.nick || i18n('не задан'), 21, prof.nick ? COLORS.brown : COLORS.brownSoft, { fontStyle: prof.nick ? 'bold' : 'normal' }).setOrigin(0, 0.5));
    c.add(
      new UIButton(sc, {
        x: 390,
        y: 32,
        w: 372,
        h: 44,
        icon: 'icon_friends',
        label: prof.nick ? i18n('Изменить') : i18n('Задать ник'),
        color: prof.nick ? 'cream' : 'pink',
        fontSize: 18,
        radius: 22,
        onClick: () => this.openNickDialog(),
      }),
    );

    addCard(c, sc, 180, 86, 420, 232, { fill: 0xffffff, fillAlpha: 0.88, radius: 24 });
    c.add(addText(sc, 204, 108, i18n('Как это работает'), 15.5, COLORS.brown).setOrigin(0, 0.5));
    c.add(
      addText(
        sc,
        204,
        132,
        i18n('В таблицу попадают ваш лучший результат в каждой игре и выбранный ник. Ник и рекорд видят другие игроки на всех площадках — игра общая.'),
        13.5,
        COLORS.brownSoft,
        { fontStyle: 'normal', wordWrap: { width: 372 }, lineSpacing: 2 },
      ).setOrigin(0, 0),
    );
    c.add(
      new UIButton(sc, {
        x: 390,
        y: 282,
        w: 372,
        h: 42,
        icon: 'icon_replay',
        label: i18n('Обновить'),
        color: 'lavender',
        fontSize: 17,
        radius: 21,
        onClick: () => {
          if (this.leadersLoading[game] || this.nickOverlay) return;
          audio.play('click');
          this.leadersError[game] = false;
          void this.loadLeaders(game);
        },
      }),
    );
  }

  /**
   * v1.30: занят ли ник другим игроком. Проверяем уже загруженные (и закэшированные) таблицы
   * обеих игр: чужой ник можно было бы взять, чтобы выдать себя за другого в рейтинге.
   */
  private isNickTakenByOther(nick: string): boolean {
    const key = nick.trim().toLowerCase();
    const myId = this.store.data.profile.id;
    for (const g of LEADERBOARD_GAMES) {
      const rows = this.leadersRows[g] ?? readCachedScores(g);
      if (!rows) continue;
      if (rows.some((r) => r.playerId !== myId && r.name.trim().toLowerCase() === key)) return true;
    }
    return false;
  }

  /** Диалог ввода ника (v1.25): родное поле ввода (DOM) + «Сохранить»/«Отмена». */
  private openNickDialog(): void {
    if (this.disposed || !this.content || this.nickOverlay) return;
    audio.play('click');
    const sc = this.scene;
    const ov = sc.add.container(0, 0);
    this.content.add(ov);
    this.nickOverlay = ov;
    const shade = sc.add.rectangle(0, 0, MW, MH, 0x3a2636, 0.4).setInteractive();
    shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev.stopPropagation());
    ov.add(shade);
    const pw = 560;
    const ph = 300;
    const g = sc.add.graphics();
    drawPanel(g, -pw / 2, -ph / 2, pw, ph, { radius: 28, fill: 0xfffdf9, border: 0xf0c060, shadow: true, shadowAlpha: 0.24, highlight: false });
    ov.add(g);
    ov.add(addText(sc, 0, -ph / 2 + 38, i18n('Ваш ник'), 26, COLORS.brown).setOrigin(0.5));
    ov.add(addText(sc, 0, -ph / 2 + 78, i18n('Ник видят другие игроки в таблице (до 20 символов)'), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    // v1.30: ник — только подпись записи; смена ника переименует её, рекорд остаётся за игроком
    ov.add(
      addText(sc, 0, -46, i18n('Смена ника переименует вашу запись в таблице — рекорд останется ваш'), 13.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        align: 'center',
        wordWrap: { width: 500 },
      }).setOrigin(0.5),
    );
    this.nickErrorText = addText(sc, 0, 50, '', 15, '#D95F86', { fontStyle: 'normal' }).setOrigin(0.5);
    ov.add(this.nickErrorText);

    const input = document.createElement('input');
    input.id = 'gs-nick-input';
    input.type = 'text';
    input.maxLength = NICK_MAX;
    input.value = this.store.data.profile.nick;
    input.placeholder = i18n('Ваш ник');
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('enterkeyhint', 'done');
    Object.assign(input.style, {
      position: 'fixed',
      left: '50%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
      width: '400px',
      maxWidth: '80vw',
      height: '54px',
      boxSizing: 'border-box',
      textAlign: 'center',
      fontFamily: 'Nunito, Arial, sans-serif',
      fontSize: '26px',
      fontWeight: '800',
      color: '#5B3D36',
      background: '#ffffff',
      border: '3px solid #F2A7C0',
      borderRadius: '18px',
      outline: 'none',
      zIndex: '4000',
      boxShadow: '0 6px 18px rgba(58,38,54,0.18)',
      padding: '0 14px',
    } as Partial<CSSStyleDeclaration>);
    this.nickInputEl = input;
    const save = (): void => {
      const chk = validateNickname(input.value);
      if (!chk.ok) {
        if (this.nickErrorText) this.nickErrorText.setText(chk.reason === 'blocked' ? i18n('Ник не подошёл — попробуйте другой') : i18n('Введите ник'));
        try {
          input.focus();
        } catch {
          /* ignore */
        }
        return;
      }
      // v1.30: ник не должен совпадать с ником другого игрока в таблице (защита от подмены)
      if (this.isNickTakenByOther(chk.value)) {
        if (this.nickErrorText) this.nickErrorText.setText(i18n('Этот ник уже занят другим игроком — выберите другой'));
        try {
          input.focus();
        } catch {
          /* ignore */
        }
        return;
      }
      this.store.setNickname(chk.value);
      analytics.track('leaderboard_nick');
      this.closeNickDialog();
      showToast(sc, i18n('Ник сохранён — рекорд отправлен в таблицу'), { icon: 'icon_star', y: 96, duration: 2000 });
      if (this.screen === 'leaders') {
        const game = this.leadersGame;
        this.leadersError[game] = false;
        this.leadersLoading[game] = true;
        this.render();
        void this.loadLeaders(game);
      }
    };
    input.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        save();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.closeNickDialog();
      }
    });
    document.body.appendChild(input);
    window.setTimeout(() => {
      try {
        input.focus();
        input.select();
      } catch {
        /* ignore */
      }
    }, 60);

    ov.add(
      new UIButton(sc, {
        x: -118,
        y: 102,
        w: 220,
        h: 46,
        label: i18n('Сохранить'),
        color: 'pink',
        fontSize: 19,
        radius: 23,
        onClick: save,
      }),
    );
    ov.add(
      new UIButton(sc, {
        x: 118,
        y: 102,
        w: 220,
        h: 46,
        label: i18n('Отмена'),
        color: 'cream',
        fontSize: 19,
        radius: 23,
        onClick: () => {
          audio.play('click');
          this.closeNickDialog();
        },
      }),
    );
  }

  /** Закрыть диалог ника (убирает и DOM-поле ввода). */
  private closeNickDialog(): void {
    if (this.nickInputEl) {
      try {
        this.nickInputEl.remove();
      } catch {
        /* ignore */
      }
      this.nickInputEl = null;
    }
    if (this.nickOverlay) {
      this.nickOverlay.destroy();
      this.nickOverlay = null;
    }
    this.nickErrorText = null;
  }

  private buildLobby(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    addModalHeader(c, sc, MW, MH, i18n('Игровой уголок'), i18n('Поиграйте в свободную минутку — рекорды и монеты за результативные партии'));
    addCloseButton(c, sc, MW, MH, () => this.modal.close());

    const mg = this.store.data.minigames;
    const left = this.store.mgRewardsLeft();
    c.add(
      addText(this.scene, 0, -224, i18n('Оплачиваемых партий сегодня: {0} из {1} · сыграно партий: {2} · партия — 1 лапка', [left, MG_DAILY_LIMIT, mg.totalWins]), 17, left > 0 ? GOLD_TEXT : COLORS.brownSoft, {
        fontStyle: 'normal',
      }).setOrigin(0.5),
    );

    const cw = 356;
    const ch = 420;
    const gap = 30;
    const x0 = -(cw * 3 + gap * 2) / 2;
    const top = -194;
    GAMES_ORDER.forEach((id, i) => {
      const info = GAME_INFO[id];
      const x = x0 + i * (cw + gap);
      const cx = x + cw / 2;
      addCard(c, sc, x, top, cw, ch, { fill: 0xffffff, fillAlpha: 0.88, radius: 26 });
      // цветная «шапка» с иконкой
      const head = sc.add.graphics();
      head.fillStyle(info.color, 0.9);
      head.fillRoundedRect(x + 12, top + 12, cw - 24, 160, 22);
      head.fillStyle(0xffffff, 0.35);
      head.fillRoundedRect(x + 28, top + 18, cw - 56, 18, 9);
      c.add(head);
      const coin = sc.add.graphics();
      coin.fillStyle(0xffffff, 0.9);
      coin.fillCircle(cx, top + 96, 50);
      coin.lineStyle(3, 0xffffff, 1);
      coin.strokeCircle(cx, top + 96, 50);
      c.add(coin);
      c.add(sc.add.image(cx, top + 96, info.icon).setDisplaySize(72, 72));
      c.add(addText(sc, cx, top + 200, info.name, 29, COLORS.brown).setOrigin(0.5));
      const tag = addText(sc, cx, top + 228, info.tag.toUpperCase(), 12, '#B48C7C', { fontStyle: 'normal' }).setOrigin(0.5);
      tag.setLetterSpacing(1);
      c.add(tag);
      c.add(
        addText(sc, cx, top + 246, info.desc, 15, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: cw - 40 },
          lineSpacing: 2,
        }).setOrigin(0.5, 0),
      );
      // лучший результат (очки за партию)
      const best = id === 'match3' ? mg.bestMatch3 : id === 'tetris' ? mg.bestTetris : mg.bestPuzzle;
      const bestText = best <= 0 ? i18n('Рекорд: пока нет') : i18n('Рекорд: {0} очков', [best]);
      c.add(addText(sc, cx, top + 308, bestText, 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
      c.add(sc.add.image(cx - 74, top + 336, 'icon_coin').setDisplaySize(22, 22));
      c.add(addText(sc, cx - 60, top + 336, i18n('+{0} монет за партию', [info.reward]), 16, GOLD_TEXT).setOrigin(0, 0.5));
      c.add(
        new UIButton(sc, {
          x: cx,
          y: top + ch - 36,
          w: 222,
          h: 48,
          icon: 'icon_play',
          label: i18n('Играть'),
          color: id === 'match3' ? 'pink' : id === 'tetris' ? 'sky' : 'lavender',
          fontSize: 20,
          radius: 24,
          onClick: () => this.startGame(id),
        }),
      );
    });

    // v1.19: энергия мини-игр — «лапки»: запас, таймер восстановления и способы получить ещё
    const strip = sc.add.graphics();
    drawPanel(strip, -300, 236, 600, 46, { radius: 23, fill: 0xfffaf4, border: 0xf0dccd, shadow: false, highlight: false, strokeWidth: 2.5 });
    c.add(strip);
    this.lobbyEnergyText = addText(sc, -278, 259, '', 17, COLORS.brown).setOrigin(0, 0.5);
    c.add(this.lobbyEnergyText);
    this.lobbyPaws = [];
    for (let i = 0; i < MG_ENERGY_MAX; i++) {
      const paw = sc.add.image(-96 + i * 32, 259, 'icon_paw').setDisplaySize(28, 28);
      c.add(paw);
      this.lobbyPaws.push(paw);
    }
    this.lobbyEnergyTimer = addText(sc, 282, 259, '', 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5);
    c.add(this.lobbyEnergyTimer);
    // нижний ряд: лапки за рекламу (если реклама есть, v1.32) и за монеты + таблица лидеров (v1.25)
    if (this.hasAds) {
      this.lobbyAdBtn = new UIButton(sc, {
        x: -270,
        y: 316,
        w: 250,
        h: 42,
        icon: 'icon_ad',
        label: i18n('+1 лапка за рекламу'),
        color: 'gold',
        fontSize: 15.5,
        radius: 21,
        onClick: () => {
          void this.onEnergyAd();
        },
      });
      c.add(this.lobbyAdBtn);
    }
    this.lobbyCoinBtn = new UIButton(sc, {
      x: this.hasAds ? 0 : -135,
      y: 316,
      w: 250,
      h: 42,
      icon: 'icon_coin',
      label: i18n('+1 лапка за монеты'),
      color: 'cream',
      fontSize: 15.5,
      radius: 21,
      onClick: () => this.onEnergyCoins(),
    });
    c.add(this.lobbyCoinBtn);
    c.add(
      new UIButton(sc, {
        x: this.hasAds ? 270 : 135,
        y: 316,
        w: 250,
        h: 42,
        icon: 'icon_star',
        label: i18n('Таблица лидеров'),
        color: 'lavender',
        fontSize: 15.5,
        radius: 21,
        onClick: () => this.openLeaders('match3'),
      }),
    );
  }

  private buildGame(c: Phaser.GameObjects.Container, id: GameId): void {
    const sc = this.scene;
    const info = GAME_INFO[id];
    addModalHeader(c, sc, MW, MH, info.name, info.tag);
    addCloseButton(c, sc, MW, MH, () => this.modal.close());
    c.add(
      new UIButton(sc, {
        x: -MW / 2 + 94,
        y: -MH / 2 + 44,
        w: 140,
        h: 42,
        icon: 'icon_left',
        label: i18n('К играм'),
        color: 'cream',
        fontSize: 15,
        radius: 21,
        onClick: () => {
          audio.play('click');
          this.goLobby();
        },
      }),
    );
    // остаток лапок под кнопкой «К играм» (обновляется тиком)
    this.gameEnergyText = addText(sc, -MW / 2 + 94, -MH / 2 + 82, '', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5);
    c.add(this.gameEnergyText);
    if (id === 'match3') this.active = new Match3Game(this, c);
    else if (id === 'tetris') this.active = new BlockGame(this, c);
    else {
      const petId = PZ_PETS[this.puzzleSeq % PZ_PETS.length];
      this.puzzleSeq += 1;
      this.active = new PuzzleGame(this, c, petId);
    }
  }

  /**
   * Итоговая плашка поверх поля игры: рекорд/награда, кнопки «Ещё раз» и «К играм»,
   * а по желанию — дополнительная кнопка (например, «Продолжить за рекламу»).
   */
  showResult(o: {
    root: Phaser.GameObjects.Container;
    x: number;
    y: number;
    w: number;
    h: number;
    win: boolean;
    title: string;
    subtitle: string;
    reward: string;
    rewardPaid: boolean;
    onRestart: () => void;
    ad?: { label: string; onClick: () => void } | null;
  }): Phaser.GameObjects.Container {
    const sc = this.scene;
    const ov = sc.add.container(o.x, o.y);
    o.root.add(ov);
    // затемнение поля + перехват кликов (чтобы нельзя было нажимать плитки под плашкой)
    const shade = sc.add.rectangle(0, 0, o.w, o.h, 0x3a2636, 0.3).setInteractive();
    shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev.stopPropagation());
    ov.add(shade);
    const pw = Math.min(480, Math.max(o.w - 16, 400));
    const ph = o.ad ? 352 : 286;
    const g = sc.add.graphics();
    drawPanel(g, -pw / 2, -ph / 2, pw, ph, { radius: 28, fill: 0xfffdf9, border: o.win ? 0xf0c060 : 0xf0c7b6, shadow: true, shadowAlpha: 0.24, highlight: false });
    ov.add(g);
    // белая «шапка»-конфетти на панели
    const cap = sc.add.graphics();
    cap.fillStyle(o.win ? 0xfff3d0 : 0xfde8ef, 0.9);
    cap.fillRoundedRect(-pw / 2 + 10, -ph / 2 + 10, pw - 20, 64, 22);
    ov.add(cap);
    ov.add(addText(sc, 0, -ph / 2 + 42, o.title, 30, o.win ? '#D95F86' : COLORS.brown).setOrigin(0.5));
    ov.add(addText(sc, 0, -ph / 2 + 98, o.subtitle, 19, COLORS.brown).setOrigin(0.5));
    if (o.rewardPaid) {
      ov.add(sc.add.image(-66, -ph / 2 + 138, 'icon_coin').setDisplaySize(28, 28));
      ov.add(addText(sc, -46, -ph / 2 + 138, o.reward, 22, GOLD_TEXT).setOrigin(0, 0.5));
    } else {
      ov.add(
        addText(sc, 0, -ph / 2 + 138, o.reward, 15, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: pw - 48 },
        }).setOrigin(0.5),
      );
    }
    if (o.ad) {
      ov.add(
        new UIButton(sc, {
          x: 0,
          y: 8,
          w: pw - 56,
          h: 46,
          icon: 'icon_ad',
          label: o.ad.label,
          color: 'gold',
          fontSize: 18,
          radius: 23,
          onClick: () => o.ad?.onClick(),
        }),
      );
    }
    const btnY = ph / 2 - 50;
    ov.add(
      new UIButton(sc, {
        x: -98,
        y: btnY,
        w: 178,
        h: 52,
        icon: 'icon_replay',
        label: i18n('Ещё раз'),
        color: 'pink',
        fontSize: 19,
        radius: 26,
        onClick: () => {
          void this.maybeInterstitial().then(() => o.onRestart());
        },
      }),
    );
    ov.add(
      new UIButton(sc, {
        x: 98,
        y: btnY,
        w: 178,
        h: 52,
        label: i18n('К играм'),
        color: 'cream',
        fontSize: 19,
        radius: 26,
        onClick: () => {
          audio.play('click');
          void this.maybeInterstitial().then(() => this.goLobby());
        },
      }),
    );
    if (o.win) {
      burst(sc, o.root, o.x, o.y - ph / 2 + 20, ['p_star', 'p_sparkle', 'p_heart', 'p_coin'], 18, 170, 26, 900);
      audio.play('quest');
    }
    return ov;
  }
}

/* =========================================================================
 *  Общая основа партии: результат, «тихое» завершение при уходе, плашка
 * ========================================================================= */

abstract class BaseGame {
  abstract readonly id: GameId;
  status: GameStatus = 'playing';
  score = 0;
  lastResult: WinResult | null = null;
  protected submitted = false;
  protected alive = true;
  protected scene: Phaser.Scene;
  protected root: Phaser.GameObjects.Container;
  protected overlayRoot: Phaser.GameObjects.Container | null = null;
  /** Остаток подсказок в этой партии (v1.24): бесплатные, а когда кончатся — «за рекламу». */
  protected hintsLeft = MG_HINTS_PER_RUN;
  protected hintBtn: UIButton | null = null;
  private hintAdBusy = false;

  constructor(
    protected ui: MinigamesUI,
    content: Phaser.GameObjects.Container,
  ) {
    this.scene = ui.scene;
    this.root = this.scene.add.container(0, 0);
    content.add(this.root);
  }

  /**
   * Кнопка подсказки с лимитом (v1.24): «Подсказка · N» с остатком бесплатных,
   * а на нуле — «Подсказка за рекламу» с иконкой ролика.
   */
  protected buildHintButton(sc: Phaser.Scene, o: { x: number; y: number; w: number; h: number; fontSize: number; radius: number }): UIButton {
    const btn = new UIButton(sc, {
      x: o.x,
      y: o.y,
      w: o.w,
      h: o.h,
      icon: 'icon_sparkle',
      label: i18n('Подсказка · {0}', [this.hintsLeft]),
      color: 'gold',
      fontSize: o.fontSize,
      radius: o.radius,
      onClick: () => {
        void this.useHint();
      },
    });
    this.hintBtn = btn;
    this.refreshHintButton();
    return btn;
  }

  /** Новая партия — снова полный запас подсказок. */
  protected resetHints(): void {
    this.hintsLeft = MG_HINTS_PER_RUN;
    this.refreshHintButton();
  }

  protected refreshHintButton(): void {
    const btn = this.hintBtn;
    if (!btn) return;
    // v1.32: бесплатные подсказки кончились, а рекламы на площадке нет — кнопку убираем
    if (this.hintsLeft <= 0 && !this.ui.hasAds) {
      btn.setVisible(false);
      return;
    }
    btn.setVisible(true);
    if (this.hintsLeft > 0) {
      btn.setIcon('icon_sparkle');
      btn.setLabel(i18n('Подсказка · {0}', [this.hintsLeft]));
    } else {
      btn.setIcon('icon_ad');
      btn.setLabel(i18n('Подсказка за рекламу'));
    }
  }

  /** Нажатие на подсказку: тратит бесплатную, а на нуле показывает ролик и даёт +2 подсказки. */
  protected async useHint(): Promise<void> {
    if (!this.alive || this.status !== 'playing' || this.hintAdBusy) return;
    if (this.hintsLeft > 0) {
      if (!this.showHint()) return;
      this.hintsLeft -= 1;
      analytics.track('hint_used');
      this.refreshHintButton();
      return;
    }
    if (!this.ui.hasAds) return;
    this.hintAdBusy = true;
    const ok = await this.ui.watchAd(AD_PLACEMENTS.minigameHint);
    this.hintAdBusy = false;
    if (!this.alive || !ok || this.status !== 'playing') return;
    analytics.track('hint_ad');
    this.hintsLeft += MG_HINT_AD_GRANT;
    if (this.showHint()) this.hintsLeft -= 1;
    this.refreshHintButton();
  }

  /** Показать подсказку (у каждой игры своя); true — если подсказка действительно показана. */
  protected abstract showHint(): boolean;

  /** Зафиксировать партию в сейве (один раз; нулевой счёт не отправляется). */
  protected submitRun(): WinResult {
    if (this.submitted) return this.lastResult ?? { coins: 0, paid: false, best: false };
    this.submitted = true;
    const res = this.ui.submitRun(this.id, this.score);
    this.lastResult = res;
    return res;
  }

  /** Молча завершить незаконченную партию при уходе с экрана — рекорд и награда не теряются. */
  flushRun(): void {
    if (!this.submitted && this.score > 0) this.submitRun();
  }

  /** Текст о награде под кнопками. */
  protected rewardText(res?: WinResult): string {
    if (res && res.coins > 0) {
      // v1.31: прогрессивный бонус за партию (уровень салона / ранг легенды) показываем в итоге
      const lvB = res.levelBonus ?? 0;
      const netB = res.networkBonus ?? 0;
      if (lvB > 0 && netB > 0) return i18n('+{0} монет (в т.ч. бонус уровня +{1}, бонус сети +{2})', [res.coins, lvB, netB]);
      if (lvB > 0) return i18n('+{0} монет (в т.ч. бонус уровня +{1})', [res.coins, lvB]);
      if (netB > 0) return i18n('+{0} монет (в т.ч. бонус сети +{1})', [res.coins, netB]);
      return i18n('+{0} монет', [res.coins]);
    }
    if (this.score < MG_PAY_MIN[this.id]) return i18n('Наберите {0} очков — и партия принесёт монеты', [MG_PAY_MIN[this.id]]);
    return i18n('Награды на сегодня закончились — играйте в удовольствие!');
  }

  /** Строка-подсказка о награде для панели игры. */
  protected rewardHint(): string {
    const info = GAME_INFO[this.id];
    return i18n('Награда: +{0} монет за партию от {1} очков · сегодня ещё {2} из {3}', [info.reward, MG_PAY_MIN[this.id], this.ui.store.mgRewardsLeft(), MG_DAILY_LIMIT]);
  }

  protected killOverlay(): void {
    if (this.overlayRoot) {
      this.overlayRoot.destroy();
      this.overlayRoot = null;
    }
  }

  abstract destroy(): void;
}

/* =========================================================================
 *  «Три в ряд»: 8×8 зверят, раунды с целью и запасом ходов — рекорд по очкам
 * ========================================================================= */

// v1.15: поле «Трёх в ряд» крупнее (было 56 px) — плитки удобно нажимать пальцем
const M3_CELL = 68;
/** Зазор между плитками сетки «Трёх в ряд» (v1.26: был 6 px — сетка читается плотнее). */
const M3_GAP = 2;
const M3_TILE = M3_CELL - M3_GAP;
const M3_BX = -288;
const M3_BY = 42;
const M3_BOARD = M3_COLS * M3_CELL;
/** Левая кромка правой панели и её ширина (x0..x0+w = 18..578 при окне 1250). */
const M3_PX = 18;
const M3_PW = 560;
/** Бонус за каждый сэкономленный ход при переходе к следующему раунду. */
const M3_LEFTOVER_BONUS = 10;

export class Match3Game extends BaseGame {
  readonly id: GameId = 'match3';
  board: number[] = [];
  moves = 0;
  /** Текущий раунд (с 1), его цель и сколько очков в нём уже набрано. */
  round = 1;
  goal = m3RoundGoal(1);
  roundGained = 0;
  movesLeft = M3_ROUND_MOVES;
  revived = false;
  busy = false;
  selected: number | null = null;
  rng: () => number = Math.random;

  private boardRoot: Phaser.GameObjects.Container;
  private tiles: Array<Phaser.GameObjects.Image | null> = [];
  private textScore!: Phaser.GameObjects.Text;
  private textGoal!: Phaser.GameObjects.Text;
  private textGoalLabel!: Phaser.GameObjects.Text;
  private textMovesLeft!: Phaser.GameObjects.Text;
  private textRecord!: Phaser.GameObjects.Text;
  private textReward!: Phaser.GameObjects.Text;
  private goalBar!: Phaser.GameObjects.Graphics;
  private wobble: Phaser.Time.TimerEvent;
  private readonly bs: number;

  constructor(ui: MinigamesUI, content: Phaser.GameObjects.Container) {
    super(ui, content);
    this.bs = M3_TILE / faceTexSize(this.scene);
    this.boardRoot = this.scene.add.container(M3_BX, M3_BY);
    this.root.add(this.boardRoot);
    this.buildBoardBg();
    this.buildPanel();
    this.wobble = this.scene.time.addEvent({ delay: 2300, loop: true, callback: () => this.idleWobble() });
    this.newGame();
  }

  private tileXY(i: number): { x: number; y: number } {
    const c = i % M3_COLS;
    const r = Math.floor(i / M3_COLS);
    return { x: (c - (M3_COLS - 1) / 2) * M3_CELL, y: (r - (M3_ROWS - 1) / 2) * M3_CELL };
  }

  private buildBoardBg(): void {
    const g = this.scene.add.graphics();
    const half = M3_BOARD / 2;
    drawPanel(g, M3_BX - half - 10, M3_BY - half - 10, M3_BOARD + 20, M3_BOARD + 20, {
      radius: 28,
      fill: 0xfff0f6,
      border: 0xf2c9d9,
      shadow: true,
      shadowAlpha: 0.14,
      highlight: false,
    });
    for (let r = 0; r < M3_ROWS; r++) {
      for (let c = 0; c < M3_COLS; c++) {
        const x = M3_BX - half + c * M3_CELL + M3_GAP / 2;
        const y = M3_BY - half + r * M3_CELL + M3_GAP / 2;
        g.fillStyle(0xffffff, (r + c) % 2 === 0 ? 0.55 : 0.3);
        g.fillRoundedRect(x, y, M3_TILE, M3_TILE, 15);
      }
    }
    this.root.add(g);
    this.root.moveTo(g, 0);
  }

  private buildPanel(): void {
    const sc = this.scene;
    const x0 = M3_PX;
    const w = M3_PW;
    addCard(this.root, sc, x0, -190, w, 118, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 22, -168, i18n('Очки'), 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textScore = addText(sc, x0 + 22, -144, '0', 42, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textScore);
    this.textRecord = addText(sc, x0 + w - 22, -138, i18n('Рекорд: 0'), 21, GOLD_TEXT).setOrigin(1, 0.5);
    this.root.add(this.textRecord);

    addCard(this.root, sc, x0, -60, w, 104, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.textGoalLabel = addText(sc, x0 + 22, -42, i18n('Цель раунда 1'), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
    this.root.add(this.textGoalLabel);
    this.textGoal = addText(sc, x0 + 22, -16, '0 / 250', 32, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textGoal);
    this.root.add(addText(sc, x0 + w - 22, -42, i18n('Осталось ходов'), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    this.textMovesLeft = addText(sc, x0 + w - 22, -16, String(M3_ROUND_MOVES), 32, COLORS.brown).setOrigin(1, 0);
    this.root.add(this.textMovesLeft);
    this.goalBar = sc.add.graphics();
    this.root.add(this.goalBar);

    this.root.add(
      addText(sc, x0 + 6, 56, GAME_INFO.match3.rules, 15.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w - 12 },
        lineSpacing: 3,
      }).setOrigin(0, 0),
    );

    // v1.24: подсказка стала лимитированной — кнопке нужно место под счётчик и «за рекламу»
    this.root.add(this.buildHintButton(sc, { x: x0 + 112, y: 196, w: 200, h: 52, fontSize: 16.5, radius: 26 }));
    this.root.add(
      new UIButton(sc, {
        x: x0 + 290,
        y: 196,
        w: 140,
        h: 52,
        icon: 'icon_replay',
        label: i18n('Заново'),
        color: 'cream',
        fontSize: 16,
        radius: 26,
        onClick: () => this.ui.startGame('match3'),
      }),
    );
    this.root.add(
      new UIButton(sc, {
        x: x0 + 462,
        y: 196,
        w: 190,
        h: 52,
        icon: 'icon_star',
        label: i18n('Закончить'),
        color: 'pink',
        fontSize: 18,
        radius: 26,
        onClick: () => this.finishRun(),
      }),
    );
    this.textReward = addText(sc, x0 + w / 2, 252, '', 15, GOLD_TEXT, { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 20 } }).setOrigin(0.5, 0);
    this.root.add(this.textReward);
  }

  private makeTile(kind: number, idx: number, x: number, y: number): Phaser.GameObjects.Image {
    const img = this.scene.add.image(x, y, mgFaceKey(kind)).setScale(this.bs);
    img.setData('cell', idx);
    img.setInteractive();
    if (img.input) img.input.cursor = 'pointer';
    img.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.onTile(img.getData('cell') as number);
    });
    this.boardRoot.add(img);
    return img;
  }

  /** Новая партия: свежая доска, первый раунд, очки и счётчик ходов сброшены. */
  newGame(): void {
    this.alive = true;
    this.killOverlay();
    this.status = 'playing';
    this.busy = false;
    this.selected = null;
    this.score = 0;
    this.moves = 0;
    this.round = 1;
    this.goal = m3RoundGoal(1);
    this.roundGained = 0;
    this.movesLeft = M3_ROUND_MOVES;
    this.revived = false;
    this.submitted = false;
    this.lastResult = null;
    this.resetHints();
    this.board = m3MakeBoard(this.rng);
    for (const img of this.tiles) img?.destroy();
    this.tiles = [];
    this.boardRoot.removeAll(true);
    for (let i = 0; i < M3_COLS * M3_ROWS; i++) {
      const p = this.tileXY(i);
      const img = this.makeTile(this.board[i], i, p.x, p.y - 26);
      img.setAlpha(0);
      this.tiles[i] = img;
      const delay = (i % M3_COLS) * 18 + Math.floor(i / M3_COLS) * 16;
      this.scene.tweens.add({ targets: img, y: p.y, alpha: 1, duration: 240, delay, ease: 'Back.easeOut' });
    }
    this.updateHud();
  }

  private select(i: number | null): void {
    this.selected = i;
    for (let k = 0; k < this.tiles.length; k++) {
      const img = this.tiles[k];
      if (!img || !img.active) continue;
      const target = k === i ? this.bs * 1.15 : this.bs;
      if (Math.abs(img.scaleX - target) < 0.001) continue;
      this.scene.tweens.add({ targets: img, scaleX: target, scaleY: target, duration: 110, ease: 'Back.easeOut' });
    }
  }

  private onTile(i: number): void {
    if (!this.alive || this.busy || this.status !== 'playing') return;
    if (this.selected === null) {
      audio.play('click');
      this.select(i);
      return;
    }
    if (this.selected === i) {
      this.select(null);
      return;
    }
    const a = this.selected;
    const adj = Math.abs((a % M3_COLS) - (i % M3_COLS)) + Math.abs(Math.floor(a / M3_COLS) - Math.floor(i / M3_COLS)) === 1;
    if (!adj) {
      audio.play('click');
      this.select(i);
      return;
    }
    this.select(null);
    void this.trySwap(a, i);
  }

  /** Обмен соседних плиток (публичный — используется и для авто-игры в тестах). */
  async trySwap(a: number, b: number): Promise<void> {
    if (!this.alive || this.busy || this.status !== 'playing') return;
    const ta = this.tiles[a];
    const tb = this.tiles[b];
    if (!ta || !tb) return;
    this.busy = true;
    const pa = this.tileXY(a);
    const pb = this.tileXY(b);
    audio.play('click');
    this.scene.tweens.add({ targets: ta, x: pb.x, y: pb.y, duration: 150, ease: 'Cubic.easeOut' });
    this.scene.tweens.add({ targets: tb, x: pa.x, y: pa.y, duration: 150, ease: 'Cubic.easeOut' });
    await wait(this.scene, 165);
    if (!this.alive) return;
    const ka = this.board[a];
    const kb = this.board[b];
    this.board[a] = kb;
    this.board[b] = ka;
    this.tiles[a] = tb;
    this.tiles[b] = ta;
    ta.setData('cell', b);
    tb.setData('cell', a);
    if (m3FindMatches(this.board).length === 0) {
      // обмен не даёт ряда — возвращаем зверят на место
      this.board[a] = ka;
      this.board[b] = kb;
      this.tiles[a] = ta;
      this.tiles[b] = tb;
      ta.setData('cell', a);
      tb.setData('cell', b);
      audio.play('error');
      this.scene.tweens.add({ targets: ta, x: pa.x, y: pa.y, duration: 170, ease: 'Back.easeOut' });
      this.scene.tweens.add({ targets: tb, x: pb.x, y: pb.y, duration: 170, ease: 'Back.easeOut' });
      await wait(this.scene, 180);
      this.busy = false;
      return;
    }
    this.moves += 1;
    this.movesLeft -= 1;
    this.updateHud();
    await this.resolve(1);
    if (!this.alive) return;
    if (this.status !== 'playing') return;
    // цель раунда набрана — новый раунд с полным запасом ходов и бонусом за сэкономленные
    if (this.roundGained >= this.goal) {
      this.completeRound();
      if (!m3HasMove(this.board)) await this.shuffleBoard();
      this.busy = false;
      return;
    }
    // ходы кончились раньше цели — поражение (партию можно продолжить за рекламу)
    if (this.movesLeft <= 0) {
      this.finish(true);
      return;
    }
    if (!m3HasMove(this.board)) await this.shuffleBoard();
    this.busy = false;
  }

  /** Раунд пройден: бонус за сэкономленные ходы, следующая цель и новый запас ходов. */
  private completeRound(): void {
    const done = this.round;
    const bonus = Math.max(0, this.movesLeft) * M3_LEFTOVER_BONUS;
    this.score += bonus;
    this.round += 1;
    this.roundGained = 0;
    this.goal = m3RoundGoal(this.round);
    this.movesLeft = M3_ROUND_MOVES;
    this.updateHud();
    audio.play('upgrade');
    floatText(
      this.scene,
      this.root,
      M3_BX,
      M3_BY - 30,
      bonus > 0 ? i18n('Раунд {0} пройден! Бонус +{1}', [done, bonus]) : i18n('Раунд {0} пройден!', [done]),
      '#4FA987',
      24,
    );
    burst(this.scene, this.root, M3_BX, M3_BY, ['p_star', 'p_sparkle', 'p_heart'], 16, 200, 24, 820);
  }

  private async resolve(chain: number): Promise<void> {
    for (;;) {
      if (!this.alive) return;
      const matches = m3FindMatches(this.board);
      if (matches.length === 0) break;
      const gain = m3Score(matches.length, chain);
      this.score += gain;
      this.roundGained += gain;
      this.updateHud();
      audio.play(chain === 1 ? 'pop' : 'star');
      let sx = 0;
      let sy = 0;
      for (const i of matches) {
        const p = this.tileXY(i);
        sx += p.x;
        sy += p.y;
        burst(this.scene, this.root, M3_BX + p.x, M3_BY + p.y, ['p_heart', 'p_star', 'p_sparkle'], 2, 30, 16, 500);
      }
      const cx = M3_BX + sx / matches.length;
      const cy = M3_BY + sy / matches.length - 6;
      floatText(this.scene, this.root, cx, cy, chain > 1 ? `+${gain} ×${chain}` : `+${gain}`, chain > 1 ? '#F0A52A' : '#D95F86', chain > 1 ? 27 : 22);
      for (const i of matches) {
        const img = this.tiles[i];
        this.tiles[i] = null;
        this.board[i] = -1;
        if (!img) continue;
        const bs = this.bs;
        this.scene.tweens.add({
          targets: img,
          scaleX: bs * 1.32,
          scaleY: bs * 1.32,
          duration: 90,
          ease: 'Sine.easeOut',
          onComplete: () => {
            if (!img.active) return;
            this.scene.tweens.add({
              targets: img,
              scaleX: bs * 0.05,
              scaleY: bs * 0.05,
              alpha: 0,
              angle: (i % 2 ? 1 : -1) * 28,
              duration: 170,
              ease: 'Back.easeIn',
              onComplete: () => img.destroy(),
            });
          },
        });
      }
      await wait(this.scene, 360);
      if (!this.alive) return;
      this.collapseAndRefill();
      await wait(this.scene, 340);
      chain += 1;
    }
  }

  /** Опускает оставшихся зверят и досыпает новых сверху. */
  private collapseAndRefill(): void {
    const cols = M3_COLS;
    const rows = M3_ROWS;
    for (let c = 0; c < cols; c++) {
      let write = rows - 1;
      for (let r = rows - 1; r >= 0; r--) {
        const idx = r * cols + c;
        const img = this.tiles[idx];
        if (!img) continue;
        if (r !== write) {
          const widx = write * cols + c;
          this.tiles[widx] = img;
          this.tiles[idx] = null;
          this.board[widx] = this.board[idx];
          this.board[idx] = -1;
          img.setData('cell', widx);
          const np = this.tileXY(widx);
          this.scene.tweens.add({ targets: img, x: np.x, y: np.y, duration: 260, ease: 'Bounce.easeOut' });
        }
        write -= 1;
      }
      for (let r = write; r >= 0; r--) {
        const idx = r * cols + c;
        const kind = Math.floor(this.rng() * M3_KINDS) % M3_KINDS;
        this.board[idx] = kind;
        const np = this.tileXY(idx);
        const img = this.makeTile(kind, idx, np.x, np.y - (write + 1) * M3_CELL);
        this.tiles[idx] = img;
        this.scene.tweens.add({ targets: img, y: np.y, duration: 270, delay: (write - r) * 35, ease: 'Cubic.easeOut' });
      }
    }
  }

  private async shuffleBoard(): Promise<void> {
    audio.play('pop');
    floatText(this.scene, this.root, M3_BX, M3_BY - 170, i18n('Ходов нет — перемешиваем!'), '#8A6A58', 22);
    this.board = m3Shuffle(this.board, this.rng);
    for (const img of this.tiles) {
      if (img) this.scene.tweens.add({ targets: img, scaleX: this.bs * 0.2, scaleY: this.bs * 0.2, duration: 160, ease: 'Back.easeIn' });
    }
    await wait(this.scene, 180);
    if (!this.alive) return;
    for (let i = 0; i < this.tiles.length; i++) {
      const img = this.tiles[i];
      if (!img) continue;
      img.setTexture(mgFaceKey(this.board[i]));
      this.scene.tweens.add({ targets: img, scaleX: this.bs, scaleY: this.bs, duration: 200, delay: (i % 8) * 14, ease: 'Back.easeOut' });
    }
    await wait(this.scene, 360);
  }

  private idleWobble(): void {
    if (!this.alive || this.busy || this.status !== 'playing') return;
    for (let n = 0; n < 2; n++) {
      // декоративное покачивание не должно расходовать игровой ГПСЧ партии
      const i = Math.floor(Math.random() * this.tiles.length);
      const img = this.tiles[i];
      if (!img || !img.active || i === this.selected) continue;
      this.scene.tweens.add({ targets: img, scaleX: this.bs * 1.07, scaleY: this.bs * 1.07, angle: n === 0 ? 4 : -4, duration: 140, yoyo: true, ease: 'Sine.easeInOut' });
    }
  }

  /** Лучший по немедленной выгоде ход (подсказка и авто-игра в тестах). */
  bestMove(): [number, number] | null {
    const b = [...this.board];
    let best: [number, number] | null = null;
    let bestGain = 0;
    const tryPair = (i: number, j: number): void => {
      if (b[i] === b[j]) return;
      [b[i], b[j]] = [b[j], b[i]];
      const ms = m3FindMatches(b, M3_COLS, M3_ROWS);
      if (ms.length > 0) {
        const gain = m3Score(ms.length, 1);
        if (gain > bestGain) {
          bestGain = gain;
          best = [i, j];
        }
      }
      [b[i], b[j]] = [b[j], b[i]];
    };
    for (let r = 0; r < M3_ROWS; r++) {
      for (let c = 0; c < M3_COLS; c++) {
        const i = r * M3_COLS + c;
        if (c + 1 < M3_COLS) tryPair(i, i + 1);
        if (r + 1 < M3_ROWS) tryPair(i, i + M3_COLS);
      }
    }
    return best;
  }

  protected showHint(): boolean {
    if (!this.alive || this.busy || this.status !== 'playing') return false;
    const h = this.bestMove() ?? m3FindHint(this.board);
    if (!h) return false;
    audio.play('click');
    for (const i of h) {
      const img = this.tiles[i];
      if (!img || !img.active) continue;
      this.scene.tweens.add({ targets: img, scaleX: this.bs * 1.18, scaleY: this.bs * 1.18, duration: 170, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
    }
    return true;
  }

  private updateHud(): void {
    this.textScore?.setText(String(this.score));
    this.textGoalLabel?.setText(i18n('Цель раунда {0}', [this.round]));
    this.textGoal?.setText(`${Math.min(this.roundGained, this.goal)} / ${this.goal}`);
    this.textMovesLeft?.setText(String(Math.max(0, this.movesLeft)));
    this.textMovesLeft?.setColor(this.movesLeft <= 3 ? '#D95F86' : COLORS.brown);
    const best = this.ui.store.data.minigames.bestMatch3;
    this.textRecord?.setText(i18n('Рекорд: {0}', [Math.max(best, this.score)]));
    if (this.goalBar) {
      const x0 = M3_PX;
      const bw = M3_PW - 44;
      const frac = Phaser.Math.Clamp(this.roundGained / Math.max(1, this.goal), 0, 1);
      this.goalBar.clear();
      this.goalBar.fillStyle(0xf6e6ec, 1);
      this.goalBar.fillRoundedRect(x0 + 22, 28, bw, 9, 4.5);
      if (frac > 0) {
        this.goalBar.fillStyle(0xf5c04a, 1);
        this.goalBar.fillRoundedRect(x0 + 22, 28, Math.max(9, bw * frac), 9, 4.5);
      }
    }
    if (this.textReward) {
      const left = this.ui.store.mgRewardsLeft();
      this.textReward.setText(this.rewardHint());
      this.textReward.setColor(left > 0 ? GOLD_TEXT : COLORS.brownSoft);
    }
  }

  /** «Закончить»: партия завершается по желанию игрока, итог — очки и рекорд. */
  finishRun(): void {
    this.finish(false);
  }

  /** Конец партии: lose — ходы кончились раньше цели (можно продолжить за рекламу). */
  private finish(lose: boolean): void {
    if (!this.alive || this.status !== 'playing') return;
    this.status = 'ended';
    this.busy = true;
    this.select(null);
    audio.play(lose ? 'error' : 'success');
    const res = this.submitRun();
    // v1.20: межстраничная реклама здесь не показывается — игрок сначала видит итог партии;
    // ролик может показаться только при уходе с экрана итогов («Ещё раз» / «К играм»).
    this.overlayRoot = this.ui.showResult({
      root: this.root,
      x: M3_BX,
      y: M3_BY,
      w: M3_BOARD + 20,
      h: M3_BOARD + 20,
      win: res.best,
      title: res.best ? i18n('Новый рекорд!') : lose ? i18n('Ходы закончились') : i18n('Партия завершена'),
      subtitle: i18n('Очки: {0} · раунд: {1} · ходов: {2}{3}', [this.score, this.round, this.moves, res.best ? i18n(' · рекорд!') : '']),
      reward: this.rewardText(res),
      rewardPaid: res.coins > 0,
      ad:
        lose && !this.revived && this.ui.hasAds
          ? {
              label: i18n('Продолжить: +{0} ходов за рекламу', [M3_REVIVE_MOVES]),
              onClick: () => {
                void this.reviveForAd();
              },
            }
          : null,
      onRestart: () => this.ui.startGame('match3'),
    });
  }

  /** «Продолжить за рекламу»: ролик площадки → +10 ходов в текущем раунде, партия идёт дальше. */
  private async reviveForAd(): Promise<void> {
    if (!this.alive || this.status !== 'ended' || this.revived || this.movesLeft > 0) return;
    const ok = await this.ui.watchAd(AD_PLACEMENTS.minigameRevive);
    if (!this.alive || !ok || this.status !== 'ended' || this.revived) return;
    analytics.track('minigame_revive');
    this.revived = true;
    this.submitted = false; // итог продолженной партии зафиксируем заново — с большим счётом
    this.killOverlay();
    this.status = 'playing';
    this.busy = false;
    this.movesLeft += M3_REVIVE_MOVES;
    audio.play('upgrade');
    floatText(this.scene, this.root, M3_BX, M3_BY - 30, i18n('Ещё {0} ходов!', [M3_REVIVE_MOVES]), '#4FA987', 28);
    this.updateHud();
  }

  /** Состояние для отладки и тестов. */
  debugState(): {
    status: GameStatus;
    score: number;
    moves: number;
    round: number;
    goal: number;
    roundGained: number;
    movesLeft: number;
    revived: boolean;
    board: number[];
    hint: [number, number] | null;
    hintsLeft: number;
  } {
    return {
      status: this.status,
      score: this.score,
      moves: this.moves,
      round: this.round,
      goal: this.goal,
      roundGained: this.roundGained,
      movesLeft: this.movesLeft,
      revived: this.revived,
      board: [...this.board],
      hint: m3FindHint(this.board),
      hintsLeft: this.hintsLeft,
    };
  }

  /** Мгновенно довести партию до поражения (для проверки экрана поражения в тестах). */
  debugForceLose(): void {
    if (this.alive && this.status === 'playing' && !this.busy) {
      this.roundGained = 0;
      this.movesLeft = 0;
      this.finish(true);
    }
  }

  destroy(): void {
    this.alive = false;
    this.wobble?.remove();
    this.killOverlay();
    this.root.destroy();
  }
}

/* =========================================================================
 *  «Блоки» (v1.16 → v1.17): поле 9×9 из девяти квадратов 3×3, фигурки перетаскивают
 *  с подноса. Полный ряд, столбец или квадрат 3×3 исчезает. Игра бесконечная:
 *  она заканчивается, когда ни одна из трёх фигурок не помещается на поле.
 *  v1.17: поле крупное (почти вся высота окна), поднос — просто фигурки на стандартном
 *  фоне, а не отдельная панель с «карманами»; при переносе фигурка плавно следует за
 *  пальцем/курсором, а поле подсвечивает место установки.
 *  v1.18: поле 558 px, а три фигурки стоят столбцом сразу справа от поля — тянуться далеко
 *  не нужно; зона нажатия — вся фигурка целиком (Phaser сам центрирует её по контейнеру).
 *  v1.24: фигурки на подносе — в натуральную величину (клетка 62 px, как на поле):
 *  их видно и легко схватить; при переносе фигурка висит над пальцем/курсором
 *  (палец не закрывает место установки). Инфо-панель ужата и уехала правее,
 *  чтобы столбцу фигурок хватило места; если три крупные фигурки не помещаются
 *  по высоте — столбец слегка ужимается (обычно масштаб 1:1).
 * ========================================================================= */

const BP_CELL = 62;
/** Зазор между клетками поля «Блоков» и размер цветной плитки в клетке (v1.26). */
const BP_GAP = 3;
const BP_FACE = BP_CELL - BP_GAP;
const BP_BOARD = BP_N * BP_CELL; // 558
const BP_BX = -333;
const BP_BY = 35;
/** Колонка фигурок справа от поля: центр по X, верх/низ зоны и зазор между фигурками. */
const BP_TRAY_X = 116;
const BP_TRAY_TOP = -232;
const BP_TRAY_BOTTOM = 344;
const BP_TRAY_GAP = 12;
/** Панель с очками/правилами — правее колонки фигурок. */
const BP_PX = 278;
const BP_PW = 340;
/** Подъём фигурки над указателем при захвате (v1.24): палец/курсор не закрывает клетки. */
const BP_LIFT_TOUCH = 28;
const BP_LIFT_MOUSE = 10;

export class BlockGame extends BaseGame {
  readonly id: GameId = 'tetris';
  board: number[] = new Array<number>(BP_N * BP_N).fill(-1);
  pieces: Array<BpPiece | null> = [null, null, null];
  lines = 0;
  revived = false;
  rng: () => number = Math.random;

  private busy = false;
  private cellRoot!: Phaser.GameObjects.Container;
  private trayRoot!: Phaser.GameObjects.Container;
  private ghostRoot!: Phaser.GameObjects.Container;
  private hintG!: Phaser.GameObjects.Graphics;
  private cellImgs: Array<Phaser.GameObjects.Image | null> = new Array(BP_N * BP_N).fill(null);
  private trayViews: Array<Phaser.GameObjects.Container | null> = [null, null, null];
  /** Раскладка фигурок на подносе (v1.24): центр, масштаб (обычно 1 — в размер поля). */
  private traySlots: Array<{ x: number; y: number; scale: number }> = [
    { x: BP_TRAY_X, y: 0, scale: 1 },
    { x: BP_TRAY_X, y: 0, scale: 1 },
    { x: BP_TRAY_X, y: 0, scale: 1 },
  ];
  private drag: {
    slot: number;
    piece: BpPiece;
    fracX: number;
    fracY: number;
    ghost: Phaser.GameObjects.Container;
    /** Сдвиг призрака по Y относительно указателя: отрицательный — фигурка висит над пальцем. */
    lift: number;
    col: number;
    row: number;
    valid: boolean;
  } | null = null;
  private textScore!: Phaser.GameObjects.Text;
  private textLines!: Phaser.GameObjects.Text;
  private textRecord!: Phaser.GameObjects.Text;
  private textReward!: Phaser.GameObjects.Text;
  private readonly bs: number;
  private moveHandler: (p: Phaser.Input.Pointer) => void;
  private upHandler: (p: Phaser.Input.Pointer) => void;

  constructor(ui: MinigamesUI, content: Phaser.GameObjects.Container) {
    super(ui, content);
    this.bs = BP_FACE / faceTexSize(this.scene);
    this.buildBoardBg();
    this.buildPanel();
    this.moveHandler = (p) => this.onDragMove(p);
    this.upHandler = (p) => this.onDragUp(p);
    this.scene.input.on('pointermove', this.moveHandler);
    this.scene.input.on('pointerup', this.upHandler);
    this.scene.input.on('pointerupoutside', this.upHandler);
    this.newGame();
  }

  /* ---------------- геометрия ---------------- */

  private boardLeft(): number {
    return BP_BX - BP_BOARD / 2;
  }

  private boardTop(): number {
    return BP_BY - BP_BOARD / 2;
  }

  private cellXY(i: number): { x: number; y: number } {
    const c = i % BP_N;
    const r = Math.floor(i / BP_N);
    return {
      x: BP_BX - BP_BOARD / 2 + (c + 0.5) * BP_CELL,
      y: BP_BY - BP_BOARD / 2 + (r + 0.5) * BP_CELL,
    };
  }

  /**
   * Раскладка колонки фигурок (v1.24): каждая — в натуральную величину (клетка BP_CELL),
   * столбиком по центру зоны; если три фигурки не влезают по высоте — ужимаются
   * (масштаб < 1), чтобы ничего не вылезало за окно.
   */
  private layoutTray(): void {
    const shapes: Array<BpShape | null> = this.pieces.map((p) => (p ? BP_SHAPES[p.shape] : null));
    const active = shapes.filter((s): s is BpShape => !!s);
    const n = active.length;
    const avail = BP_TRAY_BOTTOM - BP_TRAY_TOP;
    const natural = active.reduce((sum, sh) => sum + sh.h * BP_CELL, 0);
    const scale = n > 0 ? Math.min(1, (avail - BP_TRAY_GAP * (n - 1)) / Math.max(1, natural)) : 1;
    const used = natural * scale + BP_TRAY_GAP * (n - 1);
    let y = (BP_TRAY_TOP + BP_TRAY_BOTTOM) / 2 - used / 2;
    for (let s = 0; s < 3; s++) {
      const sh = shapes[s];
      if (!sh) {
        this.traySlots[s] = { x: BP_TRAY_X, y: 0, scale: 1 };
        continue;
      }
      const h = sh.h * BP_CELL * scale;
      this.traySlots[s] = { x: BP_TRAY_X, y: y + h / 2, scale };
      y += h + BP_TRAY_GAP;
    }
  }

  /** Точка указателя в локальных координатах корня игры (работает при любой камере/масштабе). */
  private ptrLocal(p: Phaser.Input.Pointer): { x: number; y: number } {
    p.updateWorldPoint(this.scene.cameras.main);
    const m = this.root.getWorldTransformMatrix();
    const out = new Phaser.Math.Vector2();
    m.applyInverse(p.worldX, p.worldY, out);
    return { x: out.x, y: out.y };
  }

  /* ---------------- отрисовка поля и панели ---------------- */

  private buildBoardBg(): void {
    const g = this.scene.add.graphics();
    const left = this.boardLeft();
    const top = this.boardTop();
    drawPanel(g, left - 12, top - 12, BP_BOARD + 24, BP_BOARD + 24, {
      radius: 26,
      fill: 0xeef6ff,
      border: 0xbcdcf5,
      shadow: true,
      shadowAlpha: 0.14,
      highlight: false,
    });
    for (let r = 0; r < BP_N; r++) {
      for (let c = 0; c < BP_N; c++) {
        const x = left + c * BP_CELL + BP_GAP / 2;
        const y = top + r * BP_CELL + BP_GAP / 2;
        g.fillStyle(0xffffff, (r + c) % 2 === 0 ? 0.6 : 0.34);
        g.fillRoundedRect(x, y, BP_FACE, BP_FACE, 12);
      }
    }
    // девять квадратов 3×3 — чуть более плотные рамки
    for (let by = 0; by < BP_N / BP_BLOCK; by++) {
      for (let bx = 0; bx < BP_N / BP_BLOCK; bx++) {
        const x = left + bx * BP_BLOCK * BP_CELL + 1;
        const y = top + by * BP_BLOCK * BP_CELL + 1;
        const s = BP_BLOCK * BP_CELL - 2;
        g.lineStyle(3.5, 0x9cc9ee, 0.95);
        g.strokeRoundedRect(x, y, s, s, 13);
      }
    }
    this.root.add(g);

    this.cellRoot = this.scene.add.container(0, 0);
    this.root.add(this.cellRoot);
    // поднос — просто фигурки на общем фоне (без панели и «карманов»), под кнопками справа
    this.trayRoot = this.scene.add.container(0, 0);
    this.root.add(this.trayRoot);
    this.hintG = this.scene.add.graphics();
    this.root.add(this.hintG);
    this.ghostRoot = this.scene.add.container(0, 0);
    this.root.add(this.ghostRoot);
  }

  private buildPanel(): void {
    const sc = this.scene;
    const x0 = BP_PX;
    const w = BP_PW;
    const cx = x0 + w / 2;
    // v1.24: панель ужата (340 px) — в колонку слева от неё встали фигурки в натуральную величину
    addCard(this.root, sc, x0, -248, w, 112, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 20, -226, i18n('Очки'), 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textScore = addText(sc, x0 + 20, -204, '0', 42, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textScore);
    this.textRecord = addText(sc, x0 + w - 20, -226, i18n('Рекорд: 0'), 19, GOLD_TEXT).setOrigin(1, 0.5);
    this.root.add(this.textRecord);

    addCard(this.root, sc, x0, -124, w, 78, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 20, -106, i18n('Убрано линий и квадратов'), 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textLines = addText(sc, x0 + 20, -82, '0', 30, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textLines);

    // подсказка с лимитом (v1.24), затем «Заново»
    this.root.add(this.buildHintButton(sc, { x: cx, y: -2, w: w - 28, h: 46, fontSize: 17, radius: 23 }));
    this.root.add(
      new UIButton(sc, {
        x: cx,
        y: 52,
        w: w - 28,
        h: 46,
        icon: 'icon_replay',
        label: i18n('Заново'),
        color: 'cream',
        fontSize: 17,
        radius: 23,
        onClick: () => this.ui.startGame('tetris'),
      }),
    );
    this.root.add(
      addText(sc, x0 + 4, 88, GAME_INFO.tetris.rules, 13.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w - 8 },
        lineSpacing: 2,
      }).setOrigin(0, 0),
    );
    this.textReward = addText(sc, cx, 258, '', 13, GOLD_TEXT, {
      fontStyle: 'normal',
      align: 'center',
      wordWrap: { width: w - 16 },
      lineSpacing: 2,
    }).setOrigin(0.5, 0);
    this.root.add(this.textReward);
    // подпись над колонкой фигурок (сама колонка — между полем и панелью)
    this.root.add(addText(sc, BP_TRAY_X, -250, i18n('Фигурки'), 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
  }

  /* ---------------- партия ---------------- */

  newGame(): void {
    this.alive = true;
    this.killOverlay();
    this.clearDrag();
    this.status = 'playing';
    this.busy = false;
    this.score = 0;
    this.lines = 0;
    this.revived = false;
    this.submitted = false;
    this.lastResult = null;
    this.board = new Array<number>(BP_N * BP_N).fill(-1);
    this.syncCells();
    this.resetHints();
    this.newTriple(false);
    this.updateHud();
  }

  /** Перерисовать все клетки поля по массиву board. */
  private syncCells(): void {
    for (let i = 0; i < this.cellImgs.length; i++) {
      this.cellImgs[i]?.destroy();
      this.cellImgs[i] = null;
    }
    for (let i = 0; i < this.board.length; i++) {
      const v = this.board[i];
      if (v < 0) continue;
      this.addCellImage(i, v);
    }
  }

  private addCellImage(i: number, kind: number): Phaser.GameObjects.Image {
    const p = this.cellXY(i);
    const img = this.scene.add.image(p.x, p.y, mgFaceKey(kind)).setScale(this.bs);
    this.cellRoot.add(img);
    this.cellImgs[i] = img;
    return img;
  }

  /** Новый набор из трёх фигурок: сложность растёт с очками и «чувствует» рекорд. */
  private newTriple(mercy: boolean): void {
    const best = this.ui.store.data.minigames.bestTetris;
    const d = bpDifficulty(this.score, best);
    this.pieces = bpGenTriple(this.rng, this.board, d, mercy);
    this.rebuildTray();
    this.updateHud();
  }

  private rebuildTray(): void {
    for (const v of this.trayViews) v?.destroy();
    this.trayViews = [null, null, null];
    this.trayRoot.removeAll(true);
    this.layoutTray();
    for (let s = 0; s < 3; s++) {
      const piece = this.pieces[s];
      if (!piece) continue;
      const shape = BP_SHAPES[piece.shape];
      const slot = this.traySlots[s];
      // v1.24: в натуральную величину (клетка BP_CELL, как на поле), масштаб < 1 — только если не влезли
      const cell = BP_CELL * slot.scale;
      const cont = this.scene.add.container(slot.x, slot.y);
      for (const [c, r] of shape.cells) {
        const img = this.scene.add
          .image((c - (shape.w - 1) / 2) * cell, (r - (shape.h - 1) / 2) * cell, mgFaceKey(piece.kind))
          .setScale(this.bs * slot.scale);
        cont.add(img);
      }
      const w = shape.w * cell;
      const h = shape.h * cell;
      cont.setSize(w, h);
      // Phaser сам прибавляет к локальной точке displayOrigin (для контейнера это w/2, h/2),
      // поэтому прямоугольник (0,0,w,h) закрывает фигурку целиком — от центра в обе стороны
      cont.setInteractive(new Phaser.Geom.Rectangle(0, 0, w, h), Phaser.Geom.Rectangle.Contains);
      if (cont.input) cont.input.cursor = 'grab';
      cont.on('pointerdown', (p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        if (this.alive && !this.busy && this.status === 'playing') this.startDrag(s, p);
      });
      this.trayRoot.add(cont);
      this.trayViews[s] = cont;
    }
  }

  private startDrag(slot: number, p: Phaser.Input.Pointer): void {
    const piece = this.pieces[slot];
    if (!piece || this.drag) return;
    const shape = BP_SHAPES[piece.shape];
    const pt = this.ptrLocal(p);
    const sl = this.traySlots[slot];
    const cellTray = BP_CELL * sl.scale;
    const tw = shape.w * cellTray;
    const th = shape.h * cellTray;
    // доля, за которую «схватили» фигурку (0..1 по каждой оси)
    const fracX = Phaser.Math.Clamp((pt.x - (sl.x - tw / 2)) / tw, 0, 0.999);
    const fracY = Phaser.Math.Clamp((pt.y - (sl.y - th / 2)) / th, 0, 0.999);
    // v1.24: фигурка «висит» над пальцем/курсором — палец не закрывает клетки, куда её ставить
    const lift = -((shape.h * BP_CELL) / 2) - (p.wasTouch ? BP_LIFT_TOUCH : BP_LIFT_MOUSE);
    audio.play('click');
    const ghost = this.scene.add.container(pt.x, pt.y + lift);
    for (const [c, r] of shape.cells) {
      const img = this.scene.add
        .image((c - (shape.w - 1) / 2) * BP_CELL, (r - (shape.h - 1) / 2) * BP_CELL, mgFaceKey(piece.kind))
        .setScale(this.bs);
      ghost.add(img);
    }
    // лёгкая тень-подложка, чтобы фигурка в руке читалась отдельно от поля
    const shadow = this.scene.add.graphics();
    for (const [c, r] of shape.cells) {
      shadow.fillStyle(0x3a2636, 0.16);
      shadow.fillRoundedRect(
        (c - (shape.w - 1) / 2) * BP_CELL - BP_FACE / 2,
        (r - (shape.h - 1) / 2) * BP_CELL - BP_FACE / 2 + 5,
        BP_FACE,
        BP_FACE,
        BP_CELL * 0.17,
      );
    }
    ghost.addAt(shadow, 0);
    ghost.setScale(1.04);
    this.ghostRoot.add(ghost);
    this.drag = { slot, piece, fracX, fracY, ghost, lift, col: -1, row: -1, valid: false };
    const view = this.trayViews[slot];
    if (view) view.setAlpha(0.25);
    this.onDragMove(p);
  }

  /** Свободное (не округлённое) положение фигурки под указателем и клетка, куда она встанет. */
  private dragCell(
    d: { fracX: number; fracY: number; piece: BpPiece; lift: number },
    pt: { x: number; y: number },
  ): { col: number; row: number; left: number; top: number } {
    const shape = BP_SHAPES[d.piece.shape];
    const left = pt.x - d.fracX * shape.w * BP_CELL;
    const top = pt.y + d.lift - d.fracY * shape.h * BP_CELL;
    const col = Math.round((left - this.boardLeft()) / BP_CELL);
    const row = Math.round((top - this.boardTop()) / BP_CELL);
    return { col, row, left, top };
  }

  private onDragMove(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d) return;
    const pt = this.ptrLocal(p);
    const shape = BP_SHAPES[d.piece.shape];
    const { col, row, left, top } = this.dragCell(d, pt);
    d.col = col;
    d.row = row;
    d.valid = bpCanPlace(this.board, shape, col, row);
    // фигурка плавно следует за указателем (без прыжков по клеткам)
    d.ghost.setPosition(left + (shape.w * BP_CELL) / 2, top + (shape.h * BP_CELL) / 2);
    d.ghost.setAlpha(d.valid ? 1 : 0.6);
    // подсветка клеток, куда фигурка встанет, и линий, которые исчезнут
    const g = this.hintG;
    g.clear();
    if (d.valid) {
      for (const [c, r] of shape.cells) {
        const x = this.boardLeft() + (col + c) * BP_CELL;
        const y = this.boardTop() + (row + r) * BP_CELL;
        g.fillStyle(0xffffff, 0.5);
        g.fillRoundedRect(x + BP_GAP / 2, y + BP_GAP / 2, BP_FACE, BP_FACE, 12);
      }
      const sim = [...this.board];
      bpPlace(sim, shape, col, row, d.piece.kind);
      const full = bpFullLines(sim);
      const cells = new Set<number>();
      for (const r of full.rows) for (let c = 0; c < BP_N; c++) cells.add(r * BP_N + c);
      for (const c of full.cols) for (let r = 0; r < BP_N; r++) cells.add(r * BP_N + c);
      for (const blk of full.blocks) {
        const bx = blk % (BP_N / BP_BLOCK);
        const by = Math.floor(blk / (BP_N / BP_BLOCK));
        for (let r = 0; r < BP_BLOCK; r++) for (let c = 0; c < BP_BLOCK; c++) cells.add((by * BP_BLOCK + r) * BP_N + bx * BP_BLOCK + c);
      }
      if (cells.size > 0) {
        g.fillStyle(0xffc24a, 0.5);
        g.lineStyle(3, 0xe09a22, 0.9);
        for (const i of cells) {
          const x = this.boardLeft() + (i % BP_N) * BP_CELL;
          const y = this.boardTop() + Math.floor(i / BP_N) * BP_CELL;
          g.fillRoundedRect(x + BP_GAP / 2, y + BP_GAP / 2, BP_FACE, BP_FACE, 12);
          g.strokeRoundedRect(x + BP_GAP / 2, y + BP_GAP / 2, BP_FACE, BP_FACE, 12);
        }
      }
    }
  }

  private onDragUp(p: Phaser.Input.Pointer): void {
    const d = this.drag;
    if (!d) return;
    const pt = this.ptrLocal(p);
    const { col, row } = this.dragCell(d, pt);
    const shape = BP_SHAPES[d.piece.shape];
    const valid = bpCanPlace(this.board, shape, col, row);
    const slot = d.slot;
    this.clearDrag();
    if (valid) this.placePiece(slot, col, row);
  }

  private clearDrag(): void {
    if (this.drag) {
      this.drag.ghost.destroy();
      this.drag = null;
    }
    this.hintG?.clear();
    for (const v of this.trayViews) v?.setAlpha(1);
  }

  /** Геометрия для отладки и smoke-теста (координаты внутри контента окна). */
  debugLayout(): {
    bx: number;
    by: number;
    cell: number;
    px: number;
    pw: number;
    trayX: number;
    trayCell: number;
    traySlots: Array<{ x: number; y: number; scale: number }>;
    liftTouch: number;
    liftMouse: number;
  } {
    return {
      bx: BP_BX,
      by: BP_BY,
      cell: BP_CELL,
      px: BP_PX,
      pw: BP_PW,
      trayX: BP_TRAY_X,
      trayCell: BP_CELL,
      traySlots: this.traySlots.map((s) => ({ ...s })),
      liftTouch: BP_LIFT_TOUCH,
      liftMouse: BP_LIFT_MOUSE,
    };
  }

  /** Поставить фигурку из слота на поле (col,row). Возвращает false, если нельзя. */
  placePiece(slot: number, col: number, row: number): boolean {
    if (!this.alive || this.busy || this.status !== 'playing') return false;
    const piece = this.pieces[slot];
    if (!piece) return false;
    const shape = BP_SHAPES[piece.shape];
    if (!bpCanPlace(this.board, shape, col, row)) return false;
    this.pieces[slot] = null;
    const view = this.trayViews[slot];
    if (view) view.destroy();
    this.trayViews[slot] = null;
    // клетки на поле
    const placed = bpPlace(this.board, shape, col, row, piece.kind);
    for (const i of placed) {
      const img = this.addCellImage(i, piece.kind);
      const bs = this.bs;
      img.setScale(bs * 1.18);
      this.scene.tweens.add({ targets: img, scaleX: bs, scaleY: bs, duration: 160, ease: 'Back.easeOut' });
    }
    audio.play('pop');
    // полные ряды, столбцы и квадраты 3×3
    const full = bpFullLines(this.board);
    const nLines = bpFullCount(full);
    const gain = bpScore(shape.size, nLines);
    this.score += gain;
    if (nLines > 0) {
      this.lines += nLines;
      const cleared = bpClearLines(this.board, full);
      const word = nLines >= 2 ? i18n('Комбо ×{0}! +{1}', [nLines, gain]) : full.blocks.length > 0 && full.rows.length === 0 && full.cols.length === 0 ? i18n('Квадрат! +{0}', [gain]) : i18n('Ряд! +{0}', [gain]);
      floatText(this.scene, this.root, BP_BX, BP_BY - 20, word, nLines >= 2 ? '#F0A52A' : '#D95F86', nLines >= 2 ? 30 : 26);
      audio.play(nLines >= 2 ? 'upgrade' : 'star');
      for (const i of cleared) {
        const img = this.cellImgs[i];
        this.cellImgs[i] = null;
        if (!img) continue;
        const bs = this.bs;
        this.scene.tweens.add({
          targets: img,
          scaleX: bs * 1.35,
          scaleY: bs * 1.35,
          duration: 90,
          ease: 'Sine.easeOut',
          onComplete: () => {
            if (!img.active) return;
            this.scene.tweens.add({ targets: img, alpha: 0, scaleX: bs * 0.05, scaleY: bs * 0.05, angle: 30, duration: 180, ease: 'Back.easeIn', onComplete: () => img.destroy() });
          },
        });
      }
      for (const i of cleared) {
        if (i % 2 === 0) burst(this.scene, this.root, this.cellXY(i).x, this.cellXY(i).y, ['p_star', 'p_sparkle', 'p_heart'], 1, 30, 16, 460);
      }
    }
    this.updateHud();
    this.afterPlace();
    return true;
  }

  private afterPlace(): void {
    if (!this.alive || this.status !== 'playing') return;
    const left = this.pieces.filter((p): p is BpPiece => !!p);
    if (left.length === 0) {
      this.newTriple(false);
      return;
    }
    // партия заканчивается, когда ни одна из оставшихся фигурок не помещается
    if (!left.some((p) => bpAnyPlacement(this.board, BP_SHAPES[p.shape]))) this.finish();
  }

  /** Подсказка: подсвечивает фигурку, которая помещается, и место на поле. */
  protected showHint(): boolean {
    if (!this.alive || this.busy || this.status !== 'playing') return false;
    for (let s = 0; s < this.pieces.length; s++) {
      const piece = this.pieces[s];
      if (!piece) continue;
      const shape = BP_SHAPES[piece.shape];
      const spot = bpFindPlacement(this.board, shape);
      if (!spot) continue;
      audio.play('click');
      const view = this.trayViews[s];
      if (view) this.scene.tweens.add({ targets: view, scaleX: 1.12, scaleY: 1.12, duration: 150, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
      const g = this.hintG;
      const draw = (): void => {
        g.clear();
        g.lineStyle(4, 0xffc24a, 1);
        g.fillStyle(0xffc24a, 0.3);
        for (const [c, r] of shape.cells) {
          const x = this.boardLeft() + (spot.col + c) * BP_CELL;
          const y = this.boardTop() + (spot.row + r) * BP_CELL;
          g.fillRoundedRect(x + BP_GAP / 2, y + BP_GAP / 2, BP_FACE, BP_FACE, 12);
          g.strokeRoundedRect(x + BP_GAP / 2, y + BP_GAP / 2, BP_FACE, BP_FACE, 12);
        }
      };
      draw();
      this.scene.tweens.addCounter({
        from: 0.35,
        to: 1,
        duration: 380,
        yoyo: true,
        repeat: 2,
        onUpdate: (tw) => g.setAlpha(tw.getValue() ?? 1),
        onComplete: () => {
          g.setAlpha(1);
          g.clear();
        },
      });
      return true;
    }
    return false;
  }

  private updateHud(): void {
    this.textScore?.setText(String(this.score));
    this.textLines?.setText(String(this.lines));
    const best = this.ui.store.data.minigames.bestTetris;
    const shown = Math.max(best, this.score);
    this.textRecord?.setText(best > 0 && this.score >= best ? i18n('Рекорд побит!') : i18n('Рекорд: {0}', [shown]));
    if (this.textReward) {
      const left = this.ui.store.mgRewardsLeft();
      this.textReward.setText(this.rewardHint());
      this.textReward.setColor(left > 0 ? GOLD_TEXT : COLORS.brownSoft);
    }
  }

  private finish(): void {
    if (this.status !== 'playing') return;
    this.status = 'ended';
    this.busy = true;
    this.clearDrag();
    audio.play('error');
    const res = this.submitRun();
    // v1.20: межстраничная реклама — только при уходе с экрана итогов (см. Match3Game.finish)
    this.overlayRoot = this.ui.showResult({
      root: this.root,
      x: BP_BX,
      y: BP_BY,
      w: BP_BOARD + 24,
      h: BP_BOARD + 24,
      win: res.best,
      title: res.best ? i18n('Новый рекорд!') : i18n('Фигурки не помещаются'),
      subtitle: i18n('Очки: {0} · убрано линий: {1}{2}', [this.score, this.lines, res.best ? i18n(' · рекорд!') : '']),
      reward: this.rewardText(res),
      rewardPaid: res.coins > 0,
      ad: this.revived || !this.ui.hasAds
        ? null
        : {
            label: i18n('Продолжить за рекламу'),
            onClick: () => {
              void this.reviveForAd();
            },
          },
      onRestart: () => this.ui.startGame('tetris'),
    });
  }

  /** «Продолжить за рекламу»: ролик площадки → очищаем два самых загруженных квадрата 3×3
   *  и даём «передышку» из трёх лёгких фигурок, чтобы можно было догнать рекорд. */
  private async reviveForAd(): Promise<void> {
    if (!this.alive || this.status !== 'ended' || this.revived) return;
    const ok = await this.ui.watchAd(AD_PLACEMENTS.minigameRevive);
    if (!this.alive || !ok || this.status !== 'ended' || this.revived) return;
    analytics.track('minigame_revive');
    this.revived = true;
    this.submitted = false; // итог продолженной партии зафиксируем заново — с большим счётом
    this.killOverlay();
    this.status = 'playing';
    this.busy = false;
    const cleared = bpReviveClear(this.board, 2);
    for (const i of cleared) {
      const img = this.cellImgs[i];
      this.cellImgs[i] = null;
      if (!img) continue;
      const bs = this.bs;
      this.scene.tweens.add({ targets: img, alpha: 0, scaleX: bs * 0.05, scaleY: bs * 0.05, duration: 220, ease: 'Back.easeIn', onComplete: () => img.destroy() });
    }
    for (const i of cleared) {
      if (i % 3 === 0) burst(this.scene, this.root, this.cellXY(i).x, this.cellXY(i).y, ['p_star', 'p_sparkle'], 1, 34, 18, 520);
    }
    audio.play('upgrade');
    floatText(this.scene, this.root, BP_BX, BP_BY, i18n('Ещё раунд!'), '#4FA987', 30);
    this.newTriple(true);
  }

  /* ---------------- отладка и тесты ---------------- */

  /** Первое подходящее место для фигурки из слота (или null). */
  findSpot(slot: number): { col: number; row: number } | null {
    const piece = this.pieces[slot];
    if (!piece) return null;
    return bpFindPlacement(this.board, BP_SHAPES[piece.shape]);
  }

  /** Авто-ход для тестов: самую первую помещающуюся фигурку — на первое свободное место. */
  debugAutoDrop(): boolean {
    if (!this.alive || this.status !== 'playing' || this.drag) return false;
    for (let s = 0; s < this.pieces.length; s++) {
      const spot = this.findSpot(s);
      if (spot) return this.placePiece(s, spot.col, spot.row);
    }
    this.finish();
    return false;
  }

  /** Мгновенно завершить партию (для проверки экрана поражения в тестах). */
  debugForceLose(): void {
    if (this.alive && this.status === 'playing') {
      this.board = new Array<number>(BP_N * BP_N).fill(0);
      this.board[0] = -1;
      this.syncCells();
      this.finish();
    }
  }

  debugState(): {
    status: GameStatus;
    score: number;
    lines: number;
    revived: boolean;
    board: number[];
    pieces: Array<(BpPiece & { w: number; h: number; size: number }) | null>;
    hintsLeft: number;
  } {
    return {
      status: this.status,
      score: this.score,
      lines: this.lines,
      revived: this.revived,
      board: [...this.board],
      pieces: this.pieces.map((p) => (p ? { ...p, w: BP_SHAPES[p.shape].w, h: BP_SHAPES[p.shape].h, size: BP_SHAPES[p.shape].size } : null)),
      hintsLeft: this.hintsLeft,
    };
  }

  destroy(): void {
    this.alive = false;
    this.clearDrag();
    this.killOverlay();
    this.scene.input.off('pointermove', this.moveHandler);
    this.scene.input.off('pointerup', this.upHandler);
    this.scene.input.off('pointerupoutside', this.upHandler);
    this.root.destroy();
  }
}

/* =========================================================================
 *  «Пазл» (v1.16 → v1.17): портреты питомцев 4×4 один за другим — очки копятся без конца
 *  v1.17: кусочки — настоящие пазлы с замками и выемками (своя текстура-атлас),
 *  на подносе они лежат слегка вразнобой (поворот и сдвиг), поднос — просто кусочки
 *  на стандартном фоне, без панели, и больше не наползает на картину.
 * ========================================================================= */

const PZ_CELL = 116;
const PZ_BX = -372;
const PZ_BY = 8;
const PZ_BOARD = PZ_CELL * PZ_N;
const PZ_TRAY_CELL = 74;
const PZ_TRAY_GAP = 100;
const PZ_TX = 97;
const PZ_TY = 8;
/** Кадр кусочка в текстуре портрета 624×624 (4×4). */
const PZ_FRAME = 156;
const PZ_PX = 326;
const PZ_PW = 284;
/** Размер клетки кусочка в атласе (px) и поле вокруг неё под выступы-замки. */
const PZ_TEX_CELL = 160;
const PZ_TEX_PAD = 55;
const PZ_TEX_TILE = PZ_TEX_CELL + PZ_TEX_PAD * 2; // 270

/** Рёбра нарезки пазла: h[r][c] — граница (r,c)|(r,c+1), v[r][c] — (r,c)|(r+1,c); +1 — выступ у левого/верхнего кусочка. */
interface PzCut {
  h: number[][];
  v: number[][];
}

/** Нарезка портрета питомца: всегда одинаковая для одного питомца. */
function pzCutFor(petId: string): PzCut {
  let seed = 2166136261;
  for (let i = 0; i < petId.length; i++) seed = Math.imul(seed ^ petId.charCodeAt(i), 16777619);
  const rnd = makeRng(seed);
  const h: number[][] = [];
  for (let r = 0; r < PZ_N; r++) {
    h.push([]);
    for (let c = 0; c < PZ_N - 1; c++) h[r].push(rnd() < 0.5 ? 1 : -1);
  }
  const v: number[][] = [];
  for (let r = 0; r < PZ_N - 1; r++) {
    v.push([]);
    for (let c = 0; c < PZ_N; c++) v[r].push(rnd() < 0.5 ? 1 : -1);
  }
  return { h, v };
}

/** Одно ребро кусочка: прямое или с замком-«грибком» (sign: 0 — прямое, +1 — выступ наружу, -1 — выемка внутрь). */
function pzEdgePoints(A: [number, number], B: [number, number], N: [number, number], sign: number, L: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  if (sign === 0) {
    out.push(B);
    return out;
  }
  const dx = (B[0] - A[0]) / L;
  const dy = (B[1] - A[1]) / L;
  const point = (u: number, v: number): [number, number] => [
    A[0] + dx * u * L + N[0] * sign * v * L,
    A[1] + dy * u * L + N[1] * sign * v * L,
  ];
  const to = (u: number, v: number): void => {
    out.push(point(u, v));
  };
  // основание и левая «шея» замка
  to(0.40, 0);
  const neckL: [number, number][] = [
    [0.40, 0],
    [0.405, 0.09],
    [0.3778, 0.1455],
  ];
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    const mt = 1 - t;
    to(
      mt * mt * neckL[0][0] + 2 * mt * t * neckL[1][0] + t * t * neckL[2][0],
      mt * mt * neckL[0][1] + 2 * mt * t * neckL[1][1] + t * t * neckL[2][1],
    );
  }
  // головка замка: окружность с центром (0.5; 0.19) и радиусом 0.13, от 200° до -20°
  for (let i = 1; i <= 18; i++) {
    const th = ((200 - 220 * (i / 18)) * Math.PI) / 180;
    to(0.5 + 0.13 * Math.cos(th), 0.19 + 0.13 * Math.sin(th));
  }
  // правая «шея» и основание
  const neckR: [number, number][] = [
    [0.6222, 0.1455],
    [0.595, 0.09],
    [0.60, 0],
  ];
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    const mt = 1 - t;
    to(
      mt * mt * neckR[0][0] + 2 * mt * t * neckR[1][0] + t * t * neckR[2][0],
      mt * mt * neckR[0][1] + 2 * mt * t * neckR[1][1] + t * t * neckR[2][1],
    );
  }
  out.push(B);
  return out;
}

/** Точки замкнутого контура кусочка (r,c) в локальных координатах клетки L×L. */
function pzPiecePoints(r: number, c: number, cut: PzCut, L: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [[0, 0]];
  pts.push(...pzEdgePoints([0, 0], [L, 0], [0, -1], r === 0 ? 0 : -cut.v[r - 1][c], L));
  pts.push(...pzEdgePoints([L, 0], [L, L], [1, 0], c === PZ_N - 1 ? 0 : cut.h[r][c], L));
  pts.push(...pzEdgePoints([L, L], [0, L], [0, 1], r === PZ_N - 1 ? 0 : cut.v[r][c], L));
  pts.push(...pzEdgePoints([0, L], [0, 0], [-1, 0], c === 0 ? 0 : -cut.h[r][c - 1], L));
  return pts;
}

/** Контур кусочка (r,c) как Path2D (для вырезки в атласе). */
function pzPiecePath(r: number, c: number, cut: PzCut, L: number): Path2D {
  const pts = pzPiecePoints(r, c, cut, L);
  const path = new Path2D();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
  path.closePath();
  return path;
}

export class PuzzleGame extends BaseGame {
  readonly id: GameId = 'puzzle';
  petId: PetId;
  tray: number[] = [];
  placed: boolean[] = new Array<boolean>(PZ_COUNT).fill(false);
  selected: number | null = null;
  moves = 0;
  mistakes = 0;
  elapsed = 0;
  portraits = 0;
  rng: () => number = Math.random;
  ready = false;
  busy = false;
  /** Текущий показываемый питомец (может отличаться от petId, пока грузится следующий портрет). */
  private chosenPet: PetId | null = null;

  private boardLayer!: Phaser.GameObjects.Container;
  private trayLayer!: Phaser.GameObjects.Container;
  private trayImgs: Array<Phaser.GameObjects.Image | null> = new Array(PZ_COUNT).fill(null);
  /** Полупрозрачная картина-подсказка на поле (целиком, без квадратной сетки — поле под кусочки-пазлы). */
  private ghostImg: Phaser.GameObjects.Image | null = null;
  private placedImgs: Array<Phaser.GameObjects.Image | null> = new Array(PZ_COUNT).fill(null);
  private selG!: Phaser.GameObjects.Graphics;
  private hintG!: Phaser.GameObjects.Graphics;
  private textScore!: Phaser.GameObjects.Text;
  private textRecord!: Phaser.GameObjects.Text;
  private textPortraits!: Phaser.GameObjects.Text;
  private textStats!: Phaser.GameObjects.Text;
  private textReward!: Phaser.GameObjects.Text;
  private loadingText!: Phaser.GameObjects.Text;
  private timer: Phaser.Time.TimerEvent;
  private order: PetId[] = [];
  private orderIdx = 0;

  constructor(ui: MinigamesUI, content: Phaser.GameObjects.Container, petId: PetId) {
    super(ui, content);
    this.petId = petId;
    this.buildLayout();
    this.timer = this.scene.time.addEvent({ delay: 500, loop: true, callback: () => this.onTimer() });
    this.order = [...PZ_PETS];
    const start = Math.max(0, PZ_PETS.indexOf(petId));
    this.orderIdx = start;
    this.newGame();
  }

  private boardPos(i: number): { x: number; y: number } {
    const c = i % PZ_N;
    const r = Math.floor(i / PZ_N);
    return { x: PZ_BX + (c - (PZ_N - 1) / 2) * PZ_CELL, y: PZ_BY + (r - (PZ_N - 1) / 2) * PZ_CELL };
  }

  private trayPos(s: number): { x: number; y: number } {
    const c = s % PZ_N;
    const r = Math.floor(s / PZ_N);
    return { x: PZ_TX + (c - (PZ_N - 1) / 2) * PZ_TRAY_GAP, y: PZ_TY + (r - (PZ_N - 1) / 2) * PZ_TRAY_GAP };
  }

  private buildLayout(): void {
    const sc = this.scene;
    // поле-картина
    const g = sc.add.graphics();
    drawPanel(g, PZ_BX - PZ_BOARD / 2 - 12, PZ_BY - PZ_BOARD / 2 - 12, PZ_BOARD + 24, PZ_BOARD + 24, {
      radius: 28,
      fill: 0xf3eeff,
      border: 0xd3c6f2,
      shadow: true,
      shadowAlpha: 0.14,
      highlight: false,
    });
    this.root.add(g);
    this.boardLayer = sc.add.container(0, 0);
    this.root.add(this.boardLayer);
    // поднос — просто кусочки на стандартном фоне (без панели), правее картины
    this.trayLayer = sc.add.container(0, 0);
    this.root.add(this.trayLayer);
    this.selG = sc.add.graphics();
    this.root.add(this.selG);
    this.hintG = sc.add.graphics();
    this.root.add(this.hintG);

    // правая колонка: очки, статистика, правила, кнопки
    const x0 = PZ_PX;
    const w = PZ_PW;
    const cx = x0 + w / 2;
    addCard(this.root, sc, x0, -214, w, 112, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 18, -194, i18n('Очки'), 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textScore = addText(sc, x0 + 18, -170, '0', 38, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textScore);
    this.textRecord = addText(sc, x0 + w - 18, -134, i18n('Рекорд: 0'), 19, GOLD_TEXT).setOrigin(1, 0.5);
    this.root.add(this.textRecord);

    addCard(this.root, sc, x0, -92, w, 98, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    const def = getPetDef(this.petId);
    this.textPortraits = addText(sc, x0 + 18, -74, i18n('Портрет: {0}', [def?.name ?? i18n('любимец')]), 18, COLORS.brown).setOrigin(0, 0.5);
    this.root.add(this.textPortraits);
    this.textStats = addText(sc, x0 + 18, -46, i18n('Ходов: 0 · промахов: 0'), 14.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
    this.root.add(this.textStats);

    this.root.add(
      addText(sc, x0 + 2, 18, GAME_INFO.puzzle.rules, 14.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w - 4 },
        lineSpacing: 2,
      }).setOrigin(0, 0),
    );

    this.root.add(this.buildHintButton(sc, { x: cx, y: 158, w: w - 14, h: 46, fontSize: 17, radius: 23 }));
    this.root.add(
      new UIButton(sc, {
        x: cx,
        y: 206,
        w: w - 14,
        h: 46,
        icon: 'icon_replay',
        label: i18n('Заново'),
        color: 'cream',
        fontSize: 18,
        radius: 23,
        onClick: () => this.ui.startGame('puzzle'),
      }),
    );
    this.root.add(
      new UIButton(sc, {
        x: cx,
        y: 256,
        w: w - 14,
        h: 48,
        icon: 'icon_star',
        label: i18n('Закончить'),
        color: 'pink',
        fontSize: 19,
        radius: 24,
        onClick: () => this.finishRun(),
      }),
    );
    this.textReward = addText(sc, cx, 292, '', 13, GOLD_TEXT, {
      fontStyle: 'normal',
      align: 'center',
      wordWrap: { width: w - 8 },
      lineSpacing: 1,
    }).setOrigin(0.5, 0);
    this.root.add(this.textReward);

    this.loadingText = addText(sc, PZ_BX, PZ_BY, i18n('Рисуем портрет…'), 22, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5);
    this.root.add(this.loadingText);

    // кликабельные места на картине (зоны) — создаются один раз
    for (let i = 0; i < PZ_COUNT; i++) {
      const p = this.boardPos(i);
      const z = sc.add.zone(p.x, p.y, PZ_CELL, PZ_CELL).setInteractive({ useHandCursor: true });
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        this.onCell(i);
      });
      this.root.add(z);
    }
  }

  /** Загружает (при необходимости) текстуру портрета питомца и режет её на 16 кусочков-пазлов. */
  private async ensurePortrait(petId: PetId): Promise<void> {
    const key = `mgpz_${petId}`;
    if (!this.scene.textures.exists(key)) {
      const def = hires({ key, svg: petSVG(petId, 'trimmed', 'happy'), w: 520, h: 520 }, 1.2);
      await addSvgTexture(this.scene, key, def.svg);
    }
    if (!this.scene.textures.exists(key)) return;
    const tex = this.scene.textures.get(key);
    if (tex) {
      for (let i = 0; i < PZ_COUNT; i++) {
        const name = `p${i}`;
        if (!tex.has(name)) {
          tex.add(name, 0, (i % PZ_N) * PZ_FRAME, Math.floor(i / PZ_N) * PZ_FRAME, PZ_FRAME, PZ_FRAME);
        }
      }
    }
    // атлас кусочков 4×4 с замками — один на всех, держим только для текущего питомца
    const pkey = this.pieceKeyFor(petId);
    if (!this.scene.textures.exists(pkey)) this.buildPieceAtlas(petId, key, pkey);
    for (const other of PZ_PETS) {
      if (other === petId) continue;
      const k = this.pieceKeyFor(other);
      if (this.scene.textures.exists(k)) this.scene.textures.remove(k);
    }
  }

  /** Рисует атлас кусочков-пазлов: 16 тайлов, в каждом клетка портрета, вырезанная по контуру с замками. */
  private buildPieceAtlas(petId: PetId, srcKey: string, pkey: string): void {
    const src = this.scene.textures.get(srcKey).getSourceImage() as CanvasImageSource;
    const TILE = PZ_TEX_TILE;
    const ctex = this.scene.textures.createCanvas(pkey, TILE * PZ_N, TILE * PZ_N);
    if (!ctex) return;
    const ctx = ctex.getContext();
    const cut = pzCutFor(petId);
    ctx.clearRect(0, 0, TILE * PZ_N, TILE * PZ_N);
    const sw = (src as HTMLImageElement).width || (src as HTMLCanvasElement).width;
    const sh = (src as HTMLImageElement).height || (src as HTMLCanvasElement).height;
    for (let r = 0; r < PZ_N; r++) {
      for (let c = 0; c < PZ_N; c++) {
        const path = pzPiecePath(r, c, cut, PZ_TEX_CELL);
        ctx.save();
        ctx.translate(c * TILE + PZ_TEX_PAD, r * TILE + PZ_TEX_PAD);
        ctx.save();
        ctx.clip(path);
        // весь портрет в масштабе сетки: выступы-замки несут картинку соседних клеток, как в настоящем пазле
        const cell = PZ_TEX_CELL;
        ctx.drawImage(src, 0, 0, sw, sh, -c * cell, -r * cell, cell * PZ_N, cell * PZ_N);
        ctx.restore();
        ctx.lineJoin = 'round';
        // мягкая тень по краю и светлый кант — кусочек читается как отдельная деталь пазла
        ctx.strokeStyle = 'rgba(96, 70, 110, 0.30)';
        ctx.lineWidth = 7;
        ctx.stroke(path);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.lineWidth = 3.5;
        ctx.stroke(path);
        ctx.restore();
      }
    }
    for (let i = 0; i < PZ_COUNT; i++) {
      ctex.add(`q${i}`, 0, (i % PZ_N) * TILE, Math.floor(i / PZ_N) * TILE, TILE, TILE);
    }
    ctex.refresh();
  }

  private texKey(): string {
    return `mgpz_${this.petId}`;
  }

  private pieceKeyFor(petId: PetId): string {
    return `mgpzj_${petId}`;
  }

  private pieceKey(): string {
    return `mgpzj_${this.petId}`;
  }

  /** Новая партия с самого начала: счёт, портреты и таймер сброшены. */
  newGame(): void {
    this.alive = true;
    this.killOverlay();
    this.status = 'playing';
    this.busy = true;
    this.ready = false;
    this.selected = null;
    this.moves = 0;
    this.mistakes = 0;
    this.elapsed = 0;
    this.portraits = 0;
    this.score = 0;
    this.submitted = false;
    this.lastResult = null;
    this.resetHints();
    // порядок портретов — со случайного места, чтобы каждая партия начиналась с нового питомца
    const start = Math.floor(this.rng() * PZ_PETS.length) % PZ_PETS.length;
    this.order = [...PZ_PETS.slice(start), ...PZ_PETS.slice(0, start)];
    this.orderIdx = 0;
    this.loadingText?.setVisible(true);
    void this.startPortrait(this.order[0]);
  }

  /** Начать очередной портрет: загрузить картинку и разложить кусочки по подносу. */
  private async startPortrait(petId: PetId): Promise<void> {
    this.petId = petId;
    this.busy = true;
    this.ready = false;
    await this.ensurePortrait(petId);
    if (!this.alive || this.status !== 'playing') return;
    this.loadingText?.setVisible(false);
    this.chosenPet = petId;
    this.placed = new Array<boolean>(PZ_COUNT).fill(false);
    this.tray = pzShuffle(this.rng);
    this.selected = null;
    // старые собранные кусочки лежат в boardLayer — removeAll убирает их вместе с подсказками
    this.boardLayer.removeAll(true);
    this.placedImgs = new Array(PZ_COUNT).fill(null);
    // поле-подсказка под кусочки-пазлы: вся картина целиком, полупрозрачно и без квадратной сетки —
    // кусочки с замками ложатся на неё как на настоящую картину-пазл
    // кадр __BASE — вся картинка целиком (после нарезки на кадры p0…p15 первым кадром текстуры становится p0)
    this.ghostImg = this.scene.add.image(PZ_BX, PZ_BY, this.texKey(), '__BASE').setDisplaySize(PZ_BOARD, PZ_BOARD).setAlpha(0.15);
    this.boardLayer.add(this.ghostImg);
    const frame = this.scene.add.graphics();
    frame.lineStyle(3, 0xc9b8f2, 0.75);
    frame.strokeRoundedRect(PZ_BX - PZ_BOARD / 2 + 2, PZ_BY - PZ_BOARD / 2 + 2, PZ_BOARD - 4, PZ_BOARD - 4, 18);
    this.boardLayer.add(frame);
    this.ready = true;
    this.rebuildTray();
    this.busy = false;
    this.updateHud();
  }

  /** Небольшой стабильный «разброс» кусочка на подносе: угол и сдвиг зависят от кусочка и слота. */
  private static trayJitter(pieceId: number, slot: number): { angle: number; dx: number; dy: number } {
    const a = ((pieceId * 37 + slot * 17) % 7) - 3;
    const bx = ((pieceId * 13 + slot * 29) % 5) - 2;
    const by = ((pieceId * 23 + slot * 11) % 5) - 2;
    return { angle: a * 3, dx: bx * 2, dy: by * 2 };
  }

  private rebuildTray(): void {
    for (const img of this.trayImgs) img?.destroy();
    this.trayImgs = new Array(PZ_COUNT).fill(null);
    this.trayLayer.removeAll(true);
    if (!this.ready || !this.scene.textures.exists(this.pieceKey())) return;
    const base = PZ_TRAY_CELL / PZ_TEX_CELL;
    for (let s = 0; s < PZ_COUNT; s++) {
      const pieceId = this.tray[s];
      if (pieceId === undefined || pieceId < 0) continue;
      const p = this.trayPos(s);
      const j = PuzzleGame.trayJitter(pieceId, s);
      const img = this.scene.add.image(p.x + j.dx, p.y + j.dy, this.pieceKey(), `q${pieceId}`).setScale(base).setAngle(j.angle);
      // зона нажатия — клетка кусочка в пикселях текстуры (с запасом на «шейки» замков)
      img.setInteractive(
        new Phaser.Geom.Rectangle(PZ_TEX_PAD - 14, PZ_TEX_PAD - 14, PZ_TEX_CELL + 28, PZ_TEX_CELL + 28),
        Phaser.Geom.Rectangle.Contains,
      );
      if (img.input) img.input.cursor = 'pointer';
      img.on('pointerdown', (_p: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        this.onTray(s);
      });
      this.trayLayer.add(img);
      this.trayImgs[s] = img;
    }
    this.drawSelection();
  }

  private drawSelection(): void {
    this.selG.clear();
    if (this.selected === null) return;
    const img = this.trayImgs[this.selected];
    const p = img ?? this.trayPos(this.selected);
    const half = (PZ_TRAY_CELL + 16) / 2;
    this.selG.fillStyle(0xffc24a, 0.14);
    this.selG.fillRoundedRect(p.x - half, p.y - half, half * 2, half * 2, 20);
    this.selG.lineStyle(4, 0xffc24a, 1);
    this.selG.strokeRoundedRect(p.x - half, p.y - half, half * 2, half * 2, 20);
  }

  private onTray(s: number): void {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return;
    if (this.tray[s] < 0) return;
    audio.play('click');
    this.selected = this.selected === s ? null : s;
    this.hintG.clear();
    this.drawSelection();
    const base = PZ_TRAY_CELL / PZ_TEX_CELL;
    for (let k = 0; k < this.trayImgs.length; k++) {
      const img = this.trayImgs[k];
      if (!img) continue;
      const target = base * (k === this.selected ? 1.14 : 1);
      this.scene.tweens.killTweensOf(img);
      this.scene.tweens.add({ targets: img, scaleX: target, scaleY: target, duration: 120, ease: 'Back.easeOut' });
    }
  }

  private onCell(i: number): void {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return;
    if (this.selected === null) {
      floatText(this.scene, this.root, this.boardPos(i).x, this.boardPos(i).y - 30, i18n('Сначала выберите кусочек!'), '#8A6A58', 18);
      return;
    }
    if (this.placed[i]) return;
    const s = this.selected;
    const piece = this.tray[s];
    if (piece === undefined || piece < 0) return;
    this.moves += 1;
    this.updateHud();
    if (piece === i) this.placePiece(s, i);
    else this.wrongPlace(s, i);
  }

  private placePiece(s: number, i: number): void {
    this.busy = true;
    const pieceId = this.tray[s];
    const src = this.trayImgs[s];
    const from = src ? { x: src.x, y: src.y } : this.trayPos(s);
    this.selected = null;
    const to = this.boardPos(i);
    const base = PZ_TRAY_CELL / PZ_TEX_CELL;
    const full = PZ_CELL / PZ_TEX_CELL;
    const fly = this.scene.add.image(from.x, from.y, this.pieceKey(), `q${pieceId}`).setScale(base);
    this.root.add(fly);
    this.drawSelection();
    audio.play('pop');
    this.scene.tweens.add({
      targets: fly,
      x: to.x,
      y: to.y,
      scaleX: full * 1.2,
      scaleY: full * 1.2,
      duration: 230,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!this.alive) return;
        fly.destroy();
        this.placed[i] = true;
        this.tray[s] = -1;
        this.score += PZ_PIECE_SCORE;
        const img = this.scene.add.image(to.x, to.y, this.pieceKey(), `q${pieceId}`).setScale(full * 1.12);
        this.boardLayer.add(img);
        this.placedImgs[i] = img;
        this.scene.tweens.add({ targets: img, scaleX: full, scaleY: full, duration: 220, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: img, y: to.y - 9, duration: 130, yoyo: true, ease: 'Sine.easeOut' });
        burst(this.scene, this.root, to.x, to.y, ['p_heart', 'p_star', 'p_sparkle'], 4, 46, 18, 560);
        audio.play('coin');
        this.rebuildTray();
        this.updateHud();
        if (this.placed.every(Boolean) && this.status === 'playing') this.portraitDone();
        else this.busy = false;
      },
    });
  }

  /** Портрет собран: бонус, праздник и сразу следующий портрет — партия продолжается. */
  private portraitDone(): void {
    this.portraits += 1;
    this.score += PZ_PORTRAIT_BONUS;
    this.updateHud();
    audio.play('quest');
    burst(this.scene, this.root, PZ_BX, PZ_BY - 40, ['p_star', 'p_sparkle', 'p_heart', 'p_coin'], 24, 200, 26, 900);
    floatText(this.scene, this.root, PZ_BX, PZ_BY - 60, i18n('Портрет собран! +{0}', [PZ_PORTRAIT_BONUS]), '#F0A52A', 30);
    for (let i = 0; i < PZ_COUNT; i++) {
      const img = this.placedImgs[i];
      if (!img || !img.active) continue;
      this.scene.tweens.add({ targets: img, y: img.y - 10, duration: 150, delay: i * 35, yoyo: true, ease: 'Sine.easeOut' });
    }
    this.scene.time.delayedCall(1050, () => {
      if (!this.alive || this.status !== 'playing') return;
      this.orderIdx = (this.orderIdx + 1) % this.order.length;
      if (this.orderIdx === 0) {
        // круг замкнулся — перемешиваем порядок питомцев для следующего круга
        for (let i = this.order.length - 1; i > 0; i--) {
          const j = Math.floor(this.rng() * (i + 1));
          [this.order[i], this.order[j]] = [this.order[j], this.order[i]];
        }
      }
      void this.startPortrait(this.order[this.orderIdx]);
    });
  }

  private wrongPlace(s: number, i: number): void {
    this.mistakes += 1;
    audio.play('error');
    const to = this.boardPos(i);
    floatText(this.scene, this.root, to.x, to.y - 44, i18n('Мимо!'), '#D95F86', 22);
    // клетка-цель мягко вспыхивает розовым, кусочек на подносе качает головой
    const g = this.hintG;
    g.clear();
    g.fillStyle(0xd95f86, 0.14);
    g.fillRoundedRect(to.x - PZ_CELL / 2 + 5, to.y - PZ_CELL / 2 + 5, PZ_CELL - 10, PZ_CELL - 10, 16);
    g.lineStyle(4, 0xd95f86, 0.85);
    g.strokeRoundedRect(to.x - PZ_CELL / 2 + 5, to.y - PZ_CELL / 2 + 5, PZ_CELL - 10, PZ_CELL - 10, 16);
    this.scene.time.delayedCall(550, () => g.clear());
    const img = this.trayImgs[s];
    if (img) {
      const a0 = img.angle;
      this.scene.tweens.add({ targets: img, angle: a0 + 9, duration: 70, yoyo: true, repeat: 2, ease: 'Sine.easeInOut', onComplete: () => img.setAngle(a0) });
    }
    this.updateHud();
  }

  protected showHint(): boolean {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return false;
    if (this.selected === null || this.tray[this.selected] < 0) {
      const s = this.tray.findIndex((v) => v >= 0);
      if (s < 0) return false;
      this.selected = s;
      this.drawSelection();
    }
    const target = this.tray[this.selected];
    if (target === undefined || target < 0) return false;
    audio.play('click');
    // подсветка — по контуру самого кусочка-пазла (с замками), а не по квадрату клетки
    const p = this.boardPos(target);
    const pts = pzPiecePoints(Math.floor(target / PZ_N), target % PZ_N, pzCutFor(this.petId), PZ_CELL).map(
      ([x, y]) => new Phaser.Math.Vector2(p.x - PZ_CELL / 2 + x, p.y - PZ_CELL / 2 + y),
    );
    const g = this.hintG;
    g.clear();
    g.fillStyle(0xffc24a, 0.34);
    g.fillPoints(pts, true);
    g.lineStyle(4, 0xffc24a, 1);
    g.strokePoints(pts, true, true);
    this.scene.time.delayedCall(1300, () => g.clear());
    if (this.ghostImg) {
      const ghost = this.ghostImg;
      this.scene.tweens.killTweensOf(ghost);
      ghost.setAlpha(0.15);
      this.scene.tweens.add({ targets: ghost, alpha: 0.32, duration: 220, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
    }
    return true;
  }

  private onTimer(): void {
    if (!this.alive || this.status !== 'playing' || !this.ready) return;
    this.elapsed += 0.5;
    this.updateHud();
  }

  private updateHud(): void {
    const def = getPetDef(this.chosenPet ?? this.petId);
    this.textPortraits?.setText(i18n('Портрет: {0} · собрано: {1}', [def?.name ?? i18n('любимец'), this.portraits]));
    this.textScore?.setText(String(this.score));
    const best = this.ui.store.data.minigames.bestPuzzle;
    this.textRecord?.setText(best > 0 && this.score >= best ? i18n('Рекорд побит!') : i18n('Рекорд: {0}', [Math.max(best, this.score)]));
    const sec = Math.floor(this.elapsed);
    const mm = Math.floor(sec / 60);
    const ss = String(sec % 60).padStart(2, '0');
    this.textStats?.setText(i18n('Ходов: {0} · промахов: {1} · {2}:{3}', [this.moves, this.mistakes, mm, ss]));
    if (this.textReward) {
      const left = this.ui.store.mgRewardsLeft();
      this.textReward.setText(this.rewardHint());
      this.textReward.setColor(left > 0 ? GOLD_TEXT : COLORS.brownSoft);
    }
  }

  /** «Закончить»: партия завершается по желанию игрока — очки идут в рекорд. */
  finishRun(): void {
    if (!this.alive || this.status !== 'playing' || !this.ready) return;
    this.status = 'ended';
    this.busy = true;
    this.selected = null;
    this.drawSelection();
    const def = getPetDef(this.petId);
    if (def) audio.voice(this.petId, def.kind, 'happy');
    const res = this.submitRun();
    this.overlayRoot = this.ui.showResult({
      root: this.root,
      x: PZ_BX,
      y: PZ_BY,
      w: PZ_BOARD + 24,
      h: PZ_BOARD + 24,
      win: res.best,
      title: res.best ? i18n('Новый рекорд!') : i18n('Партия завершена'),
      subtitle: i18n('Очки: {0} · портретов: {1}', [this.score, this.portraits]),
      reward: this.rewardText(res),
      rewardPaid: res.coins > 0,
      onRestart: () => this.ui.startGame('puzzle'),
    });
  }

  /** Геометрия для отладки и smoke-теста (координаты внутри контента окна). */
  debugLayout(): {
    bx: number;
    by: number;
    cell: number;
    tx: number;
    ty: number;
    trayCell: number;
    trayGap: number;
    pieceCell: number;
    piecePad: number;
    pieceTile: number;
    px: number;
    pw: number;
  } {
    return {
      bx: PZ_BX,
      by: PZ_BY,
      cell: PZ_CELL,
      tx: PZ_TX,
      ty: PZ_TY,
      trayCell: PZ_TRAY_CELL,
      trayGap: PZ_TRAY_GAP,
      pieceCell: PZ_TEX_CELL,
      piecePad: PZ_TEX_PAD,
      pieceTile: PZ_TEX_TILE,
      px: PZ_PX,
      pw: PZ_PW,
    };
  }

  /** Состояние для отладки и тестов. */
  debugState(): {
    status: GameStatus;
    score: number;
    moves: number;
    mistakes: number;
    portraits: number;
    tray: number[];
    placed: boolean[];
    selected: number | null;
    petId: PetId;
    ready: boolean;
    busy: boolean;
    hintsLeft: number;
  } {
    return {
      status: this.status,
      score: this.score,
      moves: this.moves,
      mistakes: this.mistakes,
      portraits: this.portraits,
      tray: [...this.tray],
      placed: [...this.placed],
      selected: this.selected,
      petId: this.chosenPet ?? this.petId,
      ready: this.ready,
      busy: this.busy,
      hintsLeft: this.hintsLeft,
    };
  }

  /** Автосборка для тестов: выбрать кусочек на подносе и поставить на его место. */
  debugAutoPlace(): boolean {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return false;
    const s = this.tray.findIndex((v) => v >= 0);
    if (s < 0) return false;
    this.selected = s;
    this.drawSelection();
    this.onCell(this.tray[s]);
    return true;
  }

  destroy(): void {
    this.alive = false;
    this.timer?.remove();
    this.killOverlay();
    this.root.destroy();
  }
}

export type { BaseGame };

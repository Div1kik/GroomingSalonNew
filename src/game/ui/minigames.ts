/**
 * «Игровой уголок» (v1.13): окно с мини-играми «Три в ряд», «Тетрис» и «Пазл».
 * Доступно в свободную минутку между гостями; победы приносят монеты (до 5 наград в день)
 * и обновляют рекорды. Всё нарисовано кодом в стиле игры: мордочки зверят, мягкие пастельные тона.
 */
import { addSvgTexture, hires } from '../art/svg';
import { mgFaceKey } from '../art/minigames';
import { petSVG } from '../art/pets';
import { getPetDef } from '../data/pets';
import {
  GAME_INFO,
  GAMES_ORDER,
  M3_COLS,
  M3_KINDS,
  M3_MOVES,
  M3_ROWS,
  M3_TARGET,
  MG_DAILY_LIMIT,
  PZ_COUNT,
  PZ_N,
  PZ_PETS,
  T_COLS,
  T_GOAL_LINES,
  T_KINDS,
  T_ROWS,
  m3FindHint,
  m3FindMatches,
  m3HasMove,
  m3MakeBoard,
  m3Score,
  m3Shuffle,
  pzShuffle,
  tBestMove,
  tCanPlace,
  tCells,
  tCollapseRows,
  tFullRows,
  tPieceSize,
  tScoreForLines,
  type GameId,
} from '../data/minigames';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import type { PetId } from '../types';
import { addCard, addCloseButton, addModalHeader } from './infoModals';
import { addText, COLORS, drawPanel, UIButton, type ModalHost } from './widgets';

// v1.15: окно «Игрового уголка» почти во весь экран (1280×720) — поля и интерфейс крупнее
const MW = 1250;
const MH = 704;
/** Размер текстуры мордочки (96×96, загружена в 2× — 192 px). */
const FACE_TEX = 192;
const GOLD_TEXT = '#B0791E';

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

type GameStatus = 'playing' | 'win' | 'lose';
export interface WinResult {
  coins: number;
  paid: boolean;
  best: boolean;
}

export interface MinigamesOpts {
  /** Начислены монеты — обновить топбар и подсказки. */
  onCoins?: () => void;
  /** Окно закрыто (очистить отладочную ссылку). */
  onClosed?: () => void;
}

/* =========================================================================
 *  Окно мини-игр: лобби с тремя карточками и запуск выбранной игры
 * ========================================================================= */

export class MinigamesUI {
  screen: 'lobby' | GameId = 'lobby';
  active: Match3Game | TetrisGame | PuzzleGame | null = null;
  private content: Phaser.GameObjects.Container | null = null;
  private disposed = false;
  private puzzleSeq = 0;

  constructor(
    readonly scene: Phaser.Scene,
    private modal: ModalHost,
    readonly store: GameStore,
    private opts: MinigamesOpts = {},
  ) {}

  open(): void {
    this.disposed = false;
    this.screen = 'lobby';
    this.puzzleSeq = Math.floor(Math.random() * PZ_PETS.length);
    this.modal.open({
      name: 'games',
      w: MW,
      h: MH,
      dismissible: false,
      onClose: () => this.dispose(),
      build: (content) => {
        this.content = content;
        this.render();
      },
    });
    if (window.__GS_DEBUG__) window.__GS_DEBUG__.games = this;
  }

  /** Закрытие окна: останавливаем игру и освобождаем текстуры портретов. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.active?.destroy();
    this.active = null;
    for (const id of PZ_PETS) {
      const key = `mgpz_${id}`;
      if (this.scene.textures.exists(key)) this.scene.textures.remove(key);
    }
    if (window.__GS_DEBUG__ && window.__GS_DEBUG__.games === this) window.__GS_DEBUG__.games = null;
    this.opts.onClosed?.();
  }

  goLobby(): void {
    this.screen = 'lobby';
    this.render();
  }

  startGame(id: GameId): void {
    this.screen = id;
    this.render();
  }

  /** Награда за победу (или просто фиксация поражения — без монет). */
  finishGame(id: GameId, win: boolean, result: number): WinResult {
    if (!win) return { coins: 0, paid: false, best: false };
    const res = this.store.addMinigameWin(id, result);
    if (res.coins > 0) {
      audio.play('coin');
      this.opts.onCoins?.();
    }
    return res;
  }

  private render(): void {
    if (!this.content || this.disposed) return;
    this.active?.destroy();
    this.active = null;
    this.content.removeAll(true);
    if (this.screen === 'lobby') this.buildLobby(this.content);
    else this.buildGame(this.content, this.screen);
  }

  private buildLobby(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    addModalHeader(c, sc, MW, MH, 'Игровой уголок', 'Поиграйте в свободную минутку — победы приносят монеты');
    addCloseButton(c, sc, MW, MH, () => this.modal.close());

    const mg = this.store.data.minigames;
    const left = this.store.mgRewardsLeft();
    c.add(
      addText(this.scene, 0, -224, `Оплачиваемых побед сегодня: ${left} из ${MG_DAILY_LIMIT} · всего побед: ${mg.totalWins}`, 17, left > 0 ? GOLD_TEXT : COLORS.brownSoft, {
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
      // лучший результат
      const best = id === 'match3' ? mg.bestMatch3 : id === 'tetris' ? mg.bestTetris : mg.bestPuzzle;
      const bestText =
        best <= 0
          ? 'Рекорд: пока нет'
          : id === 'puzzle'
            ? `Рекорд: ${best} ${best === 1 ? 'ход' : best < 5 ? 'хода' : 'ходов'}`
            : `Рекорд: ${best} очков`;
      c.add(addText(sc, cx, top + 306, bestText, 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
      c.add(sc.add.image(cx - 74, top + 334, 'icon_coin').setDisplaySize(22, 22));
      c.add(addText(sc, cx - 60, top + 334, `+${info.reward} монет за победу`, 16, GOLD_TEXT).setOrigin(0, 0.5));
      c.add(
        new UIButton(sc, {
          x: cx,
          y: top + ch - 36,
          w: 222,
          h: 48,
          icon: 'icon_play',
          label: 'Играть',
          color: id === 'match3' ? 'pink' : id === 'tetris' ? 'sky' : 'lavender',
          fontSize: 20,
          radius: 24,
          onClick: () => this.startGame(id),
        }),
      );
    });

    // мордочки зверят внизу — настроение игрового уголка
    const facesY = 286;
    for (let i = 0; i < 7; i++) {
      c.add(sc.add.image(-210 + i * 70, facesY, mgFaceKey(i)).setDisplaySize(52, 52).setAngle(((i % 3) - 1) * 5));
    }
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
        label: 'К играм',
        color: 'cream',
        fontSize: 15,
        radius: 21,
        onClick: () => {
          audio.play('click');
          this.goLobby();
        },
      }),
    );
    if (id === 'match3') this.active = new Match3Game(this, c);
    else if (id === 'tetris') this.active = new TetrisGame(this, c);
    else {
      const petId = PZ_PETS[this.puzzleSeq % PZ_PETS.length];
      this.puzzleSeq += 1;
      this.active = new PuzzleGame(this, c, petId);
    }
  }

  /** Итоговая плашка поверх поля игры: победа/поражение, награда и кнопки. */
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
  }): Phaser.GameObjects.Container {
    const sc = this.scene;
    const ov = sc.add.container(o.x, o.y);
    o.root.add(ov);
    // затемнение поля + перехват кликов (чтобы нельзя было нажимать плитки под плашкой)
    const shade = sc.add.rectangle(0, 0, o.w, o.h, 0x3a2636, 0.3).setInteractive();
    shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev.stopPropagation());
    ov.add(shade);
    const pw = Math.min(450, Math.max(o.w - 16, 400));
    const ph = 286;
    const g = sc.add.graphics();
    drawPanel(g, -pw / 2, -ph / 2, pw, ph, { radius: 28, fill: 0xfffdf9, border: o.win ? 0xf0c060 : 0xf0c7b6, shadow: true, shadowAlpha: 0.24, highlight: false });
    ov.add(g);
    // белая «шапка»-конфетти на панели
    const cap = sc.add.graphics();
    cap.fillStyle(o.win ? 0xfff3d0 : 0xfde8ef, 0.9);
    cap.fillRoundedRect(-pw / 2 + 10, -ph / 2 + 10, pw - 20, 64, 22);
    ov.add(cap);
    const title = addText(sc, 0, -ph / 2 + 42, o.title, 30, o.win ? '#D95F86' : COLORS.brown).setOrigin(0.5);
    ov.add(title);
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
    ov.add(
      new UIButton(sc, {
        x: -98,
        y: ph / 2 - 52,
        w: 178,
        h: 52,
        icon: 'icon_replay',
        label: 'Ещё раз',
        color: 'pink',
        fontSize: 19,
        radius: 26,
        onClick: () => o.onRestart(),
      }),
    );
    ov.add(
      new UIButton(sc, {
        x: 98,
        y: ph / 2 - 52,
        w: 178,
        h: 52,
        label: 'К играм',
        color: 'cream',
        fontSize: 19,
        radius: 26,
        onClick: () => {
          audio.play('click');
          this.goLobby();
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
 *  «Три в ряд»: 8×8 зверят, 20 ходов, цель 460 очков
 * ========================================================================= */

// v1.15: поле «Трёх в ряд» крупнее (было 56 px) — плитки удобно нажимать пальцем
const M3_CELL = 68;
const M3_BX = -288;
const M3_BY = 42;
const M3_BOARD = M3_COLS * M3_CELL;
/** Левая кромка правой панели и её ширина (x0..x0+w = 18..578 при окне 1250). */
const M3_PX = 18;
const M3_PW = 560;

export class Match3Game {
  readonly id: GameId = 'match3';
  board: number[] = [];
  score = 0;
  movesLeft = M3_MOVES;
  status: GameStatus = 'playing';
  busy = false;
  selected: number | null = null;
  rng: () => number = Math.random;
  lastResult: WinResult | null = null;

  private alive = true;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private boardRoot: Phaser.GameObjects.Container;
  private tiles: Array<Phaser.GameObjects.Image | null> = [];
  private overlayRoot: Phaser.GameObjects.Container | null = null;
  private textScore!: Phaser.GameObjects.Text;
  private textMoves!: Phaser.GameObjects.Text;
  private barG!: Phaser.GameObjects.Graphics;
  private textReward!: Phaser.GameObjects.Text;
  private wobble: Phaser.Time.TimerEvent;
  private readonly bs = (M3_CELL - 6) / FACE_TEX;

  constructor(private ui: MinigamesUI, content: Phaser.GameObjects.Container) {
    this.scene = ui.scene;
    this.root = this.scene.add.container(0, 0);
    content.add(this.root);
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
        const x = M3_BX - half + c * M3_CELL + 3;
        const y = M3_BY - half + r * M3_CELL + 3;
        g.fillStyle(0xffffff, (r + c) % 2 === 0 ? 0.55 : 0.3);
        g.fillRoundedRect(x, y, M3_CELL - 6, M3_CELL - 6, 14);
      }
    }
    this.root.add(g);
    this.root.moveTo(g, 0);
  }

  private buildPanel(): void {
    const sc = this.scene;
    const x0 = M3_PX;
    const w = M3_PW;
    addCard(this.root, sc, x0, -190, w, 128, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 22, -168, 'Очки', 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textScore = addText(sc, x0 + 22, -140, '0', 42, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textScore);
    this.root.add(addText(sc, x0 + w - 22, -160, `Цель: ${M3_TARGET}`, 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    this.barG = sc.add.graphics();
    this.root.add(this.barG);

    addCard(this.root, sc, x0, -48, w, 108, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 22, -28, 'Ходы', 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textMoves = addText(sc, x0 + 22, -2, String(M3_MOVES), 42, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textMoves);
    this.root.add(
      addText(sc, x0 + w - 22, -14, 'Нажмите зверька,\nзатем соседнего', 15, COLORS.brownSoft, {
        fontStyle: 'normal',
        align: 'right',
        lineSpacing: 2,
      }).setOrigin(1, 0),
    );

    this.root.add(
      addText(sc, x0 + 6, 80, GAME_INFO.match3.rules, 15.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w - 12 },
        lineSpacing: 3,
      }).setOrigin(0, 0),
    );

    this.root.add(
      new UIButton(sc, {
        x: x0 + 152,
        y: 198,
        w: 232,
        h: 54,
        icon: 'icon_sparkle',
        label: 'Подсказка',
        color: 'gold',
        fontSize: 20,
        radius: 27,
        onClick: () => this.hint(),
      }),
    );
    this.root.add(
      new UIButton(sc, {
        x: x0 + 412,
        y: 198,
        w: 232,
        h: 54,
        icon: 'icon_replay',
        label: 'Заново',
        color: 'cream',
        fontSize: 20,
        radius: 27,
        onClick: () => this.ui.startGame('match3'),
      }),
    );
    this.textReward = addText(sc, x0 + w / 2, 260, '', 15.5, GOLD_TEXT, { fontStyle: 'normal' }).setOrigin(0.5);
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

  /** Новая партия: свежая доска, очки и ходы сброшены. */
  newGame(): void {
    this.alive = true;
    this.killOverlay();
    this.status = 'playing';
    this.busy = false;
    this.selected = null;
    this.score = 0;
    this.movesLeft = M3_MOVES;
    this.lastResult = null;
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
    this.movesLeft -= 1;
    this.updateHud();
    await this.resolve(1);
    if (!this.alive) return;
    if (this.status === 'playing') {
      if (this.score >= M3_TARGET) this.finish(true);
      else if (this.movesLeft <= 0) this.finish(false);
      else if (!m3HasMove(this.board)) await this.shuffleBoard();
    }
    this.busy = false;
  }

  private async resolve(chain: number): Promise<void> {
    for (;;) {
      if (!this.alive) return;
      const matches = m3FindMatches(this.board);
      if (matches.length === 0) break;
      const gain = m3Score(matches.length, chain);
      this.score += gain;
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
    floatText(this.scene, this.root, M3_BX, M3_BY - 170, 'Ходов нет — перемешиваем!', '#8A6A58', 22);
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

  hint(): void {
    if (!this.alive || this.busy || this.status !== 'playing') return;
    const h = this.bestMove() ?? m3FindHint(this.board);
    if (!h) return;
    audio.play('click');
    for (const i of h) {
      const img = this.tiles[i];
      if (!img || !img.active) continue;
      this.scene.tweens.add({ targets: img, scaleX: this.bs * 1.18, scaleY: this.bs * 1.18, duration: 170, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
    }
  }

  private updateHud(): void {
    this.textScore?.setText(String(this.score));
    this.textMoves?.setText(String(Math.max(0, this.movesLeft)));
    const g = this.barG;
    if (g) {
      const x0 = M3_PX + 22;
      const w = M3_PW - 44;
      g.clear();
      g.fillStyle(0xf3dcd2, 1);
      g.fillRoundedRect(x0, -94, w, 18, 9);
      const ratio = Phaser.Math.Clamp(this.score / M3_TARGET, 0, 1);
      if (ratio > 0.01) {
        g.fillStyle(ratio >= 1 ? 0x6fc9a8 : 0xffc24a, 1);
        g.fillRoundedRect(x0, -94, Math.max(18, w * ratio), 18, 9);
        g.fillStyle(0xffffff, 0.45);
        g.fillRoundedRect(x0 + 5, -91, Math.max(6, w * ratio - 10), 5, 2.5);
      }
    }
    if (this.textReward) {
      const left = this.ui.store.mgRewardsLeft();
      this.textReward.setText(`Награда: +${GAME_INFO.match3.reward} монет за победу · сегодня ещё ${left} из ${MG_DAILY_LIMIT}`);
      this.textReward.setColor(left > 0 ? GOLD_TEXT : COLORS.brownSoft);
    }
  }

  private killOverlay(): void {
    if (this.overlayRoot) {
      this.overlayRoot.destroy();
      this.overlayRoot = null;
    }
  }

  private finish(win: boolean): void {
    if (this.status !== 'playing') return;
    this.status = win ? 'win' : 'lose';
    this.busy = true;
    this.select(null);
    audio.play(win ? 'success' : 'error');
    const res = this.ui.finishGame('match3', win, this.score);
    this.lastResult = res;
    const reward = res.coins > 0
      ? `+${res.coins} монет`
      : win
        ? 'Награды на сегодня закончились — играйте в удовольствие!'
        : `Не хватило ${Math.max(0, M3_TARGET - this.score)} очков. Попробуйте ещё раз!`;
    this.overlayRoot = this.ui.showResult({
      root: this.root,
      x: M3_BX,
      y: M3_BY,
      w: M3_BOARD + 20,
      h: M3_BOARD + 20,
      win,
      title: win ? 'Ура, победа!' : 'Почти получилось!',
      subtitle: `Счёт: ${this.score}${win && res.best ? ' · новый рекорд!' : ''}`,
      reward,
      rewardPaid: res.coins > 0,
      onRestart: () => this.ui.startGame('match3'),
    });
  }

  /** Состояние для отладки и тестов. */
  debugState(): { status: GameStatus; score: number; movesLeft: number; board: number[]; hint: [number, number] | null } {
    return { status: this.status, score: this.score, movesLeft: this.movesLeft, board: [...this.board], hint: m3FindHint(this.board) };
  }

  destroy(): void {
    this.alive = false;
    this.wobble?.remove();
    this.killOverlay();
    this.root.destroy();
  }
}

/* =========================================================================
 *  «Тетрис»: поле 10×16 из зверят, цель — 4 полных ряда
 * ========================================================================= */

// v1.15: стакан «Тетриса» крупнее (было 27 px) и правая панель шире
const T_CELL = 34;
const T_BX = -306;
const T_BY = 36;
const T_BOARD_W = T_COLS * T_CELL;
const T_BOARD_H = T_ROWS * T_CELL;
const T_PX = -103;
const T_PW = 590;

export class TetrisGame {
  readonly id: GameId = 'tetris';
  cols = T_COLS;
  rows = T_ROWS;
  board: number[] = [];
  piece: { k: number; rot: number; x: number; y: number } | null = null;
  nextK = 0;
  lines = 0;
  score = 0;
  pieces = 0;
  status: GameStatus = 'playing';
  rng: () => number = Math.random;
  lastResult: WinResult | null = null;

  private alive = true;
  private busy = false;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private pieceRoot: Phaser.GameObjects.Container;
  private ghostRoot: Phaser.GameObjects.Container;
  private cellImgs: Array<Phaser.GameObjects.Image | null> = new Array(T_COLS * T_ROWS).fill(null);
  private ghostImgs: Phaser.GameObjects.Image[] = [];
  private overlayRoot: Phaser.GameObjects.Container | null = null;
  private textLines!: Phaser.GameObjects.Text;
  private textScore!: Phaser.GameObjects.Text;
  private textReward!: Phaser.GameObjects.Text;
  private pipsG!: Phaser.GameObjects.Graphics;
  private nextImg: Phaser.GameObjects.Image | null = null;
  private ticker: Phaser.Time.TimerEvent;
  private keyHandlers: Array<[string, (ev: KeyboardEvent) => void]> = [];
  private acc = 0;
  private gravityMs = 820;
  private readonly bs = (T_CELL - 3) / FACE_TEX;

  constructor(private ui: MinigamesUI, content: Phaser.GameObjects.Container) {
    this.scene = ui.scene;
    this.root = this.scene.add.container(0, 0);
    content.add(this.root);
    this.ghostRoot = this.scene.add.container(0, 0);
    this.pieceRoot = this.scene.add.container(0, 0);
    this.root.add([this.ghostRoot, this.pieceRoot]);
    this.buildBoardBg();
    this.buildPanel();
    this.bindKeys();
    this.ticker = this.scene.time.addEvent({ delay: 50, loop: true, callback: () => this.onTicker() });
    this.newGame();
  }

  private cellPos(i: number): { x: number; y: number } {
    const c = i % this.cols;
    const r = Math.floor(i / this.cols);
    return { x: T_BX + (c - this.cols / 2 + 0.5) * T_CELL, y: T_BY + (r - this.rows / 2 + 0.5) * T_CELL };
  }

  private buildBoardBg(): void {
    const g = this.scene.add.graphics();
    drawPanel(g, T_BX - T_BOARD_W / 2 - 12, T_BY - T_BOARD_H / 2 - 12, T_BOARD_W + 24, T_BOARD_H + 24, {
      radius: 24,
      fill: 0xeef6ff,
      border: 0xbcdcf5,
      shadow: true,
      shadowAlpha: 0.14,
      highlight: false,
    });
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = T_BX - T_BOARD_W / 2 + c * T_CELL + 1.6;
        const y = T_BY - T_BOARD_H / 2 + r * T_CELL + 1.6;
        g.fillStyle(0xffffff, (r + c) % 2 === 0 ? 0.55 : 0.3);
        g.fillRoundedRect(x, y, T_CELL - 3.2, T_CELL - 3.2, 7);
      }
    }
    // «стакан»: тёплый бортик
    g.lineStyle(3, 0xa9d2f2, 0.9);
    g.strokeRoundedRect(T_BX - T_BOARD_W / 2, T_BY - T_BOARD_H / 2, T_BOARD_W, T_BOARD_H, 12);
    this.root.add(g);
    this.root.moveTo(g, 0);
  }

  private buildPanel(): void {
    const sc = this.scene;
    const x0 = T_PX;
    const w = T_PW;
    addCard(this.root, sc, x0, -190, w, 118, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 22, -168, 'Линии', 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textLines = addText(sc, x0 + 22, -142, `0 / ${T_GOAL_LINES}`, 38, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textLines);
    this.pipsG = sc.add.graphics();
    this.root.add(this.pipsG);

    addCard(this.root, sc, x0, -58, w, 98, { fill: 0xffffff, fillAlpha: 0.9, radius: 22 });
    this.root.add(addText(sc, x0 + 22, -38, 'Очки', 16, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    this.textScore = addText(sc, x0 + 22, -12, '0', 34, COLORS.brown).setOrigin(0, 0);
    this.root.add(this.textScore);
    this.root.add(addText(sc, x0 + w - 98, -38, 'Следующая', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    const nx = x0 + w - 54;
    const ring = sc.add.graphics();
    ring.fillStyle(0xffffff, 0.9);
    ring.fillCircle(nx, -10, 30);
    ring.lineStyle(2.5, 0xd9c7bb, 1);
    ring.strokeCircle(nx, -10, 30);
    this.root.add(ring);
    this.nextImg = sc.add.image(nx, -10, mgFaceKey(0)).setDisplaySize(42, 42);
    this.root.add(this.nextImg);

    this.root.add(
      addText(sc, x0 + 6, 62, GAME_INFO.tetris.rules, 15, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: w - 12 },
        lineSpacing: 3,
      }).setOrigin(0, 0),
    );

    // кнопки управления (работают мышью, пальцем и с клавиатуры)
    const mkBtn = (x: number, y: number, ww: number, icon: string, color: 'lavender' | 'sky' | 'cream' | 'pink', fn: () => void, silent = true): void => {
      this.root.add(new UIButton(sc, { x, y, w: ww, h: 60, icon, color, radius: 22, silent, onClick: fn }));
    };
    mkBtn(x0 + 102, 148, 132, 'icon_left', 'lavender', () => this.move(-1));
    mkBtn(x0 + 295, 148, 132, 'icon_down', 'lavender', () => this.softDrop());
    mkBtn(x0 + 488, 148, 132, 'icon_right', 'lavender', () => this.move(1));
    mkBtn(x0 + 130, 224, 180, 'icon_rot', 'pink', () => this.rotate());
    mkBtn(x0 + 325, 224, 180, 'icon_drop', 'sky', () => this.hardDrop());
    this.root.add(
      new UIButton(sc, {
        x: x0 + 492,
        y: 224,
        w: 110,
        h: 60,
        icon: 'icon_replay',
        color: 'cream',
        radius: 22,
        onClick: () => this.ui.startGame('tetris'),
      }),
    );
    this.textReward = addText(sc, x0 + w / 2, 280, '', 15, GOLD_TEXT, { fontStyle: 'normal' }).setOrigin(0.5);
    this.root.add(this.textReward);
  }

  private bindKeys(): void {
    const kb = this.scene.input.keyboard;
    if (!kb) return;
    const bind = (name: string, fn: () => void): void => {
      const h = (ev: KeyboardEvent): void => {
        if (!this.alive || this.ui.screen !== 'tetris') return;
        ev.preventDefault?.();
        fn();
      };
      kb.on(name, h);
      this.keyHandlers.push([name, h]);
    };
    bind('keydown-LEFT', () => this.move(-1));
    bind('keydown-A', () => this.move(-1));
    bind('keydown-RIGHT', () => this.move(1));
    bind('keydown-D', () => this.move(1));
    bind('keydown-DOWN', () => this.softDrop());
    bind('keydown-S', () => this.softDrop());
    bind('keydown-UP', () => this.rotate());
    bind('keydown-W', () => this.rotate());
    bind('keydown-SPACE', () => this.hardDrop());
  }

  private randKind(): number {
    return Math.floor(this.rng() * T_KINDS) % T_KINDS;
  }

  newGame(): void {
    this.alive = true;
    this.killOverlay();
    this.board = new Array<number>(this.cols * this.rows).fill(-1);
    this.piece = null;
    this.lines = 0;
    this.score = 0;
    this.pieces = 0;
    this.status = 'playing';
    this.busy = false;
    this.lastResult = null;
    this.gravityMs = 860;
    this.acc = 0;
    this.clearPiece();
    this.clearGhost();
    this.renderBoard();
    this.nextK = this.randKind();
    this.spawnPiece();
    this.updateHud();
  }

  private spawnPiece(): void {
    const k = this.nextK;
    this.nextK = this.randKind();
    this.nextImg?.setTexture(mgFaceKey(this.nextK));
    const w = tPieceSize(k, 0).w;
    const x = Math.floor((this.cols - w) / 2);
    if (!tCanPlace(this.board, k, 0, x, 0, this.cols, this.rows)) {
      this.piece = null;
      this.drawPiece();
      this.finish(false);
      return;
    }
    this.piece = { k, rot: 0, x, y: 0 };
    this.drawPiece();
  }

  private clearPiece(): void {
    this.pieceRoot.removeAll(true);
  }

  private clearGhost(): void {
    for (const g of this.ghostImgs) g.destroy();
    this.ghostImgs = [];
  }

  private drawPiece(): void {
    this.clearPiece();
    this.clearGhost();
    const p = this.piece;
    if (!p) return;
    const halfC = this.cols / 2;
    const halfR = this.rows / 2;
    for (const [c, r] of tCells(p.k, p.rot)) {
      const gx = p.x + c;
      const gy = p.y + r;
      if (gy < 0) continue;
      const img = this.scene.add.image(T_BX + (gx - halfC + 0.5) * T_CELL, T_BY + (gy - halfR + 0.5) * T_CELL, mgFaceKey(p.k)).setScale(this.bs);
      this.pieceRoot.add(img);
    }
    // «призрак» места падения
    let dy = p.y;
    while (tCanPlace(this.board, p.k, p.rot, p.x, dy + 1, this.cols, this.rows)) dy += 1;
    if (dy > p.y) {
      for (const [c, r] of tCells(p.k, p.rot)) {
        const gy = dy + r;
        if (gy < 0) continue;
        const img = this.scene.add
          .image(T_BX + (p.x + c - halfC + 0.5) * T_CELL, T_BY + (gy - halfR + 0.5) * T_CELL, mgFaceKey(p.k))
          .setScale(this.bs)
          .setAlpha(0.2);
        this.ghostRoot.add(img);
        this.ghostImgs.push(img);
      }
    }
  }

  private renderBoard(): void {
    for (let i = 0; i < this.cellImgs.length; i++) {
      this.cellImgs[i]?.destroy();
      this.cellImgs[i] = null;
    }
    for (let i = 0; i < this.board.length; i++) {
      const v = this.board[i];
      if (v < 0) continue;
      const p = this.cellPos(i);
      const img = this.scene.add.image(p.x, p.y, mgFaceKey(v)).setScale(this.bs);
      this.root.add(img);
      // изображения поля — под фигуркой и призраком (но над фоном стакана)
      this.root.moveTo(img, 1);
      this.cellImgs[i] = img;
    }
  }

  private onTicker(): void {
    if (!this.alive || this.busy || this.status !== 'playing') return;
    this.acc += 50;
    if (this.acc >= this.gravityMs) {
      this.acc = 0;
      this.tick();
    }
  }

  private guard(): boolean {
    return this.alive && !this.busy && this.status === 'playing' && !!this.piece;
  }

  private tick(): void {
    const p = this.piece;
    if (!p) return;
    if (tCanPlace(this.board, p.k, p.rot, p.x, p.y + 1, this.cols, this.rows)) {
      p.y += 1;
      this.drawPiece();
    } else {
      this.lockPiece();
    }
  }

  move(dx: number): void {
    if (!this.guard()) return;
    const p = this.piece!;
    if (tCanPlace(this.board, p.k, p.rot, p.x + dx, p.y, this.cols, this.rows)) {
      p.x += dx;
      this.drawPiece();
    }
  }

  rotate(): void {
    if (!this.guard()) return;
    const p = this.piece!;
    const rot = (p.rot + 1) % 4;
    for (const dx of [0, -1, 1, -2, 2]) {
      if (tCanPlace(this.board, p.k, rot, p.x + dx, p.y, this.cols, this.rows)) {
        p.rot = rot;
        p.x += dx;
        audio.play('click');
        this.drawPiece();
        return;
      }
    }
  }

  softDrop(): void {
    if (!this.guard()) return;
    this.tick();
  }

  hardDrop(): void {
    if (!this.guard()) return;
    const p = this.piece!;
    while (tCanPlace(this.board, p.k, p.rot, p.x, p.y + 1, this.cols, this.rows)) p.y += 1;
    this.drawPiece();
    this.lockPiece();
  }

  private lockPiece(): void {
    const p = this.piece;
    if (!p) return;
    this.busy = true;
    for (const [c, r] of tCells(p.k, p.rot)) {
      const y = p.y + r;
      if (y >= 0 && y < this.rows) this.board[y * this.cols + p.x + c] = p.k;
    }
    this.piece = null;
    this.pieces += 1;
    this.clearPiece();
    this.clearGhost();
    this.renderBoard();
    this.score += 10;
    const full = tFullRows(this.board, this.cols, this.rows);
    if (full.length > 0) {
      this.lines += full.length;
      const gain = tScoreForLines(full.length);
      this.score += gain;
      this.updateHud();
      audio.play(full.length >= 4 ? 'upgrade' : 'star');
      for (const r of full) {
        for (let c = 0; c < this.cols; c++) {
          const img = this.cellImgs[r * this.cols + c];
          if (!img) continue;
          this.cellImgs[r * this.cols + c] = null;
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
        const gy = T_BY + (r - this.rows / 2 + 0.5) * T_CELL;
        for (let c = 1; c < this.cols; c += 3) {
          burst(this.scene, this.root, T_BX + (c - this.cols / 2 + 0.5) * T_CELL, gy, ['p_star', 'p_sparkle', 'p_heart'], 2, 36, 18, 500);
        }
      }
      floatText(this.scene, this.root, T_BX, T_BY - T_BOARD_H / 2 - 18, full.length >= 4 ? `Тетрис! +${gain}` : `+${gain}`, '#F0A52A', 28);
      this.scene.time.delayedCall(290, () => {
        if (!this.alive) return;
        this.board = tCollapseRows(this.board, this.cols, this.rows, full);
        this.renderBoard();
        this.afterLock();
      });
    } else {
      this.updateHud();
      this.afterLock();
    }
  }

  private afterLock(): void {
    this.gravityMs = Math.max(320, 860 - this.lines * 90);
    this.acc = 0;
    if (this.lines >= T_GOAL_LINES) {
      this.finish(true);
      return;
    }
    this.busy = false;
    this.spawnPiece();
  }

  /** Лучший ход для текущей фигурки (подсказка и авто-игра в тестах). */
  autoMove(): void {
    if (!this.guard()) return;
    const p = this.piece!;
    const best = tBestMove(this.board, p.k, this.cols, this.rows);
    p.rot = best.rot;
    p.x = best.x;
    this.drawPiece();
    this.hardDrop();
  }

  private updateHud(): void {
    this.textLines?.setText(`${Math.min(this.lines, T_GOAL_LINES)} / ${T_GOAL_LINES}`);
    this.textScore?.setText(String(this.score));
    const g = this.pipsG;
    if (g) {
      g.clear();
      const x0 = T_PX + T_PW - 22 - (T_GOAL_LINES - 1) * 38 - 12;
      for (let i = 0; i < T_GOAL_LINES; i++) {
        const cx = x0 + i * 38 + 14;
        const cy = -138;
        g.fillStyle(i < this.lines ? 0xffc24a : 0xf3dcd2, 1);
        g.fillCircle(cx, cy, 15);
        g.lineStyle(2.5, i < this.lines ? 0xe09a22 : 0xe3cfc4, 1);
        g.strokeCircle(cx, cy, 15);
        if (i < this.lines) {
          g.fillStyle(0xffffff, 0.6);
          g.fillCircle(cx - 4, cy - 4, 5);
        }
      }
    }
    if (this.textReward) {
      const left = this.ui.store.mgRewardsLeft();
      this.textReward.setText(`Награда: +${GAME_INFO.tetris.reward} монет за победу · сегодня ещё ${left} из ${MG_DAILY_LIMIT}`);
      this.textReward.setColor(left > 0 ? GOLD_TEXT : COLORS.brownSoft);
    }
  }

  private killOverlay(): void {
    if (this.overlayRoot) {
      this.overlayRoot.destroy();
      this.overlayRoot = null;
    }
  }

  private finish(win: boolean): void {
    if (this.status !== 'playing') return;
    this.status = win ? 'win' : 'lose';
    this.busy = true;
    audio.play(win ? 'success' : 'error');
    const res = this.ui.finishGame('tetris', win, this.score);
    this.lastResult = res;
    const reward = res.coins > 0
      ? `+${res.coins} монет`
      : win
        ? 'Награды на сегодня закончились — играйте в удовольствие!'
        : 'Стакан заполнился доверху. Попробуйте ещё раз!';
    this.overlayRoot = this.ui.showResult({
      root: this.root,
      x: T_BX,
      y: T_BY,
      w: T_BOARD_W + 24,
      h: T_BOARD_H + 24,
      win,
      title: win ? 'Ура, победа!' : 'Стакан переполнен',
      subtitle: `Линии: ${this.lines} · Очки: ${this.score}${win && res.best ? ' · рекорд!' : ''}`,
      reward,
      rewardPaid: res.coins > 0,
      onRestart: () => this.ui.startGame('tetris'),
    });
  }

  /** Состояние для отладки и тестов. */
  debugState(): { status: GameStatus; lines: number; score: number; pieces: number; board: number[]; piece: { k: number; rot: number; x: number; y: number } | null; next: number } {
    return {
      status: this.status,
      lines: this.lines,
      score: this.score,
      pieces: this.pieces,
      board: [...this.board],
      piece: this.piece ? { ...this.piece } : null,
      next: this.nextK,
    };
  }

  destroy(): void {
    this.alive = false;
    this.ticker?.remove();
    this.killOverlay();
    const kb = this.scene.input.keyboard;
    for (const [name, h] of this.keyHandlers) kb?.off(name, h);
    this.keyHandlers = [];
    this.root.destroy();
  }
}

/* =========================================================================
 *  «Пазл»: портрет питомца 3×3, кусочки на подносе справа
 * ========================================================================= */

// v1.15: картина и поднос «Пазла» крупнее (клетка 118→150, поднос 78→96)
const PZ_CELL = 150;
const PZ_BX = -306;
const PZ_BY = 36;
const PZ_BOARD = PZ_CELL * PZ_N;
const PZ_TRAY_CELL = 96;
const PZ_TX = 244;
const PZ_TY = 20;
const PZ_FRAME = 208;
const PZ_PX = -56;
const PZ_PW = 600;

export class PuzzleGame {
  readonly id: GameId = 'puzzle';
  petId: PetId;
  tray: number[] = [];
  placed: boolean[] = new Array<boolean>(PZ_COUNT).fill(false);
  selected: number | null = null;
  moves = 0;
  mistakes = 0;
  elapsed = 0;
  status: GameStatus = 'playing';
  rng: () => number = Math.random;
  ready = false;
  busy = false;
  lastResult: WinResult | null = null;

  private alive = true;
  private scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container;
  private boardLayer!: Phaser.GameObjects.Container;
  private trayLayer!: Phaser.GameObjects.Container;
  private trayImgs: Array<Phaser.GameObjects.Image | null> = new Array(PZ_COUNT).fill(null);
  private ghostImgs: Array<Phaser.GameObjects.Image | null> = new Array(PZ_COUNT).fill(null);
  private placedImgs: Array<Phaser.GameObjects.Image | null> = new Array(PZ_COUNT).fill(null);
  private selG!: Phaser.GameObjects.Graphics;
  private hintG!: Phaser.GameObjects.Graphics;
  private overlayRoot: Phaser.GameObjects.Container | null = null;
  private textMoves!: Phaser.GameObjects.Text;
  private textTime!: Phaser.GameObjects.Text;
  private textReward!: Phaser.GameObjects.Text;
  private loadingText!: Phaser.GameObjects.Text;
  private timer: Phaser.Time.TimerEvent;

  constructor(private ui: MinigamesUI, content: Phaser.GameObjects.Container, petId: PetId) {
    this.petId = petId;
    this.scene = ui.scene;
    this.root = this.scene.add.container(0, 0);
    content.add(this.root);
    this.buildLayout();
    this.timer = this.scene.time.addEvent({ delay: 500, loop: true, callback: () => this.onTimer() });
    void this.loadPicture();
  }

  private boardPos(i: number): { x: number; y: number } {
    const c = i % PZ_N;
    const r = Math.floor(i / PZ_N);
    return { x: PZ_BX + (c - (PZ_N - 1) / 2) * PZ_CELL, y: PZ_BY + (r - (PZ_N - 1) / 2) * PZ_CELL };
  }

  private trayPos(s: number): { x: number; y: number } {
    const c = s % PZ_N;
    const r = Math.floor(s / PZ_N);
    return { x: PZ_TX + (c - (PZ_N - 1) / 2) * PZ_TRAY_CELL, y: PZ_TY + (r - (PZ_N - 1) / 2) * PZ_TRAY_CELL };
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

    // правая панель
    const x0 = PZ_PX;
    const w = PZ_PW;
    addCard(this.root, sc, x0, -190, w, 56, { fill: 0xffffff, fillAlpha: 0.9, radius: 20 });
    const def = getPetDef(this.petId);
    this.root.add(addText(sc, x0 + 22, -174, `Портрет: ${def?.name ?? 'любимец'}`, 24, COLORS.brown).setOrigin(0, 0.5));
    this.root.add(addText(sc, x0 + 22, -148, 'Выберите кусочек справа и нажмите на его место на картине', 14, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));

    // поднос 3×3
    const trayBg = sc.add.graphics();
    drawPanel(trayBg, PZ_TX - PZ_TRAY_CELL * 1.5 - 10, PZ_TY - PZ_TRAY_CELL * 1.5 - 10, PZ_TRAY_CELL * 3 + 20, PZ_TRAY_CELL * 3 + 20, {
      radius: 22,
      fill: 0xfffaf4,
      border: 0xf0dccd,
      shadow: false,
      highlight: false,
      strokeWidth: 2.5,
    });
    for (let s = 0; s < PZ_COUNT; s++) {
      const p = this.trayPos(s);
      trayBg.fillStyle(0xf6ece2, 0.8);
      trayBg.fillRoundedRect(p.x - PZ_TRAY_CELL / 2 + 3, p.y - PZ_TRAY_CELL / 2 + 3, PZ_TRAY_CELL - 6, PZ_TRAY_CELL - 6, 12);
    }
    this.root.add(trayBg);
    this.trayLayer = sc.add.container(0, 0);
    this.root.add(this.trayLayer);
    this.selG = sc.add.graphics();
    this.root.add(this.selG);
    this.hintG = sc.add.graphics();
    this.root.add(this.hintG);

    addCard(this.root, sc, x0, 186, w, 58, { fill: 0xffffff, fillAlpha: 0.9, radius: 18 });
    this.textMoves = addText(sc, x0 + 22, 215, 'Ходы: 0', 20, COLORS.brown).setOrigin(0, 0.5);
    this.root.add(this.textMoves);
    this.textTime = addText(sc, x0 + w - 22, 215, 'Время: 0:00', 18, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5);
    this.root.add(this.textTime);

    this.root.add(
      new UIButton(sc, {
        x: x0 + 160,
        y: 280,
        w: 220,
        h: 52,
        icon: 'icon_sparkle',
        label: 'Подсказка',
        color: 'gold',
        fontSize: 19,
        radius: 26,
        onClick: () => this.hint(),
      }),
    );
    this.root.add(
      new UIButton(sc, {
        x: x0 + 420,
        y: 280,
        w: 220,
        h: 52,
        icon: 'icon_replay',
        label: 'Заново',
        color: 'cream',
        fontSize: 19,
        radius: 26,
        onClick: () => this.ui.startGame('puzzle'),
      }),
    );
    this.textReward = addText(sc, x0 + w / 2, 324, '', 15, GOLD_TEXT, { fontStyle: 'normal' }).setOrigin(0.5);
    this.root.add(this.textReward);

    this.loadingText = addText(sc, PZ_BX, PZ_BY, 'Рисуем портрет…', 22, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5);
    this.root.add(this.loadingText);

    // кликабельные места на картине (зоны)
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

  private async loadPicture(): Promise<void> {
    const key = `mgpz_${this.petId}`;
    if (!this.scene.textures.exists(key)) {
      const def = hires({ key, svg: petSVG(this.petId, 'trimmed', 'happy'), w: 520, h: 520 }, 1.2);
      await addSvgTexture(this.scene, key, def.svg);
    }
    if (!this.alive) return;
    const tex = this.scene.textures.get(key);
    if (tex) {
      for (let i = 0; i < PZ_COUNT; i++) {
        const name = `p${i}`;
        if (!tex.has(name)) {
          tex.add(name, 0, (i % PZ_N) * PZ_FRAME, Math.floor(i / PZ_N) * PZ_FRAME, PZ_FRAME, PZ_FRAME);
        }
      }
    }
    this.ready = true;
    this.loadingText?.setVisible(false);
    this.newGame();
  }

  private texKey(): string {
    return `mgpz_${this.petId}`;
  }

  newGame(): void {
    this.alive = true;
    this.killOverlay();
    this.status = 'playing';
    this.busy = false;
    this.selected = null;
    this.moves = 0;
    this.mistakes = 0;
    this.elapsed = 0;
    this.lastResult = null;
    this.placed = new Array<boolean>(PZ_COUNT).fill(false);
    this.tray = pzShuffle(this.rng);
    this.boardLayer.removeAll(true);
    this.placedImgs = new Array(PZ_COUNT).fill(null);
    this.ghostImgs = new Array(PZ_COUNT).fill(null);
    for (let i = 0; i < PZ_COUNT; i++) {
      const p = this.boardPos(i);
      const ghost = this.scene.add.image(p.x, p.y, this.texKey(), `p${i}`).setDisplaySize(PZ_CELL - 8, PZ_CELL - 8).setAlpha(0.17);
      this.boardLayer.add(ghost);
      this.ghostImgs[i] = ghost;
    }
    const grid = this.scene.add.graphics();
    for (let i = 0; i < PZ_COUNT; i++) {
      const p = this.boardPos(i);
      grid.lineStyle(2, 0xffffff, 0.85);
      grid.strokeRoundedRect(p.x - PZ_CELL / 2 + 2, p.y - PZ_CELL / 2 + 2, PZ_CELL - 4, PZ_CELL - 4, 14);
    }
    this.boardLayer.add(grid);
    this.rebuildTray();
    this.updateHud();
  }

  private rebuildTray(): void {
    for (const img of this.trayImgs) img?.destroy();
    this.trayImgs = new Array(PZ_COUNT).fill(null);
    this.trayLayer.removeAll(true);
    if (!this.ready || !this.scene.textures.exists(this.texKey())) return;
    for (let s = 0; s < PZ_COUNT; s++) {
      const pieceId = this.tray[s];
      if (pieceId === undefined || pieceId < 0) continue;
      const p = this.trayPos(s);
      const img = this.scene.add.image(p.x, p.y, this.texKey(), `p${pieceId}`).setDisplaySize(PZ_TRAY_CELL - 14, PZ_TRAY_CELL - 14);
      img.setInteractive({ useHandCursor: true });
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
    const p = this.trayPos(this.selected);
    this.selG.lineStyle(4, 0xffc24a, 1);
    this.selG.strokeRoundedRect(p.x - PZ_TRAY_CELL / 2 + 3, p.y - PZ_TRAY_CELL / 2 + 3, PZ_TRAY_CELL - 6, PZ_TRAY_CELL - 6, 14);
    this.selG.fillStyle(0xffc24a, 0.12);
    this.selG.fillRoundedRect(p.x - PZ_TRAY_CELL / 2 + 3, p.y - PZ_TRAY_CELL / 2 + 3, PZ_TRAY_CELL - 6, PZ_TRAY_CELL - 6, 14);
  }

  private onTray(s: number): void {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return;
    if (this.tray[s] < 0) return;
    audio.play('click');
    this.selected = this.selected === s ? null : s;
    this.hintG.clear();
    this.drawSelection();
    const base = (PZ_TRAY_CELL - 14) / PZ_FRAME;
    for (let k = 0; k < this.trayImgs.length; k++) {
      const img = this.trayImgs[k];
      if (!img) continue;
      const target = k === this.selected ? 1.08 : 1;
      this.scene.tweens.killTweensOf(img);
      img.setAngle(0);
      this.scene.tweens.add({ targets: img, scaleX: base * target, scaleY: base * target, duration: 110, ease: 'Back.easeOut' });
    }
  }

  private onCell(i: number): void {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return;
    if (this.selected === null) {
      floatText(this.scene, this.root, this.boardPos(i).x, this.boardPos(i).y - 30, 'Сначала выберите кусочек!', '#8A6A58', 18);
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
    this.selected = null;
    const from = this.trayPos(s);
    const to = this.boardPos(i);
    const base = (PZ_TRAY_CELL - 14) / PZ_FRAME;
    const fly = this.scene.add.image(from.x, from.y, this.texKey(), `p${pieceId}`).setScale(base);
    this.root.add(fly);
    this.drawSelection();
    audio.play('pop');
    this.scene.tweens.add({
      targets: fly,
      x: to.x,
      y: to.y,
      scaleX: base * 1.55,
      scaleY: base * 1.55,
      duration: 230,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        if (!this.alive) return;
        fly.destroy();
        this.placed[i] = true;
        this.tray[s] = -1;
        const img = this.scene.add.image(to.x, to.y, this.texKey(), `p${pieceId}`).setDisplaySize(PZ_CELL - 6, PZ_CELL - 6);
        this.root.add(img);
        this.placedImgs[i] = img;
        const bs = img.scaleX;
        img.setScale(bs * 1.14);
        this.scene.tweens.add({ targets: img, scaleX: bs, scaleY: bs, duration: 220, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: img, y: to.y - 9, duration: 130, yoyo: true, ease: 'Sine.easeOut' });
        burst(this.scene, this.root, to.x, to.y, ['p_heart', 'p_star', 'p_sparkle'], 4, 46, 18, 560);
        audio.play('coin');
        this.rebuildTray();
        this.updateHud();
        if (this.placed.every(Boolean)) this.finish(true);
        else this.busy = false;
      },
    });
  }

  private wrongPlace(s: number, i: number): void {
    this.mistakes += 1;
    audio.play('error');
    const to = this.boardPos(i);
    floatText(this.scene, this.root, to.x, to.y - 34, 'Мимо!', '#D95F86', 22);
    const ghost = this.ghostImgs[i];
    if (ghost) {
      this.scene.tweens.killTweensOf(ghost);
      this.scene.tweens.add({ targets: ghost, x: to.x + 6, duration: 45, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => ghost.setX(to.x) });
    }
    const img = this.trayImgs[s];
    if (img) {
      this.scene.tweens.add({ targets: img, angle: 9, duration: 70, yoyo: true, repeat: 2, ease: 'Sine.easeInOut', onComplete: () => img.setAngle(0) });
    }
    this.updateHud();
  }

  hint(): void {
    if (!this.alive || !this.ready || this.busy || this.status !== 'playing') return;
    if (this.selected === null || this.tray[this.selected] < 0) {
      const s = this.tray.findIndex((v) => v >= 0);
      if (s < 0) return;
      this.selected = s;
      this.drawSelection();
    }
    const target = this.tray[this.selected];
    if (target === undefined || target < 0) return;
    audio.play('click');
    const p = this.boardPos(target);
    this.hintG.clear();
    this.hintG.lineStyle(5, 0xffc24a, 1);
    this.hintG.strokeRoundedRect(p.x - PZ_CELL / 2 + 3, p.y - PZ_CELL / 2 + 3, PZ_CELL - 6, PZ_CELL - 6, 14);
    this.scene.time.delayedCall(1300, () => this.hintG?.clear());
    const ghost = this.ghostImgs[target];
    if (ghost) {
      const bs = (PZ_CELL - 8) / PZ_FRAME;
      this.scene.tweens.add({ targets: ghost, scaleX: bs * 1.06, scaleY: bs * 1.06, alpha: 0.4, duration: 220, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' });
    }
  }

  private onTimer(): void {
    if (!this.alive || this.status !== 'playing' || !this.ready) return;
    this.elapsed += 0.5;
    this.updateHud();
  }

  private updateHud(): void {
    this.textMoves?.setText(`Ходы: ${this.moves}${this.mistakes > 0 ? ` · промахов: ${this.mistakes}` : ''}`);
    const sec = Math.floor(this.elapsed);
    const mm = Math.floor(sec / 60);
    const ss = String(sec % 60).padStart(2, '0');
    this.textTime?.setText(`Время: ${mm}:${ss}`);
    if (this.textReward) {
      const mg = this.ui.store.data.minigames;
      const left = this.ui.store.mgRewardsLeft();
      const best = mg.bestPuzzle > 0 ? ` · рекорд: ${mg.bestPuzzle} ${mg.bestPuzzle === 1 ? 'ход' : mg.bestPuzzle < 5 ? 'хода' : 'ходов'}` : '';
      this.textReward.setText(`Награда: +${GAME_INFO.puzzle.reward} монет · сегодня ещё ${left} из ${MG_DAILY_LIMIT}${best}`);
      this.textReward.setColor(left > 0 ? GOLD_TEXT : COLORS.brownSoft);
    }
  }

  private killOverlay(): void {
    if (this.overlayRoot) {
      this.overlayRoot.destroy();
      this.overlayRoot = null;
    }
  }

  private finish(win: boolean): void {
    if (this.status !== 'playing') return;
    this.status = win ? 'win' : 'lose';
    this.busy = true;
    const def = getPetDef(this.petId);
    if (def) audio.voice(this.petId, def.kind, 'happy');
    const res = this.ui.finishGame('puzzle', win, this.moves);
    this.lastResult = res;
    // волна радости по собранной картине
    for (let i = 0; i < PZ_COUNT; i++) {
      const img = this.placedImgs[i];
      if (!img || !img.active) continue;
      this.scene.tweens.add({ targets: img, y: img.y - 10, duration: 150, delay: i * 45, yoyo: true, ease: 'Sine.easeOut' });
    }
    const reward = res.coins > 0
      ? `+${res.coins} монет`
      : win
        ? 'Награды на сегодня закончились — играйте в удовольствие!'
        : '';
    this.overlayRoot = this.ui.showResult({
      root: this.root,
      x: PZ_BX,
      y: PZ_BY,
      w: PZ_BOARD + 24,
      h: PZ_BOARD + 24,
      win,
      title: win ? 'Портрет собран!' : 'Почти получилось!',
      subtitle: `Ходов: ${this.moves}${win && res.best ? ' · новый рекорд!' : ''}`,
      reward,
      rewardPaid: res.coins > 0,
      onRestart: () => this.ui.startGame('puzzle'),
    });
  }

  /** Состояние для отладки и тестов. */
  debugState(): { status: GameStatus; moves: number; mistakes: number; tray: number[]; placed: boolean[]; selected: number | null; petId: PetId } {
    return { status: this.status, moves: this.moves, mistakes: this.mistakes, tray: [...this.tray], placed: [...this.placed], selected: this.selected, petId: this.petId };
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

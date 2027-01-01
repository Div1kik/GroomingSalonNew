/**
 * Хаб «Рейтинги и достижения» (v1.31) из главного меню.
 *
 * Объединяет в одном окне:
 *  • «Рейтинги» — таблицы лидеров мини-игр («Три в ряд», «Блоки», облачный сервер Supabase)
 *    и локальный рейтинг салонов района; свой рекорд, ник и бейдж ранга легенды;
 *  • «Достижения» — ступени бронза/серебро/золото с видимым прогрессом (data/achievements.ts);
 *  • «Гости» — каталог посетителей салона (познакомились / ещё нет) и альбом пород;
 *  • «Сеть» — горизонт развития: этапы и пороги к «второму району» без мёртвых кнопок.
 */
import Phaser from 'phaser';
import { addCard, addCloseButton, addModalHeader } from './infoModals';
import { addText, COLORS, drawPanel, showToast, UIButton, type ModalHost } from './widgets';
import { audio } from '../systems/AudioEngine';
import { analytics } from '../systems/Analytics';
import type { GameStore } from '../systems/Save';
import {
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
import {
  ACHIEVEMENTS,
  ACH_CATEGORIES,
  NETWORK_FUND_GOAL,
  NETWORK_FUND_STEP,
  achievementTier,
  networkFund,
  networkHorizon,
  networkReadiness,
  storedTier,
  tierColor,
  tierName,
  type AchievementCategory,
} from '../data/achievements';
import { legendProgress, legendRankForXp, legendTitle, levelProgress, MAX_LEVEL } from '../data/upgrades';
import { buildLeaderboard } from '../data/social';
import { ALL_PET_ORDER, getPetDef } from '../data/pets';
import { avatarKey, ensureAvatar } from '../art';
import { unlockRequirementText } from '../data/unlocks';
import { BRANCHES_TEASER_LEVEL, BRANCHES_UNLOCK_LEVEL, OPENABLE_DISTRICTS, branchCount, branchIncomePerHour, networkLevel } from '../data/branches';
import { BranchesView } from './branches';
import { i18n } from '../i18n';

const MW = 1250;
const MH = 704;

export type HubTab = 'ratings' | 'achievements' | 'guests' | 'network' | 'branches';
export type HubRating = LeaderboardGame | 'salon';

const ACH_PER_PAGE = 4;

export interface HubOpts {
  onCoins?: () => void;
  onClosed?: () => void;
  /** v1.33: VIP-заказ «Провести самому» — закрыть хаб и войти в салон. */
  onStartVip?: () => void;
}

export class HubUI {
  tab: HubTab = 'ratings';
  rating: HubRating = 'match3';
  achCategory: AchievementCategory | 'all' = 'all';
  achPage = 0;
  /** v1.33: вкладка «Мои филиалы» (карта города). */
  private branches: BranchesView | null = null;

  private content: Phaser.GameObjects.Container | null = null;
  private disposed = false;
  private rows: Record<LeaderboardGame, LeaderboardRow[] | null> = { match3: null, tetris: null };
  private loading: Record<LeaderboardGame, boolean> = { match3: false, tetris: false };
  private failed: Record<LeaderboardGame, boolean> = { match3: false, tetris: false };
  private seq = 0;
  private nickOverlay: Phaser.GameObjects.Container | null = null;
  private nickInputEl: HTMLInputElement | null = null;
  private nickErrorText: Phaser.GameObjects.Text | null = null;
  /** v1.32: постоянная сетка «Достижений» — фильтр и страницы перерисовывают только карточки. */
  private achGrid: Phaser.GameObjects.Container | null = null;
  private achChips: Array<{ id: AchievementCategory | 'all'; btn: UIButton }> = [];
  private nickTaken: (nick: string) => boolean = (nick) => this.isNickTakenByOther(nick);
  private avatarsReady = false;

  constructor(
    readonly scene: Phaser.Scene,
    private modal: ModalHost,
    readonly store: GameStore,
    readonly opts: HubOpts = {},
  ) {}

  /** Открыть хаб (по умолчанию — на вкладке «Рейтинги»). */
  open(initial: HubTab = 'ratings'): void {
    this.disposed = false;
    this.tab = initial;
    this.modal.open({
      name: 'hub',
      w: MW,
      h: MH,
      dismissible: false,
      onClose: () => this.dispose(),
      build: (content) => {
        this.content = content;
        this.render();
      },
    });
    if (window.__GS_DEBUG__) window.__GS_DEBUG__.hub = this;
    if (this.tab === 'ratings') this.autoLoad();
    // аватары гостей для каталога готовим заранее (лениво, по одному)
    if (!this.avatarsReady) {
      void Promise.all(ALL_PET_ORDER.map((id) => ensureAvatar(this.scene, id))).then(() => {
        this.avatarsReady = true;
        if (!this.disposed && this.tab === 'guests') this.render();
      });
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.closeNickDialog();
    this.branches?.dispose();
    this.branches = null;
    if (window.__GS_DEBUG__ && window.__GS_DEBUG__.hub === this) window.__GS_DEBUG__.hub = null;
    this.opts.onClosed?.();
  }

  /** Переключить вкладку хаба. */
  setTab(tab: HubTab): void {
    if (this.disposed || this.tab === tab) return;
    audio.play('click');
    this.tab = tab;
    this.render();
    if (tab === 'ratings') this.autoLoad();
  }

  /** Если мини-игры открыты — сразу подгружаем таблицу выбранной игры, не дожидаясь «Обновить». */
  private autoLoad(): void {
    if (this.rating === 'salon' || !this.store.isUnlocked('games')) return;
    const g: LeaderboardGame = this.rating === 'tetris' ? 'tetris' : 'match3';
    if (!this.rows[g]) this.loading[g] = true;
    void this.loadLeaders(g);
  }

  private render(): void {
    if (!this.content || this.disposed) return;
    this.branches?.detach();
    this.closeNickDialog();
    this.content.removeAll(true);
    this.achGrid = null;
    this.achChips = [];
    const c = this.content;
    const sc = this.scene;
    addModalHeader(c, sc, MW, MH, i18n('Рейтинги и достижения'), i18n('Лидеры, достижения, гости и развитие сети — всё в одном месте'));
    addCloseButton(c, sc, MW, MH, () => this.modal.close());
    // вкладки хаба; «Мои филиалы» появляются с 7 уровня (тизер), открываются на 9-м (v1.33)
    const tabs: Array<[HubTab, string]> = [
      ['ratings', i18n('Рейтинги')],
      ['achievements', i18n('Достижения')],
      ['guests', i18n('Гости')],
      ['network', i18n('Развитие сети')],
    ];
    if (this.store.data.level >= BRANCHES_TEASER_LEVEL) tabs.push(['branches', i18n('Мои филиалы')]);
    if (this.tab === 'branches' && this.store.data.level < BRANCHES_TEASER_LEVEL) this.tab = 'ratings';
    const tw = tabs.length >= 5 ? 214 : 236;
    const gap = tabs.length >= 5 ? 8 : 12;
    const x0 = -((tw + gap) * tabs.length - gap) / 2 + tw / 2;
    tabs.forEach(([id, label], i) => {
      c.add(
        new UIButton(sc, {
          x: x0 + i * (tw + gap),
          y: -206,
          w: tw,
          h: 42,
          label,
          color: id === this.tab ? 'pink' : 'cream',
          fontSize: tabs.length >= 5 ? 17 : 18,
          radius: 21,
          onClick: () => this.setTab(id),
        }),
      );
    });
    if (this.tab === 'ratings') this.buildRatings(c);
    else if (this.tab === 'achievements') this.buildAchievements(c);
    else if (this.tab === 'guests') this.buildGuests(c);
    else if (this.tab === 'branches') this.buildBranches(c);
    else this.buildNetwork(c);
  }

  /** v1.33: вкладка «Мои филиалы» — карта города и управление районами. */
  private buildBranches(c: Phaser.GameObjects.Container): void {
    if (!this.branches) {
      this.branches = new BranchesView(this.scene, this.store, {
        rebuild: () => this.render(),
        onCoins: () => this.opts.onCoins?.(),
        onStartVip: () => this.opts.onStartVip?.(),
      });
    }
    this.branches.build(c);
  }

  /* ======================================================================
   *  «Рейтинги»: таблицы лидеров мини-игр и салонов района
   * ==================================================================== */

  private buildRatings(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const subs: Array<[HubRating, string]> = [
      ['match3', leaderboardGameLabel('match3')],
      ['tetris', leaderboardGameLabel('tetris')],
      ['salon', i18n('Салоны района')],
    ];
    subs.forEach(([id, label], i) => {
      c.add(
        new UIButton(sc, {
          x: -224 + i * 224,
          y: -156,
          w: 208,
          h: 38,
          label,
          color: id === this.rating ? 'lavender' : 'cream',
          fontSize: 16,
          radius: 19,
          onClick: () => {
            if (this.rating === id || this.nickOverlay) return;
            audio.play('click');
            this.rating = id;
            if (id !== 'salon') {
              this.failed[id] = false;
              if (!this.rows[id]) this.loading[id] = true;
            }
            this.render();
            if (id !== 'salon') void this.loadLeaders(id);
          },
        }),
      );
    });
    if (this.rating === 'salon') this.buildSalonRating(c);
    else this.buildGameRating(c, this.rating);
  }

  private async loadLeaders(game: LeaderboardGame): Promise<void> {
    const seq = ++this.seq;
    this.loading[game] = true;
    this.failed[game] = false;
    if (this.tab === 'ratings' && this.rating === game && !this.nickOverlay) this.render();
    const prof = this.store.data.profile;
    if (prof.nick) {
      await Promise.all(
        (['match3', 'tetris'] as LeaderboardGame[]).map((g) => {
          const s = this.store.bestMinigame(g);
          return s > 0 ? submitScore(g, prof.id, prof.nick, s) : Promise.resolve(false);
        }),
      );
    }
    const rows = await fetchScores(game);
    if (seq !== this.seq || this.disposed) return;
    this.loading[game] = false;
    if (rows) {
      this.rows[game] = rows;
      this.failed[game] = false;
      cacheScores(game, rows);
    } else {
      if (!this.rows[game]) this.rows[game] = readCachedScores(game);
      this.failed[game] = true;
    }
    if (this.tab === 'ratings' && this.rating === game) this.render();
  }

  private buildGameRating(c: Phaser.GameObjects.Container, game: LeaderboardGame): void {
    const sc = this.scene;
    const d = this.store.data;
    if (!this.store.isUnlocked('games')) {
      addCard(c, sc, -560, -112, 1120, 300, { fill: 0xffffff, fillAlpha: 0.86 });
      c.add(
        addText(sc, 0, -40, i18n('Игровой уголок и таблицы лидеров мини-игр'), 24, COLORS.brown).setOrigin(0.5),
      );
      c.add(
        addText(sc, 0, 10, i18n('Таблицы лидеров откроются вместе с «Игровым уголком»: {0}', [unlockRequirementText('games')]), 17, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: 900 },
        }).setOrigin(0.5),
      );
      c.add(addText(sc, 0, 110, i18n('Достижения и каталог гостей уже доступны на соседних вкладках'), 15, '#7E68C8', { fontStyle: 'normal' }).setOrigin(0.5));
      return;
    }
    const rows = this.rows[game];
    const loading = this.loading[game];
    const failed = this.failed[game];
    const prof = d.profile;
    const self = prof.nick ? prof.id : '';
    const localBest = this.store.bestMinigame(game);

    // ---- левая колонка: таблица ----
    addCard(c, sc, -560, -122, 680, 448, { fill: 0xffffff, fillAlpha: 0.9, radius: 24 });
    c.add(addText(sc, -524, -98, '#', 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    c.add(addText(sc, -486, -98, leaderboardGameLabel(game), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 96, -98, i18n('Очки'), 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    const line = sc.add.graphics();
    line.lineStyle(2, 0xf3e2ea, 1);
    line.lineBetween(-540, -84, 96, -84);
    c.add(line);
    if (rows && rows.length > 0) {
      const shown = rows.slice(0, LEADERBOARD_TOP_SHOWN);
      shown.forEach((row, i) => {
        const y = -65 + i * 21;
        const mine = !!self && row.playerId === self;
        if (mine) {
          // бейдж/рамка ранга легенды у своей строки (v1.31)
          const hl = sc.add.graphics();
          hl.fillStyle(0xffe6f0, 0.95);
          hl.fillRoundedRect(-544, y - 10.5, 648, 21, 8);
          hl.lineStyle(2, 0xf0a52a, 1);
          hl.strokeRoundedRect(-544, y - 10.5, 648, 21, 8);
          c.add(hl);
        }
        c.add(addText(sc, -524, y, String(i + 1), 15, mine ? '#D95F86' : COLORS.brownSoft, { fontStyle: mine ? 'bold' : 'normal' }).setOrigin(0.5));
        const label = mine ? this.selfRowLabel(row.name, d.level, d.legendXp ?? 0) : row.name;
        c.add(addText(sc, -486, y, label, 15.5, mine ? '#D95F86' : COLORS.brown).setOrigin(0, 0.5));
        c.add(addText(sc, 96, y, String(row.score), 15.5, mine ? '#D95F86' : '#B0791E').setOrigin(1, 0.5));
      });
      if (failed) c.add(addText(sc, -220, 316, i18n('Нет связи — показаны последние загруженные рекорды'), 13, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    } else if (loading) {
      c.add(addText(sc, -220, -10, i18n('Загружаем рекорды…'), 19, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
    } else if (failed) {
      c.add(addText(sc, -220, -24, i18n('Не удалось загрузить таблицу — проверьте соединение'), 18, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5));
      c.add(addText(sc, -220, 26, i18n('Лучшие результаты можно посмотреть позже — рекорд сохраняется на устройстве.'), 13.5, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5));
    } else {
      c.add(addText(sc, -220, -16, i18n('Пока рекордов нет — станьте первым!'), 19, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
      c.add(addText(sc, -220, 24, i18n('Задайте ник в правой колонке — и ваш рекорд появится здесь.'), 14, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: 600 } }).setOrigin(0.5));
    }

    // ---- правая колонка: рекорд игрока, ник, легенда ----
    addCard(c, sc, 140, -122, 420, 218, { fill: 0xffffff, fillAlpha: 0.9, radius: 24 });
    c.add(addText(sc, 164, -100, i18n('Ваш рекорд'), 14.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 164, -76, String(localBest), 34, COLORS.brown).setOrigin(0, 0));
    let rankLine = '';
    if (self && rows) {
      const idx = rows.findIndex((r) => r.playerId === self);
      if (idx >= 0) rankLine = i18n('Место в таблице: {0}', [idx + 1]);
      else if (rows.length > 0 && localBest > 0) rankLine = i18n('Вне топ-{0}', [LEADERBOARD_TOP_SHOWN]);
    }
    if (rankLine) c.add(addText(sc, 536, -90, rankLine, 14.5, '#B0791E').setOrigin(1, 0.5));
    c.add(addText(sc, 164, -22, i18n('Ваш ник'), 14.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 164, 2, prof.nick || i18n('не задан'), 21, prof.nick ? COLORS.brown : COLORS.brownSoft, { fontStyle: prof.nick ? 'bold' : 'normal' }).setOrigin(0, 0.5));
    // бейдж легенды (v1.31): после потолка уровней ранг растёт без сброса прогресса
    const rank = d.level >= MAX_LEVEL ? legendRankForXp(d.legendXp ?? 0) : 0;
    const legendLine = d.level >= MAX_LEVEL ? `${legendTitle(rank)} · +${Math.round(d.legendXp ?? 0)} опыта` : i18n('Ранг легенды откроется на {0} уровне', [MAX_LEVEL]);
    c.add(addText(sc, 164, 32, legendLine, 13.5, d.level >= MAX_LEVEL ? '#B0791E' : COLORS.brownSoft, { fontStyle: d.level >= MAX_LEVEL ? 'bold' : 'normal' }).setOrigin(0, 0.5));
    c.add(
      new UIButton(sc, {
        x: 350,
        y: 66,
        w: 372,
        h: 40,
        icon: 'icon_friends',
        label: prof.nick ? i18n('Изменить') : i18n('Задать ник'),
        color: prof.nick ? 'cream' : 'pink',
        fontSize: 17,
        radius: 20,
        onClick: () => this.openNickDialog(),
      }),
    );

    addCard(c, sc, 140, 118, 420, 208, { fill: 0xffffff, fillAlpha: 0.9, radius: 24 });
    c.add(addText(sc, 164, 138, i18n('Как это работает'), 15.5, COLORS.brown).setOrigin(0, 0.5));
    c.add(
      addText(
        sc,
        164,
        162,
        i18n('В таблицу попадают ваш лучший результат в каждой игре и выбранный ник. Ник и рекорд видят другие игроки на всех площадках — игра общая.'),
        13.5,
        COLORS.brownSoft,
        { fontStyle: 'normal', wordWrap: { width: 372 }, lineSpacing: 2 },
      ).setOrigin(0, 0),
    );
    c.add(
      new UIButton(sc, {
        x: 350,
        y: 292,
        w: 372,
        h: 40,
        icon: 'icon_replay',
        label: i18n('Обновить'),
        color: 'lavender',
        fontSize: 17,
        radius: 20,
        onClick: () => {
          if (this.loading[game] || this.nickOverlay) return;
          audio.play('click');
          this.failed[game] = false;
          void this.loadLeaders(game);
        },
      }),
    );
  }

  /** Подпись своей строки в таблице: ник + бейдж ранга легенды (после 9 уровня). */
  private selfRowLabel(name: string, level: number, legendXp: number): string {
    const base = i18n('{0} (вы)', [name]);
    if (level < MAX_LEVEL) return base;
    return `★${legendRankForXp(legendXp)} ${base}`;
  }

  /** Локальный рейтинг салонов района (таблица из «Ремонт и гости» → «Гости и рейтинг»). */
  private buildSalonRating(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const d = this.store.data;
    const rows = buildLeaderboard(d.day, d.stats.bestDayCoins, d.level);
    addCard(c, sc, -560, -122, 700, 448, { fill: 0xffffff, fillAlpha: 0.9, radius: 24 });
    c.add(addText(sc, -528, -98, i18n('Лучшие салоны района · неделя'), 18, COLORS.brown).setOrigin(0, 0.5));
    c.add(addText(sc, 114, -98, i18n('виртуальные соперники · счёт — лучшая выручка за день'), 12.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    rows.forEach((r, i) => {
      const y = -70 + i * 40;
      const g = sc.add.graphics();
      drawPanel(g, -536, y - 17, 652, 34, {
        radius: 14,
        fill: r.me ? 0xfff3d0 : 0xfffaf6,
        fillAlpha: r.me ? 0.95 : 0.8,
        border: r.me ? 0xf0c060 : 0xf0d5c6,
        shadow: false,
        highlight: false,
        strokeWidth: 2,
      });
      c.add(g);
      const av = sc.add.graphics();
      av.fillStyle(Phaser.Display.Color.HexStringToColor(r.color).color, 1);
      av.fillCircle(-512, y, 14);
      c.add(av);
      c.add(addText(sc, -512, y, r.name.charAt(0), 14, r.accent).setOrigin(0.5));
      const nm = r.me ? (d.level >= MAX_LEVEL ? `★${legendRankForXp(d.legendXp ?? 0)} ${r.name}` : r.name) : r.name;
      c.add(addText(sc, -488, y - 7, nm, 15.5, r.me ? '#B0791E' : COLORS.brown).setOrigin(0, 0.5));
      c.add(addText(sc, -488, y + 9, r.salon, 11.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      c.add(addText(sc, 100, y, `${r.score}`, 16, r.me ? '#B0791E' : COLORS.brown).setOrigin(1, 0.5));
    });

    addCard(c, sc, 160, -122, 400, 448, { fill: 0xffffff, fillAlpha: 0.9, radius: 24 });
    c.add(addText(sc, 184, -100, i18n('Ваши рекорды'), 16, COLORS.brown).setOrigin(0, 0.5));
    const stats: Array<[string, string]> = [
      [i18n('Лучшая выручка за день'), `${d.stats.bestDayCoins} ${i18n('монет')}`],
      [i18n('Уровень салона'), `${d.level}${d.level >= MAX_LEVEL ? ` · ${legendTitle(legendRankForXp(d.legendXp ?? 0))}` : ''}`],
      [i18n('Репутация салона'), d.reputation.toFixed(1)],
      [i18n('Интерес клиентов'), `${Math.round(d.interest)}/100`],
      [i18n('Обслужено питомцев'), `${d.stats.totalPets}`],
      [i18n('Открыто достижений'), `${ACHIEVEMENTS.filter((a) => storedTier(d, a.id) > 0).length} / ${ACHIEVEMENTS.length}`],
    ];
    // v1.33: сеть салонов — уровень сети и доход филиалов
    stats.push([i18n('Уровень сети'), `${networkLevel(d)}`]);
    stats.push([i18n('Доход филиалов'), `+${branchIncomePerHour(d)} ${i18n('монет/ч')}`]);
    stats.forEach(([label, val], i) => {
      const y = -70 + i * 38;
      c.add(addText(sc, 184, y - 8, label, 13, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
      c.add(addText(sc, 536, y - 8, val, 15.5, COLORS.brown).setOrigin(1, 0.5));
      const g = sc.add.graphics();
      g.lineStyle(1.5, 0xf3e2ea, 1);
      g.lineBetween(184, y + 10, 536, y + 10);
      c.add(g);
    });
    c.add(addText(sc, 184, 268, i18n('Соперники района — виртуальные: их очки детерминированы днём и уровнем, чтобы борьба была честной и интересной.'), 12, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 352 }, lineSpacing: 2 }).setOrigin(0, 0.5));
  }

  /* ======================================================================
   *  «Достижения»: ступени бронза/серебро/золото с прогрессом
   * ==================================================================== */

  private filteredAchievements(): typeof ACHIEVEMENTS {
    if (this.achCategory === 'all') return ACHIEVEMENTS;
    return ACHIEVEMENTS.filter((a) => a.category === this.achCategory);
  }

  private buildAchievements(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const d = this.store.data;
    const totalTiers = ACHIEVEMENTS.reduce((n, a) => n + storedTier(d, a.id), 0);
    c.add(
      addText(sc, 0, -166, i18n('Открыто: {0} из {1} достижений · ступеней: {2} из {3} · новые ступени начисляют монеты автоматически', [ACHIEVEMENTS.filter((a) => storedTier(d, a.id) > 0).length, ACHIEVEMENTS.length, totalTiers, ACHIEVEMENTS.length * 3]), 15, '#7E68C8', {
        fontStyle: 'normal',
      }).setOrigin(0.5),
    );
    // фильтр по категориям (кнопки создаются один раз, выбор меняет только подсветку и сетку)
    const chips: Array<[AchievementCategory | 'all', string]> = [
      ['all', i18n('Все')],
      ...ACH_CATEGORIES.map((k) => [k.id, k.title] as [AchievementCategory, string]),
    ];
    // v1.33: категорий стало 6 («Сеть») — кнопки-фильтры чуть уже, но всё ещё в одну строку
    const cw = chips.length > 6 ? 138 : 150;
    const gap = chips.length > 6 ? 10 : 12;
    const startX = -((cw + gap) * chips.length - gap) / 2 + cw / 2;
    chips.forEach(([id, label], i) => {
      const btn = new UIButton(sc, {
        x: startX + i * (cw + gap),
        y: -130,
        w: cw,
        h: 34,
        label,
        color: 'cream',
        fontSize: chips.length > 6 ? 14 : 15,
        radius: 17,
        onClick: () => {
          if (this.achCategory === id) return;
          audio.play('click');
          this.achCategory = id;
          this.achPage = 0;
          this.updateAchChips();
          this.updateAchGrid();
        },
      });
      this.achChips.push({ id, btn });
      c.add(btn);
    });
    this.achGrid = sc.add.container(0, 0);
    c.add(this.achGrid);
    this.updateAchChips();
    this.updateAchGrid();
  }

  private updateAchChips(): void {
    for (const { id, btn } of this.achChips) btn.setSelected(id === this.achCategory);
  }

  /** Перерисовывает только карточки достижений и переключатель страниц (быстрее полного render). */
  private updateAchGrid(): void {
    const g = this.achGrid;
    if (!g) return;
    g.removeAll(true);
    const list = this.filteredAchievements();
    const pages = Math.max(1, Math.ceil(list.length / ACH_PER_PAGE));
    this.achPage = Math.max(0, Math.min(pages - 1, this.achPage));
    const pageItems = list.slice(this.achPage * ACH_PER_PAGE, this.achPage * ACH_PER_PAGE + ACH_PER_PAGE);
    pageItems.forEach((a, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = -560 + col * 574;
      const y = -100 + row * 186;
      this.drawAchievementCard(g, x, y, 556, 174, a);
    });
    if (pages > 1) {
      g.add(
        new UIButton(this.scene, {
          x: -110,
          y: 300,
          w: 54,
          h: 38,
          icon: 'icon_left',
          color: 'lavender',
          radius: 19,
          onClick: () => {
            if (this.achPage <= 0) return;
            audio.play('click');
            this.achPage -= 1;
            this.updateAchGrid();
          },
        }),
      );
      g.add(addText(this.scene, 0, 300, `${this.achPage + 1} / ${pages}`, 17, COLORS.brown).setOrigin(0.5));
      g.add(
        new UIButton(this.scene, {
          x: 110,
          y: 300,
          w: 54,
          h: 38,
          icon: 'icon_arrow',
          color: 'lavender',
          radius: 19,
          onClick: () => {
            if (this.achPage >= pages - 1) return;
            audio.play('click');
            this.achPage += 1;
            this.updateAchGrid();
          },
        }),
      );
    }
  }

  private drawAchievementCard(c: Phaser.GameObjects.Container, x: number, y: number, w: number, h: number, a: (typeof ACHIEVEMENTS)[number]): void {
    const sc = this.scene;
    const d = this.store.data;
    const value = Math.max(0, Math.round(a.progress(d)));
    const computed = achievementTier(a, value);
    const stored = storedTier(d, a.id);
    const tier = Math.max(computed, stored);
    addCard(c, sc, x, y, w, h, { fill: tier >= 3 ? 0xfff8e6 : 0xffffff, fillAlpha: 0.92, border: tier > 0 ? 0xf0c060 : 0xf0d5c6 });
    const iconBg = sc.add.graphics();
    iconBg.fillStyle(tier > 0 ? 0xfff0c2 : 0xf7ece4, 1);
    iconBg.fillCircle(x + 46, y + 42, 26);
    iconBg.lineStyle(2.5, tier > 0 ? 0xf0a52a : 0xe6d2c4, 1);
    iconBg.strokeCircle(x + 46, y + 42, 26);
    c.add(iconBg);
    c.add(sc.add.image(x + 46, y + 42, a.icon).setDisplaySize(30, 30).setAlpha(tier > 0 ? 1 : 0.6));
    c.add(addText(sc, x + 84, y + 20, a.title, 19, COLORS.brown, { wordWrap: { width: w - 190 } }).setOrigin(0, 0));
    c.add(addText(sc, x + w - 16, y + 24, tier > 0 ? tierName(tier) : i18n('Не открыто'), 14, tierColor(tier), { fontStyle: 'bold' }).setOrigin(1, 0));
    c.add(
      addText(sc, x + 84, y + 46, a.desc, 13, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: w - 104 }, lineSpacing: 1 }).setOrigin(0, 0),
    );
    // три ступени с порогами и наградами
    const pipsY = y + 106;
    for (let i = 0; i < 3; i++) {
      const got = tier > i;
      const px = x + 84 + i * 152;
      const pg = sc.add.graphics();
      drawPanel(pg, px, pipsY - 12, 144, 24, {
        radius: 12,
        fill: got ? (i === 0 ? 0xf3d7bd : i === 1 ? 0xdfe4ef : 0xffe69a) : 0xf7f1ec,
        fillAlpha: 1,
        border: got ? (i === 0 ? 0xc98a55 : i === 1 ? 0x9aa6bf : 0xf0a52a) : 0xe8dbd1,
        shadow: false,
        highlight: false,
        strokeWidth: 2,
      });
      c.add(pg);
      const base = i === 0 ? i18n('Бронза') : i === 1 ? i18n('Серебро') : i18n('Золото');
      c.add(addText(sc, px + 72, pipsY, `${base} · ${a.tiers[i]} · +${a.rewards[i]}`, 11.5, got ? tierColor(i + 1) : COLORS.brownSoft, { fontStyle: got ? 'bold' : 'normal' }).setOrigin(0.5));
    }
    // полоса прогресса до следующего порога
    const nextTarget = tier < 3 ? a.tiers[tier] : a.tiers[2];
    const prevTarget = tier > 0 ? a.tiers[tier - 1] : 0;
    const ratio = tier >= 3 ? 1 : Math.min(1, Math.max(0, (value - prevTarget) / Math.max(1, nextTarget - prevTarget)));
    const barX = x + 84;
    const barW = w - 104;
    const bg = sc.add.graphics();
    bg.fillStyle(0xf3dcd2, 1);
    bg.fillRoundedRect(barX, y + 136, barW, 12, 6);
    if (ratio > 0.01) {
      bg.fillStyle(tier >= 3 ? 0xffc24a : 0xf27fa2, 1);
      bg.fillRoundedRect(barX, y + 136, Math.max(12, barW * ratio), 12, 6);
    }
    c.add(bg);
    const progText =
      tier >= 3
        ? i18n('Золото получено · {0} / {1}', [Math.min(value, a.tiers[2]), a.tiers[2]])
        : i18n('Прогресс: {0} / {1} · до ступени «{2}»: {3}', [Math.min(value, nextTarget), nextTarget, tierName(tier + 1), Math.max(0, nextTarget - value)]);
    c.add(addText(sc, barX, y + 156, progText, 12, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
  }

  /* ======================================================================
   *  «Гости»: каталог посетителей салона и альбом пород
   * ==================================================================== */

  private buildGuests(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const d = this.store.data;
    const known = new Set(d.metClients);
    const metBreeds = new Set(d.metBreeds ?? []);
    c.add(
      addText(sc, 0, -160, i18n('Книга знакомств: {0} клиентов · пород: {1} · новые знакомые приносят +15 монет и приближают достижения', [d.metClients.length, metBreeds.size]), 15, '#7E68C8', {
        fontStyle: 'normal',
      }).setOrigin(0.5),
    );
    const cols = 5;
    const cw = 228;
    const ch = 216;
    const gap = 14;
    const startX = -((cw + gap) * cols - gap) / 2;
    ALL_PET_ORDER.forEach((id, i) => {
      const def = getPetDef(id);
      if (!def) return;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (cw + gap);
      const y = -132 + row * (ch + 12);
      const met = known.has(id);
      addCard(c, sc, x, y, cw, ch, { fill: met ? 0xfff8e6 : 0xffffff, fillAlpha: 0.9, border: met ? 0xf0c060 : 0xf0d5c6 });
      const cx = x + cw / 2;
      const ring = sc.add.graphics();
      ring.fillStyle(met ? 0xfff0c2 : 0xf3ebe5, 1);
      ring.fillCircle(cx, y + 64, 46);
      ring.lineStyle(3, met ? 0xf0a52a : 0xe0cdbf, 1);
      ring.strokeCircle(cx, y + 64, 46);
      c.add(ring);
      const key = avatarKey(id);
      if (this.scene.textures.exists(key)) {
        c.add(sc.add.image(cx, y + 64, key).setDisplaySize(84, 84).setAlpha(met ? 1 : 0.45));
      } else {
        c.add(addText(sc, cx, y + 64, def.name.charAt(0), 30, COLORS.brownSoft).setOrigin(0.5));
      }
      if (def.exotic) {
        c.add(addText(sc, x + cw - 12, y + 16, i18n('Эксклюзив'), 11.5, '#B0791E', { fontStyle: 'bold' }).setOrigin(1, 0));
      }
      c.add(addText(sc, cx, y + 126, def.name, 19, met ? COLORS.brown : COLORS.brownSoft).setOrigin(0.5));
      c.add(addText(sc, cx, y + 150, def.breed, 13.5, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
      const breedMet = metBreeds.has(def.breed);
      c.add(
        addText(sc, cx, y + 178, met ? i18n('В книге знакомств') : i18n('Ещё не встречались'), 13, met ? '#3E9F7C' : COLORS.brownSoft, { fontStyle: met ? 'bold' : 'normal' }).setOrigin(0.5),
      );
      c.add(
        addText(sc, cx, y + 198, i18n('порода: {0}', [breedMet ? i18n('в альбоме') : i18n('ещё нет')]), 12, breedMet ? '#3E9F7C' : COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5),
      );
    });
  }

  /* ======================================================================
   *  «Развитие сети»: горизонт прогресса после потолка
   * ==================================================================== */

  private buildNetwork(c: Phaser.GameObjects.Container): void {
    const sc = this.scene;
    const d = this.store.data;
    const stages = networkHorizon(d);
    const net = networkReadiness(d);
    const lp = legendProgress(d.legendXp ?? 0);
    const atMax = d.level >= MAX_LEVEL;

    // карточка «бесконечный хвост»: ранги легенды
    addCard(c, sc, -560, -108, 1120, 104, { fill: atMax ? 0xfff8e6 : 0xffffff, fillAlpha: 0.92, border: atMax ? 0xf0c060 : 0xf0d5c6 });
    c.add(sc.add.image(-514, -62, 'icon_24').setDisplaySize(48, 48).setAlpha(atMax ? 1 : 0.5));
    c.add(addText(sc, -478, -86, atMax ? legendTitle(lp.rank) : i18n('Ранги легенды · откроются на {0} уровне', [MAX_LEVEL]), 21, COLORS.brown).setOrigin(0, 0.5));
    c.add(
      addText(
        sc,
        -478,
        -58,
        atMax
          ? i18n('Опыт после 9 уровня копит ранги без потолка и сброса: бейдж в лидерах, чаще редкие гости. До следующего ранга: {0} опыта', [lp.need - lp.current])
          : i18n('После 9 уровня опыт не пропадает: он копит ранги легенды — бейдж в лидерах, редкие гости и шаги к сети салонов.'),
        13.5,
        COLORS.brownSoft,
        { fontStyle: 'normal', wordWrap: { width: 900 }, lineSpacing: 2 },
      ).setOrigin(0, 0.5),
    );
    const lbarX = -478;
    const lbarW = 320;
    const lb = sc.add.graphics();
    lb.fillStyle(0xf3dcd2, 1);
    lb.fillRoundedRect(lbarX, -32, lbarW, 12, 6);
    const lratio = atMax ? lp.ratio : Math.min(1, Math.max(0, levelProgress(d.xp).ratio));
    if (lratio > 0.01) {
      lb.fillStyle(atMax ? 0xffc24a : 0xf27fa2, 1);
      lb.fillRoundedRect(lbarX, -32, Math.max(12, lbarW * lratio), 12, 6);
    }
    c.add(lb);
    c.add(addText(sc, lbarX + lbarW + 12, -26, atMax ? `${lp.current} / ${lp.need} опыта` : i18n('Уровень {0} из {1}', [d.level, MAX_LEVEL]), 13, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(addText(sc, 540, -86, i18n('Прогресс сохраняется навсегда — без сброса салона и сотрудников'), 13, '#3E7F68', { fontStyle: 'normal' }).setOrigin(1, 0.5));

    // этапы развития сети (под карточкой легенды, с запасом от её полосы прогресса)
    c.add(addText(sc, -560, 6, i18n('Развитие сети салонов'), 20, COLORS.brown).setOrigin(0, 0.5));
    const netSub =
      branchCount(d) > 0
        ? i18n('филиалов {0} из {1} · уровень сети {2} · доход филиалов +{3}/ч', [branchCount(d), OPENABLE_DISTRICTS.length, networkLevel(d), branchIncomePerHour(d)])
        : i18n('этапы и пороги — прогресс считается по текущему салону');
    c.add(addText(sc, 560, 6, netSub, 13, branchCount(d) > 0 ? '#3E9F7C' : COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    stages.forEach((st, i) => {
      const y = 20 + i * 56;
      addCard(c, sc, -560, y, 1120, 54, { fill: st.done ? 0xfff8e6 : 0xffffff, fillAlpha: 0.92, border: st.done ? 0xf0c060 : 0xf0d5c6, radius: 16 });
      c.add(sc.add.image(-528, y + 27, st.done ? 'icon_check' : 'icon_lock').setDisplaySize(28, 28).setAlpha(st.done ? 1 : 0.6));
      c.add(addText(sc, -500, y + 15, `${i + 1}. ${st.title}`, 17, st.done ? '#B0791E' : COLORS.brown).setOrigin(0, 0.5));
      c.add(addText(sc, -500, y + 37, st.desc, 11.5, COLORS.brownSoft, { fontStyle: 'normal', wordWrap: { width: 650 }, lineSpacing: 1 }).setOrigin(0, 0.5));
      // справа — порог прописью сверху и полоса прогресса с процентом снизу (без наложений)
      c.add(addText(sc, 556, y + 14, st.thresholdText, 12, st.done ? '#3E9F7C' : COLORS.brownSoft, { fontStyle: st.done ? 'bold' : 'normal' }).setOrigin(1, 0.5));
      const bx = 250;
      const bw = 220;
      const bg = sc.add.graphics();
      bg.fillStyle(0xf3dcd2, 1);
      bg.fillRoundedRect(bx, y + 31, bw, 11, 5.5);
      if (st.ratio > 0.01) {
        bg.fillStyle(st.done ? 0xffc24a : 0xf27fa2, 1);
        bg.fillRoundedRect(bx, y + 31, Math.max(12, bw * st.ratio), 11, 5.5);
      }
      c.add(bg);
      c.add(addText(sc, 556, y + 37, st.done ? i18n('Этап пройден') : i18n('Порог: {0}%', [Math.round(st.ratio * 100)]), 11.5, st.done ? '#3E9F7C' : COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(1, 0.5));
    });
    // готовность к сети + «фонд развития сети» (v1.32: реальный сток монет в эндгейме)
    const gy = 248;
    const fund = networkFund(d);
    const fundFull = fund >= NETWORK_FUND_GOAL;
    addCard(c, sc, -560, gy, 1120, 92, { fill: 0xffffff, fillAlpha: 0.9, radius: 16, border: net.ready ? 0xf0c060 : 0xf0d5c6 });
    c.add(addText(sc, -532, gy + 20, net.ready ? i18n('Городская сеть готова к открытию второго района!') : i18n('Готовность к сети: {0}% · ранг легенды {1} / 6 · золотых {2} / 6 · репутация 4.3', [Math.round(net.ratio * 100), net.rank, net.golds]), 14.5, net.ready ? '#3E9F7C' : COLORS.brown, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    const gbx = -532;
    const gbw = 360;
    const gbg = sc.add.graphics();
    gbg.fillStyle(0xf3dcd2, 1);
    gbg.fillRoundedRect(gbx, gy + 34, gbw, 12, 6);
    if (net.ratio > 0.01) {
      gbg.fillStyle(net.ready ? 0xffc24a : 0xf27fa2, 1);
      gbg.fillRoundedRect(gbx, gy + 34, Math.max(12, gbw * net.ratio), 12, 6);
    }
    c.add(gbg);
    c.add(
      addText(sc, -532, gy + 68, i18n('Фонд развития сети: {0} / {1} монет · фонд идёт в оплату филиалов во вкладке «Мои филиалы» (с 9 уровня)', [fund, NETWORK_FUND_GOAL]), 11.5, COLORS.brownSoft, {
        fontStyle: 'normal',
        wordWrap: { width: 640 },
      }).setOrigin(0, 0.5),
    );
    const donate = new UIButton(sc, {
      x: 340,
      y: gy + 46,
      w: 240,
      h: 40,
      icon: fundFull ? 'icon_check' : 'icon_coin',
      label: fundFull ? i18n('Фонд сети собран!') : i18n('Внести {0} монет в фонд', [NETWORK_FUND_STEP]),
      color: fundFull ? 'mint' : 'gold',
      fontSize: 15,
      radius: 20,
      onClick: () => {
        if (fundFull) return;
        if (!this.store.donateNetworkFund(NETWORK_FUND_STEP)) {
          audio.play('error');
          showToast(sc, i18n('Не хватает монет на взнос'), { icon: 'icon_coin', y: 96, duration: 1800 });
          return;
        }
        audio.play('coin');
        this.render();
      },
    });
    if (!fundFull && d.coins < NETWORK_FUND_STEP) donate.setEnabled(false);
    c.add(donate);
  }

  /* ======================================================================
   *  Ввод ника (тот же DOM-диалог, что в «Игровом уголке»)
   * ==================================================================== */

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
        this.nickErrorText?.setText(chk.reason === 'blocked' ? i18n('Ник не подошёл — попробуйте другой') : i18n('Введите ник'));
        try {
          input.focus();
        } catch {
          /* ignore */
        }
        return;
      }
      if (this.nickTaken(chk.value)) {
        this.nickErrorText?.setText(i18n('Этот ник уже занят другим игроком — выберите другой'));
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
      if (this.tab === 'ratings') {
        const g = this.rating === 'tetris' ? 'tetris' : 'match3';
        this.render();
        void this.loadLeaders(g);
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
        onClick: () => this.closeNickDialog(),
      }),
    );
    this.modal.primaryAction = save;
  }

  private closeNickDialog(): void {
    if (this.nickInputEl) {
      this.nickInputEl.remove();
      this.nickInputEl = null;
    }
    if (this.nickOverlay) {
      this.nickOverlay.destroy();
      this.nickOverlay = null;
    }
    this.nickErrorText = null;
    this.modal.primaryAction = null;
  }

  /** Проверка занятости ника (подставляется тестами и переиспользует кэш таблиц). */
  setNickTakenCheck(fn: (nick: string) => boolean): void {
    this.nickTaken = fn;
  }

  /** Занят ли ник другим игроком (по загруженным/закэшированным таблицам обеих игр). */
  private isNickTakenByOther(nick: string): boolean {
    const key = nick.trim().toLowerCase();
    const myId = this.store.data.profile.id;
    for (const g of ['match3', 'tetris'] as LeaderboardGame[]) {
      const rows = this.rows[g] ?? readCachedScores(g);
      if (!rows) continue;
      if (rows.some((r) => r.playerId !== myId && r.name.trim().toLowerCase() === key)) return true;
    }
    return false;
  }
}

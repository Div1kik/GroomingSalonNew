import Phaser from 'phaser';
import { ensureMinigameTextures, ensurePetTexture, ensurePetTextures, salonBackgroundView, addSvgTexture, preloadSalonTextures } from '../art';
import { DAILY_GIFT_REWARDS } from '../data/economy';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import type { PlatformHooks } from '../systems/Storage';
import { applyCamera, isTouchDevice, requestFullscreen, resetOverlay, toggleFullscreen, viewport, type Layout } from '../systems/Viewport';
import { addText, COLORS, drawPanel, FONT, iconButton, ModalHost, showToast, UIButton } from '../ui/widgets';
import { addCloseButton, addModalHeader, openAboutModal, openHowToModal } from '../ui/infoModals';
import { AGE_RATING, COMPANY_NAME, GAME_NAME, LEGAL_SHORT, SUPPORT_URL } from '../company';
import { addSoundControls } from '../ui/soundPanel';
import { APK_DOWNLOAD_URL, APP_VERSION, APP_VERSION_CODE, UPDATE_MANIFEST_URL, type NativeUpdater, type UpdateInfo } from '../version';
import { MinigamesUI } from '../ui/minigames';
import type { AdPlacementId } from '../data/economy';
import { analytics } from '../systems/Analytics';

/** Главное меню: адаптивный фон салона, логотип, кнопки, статистика, питомцы. */
export class MenuScene extends Phaser.Scene {
  private store!: GameStore;
  private hooks!: PlatformHooks;
  private modal!: ModalHost;
  private statLevelText: Phaser.GameObjects.Text | null = null;
  private statDayText: Phaser.GameObjects.Text | null = null;
  private statCoinsText: Phaser.GameObjects.Text | null = null;
  private statStarsText: Phaser.GameObjects.Text | null = null;
  private adBusy = false;
  private returnShown = false;
  private soundBtn!: Phaser.GameObjects.Container;
  private fsBtn!: Phaser.GameObjects.Container;
  private starting = false;
  private built = false;
  /** Найдено ли обновление Android-сборки (APK поверх текущей версии). */
  private updateInfo: UpdateInfo | null = null;
  private updateShown = false;
  private updateBtn: UIButton | null = null;
  /** «Игровой уголок» из главного меню (v1.21). */
  private gamesUI: MinigamesUI | null = null;

  private bgImg: Phaser.GameObjects.Image | null = null;
  private bgKey = '';
  private bgToken = 0;
  private gamePromise: Promise<void> | null = null;

  private logo!: Phaser.GameObjects.Image;
  private logoTitle!: Phaser.GameObjects.Text;
  private logoRibbon!: Phaser.GameObjects.Text;
  private plate!: Phaser.GameObjects.Graphics;
  private statsCard!: Phaser.GameObjects.Container;
  private luna!: Phaser.GameObjects.Image;
  private mia!: Phaser.GameObjects.Image;
  private sparkles: Phaser.GameObjects.Image[] = [];
  private footer!: Phaser.GameObjects.Text;
  private playBtn!: UIButton;
  private howBtn!: UIButton;
  private resetBtn!: UIButton;
  private aboutBtn!: Phaser.GameObjects.Container;
  private vkRow: Phaser.GameObjects.Container | null = null;
  /** Запрашивали ли уже показ баннера площадки в этом заходе в меню. */
  private bannerAsked = false;
  private playPulse: Phaser.Tweens.Tween | null = null;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.store = this.registry.get('store') as GameStore;
    this.hooks = this.registry.get('hooks') as PlatformHooks;
    this.starting = false;
    this.built = false;
    this.returnShown = false;
    this.adBusy = false;
    this.statLevelText = null;
    this.statDayText = null;
    this.statCoinsText = null;
    this.statStarsText = null;
    this.bgImg = null;
    this.bgKey = '';
    this.gamePromise = null;
    this.sparkles = [];
    this.updateInfo = null;
    this.updateShown = false;
    this.updateBtn = null;
    this.gamesUI = null;
    this.modal = new ModalHost(this);
    // меню не панорамирует: «экранная подложка» в исходных координатах
    resetOverlay();
    audio.setScene('menu');
    this.cameras.main.setBackgroundColor('#F6DAD2');
    applyCamera(this.cameras.main);
    this.cameras.main.fadeIn(340, 255, 236, 226);

    this.events.on('layout-changed', (_next: Layout, _prev: Layout) => this.onLayoutChanged());
    this.vkRow = null;
    this.bannerAsked = false;
    this.events.once('shutdown', () => {
      this.gamesUI?.dispose();
      this.gamesUI = null;
      if (this.bgKey && this.textures.exists(this.bgKey)) this.textures.remove(this.bgKey);
      void this.hooks?.hideBanner();
    });

    this.input.keyboard?.on('keydown', (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.code === 'Space') {
        if (this.modal.isOpen) {
          if (this.modal.name === 'confirm' || this.modal.name === 'howto') this.modal.primaryAction?.();
          else this.modal.primaryAction?.();
        } else {
          this.onPrimary();
        }
      } else if (ev.key === 'Escape' && this.modal.isOpen) {
        if (this.modal.name === 'confirm' || this.modal.name === 'sound' || this.modal.name === 'howto' || this.modal.name === 'update' || this.modal.name === 'about' || this.modal.name === 'games') this.modal.close();
      }
    });

    void this.loadAndBuild();
  }

  private async loadAndBuild(): Promise<void> {
    // фоновые текстуры не зависят от питомцев — стартуем параллельно
    void this.refreshBg();
    // меню показывает только happy-кадр: не тратим время на остальные 18 текстур
    await Promise.all([ensurePetTexture(this, 'luna', 'shaggy', 'happy'), ensurePetTexture(this, 'mia', 'shaggy', 'happy')]);
    if (!this.scene.isActive()) return;
    this.buildVisuals();
    this.built = true;
    if (audio.unlocked) audio.startAmbient();
    window.__GS_READY__ = true;
    // Яндекс Игры: сообщаем площадке, что игра готова (LoadingAPI.ready) — меню уже на экране (v1.20)
    this.hooks.gameReady();
    analytics.track('menu_ready', { ms: Math.round(performance.now()) });
    // текстуры салона догружаются в фоне по одной, пока игрок в меню: старт больше не «замерзает».
    // Вслед за ними готовим и текстуры первого клиента дня, чтобы вход в салон был мгновенным.
    window.setTimeout(() => {
      if (!this.sys.isActive()) return;
      void preloadSalonTextures(this).then(() => {
        const first = this.store.currentSchedule()[0];
        if (first) void ensurePetTextures(this, first.petId, 'shaggy');
      });
    }, 120);
    // «якоря возвращения»: пассивный доход помощников и ежедневный подарок
    window.setTimeout(() => {
      if (this.sys.isActive() && !this.starting) this.showReturnModals();
    }, 420);
    // Android-оболочка: проверяем, не вышла ли новая версия (обновление — поверх, без переустановки)
    void this.checkForUpdate();
  }

  /* ------------------------- Обновление Android-сборки ------------------------- */

  private nativeUpdater(): NativeUpdater | null {
    const u = (window as unknown as { GSUpdater?: NativeUpdater }).GSUpdater;
    return u && typeof u.versionCode === 'function' ? u : null;
  }

  /**
   * Сверяет версию установленного APK с манифестом последней сборки.
   * В браузере ничего не делает: веб-версия всегда свежая с сайта.
   */
  async checkForUpdate(): Promise<UpdateInfo | null> {
    const native = this.nativeUpdater();
    if (!native) return null;
    let cur = APP_VERSION_CODE;
    try {
      cur = Number(native.versionCode()) || APP_VERSION_CODE;
    } catch {
      cur = APP_VERSION_CODE;
    }
    try {
      const res = await fetch(`${UPDATE_MANIFEST_URL}?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return null;
      const info = (await res.json()) as UpdateInfo;
      if (!info || typeof info.versionCode !== 'number' || info.versionCode <= cur) return null;
      if (!this.sys.isActive() || this.starting) return null;
      this.updateInfo = info;
      this.refreshUpdateButton();
      // окно обновления показываем, когда закрыты окна возвращения; иначе остаётся кнопка в меню
      window.setTimeout(() => {
        if (this.sys.isActive() && !this.starting && this.updateInfo && !this.modal.isOpen) this.openUpdateModal();
      }, 900);
      return info;
    } catch {
      // нет сети / GitHub недоступен — не мешаем игре
      return null;
    }
  }

  /** Кнопка «Обновить до vX» под кнопками меню (появляется, если найдено обновление). */
  private refreshUpdateButton(): void {
    if (!this.updateInfo) return;
    const label = `Обновить до v${this.updateInfo.versionName ?? ''}`.trim();
    if (!this.updateBtn) {
      this.updateBtn = new UIButton(this, {
        x: 640,
        // ниже кнопки «Игровой уголок» (566) и, во VK, ниже ряда соц. кнопок (612)
        y: this.hooks?.socialAvailable ? 662 : 632,
        w: 300,
        h: 44,
        icon: 'icon_arrow',
        label,
        color: 'gold',
        fontSize: 19,
        radius: 23,
        onClick: () => this.openUpdateModal(),
      });
      this.updateBtn.setDepth(31);
      this.relayout();
    } else {
      this.updateBtn.setLabel(label).setVisible(true);
    }
  }

  private openUpdateModal(): void {
    const info = this.updateInfo;
    if (!info || !this.sys.isActive()) return;
    this.updateShown = true;
    const w = 640;
    const h = 430;
    const notes = info.notes ? String(info.notes) : '';
    this.modal.open({
      name: 'update',
      w,
      h,
      dismissible: true,
      build: (content) => {
        content.add(addText(this, 0, -h / 2 + 50, 'Доступно обновление', 34, COLORS.pinkDeep).setOrigin(0.5));
        content.add(this.add.image(0, -h / 2 + 112, 'icon_gift').setDisplaySize(52, 52));
        content.add(
          addText(
            this,
            0,
            -h / 2 + 162,
            `Вышла версия ${info.versionName ?? info.versionCode} (у вас ${APP_VERSION}).\nОна установится поверх текущей — прогресс и монеты сохранятся!`,
            18,
            COLORS.brown,
            { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 80 }, lineSpacing: 3 },
          ).setOrigin(0.5),
        );
        if (notes) {
          content.add(
            addText(this, 0, -h / 2 + 246, notes, 15, COLORS.brownSoft, { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 100 }, lineSpacing: 2 }).setOrigin(0.5),
          );
        }
        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 116,
          w: 320,
          h: 58,
          icon: 'icon_arrow',
          label: 'Обновить сейчас',
          color: 'pink',
          fontSize: 23,
          onClick: () => this.startUpdate(btn),
        });
        content.add(btn);
        content.add(
          new UIButton(this, {
            x: 0,
            y: h / 2 - 52,
            w: 220,
            h: 46,
            label: 'Позже',
            color: 'cream',
            fontSize: 19,
            onClick: () => this.modal.close(),
          }),
        );
        this.modal.primaryAction = () => this.startUpdate(btn);
      },
    });
  }

  /** Запускает скачивание APK и системную установку поверх текущей версии. */
  private startUpdate(btn: UIButton): void {
    const info = this.updateInfo;
    const native = this.nativeUpdater();
    if (!info || !native) return;
    const url = info.apkUrl || APK_DOWNLOAD_URL;
    audio.play('click');
    btn.setEnabled(false).setLabel('Скачиваем…').setSublabel('Установка откроется автоматически');
    try {
      native.downloadAndInstall(url);
    } catch {
      try {
        native.openUrl?.(url);
      } catch {
        showToast(this, 'Не удалось запустить загрузку — попробуйте позже', { icon: 'icon_warning', y: 96 });
      }
      btn.setEnabled(true).setLabel('Обновить сейчас').setSublabel('');
    }
  }

  /** Перерисовывает цифры в карточке прогресса меню. */
  private refreshStatsCard(): void {
    const s = this.store.data;
    this.statLevelText?.setText(`Уровень ${s.level}`);
    this.statDayText?.setText(`День ${s.day}`);
    this.statCoinsText?.setText(String(s.coins));
    this.statStarsText?.setText(String(s.stars));
  }

  /* ------------------------- Возвращение: офлайн-доход и подарок ------------------------- */

  private showReturnModals(): void {
    if (this.returnShown || this.modal.isOpen) return;
    this.returnShown = true;
    this.continueReturnModals();
  }

  /**
   * Продолжение цепочки стартовых окон: во VK сначала согласие с правилами
   * (требование VK Mini Apps), затем офлайн-доход и ежедневный подарок.
   */
  private continueReturnModals(): void {
    if (this.modal.isOpen) return;
    if (this.hooks.needsConsent && !this.store.data.flags.consentSeen) {
      this.openConsentModal();
      return;
    }
    const off = this.store.pendingOffline();
    if (off && off.coins > 0) {
      this.openOfflineModal();
      return;
    }
    this.maybeOpenDailyGift();
  }

  /** Экран согласия при первом запуске во VK Mini Apps. */
  private openConsentModal(): void {
    const w = 680;
    const h = 540;
    this.modal.open({
      name: 'consent',
      w,
      h,
      dismissible: false,
      build: (content) => {
        addModalHeader(content, this, w, h, 'Добро пожаловать!');
        content.add(addText(this, 0, -h / 2 + 100, GAME_NAME, 21, COLORS.brown).setOrigin(0.5));
        content.add(addText(this, 0, -h / 2 + 128, `Разработчик — ${COMPANY_NAME} · возрастной рейтинг ${AGE_RATING}`, 15, '#7E68C8').setOrigin(0.5));
        const body = `${LEGAL_SHORT.privacy}\n\n${LEGAL_SHORT.ads}\n\n${LEGAL_SHORT.consent}`;
        content.add(
          addText(this, 0, -h / 2 + 154, body, 13.5, COLORS.brownSoft, {
            fontStyle: 'normal',
            align: 'left',
            wordWrap: { width: w - 100 },
            lineSpacing: 2,
          }).setOrigin(0.5, 0),
        );
        const accept = (): void => {
          this.store.data.flags.consentSeen = true;
          this.store.requestSave();
          audio.play('click');
          this.modal.closeSilent();
          this.continueReturnModals();
        };
        content.add(
          new UIButton(this, {
            x: 0,
            y: h / 2 - 114,
            w: 330,
            h: 56,
            icon: 'icon_check',
            label: 'Принять и играть',
            color: 'pink',
            fontSize: 22,
            radius: 28,
            onClick: accept,
          }),
        );
        content.add(
          new UIButton(this, {
            x: 0,
            y: h / 2 - 46,
            w: 330,
            h: 44,
            icon: 'icon_info',
            label: 'Об игре и документах',
            color: 'cream',
            fontSize: 17,
            radius: 22,
            onClick: () => {
              this.modal.closeSilent();
              this.openAbout(true);
            },
          }),
        );
        this.modal.primaryAction = accept;
      },
    });
  }

  private openOfflineModal(): void {
    const off = this.store.pendingOffline();
    if (!off) {
      this.maybeOpenDailyGift();
      return;
    }
    const w = 660;
    const h = 520;
    const staffLvl = this.store.data.upgrades.staff;
    const hoursStr = off.hours >= 1 ? `${off.hours.toFixed(1)} ч` : `${Math.round(off.hours * 60)} мин`;
    const earnLine = staffLvl > 0 ? 'помощница Таня заработала' : 'ночная смена 24/7 принесла';
    this.modal.open({
      name: 'offline',
      w,
      h,
      dismissible: false,
      build: (content) => {
        const title = addText(this, 0, -h / 2 + 52, 'С возвращением!', 36, COLORS.pinkDeep).setOrigin(0.5);
        content.add(title);
        const badge = this.add.graphics();
        badge.fillStyle(0xffe69a, 1);
        badge.fillCircle(0, -h / 2 + 140, 46);
        badge.lineStyle(4, 0xe09a22, 1);
        badge.strokeCircle(0, -h / 2 + 140, 46);
        content.add(badge);
        content.add(this.add.image(0, -h / 2 + 140, 'icon_staff').setDisplaySize(56, 56));

        content.add(
          addText(this, 0, -h / 2 + 216, `Пока вас не было (${hoursStr}), ${earnLine}`, 19, COLORS.brown, {
            fontStyle: 'normal',
            align: 'center',
            wordWrap: { width: w - 90 },
            lineSpacing: 2,
          }).setOrigin(0.5),
        );
        content.add(this.add.image(-58, -h / 2 + 276, 'icon_coin').setDisplaySize(48, 48));
        content.add(addText(this, -24, -h / 2 + 276, `${off.coins} монет`, 40, '#B0791E').setOrigin(0, 0.5));
        content.add(
          addText(
            this,
            0,
            -h / 2 + 320,
            `Ставка ≈ ${Math.round(off.rate)} монет/ч · лимит ${off.capHours} ч${off.capped ? ' (накоплено по максимуму)' : ''}${off.mode247 ? ' · режим 24/7 ×1.25' : ''}`,
            14.5,
            COLORS.brownSoft,
            { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 80 } },
          ).setOrigin(0.5),
        );
        if (staffLvl === 0) {
          content.add(
            addText(this, 0, -h / 2 + 350, 'Нанять помощницу и включить 24/7 — доход будет копиться быстрее!', 14, '#7E68C8', {
              fontStyle: 'normal',
              align: 'center',
              wordWrap: { width: w - 90 },
            }).setOrigin(0.5),
          );
        }

        const claim = (doubled: boolean): void => {
          if (this.adBusy) return;
          const got = this.store.collectOffline(doubled);
          if (got > 0) {
            analytics.track('offline_modal', { doubled: doubled ? 1 : 0, coins: Math.min(99999, got) });
            audio.play('coin');
            showToast(this, `Зачислено +${got} монет!`, { icon: 'icon_coin', color: 'gold', y: 96 });
          }
          this.refreshStatsCard();
          this.modal.closeSilent();
          this.maybeOpenDailyGift();
        };

        const adBtn = new UIButton(this, {
          x: 0,
          y: h / 2 - 122,
          w: 340,
          h: 48,
          icon: 'icon_ad',
          label: `×2 за рекламу: ${off.coins * 2} монет`,
          color: 'gold',
          fontSize: 18,
          radius: 24,
          onClick: () => {
            if (this.adBusy) return;
            this.adBusy = true;
            void this.hooks
              .showRewarded('offline_x2')
              .catch(() => false)
              .then((ok) => {
                this.adBusy = false;
                if (!this.scene.isActive()) return;
                if (ok) {
                  this.store.recordAdView();
                  claim(true);
                } else {
                  showToast(this, 'Реклама сейчас недоступна — попробуйте позже', { icon: 'icon_ad', y: 96 });
                }
              });
          },
        });
        content.add(adBtn);
        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 56,
          w: 300,
          h: 58,
          icon: 'icon_coin',
          label: `Забрать ${off.coins}`,
          color: 'mint',
          fontSize: 23,
          onClick: () => claim(false),
        });
        content.add(btn);
        this.modal.primaryAction = () => claim(false);
      },
    });
  }

  private maybeOpenDailyGift(): void {
    const info = this.store.dailyGift();
    if (!info.available || this.modal.isOpen) return;
    this.openDailyGiftModal();
  }

  private openDailyGiftModal(): void {
    const info = this.store.dailyGift();
    if (!info.available) return;
    const w = 700;
    const h = 420;
    const streakDay = info.streakDay;
    this.modal.open({
      name: 'dailyGift',
      w,
      h,
      dismissible: false,
      build: (content) => {
        const title = addText(this, 0, -h / 2 + 50, 'Ежедневный подарок', 34, COLORS.pinkDeep).setOrigin(0.5);
        content.add(title);
        content.add(this.add.image(0, -h / 2 + 106, 'icon_gift').setDisplaySize(48, 48));
        const sub = addText(
          this,
          0,
          -h / 2 + 144,
          `Серия визитов: ${streakDay}-й день подряд · заходите каждый день, и подарок растёт!`,
          15.5,
          COLORS.brownSoft,
          { fontStyle: 'normal', align: 'center', wordWrap: { width: w - 80 } },
        ).setOrigin(0.5);
        content.add(sub);

        const boxW = 78;
        const gap = 8;
        const startX = -((boxW + gap) * 7 - gap) / 2 + boxW / 2;
        const rowY = -h / 2 + 222;
        for (let i = 0; i < 7; i++) {
          const x = startX + i * (boxW + gap);
          const day = i + 1;
          const active = day === streakDay;
          const done = day < streakDay;
          const g = this.add.graphics();
          drawPanel(g, x - boxW / 2, rowY - 36, boxW, 84, {
            radius: 16,
            fill: active ? 0xfff0c2 : done ? 0xe4f6ee : 0xffffff,
            fillAlpha: 0.95,
            border: active ? 0xf0a52a : done ? 0x7fd3a8 : 0xf0d5c6,
            shadow: active,
            shadowAlpha: 0.2,
            highlight: false,
            strokeWidth: active ? 3 : 2,
          });
          content.add(g);
          content.add(addText(this, x, rowY - 20, `${day}`, 14, active ? '#B0791E' : COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0.5));
          content.add(this.add.image(x, rowY + 4, 'icon_coin').setDisplaySize(day === 7 ? 34 : 28, day === 7 ? 34 : 28));
          content.add(addText(this, x, rowY + 30, `${DAILY_GIFT_REWARDS[i]}`, 15.5, active ? '#B0791E' : COLORS.brown).setOrigin(0.5));
          if (done) {
            content.add(this.add.image(x + boxW / 2 - 14, rowY - 26, 'icon_check').setDisplaySize(18, 18));
          }
          if (active) {
            this.tweens.add({ targets: g, alpha: { from: 1, to: 0.72 }, duration: 620, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
          }
        }

        const claim = (): void => {
          const got = this.store.claimDailyGift();
          if (got > 0) {
            analytics.track('daily_gift', { streak: info.streak });
            audio.play('coin');
            showToast(this, `Ежедневный подарок: +${got} монет!`, { icon: 'icon_gift', color: 'gold', y: 96 });
            this.refreshStatsCard();
          }
          this.modal.closeSilent();
        };
        const btn = new UIButton(this, {
          x: 0,
          y: h / 2 - 62,
          w: 320,
          h: 60,
          icon: 'icon_gift',
          label: `Забрать ${info.reward} монет`,
          color: 'gold',
          fontSize: 23,
          onClick: claim,
        });
        content.add(btn);
        this.modal.primaryAction = claim;
      },
    });
  }

  /* ------------------------- адаптивный фон ------------------------- */

  private async refreshBg(): Promise<void> {
    const token = ++this.bgToken;
    const l = viewport.layout;
    const def = salonBackgroundView({
      theme: 'day',
      decor: this.store.data.upgrades.interior,
      reno: this.store.data.reno,
      style: this.store.data.style,
      view: { left: l.left, top: l.top, right: l.right, bottom: l.bottom },
      px: l.zoom,
    });
    await addSvgTexture(this, def.key, def.svg);
    if (token !== this.bgToken || !this.scene.isActive()) return;
    const oldKey = this.bgKey;
    this.bgKey = def.key;
    if (!this.bgImg) {
      this.bgImg = this.add.image(640, 360, def.key).setDepth(0);
      this.bgImg.setDisplaySize(l.worldW, l.worldH);
      this.tweens.add({ targets: this.bgImg, scaleX: this.bgImg.scaleX * 1.05, scaleY: this.bgImg.scaleY * 1.05, duration: 16000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      this.bgImg.setTexture(def.key);
      this.bgImg.setDisplaySize(l.worldW, l.worldH);
      this.bgImg.setPosition(640, 360);
    }
    if (oldKey && oldKey !== def.key && this.textures.exists(oldKey)) this.textures.remove(oldKey);
  }

  private onLayoutChanged(): void {
    applyCamera(this.cameras.main);
    const l = viewport.layout;
    if (this.bgImg) {
      this.bgImg.setDisplaySize(l.worldW, l.worldH).setPosition(640, 360);
    }
    void this.refreshBg();
    if (this.built) this.relayout();
  }

  /* ------------------------- визуал меню ------------------------- */

  private buildVisuals(): void {
    // тёплый полупрозрачный слой для контраста
    this.add.rectangle(640, 360, 4000, 3000, 0xfff1e6, 0.16).setDepth(1);

    // декоративные питомцы у нижних углов
    this.luna = this.add.image(0, 0, 'pet_luna_shaggy_happy').setOrigin(0.5, 500 / 520).setDisplaySize(520 * 0.8, 520 * 0.8).setDepth(12);
    this.mia = this.add.image(0, 0, 'pet_mia_shaggy_happy').setOrigin(0.5, 500 / 520).setDisplaySize(520 * 0.8, 520 * 0.8).setDepth(12).setFlipX(true);

    // искорки
    this.sparkles = [
      this.add.image(0, 0, 'icon_sparkle').setScale(0.8).setAlpha(0.85).setDepth(13),
      this.add.image(0, 0, 'icon_sparkle').setScale(0.9).setAlpha(0.85).setDepth(13),
      this.add.image(0, 0, 'icon_sparkle').setScale(0.65).setAlpha(0.85).setDepth(13),
      this.add.image(0, 0, 'icon_sparkle').setScale(0.6).setAlpha(0.85).setDepth(13),
    ];
    this.sparkles.forEach((sp, i) => {
      this.tweens.add({ targets: sp, alpha: 0.25, scale: sp.scale * 0.72, angle: 45, duration: 1400 + i * 220, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    // подложка под логотип
    this.plate = this.add.graphics().setDepth(14);
    this.plate.fillStyle(0xfff8f1, 0.74);
    this.plate.fillEllipse(640, 148, 860, 330);
    this.plate.fillStyle(0xffffff, 0.4);
    this.plate.fillEllipse(640, 138, 720, 240);

    // логотип: SVG-графика + надписи шрифтом Nunito (единый вид на всех устройствах)
    this.logo = this.add.image(640, 150, 'logo').setDepth(15);
    this.logo.setDisplaySize(700, 282);
    const logoFullScale = this.logo.scaleX;
    const s = 700 / 820;
    this.logoTitle = this.add
      .text(640, 150, 'Лапки и бантики', {
        fontFamily: FONT,
        fontSize: `${Math.round(82 * s)}px`,
        color: '#FF8FB2',
        fontStyle: '900',
        stroke: '#FFFFFF',
        strokeThickness: 12,
      })
      .setOrigin(0.5)
      .setDepth(16);
    this.logoTitle.setResolution(viewport.textResolution);
    this.logoTitle.setShadow(0, 4, 'rgba(201,84,126,0.45)', 2, true, true);
    this.logoRibbon = this.add
      .text(640, 150, 'ГРУМИНГ-САЛОН', {
        fontFamily: FONT,
        fontSize: `${Math.round(30 * s)}px`,
        color: '#FFFAF7',
        fontStyle: '800',
      })
      .setOrigin(0.5)
      .setDepth(16);
    this.logoRibbon.setLetterSpacing(7);
    this.logoRibbon.setResolution(viewport.textResolution);

    this.logo.setScale(logoFullScale * 0.3).setAlpha(0);
    this.tweens.add({ targets: this.logo, alpha: 1, scale: logoFullScale, duration: 620, ease: 'Back.easeOut' });
    this.tweens.add({ targets: [this.logoTitle, this.logoRibbon], alpha: { from: 0, to: 1 }, duration: 420, delay: 240 });

    // карточка прогресса (якорится к левому верхнему углу видимой области)
    this.statsCard = this.buildStatsCard();

    // кнопки
    const d = this.store.data;
    this.playBtn = new UIButton(this, {
      x: 640,
      y: 392,
      w: 380,
      h: 88,
      icon: 'icon_play',
      label: 'Играть',
      sublabel: `День ${d.day} · уровень ${d.level}`,
      color: 'pink',
      fontSize: 34,
      radius: 30,
      onClick: () => this.startGame(),
    });
    this.playBtn.setDepth(30);

    this.howBtn = new UIButton(this, {
      x: 506,
      y: 486,
      w: 250,
      h: 56,
      icon: 'icon_info',
      label: 'Как играть',
      color: 'cream',
      fontSize: 20,
      onClick: () => {
        audio.unlock();
        audio.startAmbient();
        openHowToModal(this.modal, this, () => undefined);
      },
    });
    this.howBtn.setDepth(30);

    this.resetBtn = new UIButton(this, {
      x: 774,
      y: 486,
      w: 280,
      h: 56,
      icon: 'icon_gear',
      label: 'Сброс прогресса',
      color: 'cream',
      fontSize: 20,
      onClick: () => this.confirmReset(),
    });
    this.resetBtn.setDepth(30);

    // v1.21: «Игровой уголок» доступен сразу из главного меню (те же лапки, рекорды и реклама)
    const gamesBtn = new UIButton(this, {
      x: 640,
      y: 566,
      w: 330,
      h: 52,
      icon: 'icon_games',
      label: 'Игровой уголок',
      color: 'lavender',
      fontSize: 22,
      radius: 26,
      onClick: () => this.openMinigames(),
    });
    gamesBtn.setDepth(30);

    this.soundBtn = iconButton(this, 1236, 44, this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on', () => this.openSoundModal(), { size: 54 });
    this.soundBtn.setDepth(40);
    this.fsBtn = iconButton(this, 1172, 44, 'icon_fullscreen', () => toggleFullscreen(), { size: 54, silent: true });
    this.fsBtn.setDepth(40);
    // «Об игре»: издатель Easy Dopamine Games, версия, рейтинг, конфиденциальность
    this.aboutBtn = iconButton(this, 1108, 44, 'icon_info', () => {
      audio.unlock();
      audio.startAmbient();
      this.openAbout(false);
    }, { size: 54 });
    this.aboutBtn.setDepth(40);

    // подпись компании-разработчика и возрастной рейтинг (v1.14)
    this.footer = addText(this, 640, 704, `${GAME_NAME} · v${APP_VERSION} · © ${COMPANY_NAME} · ${AGE_RATING}`, 14, '#8A6A58', { fontStyle: 'normal' });
    this.footer.setOrigin(0.5).setAlpha(0.8).setDepth(30);

    // соц. механики VK (рекорды, приглашение друзей) — только внутри VK Mini Apps
    this.vkRow = this.buildVkRow();

    this.relayout();
  }

  /**
   * Баннер площадки: показываем один раз в меню, когда закрыты стартовые окна
   * (согласие, подарок, офлайн-доход) и игрок не закрывал баннер сам.
   */
  override update(): void {
    if (!this.built || this.starting || this.bannerAsked || this.modal.isOpen) return;
    if (!this.hooks.canShowBanner || this.hooks.bannerVisible) return;
    this.bannerAsked = true;
    void this.hooks.showBanner();
  }

  /** Ряд кнопок соц. механик VK под основными кнопками меню (только на площадке VK). */
  private buildVkRow(): Phaser.GameObjects.Container | null {
    if (!this.hooks.socialAvailable) return null;
    const c = this.add.container(640, 612).setDepth(30);
    const lb = new UIButton(this, {
      x: -160,
      y: 0,
      w: 170,
      h: 44,
      icon: 'icon_trophy',
      label: 'Рекорды VK',
      color: 'gold',
      fontSize: 15,
      radius: 22,
      onClick: () => {
        audio.unlock();
        void this.hooks.showLeaderboard(Math.max(this.hooks.bestScore, this.store.data.stats.bestDayCoins));
      },
    });
    const inv = new UIButton(this, {
      x: 5,
      y: 0,
      w: 140,
      h: 44,
      icon: 'icon_friends',
      label: 'Друзья',
      color: 'lavender',
      fontSize: 15,
      radius: 22,
      onClick: () => {
        audio.unlock();
        void this.hooks.inviteFriends();
      },
    });
    const shr = new UIButton(this, {
      x: 165,
      y: 0,
      w: 160,
      h: 44,
      icon: 'icon_share',
      label: 'Поделиться',
      color: 'sky',
      fontSize: 15,
      radius: 22,
      onClick: () => {
        audio.unlock();
        void this.hooks.share();
      },
    });
    c.add([lb, inv, shr]);
    return c;
  }

  /** Окно «Об игре» (из меню или с экрана согласия). */
  private openAbout(backToConsent: boolean): void {
    openAboutModal(this.modal, this, {
      onBack: backToConsent ? () => this.openConsentModal() : undefined,
      onSupport: SUPPORT_URL
        ? () => {
            try {
              window.open(SUPPORT_URL, '_blank', 'noopener');
            } catch {
              /* ignore */
            }
          }
        : undefined,
    });
  }

  private buildStatsCard(): Phaser.GameObjects.Container {
    const s = this.store.data;
    const c = this.add.container(0, 0).setDepth(20);
    const g = this.add.graphics();
    drawPanel(g, 0, 0, 356, 76, { radius: 24, fillAlpha: 0.94 });
    c.add(g);
    const badge = this.add.graphics();
    badge.fillStyle(0xd9ccf7, 1);
    badge.fillCircle(40, 38, 25);
    badge.lineStyle(3, 0xa08be4, 1);
    badge.strokeCircle(40, 38, 25);
    badge.fillStyle(0xffffff, 0.4);
    badge.fillEllipse(33, 27, 22, 11);
    c.add(badge);
    c.add(addText(this, 40, 38, String(s.level), 26, '#6A54B0').setOrigin(0.5));
    this.statLevelText = addText(this, 74, 22, `Уровень ${s.level}`, 19, COLORS.brown).setOrigin(0, 0.5);
    c.add(this.statLevelText);
    this.statDayText = addText(this, 74, 47, `День ${s.day}`, 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5);
    c.add(this.statDayText);
    c.add(this.add.image(218, 38, 'icon_coin').setDisplaySize(30, 30));
    this.statCoinsText = addText(this, 238, 38, String(s.coins), 20, '#7A5220').setOrigin(0, 0.5);
    c.add(this.statCoinsText);
    c.add(this.add.image(298, 38, 'icon_star').setDisplaySize(30, 30));
    this.statStarsText = addText(this, 318, 38, String(s.stars), 20, '#7A5220').setOrigin(0, 0.5);
    c.add(this.statStarsText);
    return c;
  }

  /** Расставляет якорные элементы меню под текущую видимую область. */
  private relayout(): void {
    const l = viewport.layout;
    const { left, right, top, bottom } = l;
    const logoY = l.compact ? 360 - 200 : 150;

    // на маленьких экранах кнопки меню крупнее, чтобы по ним было удобно попадать пальцем
    if (l.compact) {
      this.playBtn.setPosition(640, 384).setScale(1.22);
      this.howBtn.setPosition(462, 498).setScale(1.18);
      this.resetBtn.setPosition(818, 498).setScale(1.18);
    } else {
      this.playBtn.setPosition(640, 392).setScale(1);
      this.howBtn.setPosition(506, 486).setScale(1);
      this.resetBtn.setPosition(774, 486).setScale(1);
    }
    this.playPulse?.stop();
    this.playPulse = this.tweens.add({
      targets: this.playBtn,
      scale: this.playBtn.scaleX * 1.035,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      delay: 800,
    });
    this.plate.clear();
    this.plate.fillStyle(0xfff8f1, 0.74);
    this.plate.fillEllipse(640, logoY, 860, 330);
    this.plate.fillStyle(0xffffff, 0.4);
    this.plate.fillEllipse(640, logoY - 8, 720, 240);
    this.logo.setPosition(640, logoY);
    this.logoTitle.setPosition(640, logoY - 13);
    this.logoRibbon.setPosition(640, logoY + 78);

    if (this.updateBtn) {
      this.updateBtn.setPosition(640, l.compact ? 584 : 566).setScale(l.compact ? 1.08 : 1);
      this.updateBtn.setDepth(31);
    }
    this.statsCard.setPosition(left + 22, top + 22);
    this.soundBtn.setPosition(right - 44, top + 44);
    this.fsBtn.setPosition(right - 108, top + 44);
    this.aboutBtn.setPosition(right - 172, top + 44);
    this.vkRow?.setPosition(640, l.compact ? 638 : 620);
    this.footer.setPosition(640, bottom - 14);

    this.luna.setPosition(left + 176, bottom + 30);
    this.mia.setPosition(right - 172, bottom + 24);
    const sx = [left + 90, right - 100, right - 270, left + 260];
    const sy = [top + 170, top + 210, top + 110, top + 100];
    this.sparkles.forEach((sp, i) => sp.setPosition(sx[i], sy[i]));
  }

  private onPrimary(): void {
    if (this.modal.isOpen) {
      this.modal.primaryAction?.();
      return;
    }
    this.startGame();
  }

  private refreshSoundIcon(): void {
    const img = this.soundBtn.list.find((o) => o instanceof Phaser.GameObjects.Image) as Phaser.GameObjects.Image | undefined;
    img?.setTexture(this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on');
  }

  /** Окно настроек звука из главного меню: ползунки громкости и mute. */
  private openSoundModal(): void {
    audio.unlock();
    audio.startAmbient();
    const w = 560;
    const h = 430;
    this.modal.open({
      name: 'sound',
      w,
      h,
      dismissible: true,
      build: (content) => {
        addModalHeader(content, this, w, h, 'Звук');
        addCloseButton(content, this, w, h, () => this.modal.close());
        const ctl = addSoundControls(this, this.store, { y: -48, onMute: () => this.refreshSoundIcon() });
        content.add(ctl.root);
        content.add(
          new UIButton(this, {
            x: 0,
            y: h / 2 - 56,
            w: 230,
            h: 54,
            label: 'Готово',
            color: 'pink',
            fontSize: 24,
            onClick: () => this.modal.close(),
          }),
        );
        this.modal.primaryAction = () => this.modal.close();
      },
    });
  }

  private confirmReset(): void {
    const w = 580;
    const h = 320;
    this.modal.open({
      name: 'confirm',
      w,
      h,
      dismissible: true,
      build: (content) => {
        const t = addText(this, 0, -84, 'Сбросить весь прогресс?', 30, COLORS.pinkDeep);
        t.setOrigin(0.5);
        content.add(t);
        const d = addText(this, 0, -22, 'Монеты, уровень салона, улучшения, задания и помощница будут удалены безвозвратно.', 18, COLORS.brownSoft, {
          fontStyle: 'normal',
          align: 'center',
          wordWrap: { width: w - 100 },
          lineSpacing: 3,
        });
        d.setOrigin(0.5);
        content.add(d);
        content.add(
          new UIButton(this, {
            x: -118,
            y: 86,
            w: 210,
            h: 60,
            label: 'Отмена',
            color: 'mint',
            fontSize: 24,
            onClick: () => this.modal.close(),
          }),
        );
        content.add(
          new UIButton(this, {
            x: 118,
            y: 86,
            w: 210,
            h: 60,
            label: 'Сбросить',
            color: 'danger',
            fontSize: 24,
            onClick: () => {
              this.store.resetAll();
              void this.store.saveNow();
              this.modal.closeSilent();
              this.scene.restart();
            },
          }),
        );
        this.modal.primaryAction = () => this.modal.close();
      },
    });
  }

  /** «Игровой уголок» из главного меню (v1.21): лапки, рекорды и реклама — как в салоне. */
  private openMinigames(): void {
    if (this.starting || !this.built || this.modal.isOpen) return;
    analytics.track('minigames_open', { menu: 1 });
    audio.unlock();
    audio.startAmbient();
    audio.play('click');
    void ensureMinigameTextures(this).then(() => {
      if (!this.sys.isActive() || this.starting || this.modal.isOpen) return;
      const ui = new MinigamesUI(this, this.modal, this.store, {
        onCoins: () => this.refreshStatsCard(),
        onClosed: () => {
          if (this.gamesUI === ui) this.gamesUI = null;
        },
        watchAd: (placement) => this.hooks.showRewarded(placement as AdPlacementId),
        showInterstitial: () => this.hooks.showInterstitial(),
      });
      this.gamesUI = ui;
      ui.open();
    });
  }

  private startGame(): void {
    if (this.starting || !this.built) return;
    this.starting = true;
    // баннер площадки — только в меню, перед входом в салон прячем
    void this.hooks.hideBanner();
    // на телефоне сразу разворачиваем игру на весь экран (в пределах жеста пользователя)
    if (isTouchDevice()) requestFullscreen();
    audio.unlock();
    audio.startAmbient();
    audio.play('click');
    // фоновые текстуры салона обычно уже готовы; если нет — дожидаемся их, не гася меню
    void preloadSalonTextures(this).then(() => {
      if (!this.sys.isActive() || !this.starting) return;
      this.cameras.main.fadeOut(260, 255, 236, 226);
      this.time.delayedCall(270, () => this.scene.start('Salon'));
    });
  }
}

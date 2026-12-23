import Phaser from 'phaser';
import { ensurePetTexture, salonBackgroundView, addSvgTexture } from '../art';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import { applyCamera, isTouchDevice, requestFullscreen, toggleFullscreen, viewport, type Layout } from '../systems/Viewport';
import { addText, COLORS, drawPanel, FONT, iconButton, ModalHost, UIButton } from '../ui/widgets';
import { addCloseButton, addModalHeader, openHowToModal } from '../ui/infoModals';
import { addSoundControls } from '../ui/soundPanel';

/** Главное меню: адаптивный фон салона, логотип, кнопки, статистика, питомцы. */
export class MenuScene extends Phaser.Scene {
  private store!: GameStore;
  private modal!: ModalHost;
  private soundBtn!: Phaser.GameObjects.Container;
  private fsBtn!: Phaser.GameObjects.Container;
  private starting = false;
  private built = false;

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
  private playPulse: Phaser.Tweens.Tween | null = null;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.store = this.registry.get('store') as GameStore;
    this.starting = false;
    this.built = false;
    this.bgImg = null;
    this.bgKey = '';
    this.gamePromise = null;
    this.sparkles = [];
    this.modal = new ModalHost(this);
    audio.setScene('menu');
    this.cameras.main.setBackgroundColor('#F6DAD2');
    applyCamera(this.cameras.main);
    this.cameras.main.fadeIn(340, 255, 236, 226);

    this.events.on('layout-changed', (_next: Layout, _prev: Layout) => this.onLayoutChanged());
    this.events.once('shutdown', () => {
      if (this.bgKey && this.textures.exists(this.bgKey)) this.textures.remove(this.bgKey);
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
        if (this.modal.name === 'confirm' || this.modal.name === 'sound' || this.modal.name === 'howto') this.modal.close();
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

    this.soundBtn = iconButton(this, 1236, 44, this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on', () => this.openSoundModal(), { size: 54 });
    this.soundBtn.setDepth(40);
    this.fsBtn = iconButton(this, 1172, 44, 'icon_fullscreen', () => toggleFullscreen(), { size: 54, silent: true });
    this.fsBtn.setDepth(40);

    this.footer = addText(this, 640, 704, 'Груминг-салон «Лапки и бантики» · v1.1 · уютная 2D-игра', 14, '#8A6A58', { fontStyle: 'normal' });
    this.footer.setOrigin(0.5).setAlpha(0.78).setDepth(30);

    this.relayout();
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
    c.add(addText(this, 74, 22, `Уровень ${s.level}`, 19, COLORS.brown).setOrigin(0, 0.5));
    c.add(addText(this, 74, 47, `День ${s.day}`, 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    c.add(this.add.image(218, 38, 'icon_coin').setDisplaySize(30, 30));
    c.add(addText(this, 238, 38, String(s.coins), 20, '#7A5220').setOrigin(0, 0.5));
    c.add(this.add.image(298, 38, 'icon_star').setDisplaySize(30, 30));
    c.add(addText(this, 318, 38, String(s.stars), 20, '#7A5220').setOrigin(0, 0.5));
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

    this.statsCard.setPosition(left + 22, top + 22);
    this.soundBtn.setPosition(right - 44, top + 44);
    this.fsBtn.setPosition(right - 108, top + 44);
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

  private startGame(): void {
    if (this.starting || !this.built) return;
    this.starting = true;
    // на телефоне сразу разворачиваем игру на весь экран (в пределах жеста пользователя)
    if (isTouchDevice()) requestFullscreen();
    audio.unlock();
    audio.startAmbient();
    audio.play('click');
    this.cameras.main.fadeOut(260, 255, 236, 226);
    this.time.delayedCall(270, () => this.scene.start('Salon'));
  }
}

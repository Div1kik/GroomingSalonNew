import Phaser from 'phaser';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import { addText, COLORS, drawPanel, iconButton, ModalHost, UIButton } from '../ui/widgets';
import { openHowToModal } from '../ui/infoModals';

/** Главное меню: логотип, кнопки, краткая статистика, зовущие питомцы. */
export class MenuScene extends Phaser.Scene {
  private store!: GameStore;
  private modal!: ModalHost;
  private soundBtn!: Phaser.GameObjects.Container;
  private starting = false;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.store = this.registry.get('store') as GameStore;
    this.starting = false;
    this.modal = new ModalHost(this);
    const s = this.store.data;

    // фон салона с медленным «дыханием» камеры
    const bg = this.add.image(640, 360, 'bg_day').setDepth(0);
    this.tweens.add({ targets: bg, scale: 1.06, duration: 16000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.rectangle(640, 360, 1280, 720, 0xfff1e6, 0.16).setDepth(1);

    // декоративные питомцы по краям
    const luna = this.add.image(176, 716, 'pet_luna_shaggy_happy').setOrigin(0.5, 500 / 520).setScale(0.8).setDepth(12);
    const mia = this.add.image(1108, 720, 'pet_mia_shaggy_happy').setOrigin(0.5, 500 / 520).setScale(0.8).setDepth(12).setFlipX(true);
    this.tweens.add({ targets: luna, y: 704, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: mia, y: 708, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 300 });
    // и немного искорок
    [
      [90, 150, 0.8],
      [1180, 190, 0.9],
      [1010, 90, 0.65],
      [260, 80, 0.6],
    ].forEach(([x, y, sc], i) => {
      const sp = this.add.image(x, y, 'icon_sparkle').setScale(sc).setAlpha(0.85).setDepth(13);
      this.tweens.add({ targets: sp, alpha: 0.25, scale: sc * 0.7, angle: 45, duration: 1400 + i * 220, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    });

    // мягкая подложка, чтобы логотип читался на фоне салона
    const plate = this.add.graphics().setDepth(14);
    plate.fillStyle(0xfff8f1, 0.72);
    plate.fillEllipse(640, 148, 860, 330);
    plate.fillStyle(0xffffff, 0.4);
    plate.fillEllipse(640, 138, 720, 240);

    // логотип
    const logo = this.add.image(640, 150, 'logo').setDisplaySize(700, 282).setDepth(15);
    logo.setScale(0.3);
    this.tweens.add({ targets: logo, displayWidth: 700, displayHeight: 282, duration: 650, ease: 'Back.easeOut' });
    this.tweens.add({ targets: logo, y: 144, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 700 });

    // карточка прогресса
    const stats = this.add.container(0, 0).setDepth(20);
    const sg = this.add.graphics();
    drawPanel(sg, 22, 22, 356, 76, { radius: 24, fillAlpha: 0.94 });
    stats.add(sg);
    const badge = this.add.graphics();
    badge.fillStyle(0xd9ccf7, 1);
    badge.fillCircle(62, 60, 25);
    badge.lineStyle(3, 0xa08be4, 1);
    badge.strokeCircle(62, 60, 25);
    badge.fillStyle(0xffffff, 0.4);
    badge.fillEllipse(55, 49, 22, 11);
    stats.add(badge);
    stats.add(addText(this, 62, 60, String(s.level), 26, '#6A54B0').setOrigin(0.5));
    stats.add(addText(this, 96, 44, `Уровень ${s.level}`, 19, COLORS.brown).setOrigin(0, 0.5));
    stats.add(addText(this, 96, 69, `День ${s.day}`, 15, COLORS.brownSoft, { fontStyle: 'normal' }).setOrigin(0, 0.5));
    const coin = this.add.image(240, 60, 'icon_coin').setDisplaySize(30, 30);
    stats.add(coin);
    stats.add(addText(this, 260, 60, String(s.coins), 20, '#7A5220').setOrigin(0, 0.5));
    const star = this.add.image(320, 60, 'icon_star').setDisplaySize(30, 30);
    stats.add(star);
    stats.add(addText(this, 340, 60, String(s.stars), 20, '#7A5220').setOrigin(0, 0.5));

    // кнопки
    const playBtn = new UIButton(this, {
      x: 640,
      y: 392,
      w: 380,
      h: 88,
      icon: 'icon_play',
      label: 'Играть',
      sublabel: `День ${s.day} · уровень ${s.level}`,
      color: 'pink',
      fontSize: 34,
      radius: 30,
      onClick: () => this.startGame(),
    });
    playBtn.setDepth(30);
    this.tweens.add({ targets: playBtn, scale: 1.035, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: 800 });

    const howBtn = new UIButton(this, {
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
    howBtn.setDepth(30);

    const resetBtn = new UIButton(this, {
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
    resetBtn.setDepth(30);

    // звук
    this.soundBtn = iconButton(this, 1236, 44, this.store.data.muted ? 'icon_sound_off' : 'icon_sound_on', () => this.toggleSound(), { size: 54 });
    this.soundBtn.setDepth(40);

    const footer = addText(this, 640, 704, 'Груминг-салон «Лапки и бантики» · v1.0 · уютная 2D-игра', 14, '#8A6A58', { fontStyle: 'normal' });
    footer.setOrigin(0.5).setAlpha(0.75).setDepth(30);

    // клавиатура
    this.input.keyboard?.on('keydown-ENTER', () => this.onPrimary());
    this.input.keyboard?.on('keydown-SPACE', () => this.onPrimary());

    // плавное появление
    this.cameras.main.fadeIn(320, 255, 236, 226);

    if (audio.unlocked) audio.startAmbient();
    window.__GS_READY__ = true;
  }

  private onPrimary(): void {
    if (this.modal.isOpen) {
      this.modal.primaryAction?.();
      return;
    }
    this.startGame();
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
    const pos = this.soundBtn;
    pos.removeAll(true);
    const fresh = iconButton(this, pos.x, pos.y, muted ? 'icon_sound_off' : 'icon_sound_on', () => this.toggleSound(), { size: 54 });
    fresh.setDepth(40);
    this.soundBtn.destroy();
    this.soundBtn = fresh;
  }

  private confirmReset(): void {
    const w = 580;
    const h = 320;
    this.modal.open({
      name: 'confirm',
      w,
      h,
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
        const cancel = new UIButton(this, {
          x: -118,
          y: 86,
          w: 210,
          h: 60,
          label: 'Отмена',
          color: 'mint',
          fontSize: 24,
          onClick: () => this.modal.close(),
        });
        content.add(cancel);
        const ok = new UIButton(this, {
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
        });
        content.add(ok);
        this.modal.primaryAction = () => this.modal.close();
      },
    });
  }

  private startGame(): void {
    if (this.starting) return;
    this.starting = true;
    audio.unlock();
    audio.startAmbient();
    audio.play('click');
    this.cameras.main.fadeOut(260, 255, 236, 226);
    this.time.delayedCall(270, () => this.scene.start('Salon'));
  }
}

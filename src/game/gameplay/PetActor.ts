import Phaser from 'phaser';
import { petKey } from '../art';
import type { PetId, Expression, FurState } from '../types';

export const PET_SCALE = 0.62;
const FEET_LOCAL = 500;

export interface Overlays {
  dirt?: number;
  wet?: number;
  foam?: number;
}

/** Питомец на «сцене»: текстуры состояний, наложения (грязь/мокрость/пена), эмоции, дрожь. */
export class PetActor {
  readonly root: Phaser.GameObjects.Container;
  private inner: Phaser.GameObjects.Container;
  private sprite: Phaser.GameObjects.Image;
  private dirtImg: Phaser.GameObjects.Image;
  private wetImg: Phaser.GameObjects.Image;
  private foamImg: Phaser.GameObjects.Image;

  private petId: PetId;
  private fur: FurState = 'shaggy';
  private expr: Expression = 'normal';
  private happyFlash = 0;
  private shiverTween: Phaser.Tweens.Tween | null = null;
  private idleTween: Phaser.Tweens.Tween;
  private visibleY = 0;

  constructor(
    private scene: Phaser.Scene,
    x: number,
    y: number,
    petId: PetId,
    depth = 300,
  ) {
    this.petId = petId;
    this.root = scene.add.container(x, y).setDepth(depth);
    this.inner = scene.add.container(0, 0);
    this.root.add(this.inner);

    const originY = FEET_LOCAL / 520;
    this.sprite = scene.add.image(0, 0, petKey(petId, this.fur, this.expr)).setOrigin(0.5, originY);
    this.wetImg = scene.add.image(0, 0, 'ov_wet').setOrigin(0.5, originY).setAlpha(0);
    this.dirtImg = scene.add.image(0, 0, 'ov_dirt').setOrigin(0.5, originY).setAlpha(1);
    this.foamImg = scene.add.image(0, 0, 'ov_foam').setOrigin(0.5, originY).setAlpha(0);
    this.inner.add([this.sprite, this.wetImg, this.dirtImg, this.foamImg]);
    this.root.setScale(PET_SCALE);

    // лёгкое «дыхание» питомца
    this.idleTween = scene.tweens.add({
      targets: this.inner,
      scaleY: 1.022,
      scaleX: 0.992,
      duration: 1250,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  get x(): number {
    return this.root.x;
  }
  get y(): number {
    return this.root.y;
  }

  get currentExpression(): Expression {
    return this.happyFlash > 0 ? 'happy' : this.expr;
  }

  setPet(petId: PetId): void {
    this.petId = petId;
    this.fur = 'shaggy';
    this.expr = 'normal';
    this.happyFlash = 0;
    this.stopShiver();
    this.sprite.setTexture(petKey(petId, this.fur, this.expr));
    this.dirtImg.setAlpha(1);
    this.wetImg.setAlpha(0);
    this.foamImg.setAlpha(0);
    this.root.setVisible(true);
  }

  setVisible(v: boolean): void {
    this.root.setVisible(v);
  }

  setFur(fur: FurState, pop = true): void {
    if (this.fur === fur) return;
    this.fur = fur;
    this.refreshTexture();
    if (pop) this.squash();
  }

  setExpression(expr: Expression): void {
    if (this.expr === expr) return;
    const prev = this.expr;
    this.expr = expr;
    if (this.happyFlash <= 0) {
      this.refreshTexture();
      if (prev === 'scared' && expr !== 'scared') this.squash(1.04);
    }
    if (expr === 'scared' || expr === 'worried') this.startShiver(expr === 'scared' ? 2.6 : 1.4);
    else this.stopShiver();
  }

  /** Временно показать радостную мордочку (при поглаживании). */
  flashHappy(sec = 1.1): void {
    this.happyFlash = Math.max(this.happyFlash, sec);
    this.refreshTexture();
    this.stopShiver();
  }

  update(dt: number): void {
    if (this.happyFlash > 0) {
      this.happyFlash -= dt;
      if (this.happyFlash <= 0) {
        this.happyFlash = 0;
        this.refreshTexture();
        if (this.expr === 'scared' || this.expr === 'worried') {
          this.startShiver(this.expr === 'scared' ? 2.6 : 1.4);
        }
      }
    }
  }

  setOverlays(o: Overlays, animate = true): void {
    const apply = (img: Phaser.GameObjects.Image, target: number) => {
      const t = Phaser.Math.Clamp(target, 0, 1);
      if (animate && Math.abs(img.alpha - t) > 0.005) {
        this.scene.tweens.add({ targets: img, alpha: t, duration: 180 });
      } else {
        img.setAlpha(t);
      }
    };
    if (o.dirt !== undefined) apply(this.dirtImg, o.dirt);
    if (o.wet !== undefined) apply(this.wetImg, o.wet);
    if (o.foam !== undefined) apply(this.foamImg, o.foam);
  }

  private refreshTexture(): void {
    this.sprite.setTexture(petKey(this.petId, this.fur, this.currentExpression));
  }

  private squash(scale = 0.94): void {
    this.scene.tweens.add({
      targets: this.inner,
      scaleX: scale,
      scaleY: scale,
      duration: 110,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  private startShiver(intensity: number): void {
    this.stopShiver();
    const baseX = 0;
    this.shiverTween = this.scene.tweens.add({
      targets: this.inner,
      x: { from: baseX - intensity, to: baseX + intensity },
      duration: 65,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private stopShiver(): void {
    if (this.shiverTween) {
      this.shiverTween.stop();
      this.shiverTween = null;
    }
    this.inner.x = 0;
  }

  /** Плавно перейти в точку (координаты «ног»). */
  moveTo(x: number, y: number, duration = 420, ease = 'Back.easeOut', onComplete?: () => void): void {
    this.stopShiver();
    this.scene.tweens.add({
      targets: this.root,
      x,
      y,
      duration,
      ease,
      onComplete: () => {
        this.visibleY = y;
        onComplete?.();
      },
    });
  }

  /** Радостный подскок. */
  hop(height = 34, duration = 260): void {
    const startY = this.root.y;
    this.scene.tweens.add({
      targets: this.root,
      y: startY - height,
      duration,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.root.y = this.visibleY || startY;
      },
    });
    this.squash(1.05);
  }

  setDepth(depth: number): void {
    this.root.setDepth(depth);
  }

  setScale(scale: number): void {
    this.scene.tweens.add({ targets: this.root, scale, duration: 220, ease: 'Back.easeOut' });
  }

  destroy(): void {
    this.stopShiver();
    this.idleTween.stop();
    this.root.destroy();
  }
}

import Phaser from 'phaser';
import { petKey, petBlinkKey, petDirtKey, PET_DESIGN_SIZE } from '../art';
import type { PetId, Expression, FurState } from '../types';

export const PET_SCALE = 0.62;
const FEET_LOCAL = 500;

export interface Overlays {
  dirt?: number;
  wet?: number;
  foam?: number;
  /** v1.34: коготки на лапках (1 — не подстрижены, 0 — после процедуры). */
  claws?: number;
  /** v1.34: глянец ухоженной шерсти (после уходового средства и сушки). */
  gloss?: number;
}

/** Питомец на «сцене»: текстуры состояний, наложения (грязь/мокрость/пена), эмоции, дрожь. */
export class PetActor {
  readonly root: Phaser.GameObjects.Container;
  private inner: Phaser.GameObjects.Container;
  private sprite: Phaser.GameObjects.Image;
  private dirtImg: Phaser.GameObjects.Image;
  private wetImg: Phaser.GameObjects.Image;
  private foamImg: Phaser.GameObjects.Image;
  /** v1.34: коготки (до этапа «Коготки») и глянец ухоженной шерсти (после ухода/сушки). */
  private clawsImg: Phaser.GameObjects.Image;
  private glossImg: Phaser.GameObjects.Image;
  /** «Надетое» украшение (бантик, ленточка…) — рисуется поверх шёрстки. */
  private accImg: Phaser.GameObjects.Image;
  /**
   * Целевые прозрачности наложений. Сглаживаем их в update() покадрово,
   * а не твинами: во время мытья/сушки значения меняются каждый кадр, и
   * раньше на каждый кадр создавался новый твин (сотни твинов → фризы).
   */
  private overlayTarget = { dirt: 1, wet: 0, foam: 0, claws: 1, gloss: 0 };

  private petId: PetId;
  private fur: FurState = 'shaggy';
  private expr: Expression = 'normal';
  private happyFlash = 0;
  private shiverTween: Phaser.Tweens.Tween | null = null;
  private idleTween: Phaser.Tweens.Tween;
  private swayTween: Phaser.Tweens.Tween;
  private visibleY = 0;
  private blinkTimer = 1.6 + Math.random() * 2.4;
  private blinkT = 0;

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
    // текстуры питомцев генерируются в 1.25× (650 px) — нормализуем к дизайновым 520
    const DS = PET_DESIGN_SIZE;
    const firstKey = petKey(petId, this.fur, this.expr);
    this.sprite = scene.add.image(0, 0, scene.textures.exists(firstKey) ? firstKey : '__WHITE').setOrigin(0.5, originY).setDisplaySize(DS, DS);
    // v1.34: коготки и глянец — новые наложения состояния (текстуры из buildSalonCoreDefs)
    const hasClaws = scene.textures.exists('ov_claws');
    const hasGloss = scene.textures.exists('ov_gloss');
    this.clawsImg = scene.add.image(0, 0, hasClaws ? 'ov_claws' : '__WHITE').setOrigin(0.5, originY).setDisplaySize(DS, DS).setAlpha(hasClaws ? 1 : 0);
    this.glossImg = scene.add.image(0, 0, hasGloss ? 'ov_gloss' : '__WHITE').setOrigin(0.5, originY).setDisplaySize(DS, DS).setAlpha(0);
    this.wetImg = scene.add.image(0, 0, 'ov_wet').setOrigin(0.5, originY).setDisplaySize(DS, DS).setAlpha(0);
    this.dirtImg = scene.add.image(0, 0, 'ov_dirt').setOrigin(0.5, originY).setDisplaySize(DS, DS).setAlpha(1);
    this.foamImg = scene.add.image(0, 0, 'ov_foam').setOrigin(0.5, originY).setDisplaySize(DS, DS).setAlpha(0);
    this.accImg = scene.add.image(0, 0, '__WHITE').setOrigin(0.5, originY).setDisplaySize(DS, DS).setVisible(false);
    this.inner.add([this.sprite, this.clawsImg, this.glossImg, this.wetImg, this.dirtImg, this.foamImg, this.accImg]);
    this.root.setScale(PET_SCALE);
    this.refreshDirtTexture();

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
    // едва заметное покачивание — питомец «живой», а не статуя
    this.swayTween = scene.tweens.add({
      targets: this.inner,
      rotation: { from: -0.016, to: 0.016 },
      duration: 1900,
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

  /** Отцепляет спрайт от текущих текстур, чтобы их можно было безопасно выгрузить из памяти. */
  prepareSwitch(): void {
    this.sprite.setTexture('__WHITE');
    this.sprite.setDisplaySize(PET_DESIGN_SIZE, PET_DESIGN_SIZE);
  }

  setPet(petId: PetId): void {
    this.petId = petId;
    this.fur = 'shaggy';
    this.expr = 'normal';
    this.happyFlash = 0;
    this.blinkT = 0;
    this.blinkTimer = 1.6 + Math.random() * 2.4;
    this.stopShiver();
    this.setSpriteTexture(petKey(petId, this.fur, this.expr));
    this.refreshDirtTexture();
    this.overlayTarget = { dirt: 1, wet: 0, foam: 0, claws: 1, gloss: 0 };
    this.dirtImg.setAlpha(1);
    this.wetImg.setAlpha(0);
    this.foamImg.setAlpha(0);
    this.clawsImg.setAlpha(this.clawsImg.texture.key === 'ov_claws' ? 1 : 0);
    this.glossImg.setAlpha(0);
    this.setAccessory(null);
    this.root.setVisible(true);
  }

  /** Надеть украшение (id товара из лавки) или снять его (null). */
  setAccessory(id: string | null): void {
    const key = id ? `wear_${id}` : '';
    if (id && key && this.scene.textures.exists(key)) {
      this.accImg.setTexture(key).setDisplaySize(PET_DESIGN_SIZE, PET_DESIGN_SIZE).setVisible(true).setAlpha(1);
    } else {
      this.accImg.setVisible(false);
    }
  }

  setVisible(v: boolean): void {
    this.root.setVisible(v);
  }

  setFur(fur: FurState, pop = true): void {
    if (this.fur === fur) return;
    this.fur = fur;
    this.refreshTexture();
    // маска пыли обрезана по силуэту конкретной шерсти (v1.26) — меняем вместе с шерстью
    this.refreshDirtTexture();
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
    // плавное приближение наложений (грязь/мокрость/пена) к целевой прозрачности — без твинов
    const k = 1 - Math.exp(-dt / 0.09);
    const step = (img: Phaser.GameObjects.Image, target: number): void => {
      const cur = img.alpha;
      if (Math.abs(target - cur) < 0.004) {
        if (cur !== target) img.setAlpha(target);
        return;
      }
      img.setAlpha(cur + (target - cur) * k);
    };
    step(this.dirtImg, this.overlayTarget.dirt);
    step(this.wetImg, this.overlayTarget.wet);
    step(this.foamImg, this.overlayTarget.foam);
    step(this.clawsImg, this.overlayTarget.claws);
    step(this.glossImg, this.overlayTarget.gloss);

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
    // моргание: короткий кадр с закрытыми глазами в спокойном состоянии
    if (this.blinkT > 0) {
      this.blinkT -= dt;
      if (this.blinkT <= 0) {
        this.blinkT = 0;
        this.refreshTexture();
      }
    } else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkTimer = 2.2 + Math.random() * 3.2;
        if (this.expr === 'normal' && this.happyFlash <= 0 && this.scene.textures.exists(petBlinkKey(this.petId, this.fur))) {
          this.blinkT = 0.13;
          this.refreshTexture();
        }
      }
    }
  }

  setOverlays(o: Overlays, animate = true): void {
    const apply = (img: Phaser.GameObjects.Image, key: 'dirt' | 'wet' | 'foam' | 'claws' | 'gloss', target: number) => {
      const t = Phaser.Math.Clamp(target, 0, 1);
      this.overlayTarget[key] = t;
      if (!animate) img.setAlpha(t);
    };
    if (o.dirt !== undefined) apply(this.dirtImg, 'dirt', o.dirt);
    if (o.wet !== undefined) apply(this.wetImg, 'wet', o.wet);
    if (o.foam !== undefined) apply(this.foamImg, 'foam', o.foam);
    if (o.claws !== undefined && this.clawsImg.texture.key === 'ov_claws') apply(this.clawsImg, 'claws', o.claws);
    if (o.gloss !== undefined && this.glossImg.texture.key === 'ov_gloss') apply(this.glossImg, 'gloss', o.gloss);
  }

  /**
   * Гарантированный сброс маски загрязнения (v1.26): по завершении умывания обнуляем
   * целевое состояние, прозрачность и возможные твины — на питомце не остаётся остатков пыли.
   */
  clearDirt(): void {
    this.overlayTarget.dirt = 0;
    this.scene.tweens.killTweensOf(this.dirtImg);
    this.dirtImg.setAlpha(0);
  }

  /** Текущая текстура маски загрязнения (для отладки/тестов). */
  get dirtTextureKey(): string {
    return this.dirtImg.texture.key;
  }

  /** Маска пыли под текущего питомца и шерсть: обрезанная по силуэту, с запасным общим оверлеем. */
  private refreshDirtTexture(): void {
    const key = petDirtKey(this.petId, this.fur);
    const use = this.scene.textures.exists(key) ? key : 'ov_dirt';
    if (this.dirtImg.texture.key !== use) this.dirtImg.setTexture(use);
    this.dirtImg.setDisplaySize(PET_DESIGN_SIZE, PET_DESIGN_SIZE);
  }

  private refreshTexture(): void {
    if (this.blinkT > 0 && this.happyFlash <= 0 && this.expr === 'normal') {
      const bKey = petBlinkKey(this.petId, this.fur);
      if (this.scene.textures.exists(bKey)) {
        this.setSpriteTexture(bKey);
        return;
      }
    }
    this.setSpriteTexture(petKey(this.petId, this.fur, this.currentExpression));
  }

  /** Меняет текстуру и возвращает дизайновый размер (иначе setTexture сбросит масштаб). */
  private setSpriteTexture(key: string): void {
    // текстура могла ещё не успеть сгенерироваться (ленивая загрузка) — не роняем спрайт
    if (this.scene.textures.exists(key)) this.sprite.setTexture(key);
    this.sprite.setDisplaySize(PET_DESIGN_SIZE, PET_DESIGN_SIZE);
  }

  /** Переприменить текущую текстуру (например, когда фоновая генерация кадров завершилась). */
  refresh(): void {
    this.refreshTexture();
    this.refreshDirtTexture();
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
    this.swayTween.stop();
    this.root.destroy();
  }
}

import Phaser from 'phaser';
import { ensureRingTexture, FONT } from '../ui/widgets';

type FxKind =
  | 'fur'
  | 'foam'
  | 'bubble'
  | 'drop'
  | 'air'
  | 'heart'
  | 'note'
  | 'coin'
  | 'star'
  | 'sparkle'
  | 'confetti'
  | 'steam';

interface EmitterCfg {
  texture: string;
  config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig;
}

const CONFIGS: Record<FxKind, EmitterCfg> = {
  fur: {
    texture: 'p_fur',
    config: {
      speed: { min: 90, max: 240 },
      angle: { min: 200, max: 340 },
      gravityY: 430,
      lifespan: { min: 450, max: 900 },
      scale: { start: 0.46, end: 0.2 },
      rotate: { min: -120, max: 120 },
      alpha: { start: 1, end: 0.15 },
      tint: [0xf6e4ce, 0xe8c9a0, 0xffffff, 0xd9b48f],
    },
  },
  foam: {
    texture: 'p_foam',
    config: {
      speed: { min: 40, max: 150 },
      angle: { min: 200, max: 340 },
      gravityY: 120,
      lifespan: { min: 450, max: 850 },
      scale: { start: 0.5, end: 0.16 },
      rotate: { min: -60, max: 60 },
      alpha: { start: 1, end: 0 },
    },
  },
  bubble: {
    texture: 'p_bubble',
    config: {
      speed: { min: 20, max: 100 },
      angle: { min: 230, max: 310 },
      gravityY: -110,
      lifespan: { min: 700, max: 1300 },
      scale: { start: 0.28, end: 0.62 },
      alpha: { start: 0.95, end: 0 },
      rotate: { min: -40, max: 40 },
    },
  },
  drop: {
    texture: 'p_drop',
    config: {
      speed: { min: 110, max: 260 },
      angle: { min: 25, max: 155 },
      gravityY: 520,
      lifespan: { min: 420, max: 720 },
      scale: { start: 0.28, end: 0.12 },
      alpha: { start: 0.95, end: 0.2 },
    },
  },
  air: {
    texture: 'p_air',
    config: {
      speed: { min: 120, max: 260 },
      angle: { min: 0, max: 360 },
      gravityY: -30,
      lifespan: { min: 320, max: 560 },
      scale: { start: 0.3, end: 0.75 },
      alpha: { start: 0.85, end: 0 },
      blendMode: 'ADD',
    },
  },
  heart: {
    texture: 'p_heart',
    config: {
      speed: { min: 50, max: 140 },
      angle: { min: 235, max: 305 },
      gravityY: -150,
      lifespan: { min: 700, max: 1150 },
      scale: { start: 0.26, end: 0.52 },
      rotate: { min: -24, max: 24 },
      alpha: { start: 1, end: 0 },
    },
  },
  note: {
    texture: 'p_note',
    config: {
      speed: { min: 50, max: 120 },
      angle: { min: 245, max: 295 },
      gravityY: -90,
      lifespan: { min: 850, max: 1300 },
      scale: { start: 0.3, end: 0.48 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -25, max: 25 },
    },
  },
  coin: {
    texture: 'p_coin',
    config: {
      speed: { min: 160, max: 330 },
      angle: { min: 225, max: 315 },
      gravityY: 560,
      lifespan: { min: 900, max: 1400 },
      scale: { start: 0.42, end: 0.3 },
      rotate: { min: -180, max: 180 },
      alpha: { start: 1, end: 0.9 },
    },
  },
  star: {
    texture: 'p_star',
    config: {
      speed: { min: 130, max: 300 },
      angle: { min: 220, max: 320 },
      gravityY: 280,
      lifespan: { min: 800, max: 1400 },
      scale: { start: 0.4, end: 0.22 },
      rotate: { min: -180, max: 180 },
      alpha: { start: 1, end: 0.2 },
      tint: [0xffe27a, 0xffd35c, 0xfff3b0],
    },
  },
  sparkle: {
    texture: 'p_sparkle',
    config: {
      speed: { min: 40, max: 170 },
      angle: { min: 0, max: 360 },
      gravityY: -40,
      lifespan: { min: 550, max: 950 },
      scale: { start: 0.2, end: 0.56 },
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
      tint: [0xfff3b0, 0xffffff, 0xffd9e6],
    },
  },
  confetti: {
    texture: 'p_star',
    config: {
      speed: { min: 200, max: 520 },
      angle: { min: 200, max: 340 },
      gravityY: 520,
      lifespan: { min: 1500, max: 2400 },
      scale: { start: 0.5, end: 0.28 },
      rotate: { min: -360, max: 360 },
      alpha: { start: 1, end: 0.6 },
      tint: [0xff9ebc, 0xffd35c, 0x8fdcc4, 0xb9a7e8, 0x8cd6f7],
    },
  },
  steam: {
    texture: 'p_steam',
    config: {
      speed: { min: 15, max: 55 },
      angle: { min: 250, max: 290 },
      gravityY: -90,
      lifespan: { min: 1100, max: 1800 },
      scale: { start: 0.32, end: 0.85 },
      alpha: { start: 0.55, end: 0 },
    },
  },
};

/** Фабрика частиц и «сочных» эффектов. */
export class Fx {
  private emitters = new Map<FxKind, Phaser.GameObjects.Particles.ParticleEmitter>();
  private depth: number;
  /** Глубина всплывающих надписей (опускается под модальные окна). */
  private textDepth = 3610;

  constructor(
    private scene: Phaser.Scene,
    depth = 3600,
  ) {
    this.depth = depth;
  }

  private kindDepth(kind: FxKind): number {
    return this.depth + (kind === 'confetti' || kind === 'star' || kind === 'coin' || kind === 'sparkle' ? 40 : 0);
  }

  /** Всплывающие подписи можно опустить под открытое модальное окно. */
  setTextDepth(depth: number): void {
    this.textDepth = depth;
  }

  /** Частицы живут поверх HUD и модальных окон — чтобы конфетти и звёзды было видно всегда. */
  setDepth(depth: number): void {
    this.depth = depth;
    this.emitters.forEach((e, kind) => e.setDepth(this.kindDepth(kind)));
  }

  private emitter(kind: FxKind): Phaser.GameObjects.Particles.ParticleEmitter {
    let e = this.emitters.get(kind);
    if (!e) {
      const cfg = CONFIGS[kind];
      e = this.scene.add.particles(0, 0, cfg.texture, { ...cfg.config, emitting: false });
      e.setDepth(this.kindDepth(kind));
      this.emitters.set(kind, e);
    }
    return e;
  }

  burst(kind: FxKind, x: number, y: number, count = 6): void {
    try {
      this.emitter(kind).explode(count, x, y);
    } catch {
      /* частицы не критичны */
    }
  }

  fur(x: number, y: number, n = 5): void {
    this.burst('fur', x, y, n);
  }
  foam(x: number, y: number, n = 4): void {
    this.burst('foam', x, y, n);
  }
  bubbles(x: number, y: number, n = 3): void {
    this.burst('bubble', x, y, n);
  }
  drops(x: number, y: number, n = 5): void {
    this.burst('drop', x, y, n);
  }
  air(x: number, y: number, n = 4): void {
    this.burst('air', x, y, n);
  }
  hearts(x: number, y: number, n = 4): void {
    this.burst('heart', x, y, n);
  }
  notes(x: number, y: number, n = 2): void {
    this.burst('note', x, y, n);
  }
  coins(x: number, y: number, n = 8): void {
    this.burst('coin', x, y, n);
  }
  stars(x: number, y: number, n = 8): void {
    this.burst('star', x, y, n);
  }
  sparkles(x: number, y: number, n = 8): void {
    this.burst('sparkle', x, y, n);
  }
  steam(x: number, y: number, n = 2): void {
    this.burst('steam', x, y, n);
  }
  confetti(x: number, y: number, n = 26): void {
    this.burst('confetti', x, y, n);
    this.burst('heart', x, y, Math.round(n * 0.4));
    this.burst('sparkle', x, y, Math.round(n * 0.5));
  }

  /** Всплывающий текст (монеты, «+спокойствие», оценки). */
  floatText(x: number, y: number, str: string, color = '#FFFFFF', size = 34, stroke = '#8A4A6A'): Phaser.GameObjects.Text {
    const t = this.scene.add
      .text(x, y, str, {
        fontFamily: FONT,
        fontSize: `${size}px`,
        color,
        fontStyle: 'bold',
        stroke,
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setDepth(this.textDepth);
    t.setScale(0.4);
    t.setAlpha(0);
    this.scene.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: t,
      y: y - 70,
      alpha: 0,
      duration: 950,
      delay: 380,
      ease: 'Quad.easeIn',
      onComplete: () => t.destroy(),
    });
    return t;
  }

  /** Расходящееся кольцо-импульс (v1.34: картинка-кольцо с tint вместо Graphics-фигуры в кадре). */
  pulse(x: number, y: number, color = 0xffb6cc, radius = 40, scaleTo = 2.4): void {
    ensureRingTexture(this.scene, 'fx_ring', 34, 4, 0.14);
    const c = this.scene.add
      .image(x, y, 'fx_ring')
      .setDisplaySize((radius / 34) * 78, (radius / 34) * 78)
      .setTint(color)
      .setAlpha(0.9)
      .setDepth(this.depth + 70);
    this.scene.tweens.add({
      targets: c,
      scale: scaleTo,
      alpha: 0,
      duration: 480,
      ease: 'Quad.easeOut',
      onComplete: () => c.destroy(),
    });
  }
}

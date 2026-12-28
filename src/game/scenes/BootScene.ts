import Phaser from 'phaser';
import { buildBootTextureDefs, addSvgTexture } from '../art';
import { FONT } from '../ui/widgets';
import { i18n } from '../i18n';

/**
 * BootScene: генерирует базовый набор SVG-текстур (иконки, оборудование,
 * инструменты, частицы, аватары) и складывает их в TextureManager.
 * Тяжёлые текстуры (фон под текущую раскладку, питомцы под текущего клиента)
 * создаются лениво уже на сценах — это ускоряет старт и экономит память.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#F7DCD3');
    this.add
      .text(640, 360, i18n('Лапки и бантики'), {
        fontFamily: FONT,
        fontSize: '46px',
        color: '#D46A8A',
        fontStyle: 'bold',
      })
      .setOrigin(0.5)
      .setAlpha(0.85);
    void this.loadAll();
  }

  private setProgress(ratio: number): void {
    const bar = document.getElementById('boot-progress');
    if (bar) bar.style.width = `${Math.round(4 + ratio * 96)}%`;
  }

  private async loadAll(): Promise<void> {
    // ждём готовности шрифта Nunito, чтобы подписи в Phaser-тексте сразу были им
    try {
      await Promise.race([
        Promise.all([
          document.fonts.load('400 16px Nunito', i18n('Лапки и бантики 0123456789')),
          document.fonts.load('700 16px Nunito', i18n('Лапки и бантики 0123456789')),
          document.fonts.load('800 16px Nunito', i18n('Лапки и бантики 0123456789')),
          document.fonts.load('900 16px Nunito', i18n('Лапки и бантики 0123456789')),
        ]),
        new Promise((r) => setTimeout(r, 900)),
      ]);
    } catch {
      /* шрифт не критичен */
    }

    // только лёгкий набор для меню (~24 текстуры): тяжёлые текстуры салона догружаются в фоне в меню.
    // v1.20: по 4 текстуры за кадр и асинхронное декодирование (addSvgTexture) — без длинного «замерзания».
    const defs = buildBootTextureDefs();
    const total = defs.length;
    let done = 0;
    const batch = 4;
    for (let i = 0; i < total; i += batch) {
      const chunk = defs.slice(i, i + batch);
      await Promise.all(chunk.map((d) => addSvgTexture(this, d.key, d.svg)));
      done += chunk.length;
      this.setProgress(done / total);
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
    this.setProgress(1);
    this.registry.set('texturesReady', true);
    const boot = document.getElementById('boot-screen');
    if (boot) {
      boot.classList.add('hidden');
      window.setTimeout(() => boot.remove(), 650);
    }
    this.scene.start('Menu');
  }
}

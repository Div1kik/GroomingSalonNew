import Phaser from 'phaser';
import { buildTextureDefs } from '../art';
import { svgUrl } from '../art/svg';
import { FONT } from '../ui/widgets';

/**
 * BootScene: генерирует все SVG-текстуры игры (фон, питомцы, оборудование,
 * иконки, частицы) и складывает их в TextureManager, попутно обновляя
 * HTML-экран загрузки.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#F7DCD3');
    this.add
      .text(640, 360, 'Лапки и бантики', {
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
    const defs = buildTextureDefs();
    const total = defs.length;
    let done = 0;
    // грузим небольшими пачками, чтобы не блокировать поток
    const batch = 6;
    for (let i = 0; i < total; i += batch) {
      const chunk = defs.slice(i, i + batch);
      await Promise.all(chunk.map((d) => this.loadTexture(d.key, d.svg)));
      done += chunk.length;
      this.setProgress(done / total);
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
    }
    this.setProgress(1);
    this.registry.set('texturesReady', true);
    // прячем HTML-экран загрузки
    const boot = document.getElementById('boot-screen');
    if (boot) {
      boot.classList.add('hidden');
      window.setTimeout(() => boot.remove(), 600);
    }
    this.scene.start('Menu');
  }

  private loadTexture(key: string, svg: string): Promise<void> {
    return new Promise((resolve) => {
      if (this.textures.exists(key)) {
        resolve();
        return;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        try {
          if (!this.textures.exists(key)) this.textures.addImage(key, img);
        } catch (err) {
          console.warn('[Boot] texture add failed', key, err);
        }
        resolve();
      };
      img.onerror = () => {
        console.warn('[Boot] texture load failed', key);
        resolve();
      };
      img.src = svgUrl(svg);
    });
  }
}

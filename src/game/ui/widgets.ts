import Phaser from 'phaser';
import { audio } from '../systems/AudioEngine';
import { viewport, WORLD_CX, WORLD_CY } from '../systems/Viewport';

export const FONT = "Nunito, 'Segoe UI', 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif";

export const COLORS = {
  brown: '#5B4636',
  brownSoft: '#8A6A58',
  cream: '#FFF9F2',
  creamDark: '#FFEEDD',
  pink: '#F27FA2',
  pinkDeep: '#D95F86',
  pinkLight: '#FFB6CC',
  mint: '#63C79C',
  lavender: '#9C8AE0',
  gold: '#F0A52A',
  white: '#FFFFFF',
};

type ButtonColor = 'pink' | 'mint' | 'lavender' | 'gold' | 'cream' | 'danger' | 'sky';

interface ButtonPalette {
  top: string;
  bottom: string;
  edge: string;
  text: string;
  sub: string;
}

const BUTTON_COLORS: Record<ButtonColor, ButtonPalette> = {
  pink: { top: '#FFBED3', bottom: '#F27FA2', edge: '#D45B84', text: '#FFFFFF', sub: '#FFE3EC' },
  mint: { top: '#B4EED9', bottom: '#6FC9A8', edge: '#4BAF8A', text: '#FFFFFF', sub: '#DFF8EE' },
  lavender: { top: '#D4C8FA', bottom: '#A08BE4', edge: '#7E68C8', text: '#FFFFFF', sub: '#EDE7FF' },
  gold: { top: '#FFE69A', bottom: '#FFC24A', edge: '#E09A22', text: '#7A4E16', sub: '#FFF3C8' },
  cream: { top: '#FFFFFF', bottom: '#FFEADB', edge: '#DFB9A2', text: '#6B5142', sub: '#A68670' },
  danger: { top: '#FFB4B4', bottom: '#EF6E7B', edge: '#CC4D5C', text: '#FFFFFF', sub: '#FFE0E0' },
  sky: { top: '#C4EBFF', bottom: '#7FC7F0', edge: '#559FD0', text: '#FFFFFF', sub: '#E3F6FF' },
};

const DISABLED: ButtonPalette = {
  top: '#E8E0DA',
  bottom: '#D2C8C1',
  edge: '#B3A8A1',
  text: '#9C9089',
  sub: '#B8ADA7',
};

export function textStyle(
  size: number,
  color: string = COLORS.brown,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    color,
    fontStyle: 'bold',
    ...extra,
  };
}

export function addText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  str: string,
  size: number,
  color: string = COLORS.brown,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, str, textStyle(size, color, extra));
  t.setResolution(viewport.textResolution);
  return t;
}

export interface UIButtonOptions {
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
  icon?: string;
  color?: ButtonColor;
  fontSize?: number;
  radius?: number;
  onClick?: () => void;
  silent?: boolean;
  sublabel?: string;
}

/**
 * Подложка кнопки, запечённая в текстуру (v1.34).
 *
 * Раньше фон каждой кнопки был Phaser.GameObjects.Graphics с 5 скруглёнными прямоугольниками:
 * движок заново триангулировал их (Earcut) каждый кадр — на телефоне это была заметная доля
 * времени главного потока (профиль v1.33.1: GraphicsWebGLRenderer + earcut ~20–25% в салоне).
 * Теперь подложка рисуется один раз в текстуру (кэш по цвету/размеру/радиусу) и выводится
 * одной картинкой; надписи, иконки и анимации наведения/нажатия не изменились.
 */
function buttonBgKey(scene: Phaser.Scene, paletteKey: string, w: number, h: number, r: number, pal: ButtonPalette): string {
  const f = Math.min(2, Math.max(1, Math.round(viewport.layout.zoom * 2) / 2));
  const key = `btn_${paletteKey}_${Math.round(w)}x${Math.round(h)}_${Math.round(r)}_${f}`;
  if (scene.textures.exists(key)) return key;
  const W = w + 8;
  const H = h + 14;
  const ox = w / 2 + 2;
  const oy = h / 2 + 2;
  const S = (v: number): number => v * f;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const edge = Phaser.Display.Color.HexStringToColor(pal.edge).color;
  const bottom = Phaser.Display.Color.HexStringToColor(pal.bottom).color;
  const top = Phaser.Display.Color.HexStringToColor(pal.top).color;
  // тень / нижний бортик
  g.fillStyle(edge, 0.85);
  g.fillRoundedRect(S(-w / 2 + ox), S(-h / 2 + 5 + oy), S(w), S(h), S(r));
  // основа
  g.fillStyle(bottom, 1);
  g.fillRoundedRect(S(-w / 2 + ox), S(-h / 2 + oy), S(w), S(h), S(r));
  // верхняя подсветка (имитация градиента)
  g.fillStyle(top, 1);
  g.fillRoundedRect(S(-w / 2 + 3 + ox), S(-h / 2 + 2 + oy), S(w - 6), S(h * 0.52), S(Math.max(4, r - 2)));
  g.fillStyle(0xffffff, 0.35);
  g.fillRoundedRect(S(-w / 2 + 10 + ox), S(-h / 2 + 4 + oy), S(w - 20), S(Math.max(3, h * 0.1)), S(4));
  // рамка
  g.lineStyle(S(2.5), edge, 0.9);
  g.strokeRoundedRect(S(-w / 2 + ox), S(-h / 2 + oy), S(w), S(h), S(r));
  g.generateTexture(key, Math.round(W * f), Math.round(H * f));
  g.destroy();
  return key;
}

/** «Конфетная» кнопка: тень, градиентная подложка, блик, отклик на наведение/нажатие. */
export class UIButton extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Image;
  private labelText: Phaser.GameObjects.Text | null = null;
  private subText: Phaser.GameObjects.Text | null = null;
  private iconImg: Phaser.GameObjects.Image | null = null;
  private enabled = true;
  private palette: ButtonPalette;
  private hovered = false;
  private pressed = false;
  readonly bw: number;
  readonly bh: number;
  private color: ButtonColor;
  private baseFont: number;
  private rad: number;
  private onClick?: () => void;
  private silent: boolean;

  constructor(scene: Phaser.Scene, o: UIButtonOptions) {
    super(scene, o.x, o.y);
    this.bw = o.w;
    this.bh = o.h;
    this.color = o.color ?? 'pink';
    this.palette = BUTTON_COLORS[this.color];
    this.baseFont = o.fontSize ?? 24;
    this.rad = o.radius ?? Math.min(22, o.h / 2);
    this.onClick = o.onClick;
    this.silent = o.silent ?? false;

    this.bg = scene.add.image(0, 0, '__WHITE');
    this.add(this.bg);

    if (o.icon) {
      const size = Math.min(o.h - 16, 36);
      this.iconImg = scene.add.image(0, 0, o.icon);
      this.iconImg.setDisplaySize(size, size);
      this.add(this.iconImg);
    }
    if (o.label !== undefined) {
      this.labelText = scene.add.text(0, 0, o.label, textStyle(this.baseFont, this.palette.text, { align: 'center' }));
      this.labelText.setOrigin(0.5).setResolution(viewport.textResolution);
      this.add(this.labelText);
    }
    if (o.sublabel) {
      this.subText = scene.add.text(0, 0, o.sublabel, textStyle(Math.round(this.baseFont * 0.52), this.palette.sub, { align: 'center' }));
      this.subText.setOrigin(0.5).setResolution(viewport.textResolution);
      this.add(this.subText);
    }

    this.layout();
    this.redraw();

    this.setSize(o.w, o.h);
    // Phaser при hit-тесте контейнера прибавляет displayOrigin (w/2, h/2),
    // поэтому прямоугольник зоны задаётся от (0, 0) размером w×h.
    this.setInteractive(new Phaser.Geom.Rectangle(0, 0, o.w, o.h), Phaser.Geom.Rectangle.Contains);
    this.input!.cursor = 'pointer';
    this.on('pointerover', () => {
      if (!this.enabled) return;
      this.hovered = true;
      this.animateScale(1.04);
    });
    this.on('pointerout', () => {
      this.hovered = false;
      this.pressed = false;
      this.animateScale(1);
    });
    this.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev?: Phaser.Types.Input.EventData) => {
      // нажатие на кнопку не должно начинать перетаскивание камеры салона
      ev?.stopPropagation();
      if (!this.enabled) return;
      this.pressed = true;
      this.animateScale(0.95);
    });
    this.on('pointerup', () => {
      if (!this.enabled) return;
      const wasPressed = this.pressed;
      this.pressed = false;
      this.animateScale(this.hovered ? 1.04 : 1);
      if (wasPressed) {
        if (!this.silent) audio.play('click');
        this.onClick?.();
      }
    });

    scene.add.existing(this);
  }

  private layout(): void {
    const hasIcon = !!this.iconImg;
    const hasText = !!this.labelText;
    const hasSub = !!this.subText;
    const iconSize = Math.min(this.bh - 16, 38);
    const gap = 10;

    if (hasIcon && hasText && hasSub) {
      this.iconImg!.setPosition(-this.bw / 2 + 14 + iconSize / 2, 0);
      const tx = -this.bw / 2 + 14 + iconSize + gap;
      this.labelText!.setOrigin(0, 0.5).setPosition(tx, -this.bh * 0.14);
      this.subText!.setOrigin(0, 0.5).setPosition(tx, this.bh * 0.22);
      this.wrapLabel(this.bw - (tx + this.bw / 2) - 12);
    } else if (hasIcon && hasText) {
      const contentW = iconSize + gap + this.labelText!.width;
      const startX = -contentW / 2;
      this.iconImg!.setPosition(startX + iconSize / 2, 0);
      this.labelText!.setOrigin(0, 0.5).setPosition(startX + iconSize + gap, 0);
    } else if (hasIcon) {
      this.iconImg!.setPosition(0, 0);
    } else if (hasText && hasSub) {
      this.labelText!.setOrigin(0.5).setPosition(0, -this.bh * 0.14).setWordWrapWidth(this.bw - 24);
      this.subText!.setOrigin(0.5).setPosition(0, this.bh * 0.22);
    } else if (hasText) {
      this.labelText!.setOrigin(0.5).setPosition(0, 0).setWordWrapWidth(this.bw - 24);
    }
  }

  private wrapLabel(width: number): void {
    if (this.labelText) this.labelText.setWordWrapWidth(Math.max(40, width));
  }

  private animateScale(s: number): void {
    this.scene.tweens.add({ targets: this, scale: s, duration: 110, ease: 'Back.easeOut' });
  }

  private redraw(): void {
    const p = this.enabled ? this.palette : DISABLED;
    const key = buttonBgKey(this.scene, this.enabled ? this.color : 'dis', this.bw, this.bh, this.rad, p);
    this.bg.setTexture(key);
    this.bg.setDisplaySize(this.bw + 8, this.bh + 14);
    this.bg.setPosition(-2, -5);
  }

  setLabel(label: string): this {
    if (this.labelText) {
      this.labelText.setText(label);
      this.layout();
    }
    return this;
  }

  setSublabel(sub: string): this {
    if (this.subText) {
      this.subText.setText(sub);
      this.layout();
    }
    return this;
  }

  setColor(color: ButtonColor): this {
    this.color = color;
    this.palette = BUTTON_COLORS[color];
    this.redraw();
    if (this.labelText) this.labelText.setColor(this.enabled ? this.palette.text : DISABLED.text);
    if (this.subText) this.subText.setColor(this.enabled ? this.palette.sub : DISABLED.sub);
    return this;
  }

  setEnabled(enabled: boolean): this {
    if (this.enabled === enabled) return this;
    this.enabled = enabled;
    this.redraw();
    if (this.labelText) this.labelText.setColor(enabled ? this.palette.text : DISABLED.text);
    if (this.subText) this.subText.setColor(enabled ? this.palette.sub : DISABLED.sub);
    if (this.input) this.input.cursor = enabled ? 'pointer' : 'default';
    return this;
  }

  setSelected(selected: boolean): this {
    this.setColor(selected ? 'gold' : 'cream');
    return this;
  }

  setIconVisible(visible: boolean): this {
    if (!this.iconImg || this.iconImg.visible === visible) return this;
    this.iconImg.setVisible(visible);
    this.layout();
    return this;
  }

  setIcon(key: string): this {
    if (this.iconImg) this.iconImg.setTexture(key);
    return this;
  }
}

/* ============================ Ползунок громкости ============================ */

/**
 * Полоса прогресса без Graphics в кадре (v1.34): «желоб» и «заливка» пекутся в текстуры один раз,
 * в кадре остаются только картинки (заливка — crop по ширине + tint по цвету зоны).
 * kind 'bg' — желоб с рамкой, 'fill' — белая заливка с бликом (тонируется setTint).
 */
export function ensureBarTexture(scene: Phaser.Scene, kind: 'bg' | 'fill', w: number, h: number, r: number): string {
  const key = `bar_${kind}_${w}x${h}_${r}`;
  if (scene.textures.exists(key)) return key;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  if (kind === 'bg') {
    g.fillStyle(0xf3dcd2, 1);
    g.fillRoundedRect(0, 0, w, h, r);
    g.lineStyle(2, 0xe6c5b8, 1);
    g.strokeRoundedRect(-1, -1, w + 2, h + 2, r + 1);
    g.generateTexture(key, w + 2, h + 2);
  } else {
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(0, 0, w, h, r);
    g.fillStyle(0xffffff, 0.45);
    g.fillRoundedRect(4, 2, Math.max(2, w - 8), Math.max(2, Math.round(h * 0.28)), Math.max(2, Math.round(h * 0.14)));
    g.fillStyle(0x000000, 0.08);
    g.fillRoundedRect(2, h - Math.max(3, Math.round(h * 0.24)) - 1, w - 4, Math.max(2, Math.round(h * 0.24)), 2);
    g.generateTexture(key, w, h);
  }
  g.destroy();
  return key;
}

/**
 * Прокси-рисовальщик для запекания статичных панелей в текстуру (v1.34).
 * Принимает те же вызовы, что Phaser.GameObjects.Graphics, но переводит дизайновые
 * координаты в пиксели текстуры со сдвигом (bounds.x/y) и масштабом f.
 */
class DrawProxy {
  constructor(
    private g: Phaser.GameObjects.Graphics,
    private bx: number,
    private by: number,
    private f: number,
  ) {}
  private x(v: number): number {
    return (v - this.bx) * this.f;
  }
  private y(v: number): number {
    return (v - this.by) * this.f;
  }
  private r(radius: number | { tl: number; tr: number; bl: number; br: number }): number | { tl: number; tr: number; bl: number; br: number } {
    return typeof radius === 'number'
      ? radius * this.f
      : { tl: radius.tl * this.f, tr: radius.tr * this.f, bl: radius.bl * this.f, br: radius.br * this.f };
  }
  fillStyle(color: number, alpha?: number): this {
    this.g.fillStyle(color, alpha ?? 1);
    return this;
  }
  lineStyle(width: number, color: number, alpha?: number): this {
    this.g.lineStyle(width * this.f, color, alpha ?? 1);
    return this;
  }
  fillRect(x: number, y: number, w: number, h: number): this {
    this.g.fillRect(this.x(x), this.y(y), w * this.f, h * this.f);
    return this;
  }
  fillRoundedRect(x: number, y: number, w: number, h: number, rad: number | { tl: number; tr: number; bl: number; br: number }): this {
    this.g.fillRoundedRect(this.x(x), this.y(y), w * this.f, h * this.f, this.r(rad));
    return this;
  }
  strokeRoundedRect(x: number, y: number, w: number, h: number, rad: number | { tl: number; tr: number; bl: number; br: number }): this {
    this.g.strokeRoundedRect(this.x(x), this.y(y), w * this.f, h * this.f, this.r(rad));
    return this;
  }
  fillCircle(x: number, y: number, radius: number): this {
    this.g.fillCircle(this.x(x), this.y(y), radius * this.f);
    return this;
  }
  strokeCircle(x: number, y: number, radius: number): this {
    this.g.strokeCircle(this.x(x), this.y(y), radius * this.f);
    return this;
  }
  fillEllipse(x: number, y: number, w: number, h: number): this {
    this.g.fillEllipse(this.x(x), this.y(y), w * this.f, h * this.f);
    return this;
  }
  strokeEllipse(x: number, y: number, w: number, h: number): this {
    this.g.strokeEllipse(this.x(x), this.y(y), w * this.f, h * this.f);
    return this;
  }
  fillTriangle(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): this {
    this.g.fillTriangle(this.x(x1), this.y(y1), this.x(x2), this.y(y2), this.x(x3), this.y(y3));
    return this;
  }
  lineBetween(x1: number, y1: number, x2: number, y2: number): this {
    this.g.lineBetween(this.x(x1), this.y(y1), this.x(x2), this.y(y2));
    return this;
  }
  beginPath(): this {
    this.g.beginPath();
    return this;
  }
  moveTo(x: number, y: number): this {
    this.g.moveTo(this.x(x), this.y(y));
    return this;
  }
  lineTo(x: number, y: number): this {
    this.g.lineTo(this.x(x), this.y(y));
    return this;
  }
  closePath(): this {
    this.g.closePath();
    return this;
  }
  strokePath(): this {
    this.g.strokePath();
    return this;
  }
  fillPath(): this {
    this.g.fillPath();
    return this;
  }
}

/**
 * Запекает статичную отрисовку (панель, плашку) в текстуру и возвращает Image (v1.34).
 * draw получает прокси с API Graphics: рисуйте в обычных дизайновых координатах,
 * bounds — прямоугольник охвата, который попадёт в текстуру. Текстура кэшируется по key
 * (учитывайте в key всё, что влияет на отрисовку: раскладку, цвета и т. п.).
 */
export function bakePanel(
  scene: Phaser.Scene,
  key: string,
  bounds: { x: number; y: number; w: number; h: number },
  draw: (g: Phaser.GameObjects.Graphics) => void,
): Phaser.GameObjects.Image {
  const f = Math.min(2, Math.max(1, Math.round(viewport.layout.zoom * 2) / 2));
  const fullKey = `${key}_${f}`;
  if (!scene.textures.exists(fullKey)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(new DrawProxy(g, bounds.x, bounds.y, f) as unknown as Phaser.GameObjects.Graphics);
    g.generateTexture(fullKey, Math.max(1, Math.round(bounds.w * f)), Math.max(1, Math.round(bounds.h * f)));
    g.destroy();
  }
  const img = scene.add.image(bounds.x + bounds.w / 2, bounds.y + bounds.h / 2, fullKey);
  img.setDisplaySize(bounds.w, bounds.h);
  return img;
}

/** Кольцо-импульс/прицел в текстуре (v1.34): белое — тонируется и масштабируется картинкой. */
export function ensureRingTexture(scene: Phaser.Scene, key: string, radius = 34, line = 4, fillAlpha = 0.22): string {
  if (scene.textures.exists(key)) return key;
  const size = Math.ceil((radius + line) * 2 + 4);
  const c = size / 2;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, fillAlpha);
  g.fillCircle(c, c, radius);
  g.lineStyle(line, 0xffffff, 0.88);
  g.strokeCircle(c, c, radius);
  g.generateTexture(key, size, size);
  g.destroy();
  return key;
}

export interface VolumeSliderOptions {
  x: number;
  y: number;
  w: number;
  value: number;
  /** Цвет заполненной части (0xRRGGBB). */
  color: number;
  onChange?: (v: number) => void;
  onRelease?: (v: number) => void;
}

/** Горизонтальный ползунок 0..1: дорожка, заливка, круглая ручка; тянется мышью и пальцем. */
export class VolumeSlider extends Phaser.GameObjects.Container {
  private fillG: Phaser.GameObjects.Graphics;
  private knob: Phaser.GameObjects.Container;
  private v: number;
  private dragging = false;
  private readonly sw: number;
  private readonly fillColor: number;
  private readonly onChangeCb?: (v: number) => void;
  private readonly onReleaseCb?: (v: number) => void;

  constructor(scene: Phaser.Scene, o: VolumeSliderOptions) {
    super(scene, o.x, o.y);
    this.sw = o.w;
    this.fillColor = o.color;
    this.v = Phaser.Math.Clamp(o.value, 0, 1);
    this.onChangeCb = o.onChange;
    this.onReleaseCb = o.onRelease;

    const bg = scene.add.graphics();
    bg.fillStyle(0xffe6dc, 1);
    bg.fillRoundedRect(-o.w / 2, -8, o.w, 16, 8);
    bg.lineStyle(2.5, 0xe3b6a4, 1);
    bg.strokeRoundedRect(-o.w / 2, -8, o.w, 16, 8);
    bg.fillStyle(0xffffff, 0.35);
    bg.fillRoundedRect(-o.w / 2 + 5, -5, o.w - 10, 4, 2);
    this.add(bg);

    this.fillG = scene.add.graphics();
    this.add(this.fillG);

    this.knob = scene.add.container(0, 0);
    const kg = scene.add.graphics();
    kg.fillStyle(0x6b3f52, 0.2);
    kg.fillCircle(0, 3, 15);
    kg.fillStyle(0xffffff, 1);
    kg.fillCircle(0, 0, 15);
    kg.lineStyle(4.5, o.color, 1);
    kg.strokeCircle(0, 0, 14);
    kg.fillStyle(o.color, 0.3);
    kg.fillCircle(0, 0, 6.5);
    this.knob.add(kg);
    this.add(this.knob);

    this.setSize(o.w + 28, 44);
    // Phaser прибавляет displayOrigin к локальной точке при hit-тесте — прямоугольник (0,0,w,h)
    this.setInteractive(new Phaser.Geom.Rectangle(0, 0, o.w + 28, 44), Phaser.Geom.Rectangle.Contains);
    this.input!.cursor = 'pointer';

    this.on('pointerdown', (pointer: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      this.dragging = true;
      this.updateFromPointer(pointer);
    });
    const onMove = (pointer: Phaser.Input.Pointer): void => {
      if (this.dragging && pointer.isDown) this.updateFromPointer(pointer);
    };
    const onUp = (): void => {
      if (!this.dragging) return;
      this.dragging = false;
      this.onReleaseCb?.(this.v);
    };
    scene.input.on('pointermove', onMove);
    scene.input.on('pointerup', onUp);
    scene.input.on('pointerupoutside', onUp);
    this.once('destroy', () => {
      scene.input.off('pointermove', onMove);
      scene.input.off('pointerup', onUp);
      scene.input.off('pointerupoutside', onUp);
    });
    this.redraw();
  }

  get value(): number {
    return this.v;
  }

  setValue(v: number, emit = false): this {
    this.v = Phaser.Math.Clamp(v, 0, 1);
    this.redraw();
    if (emit) this.onChangeCb?.(this.v);
    return this;
  }

  private updateFromPointer(pointer: Phaser.Input.Pointer): void {
    const m = this.getWorldTransformMatrix();
    const lx = m.applyInverse(pointer.worldX, pointer.worldY).x;
    const nv = Phaser.Math.Clamp((lx + this.sw / 2) / this.sw, 0, 1);
    if (Math.abs(nv - this.v) < 0.0005) return;
    this.setValue(nv, true);
  }

  private redraw(): void {
    this.fillG.clear();
    const half = this.sw / 2;
    const fillW = Math.max(16, this.v * this.sw);
    this.fillG.fillStyle(this.fillColor, 1);
    this.fillG.fillRoundedRect(-half, -8, fillW, 16, 8);
    this.fillG.fillStyle(0xffffff, 0.35);
    this.fillG.fillRoundedRect(-half + 4, -5, Math.max(4, fillW - 10), 4, 2);
    this.knob.setPosition(-half + this.v * this.sw, 0);
  }
}

export interface PanelStyle {
  fill?: number;
  fillAlpha?: number;
  border?: number;
  borderAlpha?: number;
  radius?: number;
  shadow?: boolean;
  shadowAlpha?: number;
  highlight?: boolean;
  strokeWidth?: number;
}

/** Рисует аккуратную панель в локальных координатах (x,y — левый верхний угол). */
export function drawPanel(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
  s: PanelStyle = {},
): void {
  const radius = s.radius ?? 26;
  const fill = s.fill ?? 0xfff9f2;
  const border = s.border ?? 0xf0c7b6;
  if (s.shadow !== false) {
    g.fillStyle(0x6b3f52, s.shadowAlpha ?? 0.16);
    g.fillRoundedRect(x, y + (s.shadow ? 8 : 6), w, h, radius);
  }
  g.fillStyle(fill, s.fillAlpha ?? 0.97);
  g.fillRoundedRect(x, y, w, h, radius);
  if (s.highlight !== false) {
    g.fillStyle(0xffffff, 0.55);
    g.fillRoundedRect(x + 10, y + 5, w - 20, 7, 4);
  }
  g.lineStyle(s.strokeWidth ?? 3, border, s.borderAlpha ?? 1);
  g.strokeRoundedRect(x, y, w, h, radius);
}

/** Рекурсивно отключает ввод у объекта и всех его потомков-контейнеров. */
function disableInputDeep(obj: Phaser.GameObjects.GameObject): void {
  const withInput = obj as Phaser.GameObjects.GameObject & { disableInteractive?: () => unknown };
  if (withInput.input && typeof withInput.disableInteractive === 'function') withInput.disableInteractive();
  const container = obj as Phaser.GameObjects.Container;
  if (Array.isArray(container.list)) {
    container.list.forEach((child) => disableInputDeep(child));
  }
}

export interface ModalOptions {
  name: string;
  w: number;
  h: number;
  build: (content: Phaser.GameObjects.Container, w: number, h: number) => void;
  /** Не затемнять и не блокировать фон (для лёгких карточек). */
  dim?: boolean;
  /** Можно закрыть кликом по затемнению / Esc (по умолчанию — нет). */
  dismissible?: boolean;
  /** Останавливает ли окно игровое время (по умолчанию да). */
  pausesGame?: boolean;
  onClose?: () => void;
  /** Вызывается, когда закрывающаяся панель окончательно уничтожена (после анимации закрытия). */
  afterClose?: () => void;
}

/** Хост модальных окон: затемнение, панель, пружинное появление. */
export class ModalHost {
  private root: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private panel: Phaser.GameObjects.Container | null = null;
  private stale: Phaser.GameObjects.Container[] = [];
  private currentName: string | null = null;
  private onCloseCb: (() => void) | undefined;
  private afterCloseCb: (() => void) | undefined;
  primaryAction: (() => void) | null = null;
  /** Колбэк смены состояния окна (для z-порядка всплывающих текстов и т.п.). */
  onChange: ((open: boolean) => void) | null = null;
  private pauses = true;
  private dismissible = false;
  private panelHeight = 0;

  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(3000);
    this.dim = scene.add.rectangle(640, 360, 1280, 720, 0x3a2636, 0.55);
    this.dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      if (this.dismissible) this.close();
    });
    this.root.add(this.dim);
    this.root.setVisible(false);
  }

  /**
   * Привязывает окно к экрану поверх подвижной камеры салона: окно живёт в координатах
   * раскладки 1280×720 и компенсирует панораму/масштаб камеры (viewport.overlay).
   */
  applyView(cx: number, cy: number, z: number): void {
    this.root.setPosition(cx - WORLD_CX / z, cy - WORLD_CY / z);
    this.root.setScale(1 / z);
  }

  get isOpen(): boolean {
    return this.currentName !== null;
  }

  get name(): string | null {
    return this.currentName;
  }

  /** Высота текущего окна в мировых единицах (0, если закрыто). */
  get height(): number {
    return this.isOpen ? this.panelHeight : 0;
  }

  /** Останавливает ли открытое окно игровое время. */
  get pausesGame(): boolean {
    return this.isOpen && this.pauses;
  }

  open(o: ModalOptions): void {
    dismissToasts(this.scene);
    this.destroyPanel();
    // подчищаем панели, которые ещё доигрывают анимацию закрытия
    this.stale.forEach((p) => p.destroy());
    this.stale = [];
    const prevAfter = this.afterCloseCb;
    this.afterCloseCb = undefined;
    if (prevAfter) this.scene.time.delayedCall(0, prevAfter);
    this.currentName = o.name;
    this.onCloseCb = o.onClose;
    this.afterCloseCb = o.afterClose;
    this.primaryAction = null;
    this.pauses = o.pausesGame !== false;
    this.dismissible = o.dismissible === true;
    this.panelHeight = o.h;
    this.root.setVisible(true);
    const useDim = o.dim !== false;
    // затемнение закрывает всю видимую область (включая «вылет» на широких экранах)
    const vl = viewport.layout;
    this.dim.disableInteractive();
    this.dim.setSize(vl.worldW + 120, vl.worldH + 120);
    this.dim.setPosition(640, 360);
    this.dim.setVisible(useDim);
    this.dim.setAlpha(useDim ? 0.55 : 0);
    this.dim.setFillStyle(0x3a2636, useDim ? 0.55 : 0);
    if (useDim) this.dim.setInteractive();
    this.onChange?.(true);

    const panel = this.scene.add.container(640, 360);
    const g = this.scene.add.graphics();
    drawPanel(g, -o.w / 2, -o.h / 2, o.w, o.h, { radius: 34, shadow: true, shadowAlpha: 0.22 });
    // декоративная внутренняя рамка
    g.lineStyle(2, 0xf6dccd, 0.9);
    g.strokeRoundedRect(-o.w / 2 + 10, -o.h / 2 + 10, o.w - 20, o.h - 20, 26);
    panel.add(g);

    const content = this.scene.add.container(0, 0);
    panel.add(content);
    o.build(content, o.w, o.h);

    // Сама панель перехватывает нажатия: клик по её фону (заголовок, подписи, пустое место)
    // не должен «проваливаться» на затемнение и закрывать окно. Кнопки-потомки лежат выше
    // панели в порядке отрисовки и получают ввод первыми, поэтому их это не задевает.
    panel.setSize(o.w, o.h);
    panel.setInteractive(new Phaser.Geom.Rectangle(0, 0, o.w, o.h), Phaser.Geom.Rectangle.Contains);
    panel.on(
      'pointerdown',
      (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
      },
    );

    panel.setScale(0.82);
    panel.setAlpha(0);
    this.root.add(panel);
    this.panel = panel;
    this.scene.tweens.add({ targets: panel, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
    audio.play('open');
  }

  close(): void {
    if (this.currentName === null) return;
    audio.play('close');
    this.finishClose();
  }

  /** Закрыть без звука и анимации (например, при переходе к следующему окну). */
  closeSilent(): void {
    const cb = this.onCloseCb;
    const after = this.afterCloseCb;
    this.onCloseCb = undefined;
    this.afterCloseCb = undefined;
    this.primaryAction = null;
    this.currentName = null;
    this.dim.disableInteractive();
    this.destroyPanel();
    this.stale.forEach((p) => {
      disableInputDeep(p);
      p.destroy();
    });
    this.stale = [];
    this.root.setVisible(false);
    this.panelHeight = 0;
    this.onChange?.(false);
    cb?.();
    after?.();
  }

  private finishClose(): void {
    const cb = this.onCloseCb;
    const after = this.afterCloseCb;
    this.onCloseCb = undefined;
    this.afterCloseCb = undefined;
    this.primaryAction = null;
    this.currentName = null;
    // сразу снимаем перехват ввода: даже если анимация закрытия ещё идёт,
    // клики по HUD больше не блокируются
    this.dim.disableInteractive();
    const panel = this.panel;
    this.panel = null;
    if (panel) {
      // у закрывающейся панели сразу отключаем ввод, чтобы «умирающие» кнопки
      // не перехватывали клики по только что открытому следующему окну
      disableInputDeep(panel);
      this.stale.push(panel);
      this.scene.tweens.add({
        targets: panel,
        scale: 0.9,
        alpha: 0,
        duration: 140,
        ease: 'Quad.easeIn',
        onComplete: () => {
          const idx = this.stale.indexOf(panel);
          if (idx >= 0) this.stale.splice(idx, 1);
          panel.destroy();
          if (this.panel === null && this.currentName === null && this.stale.length === 0) this.root.setVisible(false);
          after?.();
        },
      });
    } else if (this.currentName === null) {
      this.root.setVisible(false);
      after?.();
    }
    this.panelHeight = 0;
    this.onChange?.(false);
    cb?.();
  }

  private destroyPanel(): void {
    if (this.panel) {
      disableInputDeep(this.panel);
      this.panel.destroy();
      this.panel = null;
    }
  }
}

/** Всплывающее уведомление вверху экрана. */
const activeToasts = new Set<Phaser.GameObjects.Container>();

/** Убирает активные тосты сцены (вызывается при открытии модального окна, чтобы они не перекрывали заголовок). */
export function dismissToasts(scene: Phaser.Scene): void {
  for (const t of [...activeToasts]) {
    if (t.scene !== scene) continue;
    activeToasts.delete(t);
    scene.tweens.killTweensOf(t);
    t.destroy();
  }
}

export function showToast(scene: Phaser.Scene, message: string, opts: { color?: ButtonColor; icon?: string; y?: number; duration?: number } = {}): void {
  const color = opts.color ?? 'cream';
  const p = BUTTON_COLORS[color];
  const y = opts.y ?? 84;
  // тост привязан к экрану: компенсируем панораму/масштаб камеры салона (viewport.overlay)
  const ov = viewport.overlay;
  const oy = ov.cy - WORLD_CY / ov.z;
  const startWorld = ov.cx;
  const targetY = oy + y / ov.z;
  const c = scene.add.container(startWorld, oy + (y - 120) / ov.z).setScale(1 / ov.z).setDepth(3100);
  activeToasts.add(c);
  c.once('destroy', () => activeToasts.delete(c));
  const txt = scene.add.text(0, 0, message, textStyle(22, p.text === '#FFFFFF' ? COLORS.brown : p.text, { align: 'center', wordWrap: { width: 760 } }));
  txt.setResolution(viewport.textResolution);
  txt.setOrigin(0.5);
  const w = Math.min(900, txt.width + (opts.icon ? 100 : 64));
  const g = scene.add.graphics();
  const fill = Phaser.Display.Color.HexStringToColor(p.top).color;
  g.fillStyle(0x6b3f52, 0.2);
  g.fillRoundedRect(-w / 2, -26, w, 54, 27);
  g.fillStyle(fill, 0.97);
  g.fillRoundedRect(-w / 2, -28, w, 52, 26);
  g.lineStyle(3, Phaser.Display.Color.HexStringToColor(p.edge).color, 1);
  g.strokeRoundedRect(-w / 2, -28, w, 52, 26);
  c.add(g);
  if (opts.icon) {
    const ic = scene.add.image(-w / 2 + 32, -2, opts.icon);
    ic.setDisplaySize(32, 32);
    c.add(ic);
    txt.setX(16);
  }
  c.add(txt);
  const dur = opts.duration ?? 2200;
  scene.tweens.add({ targets: c, y: targetY, duration: 300, ease: 'Back.easeOut' });
  scene.time.delayedCall(dur, () => {
    if (!c.active || !c.scene) return;
    const outY = oy + (-70 - WORLD_CY) / ov.z;
    scene.tweens.add({ targets: c, y: outY, alpha: 0, duration: 280, ease: 'Quad.easeIn', onComplete: () => c.destroy() });
  });
}

/** Круглая иконка-кнопка (звук, пауза, настройки). */
export function iconButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  icon: string,
  onClick: () => void,
  opts: { size?: number; bg?: string; silent?: boolean } = {},
): Phaser.GameObjects.Container {
  const size = opts.size ?? 50;
  const r = size / 2 - 2;
  const c = scene.add.container(x, y);
  const fill = Phaser.Display.Color.HexStringToColor(opts.bg ?? '#FFF3E8').color;
  // v1.34: круглая подложка — запечённая текстура (круглые фигуры Graphics были заметны в профиле кадра)
  c.add(
    bakePanel(scene, `ibtn_${size}_${(opts.bg ?? 'FFF3E8').replace('#', '')}`, { x: -r - 3, y: -r - 2, w: r * 2 + 6, h: r * 2 + 8 }, (g) => {
      g.fillStyle(0x6b3f52, 0.22);
      g.fillCircle(0, 3, r);
      g.fillStyle(fill, 0.97);
      g.fillCircle(0, 0, r);
      g.lineStyle(3, 0xe3b6a4, 1);
      g.strokeCircle(0, 0, r);
      g.fillStyle(0xffffff, 0.4);
      g.fillEllipse(-r * 0.18, -r * 0.5, r * 0.9, r * 0.42);
    }),
  );
  const img = scene.add.image(0, 0, icon);
  const icSize = Math.round(size * 0.62);
  img.setDisplaySize(icSize, icSize);
  c.add(img);
  c.setSize(size, size);
  c.setInteractive(new Phaser.Geom.Rectangle(0, 0, size, size), Phaser.Geom.Rectangle.Contains);
  c.input!.cursor = 'pointer';
  c.on('pointerover', () => scene.tweens.add({ targets: c, scale: 1.08, duration: 100 }));
  c.on('pointerout', () => scene.tweens.add({ targets: c, scale: 1, duration: 100 }));
  c.on('pointerdown', () => scene.tweens.add({ targets: c, scale: 0.93, duration: 70, yoyo: true }));
  c.on('pointerup', () => {
    if (!opts.silent) audio.play('click');
    onClick();
  });
  return c;
}

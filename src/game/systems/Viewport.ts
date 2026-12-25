import type Phaser from 'phaser';

/**
 * Адаптивная система отображения.
 *
 * Мир игры живёт в «дизайновых» координатах: безопасная зона 1280×720
 * с центром в (640, 360). Камера всегда показывает её целиком и добавляет
 * «вылет» (bleed) по той оси, по которой экран шире/выше 16:9 — поэтому
 * на 20:9 телефоне, 4:3 планшете или 21:9 мониторе нет чёрных полей.
 *
 * Буфер canvas масштабируется с учётом devicePixelRatio (до 2560 px по
 * большей стороне), так что картинка и текст остаются чёткими.
 */

export const DESIGN_W = 1280;
export const DESIGN_H = 720;
export const WORLD_CX = 640;
export const WORLD_CY = 360;
/** Максимальный размер буфера рендера (по большей стороне). */
const MAX_RENDER = 2560;

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface Layout {
  /** Размер контейнера в CSS-пикселях. */
  cssW: number;
  cssH: number;
  /** Размер буфера canvas в пикселях. */
  canvasW: number;
  canvasH: number;
  /** Пикселей буфера на 1 CSS-пиксель. */
  dpr: number;
  /** Пикселей буфера на 1 мировую единицу. */
  zoom: number;
  /** Видимая область мира (в мировых единицах). */
  left: number;
  top: number;
  right: number;
  bottom: number;
  worldW: number;
  worldH: number;
  /** Малый экран (телефон / невысокое окно) → компактный крупный HUD. */
  compact: boolean;
}

function measureCss(): { w: number; h: number } {
  const vv = window.visualViewport;
  const w = Math.round(vv?.width ?? window.innerWidth);
  const h = Math.round(vv?.height ?? window.innerHeight);
  return { w: Math.max(320, w), h: Math.max(240, h) };
}

export function computeLayout(cssW: number, cssH: number): Layout {
  const rawDpr = Math.min(window.devicePixelRatio || 1, 3);
  // ограничиваем буфер по большей стороне, сохраняя пропорции
  const fit = Math.min(rawDpr, MAX_RENDER / Math.max(cssW, cssH));
  const dpr = Math.max(0.5, fit);
  const canvasW = Math.max(640, Math.round(cssW * dpr));
  const canvasH = Math.max(360, Math.round(cssH * dpr));
  const zoom = Math.min(canvasW / DESIGN_W, canvasH / DESIGN_H);
  const worldW = canvasW / zoom;
  const worldH = canvasH / zoom;
  const left = WORLD_CX - worldW / 2;
  const right = WORLD_CX + worldW / 2;
  const top = WORLD_CY - worldH / 2;
  const bottom = WORLD_CY + worldH / 2;
  const compact = cssH < 480;
  return { cssW, cssH, canvasW, canvasH, dpr, zoom, left, top, right, bottom, worldW, worldH, compact };
}

/**
 * Экранная «подложка» поверх подвижной камеры (модальные окна, тосты, карточка заказа).
 * Камера салона умеет панорамировать и масштабироваться; объекты интерфейса живут
 * в неподвижных координатах раскладки 1280×720 и переносятся в мир так:
 *   world = center + (design - (640, 360)) / z,
 * где center — центр обзора камеры, z — её масштаб относительно базового.
 * В меню и на других сценах значения по умолчанию дают тождественное преобразование.
 */
export interface OverlayView {
  cx: number;
  cy: number;
  z: number;
}

/** Глобальное состояние раскладки (единый источник правды для всех систем). */
export const viewport = {
  layout: computeLayout(1280, 720),
  /** Текущее преобразование экранных координат поверх камеры (см. OverlayView). */
  overlay: { cx: WORLD_CX, cy: WORLD_CY, z: 1 } as OverlayView,
  /** Масштаб интерфейса: на телефонах HUD крупнее. */
  get uiScale(): number {
    return this.layout.compact ? 1.3 : 1;
  },
  /** Разрешение рендера текста Phaser для текущего экрана. */
  get textResolution(): number {
    return Math.min(2.5, Math.max(1, this.layout.zoom));
  },
  /** Видимая область мира. */
  get rect(): Rect {
    const l = this.layout;
    return { left: l.left, top: l.top, right: l.right, bottom: l.bottom };
  },
  refresh(): { layout: Layout; prev: Layout } {
    const prev = this.layout;
    const { w, h } = measureCss();
    this.layout = computeLayout(w, h);
    return { layout: this.layout, prev };
  },
};

/** Применяет масштаб/центр к камере под текущую раскладку. */
export function applyCamera(cam: Phaser.Cameras.Scene2D.Camera, layout: Layout = viewport.layout): void {
  cam.setZoom(layout.zoom);
  cam.centerOn(WORLD_CX, WORLD_CY);
}

/** Сброс «экранной подложки» в тождественное преобразование (меню и другие сцены). */
export function resetOverlay(): void {
  viewport.overlay.cx = WORLD_CX;
  viewport.overlay.cy = WORLD_CY;
  viewport.overlay.z = 1;
}

/** Полезная функция для канвас-размеров: css-пиксели → буфер. */
export function snapLayoutOnCanvas(
  canvas: HTMLCanvasElement,
  game: Phaser.Game,
  layout: Layout,
): void {
  if (game.scale.width !== layout.canvasW || game.scale.height !== layout.canvasH) {
    game.scale.resize(layout.canvasW, layout.canvasH);
  }
  canvas.style.width = `${layout.cssW}px`;
  canvas.style.height = `${layout.cssH}px`;
  canvas.style.left = '0px';
  canvas.style.top = '0px';
  canvas.style.position = 'absolute';
  // пересчитываем canvasBounds и displayScale — иначе Phaser неверно переводит
  // координаты указателя в пиксели буфера (ломается ввод после resize/DPR)
  game.scale.refresh();
}

/** Полноэкранный режим (в мобильном браузере убирает адресную строку и панели). */
export function requestFullscreen(): void {
  try {
    if (document.fullscreenElement) return;
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };
    const req = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
    if (req && typeof (req as Promise<void>).then === 'function') {
      void (req as Promise<void>)
        .then(() => {
          try {
            const so = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
            const lockPromise = so?.lock?.('landscape');
            // на десктопе/в headless lock() может отклоняться — глушим, чтобы не было unhandled rejection
            if (lockPromise && typeof (lockPromise as Promise<void>).catch === 'function') {
              void (lockPromise as Promise<void>).catch(() => undefined);
            }
          } catch {
            /* блокировка ориентации не поддерживается */
          }
        })
        .catch(() => undefined);
    }
  } catch {
    /* полноэкранный режим недоступен */
  }
}

export function exitFullscreen(): void {
  try {
    if (document.fullscreenElement) void document.exitFullscreen?.();
  } catch {
    /* ignore */
  }
}

export function toggleFullscreen(): void {
  if (document.fullscreenElement) exitFullscreen();
  else requestFullscreen();
}

/** Сенсорное устройство (телефон/планшет)? */
export function isTouchDevice(): boolean {
  try {
    return (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
  } catch {
    return false;
  }
}

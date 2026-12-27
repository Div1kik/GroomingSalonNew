import type Phaser from 'phaser';

/** Мини-помощники для генерации SVG-текстур. Все иллюстрации рисуются кодом. */

export interface SvgDef {
  key: string;
  svg: string;
  w: number;
  h: number;
}

export const svgUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

/**
 * Повышает разрешение растровой текстуры SVG в `factor` раз без изменения
 * viewBox: вектор растеризуется сразу в большем размере и остаётся чётким
 * на HiDPI-экранах и при zoom камеры до 2×.
 */
export function hires(def: SvgDef, factor: number): SvgDef {
  const svg = def.svg.replace(
    /<svg ([^>]*?)width="([\d.]+)" height="([\d.]+)" viewBox="([^"]+)"/,
    (_m, attrs: string, w: string, h: string, viewBox: string) =>
      `<svg ${attrs}width="${Math.round(Number(w) * factor)}" height="${Math.round(Number(h) * factor)}" viewBox="${viewBox}"`,
  );
  return { key: def.key, svg, w: Math.round(def.w * factor), h: Math.round(def.h * factor) };
}

/**
 * Загружает SVG в TextureManager как изображение (асинхронно).
 * v1.20: перед загрузкой в WebGL картинка декодируется (img.decode) — иначе растеризация SVG
 * происходит синхронно внутри texImage2D и вешает кадр на сотни миллисекунд.
 */
const inflight = new Map<string, Promise<void>>();

export function addSvgTexture(scene: Phaser.Scene, key: string, svg: string): Promise<void> {
  if (scene.textures.exists(key)) return Promise.resolve();
  // одна и та же текстура может запрашиваться из разных мест (меню, фоновая догрузка, мини-игры) —
  // не создаём её дважды параллельно (v1.21)
  const busy = inflight.get(key);
  if (busy) return busy;
  const job = new Promise<void>((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    const commit = (): void => {
      try {
        if (!scene.textures.exists(key)) scene.textures.addImage(key, img);
      } catch (err) {
        console.warn('[texture] add failed', key, err);
      }
      resolve();
    };
    img.onload = () => {
      // асинхронное декодирование вне главного потока (где поддерживается); при ошибке — как раньше
      if (typeof img.decode === 'function') img.decode().then(commit, commit);
      else commit();
    };
    img.onerror = () => {
      console.warn('[texture] load failed', key);
      resolve();
    };
    img.src = svgUrl(svg);
  }).finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, job);
  return job;
}

export function svgDoc(w: number, h: number, body: string, defs = ''): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${
    defs ? `<defs>${defs}</defs>` : ''
  }${body}</svg>`;
}

/** Линейный градиент. stops: [offset, color, opacity?]. */
export function lin(
  id: string,
  stops: Array<[number | string, string, number?]>,
  x1 = 0,
  y1 = 0,
  x2 = 0,
  y2 = 1,
): string {
  const s = stops
    .map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op !== undefined ? ` stop-opacity="${op}"` : ''}/>`)
    .join('');
  return `<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${s}</linearGradient>`;
}

/** Радиальный градиент. */
export function rad(
  id: string,
  stops: Array<[number | string, string, number?]>,
  cx = 0.5,
  cy = 0.5,
  r = 0.5,
  fx?: number,
  fy?: number,
): string {
  const s = stops
    .map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op !== undefined ? ` stop-opacity="${op}"` : ''}/>`)
    .join('');
  return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}"${fx !== undefined ? ` fx="${fx}" fy="${fy ?? fy}"` : ''}>${s}</radialGradient>`;
}

/** Мягкая тень через feDropShadow. */
export function dropShadow(id: string, dy = 6, blur = 7, color = '#8a4b4b', opacity = 0.25): string {
  return `<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${blur}" flood-color="${color}" flood-opacity="${opacity}"/></filter>`;
}

/** Размытие (для свечения/дымки). */
export function blurFilter(id: string, std: number): string {
  return `<filter id="${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${std}"/></filter>`;
}

/* ------------------ готовые фрагменты форм ------------------ */

export const HEART_PATH =
  'M32 55 C11 41 6 27 16 18.5 C23.5 12 32 18 32 25 C32 18 40.5 12 48 18.5 C58 27 53 41 32 55 Z';

export const STAR_PATH =
  'M32 9 L38.2 24.5 L54.8 25.6 L42 36.2 L46.1 52.4 L32 43.5 L17.9 52.4 L22 36.2 L9.2 25.6 L25.8 24.5 Z';

/** Лапка (paw) в системе 64x64 с центром (32, 34). */
export const PAW_SHAPES =
  '<ellipse cx="32" cy="42" rx="13.5" ry="10.5"/><ellipse cx="15.5" cy="29" rx="5.4" ry="7.2" transform="rotate(-22 15.5 29)"/><ellipse cx="25.5" cy="20" rx="5.4" ry="7.4" transform="rotate(-7 25.5 20)"/><ellipse cx="38.5" cy="20" rx="5.4" ry="7.4" transform="rotate(7 38.5 20)"/><ellipse cx="48.5" cy="29" rx="5.4" ry="7.2" transform="rotate(22 48.5 29)"/>';

/** Группа с лапкой, отмасштабированная и сдвинутая. */
export function paw(cx: number, cy: number, size: number, fill: string, extra = ''): string {
  const s = size / 64;
  return `<g transform="translate(${cx - 32 * s} ${cy - 34 * s}) scale(${s})" fill="${fill}" ${extra}>${PAW_SHAPES}</g>`;
}

/** Сердечко, отмасштабированное и сдвинутое. */
export function heart(cx: number, cy: number, size: number, fill: string, extra = ''): string {
  const s = size / 64;
  return `<path d="${HEART_PATH}" transform="translate(${cx - 32 * s} ${cy - 32 * s}) scale(${s})" fill="${fill}" ${extra}/>`;
}

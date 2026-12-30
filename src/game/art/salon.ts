import { svgDoc, lin, rad, dropShadow, blurFilter, paw, heart, type SvgDef } from './svg';
import type { ThemeId } from '../types';
import type { StyleId, ZoneId } from '../data/renovation';

/* =========================================================================
 *  Фон салона «Лапки и бантики»: 1280×720, 4 варианта освещения
 *  (утро / день / вечер / ночь) + слои декора за улучшение «Уютный интерьер».
 * ========================================================================= */

interface Palette {
  wallTop: string;
  wallBot: string;
  pattern: string;
  wainscot: string;
  wainscotLight: string;
  wainscotLine: string;
  floorA: string;
  floorB: string;
  floorLine: string;
  baseboard: string;
  skyTop: string;
  skyBot: string;
  sun: string;
  sunGlow: string;
  cloud: string;
  cloudShade: string;
  hills: [string, string, string];
  beam: string;
  beamOp: number;
  curtainA: string;
  curtainB: string;
  frame: string;
  wood: string;
  woodDark: string;
  lampGlow: number;
  rugA: string;
  rugB: string;
  leafA: string;
  leafB: string;
  pot: string;
  sunY: number;
  night: boolean;
  vignette: string;
  vignetteOp: number;
}

const PALETTES: Record<ThemeId, Palette> = {
  morning: {
    wallTop: '#FDF0E4',
    wallBot: '#F9DFD6',
    pattern: '#F3C9C0',
    wainscot: '#FBEAE0',
    wainscotLight: '#FFF6EF',
    wainscotLine: '#E7C2B5',
    floorA: '#F2D0AC',
    floorB: '#E3B98F',
    floorLine: '#D09F76',
    baseboard: '#FFF7F0',
    skyTop: '#A6DBFF',
    skyBot: '#FFE9C9',
    sun: '#FFD27A',
    sunGlow: '#FFEDBE',
    cloud: '#FFFFFF',
    cloudShade: '#E4F0FB',
    hills: ['#CDE8DB', '#B4D9CD', '#F3D2BE'],
    beam: '#FFF0C4',
    beamOp: 0.55,
    curtainA: '#FFD6E1',
    curtainB: '#F7A9C0',
    frame: '#FFFBF5',
    wood: '#F4D2AE',
    woodDark: '#D9A57E',
    lampGlow: 0.3,
    rugA: '#FDE4E7',
    rugB: '#F9C9D4',
    leafA: '#A9E0B4',
    leafB: '#6FC28C',
    pot: '#F7A9A0',
    sunY: 0.33,
    night: false,
    vignette: '#FFD9B8',
    vignetteOp: 0.0,
  },
  day: {
    wallTop: '#EFF9F3',
    wallBot: '#D9EFE5',
    pattern: '#CBE6DA',
    wainscot: '#F5FBF8',
    wainscotLight: '#FFFFFF',
    wainscotLine: '#C7E1D6',
    floorA: '#F5D8B8',
    floorB: '#E7C099',
    floorLine: '#D2A177',
    baseboard: '#FFFFFF',
    skyTop: '#8FD3FF',
    skyBot: '#DFF4FF',
    sun: '#FFE27A',
    sunGlow: '#FFF6CE',
    cloud: '#FFFFFF',
    cloudShade: '#DDEBF8',
    hills: ['#B9E2D0', '#9FD3C6', '#F2D9C6'],
    beam: '#FFFFFF',
    beamOp: 0.42,
    curtainA: '#FFE1EB',
    curtainB: '#F9B6CB',
    frame: '#FFFFFF',
    wood: '#F4D6B4',
    woodDark: '#D9A982',
    lampGlow: 0.18,
    rugA: '#FDECEA',
    rugB: '#FAD2D8',
    leafA: '#A4E2AE',
    leafB: '#64BE86',
    pot: '#F7B1A8',
    sunY: 0.27,
    night: false,
    vignette: '#FFE8D0',
    vignetteOp: 0.0,
  },
  evening: {
    wallTop: '#F8E0CC',
    wallBot: '#EEBFB8',
    pattern: '#E6B0AA',
    wainscot: '#F6DCCD',
    wainscotLight: '#FFE9DB',
    wainscotLine: '#D9A79C',
    floorA: '#EAC09A',
    floorB: '#D6A47E',
    floorLine: '#BD8B6A',
    baseboard: '#FFEFE3',
    skyTop: '#FF9E7A',
    skyBot: '#FFDCA6',
    sun: '#FF9A5A',
    sunGlow: '#FFC78F',
    cloud: '#FFE3D1',
    cloudShade: '#F2B2A2',
    hills: ['#D9A9A8', '#C796A0', '#F0B99E'],
    beam: '#FFB680',
    beamOp: 0.5,
    curtainA: '#F9C4D0',
    curtainB: '#E88CA8',
    frame: '#FFF4EA',
    wood: '#EBC3A0',
    woodDark: '#CC9670',
    lampGlow: 0.6,
    rugA: '#F6D4D1',
    rugB: '#EFB2B9',
    leafA: '#9ACA9A',
    leafB: '#6BAA74',
    pot: '#EE9A8E',
    sunY: 0.6,
    night: false,
    vignette: '#B05A4A',
    vignetteOp: 0.2,
  },
  night: {
    wallTop: '#4C5189',
    wallBot: '#3B3F70',
    pattern: '#5A609C',
    wainscot: '#545A93',
    wainscotLight: '#636AA6',
    wainscotLine: '#373B6A',
    floorA: '#6C5D7C',
    floorB: '#564967',
    floorLine: '#443856',
    baseboard: '#8287C0',
    skyTop: '#101840',
    skyBot: '#3A4A90',
    sun: '#FFF1B8',
    sunGlow: '#BFCBFF',
    cloud: '#7C86C6',
    cloudShade: '#5A65A8',
    hills: ['#2C3464', '#39427A', '#4B5088'],
    beam: '#BFD0FF',
    beamOp: 0.22,
    curtainA: '#7C7AB8',
    curtainB: '#5D5C9E',
    frame: '#CBCDF2',
    wood: '#8E7FA4',
    woodDark: '#6A5C82',
    lampGlow: 1.0,
    rugA: '#6E6390',
    rugB: '#8C78AC',
    leafA: '#6E9A8E',
    leafB: '#4A7A78',
    pot: '#B08C9E',
    sunY: 0.27,
    night: true,
    vignette: '#0F1338',
    vignetteOp: 0.38,
  },
};

function cloud(cx: number, cy: number, s: number, a: string, b: string, op = 1): string {
  return `<g transform="translate(${cx} ${cy}) scale(${s})" opacity="${op}">
    <ellipse cx="2" cy="8" rx="34" ry="14" fill="${b}"/>
    <ellipse cx="-18" cy="2" rx="18" ry="14" fill="${a}"/>
    <ellipse cx="10" cy="-6" rx="22" ry="18" fill="${a}"/>
    <ellipse cx="28" cy="3" rx="16" ry="12" fill="${a}"/>
  </g>`;
}

function windowSvg(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  p: Palette,
  variant: number,
  /** Солнце/луна рисуются только в одном окне — остальные показывают небо, облака и холмы. */
  withSun: boolean,
): { defs: string; body: string } {
  const r = w / 2;
  const defs = `
    <clipPath id="wc${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/></clipPath>
    ${lin(`sky${id}`, [
      [0, p.skyTop],
      [1, p.skyBot],
    ])}
    ${rad(`sun${id}`, [
      [0, p.sunGlow, 0.95],
      [0.45, p.sunGlow, 0.45],
      [1, p.sunGlow, 0],
    ])}
    ${lin(`fr${id}`, [
      [0, '#FFFFFF'],
      [0.5, p.frame],
      [1, p.wainscotLight],
    ])}
    ${lin(`cur${id}`, [
      [0, p.curtainA],
      [1, p.curtainB],
    ])}
  `;

  const sunX = variant === 0 ? x + w * 0.66 : x + w * 0.34;
  const sunY = y + h * p.sunY;
  let sky = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#sky${id})"/>`;
  if (withSun) {
    // солнце / луна — только в одном окне
    sky += `<circle cx="${sunX}" cy="${sunY}" r="86" fill="url(#sun${id})"/>`;
    if (p.night) {
      // луна-полумесяц + звёзды
      sky += `<g transform="translate(${sunX} ${sunY})">
        <path d="M8 -22 A24 24 0 1 0 22 10 A19 19 0 1 1 8 -22 Z" fill="${p.sun}"/>
        <circle cx="-52" cy="-34" r="2.2" fill="#FFF6D0"/><circle cx="40" cy="-44" r="1.8" fill="#FFF6D0"/>
        <circle cx="54" cy="26" r="2" fill="#FFF6D0"/><circle cx="-44" cy="28" r="1.6" fill="#FFF6D0"/>
        <circle cx="-16" cy="-52" r="1.5" fill="#FFF6D0"/><circle cx="22" cy="44" r="1.4" fill="#FFF6D0"/>
        <path d="M-28 -10 l1.6 3.6 3.8 .6 -2.8 2.7 .7 3.9 -3.6 -1.9 -3.6 1.9 .7 -3.9 -2.8 -2.7 3.8 -.6z" fill="#FFF6D0" opacity="0.9"/>
      </g>`;
    } else {
      sky += `<circle cx="${sunX}" cy="${sunY}" r="24" fill="${p.sun}"/>
        <circle cx="${sunX - 8}" cy="${sunY - 8}" r="8" fill="#FFFFFF" opacity="0.45"/>`;
    }
  } else if (p.night) {
    // в остальных окнах ночью — только звёзды
    sky += `<g fill="#FFF6D0"><circle cx="${x + w * 0.3}" cy="${y + h * 0.22}" r="2" opacity="0.85"/><circle cx="${x + w * 0.68}" cy="${y + h * 0.16}" r="1.6" opacity="0.7"/><circle cx="${x + w * 0.5}" cy="${y + h * 0.32}" r="1.4" opacity="0.6"/><circle cx="${x + w * 0.82}" cy="${y + h * 0.36}" r="1.2" opacity="0.55"/></g>`;
  }
  // облака
  if (variant === 0) {
    sky += cloud(x + w * 0.3, y + h * 0.34, 0.72, p.cloud, p.cloudShade, p.night ? 0.7 : 0.95);
    sky += cloud(x + w * 0.72, y + h * 0.56, 0.55, p.cloud, p.cloudShade, p.night ? 0.55 : 0.85);
    sky += cloud(x + w * 0.2, y + h * 0.72, 0.4, p.cloud, p.cloudShade, p.night ? 0.45 : 0.7);
  } else {
    sky += cloud(x + w * 0.74, y + h * 0.4, 0.68, p.cloud, p.cloudShade, p.night ? 0.7 : 0.95);
    sky += cloud(x + w * 0.28, y + h * 0.58, 0.58, p.cloud, p.cloudShade, p.night ? 0.55 : 0.85);
    sky += cloud(x + w * 0.78, y + h * 0.74, 0.38, p.cloud, p.cloudShade, p.night ? 0.45 : 0.7);
  }
  // далёкие холмы и крыши
  sky += `<path d="M${x} ${y + h * 0.84} Q ${x + w * 0.24} ${y + h * 0.68} ${x + w * 0.5} ${y + h * 0.82} T ${x + w} ${y + h * 0.78} V${y + h} H${x} Z" fill="${p.hills[0]}"/>`;
  sky += `<path d="M${x} ${y + h * 0.9} Q ${x + w * 0.3} ${y + h * 0.78} ${x + w * 0.62} ${y + h * 0.9} T ${x + w} ${y + h * 0.86} V${y + h} H${x} Z" fill="${p.hills[1]}"/>`;
  // домики с огоньками
  const bx = variant === 0 ? x + w * 0.12 : x + w * 0.58;
  const by = y + h * 0.86;
  sky += `<g transform="translate(${bx} ${by})">
    <rect x="0" y="-22" width="26" height="24" rx="3" fill="${p.hills[2]}"/>
    <path d="M-3 -22 L13 -36 L29 -22 Z" fill="${p.hills[2]}"/>
    <rect x="30" y="-16" width="20" height="18" rx="3" fill="${p.hills[2]}"/>
    <path d="M28 -16 L40 -28 L52 -16 Z" fill="${p.hills[2]}"/>
    <rect x="6" y="-15" width="7" height="8" rx="1.5" fill="${p.night ? '#FFE08A' : '#FFF6E4'}"/>
    <rect x="37" y="-10" width="6" height="7" rx="1.5" fill="${p.night ? '#FFE08A' : '#FFF6E4'}"/>
  </g>`;

  const body = `
    <!-- тень окна -->
    <rect x="${x - 12}" y="${y - 4}" width="${w + 24}" height="${h + 26}" rx="${r + 12}" fill="#6B3F52" opacity="0.12" filter="url(#soft)"/>
    <!-- стекло -->
    <g clip-path="url(#wc${id})">${sky}</g>
    <!-- блик на стекле -->
    <g clip-path="url(#wc${id})">
      <path d="M${x + w * 0.12} ${y + h * 0.08} L${x + w * 0.34} ${y + h * 0.02} L${x + w * 0.2} ${y + h * 0.5} L${x + w * 0.04} ${y + h * 0.5} Z" fill="#FFFFFF" opacity="0.16"/>
      <path d="M${x + w * 0.42} ${y + h * 0.02} L${x + w * 0.52} ${y + h * 0.02} L${x + w * 0.36} ${y + h * 0.5} L${x + w * 0.28} ${y + h * 0.5} Z" fill="#FFFFFF" opacity="0.12"/>
    </g>
    <!-- рама -->
    <rect x="${x - 7}" y="${y - 7}" width="${w + 14}" height="${h + 14}" rx="${r + 7}" fill="none" stroke="url(#fr${id})" stroke-width="14"/>
    <rect x="${x - 7}" y="${y - 7}" width="${w + 14}" height="${h + 14}" rx="${r + 7}" fill="none" stroke="${p.wainscotLine}" stroke-width="2.5" opacity="0.75"/>
    <!-- переплёт -->
    <path d="M${x + w / 2} ${y + 2} V${y + h - 2}" stroke="url(#fr${id})" stroke-width="8" stroke-linecap="round"/>
    <path d="M${x + 2} ${y + h * 0.52} H${x + w - 2}" stroke="url(#fr${id})" stroke-width="8" stroke-linecap="round"/>
    <path d="M${x + w / 2 - 2} ${y + 6} V${y + h - 4}" stroke="#FFFFFF" stroke-width="2" opacity="0.7"/>
    <!-- подоконник -->
    <rect x="${x - 24}" y="${y + h - 6}" width="${w + 48}" height="18" rx="9" fill="url(#fr${id})" stroke="${p.wainscotLine}" stroke-width="2.5"/>
    <rect x="${x - 10}" y="${y + h + 12}" width="${w + 20}" height="8" rx="4" fill="#6B3F52" opacity="0.12" filter="url(#soft)"/>
    <!-- шторы -->
    <g>
      <path d="M${x - 34} ${y - 14} H${x + 26} C${x + 22} ${y + h * 0.3} ${x + 40} ${y + h * 0.55} ${x + 22} ${y + h * 0.8} C${x + 26} ${y + h * 0.92} ${x + 18} ${y + h + 4} ${x + 12} ${y + h + 10} H${x - 34} Z" fill="url(#cur${id})" stroke="${p.curtainB}" stroke-width="2.5"/>
      <path d="M${x - 18} ${y - 8} C${x - 14} ${y + h * 0.35} ${x - 2} ${y + h * 0.62} ${x - 14} ${y + h + 4}" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.35" stroke-linecap="round"/>
      <path d="M${x + 2} ${y - 8} C${x + 6} ${y + h * 0.3} ${x + 14} ${y + h * 0.62} ${x + 4} ${y + h + 4}" stroke="${p.curtainB}" stroke-width="2.5" fill="none" opacity="0.35" stroke-linecap="round"/>
      <rect x="${x - 36}" y="${y + h * 0.64}" width="58" height="12" rx="6" fill="${p.curtainB}" transform="rotate(-6 ${x - 7} ${y + h * 0.64})"/>
      <circle cx="${x - 6}" cy="${y + h * 0.66}" r="5" fill="#FFF6EE"/>
    </g>
    <g>
      <path d="M${x + w + 34} ${y - 14} H${x + w - 26} C${x + w - 22} ${y + h * 0.3} ${x + w - 40} ${y + h * 0.55} ${x + w - 22} ${y + h * 0.8} C${x + w - 26} ${y + h * 0.92} ${x + w - 18} ${y + h + 4} ${x + w - 12} ${y + h + 10} H${x + w + 34} Z" fill="url(#cur${id})" stroke="${p.curtainB}" stroke-width="2.5"/>
      <path d="M${x + w + 18} ${y - 8} C${x + w + 14} ${y + h * 0.35} ${x + w + 2} ${y + h * 0.62} ${x + w + 14} ${y + h + 4}" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.35" stroke-linecap="round"/>
      <rect x="${x + w - 22}" y="${y + h * 0.64}" width="58" height="12" rx="6" fill="${p.curtainB}" transform="rotate(6 ${x + w + 7} ${y + h * 0.64})"/>
      <circle cx="${x + w + 6}" cy="${y + h * 0.66}" r="5" fill="#FFF6EE"/>
    </g>
    <!-- карниз -->
    <rect x="${x - 42}" y="${y - 22}" width="${w + 84}" height="10" rx="5" fill="${p.woodDark}"/>
    <circle cx="${x - 42}" cy="${y - 17}" r="8" fill="${p.woodDark}"/><circle cx="${x + w + 42}" cy="${y - 17}" r="8" fill="${p.woodDark}"/>
    <circle cx="${x - 42}" cy="${y - 17}" r="3.5" fill="${p.wood}"/><circle cx="${x + w + 42}" cy="${y - 17}" r="3.5" fill="${p.wood}"/>
  `;
  return { defs, body };
}

function plant(x: number, y: number, s: number, p: Palette, flip = 1): string {
  // Горшок стоит на y, растение тянется вверх примерно на 190*s
  return `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">
    <ellipse cx="0" cy="2" rx="46" ry="10" fill="#5A3A4A" opacity="0.18" filter="url(#soft)"/>
    <!-- листья -->
    <g stroke="${p.leafB}" stroke-width="3" stroke-linejoin="round">
      <path d="M0 -52 C-20 -86 -62 -108 -78 -140 C-44 -138 -12 -112 0 -68 Z" fill="${p.leafB}"/>
      <path d="M0 -56 C6 -96 34 -130 66 -150 C64 -112 40 -80 2 -60 Z" fill="${p.leafA}"/>
      <path d="M0 -50 C-34 -58 -70 -72 -96 -100 C-58 -102 -24 -84 0 -62 Z" fill="${p.leafA}"/>
      <path d="M0 -52 C30 -62 62 -78 88 -106 C56 -104 26 -88 2 -64 Z" fill="${p.leafB}"/>
      <path d="M0 -58 C-12 -94 -20 -128 -8 -164 C12 -134 16 -94 4 -58 Z" fill="${p.leafA}"/>
      <path d="M-8 -60 C-40 -78 -58 -96 -70 -124 C-40 -112 -18 -92 -2 -66 Z" fill="#FFFFFF" opacity="0.14"/>
    </g>
    <g stroke="${p.leafB}" stroke-width="2" fill="none" opacity="0.55" stroke-linecap="round">
      <path d="M-4 -70 C-18 -92 -40 -114 -66 -134"/><path d="M4 -70 C18 -98 38 -124 58 -142"/>
      <path d="M-4 -66 C-34 -76 -60 -86 -84 -98"/><path d="M4 -68 C30 -78 56 -90 80 -102"/>
      <path d="M2 -72 V-150"/>
    </g>
    <!-- горшок -->
    <path d="M-38 -54 H38 L30 -2 C29 6 22 10 16 10 H-16 C-22 10 -29 6 -30 -2 Z" fill="${p.pot}" stroke="#C97C74" stroke-width="3"/>
    <rect x="-42" y="-62" width="84" height="14" rx="7" fill="${p.pot}" stroke="#C97C74" stroke-width="3"/>
    <path d="M-30 -52 L-24 -10" stroke="#FFFFFF" stroke-width="5" opacity="0.35" stroke-linecap="round"/>
    ${heart(0, -27, 18, '#FFFFFF', 'opacity="0.75"')}
  </g>`;
}

/* =========================================================================
 *  Полки на стене (v1.26): доска + предметы. Раскладка предметов задана долями
 *  ширины полки, поэтому декор всегда стоит внутри доски и не выходит за её
 *  края; полки основного зала и боковых крыльев считаются одним источником
 *  правды — shelfLayout() (его же использует сцена для «живого» декора).
 * ========================================================================= */

export type ShelfZone = 'main' | 'left' | 'right';
export type ShelfKind = 0 | 1;
export type ShelfItemId = 'pump' | 'powder' | 'candle';

export interface ShelfPlacement {
  x: number;
  y: number;
  w: number;
  kind: ShelfKind;
  zone: ShelfZone;
}

export interface ShelfItemSpot {
  id: ShelfItemId;
  /** Мировые координаты центра основания предмета на доске полки. */
  x: number;
  y: number;
}

export const SHELF_Y = 262;
export const SHELF_W = 226;
const SHELF_REF_W = 226;

/**
 * Центры основания предметов в долях ширины полки (числитель — смещение в px
 * при эталонной ширине 226). Все предметы умещаются в [0, w] с зазорами.
 */
const SHELF_ITEM_FRAC = {
  // левая полка: пумповый флакон, спрей, банка с ватой (пудра), кактус, полотенца
  pump: 19 / SHELF_REF_W,
  spray: 60 / SHELF_REF_W,
  powder: 104 / SHELF_REF_W,
  cactus: 154 / SHELF_REF_W,
  towels: 202 / SHELF_REF_W,
  // правая полка: ампельное растение, два флакона, фоторамка, свеча
  plant: 36 / SHELF_REF_W,
  bottleA: 87 / SHELF_REF_W,
  bottleB: 124 / SHELF_REF_W,
  frame: 169 / SHELF_REF_W,
  candle: 208 / SHELF_REF_W,
} as const;

const CANDLE_GLOW = rad('cndGlow', [
  [0, '#FFE08A', 0.62],
  [0.55, '#FFE08A', 0.26],
  [1, '#FFE08A', 0],
]);

/* ---------------- предметы полок в локальных координатах ----------------
 * Начало координат (0, 0) — центр основания предмета (точка касания доски),
 * Y направлен вверх (отрицательные значения). Так один и тот же рисунок
 * используется и в растре фона, и в отдельной текстуре для кликов. */

function shelfPumpMarkup(): string {
  return `
    <rect x="-13" y="-52" width="26" height="52" rx="9" fill="#D9C9F5" stroke="#9F8AD6" stroke-width="2.5"/>
    <rect x="-7" y="-64" width="14" height="14" rx="4" fill="#FFF6FF" stroke="#9F8AD6" stroke-width="2.5"/>
    <path d="M1 -64 V-72 H17 V-66 H9" fill="none" stroke="#9F8AD6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="-10" y="-44" width="20" height="22" rx="5" fill="#FFF8FD"/>
    ${heart(0, -33, 14, '#F58BAE')}
    <path d="M-7 -46 V-10" stroke="#FFFFFF" stroke-width="3" opacity="0.5" stroke-linecap="round"/>`;
}

function shelfSprayMarkup(): string {
  return `
    <rect x="-15" y="-58" width="30" height="58" rx="11" fill="#A9E4D0" stroke="#5BBB9D" stroke-width="2.5"/>
    <rect x="-8" y="-72" width="16" height="16" rx="5" fill="#FFF8F0" stroke="#5BBB9D" stroke-width="2.5"/>
    <path d="M-8 -66 H-19 V-58" fill="none" stroke="#5BBB9D" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="0" cy="-32" r="9" fill="#FFFFFF" opacity="0.85"/>
    ${paw(0, -31, 14, '#5BBB9D')}
    <path d="M-10 -52 V-10" stroke="#FFFFFF" stroke-width="3" opacity="0.45" stroke-linecap="round"/>`;
}

function shelfPowderMarkup(): string {
  return `
    <rect x="-23" y="-44" width="46" height="44" rx="11" fill="#D6EFFF" stroke="#7FB8E0" stroke-width="2.5" opacity="0.95"/>
    <g fill="#FFFFFF" stroke="#C6DDF0" stroke-width="1.5"><circle cx="-10" cy="-22" r="9"/><circle cx="6" cy="-26" r="10"/><circle cx="-1" cy="-13" r="8"/><circle cx="13" cy="-14" r="7"/></g>
    <rect x="-26" y="-54" width="52" height="12" rx="6" fill="#F7A9C0" stroke="#D9738F" stroke-width="2.5"/>`;
}

function shelfCactusMarkup(): string {
  return `
    <path d="M-16 -20 H16 L12 0 H-12 Z" fill="#F7A9A0" stroke="#C97C74" stroke-width="2.5"/>
    <rect x="-19" y="-25" width="38" height="8" rx="4" fill="#F7A9A0" stroke="#C97C74" stroke-width="2.5"/>
    <path d="M0 -25 C-14 -25 -13 -44 -6 -46 C-5 -36 -2 -34 0 -34 C2 -34 5 -36 6 -46 C13 -44 14 -25 0 -25 Z" fill="#8FD3A0" stroke="#5BAA78" stroke-width="2.5"/>
    <path d="M-10 -32 C-17 -34 -17 -40 -14 -43" fill="none" stroke="#8FD3A0" stroke-width="7" stroke-linecap="round"/>
    <circle cx="0" cy="-48" r="4.5" fill="#FF9EBC"/>`;
}

function shelfTowelsMarkup(): string {
  return `
    <rect x="-20" y="-14" width="40" height="14" rx="7" fill="#FFD3DF" stroke="#E88AA6" stroke-width="2.2"/>
    <rect x="-18" y="-27" width="36" height="14" rx="7" fill="#C9F5E4" stroke="#58B99A" stroke-width="2.2"/>
    <rect x="-16" y="-40" width="32" height="14" rx="7" fill="#FFE7A8" stroke="#E0A93E" stroke-width="2.2"/>
    <path d="M-10 -33 h22 M-12 -20 h26 M-12 -7 h24" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>`;
}

function shelfPlantMarkup(p: Palette): string {
  return `
    <path d="M-18 -34 C-18 -52 18 -52 18 -34 C18 -22 -18 -22 -18 -34 Z" fill="#F6C7A8" stroke="#D19B78" stroke-width="2.5"/>
    <rect x="-21" y="-40" width="42" height="8" rx="4" fill="#F6C7A8" stroke="#D19B78" stroke-width="2.5"/>
    <g fill="${p.leafA}" stroke="${p.leafB}" stroke-width="2">
      <ellipse cx="-8" cy="-54" rx="11" ry="8" transform="rotate(-24 -8 -54)"/>
      <ellipse cx="8" cy="-56" rx="11" ry="8" transform="rotate(22 8 -56)"/>
      <ellipse cx="0" cy="-64" rx="10" ry="8"/>
      <ellipse cx="-24" cy="-42" rx="10" ry="7" transform="rotate(-30 -24 -42)"/>
      <ellipse cx="24" cy="-42" rx="10" ry="7" transform="rotate(30 24 -42)"/>
    </g>
    <g fill="${p.leafB}" stroke="${p.leafB}" stroke-width="1.5">
      <path d="M-14 -28 C-30 -12 -30 14 -20 36" fill="none" stroke-width="3"/>
      <ellipse cx="-26" cy="-8" rx="7" ry="5" transform="rotate(-30 -26 -8)"/><ellipse cx="-27" cy="8" rx="7" ry="5" transform="rotate(28 -27 8)"/>
      <ellipse cx="-22" cy="24" rx="7" ry="5" transform="rotate(-26 -22 24)"/><ellipse cx="-20" cy="38" rx="6" ry="4.5"/>
      <path d="M14 -28 C26 -10 28 16 18 44" fill="none" stroke-width="3"/>
      <ellipse cx="24" cy="-6" rx="7" ry="5" transform="rotate(30 24 -6)"/><ellipse cx="26" cy="12" rx="7" ry="5" transform="rotate(-26 26 12)"/>
      <ellipse cx="21" cy="28" rx="7" ry="5" transform="rotate(26 21 28)"/><ellipse cx="18" cy="46" rx="6" ry="4.5"/>
    </g>`;
}

function shelfBottleAMarkup(): string {
  return `
    <rect x="-13" y="-46" width="26" height="46" rx="10" fill="#FFD3DF" stroke="#E07FA0" stroke-width="2.5"/>
    <rect x="-7" y="-58" width="14" height="14" rx="4" fill="#FFF6F0" stroke="#E07FA0" stroke-width="2.5"/>
    ${heart(0, -24, 15, '#FFFFFF', 'opacity="0.85"')}
    <path d="M-8 -40 V-10" stroke="#FFFFFF" stroke-width="3" opacity="0.5" stroke-linecap="round"/>`;
}

function shelfBottleBMarkup(): string {
  return `
    <rect x="-15" y="-38" width="30" height="38" rx="9" fill="#FFF3C4" stroke="#E0B04E" stroke-width="2.5"/>
    <rect x="-11" y="-46" width="22" height="10" rx="4" fill="#E0B04E"/>
    ${paw(0, -19, 17, '#E0B04E')}
    <path d="M-9 -32 V-8" stroke="#FFFFFF" stroke-width="3" opacity="0.6" stroke-linecap="round"/>`;
}

function shelfFrameMarkup(p: Palette): string {
  return `
    <rect x="-23" y="-58" width="46" height="58" rx="8" fill="#FFF8F1" stroke="${p.woodDark}" stroke-width="4"/>
    <rect x="-16" y="-51" width="32" height="36" rx="5" fill="#FFE3EC"/>
    ${paw(0, -32, 22, '#F58BAE')}
    <path d="M-23 0 l10 -10 l10 10 Z" fill="${p.woodDark}"/>
    <path d="M23 0 l-10 -10 l-10 10 Z" fill="${p.woodDark}"/>`;
}

function shelfCandleMarkup(lit: boolean, glowId = 'cndGlow'): string {
  return `
    <rect x="-12" y="-34" width="24" height="34" rx="8" fill="#D9C9F5" stroke="#9F8AD6" stroke-width="2.5"/>
    <ellipse cx="0" cy="-34" rx="9" ry="3.5" fill="#FFF6FF" stroke="#9F8AD6" stroke-width="2"/>
    ${
      lit
        ? `<circle cx="0" cy="-47" r="16" fill="url(#${glowId})"/><path d="M0 -42 C-5 -47 -2 -52 0 -56 C2 -52 5 -47 0 -42 Z" fill="#FFC24A" stroke="#F09A1E" stroke-width="1.5"/>`
        : `<path d="M0 -34 V-41" fill="none" stroke="#6B4A55" stroke-width="2.6" stroke-linecap="round"/>`
    }`;
}

/* ---------------- отдельные текстуры предметов для кликов (v1.26) ---------------- */

/** Ключи текстур предметов полок и частиц пудры. */
export const SHELF_ITEM_KEYS = {
  pump: 'sh_item_pump',
  powder: 'sh_item_powder',
  candleLit: 'sh_item_candle_lit',
  candleOut: 'sh_item_candle_out',
  puff: 'sh_puff',
} as const;

/** Геометрия текстур предметов: размер и точка привязки (origin = ax/w, ay/h). */
export const SHELF_ITEM_ART: Record<'pump' | 'powder' | 'candle', { w: number; h: number; ax: number; ay: number }> = {
  pump: { w: 44, h: 86, ax: 22, ay: 80 },
  powder: { w: 64, h: 68, ax: 32, ay: 62 },
  candle: { w: 40, h: 74, ax: 20, ay: 68 },
};

function shelfItemDef(key: string, art: { w: number; h: number; ax: number; ay: number }, markup: string, defs = ''): SvgDef {
  return { key, w: art.w, h: art.h, svg: svgDoc(art.w, art.h, `<g transform="translate(${art.ax} ${art.ay})">${markup}</g>`, defs) };
}

/** Текстуры интерактивного декора полок (загружаются вместе с ядром текстур салона). */
export function shelfItemDefs(): SvgDef[] {
  return [
    shelfItemDef(SHELF_ITEM_KEYS.pump, SHELF_ITEM_ART.pump, shelfPumpMarkup()),
    shelfItemDef(SHELF_ITEM_KEYS.powder, SHELF_ITEM_ART.powder, shelfPowderMarkup()),
    shelfItemDef(SHELF_ITEM_KEYS.candleLit, SHELF_ITEM_ART.candle, shelfCandleMarkup(true), CANDLE_GLOW),
    shelfItemDef(SHELF_ITEM_KEYS.candleOut, SHELF_ITEM_ART.candle, shelfCandleMarkup(false)),
    {
      key: SHELF_ITEM_KEYS.puff,
      w: 24,
      h: 24,
      svg: svgDoc(
        24,
        24,
        '<circle cx="12" cy="12" r="12" fill="url(#puffG)"/>',
        rad('puffG', [
          [0, '#FFFFFF', 0.95],
          [0.55, '#FFF1F6', 0.6],
          [1, '#FFFFFF', 0],
        ]),
      ),
    },
  ];
}

/* ---------------- раскладка полок и «живых» предметов ---------------- */

/**
 * Полки в видимой области: две основные + полки боковых крыльев (расширение зала).
 * Крылья идут модулями по 522 единицы: окно (228) → простенок (294) с полкой по центру,
 * поэтому полка всегда стоит между окнами и не перекрывает их (раньше полка крыла
 * рисовалась поверх окна, т. к. шаг крыльев 330 не совпадал с шагом окон 316).
 * Функция — единый источник правды: по ней же рисуется фон и размещается интерактивный декор.
 */
export function shelfLayout(v: BgView): ShelfPlacement[] {
  const out: ShelfPlacement[] = [
    { x: 330, y: SHELF_Y, w: SHELF_W, kind: 0, zone: 'main' },
    { x: 724, y: SHELF_Y, w: SHELF_W, kind: 1, zone: 'main' },
  ];
  // правое крыло: окна на 1310 + 522k, полка в простенке после окна
  for (let k = 0, wx = 1310; wx + 262 < v.right + 60; k++, wx += 522) {
    const x = wx + 262;
    if (x + SHELF_W > v.left - 60) out.push({ x, y: SHELF_Y, w: SHELF_W, kind: k % 2 === 0 ? 1 : 0, zone: 'right' });
  }
  // левое крыло: окна на -292 - 522k, полка в простенке перед окном
  for (let k = 0, wx = -292; wx - 260 + SHELF_W > v.left - 60; k++, wx -= 522) {
    const x = wx - 260;
    if (x < v.right + 60) out.push({ x, y: SHELF_Y, w: SHELF_W, kind: k % 2 === 0 ? 0 : 1, zone: 'left' });
  }
  return out;
}

/** Интерактивные предметы на конкретной полке (мировые координаты основания). */
export function shelfItemSpots(sh: ShelfPlacement): ShelfItemSpot[] {
  if (sh.kind === 0) {
    return [
      { id: 'pump', x: sh.x + SHELF_ITEM_FRAC.pump * sh.w, y: sh.y },
      { id: 'powder', x: sh.x + SHELF_ITEM_FRAC.powder * sh.w, y: sh.y },
    ];
  }
  return [{ id: 'candle', x: sh.x + SHELF_ITEM_FRAC.candle * sh.w, y: sh.y }];
}

/**
 * Доска полки с предметами. `bakeItems = false` — интерактивные предметы
 * (пумповый флакон, банка-пудра, свеча) в фон не запекаются: их рисует сцена
 * отдельными спрайтами, чтобы они реагировали на нажатия.
 */
function shelf(
  x: number,
  y: number,
  w: number,
  p: Palette,
  kind: ShelfKind,
  bakeItems = true,
): string {
  const f = (n: number): number => x + (n / SHELF_REF_W) * w;
  const board = `<g>
    <rect x="${x}" y="${y + 12}" width="${w}" height="12" rx="6" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>
    <rect x="${x}" y="${y}" width="${w}" height="14" rx="7" fill="url(#woodGrad)" stroke="${p.woodDark}" stroke-width="2"/>
    <rect x="${x + 8}" y="${y + 2.5}" width="${w - 16}" height="4" rx="2" fill="#FFFFFF" opacity="0.35"/>
    <path d="M${x + 22} ${y + 14} l0 18 l16 -18 Z" fill="${p.woodDark}"/>
    <path d="M${x + w - 22} ${y + 14} l0 18 l-16 -18 Z" fill="${p.woodDark}"/>
  </g>`;
  const at = (cx: number, markup: string): string => `<g transform="translate(${cx} ${y})">${markup}</g>`;

  if (kind === 0) {
    return `${board}
    <g>
      ${bakeItems ? at(f(19), shelfPumpMarkup()) : ''}
      ${at(f(60), shelfSprayMarkup())}
      ${bakeItems ? at(f(104), shelfPowderMarkup()) : ''}
      ${at(f(154), shelfCactusMarkup())}
      ${at(f(202), shelfTowelsMarkup())}
    </g>`;
  }
  // правая полка: ампельное растение, флаконы, фоторамка, свеча
  return `${board}
    <g>
      ${at(f(36), shelfPlantMarkup(p))}
      ${at(f(87), shelfBottleAMarkup())}
      ${at(f(124), shelfBottleBMarkup())}
      ${at(f(169), shelfFrameMarkup(p))}
      ${bakeItems ? at(f(208), shelfCandleMarkup(true)) : ''}
    </g>`;
}

function lamp(x: number, p: Palette, gradId: string, colorB: string, cordTop = 0): string {
  const glow = 0.35 + p.lampGlow * 0.6;
  const y0 = Math.min(cordTop, 0);
  return `<g>
    <path d="M${x} ${y0} V92" stroke="${p.woodDark}" stroke-width="4"/>
    <circle cx="${x}" cy="92" r="7" fill="${p.woodDark}"/>
    <ellipse cx="${x}" cy="150" rx="70" ry="46" fill="#FFE08A" opacity="${0.18 * glow}" filter="url(#bigSoft)"/>
    <path d="M${x - 40} 134 C${x - 40} 104 ${x - 22} 92 ${x} 92 C${x + 22} 92 ${x + 40} 104 ${x + 40} 134 Z" fill="url(#${gradId})" stroke="${colorB}" stroke-width="3"/>
    <path d="M${x - 30} 112 C${x - 22} 102 ${x - 10} 98 ${x} 98" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.55" stroke-linecap="round"/>
    <ellipse cx="${x}" cy="134" rx="40" ry="9" fill="${colorB}"/>
    <ellipse cx="${x}" cy="135" rx="30" ry="6" fill="#FFF3C4"/>
    <circle cx="${x}" cy="142" r="12" fill="#FFF6D0" opacity="${0.5 + p.lampGlow * 0.4}" filter="url(#soft)"/>
  </g>`;
}

/* =========================================================================
 *  Декор за улучшение «Уютный интерьер» (уровни 1..3) — встраивается прямо в фон
 * ========================================================================= */

/**
 * Гирлянда-фестон из лампочек: две дуги по бокам от эмблемы (x 390..560 и 720..890),
 * чтобы не перекрывать эмблему салона, плафоны ламп и кашпо подвесных растений.
 */
function decorFairy(): string {
  const swags: Array<[number, number]> = [
    [392, 560],
    [720, 888],
  ];
  const colors = ['#FF9EBC', '#FFD35C', '#8FDCC4', '#B9A7E8'];
  let s = '';
  let i = 0;
  for (const [x0, x1] of swags) {
    const mid = (x0 + x1) / 2;
    s += `<path d="M ${x0} 60 Q ${mid} 90 ${x1} 60" stroke="#C9A07E" stroke-width="2.6" fill="none"/>`;
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.5) / 5;
      // квадратичная кривая Безье: y = 42*(1-t)^2 + 2*68*t*(1-t) + 42*t^2
      const bx = x0 + (x1 - x0) * t;
      const by = 60 * (1 - t) * (1 - t) + 2 * 90 * t * (1 - t) + 60 * t * t + 6;
      const c = colors[i % colors.length];
      s += `<g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)})"><circle r="14" fill="${c}" opacity="0.28" filter="url(#soft)"/><rect x="${k % 2 === 0 ? -5 : -6}" y="-7" width="${k % 2 === 0 ? 10 : 12}" height="12" rx="5" fill="${c}" stroke="#FFFFFF" stroke-width="2"/><ellipse cx="-1.5" cy="-3.4" rx="2.2" ry="1.5" fill="#FFFFFF" opacity="0.8"/></g>`;
      i++;
    }
  }
  return `<g>${s}</g>`;
}

function decorFrames(): string {
  // мини-галерея на стене под эмблемой (v1.13: освободили стену под полками для мебели игрока)
  return `
    <g filter="url(#sh)">
      ${(
        [
          [606, 250, '#FFE3EC', '#F58BAE', 'heart'],
          [674, 250, '#DDF4EC', '#63C79C', 'paw'],
        ] as Array<[number, number, string, string, string]>
      )
        .map(
          ([fx, fy, bg, fg, kind], idx) => `
        <g transform="translate(${fx} ${fy}) rotate(${(idx - 1) * 5})">
          <rect x="-25" y="-31" width="50" height="62" rx="9" fill="#FFF9F3" stroke="#E2B79E" stroke-width="4"/>
          <rect x="-18" y="-24" width="36" height="44" rx="6" fill="${bg}"/>
          ${
            kind === 'heart'
              ? heart(0, -2, 24, fg)
              : kind === 'paw'
                ? paw(0, 0, 26, fg)
                : `<path d="M0 -14 L4.4 -4.6 L14.6 -3.7 L6.8 3.4 L9 13.4 L0 8.2 L-9 13.4 L-6.8 3.4 L-14.6 -3.7 L-4.4 -4.6 Z" fill="${fg}"/>`
          }
        </g>`,
        )
        .join('')}
    </g>`;
}

function decorHangingPlants(): string {
  return `
    <g>
      <path d="M350 0 V70" stroke="#B98E76" stroke-width="3"/>
      <g transform="translate(350 70)">
        <path d="M-26 0 C-26 -22 26 -22 26 0 L20 34 C18 44 -18 44 -20 34 Z" fill="#FFF4E8" stroke="#D9B08E" stroke-width="3"/>
        <g fill="#8FD3A0" stroke="#5BAA78" stroke-width="2">
          <ellipse cx="-14" cy="-6" rx="15" ry="9" transform="rotate(-28 -14 -6)"/>
          <ellipse cx="14" cy="-8" rx="15" ry="9" transform="rotate(28 14 -8)"/>
          <ellipse cx="0" cy="-16" rx="13" ry="9"/>
        </g>
        <g fill="#6FC28C" stroke="#4E9E62" stroke-width="1.6">
          <path d="M-18 34 C-30 58 -30 88 -18 118" fill="none" stroke-width="3"/>
          <ellipse cx="-29" cy="52" rx="8" ry="5.5" transform="rotate(-30 -29 52)"/><ellipse cx="-30" cy="74" rx="8" ry="5.5" transform="rotate(28 -30 74)"/><ellipse cx="-24" cy="96" rx="8" ry="5.5" transform="rotate(-26 -24 96)"/><ellipse cx="-18" cy="118" rx="7" ry="5"/>
          <path d="M18 34 C30 58 30 92 16 124" fill="none" stroke-width="3"/>
          <ellipse cx="29" cy="54" rx="8" ry="5.5" transform="rotate(30 29 54)"/><ellipse cx="30" cy="78" rx="8" ry="5.5" transform="rotate(-28 30 78)"/><ellipse cx="24" cy="102" rx="8" ry="5.5" transform="rotate(26 24 102)"/><ellipse cx="16" cy="124" rx="7" ry="5"/>
        </g>
      </g>
      <path d="M930 0 V70" stroke="#B98E76" stroke-width="3"/>
      <g transform="translate(930 70)">
        <path d="M-26 0 C-26 -22 26 -22 26 0 L20 34 C18 44 -18 44 -20 34 Z" fill="#FFE3EC" stroke="#E39AB4" stroke-width="3"/>
        <g fill="#A4E2AE" stroke="#64BE86" stroke-width="2">
          <ellipse cx="-14" cy="-6" rx="15" ry="9" transform="rotate(-28 -14 -6)"/>
          <ellipse cx="14" cy="-8" rx="15" ry="9" transform="rotate(28 14 -8)"/>
          <ellipse cx="0" cy="-16" rx="13" ry="9"/>
        </g>
        <g fill="#6FC28C" stroke="#4E9E62" stroke-width="1.6">
          <path d="M-18 34 C-26 56 -26 82 -16 108" fill="none" stroke-width="3"/>
          <ellipse cx="-26" cy="52" rx="8" ry="5.5" transform="rotate(-30 -26 52)"/><ellipse cx="-26" cy="74" rx="8" ry="5.5" transform="rotate(28 -26 74)"/><ellipse cx="-16" cy="108" rx="7" ry="5"/>
          <path d="M18 34 C28 56 28 86 18 112" fill="none" stroke-width="3"/>
          <ellipse cx="27" cy="52" rx="8" ry="5.5" transform="rotate(30 27 52)"/><ellipse cx="27" cy="76" rx="8" ry="5.5" transform="rotate(-28 27 76)"/><ellipse cx="18" cy="112" rx="7" ry="5"/>
        </g>
      </g>
    </g>`;
}

function decorBunting(): string {
  // две гирлянды-фестона по бокам от эмблемы (та же геометрия, что у decorFairy)
  const swags: Array<[number, number]> = [
    [392, 560],
    [720, 888],
  ];
  const flags = ['#FF9EBC', '#FFD35C', '#8FDCC4', '#B9A7E8'];
  let s = '<g>';
  let i = 0;
  for (const [x0, x1] of swags) {
    const mid = (x0 + x1) / 2;
    s += `<path d="M ${x0} 60 Q ${mid} 90 ${x1} 60" stroke="#C9A07E" stroke-width="3" fill="none"/>`;
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.5) / 5;
      const fx = x0 + (x1 - x0) * t;
      const fy = 60 * (1 - t) * (1 - t) + 2 * 90 * t * (1 - t) + 60 * t * t;
      const c = flags[i % flags.length];
      s += `<path d="M${(fx - 13).toFixed(1)} ${(fy + 2).toFixed(1)} L${(fx + 13).toFixed(1)} ${(fy + 2).toFixed(1)} L${fx.toFixed(1)} ${(fy + 19).toFixed(1)} Z" fill="${c}" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>`;
      i++;
    }
  }
  s += '</g>';
  return `
    ${s}
    <g>
      ${[556, 724]
        .map(
          (vx) => `
        <g transform="translate(${vx} 366)">
          <path d="M-16 0 C-18 -18 18 -18 16 0 L12 30 C10 38 -10 38 -12 30 Z" fill="#CFE6F7" stroke="#8FB8DC" stroke-width="3"/>
          <g stroke="#6FC28C" stroke-width="3" fill="none" stroke-linecap="round"><path d="M-4 0 C-8 -16 -12 -24 -10 -36"/><path d="M4 0 C8 -18 12 -26 10 -42"/><path d="M0 0 V-30"/></g>
          <circle cx="-10" cy="-38" r="8" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2"/><circle cx="10" cy="-44" r="8" fill="#FFD35C" stroke="#E0A93E" stroke-width="2"/><circle cx="0" cy="-32" r="7" fill="#B9A7E8" stroke="#8F7AD0" stroke-width="2"/>
          <circle cx="-10" cy="-38" r="3" fill="#FFF3C4"/><circle cx="10" cy="-44" r="3" fill="#FFF8DC"/><circle cx="0" cy="-32" r="2.6" fill="#FFF3C4"/>
        </g>`,
        )
        .join('')}
    </g>`;
}

function decorTrophyShelf(): string {
  return `
    <g transform="translate(576 340)">
      <rect x="0" y="0" width="128" height="12" rx="6" fill="#F1C9A3" stroke="#C99469" stroke-width="2.5"/>
      <path d="M14 12 l0 16 l14 -16 Z" fill="#C99469"/><path d="M114 12 l0 16 l-14 -16 Z" fill="#C99469"/>
      <g transform="translate(40 0)">
        <path d="M-16 -46 H16 V-28 C16 -18 9 -12 0 -12 C-9 -12 -16 -18 -16 -28 Z" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
        <path d="M-16 -42 H-24 V-34 C-24 -28 -20 -26 -15 -26 M16 -42 H24 V-34 C24 -28 20 -26 15 -26" fill="none" stroke="#E0A02A" stroke-width="3.5"/>
        <rect x="-4" y="-12" width="8" height="7" fill="#E0A02A"/><rect x="-11" y="-6" width="22" height="6" rx="3" fill="#FFD35C" stroke="#E0A02A" stroke-width="2"/>
      </g>
      <g transform="translate(92 0)">
        <rect x="-10" y="-36" width="20" height="36" rx="7" fill="#B9A7E8" stroke="#8F7AD0" stroke-width="2.5"/>
        <rect x="-4" y="-46" width="8" height="12" rx="3" fill="#E0A02A"/>
        <circle cx="0" cy="-20" r="6" fill="#FFF3C4" opacity="0.9"/>
      </g>
    </g>`;
}

export interface BgView {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/* =========================================================================
 *  «Renovation 2.0»: стили палитры и визуальные слои ремонта зон
 * ========================================================================= */

function mixHex(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const c = (x: number, y: number): number => Math.round(x + (y - x) * t);
  const r = c((pa >> 16) & 255, (pb >> 16) & 255);
  const g = c((pa >> 8) & 255, (pb >> 8) & 255);
  const bl = c(pa & 255, pb & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/** Накладывает стиль интерьера на палитру времени суток (ночью — приглушённые оттенки). */
function applyStyle(p: Palette, style: StyleId): Palette {
  if (style === 'mint') {
    if (p.night) {
      return { ...p, pattern: '#5E8A9C', curtainA: '#7FA6B8', curtainB: '#5C86A0', rugA: '#5F7F94', rugB: '#7C9CB0', wainscot: '#587C92', wainscotLight: '#6A92A8', wainscotLine: '#3A5A6E' };
    }
    return {
      ...p,
      wallTop: mixHex(p.wallTop, '#EAF8F2', 0.55),
      wallBot: mixHex(p.wallBot, '#CFEDE1', 0.55),
      pattern: mixHex(p.pattern, '#A7DCC8', 0.6),
      curtainA: '#D6F5EA',
      curtainB: '#8FDCC4',
      wainscot: mixHex(p.wainscot, '#F1FBF7', 0.6),
      wainscotLight: '#FFFFFF',
      wainscotLine: mixHex(p.wainscotLine, '#B5D9C9', 0.55),
      rugA: '#E8F8F1',
      rugB: '#BFE8D8',
    };
  }
  if (style === 'lavender') {
    if (p.night) {
      return { ...p, pattern: '#6E66AE', curtainA: '#8E84C8', curtainB: '#6C62AA', rugA: '#6A5E96', rugB: '#8C7AB8', wainscot: '#605BA0', wainscotLight: '#726DB2', wainscotLine: '#423E78' };
    }
    return {
      ...p,
      wallTop: mixHex(p.wallTop, '#F1E9FD', 0.55),
      wallBot: mixHex(p.wallBot, '#DCCDF5', 0.55),
      pattern: mixHex(p.pattern, '#C9B4EE', 0.6),
      curtainA: '#E7DCFC',
      curtainB: '#B39BEA',
      wainscot: mixHex(p.wainscot, '#F7F2FF', 0.6),
      wainscotLight: '#FFFFFF',
      wainscotLine: mixHex(p.wainscotLine, '#C9B6E6', 0.55),
      rugA: '#F0E9FC',
      rugB: '#D3C4F2',
    };
  }
  if (style === 'sunny') {
    if (p.night) {
      return { ...p, pattern: '#8A6A4A', curtainA: '#B08A5A', curtainB: '#8A6A3E', rugA: '#7A6248', rugB: '#9C8058', wainscot: '#6E5A46', wainscotLight: '#826A52', wainscotLine: '#4E3F32' };
    }
    return {
      ...p,
      wallTop: mixHex(p.wallTop, '#FFF3E2', 0.6),
      wallBot: mixHex(p.wallBot, '#FFE0C2', 0.6),
      pattern: mixHex(p.pattern, '#F6C48E', 0.65),
      curtainA: '#FFE7B8',
      curtainB: '#FFB85C',
      wainscot: mixHex(p.wainscot, '#FFF7EC', 0.6),
      wainscotLight: '#FFFFFF',
      wainscotLine: mixHex(p.wainscotLine, '#E8C49B', 0.6),
      rugA: '#FFF1DC',
      rugB: '#FFD59A',
    };
  }
  if (style === 'forest') {
    if (p.night) {
      return { ...p, pattern: '#5E7A5A', curtainA: '#7E9A78', curtainB: '#5C7A5C', rugA: '#5E7058', rugB: '#7A9270', wainscot: '#567052', wainscotLight: '#68845F', wainscotLine: '#3A5238' };
    }
    return {
      ...p,
      wallTop: mixHex(p.wallTop, '#F0F8EA', 0.6),
      wallBot: mixHex(p.wallBot, '#D6EBCB', 0.6),
      pattern: mixHex(p.pattern, '#A9D49A', 0.65),
      curtainA: '#E4F2D8',
      curtainB: '#8FBF7E',
      wainscot: mixHex(p.wainscot, '#F5FBF0', 0.6),
      wainscotLight: '#FFFFFF',
      wainscotLine: mixHex(p.wainscotLine, '#C0D9B0', 0.6),
      rugA: '#EDF6E4',
      rugB: '#C6E2B4',
    };
  }
  return p;
}

/** «Уголок отдыха»: плетёная корзинка-лежанка (ур. 1) и кошачий комплекс (ур. 2). */
function loungeDecor(level: number, p: Palette): string {
  if (level <= 0) return '';
  const bx = 996;
  const basket = `
    <g filter="url(#sh)">
      <ellipse cx="${bx}" cy="642" rx="56" ry="11" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>
      <path d="M ${bx - 52} 608 C ${bx - 52} 632 ${bx - 36} 644 ${bx} 644 C ${bx + 36} 644 ${bx + 52} 632 ${bx + 52} 608 Z" fill="${p.woodDark}" stroke="${p.wainscotLine}" stroke-width="3"/>
      <g stroke="${p.wainscotLine}" stroke-width="2" opacity="0.55" fill="none">
        <path d="M ${bx - 44} 618 H ${bx + 44} M ${bx - 40} 630 H ${bx + 40}"/>
        <path d="M ${bx - 28} 610 V 641 M ${bx - 12} 610 V 643 M ${bx} 610 V 644 M ${bx + 12} 610 V 643 M ${bx + 28} 610 V 641"/>
      </g>
      <ellipse cx="${bx}" cy="608" rx="52" ry="13" fill="${p.curtainA}" stroke="${p.curtainB}" stroke-width="3"/>
      <ellipse cx="${bx}" cy="604" rx="36" ry="12" fill="#FFF7F2" stroke="${p.curtainB}" stroke-width="2.5"/>
      ${heart(bx, 602, 19, '#F58BAE')}
    </g>`;
  if (level < 2) return basket;
  const tx = 962;
  const tree = `
    <g filter="url(#sh)">
      <ellipse cx="${tx + 6}" cy="640" rx="44" ry="10" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>
      <rect x="${tx - 32}" y="626" width="76" height="14" rx="7" fill="${p.woodDark}" stroke="${p.wainscotLine}" stroke-width="2.5"/>
      <rect x="${tx - 10}" y="548" width="20" height="80" rx="9" fill="${p.curtainA}" stroke="${p.curtainB}" stroke-width="2.5"/>
      <g stroke="${p.curtainB}" stroke-width="2" opacity="0.5"><path d="M ${tx - 7} 564 H ${tx + 7} M ${tx - 7} 582 H ${tx + 7} M ${tx - 7} 600 H ${tx + 7} M ${tx - 7} 616 H ${tx + 7}"/></g>
      <rect x="${tx - 42}" y="534" width="84" height="14" rx="7" fill="${p.woodDark}" stroke="${p.wainscotLine}" stroke-width="2.5"/>
      <rect x="${tx + 2}" y="490" width="44" height="44" rx="11" fill="${p.curtainA}" stroke="${p.curtainB}" stroke-width="3"/>
      <circle cx="${tx + 24}" cy="512" r="10" fill="#5B3D36" opacity="0.82"/>
      <path d="${'M'} ${tx - 22} 534 C ${tx - 22} 522 ${tx - 14} 514 ${tx - 4} 512" fill="none" stroke="${p.wood}" stroke-width="4" stroke-linecap="round"/>
      <path d="M ${tx + 22} 548 V 574" stroke="${p.woodDark}" stroke-width="2.5"/>
      <circle cx="${tx + 22}" cy="580" r="7" fill="#FFB0C8" stroke="${p.curtainB}" stroke-width="2"/>
    </g>`;
  return tree + basket;
}

/** Цветочный ящик на подоконнике (ремонт «Окна», уровень 1+). */
function windowFlowerBox(x: number, w: number, p: Palette): string {
  const bx = x + w / 2 - 60;
  const by = 318;
  return `<g filter="url(#sh)">
    <rect x="${bx}" y="${by}" width="120" height="26" rx="9" fill="${p.woodDark}" stroke="${p.wainscotLine}" stroke-width="3"/>
    <rect x="${bx + 7}" y="${by + 4}" width="106" height="6" rx="3" fill="#FFFFFF" opacity="0.35"/>
    <g fill="${p.leafA}" stroke="${p.leafB}" stroke-width="2">
      <ellipse cx="${bx + 16}" cy="${by - 6}" rx="14" ry="7" transform="rotate(-30 ${bx + 16} ${by - 6})"/>
      <ellipse cx="${bx + 104}" cy="${by - 6}" rx="14" ry="7" transform="rotate(30 ${bx + 104} ${by - 6})"/>
      <ellipse cx="${bx + 60}" cy="${by - 8}" rx="15" ry="8" transform="rotate(-8 ${bx + 60} ${by - 8})"/>
      <ellipse cx="${bx + 36}" cy="${by - 9}" rx="12" ry="6.5" transform="rotate(20 ${bx + 36} ${by - 9})"/>
      <ellipse cx="${bx + 84}" cy="${by - 9}" rx="12" ry="6.5" transform="rotate(-20 ${bx + 84} ${by - 9})"/>
    </g>
    <g stroke="#F7A9C0" stroke-width="2"><path d="M${bx + 30} ${by - 6} V${by - 18}"/><path d="M${bx + 60} ${by - 6} V${by - 22}"/><path d="M${bx + 90} ${by - 6} V${by - 18}"/></g>
    <circle cx="${bx + 30}" cy="${by - 22}" r="8.5" fill="#FFB6CC" stroke="#E06A8E" stroke-width="2"/>
    <circle cx="${bx + 60}" cy="${by - 27}" r="9.5" fill="#FFE08A" stroke="#E0A02A" stroke-width="2"/>
    <circle cx="${bx + 90}" cy="${by - 22}" r="8.5" fill="#FFC2D4" stroke="#E06A8E" stroke-width="2"/>
    <circle cx="${bx + 30}" cy="${by - 22}" r="3" fill="#FFFFFF" opacity="0.8"/>
    <circle cx="${bx + 60}" cy="${by - 27}" r="3.2" fill="#FFFFFF" opacity="0.8"/>
    <circle cx="${bx + 90}" cy="${by - 22}" r="3" fill="#FFFFFF" opacity="0.8"/>
  </g>`;
}

/** Ламбрекен-фестоны и нить огоньков над окном (ремонт «Окна», уровень 2). */
function windowValance(x: number, w: number, topY: number, p: Palette): string {
  const x0 = x - 44;
  const x1 = x + w + 44;
  const seg = (x1 - x0) / 5;
  let sc = `M ${x0} ${topY - 26} H ${x1} V ${topY - 6}`;
  for (let i = 4; i >= 0; i--) {
    const cx = x0 + seg * (i + 0.5);
    sc += ` Q ${cx} ${topY + 26} ${x0 + seg * i} ${topY - 6}`;
  }
  sc += ' Z';
  let lights = '';
  for (let i = 0; i < 9; i++) {
    const lx = x0 + 18 + ((x1 - x0 - 36) / 8) * i;
    const ly = topY - 34 + Math.sin((i / 8) * Math.PI * 4) * 3.5;
    lights += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4.6" fill="#FFE08A" stroke="#E8B04A" stroke-width="1.6"/><circle cx="${(lx - 1.4).toFixed(1)}" cy="${(ly - 1.4).toFixed(1)}" r="1.5" fill="#FFFFFF" opacity="0.85"/>`;
  }
  let fold = '';
  for (let i = 0; i < 5; i++) {
    const cx = x0 + seg * (i + 0.5);
    fold += `<path d="M ${cx.toFixed(1)} ${topY - 22} Q ${(cx + 10).toFixed(1)} ${topY - 2} ${cx.toFixed(1)} ${topY + 12}"/>`;
  }
  return `<g filter="url(#sh)">
    <path d="${sc}" fill="${p.curtainA}" stroke="${p.curtainB}" stroke-width="3" stroke-linejoin="round"/>
    <g fill="none" stroke="${p.curtainB}" stroke-width="2.4" opacity="0.55">${fold}</g>
    <path d="M ${x0} ${topY - 32} Q ${(x0 + x1) / 2} ${topY - 24} ${x1} ${topY - 32}" fill="none" stroke="${p.woodDark}" stroke-width="3" stroke-linecap="round"/>
    ${lights}
  </g>`;
}

/** Эмблема салона: мягкий фестончатый медальон с лапкой — без бантов и лент. */
function salonEmblem(cx: number, cy: number, _p: Palette): string {
  let scallops = '';
  const N = 24;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    scallops += `<circle cx="${(cx + Math.cos(a) * 55).toFixed(1)}" cy="${(cy + Math.sin(a) * 55).toFixed(1)}" r="9" fill="#FFC4D7"/>`;
  }
  return `
    ${scallops}
    <circle cx="${cx}" cy="${cy}" r="56" fill="#FFFFFF" opacity="0.97"/>
    <circle cx="${cx}" cy="${cy}" r="49" fill="url(#emblem)"/>
    <circle cx="${cx}" cy="${cy}" r="41" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity="0.75"/>
    <ellipse cx="${cx - 20}" cy="${cy - 28}" rx="18" ry="7.5" fill="#FFFFFF" opacity="0.3" transform="rotate(-32 ${cx - 20} ${cy - 28})"/>
    ${paw(cx, cy + 4, 48, '#FFFFFF')}
    <path d="M ${cx - 74} ${cy - 38} l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" fill="#FFD98A"/>
    <path d="M ${cx + 72} ${cy + 26} l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4 z" fill="#FFD98A" opacity="0.9"/>
  `;
}

/** Настенное бра (ремонт «Освещение», уровень 1+). */
function sconce(x: number, y: number, p: Palette): string {
  return `<g>
    <circle cx="${x}" cy="${y + 14}" r="34" fill="url(#lampPool)"/>
    <g filter="url(#sh)">
      <path d="M ${x - 13} ${y - 12} L ${x} ${y + 6} L ${x + 13} ${y - 12} Z" fill="${p.curtainA}" stroke="${p.curtainB}" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="${x}" cy="${y + 14}" r="8" fill="#FFF0B8" stroke="#F0C86A" stroke-width="2.5"/>
      <circle cx="${x - 2.4}" cy="${y + 11.6}" r="2.6" fill="#FFFFFF" opacity="0.85"/>
    </g>
  </g>`;
}

/** Праздничная гирлянда лампочек с провисанием по всей ширине под потолком. */
function fairyLine(v: BgView, p: Palette): string {
  let s = '';
  // ниже верхней панели HUD, чтобы огоньки были видны на любом экране
  const y0 = 88;
  const span = 260;
  const start = Math.floor(v.left / span) * span - span;
  const colors = ['#FFE08A', '#FFB6CC', '#B4EED9', '#D4C8FA'];
  for (let x = start; x < v.right + span; x += span) {
    s += `<path d="M ${x} ${y0} Q ${x + span / 2} ${y0 + 30} ${x + span} ${y0}" fill="none" stroke="${p.woodDark}" stroke-width="2.5" opacity="0.6"/>`;
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const lx = x + span * t;
      const ly = y0 + 60 * t * (1 - t) + 5;
      // не вешаем огоньки поверх эмблемы и плафонов настольных ламп
      if (Math.abs(lx - 640) < 88 || Math.abs(lx - 420) < 48 || Math.abs(lx - 860) < 48) continue;
      const c = colors[(Math.round(x / span) * 7 + i) % colors.length];
      s += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="5.4" fill="${c}" stroke="#FFFFFF" stroke-width="1.8"/><circle cx="${(lx - 1.8).toFixed(1)}" cy="${(ly - 1.8).toFixed(1)}" r="1.7" fill="#FFFFFF" opacity="0.9"/>`;
    }
  }
  return `<g opacity="0.96">${s}</g>`;
}

export interface SalonBgOptions {
  theme: ThemeId;
  /** Уровень улучшения «Уютный интерьер» (0..3). */
  decor: number;
  /** «Renovation 2.0»: уровни ремонта зон салона. */
  reno?: Partial<Record<ZoneId, number>>;
  /** «Renovation 2.0»: стиль интерьера. */
  style?: StyleId;
  view: BgView;
  /** Пикселей растра на одну мировую единицу (≈ zoom камеры). */
  px: number;
  /**
   * Запекать ли интерактивные предметы полок (флакон-гель, пудра, свеча) в фон (v1.26).
   * По умолчанию true (превью, салон гостя). Живой салон передаёт false: эти предметы
   * рисует сцена отдельными спрайтами, чтобы они реагировали на нажатия.
   */
  bakeShelfItems?: boolean;
}

/**
 * Адаптивный фон салона: строится под видимую область view (безопасная зона
 * 1280×720 + вылет), растеризуется сразу в разрешении экрана (px на единицу).
 * Включает в себя декор интерьера, поэтому в памяти живёт одна текстура фона.
 */
export function salonBackgroundView(o: SalonBgOptions): SvgDef {
  const style: StyleId = o.style ?? 'classic';
  const p = applyStyle(PALETTES[o.theme], style);
  const rWalls = Math.max(0, Math.min(2, o.reno?.walls ?? 0));
  const rFloor = Math.max(0, Math.min(2, o.reno?.floor ?? 0));
  const rWin = Math.max(0, Math.min(2, o.reno?.windows ?? 0));
  const rLight = Math.max(0, Math.min(2, o.reno?.lighting ?? 0));
  const rLounge = Math.max(0, Math.min(2, o.reno?.lounge ?? 0));
  const v = o.view;
  const W = v.right - v.left;
  const H = v.bottom - v.top;
  const outW = Math.max(640, Math.round(W * o.px));
  const outH = Math.max(360, Math.round(H * o.px));
  const bakeShelfItems = o.bakeShelfItems !== false;
  // в ключ входит и сама область обзора: камера салона умеет расширяться вместе с залом
  const key = `bgv_${o.theme}_${o.decor}_${rWalls}${rFloor}${rWin}${rLight}${rLounge}_${style}_${Math.round(v.left)}_${Math.round(v.top)}_${Math.round(v.right)}_${Math.round(v.bottom)}_${outW}x${outH}${bakeShelfItems ? '' : '_live'}`;

  // ---- окна: два основных + дополнительные в крыльях ----
  // Крылья идут модулями по 522 единицы (окно 228 + простенок 294): в простенке помещается
  // полка 226 (см. shelfLayout), поэтому шаг окон совпадает с шагом полок и они не перекрываются.
  const wins: Array<{ id: string; x: number; variant: 0 | 1 }> = [
    { id: 'A', x: 56, variant: 0 },
    { id: 'B', x: 996, variant: 1 },
  ];
  const SHELF_MODULE = 522;
  let li = 1;
  for (let x = -292; x + 228 > v.left - 10; x -= SHELF_MODULE) {
    const variant: 0 | 1 = li % 2 === 0 ? 0 : 1;
    wins.push({ id: `L${li}`, x, variant });
    li++;
  }
  let ri = 1;
  for (let x = 1310; x < v.right + 10; x += SHELF_MODULE) {
    const variant: 0 | 1 = ri % 2 === 0 ? 1 : 0;
    wins.push({ id: `R${ri}`, x, variant });
    ri++;
  }

  let winDefs = '';
  let winBodies = '';
  let winExtras = '';
  for (const w of wins) {
    // солнце/луна — только в левом основном окне (в мире один источник света)
    const built = windowSvg(w.id, w.x, 96, 228, 224, p, w.variant, w.id === 'A');
    winDefs += built.defs;
    winBodies += built.body;
    // «Renovation 2.0»: цветочные ящики и ламбрекен поверх окна
    if (rWin >= 1) winExtras += windowFlowerBox(w.x, 228, p);
    if (rWin >= 2) winExtras += windowValance(w.x, 228, 96, p);
  }

  // ---- полки: основной зал + крылья (единая раскладка shelfLayout) ----
  const shelves = shelfLayout(v);
  // лампы и растения подвешиваются к полкам крыльев (в основном зале свои лампы 420/860)
  let wingDecor = '';
  for (const sh of shelves) {
    if (sh.zone === 'main') continue;
    const cx = sh.x + sh.w / 2;
    const kind0 = sh.kind === 0;
    wingDecor += lamp(
      cx + (kind0 ? -23 : 23),
      p,
      kind0 ? 'lampMint' : 'lampPink',
      kind0 ? '#5BB79B' : '#E58AA8',
      Math.min(v.top, 0),
    );
    wingDecor += plant(cx, 632, 1.02, p, kind0 ? 1 : -1);
  }
  const shelvesSvg = shelves.map((sh) => shelf(sh.x, sh.y, sh.w, p, sh.kind, bakeShelfItems)).join('');

  const defs = `
    ${CANDLE_GLOW}
    ${lin('wall', [
      [0, p.wallTop],
      [1, p.wallBot],
    ])}
    ${lin('floor', [
      [0, p.floorB],
      [0.45, p.floorA],
      [1, p.floorB],
    ])}
    ${lin('woodGrad', [
      [0, p.wood],
      [1, p.woodDark],
    ])}
    ${lin('beamA', [
      [0, p.beam, p.beamOp],
      [1, p.beam, 0],
    ])}
    ${rad('floorLight', [
      [0, p.beam, p.beamOp * 0.85],
      [0.6, p.beam, p.beamOp * 0.3],
      [1, p.beam, 0],
    ])}
    ${rad('vig', [
      [0, p.vignette, 0],
      [0.62, p.vignette, 0],
      [1, p.vignette, p.vignetteOp],
    ])}
    ${lin('lamp420', [
      [0, '#FFDDB8'],
      [1, '#F6A0B4'],
    ])}
    ${lin('lamp860', [
      [0, '#D6F7EA'],
      [1, '#8FD9BE'],
    ])}
    ${lin('lampPink', [
      [0, '#FFDDB8'],
      [1, '#F6A0B4'],
    ])}
    ${lin('lampMint', [
      [0, '#D6F7EA'],
      [1, '#8FD9BE'],
    ])}
    ${rad('emblem', [
      [0, '#FFE3EC'],
      [1, '#F7A5C0'],
    ])}
    ${lin('pouf', [
      [0, '#FFD6E1'],
      [1, '#F4A3BC'],
    ])}
    ${dropShadow('sh', 4, 5, '#7a4a4a', 0.22)}
    ${blurFilter('soft', 7)}
    ${blurFilter('bigSoft', 18)}
    <pattern id="wallDots" width="76" height="76" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
      <circle cx="18" cy="20" r="3.2" fill="${p.pattern}" opacity="0.55"/>
      <circle cx="56" cy="54" r="4.6" fill="${p.pattern}" opacity="0.35"/>
      <circle cx="60" cy="16" r="1.8" fill="${p.pattern}" opacity="0.6"/>
    </pattern>
    <pattern id="wallStripes" width="44" height="44" patternUnits="userSpaceOnUse">
      <rect x="0" y="0" width="20" height="44" fill="${p.pattern}" opacity="0.32"/>
      <rect x="24" y="0" width="4" height="44" fill="${p.pattern}" opacity="0.22"/>
    </pattern>
    <pattern id="wallFloral" width="124" height="124" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
      <circle cx="26" cy="28" r="8" fill="${p.pattern}" opacity="0.5"/>
      <circle cx="26" cy="28" r="3" fill="#FFFFFF" opacity="0.55"/>
      <path d="M74 58 q 12 -16 24 0 q -12 16 -24 0 z" fill="${p.pattern}" opacity="0.42"/>
      <circle cx="104" cy="106" r="5.5" fill="${p.pattern}" opacity="0.45"/>
      <circle cx="60" cy="100" r="3.4" fill="${p.pattern}" opacity="0.5"/>
      <path d="M40 112 q 8 -10 16 0 q -8 10 -16 0 z" fill="${p.pattern}" opacity="0.35"/>
    </pattern>
    <pattern id="parquet" width="84" height="84" patternUnits="userSpaceOnUse">
      <path d="M0 21 L42 63 L84 21 M0 63 L42 21 L84 63" fill="none" stroke="${p.floorLine}" stroke-width="3.5" opacity="0.45"/>
      <path d="M0 0 L84 84" stroke="#FFFFFF" stroke-width="2" opacity="0.22"/>
    </pattern>
    ${rad('lampPool', [
      [0, '#FFF2C4', 0.55],
      [0.5, '#FFF2C4', 0.22],
      [1, '#FFF2C4', 0],
    ])}
    <clipPath id="floorClip"><rect x="${v.left}" y="548" width="${W}" height="${Math.max(10, v.bottom - 548 + 40)}"/></clipPath>
    <clipPath id="wallClip"><rect x="${v.left}" y="${v.top}" width="${W}" height="${Math.max(10, 376 - v.top)}"/></clipPath>
    ${winDefs}
  `;

  // ---- пол: доски с перспективой на всю видимую ширину/глубину ----
  const seams: string[] = [];
  const seamStart = Math.floor((v.left - 500) / 220) * 220;
  for (let bx = seamStart; bx <= v.right + 440; bx += 220) {
    const tx = 640 + (bx - 640) * 0.4;
    seams.push(`<path d="M${bx} ${Math.max(720, v.bottom + 60)} L${tx} 548" stroke="${p.floorLine}" stroke-width="2.5" opacity="0.5"/>`);
  }
  const horizontals: string[] = [];
  for (let yy = 588; yy <= Math.max(720, v.bottom + 60); yy += 38) {
    horizontals.push(`<path d="M${v.left} ${yy} H${v.right}" stroke="${p.floorLine}" stroke-width="2.5" opacity="0.45"/>`);
  }

  // ---- панели-вагонка на всю ширину ----
  const panelsOuter: string[] = [];
  const panelsInner: string[] = [];
  const firstPanel = Math.floor(v.left / 336) * 336 + 24;
  for (let px = firstPanel; px < v.right; px += 336) {
    panelsOuter.push(`<rect x="${px}" y="406" width="290" height="116" rx="12"/>`);
    panelsInner.push(`<rect x="${px + 10}" y="416" width="270" height="96" rx="8"/>`);
  }

  const beamY = 300;
  const beamBottom = Math.max(720, v.bottom + 40);
  const body = `
    <!-- стена (узор обоев зависит от ремонта зоны «Стены») -->
    <rect x="${v.left}" y="${v.top - 20}" width="${W}" height="${420 - v.top}" fill="url(#wall)"/>
    <rect x="${v.left}" y="${v.top}" width="${W}" height="${Math.max(10, 372 - v.top)}" fill="url(#${rWalls >= 2 ? 'wallFloral' : rWalls >= 1 ? 'wallStripes' : 'wallDots'})" clip-path="url(#wallClip)"/>
    <rect x="${v.left}" y="${v.top}" width="${W}" height="30" fill="#FFFFFF" opacity="0.14"/>
    ${
      rWalls >= 2
        ? `<g clip-path="url(#wallClip)">
            <rect x="${v.left}" y="36" width="${W}" height="16" fill="${p.wainscotLight}" opacity="0.8"/>
            <rect x="${v.left}" y="36" width="${W}" height="3" fill="${p.pattern}" opacity="0.9"/>
            <rect x="${v.left}" y="50" width="${W}" height="3" fill="${p.pattern}" opacity="0.6"/>
          </g>`
        : ''
    }
    <!-- потолочный карниз -->
    <rect x="${v.left}" y="-14" width="${W}" height="14" fill="${p.wainscotLight}" opacity="0.85"/>
    <rect x="${v.left}" y="-2" width="${W}" height="6" fill="${p.wainscotLine}" opacity="0.55"/>

    <!-- панели-вагонка -->
    <rect x="${v.left}" y="380" width="${W}" height="170" fill="${p.wainscot}"/>
    <rect x="${v.left}" y="374" width="${W}" height="12" fill="${p.wainscotLight}" stroke="${p.wainscotLine}" stroke-width="2"/>
    <g fill="${p.wainscotLight}" stroke="${p.wainscotLine}" stroke-width="4">${panelsOuter.join('')}</g>
    <g fill="none" stroke="${p.wainscotLine}" stroke-width="2" opacity="0.7">${panelsInner.join('')}</g>

    <!-- окна (основные + в боковом вылете) -->
    ${winBodies}
    <!-- «Renovation 2.0»: цветочные ящики и ламбрекен -->
    ${winExtras}

    <!-- световые лучи -->
    <g clip-path="url(#wallClip)" opacity="0.9">
      <path d="M70 ${beamY} L290 130 L640 ${beamBottom} L210 ${beamBottom} Z" fill="url(#beamA)" opacity="0.55"/>
      <path d="M1010 ${beamY} L1230 130 L1150 ${beamBottom} L800 ${beamBottom} Z" fill="url(#beamA)" opacity="0.4"/>
    </g>

    <!-- подвесные лампы -->
    ${
      rLight >= 1
        ? `<g clip-path="url(#wallClip)" opacity="${p.night ? 0.5 : 0.85}">
            <circle cx="420" cy="168" r="200" fill="url(#lampPool)"/>
            <circle cx="860" cy="168" r="200" fill="url(#lampPool)"/>
          </g>`
        : ''
    }
    ${lamp(420, p, 'lamp420', '#F6A0B4', Math.min(v.top, 0))}
    ${lamp(860, p, 'lamp860', '#8FD9BE', Math.min(v.top, 0))}
    ${rLight >= 1 ? sconce(318, 178, p) + sconce(962, 178, p) : ''}
    ${rLight >= 2 ? fairyLine(v, p) : ''}

    <!-- эмблема салона: розетка-медальон -->
    <g filter="url(#sh)">${salonEmblem(640, 146, p)}</g>

    <!-- полки: основной зал и крылья (единая раскладка shelfLayout) -->
    ${shelvesSvg}

    <!-- декор за «Уютный интерьер» -->
    ${o.decor >= 1 ? decorFairy() : ''}
    ${o.decor >= 2 ? decorFrames() + decorHangingPlants() : ''}
    ${o.decor >= 3 ? decorBunting() + decorTrophyShelf() : ''}

    <!-- цоколь и пол -->
    <rect x="${v.left}" y="540" width="${W}" height="20" fill="${p.baseboard}"/>
    <rect x="${v.left}" y="540" width="${W}" height="5" fill="#FFFFFF" opacity="0.6"/>
    <rect x="${v.left}" y="557" width="${W}" height="6" fill="#5A3A4A" opacity="0.12"/>
    <rect x="${v.left}" y="560" width="${W}" height="${Math.max(10, v.bottom - 560 + 40)}" fill="url(#floor)"/>
    <g clip-path="url(#floorClip)">${seams.join('')}${horizontals.join('')}${
      rFloor >= 1 ? `<rect x="${v.left}" y="560" width="${W}" height="${Math.max(10, v.bottom - 560 + 40)}" fill="#FFFFFF" opacity="0.14"/>` : ''
    }${rFloor >= 2 ? `<rect x="${v.left}" y="560" width="${W}" height="${Math.max(10, v.bottom - 560 + 40)}" fill="url(#parquet)"/>` : ''}</g>
    <rect x="${v.left}" y="560" width="${W}" height="22" fill="#5A3A4A" opacity="0.1"/>
    <ellipse cx="330" cy="640" rx="250" ry="70" fill="url(#floorLight)" opacity="0.9"/>
    <ellipse cx="1030" cy="640" rx="230" ry="64" fill="url(#floorLight)" opacity="0.7"/>

    <!-- ковёр в центре -->
    <g>
      <ellipse cx="640" cy="650" rx="312" ry="56" fill="#5A3A4A" opacity="0.13" filter="url(#soft)"/>
      <ellipse cx="640" cy="644" rx="304" ry="54" fill="${p.rugB}" stroke="${p.baseboard}" stroke-width="5"/>
      <ellipse cx="640" cy="644" rx="262" ry="44" fill="${p.rugA}"/>
      <ellipse cx="640" cy="644" rx="222" ry="35" fill="none" stroke="${p.rugB}" stroke-width="4" stroke-dasharray="12 10"/>
      <ellipse cx="640" cy="644" rx="150" ry="24" fill="${p.rugB}" opacity="0.55"/>
      ${paw(640, 645, 40, '#FFFFFF', 'opacity="0.55"')}
      <g fill="#FFFFFF" opacity="0.45">
        <circle cx="430" cy="620" r="5"/><circle cx="850" cy="620" r="5"/><circle cx="640" cy="590" r="5"/><circle cx="640" cy="698" r="5"/>
      </g>
      ${
        rFloor >= 2
          ? `<ellipse cx="640" cy="644" rx="284" ry="49" fill="none" stroke="#FFE08A" stroke-width="4" stroke-dasharray="16 12" opacity="0.85"/>
             <ellipse cx="640" cy="644" rx="330" ry="59" fill="none" stroke="${p.rugB}" stroke-width="6" stroke-dasharray="4 16" stroke-linecap="round" opacity="0.9"/>`
          : ''
      }
    </g>

    <!-- напольные предметы рисуются ПОСЛЕ пола и ковра, чтобы горшки и ножки
         мебели стояли на полу, а не «утопали» под ним -->
    <!-- растение и пуфик в правом углу -->
    ${plant(1090, 632, 1, p)}
    <g filter="url(#sh)">
      <ellipse cx="1196" cy="626" rx="62" ry="16" fill="#5A3A4A" opacity="0.2" filter="url(#soft)"/>
      <path d="M1140 592 C1140 566 1252 566 1252 592 L1248 622 C1244 640 1148 640 1144 622 Z" fill="url(#pouf)" stroke="#D98BA0" stroke-width="3"/>
      <ellipse cx="1196" cy="588" rx="56" ry="20" fill="#FFE3EC" stroke="#D98BA0" stroke-width="3"/>
      <path d="M1160 586 C1168 574 1224 574 1232 586 C1224 598 1168 598 1160 586 Z" fill="#FFF8F2" stroke="#F3B7C8" stroke-width="2.5"/>
      <path d="M1172 586 h48" stroke="#F3B7C8" stroke-width="2.5" stroke-dasharray="5 5"/>
      <circle cx="1196" cy="586" r="5" fill="#F58BAE"/>
    </g>

    <!-- «Renovation 2.0»: уголок отдыха (корзинка, кошачий комплекс) -->
    ${loungeDecor(rLounge, p)}

    <!-- крылья: лампы и растения у полок -->
    ${wingDecor}

    <!-- виньетка на всю видимую область -->
    <rect x="${v.left}" y="${v.top}" width="${W}" height="${H}" fill="url(#vig)"/>
    ${p.night ? `<rect x="${v.left}" y="${v.top}" width="${W}" height="${H}" fill="#1A2258" opacity="0.12"/>` : ''}
  `;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${outW}" height="${outH}" viewBox="${v.left} ${v.top} ${W} ${H}"><defs>${defs}</defs>${body}</svg>`;
  return { key, svg, w: outW, h: outH };
}

/**
 * Городская карта «Мои филиалы» (v1.33): процедурный 2.5D-город в едином стиле игры.
 *
 * Два статических слоя (небо/река/дальний силуэт и земля/дороги/дома/деревья) запекаются
 * один раз в текстуры (RenderTexture-подобно, через Graphics.generateTexture) и двигаются
 * с параллаксом; здания районов рисуются отдельно и меняются от уровня/скина/замка.
 * Никаких внешних ассетов — вес сборки не растёт. Всё в логических координатах 692×504.
 */
import Phaser from 'phaser';
import { SKIN_BY_ID, type BranchSkinId, type BranchState, type DistrictDef, type DistrictPalette } from '../data/branches';

export const MAP_W = 692;
export const MAP_H = 504;
export const CITY_FAR_KEY = 'gs_city_far';
export const CITY_NEAR_KEY = 'gs_city_near';

/** Точки дороги, проходящей через район снизу-слева вверх-вправо (для машинок и фонарей). */
export const ROAD = { x1: -20, y1: 452, x2: 712, y2: 150 };
/** Бассейн фонтана в «Парковой аллее» (логические координаты карты). */
export const FOUNTAIN = { x: 380, y: 300 };

function lerpColor(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

function scaleColor(c: number, f: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((c >> 16) & 255) * f)));
  const g = Math.min(255, Math.max(0, Math.round(((c >> 8) & 255) * f)));
  const b = Math.min(255, Math.max(0, Math.round((c & 255) * f)));
  return (r << 16) | (g << 8) | b;
}

/** Детерминированный «шум» по индексу (для силуэтов и окон). */
function rnd(i: number): number {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const SKIN_THEME: Record<BranchSkinId, { wall: number; roof: number; trim: number; sign: number } | null> = {
  standard: null,
  cozy: { wall: 0xfff0dc, roof: 0xe39b6e, trim: 0xb8734f, sign: 0xffc46b },
  modern: { wall: 0xe6eef6, roof: 0x7e93b8, trim: 0x56698e, sign: 0x7fd6ff },
  lux: { wall: 0xfff1cc, roof: 0xd4a12a, trim: 0x9c721a, sign: 0xffdd66 },
};

/** Палитра здания района с учётом скина; закрытый район — приглушённый (туман/ожидание). */
export function districtPalette(def: DistrictDef, skin: BranchSkinId, locked = false): DistrictPalette {
  const th = SKIN_THEME[skin];
  let p: DistrictPalette = { ...def.palette };
  if (th) {
    const k = 0.62;
    p = {
      wall: lerpColor(def.palette.wall, th.wall, k),
      roof: lerpColor(def.palette.roof, th.roof, k),
      trim: lerpColor(def.palette.trim, th.trim, k),
      sign: lerpColor(def.palette.sign, th.sign, k),
      window: def.palette.window,
      glow: def.palette.glow,
    };
  }
  if (locked) {
    const fog = 0x9f97ab;
    p = {
      wall: lerpColor(p.wall, fog, 0.55),
      roof: lerpColor(p.roof, fog, 0.55),
      trim: lerpColor(p.trim, fog, 0.5),
      sign: lerpColor(p.sign, fog, 0.6),
      window: lerpColor(p.window, fog, 0.4),
      glow: lerpColor(p.glow, fog, 0.6),
    };
  }
  return p;
}

/** Ключ текстуры скина по району (для иконки скина в карточке). */
export function skinSwatch(def: DistrictDef, skin: BranchSkinId): number {
  return districtPalette(def, skin).roof;
}

/* =========================================================================
 *  Запекание статических слоёв
 * ========================================================================= */

export function bakeCityLayers(scene: Phaser.Scene): { far: string; near: string } {
  if (!scene.textures.exists(CITY_FAR_KEY)) bakeFar(scene);
  if (!scene.textures.exists(CITY_NEAR_KEY)) bakeNear(scene);
  return { far: CITY_FAR_KEY, near: CITY_NEAR_KEY };
}

/** Освобождает запечённые текстуры карты (при закрытии окна — не держим память). */
export function destroyCityLayers(scene: Phaser.Scene): void {
  if (scene.textures.exists(CITY_FAR_KEY)) scene.textures.remove(CITY_FAR_KEY);
  if (scene.textures.exists(CITY_NEAR_KEY)) scene.textures.remove(CITY_NEAR_KEY);
}

function makeG(scene: Phaser.Scene): Phaser.GameObjects.Graphics {
  return scene.make.graphics({ x: 0, y: 0 }, false);
}

function bakeFar(scene: Phaser.Scene): void {
  const g = makeG(scene);
  // небо: полосы от сумеречно-лавандового к тёплому закату у горизонта
  const top = 0x9fa9e8;
  const mid = 0xf7c6b4;
  const bottom = 0xffe4c4;
  const bands = 22;
  const skyH = 300;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const c = t < 0.55 ? lerpColor(top, mid, t / 0.55) : lerpColor(mid, bottom, (t - 0.55) / 0.45);
    g.fillStyle(c, 1);
    g.fillRect(0, (i * skyH) / bands, MAP_W, skyH / bands + 1);
  }
  // солнце с мягким сиянием
  g.fillStyle(0xffe9b8, 0.1);
  g.fillCircle(566, 92, 96);
  g.fillStyle(0xffe9b8, 0.16);
  g.fillCircle(566, 92, 64);
  g.fillStyle(0xffefc8, 0.95);
  g.fillCircle(566, 92, 34);
  // облака
  g.fillStyle(0xffffff, 0.32);
  g.fillEllipse(150, 70, 120, 24);
  g.fillEllipse(200, 58, 80, 20);
  g.fillEllipse(360, 44, 96, 18);
  g.fillEllipse(640, 52, 90, 18);

  // река в правом верхнем углу (набережная)
  const river: Array<{ x: number; y: number }> = [
    { x: MAP_W, y: 0 },
    { x: MAP_W, y: 262 },
    { x: 612, y: 236 },
    { x: 636, y: 168 },
    { x: 640, y: 86 },
    { x: 626, y: 26 },
    { x: 652, y: 0 },
  ];
  g.fillStyle(0x7fa9e2, 1);
  g.fillPoints(river, true);
  g.fillStyle(0x9dc0ee, 0.85);
  g.fillPoints(
    [
      { x: MAP_W, y: 0 },
      { x: MAP_W, y: 120 },
      { x: 648, y: 96 },
      { x: 652, y: 14 },
      { x: 670, y: 0 },
    ],
    true,
  );
  g.fillStyle(0xc6dcf7, 0.5);
  g.fillPoints(
    [
      { x: MAP_W, y: 0 },
      { x: MAP_W, y: 44 },
      { x: 660, y: 32 },
      { x: 672, y: 0 },
    ],
    true,
  );
  // блики на воде
  g.fillStyle(0xffffff, 0.35);
  g.fillEllipse(668, 84, 30, 5);
  g.fillEllipse(676, 128, 22, 4);
  g.fillEllipse(654, 176, 42, 6);
  g.fillEllipse(666, 214, 18, 4);
  g.fillStyle(0xffe9b8, 0.5);
  g.fillEllipse(662, 104, 12, 4);
  g.fillEllipse(672, 196, 14, 4);
  // линия берега
  g.lineStyle(4, 0xfff3e2, 0.85);
  g.beginPath();
  g.moveTo(652, 0);
  g.lineTo(626, 26);
  g.lineTo(640, 86);
  g.lineTo(636, 168);
  g.lineTo(612, 236);
  g.lineTo(MAP_W, 262);
  g.strokePath();

  // дальний силуэт города у горизонта (за основными районами)
  for (let i = 0; i < 26; i++) {
    const x = i * 27 - 4;
    const h = 26 + rnd(i * 3.1) * 58;
    const horizon = 214 - x * 0.07;
    const w = 20 + rnd(i * 1.7) * 12;
    g.fillStyle(i % 2 === 0 ? 0x8e92c6 : 0x9a9dd0, 0.55);
    g.fillRect(x, horizon - h, w, h + 30);
    if (rnd(i * 5.3) > 0.55) {
      g.fillTriangle(x - 2, horizon - h, x + w + 2, horizon - h, x + w / 2, horizon - h - 14);
    }
    // огоньки окон вдали
    if (rnd(i * 7.7) > 0.4) {
      g.fillStyle(0xffe9a8, 0.75);
      g.fillRect(x + 4, horizon - h + 8, 4, 5);
      if (rnd(i * 9.1) > 0.5) g.fillRect(x + w - 8, horizon - h + 16, 4, 5);
    }
  }

  g.generateTexture(CITY_FAR_KEY, MAP_W, MAP_H);
  g.destroy();
}

function bakeNear(scene: Phaser.Scene): void {
  const g = makeG(scene);
  // земля (ниже горизонта, к правому краю — выше)
  g.fillStyle(0xf6e7d6, 1);
  g.fillPoints(
    [
      { x: 0, y: 236 },
      { x: 200, y: 214 },
      { x: 420, y: 190 },
      { x: 612, y: 168 },
      { x: 636, y: 236 },
      { x: 692, y: 262 },
      { x: MAP_W, y: MAP_H },
      { x: 0, y: MAP_H },
    ],
    true,
  );
  // мягкие полосы-газоны
  g.fillStyle(0xd8ecc6, 0.85);
  g.fillEllipse(372, 318, 190, 74);
  g.fillEllipse(120, 440, 170, 52);
  g.fillEllipse(520, 214, 100, 34);
  g.fillStyle(0xcddff5, 0.5);
  g.fillEllipse(510, 392, 180, 46);
  // песок у воды
  g.fillStyle(0xf7e3c2, 0.9);
  g.fillEllipse(620, 152, 70, 22);

  // фонтан: каменная чаша в «Парковой аллее»
  g.fillStyle(0x8a6a58, 0.14);
  g.fillEllipse(FOUNTAIN.x, FOUNTAIN.y + 6, 66, 18);
  g.fillStyle(0xe9e0d2, 1);
  g.fillEllipse(FOUNTAIN.x, FOUNTAIN.y, 58, 16);
  g.fillStyle(0x9cc6ee, 1);
  g.fillEllipse(FOUNTAIN.x, FOUNTAIN.y, 44, 10);

  // главная улица через весь город
  g.lineStyle(40, 0xe4cec0, 1);
  g.lineBetween(ROAD.x1, ROAD.y1, ROAD.x2, ROAD.y2);
  g.lineStyle(32, 0xf4e5d8, 1);
  g.lineBetween(ROAD.x1, ROAD.y1, ROAD.x2, ROAD.y2);
  // съезд к набережной
  g.lineStyle(20, 0xe4cec0, 1);
  g.lineBetween(566, 218, 644, 122);
  g.lineStyle(14, 0xf4e5d8, 1);
  g.lineBetween(566, 218, 644, 122);
  // разметка (белые штрихи вдоль улицы)
  const dx = ROAD.x2 - ROAD.x1;
  const dy = ROAD.y2 - ROAD.y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  g.fillStyle(0xfffaf2, 0.95);
  for (let s = 16; s < len - 12; s += 34) {
    const px = ROAD.x1 + ux * s;
    const py = ROAD.y1 + uy * s;
    g.fillRoundedRect(px - 7, py - 2.5, 14, 5, 2.5);
  }

  // уютные домики на заднем плане (не районы — просто фон)
  const houses: Array<[number, number, number, number, number]> = [
    [54, 318, 34, 30, 0],
    [150, 286, 28, 26, 1],
    [206, 250, 36, 32, 2],
    [306, 226, 30, 28, 3],
    [452, 148, 32, 30, 1],
    [540, 96, 30, 28, 0],
    [560, 292, 34, 30, 2],
    [62, 372, 30, 26, 3],
    [448, 330, 32, 28, 2],
  ];
  const walls = [0xf9dcc4, 0xd9e8f5, 0xe6ddf5, 0xf5e2d2];
  const roofs = [0xd98a5f, 0x8fa3c4, 0xb48fd9, 0xe08fa8];
  for (const [hx, hy, hw, hh, ci] of houses) {
    g.fillStyle(0x5b4636, 0.1);
    g.fillEllipse(hx, hy + 4, hw + 14, 9);
    g.fillStyle(walls[ci % walls.length], 1);
    g.fillRoundedRect(hx - hw / 2, hy - hh, hw, hh, 4);
    g.fillStyle(roofs[ci % roofs.length], 1);
    g.fillTriangle(hx - hw / 2 - 4, hy - hh, hx + hw / 2 + 4, hy - hh, hx, hy - hh - 15);
    g.fillStyle(0xfff3c4, 0.95);
    g.fillRoundedRect(hx - 8, hy - hh + 8, 7, 8, 2);
    g.fillRoundedRect(hx + 3, hy - hh + 8, 7, 8, 2);
  }

  // фонари вдоль улицы
  for (let i = 0; i < 5; i++) {
    const s = 70 + i * 138;
    const px = ROAD.x1 + ux * s;
    const py = ROAD.y1 + uy * s - 22;
    g.fillStyle(0xffe9a0, 0.22);
    g.fillCircle(px, py - 14, 15);
    g.fillStyle(0xfff3c4, 0.95);
    g.fillCircle(px, py - 14, 5);
    g.lineStyle(3, 0x9a7d6a, 0.9);
    g.lineBetween(px, py - 10, px, py + 8);
  }

  // деревья и кусты (передний план)
  const trees: Array<[number, number, number]> = [
    [24, 486, 26],
    [66, 466, 19],
    [640, 478, 28],
    [672, 446, 20],
    [598, 438, 22],
    [296, 454, 18],
    [456, 402, 20],
    [204, 330, 15],
  ];
  for (const [tx, ty, tr] of trees) {
    g.fillStyle(0x5b4636, 0.14);
    g.fillEllipse(tx, ty + tr * 0.8, tr * 2.2, tr * 0.6);
    g.fillStyle(0x9a7d6a, 1);
    g.fillRoundedRect(tx - 3.5, ty, 7, tr * 0.9, 3);
    g.fillStyle(0x8fcb7f, 1);
    g.fillCircle(tx, ty - tr * 0.3, tr);
    g.fillStyle(0xa9da96, 1);
    g.fillCircle(tx - tr * 0.35, ty - tr * 0.55, tr * 0.62);
    g.fillStyle(0xffc6d6, 0.9);
    g.fillCircle(tx + tr * 0.3, ty - tr * 0.2, tr * 0.16);
    g.fillCircle(tx - tr * 0.1, ty - tr * 0.62, tr * 0.14);
  }

  g.generateTexture(CITY_NEAR_KEY, MAP_W, MAP_H);
  g.destroy();
}

/* =========================================================================
 *  Здания районов (динамический слой)
 * ========================================================================= */

export interface DistrictDrawOpts {
  /** Район открыт; state=null — закрыт (туман, замок). */
  owned: boolean;
  state: BranchState | null;
  /** Сегодня «бум района» (+30% к доходу) — золотой огонёк над зданием. */
  boom: boolean;
}

/**
 * Рисует здание района в локальных координатах контейнера (0, 0) — центр основания здания.
 * Размер ~150×120 (с подписью-вывеской и нимбом), тень-контакт под основанием.
 */
export function drawDistrictBuilding(g: Phaser.GameObjects.Graphics, def: DistrictDef, opts: DistrictDrawOpts): void {
  g.clear();
  const skin: BranchSkinId = opts.state?.skin ?? 'standard';
  const p = districtPalette(def, skin, !opts.owned);
  const level = opts.state?.level ?? 1;
  const lux = opts.owned && skin === 'lux';

  // мягкая контактная тень
  g.fillStyle(0x5b4636, opts.owned ? 0.18 : 0.1);
  g.fillEllipse(0, 10, 104, 22);

  // тёплое сияние вывески (у открытых; у люкса — золотое кольцо)
  if (opts.owned) {
    g.fillStyle(p.glow, lux ? 0.2 : 0.11);
    g.fillCircle(0, -44, lux ? 72 : 62);
    g.fillStyle(p.glow, lux ? 0.22 : 0.12);
    g.fillCircle(0, -44, 42);
  }

  // корпус
  g.fillStyle(p.wall, opts.owned ? 1 : 0.72);
  g.fillRoundedRect(-34, -50, 68, 56, 6);
  // боковая тень (объём)
  g.fillStyle(p.trim, opts.owned ? 0.22 : 0.12);
  g.fillRoundedRect(16, -50, 18, 56, { tl: 0, tr: 6, bl: 0, br: 6 });
  // цоколь
  g.fillStyle(p.trim, opts.owned ? 0.5 : 0.28);
  g.fillRoundedRect(-34, -2, 68, 8, 4);

  // крыша
  if (opts.owned && skin === 'modern') {
    // плоская крыша со стеклянной полосой (модерн)
    g.fillStyle(p.roof, 1);
    g.fillRoundedRect(-38, -60, 76, 12, 4);
    g.fillStyle(p.window, 0.8);
    g.fillRoundedRect(-30, -57, 60, 5, 2.5);
  } else {
    g.fillStyle(p.roof, opts.owned ? 1 : 0.72);
    g.fillPoints(
      [
        { x: -40, y: -50 },
        { x: 40, y: -50 },
        { x: 27, y: -76 },
        { x: -27, y: -76 },
      ],
      true,
    );
    g.fillStyle(0xffffff, 0.18);
    g.fillPoints(
      [
        { x: -40, y: -50 },
        { x: 0, y: -50 },
        { x: 0, y: -76 },
        { x: -27, y: -76 },
      ],
      true,
    );
  }

  if (opts.owned) {
    // окна: чем выше уровень точки — тем ярче свет
    const glowA = Math.min(0.95, 0.55 + 0.08 * level);
    g.fillStyle(p.window, glowA);
    g.fillRoundedRect(-25, -40, 14, 13, 3);
    g.fillRoundedRect(11, -40, 14, 13, 3);
    g.fillRoundedRect(-25, -23, 14, 12, 3);
    g.fillRoundedRect(11, -23, 14, 12, 3);
    // дверь
    g.fillStyle(p.trim, 0.95);
    g.fillRoundedRect(-8, -22, 16, 24, { tl: 7, tr: 7, bl: 0, br: 0 });
    g.fillStyle(p.window, 0.8);
    g.fillCircle(0, -13, 3.2);

    // вывеска-козырёк с лапкой
    if (skin === 'cozy') {
      // полосатый козырёк «Уют»
      for (let i = 0; i < 6; i++) {
        g.fillStyle(i % 2 === 0 ? p.sign : p.wall, 1);
        g.fillRoundedRect(-30 + i * 10, -57, 10, 9, 3);
      }
    }
    g.fillStyle(p.sign, 1);
    g.fillRoundedRect(-28, -100, 56, 22, 9);
    if (lux) {
      g.lineStyle(2.5, 0xffe9a0, 1);
      g.strokeRoundedRect(-28, -100, 56, 22, 9);
      // коронка-звёздочка над вывеской
      g.fillStyle(0xffd66e, 1);
      g.fillPoints(
        [
          { x: 0, y: -116 },
          { x: 5, y: -108 },
          { x: 12, y: -107 },
          { x: 7, y: -101 },
          { x: 8, y: -95 },
          { x: 0, y: -98 },
          { x: -8, y: -95 },
          { x: -7, y: -101 },
          { x: -12, y: -107 },
          { x: -5, y: -108 },
        ],
        true,
      );
    }
    // лапка на вывеске
    g.fillStyle(0xffffff, 0.92);
    g.fillCircle(0, -86, 5);
    g.fillCircle(-7, -94, 3);
    g.fillCircle(7, -94, 3);
    g.fillCircle(-3.5, -98, 2.6);
    g.fillCircle(3.5, -98, 2.6);
  } else {
    // закрытый район: тёмные окна и замок
    g.fillStyle(p.window, 0.35);
    g.fillRoundedRect(-25, -40, 14, 13, 3);
    g.fillRoundedRect(11, -40, 14, 13, 3);
    g.fillStyle(0xefe6f0, 0.95);
    g.fillRoundedRect(-12, -30, 24, 19, 5);
    g.lineStyle(4, 0xefe6f0, 0.95);
    g.strokeCircle(0, -32, 8);
    g.fillStyle(0x8a7f96, 0.9);
    g.fillCircle(0, -21, 3);
  }

  // «бум района»: золотой огонёк над крышей
  if (opts.boom && opts.owned) {
    g.fillStyle(0xffb13b, 0.25);
    g.fillCircle(34, -94, 16);
    g.fillStyle(0xffb13b, 1);
    g.fillPoints(
      [
        { x: 34, y: -108 },
        { x: 40, y: -99 },
        { x: 38, y: -91 },
        { x: 34, y: -88 },
        { x: 30, y: -91 },
        { x: 28, y: -99 },
      ],
      true,
    );
    g.fillStyle(0xffe69a, 1);
    g.fillPoints(
      [
        { x: 34, y: -101 },
        { x: 37, y: -96 },
        { x: 34, y: -92 },
        { x: 31, y: -96 },
      ],
      true,
    );
  }
}

/** Цвет обводки выбранного района (кольцо фокуса на карте). */
export function selectedRingColor(def: DistrictDef): number {
  return Phaser.Display.Color.HexStringToColor(def.accent).color;
}

/** Цвет скина для образца в карточке. */
export function skinColor(def: DistrictDef, skin: BranchSkinId): number {
  return districtPalette(def, skin).sign;
}

/** Название скина (для подписи). */
export function skinTitle(skin: BranchSkinId): string {
  return SKIN_BY_ID[skin]?.title ?? skin;
}

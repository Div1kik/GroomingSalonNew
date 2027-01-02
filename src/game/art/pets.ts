import { lin, rad, blurFilter, heart } from './svg';
import type { PetCoat, PetId, Expression, FurState } from '../types';
import { getPetDef } from '../data/pets';

/* =========================================================================
 *  Питомцы (2 кошки, 2 собаки) в системе координат 520×520.
 *
 *  Арт-стиль «единый силуэт»: все части тела собираются в нижний слой (base)
 *  и получают общую контурную обводку через SVG-фильтр feMorphology → dilate.
 *  Внутренние детали (живот, полоски, мордочка, глаза) рисуются поверх (top)
 *  без тяжёлых контуров — поэтому питомец читается как цельный персонаж,
 *  а не как набор отдельных фигур.
 *
 *  Общий скелет: голова (260,186) r≈92, туловище (260,372), лапы на y≈490,
 *  поэтому наложения (грязь, пена, мокрость) подходят всем.
 * ========================================================================= */

const OUT = '#5B3D36';
const OL = 5; // радиус общей обводки силуэта (в единицах 520×520)

const outlineFilter = (id: string, color: string, r: number): string =>
  `<filter id="${id}" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">` +
  `<feMorphology in="SourceAlpha" operator="dilate" radius="${r}" result="d"/>` +
  `<feFlood flood-color="${color}" result="c"/>` +
  `<feComposite in="c" in2="d" operator="in" result="o"/>` +
  `<feMerge><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const OUTLINE_FILTER = outlineFilter('ol', OUT, OL);
/** Мягкая обводка для аватаров — без «резкого» тёмного контура на маленьком портрете. */
const OUTLINE_SOFT = outlineFilter('olSoft', '#8A655C', 4.2);

interface Layers {
  /** Силуэт: всё, что получает общую обводку. */
  base: string;
  /** Детали поверх: без общей обводки. */
  top: string;
}

const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, extra = ''): string =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
const circ = (cx: number, cy: number, r: number, fill: string, extra = ''): string =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" ${extra}/>`;
const pth = (d: string, fill: string, extra = ''): string => `<path d="${d}" fill="${fill}" ${extra}/>`;
const strk = (d: string, stroke: string, sw: number, extra = ''): string =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;

function furGrad(id: string, c1: string, c2: string, c3: string): string {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="510"><stop offset="0" stop-color="${c1}"/><stop offset="0.55" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>`;
}

const toes = (cx: number, cy: number): string =>
  strk(`M ${cx - 9} ${cy - 1} v 8 M ${cx} ${cy - 2} v 9 M ${cx + 9} ${cy - 1} v 8`, OUT, 3, 'opacity="0.3"');

const collarBand = (fill: string, edge: string): string =>
  pth('M 174 274 Q 260 310 346 274 L 349 296 Q 260 334 171 296 Z', fill, `stroke="${edge}" stroke-width="3.5" stroke-linejoin="round"`) +
  strk('M 182 285 Q 260 317 338 285', '#FFFFFF', 3, 'opacity="0.35"');

/**
 * Объём: мягкая светотень для всех питомцев — свет сверху-слева, тень снизу и на дальнем боку,
 * объём головы и мордочки, тень под подбородком, отражённый свет от пола и контровой блик.
 * Кладётся в начало слоя top. (v1.34: усилен объём — тень на дальнем боку головы, свет на
 * переносице и щеках, тёплый отсвет снизу, мягкая складка под подбородком.)
 */
function volumeTop(): string {
  return (
    // тень в нижней части туловища и у лап
    ell(260, 452, 106, 56, 'url(#shade)', 'opacity="0.62"') +
    // дальний (правый) бок в тени
    ell(352, 372, 36, 94, 'url(#shade)', 'opacity="0.5" transform="rotate(6 352 372)"') +
    // дальний бок головы и щеки в тени — голова читается как шар
    ell(324, 200, 30, 58, 'url(#shade)', 'opacity="0.5" transform="rotate(-6 324 200)"') +
    ell(338, 250, 20, 30, 'url(#shade)', 'opacity="0.34"') +
    // свет сверху-слева на голове и плече
    ell(222, 140, 58, 42, 'url(#lit)', 'opacity="0.9" transform="rotate(-18 222 140)"') +
    ell(196, 340, 40, 60, 'url(#lit)', 'opacity="0.6" transform="rotate(14 196 340)"') +
    // объём мордочки: блик на переносице и левой щеке
    ell(244, 204, 24, 17, 'url(#lit)', 'opacity="0.55" transform="rotate(-10 244 204)"') +
    // тень от головы на груди и мягкая складка под подбородком
    ell(260, 294, 58, 15, '#5B3D36', 'opacity="0.16" filter="url(#soft)"') +
    strk('M 216 274 Q 260 292 304 274', '#5B3D36', 8, 'opacity="0.13" filter="url(#soft)"') +
    // тёплый отражённый свет от пола снизу-справа
    ell(318, 442, 54, 24, '#FFF3E0', 'opacity="0.2" filter="url(#soft)"') +
    // контровой блик вдоль левого контура и по макушке
    strk('M 166 322 C 150 360 150 408 168 446', '#FFFFFF', 9, 'opacity="0.3" filter="url(#soft)"') +
    strk('M 200 118 C 216 100 240 92 262 94', '#FFFFFF', 7, 'opacity="0.34" filter="url(#soft)"')
  );
}

/**
 * Финальные штрихи шерсти по слою (v1.34): «лохматая» шерсть — непослушные пряди по контуру
 * и пух на груди, «постриженная» — ровный глянец ухоженной шерсти. Так состояние после
 * процедур видно сразу: до стрижки питомец пушистее и растрёпаннее, после — гладкий и блестящий.
 */
function coatFinish(fur: FurState): string {
  if (fur === 'shaggy') {
    return (
      // лёгкие выступающие пряди по контуру — шерсть отросла
      strk('M 178 300 q -14 6 -16 22 M 342 300 q 14 6 16 22 M 166 386 q -12 8 -10 22 M 354 386 q 12 8 10 22', '#8A6A58', 3.4, 'opacity="0.2"') +
      strk('M 214 100 q -4 -14 4 -20 M 302 100 q 6 -12 14 -14', '#8A6A58', 3.2, 'opacity="0.18"') +
      // пушистость на груди, боках и макушке
      strk('M 186 340 q 10 8 10 22 M 334 340 q -10 8 -10 22 M 240 92 q 8 -8 18 -4 M 280 92 q 10 -6 18 2', '#FFFFFF', 4.2, 'opacity="0.38"') +
      // короткие пряди на боках (направление роста шерсти)
      `<g fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" opacity="0.26"><path d="M 176 360 q 12 6 12 22"/><path d="M 344 360 q -12 6 -12 22"/><path d="M 192 420 q 10 4 10 16"/><path d="M 328 420 q -10 4 -10 16"/></g>`
    );
  }
  return (
    // ухоженная, ровная шерсть после стрижки: мягкий глянец из двух дуг и блик на спине
    strk('M 186 348 C 178 380 180 412 192 440', '#FFFFFF', 10, 'opacity="0.26" filter="url(#soft)"') +
    strk('M 330 334 C 344 360 350 392 344 424', '#FFFFFF', 8, 'opacity="0.18" filter="url(#soft)"') +
    ell(250, 108, 34, 12, '#FFFFFF', 'opacity="0.34" transform="rotate(-8 250 108)"') +
    ell(258, 392, 26, 34, '#FFFFFF', 'opacity="0.14"')
  );
}

/* ============================ Лицо и эмоции ============================ */

interface FaceOpts {
  kind: 'cat' | 'dog';
  muzzle: string;
  rx: number;
  ry: number;
  lashes?: boolean;
}

function lash(cx: number, cy: number, rx: number, ry: number, side: -1 | 1): string {
  const x = cx + side * rx;
  return strk(
    `M ${x - side * 4} ${cy - ry * 0.66} l ${side * 11} -9 M ${x} ${cy - ry * 0.42} l ${side * 11} -4`,
    OUT,
    3.6,
  );
}

/** Глянцевые «бусинки»-глаза: цветная радужка с тёмным контуром, зрачок, ободок и блики (v1.34: глубже и живее). */
function eyeOpen(cx: number, cy: number, rx: number, ry: number, pupil: number): string {
  const px = rx * 0.56 * pupil;
  const py = ry * 0.68 * pupil;
  return (
    // мягкая тень глазницы — глаз «сидит» в шерсти
    ell(cx, cy + 2, rx * 1.34, ry * 1.28, '#5B3D36', 'opacity="0.1"') +
    ell(cx, cy, rx, ry, 'url(#iris)', `stroke="${OUT}" stroke-width="5.5"`) +
    ell(cx, cy + ry * 0.05, px, py, '#2F211E') +
    // тёмный лимбальный ободок вокруг зрачка и нижний отсвет радужки
    ell(cx, cy + ry * 0.02, rx * 0.74, ry * 0.78, 'none', `stroke="#2A1B18" stroke-width="2" opacity="0.32"`) +
    ell(cx, cy + ry * 0.42, rx * 0.52, ry * 0.3, '#FFFFFF', 'opacity="0.22"') +
    // блики: крупный сверху-слева и маленький снизу-справа
    circ(cx - rx * 0.32, cy - ry * 0.38, rx * 0.34, '#FFFFFF') +
    circ(cx + rx * 0.3, cy + ry * 0.34, rx * 0.16, '#FFFFFF', 'opacity="0.9"') +
    // влажная кромка нижнего века
    strk(`M ${cx - rx * 0.6} ${cy + ry * 0.58} Q ${cx} ${cy + ry} ${cx + rx * 0.6} ${cy + ry * 0.58}`, '#FFFFFF', 4, 'opacity="0.55"')
  );
}

/** Испуганные глаза: широко распахнутые, белок виден, зрачок маленький. */
function eyeScared(cx: number, cy: number, rx: number, ry: number): string {
  return (
    ell(cx, cy, rx, ry, '#FFFFFF', `stroke="${OUT}" stroke-width="5"`) +
    ell(cx, cy + ry * 0.08, rx * 0.46, ry * 0.5, 'url(#iris)') +
    ell(cx, cy + ry * 0.1, rx * 0.22, ry * 0.3, '#2F211E') +
    circ(cx - rx * 0.16, cy - ry * 0.2, rx * 0.16, '#FFFFFF')
  );
}

const eyeHappy = (cx: number, cy: number): string =>
  strk(`M ${cx - 20} ${cy + 4} Q ${cx} ${cy - 18} ${cx + 20} ${cy + 4}`, OUT, 7);

const eyeBlink = (cx: number, cy: number): string =>
  strk(`M ${cx - 19} ${cy - 2} Q ${cx} ${cy + 12} ${cx + 19} ${cy - 2}`, OUT, 6.5);

function faceSVG(o: FaceOpts, expr: Expression, blink: boolean): string {
  const { kind } = o;
  const L = 220;
  const R = 300;
  const EY = 188;
  let s = '';

  // мордочка: лёгкая тень-окаймление, чтобы она читалась объёмной подушкой поверх шерсти
  const my = 230 + (o.ry - 31) * 0.5;
  s += ell(260, my + 3, o.rx + 4, o.ry + 3, '#5B3D36', 'opacity="0.1" filter="url(#soft)"');
  s += ell(260, my, o.rx, o.ry, o.muzzle);
  // блик на переносице и тень у уголков губ
  s += ell(244, my - o.ry * 0.42, o.rx * 0.5, o.ry * 0.34, '#FFFFFF', 'opacity="0.4"');
  s += strk(`M ${260 - o.rx * 0.42} ${my + o.ry * 0.52} Q 260 ${my + o.ry * 0.86} ${260 + o.rx * 0.42} ${my + o.ry * 0.52}`, '#5B3D36', 3, 'opacity="0.12"');

  // румянец
  const blush = expr === 'happy' ? 0.7 : expr === 'scared' ? 0.2 : 0.45;
  s += ell(180, 222, 18, 10, '#FF9BB5', `opacity="${blush}"`) + ell(340, 222, 18, 10, '#FF9BB5', `opacity="${blush}"`);
  // «усиковые» подушечки кошек — точки, откуда растут усы
  if (kind === 'cat') {
    s += `<g fill="${OUT}" opacity="0.32"><circle cx="222" cy="228" r="2.2"/><circle cx="214" cy="236" r="2.2"/><circle cx="224" cy="244" r="2.2"/><circle cx="298" cy="228" r="2.2"/><circle cx="306" cy="236" r="2.2"/><circle cx="296" cy="244" r="2.2"/></g>`;
  }

  // глаза и брови
  if (expr === 'happy') {
    s += eyeHappy(L, EY + 2) + eyeHappy(R, EY + 2);
    if (o.lashes) s += lash(L, EY, 20, 14, -1) + lash(R, EY, 20, 14, 1);
  } else if (blink) {
    s += eyeBlink(L, EY) + eyeBlink(R, EY);
    if (o.lashes) s += lash(L, EY, 19, 16, -1) + lash(R, EY, 19, 16, 1);
  } else if (expr === 'scared') {
    s += eyeScared(L, EY, 23, 25) + eyeScared(R, EY, 23, 25);
    s += strk('M 198 148 Q 216 136 238 150', OUT, 5) + strk('M 322 148 Q 304 136 282 150', OUT, 5);
  } else if (expr === 'worried') {
    s += eyeOpen(L, EY, 19, 21, 0.8) + eyeOpen(R, EY, 19, 21, 0.8);
    s += strk('M 200 162 Q 217 151 238 163', OUT, 5) + strk('M 320 162 Q 303 151 282 163', OUT, 5);
    if (o.lashes) s += lash(L, EY, 19, 21, -1) + lash(R, EY, 19, 21, 1);
  } else {
    s += eyeOpen(L, EY, 20, 23, 1) + eyeOpen(R, EY, 20, 23, 1);
    if (o.lashes) s += lash(L, EY, 20, 23, -1) + lash(R, EY, 20, 23, 1);
  }

  // носик
  if (kind === 'cat') {
    s += ell(260, 232, 11, 4.5, '#5B3D36', 'opacity="0.16"'); // тень под носиком
    s += pth('M 249 212 Q 260 206 271 212 Q 270 222 260 228 Q 250 222 249 212 Z', '#F58AA2', `stroke="${OUT}" stroke-width="4" stroke-linejoin="round"`);
    s += pth('M 253 214 Q 260 211 267 214 Q 260 219 253 214 Z', '#FFB3C4', 'opacity="0.8"'); // блик на спинке носа
    s += ell(255, 212.5, 3.6, 2, '#FFFFFF', 'opacity="0.85"');
    s += strk('M 260 228 V 235', OUT, 4);
  } else {
    s += ell(260, 231, 12, 4.5, '#5B3D36', 'opacity="0.16"'); // тень под мочкой
    s += ell(260, 218, 17, 12, '#6B463E', `stroke="${OUT}" stroke-width="4"`);
    s += ell(253.5, 214, 6.5, 3.6, '#FFFFFF', 'opacity="0.55"');
    s += ell(253, 220, 3.4, 2.6, '#3B2620', 'opacity="0.75"') + ell(267, 220, 3.4, 2.6, '#3B2620', 'opacity="0.75"'); // ноздри
    s += strk('M 260 230 V 237', OUT, 4);
  }

  // рот
  if (expr === 'happy') {
    s += pth('M 238 238 Q 260 274 282 238 Z', '#D9646F', `stroke="${OUT}" stroke-width="4" stroke-linejoin="round"`);
    s += pth('M 248 254 Q 260 244 272 254 Q 268 270 260 265 Q 252 270 248 254 Z', '#FF9EA8');
  } else if (expr === 'scared') {
    s += ell(260, 249, 10, 12, '#B85A66', `stroke="${OUT}" stroke-width="4"`);
  } else if (expr === 'worried') {
    s += strk('M 243 247 Q 251 239 260 246 Q 269 253 277 245', OUT, 4.5);
  } else if (kind === 'cat') {
    s += strk('M 240 239 Q 250 251 260 237 Q 270 251 280 239', OUT, 4.5);
  } else {
    s += strk('M 240 242 Q 260 258 280 242', OUT, 4.5);
  }

  // усы
  if (kind === 'cat') {
    s += `<g stroke="${OUT}" stroke-width="3" stroke-linecap="round" opacity="0.5" fill="none"><path d="M 206 226 L 148 214"/><path d="M 206 236 L 146 238"/><path d="M 206 246 L 150 258"/><path d="M 314 226 L 372 214"/><path d="M 314 236 L 374 238"/><path d="M 314 246 L 370 258"/></g>`;
  }

  // капелька пота при стрессе
  if (expr === 'worried' || expr === 'scared') {
    s += pth(
      'M 356 128 c 5 8 8 13 8 18 a 8 8 0 0 1 -16 0 c 0 -5 3 -10 8 -18 z',
      '#8CD6F7',
      'stroke="#FFFFFF" stroke-width="2.5"',
    );
  }
  return s;
}

/* ============================ Общие части кошек ============================ */

const CAT_EAR_L = 'M 190 134 Q 164 74 172 42 Q 176 28 190 36 Q 222 54 248 88 Z';
const CAT_EAR_R = 'M 330 134 Q 356 74 348 42 Q 344 28 330 36 Q 298 54 272 88 Z';

const catEars = (F: string, rot: number): string =>
  `<g transform="rotate(${-rot} 204 132)">${pth(CAT_EAR_L, F)}</g><g transform="rotate(${rot} 316 132)">${pth(CAT_EAR_R, F)}</g>`;

const catEarInner = (rot: number): string =>
  `<g transform="rotate(${-rot} 204 132)">${pth('M 198 116 Q 180 76 182 56 Q 206 66 228 92 Z', '#FFC4D8')}${strk('M 196 110 L 190 84 M 205 106 L 201 90', '#FFFFFF', 3.5, 'opacity="0.85"')}</g>` +
  `<g transform="rotate(${rot} 316 132)">${pth('M 322 116 Q 340 76 338 56 Q 314 66 292 92 Z', '#FFC4D8')}${strk('M 324 110 L 330 84 M 315 106 L 319 90', '#FFFFFF', 3.5, 'opacity="0.85"')}</g>`;

const catCheekFluff = (F: string): string =>
  circ(180, 214, 22, F) + circ(340, 214, 22, F) + circ(188, 240, 18, F) + circ(332, 240, 18, F) +
  circ(240, 106, 15, F) + circ(260, 99, 17, F) + circ(280, 106, 15, F);

function catBodyBase(F: string, sh: boolean): string {
  let s = '';
  if (sh) {
    s += circ(152, 374, 26, F) + circ(150, 416, 24, F) + circ(368, 374, 26, F) + circ(370, 416, 24, F) + circ(188, 320, 22, F) + circ(332, 320, 22, F);
  }
  s += ell(260, 372, sh ? 110 : 106, 120, F);
  // опора-«седалище»: соединяет туловище с задними лапами, чтобы они не «летали» отдельно
  s += ell(260, 456, 110, 42, F);
  s += ell(154, 488, 34, 17, F) + ell(366, 488, 34, 17, F);
  s += `<rect x="214" y="406" width="42" height="86" rx="21" fill="${F}"/>`;
  s += `<rect x="264" y="406" width="42" height="86" rx="21" fill="${F}"/>`;
  if (sh) s += circ(206, 456, 15, F) + circ(314, 456, 15, F);
  s += ell(234, 490, 32, 17, F) + ell(286, 490, 32, 17, F);
  return s;
}

/* ============================ Луна — сибирская кошка ============================ */

function lunaLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const earRot = expr === 'scared' ? 20 : 0;
  const tailW = sh ? 54 : 40;
  const tailPath = 'M 338 448 C 418 464 472 412 470 342 C 468 294 446 262 414 264 C 394 266 378 282 384 302';

  const base =
    `<path d="${tailPath}" fill="none" stroke="${F}" stroke-width="${tailW}" stroke-linecap="round"/>` +
    catBodyBase(F, sh) +
    catEars(F, earRot) +
    (sh ? catCheekFluff(F) : '') +
    circ(260, 186, 92, F);

  let top = volumeTop();
  // сибирская трёхслойная шерсть: серебристый «наплечник» на спине и макушке (холодный подшёрсток)
  top += ell(276, 320, 84, 86, 'url(#accent)', 'opacity="0.16"') + ell(262, 116, 60, 24, 'url(#accent)', 'opacity="0.14"');
  // блик на макушке
  top += ell(224, 128, 42, 21, '#FFFFFF', 'opacity="0.65" transform="rotate(-20 224 128)"');
  // хвост: пышный, с серебристым подшёрстком и прядями
  top += strk('M 346 448 C 408 454 448 410 452 350', '#FFFFFF', sh ? 7 : 5, 'opacity="0.45"');
  top += strk('M 430 330 C 440 306 430 280 408 272', '#E9D9CE', 5, 'opacity="0.7"');
  top += strk('M 372 462 q 34 -6 60 -34 M 414 474 q 30 -14 48 -44 M 392 424 q 26 -10 42 -32', '#D9CCD6', sh ? 5 : 4, 'opacity="0.55"');
  top += circ(414, 264, tailW / 2 - 12, 'url(#accent)', 'opacity="0.3"');
  // живот и пышное грудное жабо
  top += ell(260, 404, sh ? 74 : 66, 84, 'url(#bellyG)', 'opacity="0.95"');
  if (sh) {
    top += circ(214, 314, 26, 'url(#bellyG)') + circ(306, 314, 26, 'url(#bellyG)') + circ(260, 328, 28, 'url(#bellyG)');
    top += circ(196, 296, 16, 'url(#bellyG)') + circ(324, 296, 16, 'url(#bellyG)');
    // пряди на жабо
    top += strk('M 226 306 q 8 14 4 28 M 260 314 q 0 16 0 32 M 294 306 q -8 14 -4 28 M 210 330 q 6 12 4 24 M 310 330 q -6 12 -4 24', '#E6D8CC', 4, 'opacity="0.7"');
  }
  // пряди шерсти по бокам
  top += strk('M 168 370 q 16 10 16 30 M 176 420 q 14 8 14 24 M 352 370 q -16 10 -16 30 M 344 420 q -14 8 -14 24', '#E9D5BF', 5, 'opacity="0.8"');
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  // внутренние ушки и кисточки на кончиках (сибирская кошка)
  top += catEarInner(earRot);
  top += strk('M 174 48 l -9 -15 M 346 48 l 9 -15', '#F6EDE4', 4.5, 'opacity="0.95"') + strk('M 173 44 l -6 -10 M 347 44 l 6 -10', '#D9CCD6', 2.2, 'opacity="0.6"');
  // «М»-образная отметина
  top += strk('M 241 134 Q 250 152 260 138 Q 270 152 279 134 M 250 124 V 136 M 270 124 V 136', '#B4AAD2', 7, 'opacity="0.9"');
  // ошейник с медальоном-сердечком
  top += collarBand('url(#collar)', '#7E68C2');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + heart(260, 314, 15, '#FFFFFF', 'opacity="0.92"');
  // мордочка
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 46, ry: 31, lashes: true }, expr, blink);
  // бантик у левого уха
  top += `<g transform="translate(204 122) rotate(-8)"><path d="M 0 0 L -28 -15 V 15 Z" fill="#FFB0C8" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/><path d="M 0 0 L 28 -15 V 15 Z" fill="#FFB0C8" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/><circle cx="0" cy="0" r="8" fill="#FFD35C" stroke="${OUT}" stroke-width="3.5"/></g>`;
  return { base, top };
}

/* ============================ Барсик — рыжий полосатый кот ============================ */

function barsikLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const S = 'url(#stripe)';
  const earRot = expr === 'scared' ? 20 : 0;
  const tailW = sh ? 52 : 42;
  const tailPath = 'M 338 446 C 420 458 468 406 458 342 C 450 296 424 270 398 280 C 380 288 374 308 386 322';

  const base =
    `<path d="${tailPath}" fill="none" stroke="${F}" stroke-width="${tailW}" stroke-linecap="round"/>` +
    catBodyBase(F, sh) +
    catEars(F, earRot) +
    (sh ? catCheekFluff(F) : '') +
    circ(260, 186, 92, F);

  let top = volumeTop();
  // рыжий табби: тёплая «переносица» и тёмная полоса вдоль спины
  top += ell(260, 330, 60, 120, '#FFE2B8', 'opacity="0.16" transform="rotate(0 260 330)"');
  // хвост в полоску (кольца гуще к кончику)
  top += `<path d="${tailPath}" fill="none" stroke="${S}" stroke-width="${tailW - 12}" stroke-dasharray="14 26" stroke-dashoffset="6" opacity="0.92"/>`;
  top += `<path d="M 408 274 C 440 290 452 320 446 352" fill="none" stroke="${S}" stroke-width="${tailW - 16}" stroke-dasharray="11 15" opacity="0.6"/>`;
  top += circ(386, 322, tailW / 2 - 9, S);
  top += strk('M 346 446 C 408 450 446 404 448 348', '#FFFFFF', 5, 'opacity="0.28"');
  // полоски на боках (под животом)
  top += `<g fill="none" stroke="${S}" stroke-width="12" stroke-linecap="round" opacity="0.9">
    <path d="M 162 350 q 24 10 38 32"/><path d="M 156 396 q 22 8 34 28"/><path d="M 164 438 q 16 4 26 16"/>
    <path d="M 358 350 q -24 10 -38 32"/><path d="M 364 396 q -22 8 -34 28"/><path d="M 356 438 q -16 4 -26 16"/>
  </g>`;
  // живот
  top += ell(260, 404, sh ? 72 : 64, 82, 'url(#bellyG)', 'opacity="0.95"');
  if (sh) top += circ(214, 314, 26, 'url(#bellyG)') + circ(306, 314, 26, 'url(#bellyG)') + circ(260, 328, 28, 'url(#bellyG)');
  // белые носочки и «перчатки»
  top += `<rect x="216" y="448" width="38" height="44" rx="19" fill="#FFF6E6"/><rect x="266" y="448" width="38" height="44" rx="19" fill="#FFF6E6"/>`;
  top += ell(154, 489, 30, 14, '#FFF6E6') + ell(366, 489, 30, 14, '#FFF6E6') + ell(234, 491, 28, 15, '#FFF6E6') + ell(286, 491, 28, 15, '#FFF6E6');
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  // полоски-«браслеты» над носочками на передних лапах
  top += strk('M 219 440 h 30 M 271 440 h 30 M 221 452 h 26 M 273 452 h 26', S, 7, 'opacity="0.85"');
  // внутренние ушки
  top += catEarInner(earRot);
  // полоски на лбу («М» табби) и висках
  top += strk('M 246 116 L 249 142 M 260 108 V 140 M 274 116 L 271 142', S, 9, 'opacity="0.9"');
  top += strk('M 184 178 L 164 168 M 186 200 L 166 198 M 336 178 L 356 168 M 334 200 L 354 198', S, 9, 'opacity="0.9"');
  // завитки-полоски на щёчках и «слёзные» дорожки от уголков глаз
  top += strk('M 190 228 q 16 8 34 4 M 330 228 q -16 8 -34 4', S, 7, 'opacity="0.8"');
  top += strk('M 206 214 q 5 8 6 16 M 314 214 q -5 8 -6 16', S, 4.5, 'opacity="0.55"');
  // блик
  top += ell(222, 126, 38, 18, '#FFFFFF', 'opacity="0.3" transform="rotate(-20 222 126)"');
  // ошейник с бубенчиком
  top += collarBand('url(#collar)', '#2F8A7E');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + strk('M 252 316 H 268 M 260 308 V 320', '#B87C1C', 3.2) + circ(260, 322, 2.8, '#B87C1C');
  // мордочка
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 48, ry: 32 }, expr, blink);
  return { base, top };
}

/* ============================ Мия — корги ============================ */

function miaLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const earRot = expr === 'scared' ? 22 : expr === 'worried' ? 12 : 0;
  const earL = 'M 190 132 C 156 100 146 48 166 28 C 186 10 228 44 252 90 Z';
  const earR = 'M 330 132 C 364 100 374 48 354 28 C 334 10 292 44 268 90 Z';

  let base = '';
  // хвостик-помпон
  base += circ(380, 432, sh ? 30 : 24, F);
  if (sh) {
    base += circ(152, 374, 26, F) + circ(150, 416, 24, F) + circ(368, 374, 26, F) + circ(370, 416, 24, F) + circ(188, 320, 22, F) + circ(332, 320, 22, F);
  }
  base += ell(260, 372, sh ? 112 : 108, 120, F);
  // опора-«седалище» соединяет туловище с задними лапами
  base += ell(260, 456, 112, 40, F);
  // короткие лапы
  base += ell(154, 488, 34, 17, F) + ell(366, 488, 34, 17, F);
  base += `<rect x="216" y="420" width="40" height="72" rx="20" fill="${F}"/>`;
  base += `<rect x="264" y="420" width="40" height="72" rx="20" fill="${F}"/>`;
  if (sh) base += circ(208, 458, 15, F) + circ(312, 458, 15, F);
  base += ell(235, 490, 31, 17, F) + ell(285, 490, 31, 17, F);
  // большие уши корги
  base += `<g transform="rotate(${-earRot} 204 126)">${pth(earL, F)}</g>`;
  base += `<g transform="rotate(${earRot} 316 126)">${pth(earR, F)}</g>`;
  if (sh) {
    base += circ(180, 214, 22, F) + circ(340, 214, 22, F) + circ(188, 240, 18, F) + circ(332, 240, 18, F);
    base += circ(242, 102, 14, F) + circ(260, 96, 15, F) + circ(278, 102, 14, F);
  }
  base += circ(260, 186, 92, F);

  let top = volumeTop();
  // белый «воротничок» корги по шее (под ошейником) и белый кончик хвоста-лисы
  top += pth('M 182 258 Q 260 298 338 258 L 344 284 Q 260 328 176 284 Z', '#FFFBF4', 'opacity="0.96"');
  top += circ(388, 426, sh ? 19 : 14, '#FFFBF4', 'opacity="0.92"');
  top += strk('M 356 452 q 16 -6 28 -18 M 366 440 q 12 -4 22 -14', '#D98A48', 4, 'opacity="0.6"');
  // лисий «воротник»: короткие пряди по бокам щёк и на груди
  top += strk('M 182 336 q 12 8 12 24 M 338 336 q -12 8 -12 24 M 214 346 q 8 10 8 24 M 306 346 q -8 10 -8 24', '#FFFFFF', 4, 'opacity="0.42"');
  top += strk('M 190 226 q 14 6 30 2 M 330 226 q -14 6 -30 2', '#D97E3A', 5, 'opacity="0.35"');
  // блик
  top += ell(224, 128, 40, 20, '#FFFFFF', 'opacity="0.35" transform="rotate(-20 224 128)"');
  // внутренние уши
  top += `<g transform="rotate(${-earRot} 204 126)">${pth('M 188 112 C 164 86 158 54 171 42 C 186 34 212 60 229 88 Z', '#FFD6C0')}${strk('M 170 60 C 180 52 196 62 208 76', '#FFFFFF', 4, 'opacity="0.55"')}</g>`;
  top += `<g transform="rotate(${earRot} 316 126)">${pth('M 332 112 C 356 86 362 54 349 42 C 334 34 308 60 291 88 Z', '#FFD6C0')}${strk('M 350 60 C 340 52 324 62 312 76', '#FFFFFF', 4, 'opacity="0.55"')}</g>`;
  // белая грудка
  top += ell(260, 388, 80, 78, 'url(#bellyG)');
  if (sh) top += circ(210, 312, 30, 'url(#bellyG)') + circ(310, 312, 30, 'url(#bellyG)') + circ(260, 328, 32, 'url(#bellyG)');
  // белые носочки
  top += `<rect x="218" y="452" width="36" height="40" rx="18" fill="#FFFBF4"/><rect x="266" y="452" width="36" height="40" rx="18" fill="#FFFBF4"/>`;
  top += ell(154, 489, 30, 14, '#FFFBF4') + ell(366, 489, 30, 14, '#FFFBF4') + ell(235, 491, 27, 15, '#FFFBF4') + ell(285, 491, 27, 15, '#FFFBF4');
  top += toes(235, 490) + toes(285, 490) + toes(154, 488) + toes(366, 488);
  // белая проточина на лбу
  top += pth('M 246 100 Q 260 94 274 100 Q 272 150 288 194 Q 260 212 232 194 Q 248 150 246 100 Z', '#FFFBF4');
  // «бровки» корги
  top += ell(219, 152, 13, 6.5, '#FFF3DE', 'transform="rotate(-14 219 152)"') + ell(301, 152, 13, 6.5, '#FFF3DE', 'transform="rotate(14 301 152)"');
  // ошейник-сердечко
  top += collarBand('url(#collar)', '#D05A4A');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + heart(260, 314, 15, '#F0628C');
  // мордочка
  top += faceSVG({ kind: 'dog', muzzle: '#FFFBF4', rx: 54, ry: 38 }, expr, blink);
  return { base, top };
}

/* ============================ Арчи — королевский пудель ============================ */

function archiLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const P = 'url(#pom)';
  const earRot = expr === 'scared' ? 12 : 0;

  let base = '';
  // хвост с помпоном
  base += `<path d="M 346 444 C 402 438 432 402 432 356" fill="none" stroke="${F}" stroke-width="${sh ? 30 : 24}" stroke-linecap="round"/>`;
  base += circ(434, 336, sh ? 36 : 26, P);
  // облако туловища
  if (sh) {
    base += circ(150, 366, 30, F) + circ(146, 408, 28, F) + circ(164, 446, 26, F) + circ(370, 366, 30, F) + circ(374, 408, 28, F) + circ(356, 446, 26, F) + circ(184, 316, 26, F) + circ(336, 316, 26, F);
  }
  base += ell(260, 372, sh ? 110 : 104, 118, F);
  // опора-«седалище» под помпонами задних лап
  base += ell(260, 452, 108, 42, F);
  // лапы-помпоны
  base += ell(154, 488, 36, 18, P) + ell(366, 488, 36, 18, P);
  base += `<rect x="214" y="408" width="42" height="84" rx="21" fill="${F}"/>`;
  base += `<rect x="264" y="408" width="42" height="84" rx="21" fill="${F}"/>`;
  base += ell(234, 490, 34, 22, P) + ell(286, 490, 34, 22, P);
  // кудрявое жабо
  const bibR = sh ? 1 : 0.85;
  base += circ(260 - 34 * bibR, 316, 30 * bibR, P) + circ(260 + 34 * bibR, 316, 30 * bibR, P) + circ(260, 338, 32 * bibR, P);
  // уши-лопухи
  base += `<g transform="rotate(${-earRot} 196 124)">${pth('M 186 112 C 146 120 128 180 138 244 C 144 286 176 298 194 272 C 206 252 198 194 208 152 Z', F)}</g>`;
  base += `<g transform="rotate(${earRot} 324 124)">${pth('M 334 112 C 374 120 392 180 382 244 C 376 286 344 298 326 272 C 314 252 322 194 312 152 Z', F)}</g>`;
  // парик-помпон
  const t = sh ? 1 : 0.82;
  const ty = 1 - t;
  base += circ(260 - 44 * t, 112 + ty * 12, 30 * t, P) + circ(260 + 44 * t, 112 + ty * 12, 30 * t, P) + circ(260 - 20 * t, 88 + ty * 15, 30 * t, P) + circ(260 + 20 * t, 88 + ty * 15, 30 * t, P) + circ(260, 97 + ty * 15, 32 * t, P);
  // голова
  base += circ(260, 190, 86, F);

  let top = volumeTop();
  // пудель: тень под «париком»-топкнотом и под помпонами (объём причёски)
  top += ell(260, 144, 52, 12, '#5B3D36', 'opacity="0.16" filter="url(#soft)"');
  top += ell(434, 344, 22, 14, 'url(#shade)', 'opacity="0.5"') + ell(366, 494, 26, 12, 'url(#shade)', 'opacity="0.4"');
  // завитки на туловище (тёмные — форма, светлые — блик по кудрям)
  top += `<g fill="none" stroke="#E9BF9B" stroke-width="5" stroke-linecap="round" opacity="0.85">
    <path d="M 172 350 q 10 -13 20 -1 M 198 382 q 10 -13 20 -1 M 164 400 q 10 -13 20 -1"/>
    <path d="M 328 350 q 10 -13 20 -1 M 342 382 q 10 -13 20 -1 M 324 412 q 10 -13 20 -1"/>
    <path d="M 222 356 q 10 -13 20 -1 M 288 360 q 10 -13 20 -1"/>
    <path d="M 184 424 q 10 -13 20 -1 M 316 436 q 10 -13 20 -1"/>
  </g>`;
  top += `<g fill="none" stroke="#FFF6EA" stroke-width="3.6" stroke-linecap="round" opacity="0.7">
    <path d="M 158 368 q 8 -10 18 -4 M 186 414 q 8 -10 18 -4 M 338 368 q 8 -10 18 -4 M 352 418 q 8 -10 18 -4"/>
  </g>`;
  // блик и завитки на «парике»
  top += `<g fill="none" stroke="#FFF3E4" stroke-width="4.5" stroke-linecap="round" opacity="0.8">
    <path d="M 212 112 q 10 -13 20 -1 M 240 90 q 10 -13 20 -1 M 272 92 q 10 -13 20 -1 M 296 112 q 10 -13 20 -1 M 238 124 q 10 -13 20 -1 M 268 126 q 10 -13 20 -1"/>
    <path d="M 226 78 q 8 -10 16 -3 M 282 74 q 8 -10 16 -3"/>
  </g>`;
  top += `<g fill="none" stroke="#D9A672" stroke-width="4" stroke-linecap="round" opacity="0.55">
    <path d="M 204 98 q 8 -10 16 -3 M 252 106 q 8 -10 16 -3 M 292 98 q 8 -10 16 -3"/>
  </g>`;
  // завитки на ушах
  top += `<g fill="none" stroke="#E9BF9B" stroke-width="5" stroke-linecap="round" opacity="0.85">
    <path d="M 160 150 q 12 -11 23 1 M 146 192 q 12 -11 24 1 M 146 234 q 12 -11 24 1 M 160 266 q 12 -9 22 1"/>
    <path d="M 360 150 q -12 -11 -23 1 M 374 192 q -12 -11 -24 1 M 374 234 q -12 -11 -24 1 M 360 266 q -12 -9 -22 1"/>
  </g>`;
  // кудрявые «щёчки» у мордочки
  top += circ(204, 238, 18, P) + circ(316, 238, 18, P);
  // завитки на жабо и помпонах лап
  top += `<g fill="none" stroke="#FFF3E4" stroke-width="4" stroke-linecap="round" opacity="0.75">
    <path d="M 236 324 q 10 -13 20 -1 M 264 328 q 10 -13 20 -1 M 250 348 q 10 -13 20 -1"/>
    <path d="M 222 484 q 6 -8 12 0 M 240 492 q 6 -8 12 0 M 274 484 q 6 -8 12 0 M 292 492 q 6 -8 12 0 M 146 486 q 6 -8 12 0 M 356 486 q 6 -8 12 0"/>
  </g>`;
  // ошейник с косточкой
  top += collarBand('url(#collar)', '#3F85BD');
  top += `<g transform="rotate(-10 260 316)"><rect x="243" y="308" width="34" height="17" rx="8.5" fill="#FFD35C" stroke="#D9982E" stroke-width="3.5"/></g>`;
  // мордочка
  top += faceSVG({ kind: 'dog', muzzle: '#F8E0C8', rx: 46, ry: 34 }, expr, blink);
  return { base, top };
}

/* ============================ Ириска — сиамская кошка ============================ */

function iriskaLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const A = 'url(#accent)';
  const earRot = expr === 'scared' ? 18 : 0;
  const tailW = sh ? 46 : 34;
  const tailPath = 'M 340 448 C 424 462 474 410 466 340 C 460 292 434 264 406 270 C 386 274 374 292 384 310';

  const base =
    `<path d="${tailPath}" fill="none" stroke="${F}" stroke-width="${tailW}" stroke-linecap="round"/>` +
    catBodyBase(F, sh) +
    catEars(A, earRot) +
    (sh ? catCheekFluff(F) : '') +
    circ(260, 186, 92, F);

  let top = volumeTop();
  // шоколадный кончик хвоста
  top += `<path d="M 414 266 C 388 276 376 296 386 314" fill="none" stroke="${A}" stroke-width="${tailW}" stroke-linecap="round"/>`;
  top += strk('M 352 448 C 412 452 450 406 450 346', '#FFFFFF', sh ? 6 : 4, 'opacity="0.42"');
  // кремовое брюшко
  top += ell(260, 404, sh ? 72 : 64, 82, 'url(#bellyG)', 'opacity="0.92"');
  // шоколадные «носочки» и «перчатки»
  top += `<rect x="214" y="450" width="42" height="44" rx="21" fill="${A}"/><rect x="264" y="450" width="42" height="44" rx="21" fill="${A}"/>`;
  top += ell(154, 489, 32, 16, A) + ell(366, 489, 32, 16, A) + ell(234, 491, 30, 16, A) + ell(286, 491, 30, 16, A);
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  // внутренние ушки
  top += catEarInner(earRot);
  // шоколадная «маска» на мордочке (светлая мордочка рисуется поверх в faceSVG)
  top += ell(260, 216, 66, 50, A, 'opacity="0.95"');
  top += ell(260, 158, 22, 10, A, 'opacity="0.55"');
  // блик
  top += ell(220, 122, 38, 18, '#FFFFFF', 'opacity="0.5" transform="rotate(-20 220 122)"');
  // ошейник с бубенчиком
  top += collarBand('url(#collar)', '#D9982E');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + strk('M 252 316 H 268 M 260 308 V 320', '#B87C1C', 3.2);
  // мордочка
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 46, ry: 31, lashes: true }, expr, blink);
  // бантик на ушке
  top += `<g transform="translate(300 112) rotate(10)"><path d="M 0 0 L -24 -12 V 12 Z" fill="#FFB0C8" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/><path d="M 0 0 L 24 -12 V 12 Z" fill="#FFB0C8" stroke="${OUT}" stroke-width="4" stroke-linejoin="round"/><circle cx="0" cy="0" r="7" fill="#FFD35C" stroke="${OUT}" stroke-width="3.5"/></g>`;
  return { base, top };
}

/* ============================ Бублик — французский бульдог ============================ */

function bublikLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const M = 'url(#accent)';
  const earRot = expr === 'scared' ? 12 : 0;
  const earL = 'M 198 140 C 146 118 128 66 150 38 C 174 16 226 44 252 92 Z';
  const earR = 'M 322 140 C 374 118 392 66 370 38 C 346 16 294 44 268 92 Z';

  let base = '';
  // куцый хвостик-«пимпочка»
  base += circ(384, 436, 16, F);
  base += catBodyBase(F, false);
  if (sh) base += circ(228, 312, 20, F) + circ(292, 312, 20, F) + circ(260, 324, 22, F);
  base += `<g transform="rotate(${-earRot} 208 128)">${pth(earL, F)}</g><g transform="rotate(${earRot} 312 128)">${pth(earR, F)}</g>`;
  base += circ(260, 188, 92, F);

  let top = volumeTop();
  // внутренние ушки
  top += `<g transform="rotate(${-earRot} 208 128)">${pth('M 190 112 C 160 94 148 64 160 50 C 178 44 208 64 228 92 Z', '#FFC9C0')}${strk('M 166 68 C 176 60 192 68 204 82', '#FFFFFF', 4, 'opacity="0.55"')}</g>`;
  top += `<g transform="rotate(${earRot} 312 128)">${pth('M 330 112 C 360 94 372 64 360 50 C 342 44 312 64 292 92 Z', '#FFC9C0')}${strk('M 354 68 C 344 60 328 68 316 82', '#FFFFFF', 4, 'opacity="0.55"')}</g>`;
  // белая грудка и белая проточина на лбу
  top += ell(260, 396, 74, 78, 'url(#bellyG)', 'opacity="0.95"');
  top += pth('M 246 102 Q 260 94 274 102 Q 276 150 288 192 Q 260 208 232 192 Q 244 150 246 102 Z', '#FFFBF4');
  // складочки на лбу
  top += strk('M 232 138 Q 260 128 288 138 M 238 152 Q 260 144 282 152', '#D9A878', 4, 'opacity="0.7"');
  // щёчки-брыли и тёмная «маска» бульдога
  top += ell(218, 242, 28, 20, F) + ell(302, 242, 28, 20, F);
  top += ell(260, 230, 68, 50, M, 'opacity="0.96"');
  // блик
  top += ell(222, 126, 36, 17, '#FFFFFF', 'opacity="0.45" transform="rotate(-20 222 126)"');
  // белые «носочки»
  top += `<rect x="218" y="454" width="36" height="40" rx="18" fill="#FFFBF4"/><rect x="266" y="454" width="36" height="40" rx="18" fill="#FFFBF4"/>`;
  top += ell(154, 489, 30, 14, '#FFFBF4') + ell(366, 489, 30, 14, '#FFFBF4') + ell(234, 491, 28, 15, '#FFFBF4') + ell(286, 491, 28, 15, '#FFFBF4');
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  // ошейник с сердечком
  top += collarBand('url(#collar)', '#4F7FC4');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + heart(260, 314, 15, '#F0628C');
  // мордочка
  top += faceSVG({ kind: 'dog', muzzle: 'url(#bellyG)', rx: 54, ry: 38 }, expr, blink);
  return { base, top };
}

/* ============================ Гром — померанский шпиц ============================ */

function gromLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const P = 'url(#pom)';
  const earRot = expr === 'scared' ? 16 : 0;
  const earL = 'M 198 136 Q 166 96 170 56 Q 198 58 238 94 Z';
  const earR = 'M 322 136 Q 354 96 350 56 Q 322 58 282 94 Z';

  let base = '';
  // пушистый хвост-бублик на спине
  base += circ(388, 404, sh ? 36 : 28, P) + circ(416, 366, sh ? 32 : 25, P) + circ(404, 322, sh ? 26 : 20, P);
  if (sh) {
    base += circ(152, 374, 28, F) + circ(148, 416, 26, F) + circ(368, 374, 28, F) + circ(372, 416, 26, F) + circ(186, 318, 26, F) + circ(334, 318, 26, F);
  }
  base += ell(260, 372, sh ? 114 : 104, 118, F);
  base += ell(260, 452, sh ? 112 : 104, 42, F);
  base += ell(154, 488, 36, 18, P) + ell(366, 488, 36, 18, P);
  base += `<rect x="214" y="412" width="42" height="80" rx="21" fill="${F}"/><rect x="264" y="412" width="42" height="80" rx="21" fill="${F}"/>`;
  base += ell(234, 490, 33, 19, P) + ell(286, 490, 33, 19, P);
  // пышное жабо
  if (sh) base += circ(190, 304, 34, F) + circ(330, 304, 34, F) + circ(208, 330, 30, F) + circ(312, 330, 30, F) + circ(260, 338, 34, F);
  // ушки-торчочки
  base += `<g transform="rotate(${-earRot} 212 128)">${pth(earL, F)}</g><g transform="rotate(${earRot} 308 128)">${pth(earR, F)}</g>`;
  if (sh) base += circ(182, 214, 22, F) + circ(338, 214, 22, F) + circ(190, 240, 18, F) + circ(330, 240, 18, F) + circ(242, 100, 14, F) + circ(260, 94, 15, F) + circ(278, 100, 14, F);
  base += circ(260, 186, 90, F);

  let top = volumeTop();
  // внутренние ушки
  top += `<g transform="rotate(${-earRot} 212 128)">${pth('M 200 114 Q 182 84 184 66 Q 204 70 224 94 Z', '#FFD0C4')}</g>`;
  top += `<g transform="rotate(${earRot} 308 128)">${pth('M 320 114 Q 338 84 336 66 Q 316 70 296 94 Z', '#FFD0C4')}</g>`;
  // светлое жабо и грудка
  top += ell(260, 396, sh ? 78 : 68, 84, 'url(#bellyG)', 'opacity="0.95"');
  if (sh) top += circ(204, 316, 24, 'url(#bellyG)') + circ(316, 316, 24, 'url(#bellyG)') + circ(260, 330, 26, 'url(#bellyG)');
  // завитки пушистой шерсти
  top += `<g fill="none" stroke="#FFE9C8" stroke-width="5" stroke-linecap="round" opacity="0.75">
    <path d="M 164 356 q 10 -12 20 -1 M 158 400 q 10 -12 20 -1 M 172 436 q 10 -12 20 -1"/>
    <path d="M 356 356 q 10 -12 20 -1 M 362 400 q 10 -12 20 -1 M 348 436 q 10 -12 20 -1"/>
    <path d="M 224 356 q 10 -12 20 -1 M 286 358 q 10 -12 20 -1 M 254 376 q 10 -12 20 -1"/>
  </g>`;
  // блики на «помпонах» хвоста и макушке
  top += `<g fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.7">
    <path d="M 374 396 q 8 -10 18 -3 M 402 358 q 8 -10 18 -3 M 392 316 q 8 -8 16 -2"/>
    <path d="M 240 90 q 10 -10 22 -1 M 268 92 q 10 -10 20 -1"/>
  </g>`;
  top += ell(222, 124, 38, 18, '#FFFFFF', 'opacity="0.45" transform="rotate(-20 222 124)"');
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  // ошейник со звёздочкой
  top += collarBand('url(#collar)', '#4BAF8A');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + `<path d="M 260 304 l 3.2 6.6 7.2 1 -5.2 5 1.2 7.2 -6.4 -3.4 -6.4 3.4 1.2 -7.2 -5.2 -5 7.2 -1 z" fill="#FFFFFF"/>`;
  // мордочка
  top += faceSVG({ kind: 'dog', muzzle: '#FFF6E8', rx: 46, ry: 34 }, expr, blink);
  return { base, top };
}

/* ============================ Тимоша — енот-полоскун (экзотика) ============================ */

function raccoonLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const A = 'url(#accent)';
  const earRot = expr === 'scared' ? 16 : 0;
  const tailW = sh ? 56 : 46;
  const tailPath = 'M 338 444 C 424 456 482 406 472 336 C 464 288 432 264 404 278';
  const roundEarL = 'M 194 134 Q 166 102 172 70 Q 180 50 204 60 Q 230 72 246 98 Z';
  const roundEarR = 'M 326 134 Q 354 102 348 70 Q 340 50 316 60 Q 290 72 274 98 Z';

  let base =
    `<path d="${tailPath}" fill="none" stroke="${F}" stroke-width="${tailW}" stroke-linecap="round"/>` +
    catBodyBase(F, sh) +
    `<g transform="rotate(${-earRot} 206 128)">${pth(roundEarL, F)}</g><g transform="rotate(${earRot} 314 128)">${pth(roundEarR, F)}</g>` +
    (sh ? catCheekFluff(F) : '') +
    circ(260, 186, 92, F);

  let top = volumeTop();
  // кольца на хвосте
  top += `<path d="${tailPath}" fill="none" stroke="${A}" stroke-width="${tailW - 8}" stroke-dasharray="20 26" stroke-dashoffset="10" opacity="0.9"/>`;
  top += circ(404, 278, tailW / 2 - 6, A);
  top += strk('M 348 444 C 410 448 448 402 450 344', '#FFFFFF', 5, 'opacity="0.3"');
  // светлая грудка и щёчки
  top += ell(260, 404, sh ? 74 : 66, 84, 'url(#bellyG)', 'opacity="0.95"');
  top += circ(194, 236, 22, 'url(#bellyG)') + circ(326, 236, 22, 'url(#bellyG)') + circ(180, 214, 18, 'url(#bellyG)') + circ(340, 214, 18, 'url(#bellyG)');
  // тёмные «перчатки» и «ботинки» енота
  top += `<rect x="214" y="446" width="42" height="48" rx="21" fill="${A}"/><rect x="264" y="446" width="42" height="48" rx="21" fill="${A}"/>`;
  top += ell(154, 489, 32, 16, A) + ell(366, 489, 32, 16, A) + ell(234, 491, 30, 16, A) + ell(286, 491, 30, 16, A);
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  // внутренние ушки
  top += `<g transform="rotate(${-earRot} 206 128)">${pth('M 194 116 Q 176 94 180 74 Q 198 74 224 96 Z', '#FFC9D6')}</g>`;
  top += `<g transform="rotate(${earRot} 314 128)">${pth('M 326 116 Q 344 94 340 74 Q 322 74 296 96 Z', '#FFC9D6')}</g>`;
  // белые «бровки» над маской
  top += ell(222, 150, 22, 10, 'url(#bellyG)', 'transform="rotate(-10 222 150)"') + ell(298, 150, 22, 10, 'url(#bellyG)', 'transform="rotate(10 298 150)"');
  // «бандитская» маска
  top += pth(
    'M 184 180 C 204 158 236 164 260 180 C 284 164 316 158 336 180 C 346 208 322 234 294 228 C 280 226 270 218 260 210 C 250 218 240 226 226 228 C 198 234 174 208 184 180 Z',
    A,
    'opacity="0.93"',
  );
  top += ell(222, 126, 38, 18, '#FFFFFF', 'opacity="0.4" transform="rotate(-20 222 126)"');
  // ошейник с пуговкой-бубенчиком
  top += collarBand('url(#collar)', '#3F96C8');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + circ(260, 314, 6, '#B87C1C', 'opacity="0.7"');
  // мордочка
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 50, ry: 34 }, expr, blink);
  return { base, top };
}

/* ============================ Гоша — бородатая агама (рептилия, экзотика) ============================ */

/** Мордочка рептилии: золотые глаза со щелевидными зрачками, улыбка, ноздри. */
function lizardFace(expr: Expression, blink: boolean): string {
  const L = 220;
  const R = 300;
  const EY = 184;
  let s = '';
  s += ell(260, 234, 56, 36, 'url(#bellyG)');
  s += circ(246, 212, 3.2, OUT, 'opacity="0.6"') + circ(274, 212, 3.2, OUT, 'opacity="0.6"');
  const blush = expr === 'happy' ? 0.65 : expr === 'scared' ? 0.15 : 0.4;
  s += ell(184, 224, 16, 9, '#FF9BB5', `opacity="${blush}"`) + ell(336, 224, 16, 9, '#FF9BB5', `opacity="${blush}"`);
  if (expr === 'happy') {
    s += eyeHappy(L, EY) + eyeHappy(R, EY);
  } else if (blink) {
    s += eyeBlink(L, EY) + eyeBlink(R, EY);
  } else if (expr === 'scared') {
    s += eyeScared(L, EY, 22, 24) + eyeScared(R, EY, 22, 24);
    s += strk('M 198 146 Q 216 134 238 148', OUT, 5) + strk('M 322 146 Q 304 134 282 148', OUT, 5);
  } else if (expr === 'worried') {
    s += eyeOpen(L, EY, 18, 20, 0.55) + eyeOpen(R, EY, 18, 20, 0.55);
    s += strk('M 200 158 Q 217 147 238 159', OUT, 5) + strk('M 320 158 Q 303 147 282 159', OUT, 5);
  } else {
    s += eyeOpen(L, EY, 19, 21, 0.55) + eyeOpen(R, EY, 19, 21, 0.55);
  }
  if (expr === 'happy') {
    s += pth('M 230 244 Q 260 274 290 244 Z', '#D9646F', `stroke="${OUT}" stroke-width="4" stroke-linejoin="round"`);
    s += pth('M 240 258 Q 260 248 280 258 Q 272 268 260 264 Q 248 268 240 258 Z', '#FF9EA8');
  } else if (expr === 'scared') {
    s += ell(260, 250, 9, 11, '#B85A66', `stroke="${OUT}" stroke-width="4"`);
  } else if (expr === 'worried') {
    s += strk('M 236 248 Q 248 241 260 247 Q 272 253 284 246', OUT, 4.5);
  } else {
    s += strk('M 230 242 Q 245 254 260 246 Q 275 254 290 242', OUT, 4.5);
  }
  return s;
}

function lizardLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const A = 'url(#accent)';
  const ACC = '#E0863C';
  const spike = (x: number, y: number, rot: number, sc = 1): string =>
    `<path d="M 0 0 L -11 -20 L 11 -17 Z" fill="${ACC}" stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round" transform="translate(${x} ${y}) rotate(${rot}) scale(${sc})"/>`;

  let base = '';
  // толстый хвост
  base += `<path d="M 342 430 C 432 450 488 402 476 336 C 470 298 442 280 420 294" fill="none" stroke="${F}" stroke-width="${sh ? 54 : 44}" stroke-linecap="round"/>`;
  // спинные шипы вдоль бока и хвоста
  base += spike(172, 322, -34, sh ? 1.15 : 0.85) + spike(164, 366, -24, sh ? 1.15 : 0.85) + spike(168, 412, -12, sh ? 1.15 : 0.85);
  base += spike(404, 280, -34, sh ? 1.1 : 0.85) + spike(448, 310, 22, sh ? 1.1 : 0.85);
  // туловище
  base += ell(260, 376, sh ? 108 : 104, 116, F);
  base += ell(260, 452, 104, 40, F);
  // лапки
  base += ell(154, 488, 38, 18, F) + ell(366, 488, 38, 18, F);
  base += `<rect x="216" y="416" width="40" height="74" rx="20" fill="${F}"/><rect x="264" y="416" width="40" height="74" rx="20" fill="${F}"/>`;
  base += ell(236, 490, 32, 17, F) + ell(284, 490, 32, 17, F);
  // голова
  base += circ(260, 190, 88, F);

  let top = volumeTop();
  // брюшко-чешуя
  top += ell(260, 402, 70, 84, 'url(#bellyG)', 'opacity="0.95"');
  top += strk('M 206 384 H 314 M 202 412 H 318 M 208 440 H 312 M 218 466 H 302', '#E9C27A', 4, 'opacity="0.7"');
  // чешуйки на боках
  top += `<g fill="none" stroke="#D98A3C" stroke-width="4" opacity="0.45" stroke-linecap="round"><path d="M 176 350 q 12 -12 24 0 M 172 392 q 12 -12 24 0 M 180 430 q 12 -12 24 0 M 344 350 q -12 -12 -24 0 M 348 392 q -12 -12 -24 0 M 340 430 q -12 -12 -24 0"/></g>`;
  // коготки
  top += strk('M 224 500 l -4 8 M 237 502 v 8 M 250 500 l 4 8 M 270 500 l -4 8 M 283 502 v 8 M 296 500 l 4 8', '#B87C3C', 3.5, 'opacity="0.8"');
  // «бородка» — мягкие шипы по бокам мордочки и под подбородком
  top += pth('M 214 262 L 196 294 L 224 282 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  top += pth('M 232 274 L 224 310 L 250 288 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  top += pth('M 260 282 L 260 318 L 282 286 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  top += pth('M 288 274 L 304 304 L 310 270 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  top += pth('M 306 262 L 324 294 L 296 282 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  // гребень на голове
  top += pth('M 236 112 L 226 80 L 252 100 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  top += pth('M 260 102 L 260 68 L 280 100 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  top += pth('M 284 112 L 296 82 L 306 108 Z', A, 'stroke="#A85A22" stroke-width="2.5" stroke-linejoin="round"');
  // светлые чешуйки на лбу
  top += `<g fill="#FFF3C8" opacity="0.8"><circle cx="228" cy="122" r="4"/><circle cx="244" cy="106" r="3.4"/><circle cx="276" cy="106" r="3.4"/><circle cx="292" cy="122" r="4"/><circle cx="260" cy="118" r="3.6"/></g>`;
  top += ell(222, 128, 36, 18, '#FFFFFF', 'opacity="0.4" transform="rotate(-20 222 128)"');
  // мордочка
  top += lizardFace(expr, blink);
  return { base, top };
}

/* ============================ Буся — морская свинка (грызун, экзотика) ============================ */

function guineaLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const B = 'url(#bellyG)';
  const earRot = expr === 'scared' ? 16 : 0;

  let base = '';
  if (sh) {
    base += circ(142, 408, 26, F) + circ(378, 408, 26, F) + circ(158, 442, 24, F) + circ(362, 442, 24, F);
  }
  // пухлое тельце без хвоста
  base += ell(260, 398, sh ? 130 : 122, 100, F);
  base += ell(260, 454, 122, 42, F);
  // маленькие лапки
  base += ell(154, 489, 34, 17, F) + ell(366, 489, 34, 17, F) + ell(234, 491, 31, 16, F) + ell(286, 491, 31, 16, F);
  // висячие ушки по бокам головы
  base += `<g transform="rotate(${-24 - earRot} 178 170)">${ell(178, 176, 25, 17, F)}</g>`;
  base += `<g transform="rotate(${24 + earRot} 342 170)">${ell(342, 176, 25, 17, F)}</g>`;
  base += circ(260, 188, 92, F);

  let top = volumeTop();
  // белая грудка, белый бочок и проточина на лбу (трёхцветная карамелька)
  top += ell(260, 404, 76, 82, B, 'opacity="0.95"');
  top += ell(326, 378, 36, 48, B, 'opacity="0.85" transform="rotate(18 326 378)"');
  top += pth('M 246 102 Q 260 92 274 102 Q 276 152 290 196 Q 260 214 230 196 Q 244 152 246 102 Z', '#FFFBF4');
  // розетки-завитки шерсти
  top += `<g fill="none" stroke="#D99A58" stroke-width="5" stroke-linecap="round" opacity="0.65">
    <path d="M 168 348 q 12 -12 24 0 M 158 392 q 12 -12 24 0 M 174 432 q 12 -12 24 0"/>
    <path d="M 352 348 q 12 -12 24 0 M 362 392 q 12 -12 24 0 M 346 432 q 12 -12 24 0"/>
  </g>`;
  top += `<g fill="none" stroke="#FFF3E0" stroke-width="4.5" stroke-linecap="round" opacity="0.7">
    <path d="M 200 356 q 10 -12 20 -1 M 208 398 q 10 -12 20 -1 M 300 356 q 10 -12 20 -1 M 292 398 q 10 -12 20 -1"/>
  </g>`;
  // внутренние ушки
  top += `<g transform="rotate(${-24 - earRot} 178 170)">${ell(178, 176, 14, 9, '#FFC4D8')}</g>`;
  top += `<g transform="rotate(${24 + earRot} 342 170)">${ell(342, 176, 14, 9, '#FFC4D8')}</g>`;
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  top += ell(222, 128, 38, 18, '#FFFFFF', 'opacity="0.42" transform="rotate(-20 222 128)"');
  // ошейник с морковкой-подвеской
  top += collarBand('url(#collar)', '#4BAF8A');
  top += circ(260, 314, 15, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + `<path d="M 255 308 h 10 l -1 14 -4 5 -4 -5 z" fill="#FF9E6B" stroke="#D9743C" stroke-width="1.8"/>`;
  // мордочка (кошачьего типа: носик-кнопка и усики)
  top += faceSVG({ kind: 'cat', muzzle: B, rx: 46, ry: 31 }, expr, blink);
  return { base, top };
}

/* ============================ Генерируемые клиенты ============================ */

/**
 * Обобщённый кот для процедурных клиентов: палитра и узор приходят из окраса
 * (полоски, «смокинг», носочки, пятна, колор-поинт), а «пушистый» архетип
 * добавляет жабо, пухлые бока и пышный хвост.
 */
function genCatLayers(fur: FurState, expr: Expression, blink: boolean, coat: PetCoat, fluffy: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const A = coat.accent ? 'url(#accent)' : F;
  const S = coat.stripe ? 'url(#stripe)' : null;
  const pat = coat.pattern ?? 'plain';
  const earRot = expr === 'scared' ? 20 : 0;
  const tailW = sh ? (fluffy ? 56 : 48) : fluffy ? 44 : 36;
  const tailPath = 'M 338 448 C 420 462 474 412 468 342 C 462 294 438 264 408 272 C 388 276 376 294 386 312';

  let base =
    `<path d="${tailPath}" fill="none" stroke="${F}" stroke-width="${tailW}" stroke-linecap="round"/>` + catBodyBase(F, sh);
  if (fluffy && sh) {
    base += circ(188, 302, 26, F) + circ(332, 302, 26, F) + circ(206, 322, 22, F) + circ(314, 322, 22, F) + circ(260, 332, 26, F);
  }
  base += catEars(pat === 'points' ? A : F, earRot);
  if (sh || fluffy) base += catCheekFluff(F);
  base += circ(260, 186, 92, F);

  let top = volumeTop();
  top += strk('M 346 448 C 408 454 448 410 452 350', '#FFFFFF', sh ? 7 : 5, 'opacity="0.42"');
  top += ell(260, 404, sh ? 74 : 66, 84, 'url(#bellyG)', 'opacity="0.95"');
  if (fluffy && sh) {
    top += circ(214, 314, 26, 'url(#bellyG)') + circ(306, 314, 26, 'url(#bellyG)') + circ(260, 328, 28, 'url(#bellyG)');
  }
  if (pat === 'stripes' && S) {
    top += `<path d="${tailPath}" fill="none" stroke="${S}" stroke-width="${tailW - 12}" stroke-dasharray="14 28" stroke-dashoffset="6" opacity="0.9"/>`;
    top += `<g fill="none" stroke="${S}" stroke-width="12" stroke-linecap="round" opacity="0.9">
      <path d="M 162 350 q 24 10 38 32"/><path d="M 156 396 q 22 8 34 28"/><path d="M 164 438 q 16 4 26 16"/>
      <path d="M 358 350 q -24 10 -38 32"/><path d="M 364 396 q -22 8 -34 28"/><path d="M 356 438 q -16 4 -26 16"/></g>`;
    top += strk('M 246 116 L 249 142 M 260 108 V 140 M 274 116 L 271 142', S, 9, 'opacity="0.9"');
    top += strk('M 184 178 L 164 168 M 186 200 L 166 198 M 336 178 L 356 168 M 334 200 L 354 198', S, 9, 'opacity="0.9"');
  }
  if (pat === 'socks') {
    top += `<rect x="216" y="454" width="38" height="40" rx="19" fill="url(#bellyG)"/><rect x="266" y="454" width="38" height="40" rx="19" fill="url(#bellyG)"/>`;
    top += ell(154, 489, 30, 14, 'url(#bellyG)') + ell(366, 489, 30, 14, 'url(#bellyG)') + ell(234, 491, 28, 15, 'url(#bellyG)') + ell(286, 491, 28, 15, 'url(#bellyG)');
  }
  if (pat === 'tuxedo') {
    top += ell(260, 404, 84, 96, 'url(#bellyG)', 'opacity="0.95"');
    top += pth('M 246 100 Q 260 92 274 100 Q 274 150 290 196 Q 260 212 230 196 Q 246 150 246 100 Z', 'url(#bellyG)');
    top += `<rect x="214" y="446" width="42" height="48" rx="21" fill="url(#bellyG)"/><rect x="264" y="446" width="42" height="48" rx="21" fill="url(#bellyG)"/>`;
    top += ell(154, 489, 32, 16, 'url(#bellyG)') + ell(366, 489, 32, 16, 'url(#bellyG)') + ell(234, 491, 30, 16, 'url(#bellyG)') + ell(286, 491, 30, 16, 'url(#bellyG)');
  }
  if (pat === 'patches') {
    top += ell(220, 182, 44, 40, 'url(#bellyG)', 'opacity="0.95"');
    top += ell(336, 372, 36, 46, A, 'opacity="0.9" transform="rotate(14 336 372)"');
    if (S) top += ell(186, 398, 32, 40, S, 'opacity="0.88" transform="rotate(-12 186 398)"');
  }
  if (pat === 'points') {
    top += `<path d="M 412 266 C 388 276 376 296 386 314" fill="none" stroke="${A}" stroke-width="${tailW}" stroke-linecap="round"/>`;
    top += `<rect x="214" y="450" width="42" height="44" rx="21" fill="${A}"/><rect x="264" y="450" width="42" height="44" rx="21" fill="${A}"/>`;
    top += ell(154, 489, 32, 16, A) + ell(366, 489, 32, 16, A) + ell(234, 491, 30, 16, A) + ell(286, 491, 30, 16, A);
    top += ell(260, 216, 66, 50, A, 'opacity="0.95"');
  }
  top += toes(234, 490) + toes(286, 490) + toes(154, 488) + toes(366, 488);
  top += catEarInner(earRot);
  top += ell(222, 126, 38, 18, '#FFFFFF', 'opacity="0.42" transform="rotate(-20 222 126)"');
  top += collarBand('url(#collar)', '#B0866A');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + strk('M 252 316 H 268 M 260 308 V 320', '#B87C1C', 3.2);
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 46, ry: 31 }, expr, blink);
  return { base, top };
}

/** Кролик (экзотика): пухлое тельце, длинные ушки и хвостик-помпон. */
function rabbitLayers(fur: FurState, expr: Expression, blink: boolean, coat: PetCoat): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const P = 'url(#pom)';
  const earRot = expr === 'scared' ? 16 : 0;
  const earL = 'M 220 146 C 190 86 182 28 202 20 C 226 12 246 64 256 128 Z';
  const earR = 'M 300 146 C 330 86 338 28 318 20 C 294 12 274 64 264 128 Z';

  let base = '';
  base += circ(388, 448, sh ? 28 : 22, P);
  if (sh) base += circ(150, 410, 26, F) + circ(370, 410, 26, F) + circ(166, 446, 24, F) + circ(354, 446, 24, F);
  base += ell(260, 398, sh ? 126 : 118, 102, F);
  base += ell(260, 452, 116, 40, F);
  // длинные задние лапки
  base += ell(152, 489, 46, 19, F) + ell(368, 489, 46, 19, F);
  base += `<rect x="222" y="422" width="36" height="68" rx="18" fill="${F}"/><rect x="262" y="422" width="36" height="68" rx="18" fill="${F}"/>`;
  base += ell(240, 491, 30, 16, F) + ell(280, 491, 30, 16, F);
  base += `<g transform="rotate(${-earRot} 238 144)">${pth(earL, F)}</g><g transform="rotate(${earRot} 282 144)">${pth(earR, F)}</g>`;
  if (sh) base += circ(184, 214, 22, F) + circ(336, 214, 22, F) + circ(196, 244, 18, F) + circ(324, 244, 18, F);
  base += circ(260, 186, 90, F);

  let top = volumeTop();
  top += ell(260, 404, sh ? 74 : 66, 82, 'url(#bellyG)', 'opacity="0.95"');
  if (coat.stripe) {
    // пятнистый окрас: пятно на боку и на спинке
    top += ell(320, 390, 40, 46, 'url(#stripe)', 'opacity="0.85" transform="rotate(16 320 390)"');
    top += ell(192, 372, 32, 38, 'url(#stripe)', 'opacity="0.8" transform="rotate(-14 192 372)"');
  }
  top += `<g transform="rotate(${-earRot} 238 144)">${pth('M 230 126 C 208 84 204 46 214 40 C 228 38 240 76 246 118 Z', '#FFC4D8')}</g>`;
  top += `<g transform="rotate(${earRot} 282 144)">${pth('M 290 126 C 312 84 316 46 306 40 C 292 38 280 76 274 118 Z', '#FFC4D8')}</g>`;
  top += toes(240, 490) + toes(280, 490) + toes(152, 488) + toes(368, 488);
  top += ell(222, 128, 38, 18, '#FFFFFF', 'opacity="0.42" transform="rotate(-20 222 128)"');
  top += collarBand('url(#collar)', '#B0866A');
  top += circ(260, 314, 16, '#FFD35C', 'stroke="#D9982E" stroke-width="3.5"') + heart(260, 314, 15, '#FF8FB2');
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 46, ry: 31 }, expr, blink);
  return { base, top };
}

/** Ёжик (экзотика): колючая спинка-облако, светлая мордочка и брюшко. */
function hedgehogLayers(fur: FurState, expr: Expression, blink: boolean): Layers {
  const sh = fur === 'shaggy';
  const F = 'url(#fur)';
  const A = 'url(#accent)';
  const ACC = '#8A5E3E';
  // иголки по верхней дуге спинки
  const spikes: string[] = [];
  const n = 26;
  const rx = sh ? 112 : 104;
  const ry = sh ? 106 : 98;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const ang = Math.PI * (0.04 + t * 0.92);
    const px = 260 + Math.cos(ang) * rx;
    const py = 384 - Math.sin(ang) * ry;
    const deg = 90 - (ang * 180) / Math.PI;
    const sc = sh ? 1 : 0.86;
    spikes.push(
      `<path d="M 0 -15 L -9 9 L 9 9 Z" fill="${A}" stroke="${ACC}" stroke-width="2.5" stroke-linejoin="round" transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${deg.toFixed(1)}) scale(${sc})"/>`,
    );
  }

  let base = spikes.join('');
  base += ell(260, 388, sh ? 110 : 104, 102, A);
  base += ell(260, 452, 104, 38, A);
  base += circ(196, 156, 17, F) + circ(324, 156, 17, F);
  base += ell(150, 488, 34, 17, F) + ell(370, 488, 34, 17, F) + ell(232, 490, 28, 15, F) + ell(288, 490, 28, 15, F);

  let top = volumeTop();
  top += circ(196, 158, 9, '#FFC4D8') + circ(324, 158, 9, '#FFC4D8');
  // светлая мордочка и брюшко
  top += ell(260, 222, 72, 64, F);
  top += ell(260, 434, 60, 52, 'url(#bellyG)', 'opacity="0.95"');
  top += `<g fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.35"><path d="M 176 350 q 14 -26 34 -40"/><path d="M 204 320 q 20 -20 46 -26"/><path d="M 300 306 q 18 10 30 26"/></g>`;
  top += toes(232, 490) + toes(288, 490) + toes(150, 488) + toes(370, 488);
  top += ell(222, 150, 34, 16, '#FFFFFF', 'opacity="0.35" transform="rotate(-20 222 150)"');
  top += faceSVG({ kind: 'cat', muzzle: 'url(#bellyG)', rx: 40, ry: 26 }, expr, blink);
  return { base, top };
}

/* ============================ Общие defs и сборка ============================ */

interface PetStyle {
  fur: [string, string, string];
  belly: [string, string];
  pom: [string, string];
  iris: [string, string];
  collar: [string, string];
  accent?: [string, string];
  stripe?: [string, string];
}

const PET_STYLE: Record<string, PetStyle> = {
  luna: {
    // сибирская кошка: тёпло-белая шерсть с холодным серебристым подшёрстком и голубыми глазами
    fur: ['#FFFDF9', '#F5EDE4', '#D6C8BE'],
    belly: ['#FFFFFF', '#FAF2E8'],
    pom: ['#FFFFFF', '#F1E5D8'],
    iris: ['#A8DCFF', '#3D82D8'],
    collar: ['#D2C4FC', '#A48FE3'],
    accent: ['#D8CFDD', '#A79BB8'],
  },
  barsik: {
    // рыжий табби: насыщенный имбирный окрас и контрастные полосы, янтарно-зелёные глаза
    fur: ['#FFD58F', '#F49E48', '#D3772A'],
    belly: ['#FFFAF0', '#FFE9CD'],
    pom: ['#FFE9CC', '#FFD3A0'],
    iris: ['#F2E39B', '#7F9038'],
    collar: ['#93E2D5', '#5BBDB0'],
    stripe: ['#D9781F', '#A6510E'],
  },
  mia: {
    // вельш-корги: красновато-палевый окрас с белой «манишкой», карие глаза
    fur: ['#F9B56C', '#E98D45', '#C86B2C'],
    belly: ['#FFFBF5', '#FFEEDC'],
    pom: ['#FFFFFF', '#FFE9D2'],
    iris: ['#D29A5A', '#5E3719'],
    collar: ['#FFB4A6', '#F58B7B'],
  },
  archi: {
    // королевский пудель: абрикосовая шерсть с кремовыми помпонами, тёмно-карие глаза
    fur: ['#F5CDA0', '#E0AB78', '#C28A56'],
    belly: ['#F8DCC0', '#E7BB94'],
    pom: ['#FAD9B6', '#E6B382'],
    iris: ['#C58B56', '#4E2F1C'],
    collar: ['#BFE3FB', '#84C1EF'],
  },
  iriska: {
    fur: ['#FFF7EC', '#F6E5CE', '#E7CEB0'],
    belly: ['#FFFCF6', '#FFF1DF'],
    pom: ['#FFF7EC', '#F3E2CC'],
    iris: ['#8FD4FF', '#2F74D0'],
    collar: ['#FFE09A', '#F5B84E'],
    accent: ['#9A7965', '#5B4036'],
  },
  bublik: {
    fur: ['#FFF2DF', '#F8D9B3', '#E7BC8E'],
    belly: ['#FFFCF6', '#FFF0DC'],
    pom: ['#FFF6EA', '#FFE4C4'],
    iris: ['#F2D49A', '#8A5A2E'],
    collar: ['#BBD8FB', '#7FA8E8'],
    accent: ['#8A7064', '#5E4A42'],
  },
  grom: {
    fur: ['#FFF0D8', '#FFC98C', '#F19A4C'],
    belly: ['#FFFBF2', '#FFE7C4'],
    pom: ['#FFF8EC', '#FFDCAE'],
    iris: ['#F2D49A', '#6A4222'],
    collar: ['#B4EED9', '#6FC9A8'],
  },
  raccoon: {
    fur: ['#F1ECE6', '#C6BEB6', '#938A82'],
    belly: ['#FFFDF8', '#EFE8DC'],
    pom: ['#EDE8E2', '#C6BEB6'],
    iris: ['#F2C46A', '#9A5E28'],
    collar: ['#BFE9F8', '#6EC6E8'],
    accent: ['#57504E', '#2F2A29'],
  },
  lizard: {
    fur: ['#FFE7A8', '#F7C26A', '#DF9448'],
    belly: ['#FFF6D8', '#F4D79B'],
    pom: ['#FFE7A8', '#F7C26A'],
    iris: ['#FFE08A', '#C77A1A'],
    collar: ['#FFB35C', '#F08A3C'],
    accent: ['#F08A3C', '#C4611F'],
  },
  guinea: {
    fur: ['#FFE9C8', '#F0B878', '#CE8A4A'],
    belly: ['#FFFFFF', '#FFF3E2'],
    pom: ['#FFF3E2', '#F0B878'],
    iris: ['#A8743E', '#3A2416'],
    collar: ['#C4F0DA', '#8FD9B8'],
  },
};

function petStyle(id: PetId): PetStyle {
  const fixed = PET_STYLE[id];
  if (fixed) return fixed;
  const c: PetCoat | undefined = getPetDef(id)?.coat;
  if (c) {
    return { fur: c.fur, belly: c.belly, pom: c.pom, iris: c.iris, collar: c.collar, accent: c.accent, stripe: c.stripe };
  }
  return PET_STYLE.luna;
}

function petDefs(id: PetId): string {
  const st = petStyle(id);
  let d = '';
  d += furGrad('fur', st.fur[0], st.fur[1], st.fur[2]);
  d += furGrad('bellyG', st.belly[0], st.belly[0], st.belly[1]);
  d += furGrad('pom', st.pom[0], st.pom[1], st.pom[1]);
  d += lin('iris', [
    [0, st.iris[0]],
    [1, st.iris[1]],
  ]);
  d += lin('collar', [
    [0, st.collar[0]],
    [1, st.collar[1]],
  ]);
  if (st.accent) d += furGrad('accent', st.accent[0], st.accent[0], st.accent[1]);
  if (st.stripe) {
    d += lin('stripe', [
      [0, st.stripe[0]],
      [1, st.stripe[1]],
    ]);
  }
  d += blurFilter('soft', 6);
  d += OUTLINE_FILTER;
  d += OUTLINE_SOFT;
  // объём: мягкий свет и тень (радиальные градиенты, гаснут к краям)
  d += rad('lit', [
    [0, '#FFFFFF', 0.8],
    [0.55, '#FFFFFF', 0.3],
    [1, '#FFFFFF', 0],
  ], 0.42, 0.4, 0.62);
  d += rad('shade', [
    [0, '#4A2C3A', 0.55],
    [0.55, '#4A2C3A', 0.24],
    [1, '#4A2C3A', 0],
  ], 0.55, 0.55, 0.62);
  return d;
}

function petLayers(id: PetId, fur: FurState, expr: Expression, blink: boolean): Layers {
  // сгенерированные клиенты рисуются по архетипу и окрасу
  if (!PET_STYLE[id]) {
    const def = getPetDef(id);
    const coat = def?.coat;
    if (def && coat) {
      switch (def.archetype ?? 'cat') {
        case 'cat':
          return genCatLayers(fur, expr, blink, coat, false);
        case 'catFluffy':
          return genCatLayers(fur, expr, blink, coat, true);
        case 'dogCorgi':
          return miaLayers(fur, expr, blink);
        case 'dogBulldog':
          return bublikLayers(fur, expr, blink);
        case 'dogSpitz':
          return gromLayers(fur, expr, blink);
        case 'dogPoodle':
          return archiLayers(fur, expr, blink);
        case 'raccoon':
          return raccoonLayers(fur, expr, blink);
        case 'lizard':
          return lizardLayers(fur, expr, blink);
        case 'guinea':
          return guineaLayers(fur, expr, blink);
        case 'rabbit':
          return rabbitLayers(fur, expr, blink, coat);
        case 'hedgehog':
          return hedgehogLayers(fur, expr, blink);
      }
    }
  }
  switch (id) {
    case 'luna':
      return lunaLayers(fur, expr, blink);
    case 'barsik':
      return barsikLayers(fur, expr, blink);
    case 'mia':
      return miaLayers(fur, expr, blink);
    case 'archi':
      return archiLayers(fur, expr, blink);
    case 'iriska':
      return iriskaLayers(fur, expr, blink);
    case 'bublik':
      return bublikLayers(fur, expr, blink);
    case 'grom':
      return gromLayers(fur, expr, blink);
    case 'raccoon':
      return raccoonLayers(fur, expr, blink);
    case 'lizard':
      return lizardLayers(fur, expr, blink);
    case 'guinea':
      return guineaLayers(fur, expr, blink);
    default:
      return lunaLayers(fur, expr, blink);
  }
}

function petMarkup(id: PetId, fur: FurState, expr: Expression, blink: boolean, filterId = 'ol'): string {
  const l = petLayers(id, fur, expr, blink);
  // coatFinish — штрихи состояния шерсти (лохматая/постриженная), общие для всех питомцев
  return `<g filter="url(#${filterId})">${l.base}</g>${l.top}${coatFinish(fur)}`;
}

/**
 * Полная SVG-иллюстрация питомца (520×520).
 * `blink` — кадр моргания (закрытые глаза, спокойная мордочка).
 */
export function petSVG(id: PetId, fur: FurState, expr: Expression, blink = false): string {
  const shadow = `<ellipse cx="260" cy="503" rx="150" ry="16" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520"><defs>${petDefs(id)}</defs>${shadow}${petMarkup(id, fur, expr, blink)}</svg>`;
}

/** Круглый аватар (портрет) 240×240 для карточек, окон и меню. */
export function avatarSVG(id: PetId, expr: Expression = 'happy'): string {
  const body = petMarkup(id, 'trimmed', expr, false, 'olSoft');
  const bg = rad('avBg', [
    [0, '#FFF7F9'],
    [1, '#FFE6EE'],
  ]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="112 26 296 296"><defs>${petDefs(id)}${bg}<clipPath id="avClip"><circle cx="260" cy="186" r="142"/></clipPath></defs><circle cx="260" cy="186" r="146" fill="#FFF3F6"/><circle cx="260" cy="186" r="143" fill="url(#avBg)"/><g clip-path="url(#avClip)">${body}</g><circle cx="260" cy="186" r="138.5" fill="none" stroke="#F9C8D6" stroke-width="7"/></svg>`;
}

/* ============================ Наложения состояний ============================ */

/**
 * Коготки на лапках (v1.34): острые кончики видны, пока мастер не подстриг когти
 * (этап «Коготки»). После процедуры оверлей прячется — внешний вид отражает уход.
 */
export function clawsOverlaySVG(): string {
  const claw = (x: number, y: number, rot: number, s = 1): string =>
    `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><path d="M 0 0 C 5 -2 9 2 8 9 C 4 7 1 5 0 0 Z" fill="#FFF6E4" stroke="#7E6252" stroke-width="2.2" stroke-linejoin="round"/></g>`;
  const body =
    // передние лапки — по три коготка (v1.34: чуть крупнее, чтобы читались в игре)
    claw(221, 498, -9, 1.25) +
    claw(234, 500, -2, 1.25) +
    claw(247, 498, 6, 1.25) +
    claw(273, 498, -6, 1.25) +
    claw(286, 500, 2, 1.25) +
    claw(299, 498, 9, 1.25) +
    // задние — по три, чуть меньше
    claw(140, 496, -11, 1.08) +
    claw(152, 498, -3, 1.08) +
    claw(165, 496, 7, 1.08) +
    claw(355, 496, -7, 1.08) +
    claw(368, 498, 3, 1.08) +
    claw(381, 496, 11, 1.08);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520">${body}</svg>`;
}

/**
 * Глянец ухоженной шерсти (v1.34): мягкие блики на макушке, плече, спине и хвосте + искорки.
 * Показывается после уходового средства и сушки — питомец выглядит чистым и блестящим.
 */
export function glossOverlaySVG(): string {
  const shine = (d: string, w: number, op: number): string => strk(d, '#FFFFFF', w, `opacity="${op}"`);
  const star = (x: number, y: number, s: number, op = 0.85): string =>
    `<g transform="translate(${x} ${y}) scale(${s})" opacity="${op}"><path d="M 0 -10 L 2.6 -2.6 L 10 0 L 2.6 2.6 L 0 10 L -2.6 2.6 L -10 0 L -2.6 -2.6 Z" fill="#FFFDF5"/></g>`;
  const body = `
    ${ell(238, 122, 54, 20, '#FFFFFF', 'opacity="0.34" transform="rotate(-14 238 122)" filter="url(#soft)"')}
    ${ell(196, 348, 22, 46, '#FFFFFF', 'opacity="0.26" transform="rotate(16 196 348)" filter="url(#soft)"')}
    ${ell(320, 336, 18, 40, '#FFFFFF', 'opacity="0.2" transform="rotate(-12 320 336)" filter="url(#soft)"')}
    ${shine('M 196 150 Q 232 128 278 134', 6, 0.5)}
    ${shine('M 360 446 Q 420 430 440 366', 6, 0.42)}
    ${ell(250, 420, 30, 40, '#FFFFFF', 'opacity="0.14" filter="url(#soft)"')}
    ${star(150, 300, 0.9, 0.8)}${star(374, 300, 0.7, 0.7)}${star(340, 176, 0.6, 0.75)}${star(214, 452, 0.55, 0.65)}
    <g fill="#FFFFFF" opacity="0.7"><circle cx="184" cy="392" r="3"/><circle cx="330" cy="410" r="2.6"/><circle cx="292" cy="108" r="2.4"/></g>
  `;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520"><defs>${blurFilter('soft', 6)}</defs>${body}</svg>`;
}

/**
 * «Освежить»: лёгкая пыль, взъерошенные пряди, пылинки и пара сухих листочков.
 * Без больших коричневых пятен — питомец выглядит неухоженным, а не перепачканным в грязи.
 */
export function dirtOverlaySVG(): string {
  const dust = (cx: number, cy: number, rx: number, ry: number, rot: number, op: number) =>
    `<g transform="translate(${cx} ${cy}) rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="url(#dust)" opacity="${op}"/></g>`;
  const wisp = (d: string): string => strk(d, '#8E7E70', 4.5, 'opacity="0.6"');
  const speck = (cx: number, cy: number, r: number, op = 0.7): string => circ(cx, cy, r, '#A39383', `opacity="${op}"`);
  const leaf = (cx: number, cy: number, rot: number, s = 1): string =>
    `<g transform="translate(${cx} ${cy}) rotate(${rot}) scale(${s})"><path d="M 0 0 C 10 -11 26 -9 32 2 C 21 11 6 10 0 0 Z" fill="#BFAE72" stroke="#8E7A48" stroke-width="2.2" stroke-linejoin="round"/><path d="M 5 1 C 13 -1 21 0 27 2" stroke="#8E7A48" stroke-width="1.8" fill="none"/></g>`;
  // v1.16: пыль — небольшие ровные пятнышки по всему силуэту, а не крупные «маски» на туловище
  const body = `
    <!-- лёгкая пыль: лапки, бочки, щёчки, хвост -->
    ${dust(232, 484, 22, 9, 0, 0.5)}${dust(288, 484, 21, 9, 0, 0.5)}
    ${dust(160, 474, 15, 11, -15, 0.42)}${dust(360, 472, 14, 10, 12, 0.42)}
    ${dust(198, 366, 17, 12, -18, 0.34)}${dust(324, 372, 16, 11, 14, 0.34)}
    ${dust(260, 420, 20, 11, 0, 0.28)}
    ${dust(190, 240, 13, 10, -12, 0.3)}${dust(330, 236, 12, 9, 10, 0.3)}
    ${dust(388, 438, 14, 11, 8, 0.34)}
    <!-- лёгкая «взъерошенность»: непослушные пряди -->
    ${wisp('M 236 104 q -6 -16 4 -22 q 8 8 4 20')}${wisp('M 262 96 q 0 -18 10 -22 q 6 10 -2 22')}${wisp('M 290 104 q 8 -14 18 -12 q -2 10 -12 16')}
    ${wisp('M 166 332 q -12 8 -10 22')}${wisp('M 354 332 q 12 8 10 22')}${wisp('M 176 430 q -10 8 -6 18')}${wisp('M 344 430 q 10 8 6 18')}
    <!-- пылинки, соринки и пара сухих листочков -->
    ${speck(212, 404, 4)}${speck(304, 444, 5)}${speck(250, 350, 3.4)}${speck(346, 190, 4)}${speck(176, 310, 3.6)}${speck(292, 258, 3)}${speck(370, 410, 4.2)}${speck(150, 408, 3.2)}
    ${leaf(328, 128, 28, 0.72)}${leaf(182, 398, -36, 0.62)}
  `;
  const defs = rad(
    'dust',
    [
      [0, '#E3D7C6', 0.75],
      [0.6, '#D2C3AE', 0.5],
      [1, '#C4B39E', 0],
    ],
    0.5,
    0.5,
    0.55,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520"><defs>${defs}</defs>${body}</svg>`;
}

/** Пена из пузырьков. */
export function foamOverlaySVG(): string {
  const bub = (cx: number, cy: number, r: number, op = 1) => `
    <g opacity="${op}">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#bubG)" stroke="#FFFFFF" stroke-width="${Math.max(3, r * 0.14)}" opacity="0.95"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.72}" fill="none" stroke="#FFFFFF" stroke-width="${Math.max(1.5, r * 0.07)}" opacity="0.6"/>
      <ellipse cx="${cx - r * 0.34}" cy="${cy - r * 0.38}" rx="${r * 0.28}" ry="${r * 0.17}" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 ${cx - r * 0.34} ${cy - r * 0.38})"/>
      <circle cx="${cx + r * 0.36}" cy="${cy + r * 0.36}" r="${r * 0.1}" fill="#FFFFFF" opacity="0.8"/>
    </g>`;
  const body = `
    ${bub(214, 244, 16, 0.9)}${bub(304, 238, 14, 0.9)}${bub(258, 216, 13, 0.85)}
    ${bub(178, 196, 12, 0.85)}${bub(342, 200, 15, 0.9)}${bub(360, 236, 11, 0.85)}
    ${bub(196, 336, 30)}${bub(262, 362, 36)}${bub(322, 340, 30)}${bub(236, 306, 24)}${bub(292, 308, 24)}${bub(260, 282, 22)}
    ${bub(160, 388, 22)}${bub(362, 392, 22)}${bub(200, 420, 18)}${bub(324, 424, 18)}${bub(262, 424, 20)}
    ${bub(118, 320, 9, 0.85)}${bub(408, 306, 10, 0.85)}${bub(396, 268, 7, 0.8)}${bub(132, 268, 8, 0.8)}
    ${bub(226, 460, 14)}${bub(300, 462, 12)}${bub(244, 444, 10)}
  `;
  const defs = rad('bubG', [
    [0, '#FFFFFF', 0.55],
    [0.6, '#E3F6FF', 0.55],
    [0.9, '#A7DFF7', 0.85],
    [1, '#FFFFFF', 0.98],
  ]);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520"><defs>${defs}</defs>${body}</svg>`;
}

/**
 * Мокрая шёрстка после купания: короткие глянцевые блики, капли на шерсти и срывающиеся вниз,
 * лёгкая лужица под лапками. Без заливок-пятен — питомец выглядит чистым (v1.16).
 * Накладывается с прозрачностью = wetness.
 */
export function wetOverlaySVG(): string {
  const drop = (cx: number, cy: number, s: number) =>
    `<path d="M${cx} ${cy - 12 * s} c${5 * s} ${8 * s} ${8 * s} ${13 * s} ${8 * s} ${18 * s} a${8 * s} ${8 * s} 0 0 1 ${-16 * s} 0 c0 ${-5 * s} ${3 * s} ${-10 * s} ${8 * s} ${-18 * s}z" fill="url(#dropG)" stroke="#FFFFFF" stroke-width="${2.4 * s}" opacity="0.92"/>`;
  const shine = (d: string, w = 6, op = 0.55): string => strk(d, '#FFFFFF', w, `opacity="${op}"`);
  // v1.15–1.16: после мытья шёрстка должна выглядеть чистой и лишь слегка влажной.
  // Никаких полупрозрачных «масок» и пятен на туловище — только короткие блики и капли,
  // которые постепенно исчезают, пока питомца вытирают и сушат.
  const body = `
    <!-- короткие мокрые блики: макушка, грудка, бока -->
    ${shine('M 208 140 Q 240 118 282 120', 7, 0.55)}${shine('M 180 352 Q 168 388 178 424', 6, 0.4)}
    ${shine('M 208 410 Q 236 398 264 408', 5, 0.42)}
    ${shine('M 336 352 Q 348 386 340 420', 5, 0.35)}
    <!-- капли: висят на шерсти и срываются вниз -->
    ${drop(144, 342, 1)}${drop(392, 310, 1.12)}${drop(150, 448, 0.92)}${drop(390, 452, 1.02)}${drop(330, 264, 0.86)}${drop(186, 258, 0.8)}
    ${drop(364, 204, 0.78)}${drop(214, 464, 0.72)}${drop(308, 470, 0.72)}${drop(258, 282, 0.66)}
    ${drop(118, 476, 0.62)}${drop(414, 420, 0.66)}${drop(176, 506, 0.55)}${drop(346, 510, 0.6)}${drop(258, 504, 0.5)}
    <ellipse cx="260" cy="507" rx="104" ry="8" fill="#6FA8D6" opacity="0.14"/>
    <g fill="#FFFFFF" opacity="0.75"><circle cx="360" cy="378" r="3.6"/><circle cx="152" cy="404" r="3"/><circle cx="204" cy="308" r="2.8"/><circle cx="336" cy="162" r="3"/><circle cx="286" cy="440" r="2.6"/></g>
  `;
  const defs =
    rad(
      'dropG',
      [
        [0, '#E6F7FF'],
        [0.5, '#8CD6F7'],
        [1, '#4AA8E0'],
      ],
      0.4,
      0.4,
      0.7,
    );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520"><defs>${defs}</defs>${body}</svg>`;
}

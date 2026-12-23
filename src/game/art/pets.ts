import { lin, rad, blurFilter, heart } from './svg';
import type { PetId, Expression, FurState } from '../types';

/* =========================================================================
 *  Четыре питомца (2 кошки, 2 собаки) в системе координат 520×520.
 *  Общий «скелет»: голова (260,188) r≈94, туловище (260,370), лапы на y≈494,
 *  поэтому наложения (грязь, пена, мокрость) подходят всем.
 * ========================================================================= */

const DARK = '#4A342C';

function furGrad(id: string, c1: string, c2: string, c3: string): string {
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="60" x2="0" y2="510"><stop offset="0" stop-color="${c1}"/><stop offset="0.55" stop-color="${c2}"/><stop offset="1" stop-color="${c3}"/></linearGradient>`;
}

function eyeOpen(x: number, y: number, iris: string, rx = 16, ry = 19, pupil = 1): string {
  return `<g>
    <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#FFFFFF" stroke="${DARK}" stroke-width="3.5"/>
    <ellipse cx="${x}" cy="${y + 1}" rx="${rx - 3.5}" ry="${ry - 3}" fill="${iris}"/>
    <ellipse cx="${x}" cy="${y + 1}" rx="${rx * 0.5 * pupil}" ry="${ry * 0.62 * pupil}" fill="#2E211D"/>
    <circle cx="${x - rx * 0.32}" cy="${y - ry * 0.38}" r="${rx * 0.34}" fill="#FFFFFF"/>
    <circle cx="${x + rx * 0.36}" cy="${y + ry * 0.36}" r="${rx * 0.16}" fill="#FFFFFF" opacity="0.85"/>
  </g>`;
}

interface FaceOpts {
  iris: string;
  muzzle: string;
  whiskers?: boolean;
  lashes?: boolean;
}

function faceSVG(kind: 'cat' | 'dog', expr: Expression, o: FaceOpts): string {
  let s = '';
  // мордочка
  s += `<ellipse cx="260" cy="${kind === 'cat' ? 226 : 230}" rx="${kind === 'cat' ? 48 : 52}" ry="${kind === 'cat' ? 34 : 37}" fill="${o.muzzle}" opacity="0.95"/>`;
  // румянец
  const blushOp = expr === 'happy' ? 0.68 : expr === 'scared' ? 0.25 : 0.45;
  s += `<ellipse cx="182" cy="220" rx="17" ry="9" fill="#FF9BB5" opacity="${blushOp}"/><ellipse cx="338" cy="220" rx="17" ry="9" fill="#FF9BB5" opacity="${blushOp}"/>`;

  // глаза и брови
  if (expr === 'happy') {
    s += `<g fill="none" stroke="${DARK}" stroke-width="6.5" stroke-linecap="round"><path d="M204 194 Q223 172 242 194"/><path d="M278 194 Q297 172 316 194"/></g>`;
  } else if (expr === 'scared') {
    s += eyeOpen(223, 188, o.iris, 20, 22, 0.6) + eyeOpen(297, 188, o.iris, 20, 22, 0.6);
    s += `<g fill="none" stroke="${DARK}" stroke-width="5" stroke-linecap="round"><path d="M200 150 Q218 142 240 154"/><path d="M320 150 Q302 142 280 154"/></g>`;
  } else if (expr === 'worried') {
    s += eyeOpen(223, 191, o.iris, 16, 17, 0.9) + eyeOpen(297, 191, o.iris, 16, 17, 0.9);
    s += `<g fill="none" stroke="${DARK}" stroke-width="5" stroke-linecap="round"><path d="M200 164 Q218 154 240 168"/><path d="M320 164 Q302 154 280 168"/></g>`;
  } else {
    s += eyeOpen(223, 190, o.iris, 16, 19) + eyeOpen(297, 190, o.iris, 16, 19);
  }
  if (o.lashes && expr !== 'happy' && expr !== 'scared') {
    s += `<g fill="none" stroke="${DARK}" stroke-width="3.2" stroke-linecap="round"><path d="M208 180 L197 173"/><path d="M206 187 L194 186"/><path d="M312 180 L323 173"/><path d="M314 187 L326 186"/></g>`;
  }

  // носик
  s += `<path d="M250 208 Q260 203 270 208 Q270 216 260 221 Q250 216 250 208 Z" fill="${kind === 'cat' ? '#F28AA0' : '#7A5648'}" stroke="${DARK}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="256" cy="209" rx="3.2" ry="1.8" fill="#FFFFFF" opacity="0.75"/>`;
  s += `<path d="M260 221 V228" stroke="${DARK}" stroke-width="3.5" stroke-linecap="round"/>`;

  // рот
  if (expr === 'happy') {
    s += `<path d="M242 225 Q260 258 278 225 Z" fill="#D9646F" stroke="${DARK}" stroke-width="4" stroke-linejoin="round"/>`;
    s += `<path d="M250 240 Q260 232 270 240 Q266 250 260 247 Q254 250 250 240 Z" fill="#FF9EA8"/>`;
  } else if (expr === 'scared') {
    s += `<ellipse cx="260" cy="240" rx="9" ry="11" fill="#B85A66" stroke="${DARK}" stroke-width="3.5"/>`;
  } else if (expr === 'worried') {
    s += `<path d="M243 237 Q250 230 257 237 Q264 244 271 237" fill="none" stroke="${DARK}" stroke-width="4.5" stroke-linecap="round"/>`;
  } else {
    s += `<path d="M243 230 Q252 241 260 232 Q268 241 277 230" fill="none" stroke="${DARK}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  }

  // усы
  if (o.whiskers) {
    s += `<g stroke="${DARK}" stroke-width="2.6" stroke-linecap="round" opacity="0.75" fill="none"><path d="M204 220 L156 210"/><path d="M204 228 L154 232"/><path d="M204 236 L160 252"/><path d="M316 220 L364 210"/><path d="M316 228 L366 232"/><path d="M316 236 L360 252"/></g>`;
  }
  // капелька пота при стрессе
  if (expr === 'worried' || expr === 'scared') {
    s += `<path d="M352 132 c5 8 8 13 8 18 a8 8 0 0 1 -16 0 c0 -5 3 -10 8 -18z" fill="#8CD6F7" stroke="#FFFFFF" stroke-width="2.5"/>`;
  }
  return s;
}

/** Общие передние лапы с «носочками» */
function paws(o: {
  legFill: string;
  pawFill: string;
  stroke: string;
  sh: boolean;
  fluffFill?: string;
}): string {
  const { legFill, pawFill, stroke, sh } = o;
  const fluff = (cx: number, cy: number, r: number) =>
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${o.fluffFill ?? legFill}"/>`;
  return `
    <ellipse cx="160" cy="488" rx="32" ry="15" fill="${pawFill}" stroke="${stroke}" stroke-width="3.2"/>
    <ellipse cx="360" cy="488" rx="32" ry="15" fill="${pawFill}" stroke="${stroke}" stroke-width="3.2"/>
    <rect x="212" y="414" width="44" height="86" rx="22" fill="${legFill}" stroke="${stroke}" stroke-width="3.2"/>
    <rect x="264" y="414" width="44" height="86" rx="22" fill="${legFill}" stroke="${stroke}" stroke-width="3.2"/>
    ${sh ? fluff(208, 452, 15) + fluff(312, 452, 15) + fluff(214, 470, 11) + fluff(306, 470, 11) : ''}
    <ellipse cx="234" cy="494" rx="30" ry="16" fill="${pawFill}" stroke="${stroke}" stroke-width="3.2"/>
    <ellipse cx="286" cy="494" rx="30" ry="16" fill="${pawFill}" stroke="${stroke}" stroke-width="3.2"/>
    <g stroke="${stroke}" stroke-width="2.8" stroke-linecap="round" opacity="0.75">
      <path d="M226 488 v9 M236 487 v10 M246 488 v9"/>
      <path d="M274 488 v9 M284 487 v10 M294 488 v9"/>
      <path d="M152 484 v8 M162 483 v9 M172 484 v8"/>
      <path d="M348 484 v8 M358 483 v9 M368 484 v8"/>
    </g>`;
}

/** Боковые пушистые «облачка» для лохматого состояния */
function bodyFluff(fill: string, sh: boolean, r: number, xs: Array<[number, number, number]>): string {
  if (!sh) return '';
  return xs.map(([cx, cy, rr]) => `<circle cx="${cx}" cy="${cy}" r="${rr * r}" fill="${fill}"/>`).join('');
}

/* ============================ Луна — сибирская кошка ============================ */

function lunaBody(fur: FurState, expr: Expression): string {
  const sh = fur === 'shaggy';
  const furFill = 'url(#fur)';
  const stroke = '#D6C0AA';
  const strokeW = 3;
  const earsRot = expr === 'scared' ? 1 : 0;

  const tailW = sh ? 46 : 34;
  let s = '';
  // хвост
  s += `<path d="M356 440 C430 434 466 384 452 322 C444 292 412 288 404 314" fill="none" stroke="${furFill}" stroke-width="${tailW}" stroke-linecap="round"/>`;
  s += `<path d="M356 440 C430 434 466 384 452 322 C444 292 412 288 404 314" fill="none" stroke="#FFFFFF" stroke-width="${tailW * 0.22}" stroke-linecap="round" opacity="0.35" transform="translate(-6 -4)"/>`;
  if (sh) {
    s += `<circle cx="408" cy="300" r="30" fill="url(#accent)"/><circle cx="434" cy="332" r="26" fill="url(#accent)"/>`;
  }
  s += `<circle cx="404" cy="314" r="${sh ? 26 : 17}" fill="url(#accent)" stroke="#8E88AC" stroke-width="3"/>`;

  // туловище
  s += bodyFluff(furFill, sh, 1, [
    [150, 372, 30],
    [146, 414, 27],
    [370, 372, 30],
    [374, 414, 27],
    [182, 318, 24],
    [338, 318, 24],
  ]);
  s += `<ellipse cx="260" cy="370" rx="${sh ? 122 : 112}" ry="122" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  // грудное жабо
  if (sh) {
    s += `<circle cx="212" cy="308" r="26" fill="url(#bellyG)"/><circle cx="308" cy="308" r="26" fill="url(#bellyG)"/><circle cx="260" cy="320" r="28" fill="url(#bellyG)"/>`;
  }
  s += `<ellipse cx="260" cy="398" rx="72" ry="84" fill="url(#bellyG)" opacity="0.92"/>`;
  // полосочки-тени на боках (мягкие)
  s += `<g fill="none" stroke="#E3D0BC" stroke-width="6" stroke-linecap="round" opacity="0.6"><path d="M158 360 q22 8 36 28"/><path d="M156 398 q20 6 32 22"/><path d="M362 360 q-22 8 -36 28"/><path d="M364 398 q-20 6 -32 22"/></g>`;

  // лапы
  s += `<rect x="212" y="414" width="44" height="86" rx="22" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  s += `<rect x="264" y="414" width="44" height="86" rx="22" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  if (sh) s += `<circle cx="208" cy="452" r="15" fill="${furFill}"/><circle cx="312" cy="452" r="15" fill="${furFill}"/>`;
  s += `<ellipse cx="160" cy="488" rx="32" ry="15" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  s += `<ellipse cx="360" cy="488" rx="32" ry="15" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  s += `<ellipse cx="234" cy="494" rx="30" ry="16" fill="url(#bellyG)" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  s += `<ellipse cx="286" cy="494" rx="30" ry="16" fill="url(#bellyG)" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  s += `<g stroke="${stroke}" stroke-width="2.8" stroke-linecap="round" opacity="0.8"><path d="M226 488 v9 M236 487 v10 M246 488 v9 M274 488 v9 M284 487 v10 M294 488 v9 M152 484 v8 M162 483 v9 M172 484 v8 M348 484 v8 M358 483 v9 M368 484 v8"/></g>`;

  // ошейник с медальоном
  s += `<path d="M166 270 Q260 310 354 270 L356 292 Q260 334 164 292 Z" fill="url(#collar)" stroke="#8E7ACB" stroke-width="3.2"/>`;
  s += `<circle cx="260" cy="316" r="15" fill="#FFD35C" stroke="#E0A02A" stroke-width="3"/>${heart(260, 316, 15, '#FFFFFF', 'opacity="0.9"')}`;

  // уши
  const earL = `<g transform="rotate(${earsRot ? -14 : 0} 212 128)">
    <path d="M182 132 L164 52 Q164 38 180 44 L242 86 Z" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>
    <path d="M190 118 L179 64 L222 90 Z" fill="#FFC2D4"/>
    <path d="M164 52 Q164 38 180 44 L196 56 L172 64 Z" fill="url(#accent)" stroke="#8E88AC" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M186 108 L180 80 M194 104 L190 88" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
  </g>`;
  const earR = `<g transform="rotate(${earsRot ? 14 : 0} 308 128)">
    <path d="M338 132 L356 52 Q356 38 340 44 L278 86 Z" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>
    <path d="M330 118 L341 64 L298 90 Z" fill="#FFC2D4"/>
    <path d="M356 52 Q356 38 340 44 L324 56 L348 64 Z" fill="url(#accent)" stroke="#8E88AC" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M334 108 L340 80 M326 104 L330 88" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.85"/>
  </g>`;
  s += earL + earR;

  // голова
  if (sh) {
    // пушистые щёчки
    s += `<path d="M172 196 L134 214 L164 226 L136 250 L172 252 L156 272 L196 268 Z" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;
    s += `<path d="M348 196 L386 214 L356 226 L384 250 L348 252 L364 272 L324 268 Z" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;
    // хохолок
    s += `<path d="M232 104 L246 74 L258 96 L272 72 L284 98 L296 82 L292 108 Z" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}" stroke-linejoin="round"/>`;
  }
  s += `<circle cx="260" cy="188" r="94" fill="${furFill}" stroke="${stroke}" stroke-width="${strokeW}"/>`;
  // «М»-образная отметина на лбу
  s += `<g fill="none" stroke="#B3AACB" stroke-width="7" stroke-linecap="round" opacity="0.8"><path d="M244 136 Q252 152 260 140 Q268 152 276 136"/><path d="M250 124 V134 M270 124 V134"/></g>`;
  // бантик у левого уха
  s += `<g transform="translate(0 -14)"><path d="M206 132 L178 116 V148 Z" fill="#FFB0C8" stroke="#E06A8E" stroke-width="3" stroke-linejoin="round"/><path d="M206 132 L234 116 V148 Z" fill="#FFB0C8" stroke="#E06A8E" stroke-width="3" stroke-linejoin="round"/><circle cx="206" cy="132" r="7.5" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.8"/></g>`;
  // морда
  s += faceSVG('cat', expr, { iris: 'url(#iris)', muzzle: '#FFFFFF', whiskers: true, lashes: true });
  return s;
}

/* ============================ Барсик — рыжий полосатый кот ============================ */

function barsikBody(fur: FurState, expr: Expression): string {
  const sh = fur === 'shaggy';
  const furFill = 'url(#fur)';
  const stroke = '#C96B2C';
  const stripe = '#C9621F';
  const earsRot = expr === 'scared' ? 1 : 0;
  const tailW = sh ? 44 : 34;

  let s = '';
  // хвост с полосками
  const tailPath = 'M356 440 C428 432 462 380 446 320 C438 292 408 290 402 314';
  s += `<path d="${tailPath}" fill="none" stroke="${furFill}" stroke-width="${tailW}" stroke-linecap="round"/>`;
  s += `<path d="${tailPath}" fill="none" stroke="${stripe}" stroke-width="${tailW}" stroke-linecap="butt" stroke-dasharray="12 30" stroke-dashoffset="8" opacity="0.85"/>`;
  s += `<circle cx="402" cy="314" r="${sh ? 24 : 17}" fill="${stripe}"/>`;

  // туловище
  s += bodyFluff(furFill, sh, 1, [
    [150, 372, 30],
    [146, 414, 27],
    [370, 372, 30],
    [374, 414, 27],
    [182, 318, 24],
    [338, 318, 24],
  ]);
  s += `<ellipse cx="260" cy="370" rx="${sh ? 122 : 112}" ry="122" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // полоски на боках
  s += `<g fill="none" stroke="${stripe}" stroke-width="11" stroke-linecap="round" opacity="0.82">
    <path d="M150 346 q28 10 46 34"/><path d="M146 392 q26 8 40 30"/><path d="M152 434 q18 4 28 18"/>
    <path d="M370 346 q-28 10 -46 34"/><path d="M374 392 q-26 8 -40 30"/><path d="M368 434 q-18 4 -28 18"/>
  </g>`;
  if (sh) {
    s += `<circle cx="212" cy="308" r="26" fill="url(#bellyG)"/><circle cx="308" cy="308" r="26" fill="url(#bellyG)"/><circle cx="260" cy="322" r="28" fill="url(#bellyG)"/>`;
  }
  s += `<ellipse cx="260" cy="400" rx="68" ry="82" fill="url(#bellyG)" opacity="0.95"/>`;
  s += `<g fill="none" stroke="${stripe}" stroke-width="8" stroke-linecap="round" opacity="0.55"><path d="M208 372 q22 4 34 16"/><path d="M312 372 q-22 4 -34 16"/></g>`;

  // лапы с белыми носочками
  s += paws({ legFill: furFill, pawFill: '#FFF3E0', stroke, sh, fluffFill: furFill });
  // ошейник с бубенчиком
  s += `<path d="M166 270 Q260 310 354 270 L356 292 Q260 334 164 292 Z" fill="url(#collar)" stroke="#3E9B8E" stroke-width="3.2"/>`;
  s += `<circle cx="260" cy="316" r="15" fill="#FFD35C" stroke="#E0A02A" stroke-width="3"/><path d="M252 318 H268 M260 310 V322" stroke="#C98A1E" stroke-width="3" stroke-linecap="round"/><circle cx="260" cy="324" r="2.6" fill="#C98A1E"/>`;

  // уши
  const earL = `<g transform="rotate(${earsRot ? -14 : 0} 212 128)">
    <path d="M180 134 L160 50 Q160 36 177 42 L242 86 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M189 118 L177 63 L222 90 Z" fill="#FFC2A8"/>
    <path d="M160 50 Q160 36 177 42 L196 54 L172 64 Z" fill="${stripe}"/>
    <path d="M186 108 L180 80 M194 104 L190 88" stroke="#FFE3C4" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
  </g>`;
  const earR = `<g transform="rotate(${earsRot ? 14 : 0} 308 128)">
    <path d="M340 134 L360 50 Q360 36 343 42 L278 86 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M331 118 L343 63 L298 90 Z" fill="#FFC2A8"/>
    <path d="M360 50 Q360 36 343 42 L324 54 L348 64 Z" fill="${stripe}"/>
    <path d="M334 108 L340 80 M326 104 L330 88" stroke="#FFE3C4" stroke-width="3" stroke-linecap="round" opacity="0.9"/>
  </g>`;
  s += earL + earR;

  if (sh) {
    s += `<path d="M172 196 L134 212 L164 226 L138 250 L172 252 L158 272 L196 268 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="M348 196 L386 212 L356 226 L382 250 L348 252 L362 272 L324 268 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="M234 102 L248 74 L260 96 L272 74 L286 100 L296 86 L290 106 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  s += `<circle cx="260" cy="188" r="94" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // полоски на лбу и висках
  s += `<g fill="none" stroke="${stripe}" stroke-width="8" stroke-linecap="round" opacity="0.85">
    <path d="M246 112 L249 140"/><path d="M260 106 V138"/><path d="M274 112 L271 140"/>
    <path d="M180 180 L162 172"/><path d="M182 198 L164 198"/><path d="M340 180 L358 172"/><path d="M338 198 L356 198"/>
  </g>`;
  s += `<ellipse cx="260" cy="230" rx="50" ry="34" fill="url(#bellyG)" opacity="0.95"/>`;
  s += faceSVG('cat', expr, { iris: 'url(#iris)', muzzle: 'url(#bellyG)', whiskers: true });
  return s;
}

/* ============================ Мия — корги ============================ */

function miaBody(fur: FurState, expr: Expression): string {
  const sh = fur === 'shaggy';
  const furFill = 'url(#fur)';
  const stroke = '#D39456';
  const earsRot = expr === 'scared' || expr === 'worried' ? 1 : 0;

  let s = '';
  // пушистый хвостик-помпон
  s += `<circle cx="${sh ? 382 : 372}" cy="430" r="${sh ? 30 : 20}" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // туловище
  s += bodyFluff(furFill, sh, 1, [
    [150, 372, 31],
    [146, 416, 28],
    [370, 374, 31],
    [374, 416, 28],
    [182, 318, 25],
    [338, 318, 25],
  ]);
  s += `<ellipse cx="260" cy="370" rx="${sh ? 124 : 114}" ry="122" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // белая грудка
  if (sh) {
    s += `<circle cx="206" cy="306" r="30" fill="url(#bellyG)"/><circle cx="314" cy="306" r="30" fill="url(#bellyG)"/><circle cx="260" cy="324" r="32" fill="url(#bellyG)"/>`;
  }
  s += `<ellipse cx="260" cy="392" rx="86" ry="96" fill="url(#bellyG)" stroke="${stroke}" stroke-width="2.5" opacity="0.98"/>`;
  s += `<path d="M224 420 C238 432 282 432 296 420" fill="none" stroke="${stroke}" stroke-width="3" opacity="0.4" stroke-linecap="round"/>`;

  // лапы с белыми носочками
  s += paws({ legFill: furFill, pawFill: '#FFFBF4', stroke, sh, fluffFill: furFill });
  // ошейник-сердечко
  s += `<path d="M164 270 Q260 310 356 270 L358 293 Q260 336 162 293 Z" fill="url(#collar)" stroke="#D96A5A" stroke-width="3.2"/>`;
  s += `<circle cx="260" cy="318" r="15" fill="#FFD35C" stroke="#E0A02A" stroke-width="3"/>${heart(260, 318, 15, '#F0628C')}`;

  // большие уши корги
  const earL = `<g transform="rotate(${earsRot ? -16 : 0} 206 112)">
    <path d="M176 130 C146 94 142 44 164 28 C190 14 228 50 250 90 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M184 110 C162 86 158 52 172 42 C188 34 214 60 230 88 Z" fill="#FFD9C2"/>
    <path d="M170 48 C180 40 196 50 208 64" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
  </g>`;
  const earR = `<g transform="rotate(${earsRot ? 16 : 0} 314 112)">
    <path d="M344 130 C374 94 378 44 356 28 C330 14 292 50 270 90 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M336 110 C358 86 362 52 348 42 C332 34 306 60 290 88 Z" fill="#FFD9C2"/>
    <path d="M350 48 C340 40 324 50 312 64" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.55"/>
  </g>`;
  s += earL + earR;

  // голова
  if (sh) {
    s += `<path d="M174 200 L140 214 L168 228 L142 250 L176 252 L162 272 L198 268 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="M346 200 L380 214 L352 228 L378 250 L344 252 L358 272 L322 268 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
    s += `<path d="M236 102 L248 76 L262 96 L276 76 L288 102 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  s += `<circle cx="260" cy="188" r="94" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // белая проточина на лбу
  s += `<path d="M246 98 Q260 94 274 98 Q272 150 290 196 Q260 214 230 196 Q248 150 246 98 Z" fill="#FFFBF4" opacity="0.96"/>`;
  // «бровки» корги
  s += `<ellipse cx="220" cy="160" rx="13" ry="6.5" fill="#FFF3DE" transform="rotate(-14 220 160)"/><ellipse cx="300" cy="160" rx="13" ry="6.5" fill="#FFF3DE" transform="rotate(14 300 160)"/>`;
  // морда
  s += `<ellipse cx="260" cy="230" rx="56" ry="40" fill="#FFFBF4" opacity="0.97"/>`;
  s += faceSVG('dog', expr, { iris: 'url(#iris)', muzzle: '#FFFBF4' });
  return s;
}

/* ============================ Арчи — королевский пудель ============================ */

function archiBody(fur: FurState, expr: Expression): string {
  const sh = fur === 'shaggy';
  const furFill = 'url(#fur)';
  const pomFill = 'url(#pom)';
  const stroke = '#8A563A';
  const earsRot = expr === 'scared' ? 1 : 0;

  let s = '';
  // хвост-помпон
  s += `<path d="M352 436 C404 430 434 392 434 348" fill="none" stroke="${furFill}" stroke-width="${sh ? 28 : 22}" stroke-linecap="round"/>`;
  s += `<circle cx="436" cy="332" r="${sh ? 34 : 24}" fill="${pomFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<path d="M424 322 q6 -10 12 0 M432 340 q8 -8 14 2 M428 350 q6 8 12 -2" fill="none" stroke="#F2D2B4" stroke-width="3.5" stroke-linecap="round" opacity="0.75"/>`;

  // туловище: облако из завитков
  if (sh) {
    const cloud: Array<[number, number, number]> = [
      [152, 366, 32],
      [146, 408, 30],
      [164, 444, 28],
      [370, 366, 32],
      [376, 408, 30],
      [358, 444, 28],
      [184, 314, 28],
      [338, 314, 28],
      [230, 286, 28],
      [290, 286, 28],
    ];
    s += cloud.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`).join('');
    // перекрытие внутренних контуров
    s += `<ellipse cx="260" cy="372" rx="112" ry="104" fill="${furFill}"/>`;
  }
  s += `<ellipse cx="260" cy="370" rx="${sh ? 116 : 108}" ry="122" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // завитки на туловище
  s += `<g fill="none" stroke="#E7BC98" stroke-width="4" stroke-linecap="round" opacity="0.65">
    <path d="M170 350 q10 -12 20 0 M196 380 q10 -12 20 0 M160 396 q10 -12 20 0"/>
    <path d="M330 350 q10 -12 20 0 M344 380 q10 -12 20 0 M326 410 q10 -12 20 0"/>
    <path d="M222 352 q10 -12 20 0 M290 356 q10 -12 20 0"/>
  </g>`;
  // кудрявое жабо на груди
  const bibR = sh ? 1 : 0.8;
  s += `<circle cx="${260 - 34 * bibR}" cy="316" r="${32 * bibR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>`;
  s += `<circle cx="${260 + 34 * bibR}" cy="316" r="${32 * bibR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>`;
  s += `<circle cx="260" cy="338" r="${36 * bibR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>`;
  s += `<circle cx="260" cy="300" r="${26 * bibR}" fill="${pomFill}"/>`;
  s += `<g fill="none" stroke="#FFF1E0" stroke-width="3.6" stroke-linecap="round" opacity="0.7"><path d="M240 330 q10 -12 20 0 M268 334 q10 -12 20 0 M252 356 q10 -12 20 0"/></g>`;

  // лапы с помпонами
  s += `<ellipse cx="160" cy="488" rx="34" ry="16" fill="${pomFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<ellipse cx="360" cy="488" rx="34" ry="16" fill="${pomFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<rect x="212" y="414" width="44" height="84" rx="22" fill="${furFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<rect x="264" y="414" width="44" height="84" rx="22" fill="${furFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<ellipse cx="234" cy="490" rx="33" ry="21" fill="${pomFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<ellipse cx="286" cy="490" rx="33" ry="21" fill="${pomFill}" stroke="${stroke}" stroke-width="3.2"/>`;
  s += `<g fill="none" stroke="#FFF1E0" stroke-width="3.2" stroke-linecap="round" opacity="0.7"><path d="M222 484 q6 -8 12 0 M240 490 q6 -8 12 0 M274 484 q6 -8 12 0 M292 490 q6 -8 12 0"/></g>`;

  // ошейник с косточкой
  s += `<path d="M164 270 Q260 310 356 270 L358 293 Q260 336 162 293 Z" fill="url(#collar)" stroke="#4E97CC" stroke-width="3.2"/>`;
  s += `<g transform="rotate(-10 260 318)"><rect x="244" y="310" width="32" height="16" rx="8" fill="#FFD35C" stroke="#E0A02A" stroke-width="3"/></g>`;

  // уши-лопухи (завитые)
  const earL = `<g transform="rotate(${earsRot ? -10 : 0} 200 124)">
    <path d="M184 118 C148 122 130 176 136 238 C140 280 166 298 186 278 C202 260 194 202 206 160 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
    <g fill="none" stroke="#E7BC98" stroke-width="4" stroke-linecap="round" opacity="0.8"><path d="M160 150 q12 -10 22 2 M146 190 q12 -10 24 2 M146 230 q12 -10 24 2 M160 262 q12 -8 22 2"/></g>
  </g>`;
  const earR = `<g transform="rotate(${earsRot ? 10 : 0} 320 124)">
    <path d="M336 118 C372 122 390 176 384 238 C380 280 354 298 334 278 C318 260 326 202 314 160 Z" fill="${furFill}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/>
    <g fill="none" stroke="#E7BC98" stroke-width="4" stroke-linecap="round" opacity="0.8"><path d="M360 150 q-12 -10 -22 2 M374 190 q-12 -10 -24 2 M374 230 q-12 -10 -24 2 M360 262 q-12 -8 -22 2"/></g>
  </g>`;
  s += earL + earR;

  // голова
  s += `<circle cx="260" cy="188" r="92" fill="${furFill}" stroke="${stroke}" stroke-width="3"/>`;
  // кудрявый «парик» сверху
  const topR = sh ? 1 : 0.78;
  s += `<g>
    <circle cx="${260 - 46 * topR}" cy="${108 + (1 - topR) * 10}" r="${34 * topR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>
    <circle cx="${260 + 46 * topR}" cy="${108 + (1 - topR) * 10}" r="${34 * topR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>
    <circle cx="${260 - 22 * topR}" cy="${84 + (1 - topR) * 12}" r="${34 * topR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>
    <circle cx="${260 + 22 * topR}" cy="${84 + (1 - topR) * 12}" r="${34 * topR}" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>
    <circle cx="260" cy="${94 + (1 - topR) * 14}" r="${36 * topR}" fill="${pomFill}"/>
    <g fill="none" stroke="#FFF1E0" stroke-width="3.8" stroke-linecap="round" opacity="0.75">
      <path d="M210 108 q10 -12 20 0 M240 88 q10 -12 20 0 M272 90 q10 -12 20 0 M296 108 q10 -12 20 0 M236 120 q10 -12 20 0 M268 122 q10 -12 20 0"/>
    </g>
  </g>`;
  // кудрявые «усы» по бокам мордочки
  s += `<circle cx="206" cy="236" r="18" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/><circle cx="314" cy="236" r="18" fill="${pomFill}" stroke="${stroke}" stroke-width="3"/>`;
  // морда
  s += `<ellipse cx="260" cy="230" rx="48" ry="36" fill="#F8E0C8" opacity="0.96"/>`;
  s += faceSVG('dog', expr, { iris: 'url(#iris)', muzzle: '#F8E0C8' });
  return s;
}

/* ============================ Общие defs ============================ */

const PET_STYLE: Record<
  PetId,
  {
    fur: [string, string, string];
    belly: [string, string];
    pom: [string, string];
    iris: [string, string];
    collar: [string, string];
    collarStroke: string;
    accent?: [string, string];
  }
> = {
  luna: {
    fur: ['#FFFDFA', '#FBF1E6', '#EBD9C6'],
    belly: ['#FFFFFF', '#F7EBDF'],
    pom: ['#FFFFFF', '#F3E6D8'],
    iris: ['#C4EEFF', '#58B0EA'],
    collar: ['#CDBEFA', '#A48FE3'],
    collarStroke: '#8470C4',
    accent: ['#D4CFE4', '#A9A2C2'],
  },
  barsik: {
    fur: ['#FFD08E', '#F8A855', '#E7863A'],
    belly: ['#FFF8EC', '#FFE4C2'],
    pom: ['#FFE9CC', '#FFD3A0'],
    iris: ['#D4F5A2', '#63B24E'],
    collar: ['#8FE0D2', '#5BBDB0'],
    collarStroke: '#3E9B8E',
  },
  mia: {
    fur: ['#FFE0B0', '#F9C27C', '#E8A258'],
    belly: ['#FFFFFF', '#FFF1E0'],
    pom: ['#FFFFFF', '#FFE9D2'],
    iris: ['#E8BE86', '#8A5A34'],
    collar: ['#FFB4A6', '#F58B7B'],
    collarStroke: '#D96A5A',
  },
  archi: {
    fur: ['#DFA780', '#C2865E', '#9E6542'],
    belly: ['#F6D6BA', '#E3B58F'],
    pom: ['#F4D3B6', '#D8A680'],
    iris: ['#A56E42', '#4E2F1E'],
    collar: ['#BFE3FB', '#84C1EF'],
    collarStroke: '#4E97CC',
  },
};

function petDefs(id: PetId): string {
  const st = PET_STYLE[id];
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
  d += blurFilter('soft', 6);
  return d;
}

function petBody(id: PetId, fur: FurState, expr: Expression): string {
  switch (id) {
    case 'luna':
      return lunaBody(fur, expr);
    case 'barsik':
      return barsikBody(fur, expr);
    case 'mia':
      return miaBody(fur, expr);
    case 'archi':
      return archiBody(fur, expr);
  }
}

/** Полная SVG-иллюстрация питомца (520×520). */
export function petSVG(id: PetId, fur: FurState, expr: Expression): string {
  const shadow = `<ellipse cx="260" cy="505" rx="152" ry="18" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>`;
  const body = `${shadow}${petBody(id, fur, expr)}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520"><defs>${petDefs(id)}</defs>${body}</svg>`;
}

/** Круглый аватар (портрет головы) 240×240 для карточек, окон и меню. */
export function avatarSVG(id: PetId, expr: Expression = 'happy'): string {
  const body = petBody(id, 'trimmed', expr);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="118 42 284 284"><defs>${petDefs(id)}<clipPath id="avClip"><circle cx="260" cy="188" r="138"/></clipPath></defs><circle cx="260" cy="188" r="140" fill="#FFECF2"/><g clip-path="url(#avClip)">${body}</g><circle cx="260" cy="188" r="136" fill="none" stroke="#F4A7BC" stroke-width="8"/></svg>`;
}

/* ============================ Наложения состояний ============================ */

/** Пятна грязи (одинаково ложатся на всех питомцев). */
export function dirtOverlaySVG(): string {
  const blob = (cx: number, cy: number, rx: number, ry: number, rot: number, op: number) =>
    `<g transform="translate(${cx} ${cy}) rotate(${rot})"><ellipse rx="${rx}" ry="${ry}" fill="url(#mud)" opacity="${op}"/><ellipse cx="${-rx * 0.3}" cy="${-ry * 0.35}" rx="${rx * 0.34}" ry="${ry * 0.22}" fill="#FFFFFF" opacity="0.18"/></g>`;
  const body = `
    ${blob(204, 372, 34, 26, -22, 0.85)}
    ${blob(322, 404, 28, 21, 18, 0.8)}
    ${blob(286, 322, 22, 16, -12, 0.75)}
    ${blob(170, 432, 18, 13, 24, 0.75)}
    ${blob(340, 344, 14, 11, 10, 0.65)}
    ${blob(238, 494, 26, 13, -6, 0.8)}
    ${blob(302, 152, 22, 15, 18, 0.8)}
    ${blob(190, 150, 13, 10, -14, 0.65)}
    <g fill="#8B5E3C" opacity="0.7"><circle cx="362" cy="452" r="6"/><circle cx="158" cy="332" r="5"/><circle cx="318" cy="264" r="4.5"/><circle cx="214" cy="280" r="4"/><circle cx="372" cy="396" r="4.5"/></g>
    <g fill="#C99A6B" opacity="0.55"><circle cx="180" cy="388" r="4"/><circle cx="308" cy="440" r="5"/><circle cx="250" cy="344" r="3.5"/><circle cx="352" cy="184" r="4"/></g>
  `;
  const defs = rad('mud', [
    [0, '#C08C5C'],
    [0.6, '#A06E44'],
    [1, '#7E5232'],
  ]);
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

/** Мокрый блеск и капли (накладывается с прозрачностью = wetness). */
export function wetOverlaySVG(): string {
  const drop = (cx: number, cy: number, s: number) =>
    `<path d="M${cx} ${cy - 12 * s} c${5 * s} ${8 * s} ${8 * s} ${13 * s} ${8 * s} ${18 * s} a${8 * s} ${8 * s} 0 0 1 ${-16 * s} 0 c0 ${-5 * s} ${3 * s} ${-10 * s} ${8 * s} ${-18 * s}z" fill="url(#dropG)" stroke="#FFFFFF" stroke-width="${2.4 * s}" opacity="0.92"/>`;
  const body = `
    <ellipse cx="260" cy="372" rx="114" ry="118" fill="#4A7AA8" opacity="0.2"/>
    <circle cx="260" cy="188" r="90" fill="#4A7AA8" opacity="0.16"/>
    <g fill="none" stroke="#FFFFFF" stroke-linecap="round" opacity="0.5">
      <path d="M188 340 Q260 310 334 342" stroke-width="7"/>
      <path d="M200 396 Q262 372 322 398" stroke-width="6"/>
      <path d="M204 152 Q260 130 316 154" stroke-width="6"/>
      <path d="M268 246 Q290 258 306 252" stroke-width="5"/>
    </g>
    <g fill="none" stroke="#CFEBFF" stroke-linecap="round" opacity="0.6">
      <path d="M182 360 Q260 336 336 362" stroke-width="3"/>
      <path d="M200 418 Q262 400 324 420" stroke-width="3"/>
    </g>
    ${drop(140, 356, 1)}${drop(390, 318, 1.1)}${drop(152, 446, 0.9)}${drop(392, 448, 1)}${drop(330, 262, 0.85)}${drop(184, 256, 0.8)}
    ${drop(366, 206, 0.75)}${drop(214, 466, 0.7)}${drop(310, 472, 0.7)}
    <g fill="#FFFFFF" opacity="0.7"><circle cx="362" cy="380" r="4"/><circle cx="150" cy="404" r="3.4"/><circle cx="204" cy="308" r="3"/><circle cx="336" cy="162" r="3.2"/></g>
  `;
  const defs = rad(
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

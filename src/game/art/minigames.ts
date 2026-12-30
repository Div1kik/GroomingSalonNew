import { svgDoc, lin, rad, dropShadow, heart, paw, type SvgDef } from './svg';

/* =========================================================================
 *  Мини-игры «Игровой минутки» (v1.13): иконки интерфейса и мордочки зверят.
 * ========================================================================= */

function I(key: string, defs: string, body: string, size = 64): SvgDef {
  return { key, svg: svgDoc(size, size, body, defs), w: size, h: size };
}

const SH = dropShadow('sh', 2.5, 3, '#8a4b4b', 0.26);

/** Иконки кнопок и карточек мини-игр (загружаются на старте вместе с UI-иконками). */
export const MG_ICONS: SvgDef[] = [
  // геймпад с лапкой-кнопками
  I(
    'icon_games',
    `${lin('gp', [
      [0, '#E4DAFB'],
      [1, '#B39BEA'],
    ])}${SH}`,
    `<g filter="url(#sh)">
      <path d="M18 18 H46 C56 18 60 27 61 36 C62 45 58 52 50 52 C44 52 42 46 38 44 H26 C22 46 20 52 14 52 C6 52 2 45 3 36 C4 27 8 18 18 18 Z" fill="url(#gp)" stroke="#7E68C8" stroke-width="3" stroke-linejoin="round"/>
      <path d="M12 24 C16 21 22 20 28 20" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6"/>
      <g fill="#FFFFFF"><rect x="12" y="31" width="15" height="5.4" rx="2.7"/><rect x="16.8" y="26.2" width="5.4" height="15" rx="2.7"/></g>
      <circle cx="43" cy="29" r="4.4" fill="#FFD35C" stroke="#E0A02A" stroke-width="1.8"/>
      <circle cx="51.4" cy="37" r="4.4" fill="#FF9EBC" stroke="#E06A8E" stroke-width="1.8"/>
      <circle cx="34.8" cy="37" r="3.6" fill="#8FDCC4" stroke="#4BAF8A" stroke-width="1.6"/>
    </g>`,
  ),
  // «Три в ряд»: три плитки со зверятами
  I(
    'icon_match',
    `${SH}`,
    `<g filter="url(#sh)">
      <rect x="4" y="12" width="24" height="24" rx="8" fill="#FFB6CC" stroke="#E06A8E" stroke-width="2.4"/>
      ${heart(16, 24, 16, '#FFFFFF')}
      <rect x="22" y="26" width="24" height="24" rx="8" fill="#FFE08A" stroke="#E0A02A" stroke-width="2.4"/>
      <path d="M34 32 l2.4 4.8 5.2 .8 -3.8 3.6 .9 5.2 -4.7 -2.5 -4.7 2.5 .9 -5.2 -3.8 -3.6 5.2 -.8z" fill="#FFFFFF"/>
      <rect x="40" y="12" width="24" height="24" rx="8" fill="#A9E4D0" stroke="#4BAF8A" stroke-width="2.4"/>
      ${paw(52, 25, 17, '#FFFFFF')}
      <path d="M8 48 l1.6 3.4 3.6 .6 -2.6 2.6 .6 3.6 -3.2 -1.8 -3.2 1.8 .6 -3.6 -2.6 -2.6 3.6 -.6z" fill="#FFD35C"/>
    </g>`,
  ),
  // «Тетрис»: фигурка из цветных кирпичиков
  I(
    'icon_tetris',
    `${SH}`,
    `<g filter="url(#sh)">
      <rect x="6" y="8" width="20" height="20" rx="6" fill="#FFB6CC" stroke="#E06A8E" stroke-width="2.4"/>
      <rect x="6" y="30" width="20" height="20" rx="6" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.4"/>
      <rect x="28" y="30" width="20" height="20" rx="6" fill="#A9E4D0" stroke="#4BAF8A" stroke-width="2.4"/>
      <rect x="40" y="8" width="18" height="18" rx="6" fill="#C9B8F2" stroke="#8F7AD0" stroke-width="2.4"/>
      <circle cx="16" cy="18" r="4" fill="#FFFFFF" opacity="0.7"/>
      <circle cx="16" cy="40" r="4" fill="#FFFFFF" opacity="0.7"/>
      <circle cx="38" cy="40" r="4" fill="#FFFFFF" opacity="0.7"/>
    </g>`,
  ),
  // «Пазл»: деталька с замочками
  I(
    'icon_puzzle',
    `${lin('pz', [
      [0, '#FFF2B0'],
      [1, '#FFC24A'],
    ])}${SH}`,
    `<g filter="url(#sh)">
      <path d="M14 16 a6 6 0 0 1 6 -6 h8 a8 8 0 1 1 16 0 h6 a6 6 0 0 1 6 6 v8 a8 8 0 1 1 0 16 v6 a6 6 0 0 1 -6 6 h-8 a8 8 0 1 0 -16 0 h-6 a6 6 0 0 1 -6 -6 v-8 a8 8 0 1 0 0 -16 z" fill="url(#pz)" stroke="#D98F1E" stroke-width="3" stroke-linejoin="round"/>
      <path d="M18 18 C22 14 28 13 34 13" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.65"/>
    </g>`,
  ),
  // стрелки управления (для тетриса и навигации)
  I('icon_left', '', `<path d="M40 14 L22 32 L40 50" fill="none" stroke="#7A5A48" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`),
  I('icon_right', '', `<path d="M24 14 L42 32 L24 50" fill="none" stroke="#7A5A48" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`),
  I('icon_down', '', `<path d="M16 22 L32 40 L48 22" fill="none" stroke="#7A5A48" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`),
  I(
    'icon_rot',
    '',
    `<path d="M48 26 A19 19 0 1 0 52 42" fill="none" stroke="#7A5A48" stroke-width="7" stroke-linecap="round"/>
     <path d="M40 8 L50 26 L32 27 Z" fill="#7A5A48" stroke="#7A5A48" stroke-width="2" stroke-linejoin="round"/>`,
  ),
  I(
    'icon_drop',
    '',
    `<path d="M20 14 L32 26 L44 14 M20 32 L32 44 L44 32" fill="none" stroke="#7A5A48" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  ),
  // соц. механики площадок (v1.14): друзья и «поделиться»
  I(
    'icon_friends',
    `${lin('fr', [
      [0, '#FFE3EC'],
      [1, '#FF9EBC'],
    ])}${SH}`,
    `<g filter="url(#sh)">
      <circle cx="24" cy="26" r="10" fill="#FFD6E1" stroke="#E06A8E" stroke-width="2.6"/>
      <circle cx="24" cy="24" r="6.4" fill="#FFF8F4"/>
      <path d="M8 56 C8 44 16 39 24 39 C32 39 40 44 40 56 Z" fill="url(#fr)" stroke="#E06A8E" stroke-width="2.6" stroke-linejoin="round"/>
      <circle cx="43" cy="30" r="8.6" fill="#D9ECFF" stroke="#6FA8D8" stroke-width="2.6"/>
      <circle cx="43" cy="28.4" r="5.4" fill="#FFFBF7"/>
      <path d="M31 58 C31 48 37 44 43 44 C49 44 56 48 56 58 Z" fill="#D9ECFF" stroke="#6FA8D8" stroke-width="2.6" stroke-linejoin="round"/>
    </g>`,
  ),
  I(
    'icon_share',
    `${SH}`,
    `<g filter="url(#sh)">
      <path d="M30 36 L52 18" stroke="#7E68C8" stroke-width="6" stroke-linecap="round"/>
      <path d="M40 14 H54 V28" fill="none" stroke="#7E68C8" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M46 36 V46 C46 50 44 52 40 52 H16 C12 52 10 50 10 46 V22 C10 18 12 16 16 16 H26" fill="none" stroke="#B39BEA" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`,
  ),
  I(
    'icon_replay',
    '',
    `<path d="M16 26 A19 19 0 1 1 14 40" fill="none" stroke="#7A5A48" stroke-width="7" stroke-linecap="round"/>
     <path d="M8 9 L26 10 L17 27 Z" fill="#7A5A48" stroke="#7A5A48" stroke-width="2" stroke-linejoin="round"/>`,
  ),
];

/* ---------------------------- Мордочки зверят ---------------------------- */

function face(key: string, c1: string, c2: string, border: string, art: string): SvgDef {
  const defs = `${lin('bg', [
    [0, c1],
    [1, c2],
  ])}${rad('gl', [
    [0, '#FFFFFF', 0.8],
    [1, '#FFFFFF', 0],
  ])}${dropShadow('fsh', 1.6, 1.6, '#8a4b4b', 0.24)}`;
  // v1.26: цветная плитка почти во всю текстуру 96×96 (поля 2.5 px вместо 4–5), чтобы на сетке
  // мордочка заполняла скруглённую клетку без пустого «белого» ободка
  const body = `
    <g filter="url(#fsh)">
      <rect x="2.5" y="2.5" width="91" height="91" rx="27" fill="url(#bg)" stroke="${border}" stroke-width="3.2"/>
      <rect x="11" y="7" width="74" height="25" rx="12.5" fill="#FFFFFF" opacity="0.38"/>
      <circle cx="28" cy="21" r="30" fill="url(#gl)" opacity="0.6"/>
      ${art}
    </g>`;
  return { key, w: 96, h: 96, svg: svgDoc(96, 96, body, defs) };
}

const BLUSH = `<ellipse cx="29" cy="60" rx="5.6" ry="3.4" fill="#FF8FB0" opacity="0.5"/><ellipse cx="67" cy="60" rx="5.6" ry="3.4" fill="#FF8FB0" opacity="0.5"/>`;
const EYES = `<circle cx="39" cy="53" r="3.8" fill="#5B3A4A"/><circle cx="57" cy="53" r="3.8" fill="#5B3A4A"/><circle cx="37.9" cy="51.8" r="1.3" fill="#FFFFFF"/><circle cx="55.9" cy="51.8" r="1.3" fill="#FFFFFF"/>`;

/** Семь мордочек 96×96: котик, пёсик, зайка, хомячок, лисичка, панда, лягушка (`mg_face_0..6`). */
export const MG_FACES: SvgDef[] = [
  // 0 — котик
  face(
    'mg_face_0',
    '#FFE0EA',
    '#FF9EBC',
    '#E06A8E',
    `<path d="M27 46 L30 22 L46 34 Z" fill="#FFFBF7" stroke="#E0A0B4" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M69 46 L66 22 L50 34 Z" fill="#FFFBF7" stroke="#E0A0B4" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M31.4 39 L32.4 28.6 L40 34.4 Z" fill="#FFB6CC"/>
     <path d="M64.6 39 L63.6 28.6 L56 34.4 Z" fill="#FFB6CC"/>
     <circle cx="48" cy="55" r="24" fill="#FFFBF7" stroke="#E0A0B4" stroke-width="2.6"/>
     <g stroke="#C99B85" stroke-width="1.8" stroke-linecap="round"><path d="M25 56 L17 54 M25 60 L17 62 M71 56 L79 54 M71 60 L79 62"/></g>
     ${EYES}
     <path d="M44.6 60 H51.4 L48 63.4 Z" fill="#F27FA2"/>
     <path d="M48 63.4 q -3.4 4.4 -7 2 M48 63.4 q 3.4 4.4 7 2" fill="none" stroke="#B6808F" stroke-width="2" stroke-linecap="round"/>
     ${BLUSH}`,
  ),
  // 1 — пёсик
  face(
    'mg_face_1',
    '#DDF2FF',
    '#7FC7F0',
    '#559FD0',
    `<ellipse cx="21" cy="53" rx="9.5" ry="16" transform="rotate(16 21 53)" fill="#D9A57E" stroke="#B9875F" stroke-width="2.4"/>
     <ellipse cx="75" cy="53" rx="9.5" ry="16" transform="rotate(-16 75 53)" fill="#D9A57E" stroke="#B9875F" stroke-width="2.4"/>
     <circle cx="48" cy="54" r="23" fill="#FFF4E4" stroke="#D9A57E" stroke-width="2.6"/>
     <path d="M34 38 Q 48 28 62 38 Q 56 44 48 40 Q 40 44 34 38 Z" fill="#E9C49C" opacity="0.8"/>
     ${EYES}
     <ellipse cx="48" cy="59.4" rx="5.2" ry="3.8" fill="#5B3A4A"/>
     <circle cx="46.4" cy="58.2" r="1.2" fill="#FFFFFF" opacity="0.7"/>
     <path d="M48 63 v4 M48 67 q -4 4 -8 1 M48 67 q 4 4 8 1" fill="none" stroke="#8A6A58" stroke-width="2" stroke-linecap="round"/>
     <path d="M44.6 70.4 h6.8 v3.6 a3.4 3.4 0 0 1 -6.8 0 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="1.4"/>
     ${BLUSH}`,
  ),
  // 2 — зайка
  face(
    'mg_face_2',
    '#ECE4FD',
    '#B39BEA',
    '#8F7AD0',
    `<ellipse cx="38" cy="27" rx="7.4" ry="20" transform="rotate(-8 38 27)" fill="#FFFBF7" stroke="#B9A2DC" stroke-width="2.6"/>
     <ellipse cx="58" cy="27" rx="7.4" ry="20" transform="rotate(8 58 27)" fill="#FFFBF7" stroke="#B9A2DC" stroke-width="2.6"/>
     <ellipse cx="38" cy="28" rx="3.2" ry="12" transform="rotate(-8 38 28)" fill="#FFC2D8"/>
     <ellipse cx="58" cy="28" rx="3.2" ry="12" transform="rotate(8 58 28)" fill="#FFC2D8"/>
     <circle cx="48" cy="60" r="21.5" fill="#FFFBF7" stroke="#B9A2DC" stroke-width="2.6"/>
     <circle cx="39.6" cy="57" r="3.6" fill="#5B3A4A"/><circle cx="56.4" cy="57" r="3.6" fill="#5B3A4A"/>
     <circle cx="38.6" cy="55.8" r="1.2" fill="#FFFFFF"/><circle cx="55.4" cy="55.8" r="1.2" fill="#FFFFFF"/>
     <path d="M45.6 63 H50.4 L48 65.6 Z" fill="#F27FA2"/>
     <path d="M48 65.6 v3" stroke="#B6808F" stroke-width="1.8" stroke-linecap="round"/>
     <rect x="45" y="68.6" width="6" height="4.8" rx="1.6" fill="#FFFFFF" stroke="#D9C2E8" stroke-width="1.4"/>
     ${BLUSH}`,
  ),
  // 3 — хомячок
  face(
    'mg_face_3',
    '#D8F8EB',
    '#8FDCC4',
    '#4BAF8A',
    `<circle cx="27" cy="37" r="8.6" fill="#F2C27A" stroke="#D9A257" stroke-width="2.4"/>
     <circle cx="69" cy="37" r="8.6" fill="#F2C27A" stroke="#D9A257" stroke-width="2.4"/>
     <circle cx="27" cy="37" r="4.2" fill="#FFD6C9"/><circle cx="69" cy="37" r="4.2" fill="#FFD6C9"/>
     <ellipse cx="48" cy="57" rx="26" ry="22.5" fill="#FFE3AE" stroke="#E0B267" stroke-width="2.6"/>
     <ellipse cx="29" cy="63" rx="9.5" ry="7.5" fill="#FFF8EA" opacity="0.95"/>
     <ellipse cx="67" cy="63" rx="9.5" ry="7.5" fill="#FFF8EA" opacity="0.95"/>
     <circle cx="40" cy="51" r="3.6" fill="#5B3A4A"/><circle cx="56" cy="51" r="3.6" fill="#5B3A4A"/>
     <circle cx="38.9" cy="49.8" r="1.2" fill="#FFFFFF"/><circle cx="54.9" cy="49.8" r="1.2" fill="#FFFFFF"/>
     <ellipse cx="48" cy="57.4" rx="3.6" ry="2.8" fill="#F27FA2"/>
     <path d="M48 60 q -4 4 -8 1.4 M48 60 q 4 4 8 1.4" fill="none" stroke="#B6808F" stroke-width="1.8" stroke-linecap="round"/>
     <rect x="45.2" y="61.6" width="5.6" height="4.6" rx="1.4" fill="#FFFFFF" stroke="#D9B48F" stroke-width="1.3"/>
     ${BLUSH}`,
  ),
  // 4 — лисичка
  face(
    'mg_face_4',
    '#FFE9C4',
    '#FFB85C',
    '#E09432',
    `<path d="M26 46 L28 20 L46 34 Z" fill="#FF9E5E" stroke="#D07A3E" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M70 46 L68 20 L50 34 Z" fill="#FF9E5E" stroke="#D07A3E" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M31 39 L32 28 L40 34.4 Z" fill="#FFF1E0"/><path d="M65 39 L64 28 L56 34.4 Z" fill="#FFF1E0"/>
     <path d="M48 31 C68 31 76 48 72 60 C68 73 56 79 48 79 C40 79 28 73 24 60 C20 48 28 31 48 31 Z" fill="#FF9E5E" stroke="#D07A3E" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M48 53 C58 53 65 59 63 66 C61 73 53 77 48 77 C43 77 35 73 33 66 C31 59 38 53 48 53 Z" fill="#FFF6EC"/>
     <circle cx="38" cy="51" r="3.8" fill="#5B3A4A"/><circle cx="58" cy="51" r="3.8" fill="#5B3A4A"/>
     <circle cx="36.9" cy="49.8" r="1.3" fill="#FFFFFF"/><circle cx="56.9" cy="49.8" r="1.3" fill="#FFFFFF"/>
     <ellipse cx="48" cy="62" rx="4.4" ry="3.2" fill="#5B3A4A"/>
     <path d="M48 65.4 q -3.4 3.6 -6.6 1.4 M48 65.4 q 3.4 3.6 6.6 1.4" fill="none" stroke="#8A6A58" stroke-width="1.9" stroke-linecap="round"/>
     ${BLUSH}`,
  ),
  // 5 — панда
  face(
    'mg_face_5',
    '#EFEAFB',
    '#C4B6E8',
    '#9C8AD6',
    `<circle cx="27" cy="34" r="9.6" fill="#4A3F4A"/><circle cx="69" cy="34" r="9.6" fill="#4A3F4A"/>
     <circle cx="27" cy="34" r="4.4" fill="#7A6A7A"/><circle cx="69" cy="34" r="4.4" fill="#7A6A7A"/>
     <circle cx="48" cy="55" r="24" fill="#FFFFFF" stroke="#C9BFD6" stroke-width="2.6"/>
     <ellipse cx="37" cy="52" rx="8.2" ry="9.8" transform="rotate(-18 37 52)" fill="#4A3F4A"/>
     <ellipse cx="59" cy="52" rx="8.2" ry="9.8" transform="rotate(18 59 52)" fill="#4A3F4A"/>
     <circle cx="38" cy="52" r="3.4" fill="#FFFFFF"/><circle cx="58" cy="52" r="3.4" fill="#FFFFFF"/>
     <circle cx="38.8" cy="52.6" r="1.7" fill="#2E2530"/><circle cx="57.2" cy="52.6" r="1.7" fill="#2E2530"/>
     <ellipse cx="48" cy="62" rx="4.8" ry="3.3" fill="#4A3F4A"/>
     <path d="M48 65.3 q -4 3.8 -7.6 1.4 M48 65.3 q 4 3.8 7.6 1.4" fill="none" stroke="#8F8398" stroke-width="1.9" stroke-linecap="round"/>
     ${BLUSH}`,
  ),
  // 6 — лягушка
  face(
    'mg_face_6',
    '#EDFACB',
    '#B9E070',
    '#79B03E',
    `<circle cx="33" cy="36" r="10.5" fill="#A9DE7A" stroke="#5FA53C" stroke-width="2.6"/>
     <circle cx="63" cy="36" r="10.5" fill="#A9DE7A" stroke="#5FA53C" stroke-width="2.6"/>
     <ellipse cx="48" cy="58" rx="27" ry="21.5" fill="#A9DE7A" stroke="#5FA53C" stroke-width="2.6"/>
     <circle cx="33" cy="36" r="6.2" fill="#FFFFFF"/><circle cx="63" cy="36" r="6.2" fill="#FFFFFF"/>
     <circle cx="34.2" cy="37" r="3.2" fill="#3F5B32"/><circle cx="61.8" cy="37" r="3.2" fill="#3F5B32"/>
     <circle cx="33" cy="35.8" r="1.1" fill="#FFFFFF"/><circle cx="60.6" cy="35.8" r="1.1" fill="#FFFFFF"/>
     <path d="M36 60 Q 48 70 60 60" fill="none" stroke="#4E8B33" stroke-width="3" stroke-linecap="round"/>
     <ellipse cx="28" cy="63" rx="5.4" ry="3.2" fill="#FF8FB0" opacity="0.5"/><ellipse cx="68" cy="63" rx="5.4" ry="3.2" fill="#FF8FB0" opacity="0.5"/>`,
  ),
];

export const MG_FACE_COUNT = MG_FACES.length;
export const mgFaceKey = (kind: number): string => `mg_face_${((kind % MG_FACE_COUNT) + MG_FACE_COUNT) % MG_FACE_COUNT}`;

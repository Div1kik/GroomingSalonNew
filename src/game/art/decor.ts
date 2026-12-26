import { svgDoc, lin, heart, paw, blurFilter, type SvgDef } from './svg';

/* =========================================================================
 *  Мебель и декор «Обустройства салона»: спрайты в мировых размерах
 *  (`decor_<id>`) и иконки 64×64 для витрины (`dicon_<id>`).
 * ========================================================================= */

interface Art {
  w: number;
  h: number;
  body: string;
  defs?: string;
  /** v1.13: во сколько раз предмет крупнее своей исходной отрисовки (мировые единицы). */
  k?: number;
}

const bow = (cx: number, cy: number, fill: string, stroke: string, s = 1): string =>
  `<g transform="translate(${cx} ${cy}) scale(${s})">
    <path d="M0 4 C-10 -5 -15 7 0 7 C15 7 10 -5 0 4 Z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="0" cy="5.6" r="2.7" fill="#FFFFFF" stroke="${stroke}" stroke-width="1.8"/>
    <path d="M0 8 L-4 16 M0 8 L4 16" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
  </g>`;

const ARTS: Record<string, Art> = {
  wall_clock: {
    w: 72,
    h: 44,
    k: 1.4,
    body: `
      <path d="M36 1 V7" stroke="#C98B6B" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M15 13 L19 3 L28 9 Z" fill="#FFB6CC" stroke="#E06A8E" stroke-width="2" stroke-linejoin="round"/>
      <path d="M57 13 L53 3 L44 9 Z" fill="#FFB6CC" stroke="#E06A8E" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="28" cy="26" r="15.5" fill="#FFFDF8" stroke="#E58AA8" stroke-width="4"/>
      <circle cx="28" cy="26" r="11.5" fill="#FFF3E8"/>
      <g stroke="#C98B6B" stroke-width="1.8" stroke-linecap="round">
        <path d="M28 16 v2.4"/><path d="M28 33.6 v2.4"/><path d="M18 26 h2.4"/><path d="M35.6 26 h2.4"/>
      </g>
      <path d="M28 26 V19.4" stroke="#7A5220" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M28 26 L34 30" stroke="#7A5220" stroke-width="2.8" stroke-linecap="round"/>
      <circle cx="28" cy="26" r="2.4" fill="#E58AA8"/>
      <g transform="translate(55 30)">
        <path d="M0 -7 C-5 -12 -9 -5 -1 -2" fill="none" stroke="#D9A57E" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="0" cy="0" r="4.5" fill="#FFD35C" stroke="#E0A02A" stroke-width="2"/>
      </g>`,
  },
  wall_photo: {
    w: 76,
    h: 44,
    k: 1.45,
    body: `
      <circle cx="19" cy="4.5" r="2" fill="#C98B6B"/><circle cx="57" cy="6.5" r="2" fill="#C98B6B"/>
      <rect x="2" y="4" width="34" height="37" rx="4" fill="#FFF9F3" stroke="#D9A57E" stroke-width="3.5"/>
      <rect x="8" y="10" width="22" height="25" rx="3" fill="#FFE3EC"/>
      ${heart(19, 21, 15, '#F58BAE')}
      <rect x="40" y="6" width="34" height="35" rx="4" fill="#FFF9F3" stroke="#D9A57E" stroke-width="3.5"/>
      <rect x="46" y="12" width="22" height="23" rx="3" fill="#DDF4EC"/>
      ${paw(57, 23, 17, '#63C79C')}`,
  },
  wall_garland: {
    w: 196,
    h: 58,
    body: `
      <path d="M8 11 V6" stroke="#C98B6B" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M188 11 V6" stroke="#C98B6B" stroke-width="2.6" stroke-linecap="round"/>
      <circle cx="8" cy="6" r="3.4" fill="#FFD35C" stroke="#E0A02A" stroke-width="1.6"/>
      <circle cx="188" cy="6" r="3.4" fill="#FFD35C" stroke="#E0A02A" stroke-width="1.6"/>
      <path d="M8 11 Q 98 54 188 11" fill="none" stroke="#C9A07E" stroke-width="3" stroke-linecap="round"/>
      <circle cx="33" cy="30" r="12" fill="#FFE08A" opacity="0.42"/>
      <circle cx="60" cy="37" r="13" fill="#FFE08A" opacity="0.42"/>
      <circle cx="85" cy="41" r="13" fill="#FFE08A" opacity="0.42"/>
      <circle cx="111" cy="41" r="13" fill="#FFE08A" opacity="0.42"/>
      <circle cx="136" cy="37" r="13" fill="#FFE08A" opacity="0.42"/>
      <circle cx="163" cy="30" r="12" fill="#FFE08A" opacity="0.42"/>
      ${heart(33, 31, 20, '#FF9EBC')}
      ${heart(60, 38, 23, '#FFD35C')}
      ${heart(85, 42, 23, '#8FDCC4')}
      ${heart(111, 42, 23, '#B9A7E8')}
      ${heart(136, 38, 23, '#FF9EBC')}
      ${heart(163, 31, 20, '#FFD35C')}
      <g fill="#FFFFFF" opacity="0.8"><circle cx="29" cy="26" r="2"/><circle cx="55" cy="32" r="2.2"/><circle cx="80" cy="36" r="2.2"/><circle cx="106" cy="36" r="2.2"/><circle cx="131" cy="32" r="2.2"/><circle cx="159" cy="26" r="2"/></g>
      <path d="M8 11 C2 20 0 28 4 34 M188 11 C194 20 196 28 192 34" fill="none" stroke="#E06A8E" stroke-width="2.8" stroke-linecap="round"/>`,
  },
  wall_neon: {
    w: 72,
    h: 42,
    k: 1.45,
    body: `
      <path d="M36 2 V7" stroke="#9C8FBF" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="4" y="6" width="64" height="32" rx="14" fill="#4B3D6B" stroke="#2E2547" stroke-width="3"/>
      <rect x="9" y="10" width="54" height="9" rx="4.5" fill="#FFFFFF" opacity="0.14"/>
      <g filter="url(#nb)" opacity="0.85">${paw(36, 23, 24, '#FF7FB0')}</g>
      ${paw(36, 23, 19, '#FFD0E2')}
      <g fill="#FFE08A"><path d="M13 15 l1.4 3.4 3.4 1.4 -3.4 1.4 -1.4 3.4 -1.4 -3.4 -3.4 -1.4 3.4 -1.4z"/><circle cx="60" cy="16" r="1.8"/></g>`,
    defs: blurFilter('nb', 1.6),
  },
  wall_wreath: {
    w: 56,
    h: 44,
    k: 1.5,
    body: `
      <circle cx="28" cy="20" r="12.5" fill="none" stroke="#5BAA78" stroke-width="8"/>
      <circle cx="28" cy="20" r="12.5" fill="none" stroke="#8FD3A0" stroke-width="4" stroke-dasharray="5 6"/>
      <g fill="#F26D6D" stroke="#C94A4A" stroke-width="1.4">
        <circle cx="16" cy="16" r="2.6"/><circle cx="40" cy="16" r="2.6"/><circle cx="28" cy="9" r="2.4"/><circle cx="15" cy="27" r="2.4"/><circle cx="41" cy="27" r="2.4"/>
      </g>
      <path d="M28 32 C19 25 13 34 26 37 C13 40 19 49 28 41 C37 49 43 40 30 37 C43 34 37 25 28 32 Z" fill="#F26D6D" stroke="#C94A4A" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="28" cy="37" r="3.2" fill="#FFE08A" stroke="#C94A4A" stroke-width="1.6"/>`,
  },
  floor_plant: {
    w: 76,
    h: 110,
    k: 1.5,
    body: `
      <ellipse cx="38" cy="106" rx="30" ry="6" fill="#5A3A4A" opacity="0.16"/>
      <path d="M36 72 C30 54 22 44 14 36" stroke="#5BAA78" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="14" cy="31" rx="14" ry="8.5" transform="rotate(-38 14 31)" fill="#8FD3A0" stroke="#5BAA78" stroke-width="2.4"/>
      <path d="M40 72 C42 50 46 38 56 28" stroke="#5BAA78" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <ellipse cx="58" cy="24" rx="14" ry="8.5" transform="rotate(34 58 24)" fill="#A4E2AE" stroke="#5BAA78" stroke-width="2.4"/>
      <path d="M38 72 V28" stroke="#4E9E62" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="38" cy="22" rx="14" ry="10" fill="#6FC28C" stroke="#4E9E62" stroke-width="2.4"/>
      <path d="M38 72 C48 58 58 52 66 48" stroke="#5BAA78" stroke-width="3.2" fill="none" stroke-linecap="round"/>
      <ellipse cx="66" cy="47" rx="11" ry="7.5" transform="rotate(24 66 47)" fill="#A4E2AE" stroke="#5BAA78" stroke-width="2.4"/>
      <path d="M22 72 H54 L49 104 H27 Z" fill="#F7A9A0" stroke="#C97C74" stroke-width="3" stroke-linejoin="round"/>
      <rect x="18" y="64" width="40" height="11" rx="5" fill="#F7A9A0" stroke="#C97C74" stroke-width="3"/>
      <path d="M28 78 L31 100" stroke="#FFFFFF" stroke-width="4" opacity="0.4" stroke-linecap="round"/>
      ${heart(38, 88, 14, '#FFFFFF', 'opacity="0.8"')}`,
  },
  floor_lamp: {
    w: 64,
    h: 118,
    k: 1.5,
    body: `
      <ellipse cx="32" cy="114" rx="20" ry="5" fill="#5A3A4A" opacity="0.16"/>
      <ellipse cx="32" cy="20" rx="28" ry="22" fill="#FFE08A" opacity="0.35"/>
      <rect x="30" y="46" width="4" height="66" rx="2" fill="#D9A57E"/>
      <ellipse cx="32" cy="112" rx="15" ry="4.5" fill="#E58AA8" stroke="#C96F8A" stroke-width="2.5"/>
      <path d="M32 8 L52 20 L46 46 H18 L12 20 Z" fill="#FFD6E1" stroke="#E58AA8" stroke-width="3" stroke-linejoin="round"/>
      <path d="M24 22 L22 43 M32 14 V43 M40 22 L42 43" stroke="#F49AB4" stroke-width="2.4" opacity="0.8"/>
      <circle cx="19" cy="46" r="5" fill="#FFD6E1" stroke="#E58AA8" stroke-width="2.5"/>
      <circle cx="32" cy="47" r="5" fill="#FFD6E1" stroke="#E58AA8" stroke-width="2.5"/>
      <circle cx="45" cy="46" r="5" fill="#FFD6E1" stroke="#E58AA8" stroke-width="2.5"/>
      <circle cx="32" cy="47" r="5.5" fill="#FFF3C4"/>
      <path d="M22 18 L16 30" stroke="#FFFFFF" stroke-width="3" opacity="0.55" stroke-linecap="round"/>`,
  },
  floor_stand: {
    w: 76,
    h: 112,
    k: 1.5,
    body: `
      <ellipse cx="38" cy="108" rx="32" ry="6" fill="#5A3A4A" opacity="0.16"/>
      <rect x="22" y="12" width="4" height="36" rx="2" fill="#D9A57E"/>
      <rect x="50" y="12" width="4" height="36" rx="2" fill="#D9A57E"/>
      <rect x="14" y="8" width="48" height="5" rx="2.5" fill="#D9A57E"/>
      ${bow(22, 25, '#FFB6CC', '#E06A8E', 0.95)}
      ${bow(38, 23, '#D6C7F0', '#9F8AD6', 0.95)}
      ${bow(54, 25, '#A9E4D0', '#5BBB9D', 0.95)}
      <rect x="6" y="46" width="64" height="9" rx="4.5" fill="#F4D2AE" stroke="#D9A57E" stroke-width="2.5"/>
      <rect x="12" y="55" width="52" height="30" rx="6" fill="#FFF1E6" stroke="#D9A57E" stroke-width="2.5"/>
      <path d="M12 68 H64" stroke="#D9A57E" stroke-width="2"/>
      <circle cx="26" cy="61.5" r="2.4" fill="#E58AA8"/><circle cx="50" cy="61.5" r="2.4" fill="#E58AA8"/>
      <rect x="14" y="85" width="7" height="23" rx="3" fill="#D9A57E"/>
      <rect x="55" y="85" width="7" height="23" rx="3" fill="#D9A57E"/>
      ${heart(38, 76, 17, '#F58BAE')}`,
  },
  floor_cat_house: {
    w: 84,
    h: 114,
    k: 1.5,
    body: `
      <ellipse cx="42" cy="110" rx="36" ry="6" fill="#5A3A4A" opacity="0.16"/>
      <rect x="12" y="50" width="60" height="60" rx="9" fill="#FFF1E6" stroke="#D9A57E" stroke-width="3"/>
      <path d="M4 54 L42 14 L80 54 Z" fill="#F7A9C0" stroke="#D9738F" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M17 44 L42 20 L67 44" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.5" stroke-linecap="round"/>
      ${paw(42, 39, 20, '#FFFFFF', 'opacity="0.85"')}
      <circle cx="42" cy="68" r="9" fill="#FFE3EC" stroke="#E58AA8" stroke-width="2.5"/>
      ${heart(42, 68, 11, '#F58BAE')}
      <path d="M33 110 V88 a9 9 0 0 1 18 0 V110 Z" fill="#5B3D36" stroke="#3F2A24" stroke-width="2.5"/>
      <circle cx="25" cy="94" r="4" fill="#FFD6E1"/><circle cx="59" cy="94" r="4" fill="#FFD6E1"/>`,
  },
  floor_tree: {
    w: 78,
    h: 112,
    k: 1.5,
    body: `
      <ellipse cx="39" cy="108" rx="28" ry="5" fill="#5A3A4A" opacity="0.16"/>
      <path d="M39 3 L41 8 L46.4 8.4 L42.2 11.8 L43.5 17 L39 14 L34.5 17 L35.8 11.8 L31.6 8.4 L37 8 Z" fill="#FFD35C" stroke="#E0A02A" stroke-width="1.6" stroke-linejoin="round"/>
      <path d="M39 16 L56 42 H22 Z" fill="#6FC28C" stroke="#4E9E62" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M39 34 L64 66 H14 Z" fill="#5BB57E" stroke="#4E9E62" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M39 56 L74 94 H4 Z" fill="#4FA672" stroke="#3E8A5E" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M26 54 Q 34 62 42 54 T 58 56" fill="none" stroke="#FFE08A" stroke-width="2.2" stroke-dasharray="3 6" stroke-linecap="round"/>
      <path d="M14 80 Q 26 88 38 80 T 62 82" fill="none" stroke="#FFE08A" stroke-width="2.2" stroke-dasharray="3 6" stroke-linecap="round"/>
      <g stroke="#FFFFFF" stroke-width="1.2">
        <circle cx="29" cy="52" r="3.8" fill="#FF8FB8"/><circle cx="49" cy="52" r="3.8" fill="#FFD35C"/>
        <circle cx="22" cy="80" r="4" fill="#9ADCF7"/><circle cx="42" cy="86" r="4" fill="#FF9EBC"/>
        <circle cx="60" cy="78" r="4" fill="#B9A7E8"/><circle cx="34" cy="70" r="3.6" fill="#FFD35C"/>
        <circle cx="48" cy="70" r="3.6" fill="#A9E4D0"/>
      </g>
      <rect x="27" y="93" width="24" height="15" rx="4" fill="#F7A9A0" stroke="#C97C74" stroke-width="2.5"/>
      <path d="M33 97 V104" stroke="#FFFFFF" stroke-width="3" opacity="0.45" stroke-linecap="round"/>`,
  },
  low_catbed: {
    w: 74,
    h: 50,
    k: 1.4,
    body: `
      <ellipse cx="38" cy="46" rx="31" ry="4.5" fill="#5A3A4A" opacity="0.14"/>
      <ellipse cx="20" cy="34" rx="14" ry="11" fill="#FFF6FB" stroke="#E9B7D5" stroke-width="2.5"/>
      <ellipse cx="56" cy="34" rx="14" ry="11" fill="#FFF6FB" stroke="#E9B7D5" stroke-width="2.5"/>
      <ellipse cx="38" cy="30" rx="20" ry="15" fill="#FFF6FB" stroke="#E9B7D5" stroke-width="2.5"/>
      <ellipse cx="38" cy="36" rx="22" ry="9" fill="#FFD6E1" stroke="#F2A3BE" stroke-width="2.2"/>
      ${heart(38, 35, 14, '#F58BAE')}
      <path d="M57 14 h6 l-6 6 h6" stroke="#B9A7E8" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  low_basket: {
    w: 70,
    h: 52,
    k: 1.4,
    body: `
      <ellipse cx="36" cy="49" rx="26" ry="4" fill="#5A3A4A" opacity="0.14"/>
      <path d="M22 28 C22 8 50 8 50 28" fill="none" stroke="#C99469" stroke-width="4" stroke-linecap="round"/>
      <circle cx="25" cy="24" r="9" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.4"/>
      <path d="M17 22 Q25 28 33 22" fill="none" stroke="#E0A02A" stroke-width="1.8"/>
      <circle cx="46" cy="24" r="8" fill="#D6C7F0" stroke="#9F8AD6" stroke-width="2.4"/>
      <path d="M40 22 Q46 27 52 22 M40 27 Q46 31 52 27" fill="none" stroke="#9F8AD6" stroke-width="1.6"/>
      ${bow(35, 14, '#FFB6CC', '#E06A8E', 0.72)}
      <path d="M10 28 H62 L56 48 H16 Z" fill="#EBC3A0" stroke="#C99469" stroke-width="3" stroke-linejoin="round"/>
      <path d="M13 35 H59 M15 42 H57" stroke="#C99469" stroke-width="2" opacity="0.6"/>
      <path d="M24 29 L22 47 M36 29 V48 M48 29 L50 47" stroke="#C99469" stroke-width="2" opacity="0.45"/>
      ${heart(36, 38, 11, '#FFFFFF', 'opacity="0.7"')}`,
  },
  low_ottoman: {
    w: 74,
    h: 52,
    k: 1.4,
    body: `
      <ellipse cx="37" cy="48" rx="28" ry="4.5" fill="#5A3A4A" opacity="0.14"/>
      <path d="M12 26 C12 18 62 18 62 26 L58 42 C56 49 18 49 16 42 Z" fill="#C7B3F2" stroke="#9F8AD6" stroke-width="3"/>
      <ellipse cx="37" cy="24" rx="25" ry="10" fill="#E4DAFB" stroke="#9F8AD6" stroke-width="3"/>
      <path d="M37 15 V33 M25 18 Q37 26 49 18" fill="none" stroke="#9F8AD6" stroke-width="1.8" opacity="0.6"/>
      <circle cx="37" cy="24" r="3.5" fill="#F58BAE"/>
      <path d="M13 30 l-4 8 M61 30 l4 8" stroke="#FFD35C" stroke-width="3" stroke-linecap="round"/>
      <circle cx="9" cy="39" r="3" fill="#FFD35C"/><circle cx="65" cy="39" r="3" fill="#FFD35C"/>`,
  },
  low_gift: {
    w: 72,
    h: 54,
    k: 1.4,
    body: `
      <ellipse cx="36" cy="52" rx="30" ry="4" fill="#5A3A4A" opacity="0.14"/>
      <rect x="10" y="28" width="52" height="24" rx="4" fill="#FFD6E1" stroke="#E58AA8" stroke-width="2.8"/>
      <rect x="32" y="28" width="8" height="24" fill="#FFD35C"/>
      <rect x="10" y="36" width="52" height="6" fill="#FFD35C" opacity="0.9"/>
      <rect x="20" y="10" width="30" height="20" rx="4" fill="#A9E4D0" stroke="#5BBB9D" stroke-width="2.8"/>
      <rect x="32" y="10" width="7" height="20" fill="#FF8FB8"/>
      <path d="M35 11 C28 3 20 9 30 12 C20 15 28 21 35 11 C42 21 50 15 40 12 C50 9 42 3 35 11 Z" fill="#FF8FB8" stroke="#E06A8E" stroke-width="1.8" stroke-linejoin="round"/>
      <rect x="48" y="34" width="20" height="18" rx="4" fill="#FFF3C4" stroke="#E0B04E" stroke-width="2.6"/>
      <path d="M58 34 V52" stroke="#F27FA2" stroke-width="4"/>`,
  },
  hang_plant: {
    w: 84,
    h: 174,
    body: `
      <path d="M42 0 V60" stroke="#B98E76" stroke-width="3"/>
      <path d="M42 14 C34 8 28 16 40 20 C28 24 34 32 42 24 C50 32 56 24 44 20 C56 16 50 8 42 14 Z" fill="#FFB6CC" stroke="#E06A8E" stroke-width="2" stroke-linejoin="round"/>
      <g fill="#8FD3A0" stroke="#5BAA78" stroke-width="2.2">
        <ellipse cx="24" cy="64" rx="17" ry="10" transform="rotate(-28 24 64)"/>
        <ellipse cx="60" cy="64" rx="17" ry="10" transform="rotate(28 60 64)"/>
        <ellipse cx="42" cy="54" rx="15" ry="10"/>
      </g>
      <path d="M18 60 H66 L60 92 C58 100 26 100 24 92 Z" fill="#FFF4E8" stroke="#D9B08E" stroke-width="3" stroke-linejoin="round"/>
      <rect x="14" y="55" width="56" height="10" rx="5" fill="#FFF4E8" stroke="#D9B08E" stroke-width="3"/>
      ${paw(42, 80, 22, '#F2B8C6')}
      <g fill="#6FC28C" stroke="#4E9E62" stroke-width="2">
        <path d="M22 96 C8 116 10 138 20 162" fill="none" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="12" cy="112" rx="9" ry="6" transform="rotate(-30 12 112)"/>
        <ellipse cx="14" cy="132" rx="9" ry="6" transform="rotate(26 14 132)"/>
        <ellipse cx="19" cy="152" rx="8" ry="5.4" transform="rotate(-22 19 152)"/>
        <ellipse cx="22" cy="165" rx="7" ry="4.6"/>
        <path d="M62 96 C76 116 74 138 64 162" fill="none" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="72" cy="112" rx="9" ry="6" transform="rotate(30 72 112)"/>
        <ellipse cx="70" cy="132" rx="9" ry="6" transform="rotate(-26 70 132)"/>
        <ellipse cx="65" cy="152" rx="8" ry="5.4" transform="rotate(22 65 152)"/>
        <ellipse cx="62" cy="165" rx="7" ry="4.6"/>
        <path d="M42 98 C36 114 38 128 42 140" fill="none" stroke-width="2.8" stroke-linecap="round"/>
        <ellipse cx="37" cy="116" rx="8" ry="5.2" transform="rotate(-24 37 116)"/>
        <ellipse cx="46" cy="130" rx="8" ry="5.2" transform="rotate(24 46 130)"/>
        <ellipse cx="42" cy="142" rx="7" ry="4.6"/>
      </g>
      <circle cx="46" cy="108" r="6" fill="#FF9EBC" stroke="#E06A8E" stroke-width="1.8"/>
      <circle cx="36" cy="126" r="5" fill="#FFD35C" stroke="#E0A93E" stroke-width="1.8"/>`,
  },
  hang_snowflake: {
    w: 90,
    h: 180,
    body: `
      <path d="M45 0 V66" stroke="#C9A07E" stroke-width="3"/>
      <path d="M45 16 C37 10 31 18 43 22 C31 26 37 34 45 26 C53 34 59 26 47 22 C59 18 53 10 45 16 Z" fill="#B9A7E8" stroke="#8F7AD0" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="45" cy="110" r="42" fill="#BFE6FF" opacity="0.35"/>
      <g stroke="#6FB6E6" stroke-width="4" stroke-linecap="round" fill="none">
        <path d="M45 72 V148"/><path d="M12 92 L78 128"/><path d="M78 92 L12 128"/>
        <path d="M45 82 l-8 -8 M45 82 l8 -8 M45 138 l-8 8 M45 138 l8 8"/>
        <path d="M21 99 l-3 -9 M21 99 l-9 3 M69 121 l3 9 M69 121 l9 -3"/>
        <path d="M69 99 l3 -9 M69 99 l9 3 M21 121 l-3 9 M21 121 l-9 -3"/>
      </g>
      <g fill="#EAF7FF" stroke="#6FB6E6" stroke-width="2.4">
        <circle cx="45" cy="72" r="5"/><circle cx="45" cy="148" r="5"/><circle cx="12" cy="92" r="5"/>
        <circle cx="78" cy="92" r="5"/><circle cx="12" cy="128" r="5"/><circle cx="78" cy="128" r="5"/>
      </g>
      <circle cx="45" cy="110" r="8" fill="#FFFFFF" stroke="#6FB6E6" stroke-width="3"/>
      <path d="M45 148 V158" stroke="#C9A07E" stroke-width="2.4"/>
      <path d="M45 156 L50 163 L45 174 L40 163 Z" fill="#BFE6FF" stroke="#6FB6E6" stroke-width="2" stroke-linejoin="round"/>`,
    defs: lin('snow', [
      [0, '#EAF7FF'],
      [1, '#9ADCF7'],
    ]),
  },
};

/** Мировые размеры предмета с учётом масштаба отрисовки (v1.13). */
export function decorSize(id: string): { w: number; h: number } {
  const a = ARTS[id] ?? { w: 64, h: 64, body: '' };
  const k = a.k ?? 1;
  return { w: Math.round(a.w * k), h: Math.round(a.h * k) };
}

/** Спрайт предмета в мировых размерах (`decor_<id>`). */
export function decorSprite(id: string): SvgDef {
  const a = ARTS[id] ?? { w: 64, h: 64, body: '<circle cx="32" cy="32" r="24" fill="#FFD6E1"/>' };
  const k = a.k ?? 1;
  const w = Math.round(a.w * k);
  const h = Math.round(a.h * k);
  const body = k === 1 ? a.body : `<g transform="scale(${k})">${a.body}</g>`;
  return { key: `decor_${id}`, w, h, svg: svgDoc(w, h, body, a.defs ?? '') };
}

/** Иконка предмета 64×64 (`dicon_<id>`) — тот же рисунок, вписанный в квадрат. */
export function decorIcon(id: string): SvgDef {
  const a = ARTS[id] ?? { w: 64, h: 64, body: '<circle cx="32" cy="32" r="24" fill="#FFD6E1"/>' };
  const k = a.k ?? 1;
  const aw = a.w * k;
  const ah = a.h * k;
  const s = Math.min(54 / aw, 54 / ah);
  const tx = (64 - aw * s) / 2;
  const ty = (64 - ah * s) / 2;
  const body = `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${(s * k).toFixed(4)})">${a.body}</g>`;
  return { key: `dicon_${id}`, w: 64, h: 64, svg: svgDoc(64, 64, body, a.defs ?? '') };
}

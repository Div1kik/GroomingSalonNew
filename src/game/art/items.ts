import { svgDoc, lin, rad, type SvgDef } from './svg';
import { ITEMS } from '../data/items';

/* =========================================================================
 *  Иконки товаров «Лавки мелочей» (64×64) и «надеваемые» украшения (520×520).
 *
 *  Украшение рисуется в той же системе координат 520×520, что и питомец,
 *  поэтому текстура `wear_*` ложится на шёрстку питомца без подгонки.
 * ========================================================================= */

const ic = (key: string, body: string, defs = ''): SvgDef => ({
  key,
  w: 64,
  h: 64,
  svg: svgDoc(64, 64, body, defs),
});

const spark = (x: number, y: number, s: number, fill = '#FFF3B0'): string =>
  `<path d="M ${x} ${y - 7 * s} C ${x + 1.2 * s} ${y - 2.4 * s} ${x + 2.4 * s} ${y - 1.2 * s} ${x + 7 * s} ${y} C ${x + 2.4 * s} ${y + 1.2 * s} ${x + 1.2 * s} ${y + 2.4 * s} ${x} ${y + 7 * s} C ${x - 1.2 * s} ${y + 2.4 * s} ${x - 2.4 * s} ${y + 1.2 * s} ${x - 7 * s} ${y} C ${x - 2.4 * s} ${y - 1.2 * s} ${x - 1.2 * s} ${y - 2.4 * s} ${x} ${y - 7 * s} Z" fill="${fill}"/>`;

export const ITEM_ICONS: SvgDef[] = [
  // --- стандартный уход: мыло с пеной ---
  ic(
    'item_care_base',
    `
    <ellipse cx="32" cy="54" rx="22" ry="4.5" fill="#5A3A4A" opacity="0.14"/>
    <rect x="10" y="30" width="44" height="22" rx="10" fill="url(#soap)" stroke="#E58AA8" stroke-width="3"/>
    <rect x="16" y="33" width="32" height="6" rx="3" fill="#FFFFFF" opacity="0.55"/>
    <circle cx="22" cy="20" r="7" fill="url(#bub)" stroke="#FFFFFF" stroke-width="2.4"/>
    <circle cx="36" cy="13" r="5" fill="url(#bub)" stroke="#FFFFFF" stroke-width="2.2"/>
    <circle cx="45" cy="22" r="3.6" fill="url(#bub)" stroke="#FFFFFF" stroke-width="2"/>
    <ellipse cx="19.5" cy="17" rx="2.4" ry="1.5" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 19.5 17)"/>
    `,
    `${lin('soap', [
      [0, '#FFE3EC'],
      [1, '#F7A9C0'],
    ])}${rad('bub', [
      [0, '#FFFFFF', 0.6],
      [1, '#9ADCF7', 0.9],
    ])}`,
  ),
  // --- ромашковый бальзам: баночка с цветком ---
  ic(
    'item_care_balm',
    `
    <ellipse cx="32" cy="56" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <rect x="13" y="24" width="38" height="30" rx="10" fill="url(#jar)" stroke="#4BAF8A" stroke-width="3"/>
    <rect x="17" y="12" width="30" height="13" rx="6" fill="url(#lid)" stroke="#4BAF8A" stroke-width="3"/>
    <rect x="19" y="31" width="8" height="15" rx="4" fill="#FFFFFF" opacity="0.5"/>
    <g transform="translate(37 38)">
      <circle r="4.6" fill="#FFD35C" stroke="#E0A02A" stroke-width="2"/>
      <g fill="#FFFFFF" stroke="#E8D4C0" stroke-width="1.2">
        <ellipse cx="0" cy="-8" rx="3.2" ry="4.6"/><ellipse cx="0" cy="8" rx="3.2" ry="4.6"/><ellipse cx="-8" cy="0" rx="4.6" ry="3.2"/><ellipse cx="8" cy="0" rx="4.6" ry="3.2"/>
      </g>
    </g>
    ${spark(52, 16, 0.8)}
    `,
    `${lin('jar', [
      [0, '#EFFBF6'],
      [1, '#9ADFC6'],
    ])}${lin('lid', [
      [0, '#FFFFFF'],
      [1, '#CDEBE1'],
    ])}`,
  ),
  // --- кокосовое масло: бутылочка с каплей ---
  ic(
    'item_care_oil',
    `
    <ellipse cx="32" cy="57" rx="18" ry="3.6" fill="#5A3A4A" opacity="0.14"/>
    <rect x="24" y="7" width="16" height="11" rx="4" fill="#F0D9B8" stroke="#B98460" stroke-width="2.8"/>
    <path d="M23 18 H41 L45 30 V50 C45 54 42 56 38 56 H26 C22 56 19 54 19 50 V30 Z" fill="url(#oil)" stroke="#D9982E" stroke-width="3" stroke-linejoin="round"/>
    <ellipse cx="32" cy="42" rx="9" ry="10" fill="#FFF8E6" opacity="0.9"/>
    <path d="M32 34 c4 5 6 8.4 6 11.6 a6 6 0 0 1 -12 0 c0 -3.2 2 -6.6 6 -11.6z" fill="#F2B84A"/>
    <rect x="22" y="26" width="5" height="10" rx="2.5" fill="#FFFFFF" opacity="0.5"/>
    ${spark(52, 18, 0.7, '#FFFFFF')}
    `,
    `${lin('oil', [
      [0, '#FFF4C8'],
      [0.6, '#FFD978'],
      [1, '#F2A93C'],
    ])}`,
  ),
  // --- спрей-блеск ---
  ic(
    'item_care_spray',
    `
    <ellipse cx="32" cy="57" rx="18" ry="3.6" fill="#5A3A4A" opacity="0.14"/>
    <g fill="none" stroke="#8FDCC4" stroke-width="3" stroke-linecap="round">
      <path d="M18 20 C12 18 10 14 9 10"/><path d="M18 28 C12 28 9 27 6 24"/><path d="M19 36 C14 38 11 41 9 46"/>
    </g>
    <rect x="28" y="12" width="14" height="13" rx="4" fill="url(#cap)" stroke="#4BAF8A" stroke-width="2.8"/>
    <path d="M24 16 H31 V24 H24 C21 24 20 22.4 20 20 C20 17.6 21 16 24 16 Z" fill="url(#cap)" stroke="#4BAF8A" stroke-width="2.6"/>
    <rect x="25" y="25" width="22" height="31" rx="9" fill="url(#bot)" stroke="#4BAF8A" stroke-width="3"/>
    <rect x="29" y="30" width="5" height="15" rx="2.5" fill="#FFFFFF" opacity="0.5"/>
    ${spark(43, 40, 0.85, '#FFFFFF')}
    `,
    `${lin('bot', [
      [0, '#E6FAF3'],
      [1, '#6FC9A8'],
    ])}${lin('cap', [
      [0, '#FFFFFF'],
      [1, '#CDEBE1'],
    ])}`,
  ),
  // --- маска с арганой: баночка с листиком ---
  ic(
    'item_care_mask',
    `
    <ellipse cx="32" cy="56" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <rect x="12" y="26" width="40" height="28" rx="12" fill="url(#maskJar)" stroke="#B0863A" stroke-width="3"/>
    <rect x="16" y="13" width="32" height="14" rx="7" fill="url(#maskLid)" stroke="#B0863A" stroke-width="3"/>
    <rect x="18" y="33" width="8" height="14" rx="4" fill="#FFFFFF" opacity="0.5"/>
    <path d="M32 46 C32 38 38 32 47 31 C47 40 41 46 32 46 Z" fill="#8FD3A0" stroke="#4BAF8A" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M33 45 C36 41 40 37 45 33" stroke="#4BAF8A" stroke-width="2" fill="none" stroke-linecap="round"/>
    ${spark(12, 14, 0.75)}
    `,
    `${lin('maskJar', [
      [0, '#FFF6DC'],
      [1, '#F2D28A'],
    ])}${lin('maskLid', [
      [0, '#FFFFFF'],
      [1, '#F5E2B0'],
    ])}`,
  ),
  // --- печенье-лапка ---
  ic(
    'item_treat_biscuit',
    `
    <ellipse cx="32" cy="56" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <circle cx="32" cy="31" r="21" fill="url(#cookie)" stroke="#C98A3E" stroke-width="3.2"/>
    <g fill="#B8762E" opacity="0.85">
      <ellipse cx="32" cy="37" rx="8.4" ry="6.6"/>
      <ellipse cx="21.6" cy="29" rx="3.4" ry="4.4" transform="rotate(-22 21.6 29)"/>
      <ellipse cx="28" cy="23.4" rx="3.4" ry="4.6" transform="rotate(-7 28 23.4)"/>
      <ellipse cx="36" cy="23.4" rx="3.4" ry="4.6" transform="rotate(7 36 23.4)"/>
      <ellipse cx="42.4" cy="29" rx="3.4" ry="4.4" transform="rotate(22 42.4 29)"/>
    </g>
    <g fill="#C98A3E" opacity="0.7"><circle cx="16" cy="42" r="2"/><circle cx="46" cy="44" r="1.8"/><circle cx="32" cy="15" r="1.8"/></g>
    <ellipse cx="23" cy="18" rx="7" ry="3.4" fill="#FFFFFF" opacity="0.35" transform="rotate(-30 23 18)"/>
    `,
    `${rad('cookie', [
      [0, '#FFE3A8'],
      [0.7, '#F5C06A'],
      [1, '#E09A42'],
    ])}`,
  ),
  // --- рыбные снеки ---
  ic(
    'item_treat_fish',
    `
    <ellipse cx="32" cy="56" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <path d="M44 32 L58 20 V44 Z" fill="url(#fishTail)" stroke="#3F8FB8" stroke-width="3" stroke-linejoin="round"/>
    <path d="M8 32 C15 18 36 16 48 32 C36 48 15 46 8 32 Z" fill="url(#fish)" stroke="#3F8FB8" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M22 20 C26 26 26 38 22 44" stroke="#3F8FB8" stroke-width="2.4" fill="none" opacity="0.6"/>
    <circle cx="18" cy="29" r="3.6" fill="#FFFFFF" stroke="#2F6E90" stroke-width="1.8"/>
    <circle cx="18.4" cy="29.2" r="1.6" fill="#2F2A36"/>
    <path d="M10 35 C12 33 15 33 17 35" stroke="#2F6E90" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M24 24 C28 22 34 23 38 26" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.55"/>
    `,
    `${lin('fish', [
      [0, '#BFEBFF'],
      [0.6, '#7CC7EE'],
      [1, '#4A9FD0'],
    ])}${lin('fishTail', [
      [0, '#8FD3F2'],
      [1, '#4A9FD0'],
    ])}`,
  ),
  // --- мячик с бубенчиком ---
  ic(
    'item_toy_ball',
    `
    <ellipse cx="32" cy="56" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <circle cx="32" cy="31" r="21" fill="url(#ball)" stroke="#D95F86" stroke-width="3.2"/>
    <path d="M11 31 C20 24 44 24 53 31" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.85"/>
    <path d="M32 10 C24 22 24 40 32 52" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.85"/>
    <circle cx="44" cy="44" r="7" fill="url(#bell)" stroke="#C9861C" stroke-width="2.4"/>
    <path d="M40.4 44 H47.6 M44 40.4 V47.6" stroke="#B87C1C" stroke-width="2" stroke-linecap="round"/>
    <ellipse cx="23" cy="18" rx="7" ry="3.6" fill="#FFFFFF" opacity="0.5" transform="rotate(-30 23 18)"/>
    `,
    `${rad('ball', [
      [0, '#FFD6E2'],
      [0.6, '#FF9EBC'],
      [1, '#E8688E'],
    ])}${rad('bell', [
      [0, '#FFF3B0'],
      [1, '#FFD35C'],
    ])}`,
  ),
  // --- пёрышко на палочке ---
  ic(
    'item_toy_feather',
    `
    <ellipse cx="32" cy="57" rx="18" ry="3.6" fill="#5A3A4A" opacity="0.14"/>
    <path d="M12 52 C18 40 28 26 50 10 C50 26 44 42 30 50 C24 53 17 54 12 52 Z" fill="url(#feather)" stroke="#9C8AE0" stroke-width="3" stroke-linejoin="round"/>
    <path d="M12 52 C22 42 34 28 48 13" stroke="#9C8AE0" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <g stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.75">
      <path d="M24 38 L20 32"/><path d="M31 31 L29 23"/><path d="M38 24 L38 16"/><path d="M28 43 L37 45"/><path d="M35 35 L44 35"/>
    </g>
    <circle cx="50" cy="10" r="3.6" fill="#FFD35C" stroke="#E0A02A" stroke-width="1.8"/>
    ${spark(14, 18, 0.7)}
    `,
    `${lin('feather', [
      [0, '#F1EAFF'],
      [0.5, '#C9B8F5'],
      [1, '#9C8AE0'],
    ])}`,
  ),
  // --- бантик-роза ---
  ic(
    'item_bow_pink',
    `
    <ellipse cx="32" cy="54" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <path d="M32 32 L14 18 V44 Z" fill="url(#bowP)" stroke="#D45B84" stroke-width="3" stroke-linejoin="round"/>
    <path d="M32 32 L50 18 V44 Z" fill="url(#bowP)" stroke="#D45B84" stroke-width="3" stroke-linejoin="round"/>
    <path d="M29 36 L24 52 M35 36 L40 52" stroke="#F27FA2" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M18 24 L26 30 M46 24 L38 30" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.65"/>
    <circle cx="32" cy="32" r="6.4" fill="#FFD35C" stroke="#D9982E" stroke-width="2.6"/>
    <path d="M32 33.6 C29.6 31.6 29 29.8 30.6 28.8 C31.4 28.4 32 29 32 29.4 C32 29 32.6 28.4 33.4 28.8 C35 29.8 34.4 31.6 32 33.6 Z" fill="#F0628C"/>
    `,
    `${lin('bowP', [
      [0, '#FFC6D6'],
      [1, '#F2709B'],
    ])}`,
  ),
  // --- ленточка-сирень ---
  ic(
    'item_ribbon_lilac',
    `
    <ellipse cx="32" cy="54" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <path d="M14 40 C10 30 16 18 28 16 C32 20 32 26 32 30 C22 30 18 34 14 40 Z" fill="url(#ribL)" stroke="#7E68C8" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 40 C54 30 48 18 36 16 C32 20 32 26 32 30 C42 30 46 34 50 40 Z" fill="url(#ribL)" stroke="#7E68C8" stroke-width="3" stroke-linejoin="round"/>
    <path d="M28 32 C24 40 20 48 18 54 M36 32 C40 40 44 48 46 54" stroke="#A08BE4" stroke-width="4.4" stroke-linecap="round"/>
    <circle cx="32" cy="31" r="5.6" fill="#FFFFFF" stroke="#7E68C8" stroke-width="2.6"/>
    <path d="M19 24 C22 20 26 19 29 20" stroke="#FFFFFF" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.7"/>
    `,
    `${lin('ribL', [
      [0, '#E3D9FF'],
      [1, '#A08BE4'],
    ])}`,
  ),
  // --- ромашка за ушком ---
  ic(
    'item_flower_daisy',
    `
    <ellipse cx="32" cy="54" rx="18" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <g transform="translate(32 31)">
      <g fill="#FFFFFF" stroke="#E3D3C2" stroke-width="2">
        <ellipse cx="0" cy="-14" rx="6" ry="9"/><ellipse cx="0" cy="14" rx="6" ry="9"/>
        <ellipse cx="-14" cy="0" rx="9" ry="6"/><ellipse cx="14" cy="0" rx="9" ry="6"/>
        <ellipse cx="-10" cy="-10" rx="9" ry="6" transform="rotate(45 -10 -10)"/><ellipse cx="10" cy="-10" rx="9" ry="6" transform="rotate(-45 10 -10)"/>
        <ellipse cx="-10" cy="10" rx="9" ry="6" transform="rotate(-45 -10 10)"/><ellipse cx="10" cy="10" rx="9" ry="6" transform="rotate(45 10 10)"/>
      </g>
      <circle r="8" fill="url(#daisyC)" stroke="#E09A22" stroke-width="2.4"/>
      <g fill="#E0A02A"><circle cx="-2.6" cy="-2" r="1.2"/><circle cx="2.6" cy="1.6" r="1.2"/><circle cx="0.6" cy="3" r="1"/></g>
    </g>
    `,
    `${rad('daisyC', [
      [0, '#FFF0A8'],
      [1, '#FFC24A'],
    ])}`,
  ),
  // --- мятная бандана ---
  ic(
    'item_bandana_mint',
    `
    <ellipse cx="32" cy="54" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <path d="M8 20 C18 28 46 28 56 20 L32 54 Z" fill="url(#band)" stroke="#4BAF8A" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M12 24 C22 30 42 30 52 24" stroke="#FFFFFF" stroke-width="3" fill="none" opacity="0.75" stroke-linecap="round"/>
    <g fill="#FFFFFF" opacity="0.9"><circle cx="24" cy="31" r="2.2"/><circle cx="32" cy="34" r="2.2"/><circle cx="40" cy="31" r="2.2"/><circle cx="32" cy="43" r="2"/></g>
    `,
    `${lin('band', [
      [0, '#D6F8EA'],
      [1, '#6FC9A8'],
    ])}`,
  ),
  // --- золотая коронка ---
  ic(
    'item_crown_gold',
    `
    <ellipse cx="32" cy="54" rx="20" ry="4" fill="#5A3A4A" opacity="0.14"/>
    <path d="M10 44 L8 20 L22 30 L32 12 L42 30 L56 20 L54 44 Z" fill="url(#crownG)" stroke="#C98A1E" stroke-width="3.2" stroke-linejoin="round"/>
    <rect x="12" y="43" width="40" height="9" rx="4.5" fill="url(#crownBand)" stroke="#C98A1E" stroke-width="3"/>
    <circle cx="32" cy="30" r="3.6" fill="#FF8FB2" stroke="#C95A7E" stroke-width="1.6"/>
    <circle cx="17" cy="36" r="2.6" fill="#8CD6F7"/><circle cx="47" cy="36" r="2.6" fill="#8CD6F7"/>
    <circle cx="8" cy="18" r="2.6" fill="#FFF3B0"/><circle cx="32" cy="10" r="2.8" fill="#FFF3B0"/><circle cx="56" cy="18" r="2.6" fill="#FFF3B0"/>
    `,
    `${lin('crownG', [
      [0, '#FFF3B0'],
      [0.6, '#FFD35C'],
      [1, '#F0A52A'],
    ])}${lin('crownBand', [
      [0, '#FFE690'],
      [1, '#E8A52E'],
    ])}`,
  ),
];

/* --------------------- «Надетые» украшения (520×520) --------------------- */

const wear = (key: string, body: string, defs = ''): SvgDef => ({ key, w: 520, h: 520, svg: svgDoc(520, 520, body, defs) });

const WEAR_STYLES: Record<string, { body: string; defs: string }> = {
  wear_bow_pink: {
    body: `
      <g transform="translate(204 120) rotate(-10)">
        <path d="M0 0 L-36 -20 V20 Z" fill="url(#wb)" stroke="#C9547E" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M0 0 L36 -20 V20 Z" fill="url(#wb)" stroke="#C9547E" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M-27 -11 L-9 -3 M27 -11 L9 -3" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" opacity="0.6"/>
        <circle cx="0" cy="0" r="10" fill="#FFD35C" stroke="#C98A1E" stroke-width="3.6"/>
        <path d="M0 2.4 C-4 -1.2 -5.2 -4.6 -2 -6.4 C-0.6 -7.2 0 -6 0 -5.2 C0 -6 0.6 -7.2 2 -6.4 C5.2 -4.6 4 -1.2 0 2.4 Z" fill="#F0628C"/>
      </g>`,
    defs: lin('wb', [
      [0, '#FFD0DE'],
      [1, '#F2709B'],
    ]),
  },
  wear_ribbon_lilac: {
    body: `
      <g transform="translate(260 308)">
        <path d="M-6 4 C-16 24 -30 44 -40 62 L-24 58 C-18 42 -10 24 -2 8 Z" fill="url(#wr)" stroke="#7E68C8" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M6 4 C16 24 30 44 40 62 L24 58 C18 42 10 24 2 8 Z" fill="url(#wr)" stroke="#7E68C8" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M0 0 L-30 -17 V17 Z" fill="url(#wr)" stroke="#7E68C8" stroke-width="3.8" stroke-linejoin="round"/>
        <path d="M0 0 L30 -17 V17 Z" fill="url(#wr)" stroke="#7E68C8" stroke-width="3.8" stroke-linejoin="round"/>
        <path d="M-22 -9 L-8 -2 M22 -9 L8 -2" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
        <circle cx="0" cy="0" r="8" fill="#FFFFFF" stroke="#7E68C8" stroke-width="3.2"/>
      </g>`,
    defs: lin('wr', [
      [0, '#E7DEFF'],
      [1, '#A08BE4'],
    ]),
  },
  wear_bandana_mint: {
    body: `
      <g>
        <path d="M188 282 Q260 308 332 282 L260 364 Z" fill="url(#wd)" stroke="#4BAF8A" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M200 290 Q260 312 320 290" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.7" stroke-linecap="round"/>
        <g fill="#FFFFFF" opacity="0.9"><circle cx="244" cy="306" r="4"/><circle cx="260" cy="314" r="4"/><circle cx="276" cy="306" r="4"/><circle cx="260" cy="332" r="3.6"/></g>
      </g>`,
    defs: lin('wd', [
      [0, '#D6F8EA'],
      [1, '#6FC9A8'],
    ]),
  },
  wear_flower_daisy: {
    body: `
      <g transform="translate(322 120) rotate(14)">
        <g fill="#FFFFFF" stroke="#E3D3C2" stroke-width="2.6">
          <ellipse cx="0" cy="-17" rx="7" ry="10.5"/><ellipse cx="0" cy="17" rx="7" ry="10.5"/>
          <ellipse cx="-17" cy="0" rx="10.5" ry="7"/><ellipse cx="17" cy="0" rx="10.5" ry="7"/>
          <ellipse cx="-12" cy="-12" rx="10.5" ry="7" transform="rotate(45 -12 -12)"/><ellipse cx="12" cy="-12" rx="10.5" ry="7" transform="rotate(-45 12 -12)"/>
          <ellipse cx="-12" cy="12" rx="10.5" ry="7" transform="rotate(-45 -12 12)"/><ellipse cx="12" cy="12" rx="10.5" ry="7" transform="rotate(45 12 12)"/>
        </g>
        <circle r="9.5" fill="url(#wf)" stroke="#E09A22" stroke-width="3"/>
        <g fill="#E0A02A"><circle cx="-3" cy="-2" r="1.5"/><circle cx="3" cy="2" r="1.5"/><circle cx="1" cy="4" r="1.2"/></g>
      </g>`,
    defs: rad('wf', [
      [0, '#FFF0A8'],
      [1, '#FFC24A'],
    ]),
  },
  wear_crown_gold: {
    body: `
      <g transform="translate(260 106)">
        <path d="M-34 0 L-38 -30 L-18 -16 L0 -38 L18 -16 L38 -30 L34 0 Z" fill="url(#wg)" stroke="#C98A1E" stroke-width="4.5" stroke-linejoin="round"/>
        <rect x="-32" y="-2" width="64" height="12" rx="6" fill="url(#wgb)" stroke="#C98A1E" stroke-width="4"/>
        <circle cx="0" cy="-14" r="4.6" fill="#FF8FB2" stroke="#C95A7E" stroke-width="2"/>
        <circle cx="-22" cy="-6" r="3.2" fill="#8CD6F7"/><circle cx="22" cy="-6" r="3.2" fill="#8CD6F7"/>
        <circle cx="-38" cy="-32" r="3.4" fill="#FFF3B0"/><circle cx="0" cy="-40" r="3.6" fill="#FFF3B0"/><circle cx="38" cy="-32" r="3.4" fill="#FFF3B0"/>
        <path d="M-28 -24 L-20 -18" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.6"/>
      </g>`,
    defs:
      lin('wg', [
        [0, '#FFF3B0'],
        [0.6, '#FFD35C'],
        [1, '#F0A52A'],
      ]) +
      lin('wgb', [
        [0, '#FFE690'],
        [1, '#E8A52E'],
      ]),
  },
};

/** Текстуры «надетых» украшений: по одной на каждый товар категории style. */
export const WEAR_TEXTURES: SvgDef[] = ITEMS.filter((i) => i.wear).map((i) => {
  const st = WEAR_STYLES[i.wear as string];
  return wear(i.wear as string, st.body, st.defs);
});

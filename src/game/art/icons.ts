import { svgDoc, lin, rad, HEART_PATH, STAR_PATH, PAW_SHAPES, dropShadow, blurFilter, paw, heart, type SvgDef } from './svg';

function I(key: string, defs: string, body: string, size = 64): SvgDef {
  return { key, svg: svgDoc(size, size, body, defs), w: size, h: size };
}

const PINK_GRAD = rad('g', [
  [0, '#FFE0EA'],
  [0.55, '#FF9EBC'],
  [1, '#E96A92'],
]);
const GOLD_GRAD = lin('g', [
  [0, '#FFF2B0'],
  [0.5, '#FFD35C'],
  [1, '#F0A52B'],
]);
const SH = dropShadow('sh', 2.5, 3, '#8a4b4b', 0.28);

/* ============================ UI-иконки ============================ */

export const UI_ICONS: SvgDef[] = [
  // монета
  I(
    'icon_coin',
    `${GOLD_GRAD}${rad('c', [
      [0, '#FFF7CE'],
      [0.6, '#FFD45E'],
      [1, '#E89A22'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="33" r="25" fill="url(#c)" stroke="#E39A26" stroke-width="2.5"/>
     <circle cx="32" cy="33" r="19.5" fill="none" stroke="#FFF0B0" stroke-width="2.2" opacity="0.9"/>
     <circle cx="32" cy="33" r="16.5" fill="#FFE28A" opacity="0.55"/>
     ${paw(32, 35, 25, '#C9821E')}
     <path d="M17 24 C20 15 29 11 37 12" stroke="#FFFFFF" stroke-width="3.4" fill="none" stroke-linecap="round" opacity="0.8"/>
     <path d="M49 22 l2.4 4.6 4.8 1 -3.4 3.6 .8 5 -4.6 -2.3 -4.6 2.3 .8 -5 -3.4 -3.6 4.8 -1z" fill="#FFF9DC" opacity="0.9"/></g>`,
  ),
  // звезда
  I(
    'icon_star',
    `${GOLD_GRAD}${lin('h', [
      [0, '#FFFFFF', 0.85],
      [1, '#FFFFFF', 0],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="${STAR_PATH}" fill="url(#g)" stroke="#F0A02A" stroke-width="5.5" stroke-linejoin="round"/>
     <path d="${STAR_PATH}" fill="none" stroke="#FFE793" stroke-width="2" stroke-linejoin="round" transform="translate(32 32) scale(0.72) translate(-32 -32)"/>
     <path d="M24 25 C27 18 34 15 40 16" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/></g>`,
  ),
  // сердце
  I(
    'icon_heart',
    `${PINK_GRAD}${SH}`,
    `<g filter="url(#sh)"><path d="${HEART_PATH}" fill="url(#g)" stroke="#E0608A" stroke-width="2" stroke-linejoin="round"/>
     <ellipse cx="21" cy="24" rx="5.5" ry="3.4" fill="#FFFFFF" opacity="0.7" transform="rotate(-32 21 24)"/></g>`,
  ),
  // пустая звёздочка / placeholder? не нужна
  // лапка
  I('icon_paw', `${PINK_GRAD}`, `<g fill="url(#g)">${PAW_SHAPES}</g>`),
  // часы
  I(
    'icon_clock',
    `${lin('rim', [
      [0, '#FFD0DD'],
      [1, '#F08FB0'],
    ])}${rad('face', [
      [0, '#FFFFFF'],
      [1, '#FFF0E4'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="34" r="24" fill="url(#rim)"/><circle cx="32" cy="34" r="19" fill="url(#face)"/>
     <g stroke="#C99B85" stroke-width="2.4" stroke-linecap="round"><path d="M32 19v3M32 46v3M17 34h3M44 34h3"/></g>
     <path d="M32 34 L32 23" stroke="#7A5A48" stroke-width="3.4" stroke-linecap="round"/><path d="M32 34 L40 38" stroke="#E27A99" stroke-width="3.2" stroke-linecap="round"/>
     <circle cx="32" cy="34" r="3" fill="#7A5A48"/><circle cx="32" cy="34" r="1.2" fill="#FFF3D6"/>
     <ellipse cx="22" cy="20" rx="6" ry="2.4" fill="#FFFFFF" opacity="0.65" transform="rotate(-35 22 20)"/></g>`,
  ),
  // солнце
  I(
    'icon_sun',
    `${rad('s', [
      [0, '#FFF3B8'],
      [0.6, '#FFD45E'],
      [1, '#FFAE2E'],
    ])}`,
    `<g stroke="#F5A623" stroke-width="5" stroke-linecap="round"><path d="M32 5v6M32 53v6M5 32h6M53 32h6M13 13l4.2 4.2M46.8 46.8L51 51M13 51l4.2-4.2M46.8 17.2L51 13"/></g>
     <circle cx="32" cy="32" r="16.5" fill="url(#s)"/>
     <ellipse cx="25.5" cy="25.5" rx="6" ry="3.4" fill="#FFFFFF" opacity="0.75" transform="rotate(-32 25.5 25.5)"/>`,
  ),
  // луна
  I(
    'icon_moon',
    `${lin('m', [
      [0, '#FFF6C8'],
      [1, '#FFCB52'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M41 9 A23 23 0 1 0 55 44 A18.5 18.5 0 1 1 41 9 Z" fill="url(#m)"/>
     <path d="M42 22 l2 4.4 4.6 .8 -3.4 3.3 .8 4.8 -4.4 -2.3 -4.4 2.3 .8 -4.8 -3.4 -3.3 4.8 -.8z" fill="#FFF6D0" opacity="0.95"/>
     <circle cx="53" cy="14" r="2" fill="#FFE9A0"/><circle cx="58" cy="24" r="1.4" fill="#FFE9A0"/></g>`,
  ),
  // 24/7
  I(
    'icon_24',
    `${lin('bg', [
      [0, '#9C97E8'],
      [1, '#6F6BC4'],
    ])}${lin('m', [
      [0, '#FFF6C8'],
      [1, '#FFCB52'],
    ])}${lin('s', [
      [0, '#FFE08A'],
      [1, '#FFA92E'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="5" y="7" width="54" height="50" rx="16" fill="url(#bg)"/>
     <path d="M31 16 A13 13 0 1 0 39 38 A10.5 10.5 0 1 1 31 16 Z" fill="url(#m)"/>
     <circle cx="45" cy="40" r="9" fill="url(#s)"/>
     <g stroke="#FFE08A" stroke-width="2.6" stroke-linecap="round"><path d="M45 27v2.5M45 50.5V53M32.5 40H35M55 40h2.5M36.2 31.2l1.8 1.8M52 47l1.8 1.8M36.2 48.8l1.8-1.8M52 33l1.8-1.8"/></g>
     <circle cx="13" cy="15" r="1.6" fill="#FFF3C0"/><circle cx="53" cy="13" r="1.2" fill="#FFF3C0"/></g>`,
  ),
  // звук вкл
  I(
    'icon_sound_on',
    `${lin('sp', [
      [0, '#FFB0C8'],
      [1, '#EE7EA2'],
    ])}`,
    `<g filter="url(#sh)"><path d="M10 24 H20 L33 13 V51 L20 40 H10 Z" fill="url(#sp)" stroke="#E06890" stroke-width="2.4" stroke-linejoin="round"/>
     <path d="M40 22 C45 26 45 38 40 42" stroke="#E06890" stroke-width="4" fill="none" stroke-linecap="round"/>
     <path d="M47 15 C57 23 57 41 47 49" stroke="#F29BB8" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
  ),
  // звук выкл
  I(
    'icon_sound_off',
    `${lin('sp', [
      [0, '#D9CFC8'],
      [1, '#B5A69D'],
    ])}`,
    `<g filter="url(#sh)"><path d="M8 24 H18 L31 13 V51 L18 40 H8 Z" fill="url(#sp)" stroke="#9E8E86" stroke-width="2.4" stroke-linejoin="round"/>
     <path d="M41 24 L55 40 M55 24 L41 40" stroke="#D3677F" stroke-width="4.6" stroke-linecap="round"/></g>`,
  ),
  // шестерёнка
  I(
    'icon_gear',
    `${lin('g', [
      [0, '#FFD0DC'],
      [1, '#EE8EAE'],
    ])}${SH}`,
    `<g filter="url(#sh)"><g fill="url(#g)" stroke="#E06890" stroke-width="2"><circle cx="32" cy="32" r="15"/>
     ${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="28" y="7" width="8" height="14" rx="3.5" transform="rotate(${a} 32 32)"/>`).join('')}</g>
     <circle cx="32" cy="32" r="7" fill="#FFF6EE" stroke="#E06890" stroke-width="2.4"/></g>`,
  ),
  // задания
  I(
    'icon_quest',
    `${lin('paper', [
      [0, '#FFFFFF'],
      [1, '#FFF0DC'],
    ])}${lin('clip', [
      [0, '#FFB4CA'],
      [1, '#EE7EA2'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="12" y="10" width="40" height="48" rx="8" fill="url(#paper)" stroke="#E9B8A8" stroke-width="2.4"/>
     <rect x="21" y="4" width="22" height="12" rx="6" fill="url(#clip)" stroke="#D96B8E" stroke-width="2"/>
     <g fill="#8FDCBB" stroke="#5FBF98" stroke-width="1.6"><circle cx="22" cy="25" r="4"/><circle cx="22" cy="36" r="4"/><circle cx="22" cy="47" r="4"/></g>
     <g stroke="#FFFFFF" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M20 25l1.6 1.6 2.6-3M20 36l1.6 1.6 2.6-3M20 47l1.6 1.6 2.6-3"/></g>
     <g stroke="#D9B7A4" stroke-width="3" stroke-linecap="round"><path d="M31 25h13M31 36h13M31 47h9"/></g></g>`,
  ),
  // магазин
  I(
    'icon_shop',
    `${lin('b', [
      [0, '#FFC4D4'],
      [1, '#F48FB1'],
    ])}${lin('b2', [
      [0, '#FFD9A8'],
      [1, '#FFB86B'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M18 26 C18 14 46 14 46 26" stroke="#E88AA6" stroke-width="4.4" fill="none" stroke-linecap="round"/>
     <path d="M9 26 H55 L49 54 C48.3 56.6 46.2 58 43.6 58 H20.4 C17.8 58 15.7 56.6 15 54 Z" fill="url(#b)" stroke="#DF6C90" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M13 35 H51" stroke="#FFF1F5" stroke-width="3" opacity="0.7"/>
     <g stroke="#FFF1F5" stroke-width="3" stroke-linecap="round" opacity="0.75"><path d="M23 42v8M32 42v8M41 42v8"/></g>
     ${heart(32, 22, 13, 'url(#b2)', 'stroke="#E89A3E" stroke-width="1.5"')}</g>`,
  ),
  // крестик
  I(
    'icon_close',
    `${rad('c', [
      [0, '#FFB4CA'],
      [1, '#EE6E96'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="32" r="24" fill="url(#c)" stroke="#D95A84" stroke-width="2.5"/>
     <path d="M22 22 L42 42 M42 22 L22 42" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round"/></g>`,
  ),
  // галочка
  I(
    'icon_check',
    `${rad('c', [
      [0, '#B8F0D2'],
      [1, '#63C79C'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="32" r="24" fill="url(#c)" stroke="#4DB387" stroke-width="2.5"/>
     <path d="M19 33 L28 42 L45 23" stroke="#FFFFFF" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  ),
  // замок
  I(
    'icon_lock',
    `${lin('b', [
      [0, '#D8CCF5'],
      [1, '#A993E0'],
    ])}${lin('m', [
      [0, '#FFE9A0'],
      [1, '#F4B740'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M21 30 V22 C21 12 43 12 43 22 V30" stroke="#9B86D6" stroke-width="6.5" fill="none" stroke-linecap="round"/>
     <rect x="12" y="28" width="40" height="30" rx="9" fill="url(#m)" stroke="#E0A02E" stroke-width="2.5"/>
     <circle cx="32" cy="41" r="4.2" fill="#9B6A1E"/><rect x="30" y="42" width="4" height="9" rx="2" fill="#9B6A1E"/></g>`,
  ),
  // ножницы
  I(
    'icon_scissors',
    `${lin('bl', [
      [0, '#FFFFFF'],
      [1, '#C9D6E4'],
    ])}${lin('h', [
      [0, '#FFB0C8'],
      [1, '#EE7EA2'],
    ])}${SH}`,
    `<g filter="url(#sh)"><g stroke="#C4D2E0" stroke-width="8" stroke-linecap="round"><path d="M18 8 L42 42"/><path d="M46 8 L22 42"/></g>
     <g stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.8"><path d="M20 11 L34 32"/><path d="M44 11 L30 32"/></g>
     <g fill="none" stroke="url(#h)" stroke-width="6"><circle cx="20" cy="49" r="8"/><circle cx="44" cy="49" r="8"/></g>
     <circle cx="32" cy="30" r="3.4" fill="#8E7A6A"/></g>`,
  ),
  // пуходёрка (колтуны, v1.21)
  I(
    'icon_comb',
    `${lin('p', [
      [0, '#FFE9C9'],
      [1, '#E4A56C'],
    ])}${lin('h', [
      [0, '#FFB0C8'],
      [1, '#EE7EA2'],
    ])}${SH}`,
    `<g filter="url(#sh)"><g transform="rotate(-24 32 32)">
       <rect x="9" y="22" width="34" height="20" rx="9" fill="url(#p)" stroke="#C98A5E" stroke-width="2.6"/>
       <g stroke="#B98D62" stroke-width="2.6" stroke-linecap="round"><path d="M16 26 L16 38"/><path d="M22 25 L22 39"/><path d="M28 25 L28 39"/><path d="M34 26 L34 38"/></g>
       <path d="M43 32 L52 25" stroke="url(#h)" stroke-width="6" stroke-linecap="round"/>
       <circle cx="55" cy="22" r="6" fill="none" stroke="url(#h)" stroke-width="5"/>
     </g></g>`,
  ),
  // машинка для стрижки
  I(
    'icon_clipper',
    `${lin('b', [
      [0, '#FFC2CE'],
      [1, '#F0708F'],
    ])}${lin('metal', [
      [0, '#FFFFFF'],
      [1, '#AEBBCB'],
    ])}${SH}`,
    `<g filter="url(#sh)"><g transform="rotate(-35 32 32)">
     <rect x="22" y="26" width="20" height="30" rx="9" fill="url(#b)" stroke="#DC5E80" stroke-width="2.4"/>
     <rect x="17" y="15" width="30" height="12" rx="4" fill="url(#metal)" stroke="#93A3B6" stroke-width="2"/>
     <g stroke="#8A99AB" stroke-width="1.8"><path d="M21 20h22"/></g>
     <circle cx="32" cy="40" r="4.4" fill="#FFF1F5" stroke="#DC5E80" stroke-width="2"/>
     <path d="M32 56 C32 62 22 60 22 68" stroke="#E88AA6" stroke-width="3" fill="none" stroke-linecap="round"/></g></g>`,
  ),
  // губка
  I(
    'icon_sponge',
    `${lin('s', [
      [0, '#FFF3B0'],
      [1, '#FFC94A'],
    ])}${lin('s2', [
      [0, '#BDEFFF'],
      [1, '#6BC6EF'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="10" y="30" width="44" height="22" rx="10" fill="url(#s)" stroke="#E8A52E" stroke-width="2.4"/>
     <g fill="#E8B443" opacity="0.65"><circle cx="20" cy="40" r="2.2"/><circle cx="30" cy="44" r="1.8"/><circle cx="40" cy="39" r="2.4"/><circle cx="46" cy="45" r="1.6"/></g>
     <rect x="10" y="30" width="44" height="7" rx="3.5" fill="#FFF7CC" opacity="0.7"/>
     <g><circle cx="24" cy="20" r="8" fill="url(#s2)" opacity="0.85" stroke="#FFFFFF" stroke-width="2"/><circle cx="40" cy="16" r="6" fill="url(#s2)" opacity="0.85" stroke="#FFFFFF" stroke-width="2"/><circle cx="47" cy="25" r="4" fill="url(#s2)" opacity="0.85" stroke="#FFFFFF" stroke-width="2"/></g>
     <g fill="#FFFFFF" opacity="0.8"><circle cx="21" cy="17" r="2"/><circle cx="37.5" cy="13.5" r="1.6"/></g></g>`,
  ),
  // полотенце
  I(
    'icon_towel',
    `${lin('t', [
      [0, '#C9F5E4'],
      [1, '#7FD5B8'],
    ])}${lin('t2', [
      [0, '#FFFFFF'],
      [1, '#D9F5EA'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="10" y="36" width="44" height="16" rx="7" fill="url(#t)" stroke="#58B99A" stroke-width="2.4"/>
     <rect x="8" y="22" width="48" height="16" rx="7" fill="url(#t2)" stroke="#7ACFB4" stroke-width="2.4"/>
     <rect x="13" y="10" width="38" height="15" rx="7" fill="url(#t)" stroke="#58B99A" stroke-width="2.4"/>
     <g stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.8"><path d="M18 17.5h26M15 30h32M17 44h22"/></g>
     <path d="M16 50 q3 5 6 0 q3 5 6 0" stroke="#58B99A" stroke-width="2" fill="none" stroke-linecap="round" opacity="0.6"/></g>`,
  ),
  // фен
  I(
    'icon_dryer',
    `${lin('b', [
      [0, '#E0D4FF'],
      [1, '#A992E8'],
    ])}${lin('air', [
      [0, '#BDEFFF'],
      [1, '#7CCBEF'],
    ])}${SH}`,
    `<g filter="url(#sh)"><g transform="rotate(-18 32 32)">
     <rect x="18" y="12" width="32" height="24" rx="11" fill="url(#b)" stroke="#8E77D4" stroke-width="2.4"/>
     <path d="M48 17 L58 14 V34 L48 31 Z" fill="#C9BCF5" stroke="#8E77D4" stroke-width="2.2" stroke-linejoin="round"/>
     <rect x="23" y="34" width="12" height="20" rx="6" fill="url(#b)" stroke="#8E77D4" stroke-width="2.4"/>
     <circle cx="29" cy="24" r="5" fill="#FFF6FF" opacity="0.85" stroke="#8E77D4" stroke-width="1.6"/></g>
     <g stroke="#6FBFE8" stroke-width="3" fill="none" stroke-linecap="round"><path d="M8 20 C12 17 13 24 9 26"/><path d="M5 30 C10 28 10 35 6 37"/></g></g>`,
  ),
  // сушильный шкаф
  I(
    'icon_cabinet',
    `${lin('b', [
      [0, '#FFE1EE'],
      [1, '#F5A9CB'],
    ])}${lin('glass', [
      [0, '#E6F7FF'],
      [1, '#B5E3F7'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="12" y="7" width="40" height="52" rx="9" fill="url(#b)" stroke="#DD7FAA" stroke-width="2.6"/>
     <rect x="18" y="14" width="28" height="34" rx="6" fill="url(#glass)" stroke="#DD7FAA" stroke-width="2"/>
     <path d="M22 22 L36 14" stroke="#FFFFFF" stroke-width="3" opacity="0.75" stroke-linecap="round"/>
     ${paw(32, 33, 18, '#FFFFFF', 'opacity="0.9"')}
     <rect x="23" y="52" width="18" height="4" rx="2" fill="#DD7FAA" opacity="0.7"/>
     <g fill="#FFE28A"><circle cx="24" cy="11.5" r="1.6"/><circle cx="32" cy="11.5" r="1.6"/><circle cx="40" cy="11.5" r="1.6"/></g></g>`,
  ),
  // сотрудник
  I(
    'icon_staff',
    `${lin('ap', [
      [0, '#C9F5E4'],
      [1, '#7FD5B8'],
    ])}${lin('sk', [
      [0, '#FFE6D2'],
      [1, '#F7C6A5'],
    ])}${lin('hr', [
      [0, '#B07B5A'],
      [1, '#7C5338'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M12 58 C12 42 22 36 32 36 C42 36 52 42 52 58 Z" fill="url(#ap)" stroke="#58B99A" stroke-width="2.4"/>
     <circle cx="32" cy="24" r="14" fill="url(#sk)" stroke="#E2A684" stroke-width="2.2"/>
     <path d="M17 24 C16 10 30 6 40 10 C49 12 50 22 47 27 C43 18 26 16 17 24 Z" fill="url(#hr)"/>
     <circle cx="44" cy="9" r="6.5" fill="url(#hr)"/>
     <g fill="#6B4630"><circle cx="26.5" cy="26" r="2.2"/><circle cx="37.5" cy="26" r="2.2"/></g>
     <path d="M27 32 C30 36 34 36 37 32" stroke="#C96A6A" stroke-width="2.4" fill="none" stroke-linecap="round"/>
     <ellipse cx="21.5" cy="30.5" rx="3" ry="1.8" fill="#FF9BB5" opacity="0.55"/><ellipse cx="42.5" cy="30.5" rx="3" ry="1.8" fill="#FF9BB5" opacity="0.55"/>
     ${heart(32, 49, 13, '#FFFFFF', 'opacity="0.9"')}</g>`,
  ),
  // домик
  I(
    'icon_home',
    `${lin('r', [
      [0, '#FFB4CA'],
      [1, '#EE7EA2'],
    ])}${lin('w', [
      [0, '#FFFDF8'],
      [1, '#FFE9D6'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M8 31 L32 10 L56 31 Z" fill="url(#r)" stroke="#DC6C90" stroke-width="2.6" stroke-linejoin="round"/>
     <rect x="15" y="30" width="34" height="26" rx="5" fill="url(#w)" stroke="#E9B8A8" stroke-width="2.4"/>
     ${heart(32, 41, 15, '#F58BAE')}
     <rect x="41" y="11" width="7" height="12" rx="2.5" fill="#FFD9A8" stroke="#E0A06A" stroke-width="2"/></g>`,
  ),
  // листик
  I(
    'icon_leaf',
    `${lin('l', [
      [0, '#C9F0A8'],
      [1, '#6FBF7E'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M10 52 C10 26 26 10 54 10 C54 38 38 54 12 54 Z" fill="url(#l)" stroke="#4E9E62" stroke-width="2.6" stroke-linejoin="round"/>
     <path d="M12 52 C24 40 36 28 48 18" stroke="#F2FFE6" stroke-width="2.6" fill="none" stroke-linecap="round"/>
     <g stroke="#4E9E62" stroke-width="2" stroke-linecap="round" opacity="0.7"><path d="M24 40 l2 -9M32 32 l1 -9M40 25 l0 -8M27 37 l8 -1M35 29 l8 -2"/></g></g>`,
  ),
  // капля
  I(
    'icon_drop',
    `${rad('d', [
      [0, '#E6F7FF'],
      [0.5, '#8CD6F7'],
      [1, '#4AA8E0'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M32 6 C40 18 50 28 50 40 C50 51 42 58 32 58 C22 58 14 51 14 40 C14 28 24 18 32 6 Z" fill="url(#d)" stroke="#3F96CC" stroke-width="2.6"/>
     <ellipse cx="25" cy="38" rx="4.6" ry="8" fill="#FFFFFF" opacity="0.65" transform="rotate(18 25 38)"/>
     <circle cx="39" cy="47" r="2.4" fill="#FFFFFF" opacity="0.5"/></g>`,
  ),
  // предупреждение
  I(
    'icon_warning',
    `${lin('w', [
      [0, '#FFE08A'],
      [1, '#FFB23E'],
    ])}${SH}`,
    `<g filter="url(#sh)"><path d="M32 8 L57 51 C58.5 53.6 57 56 54 56 H10 C7 56 5.5 53.6 7 51 Z" fill="url(#w)" stroke="#E08F24" stroke-width="3.4" stroke-linejoin="round"/>
     <rect x="29" y="22" width="6" height="18" rx="3" fill="#FFFFFF"/>
     <circle cx="32" cy="47" r="3.6" fill="#FFFFFF"/></g>`,
  ),
  // играть
  I(
    'icon_play',
    `${rad('p', [
      [0, '#FFC2D4'],
      [1, '#EE6E96'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="32" r="25" fill="url(#p)" stroke="#D95A84" stroke-width="2.5"/>
     <path d="M26 19 L46 32 L26 45 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="4" stroke-linejoin="round"/></g>`,
  ),
  // пауза
  I(
    'icon_pause',
    `${rad('p', [
      [0, '#FFC2D4'],
      [1, '#EE6E96'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="32" r="25" fill="url(#p)" stroke="#D95A84" stroke-width="2.5"/>
     <rect x="22" y="20" width="7" height="24" rx="3.5" fill="#FFFFFF"/><rect x="35" y="20" width="7" height="24" rx="3.5" fill="#FFFFFF"/></g>`,
  ),
  // информация
  I(
    'icon_info',
    `${rad('i', [
      [0, '#CFEBFF'],
      [1, '#7BB9F0'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="32" cy="32" r="24" fill="url(#i)" stroke="#5E9EDB" stroke-width="2.5"/>
     <circle cx="32" cy="20" r="3.6" fill="#FFFFFF"/><rect x="28.5" y="27" width="7" height="19" rx="3.5" fill="#FFFFFF"/></g>`,
  ),
  // стрелка вправо
  I('icon_arrow', '', `<path d="M22 12 L42 32 L22 52" stroke="#FFFFFF" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  // кубок
  I(
    'icon_trophy',
    `${GOLD_GRAD}${SH}`,
    `<g filter="url(#sh)"><path d="M18 10 H46 V24 C46 34 40 40 32 40 C24 40 18 34 18 24 Z" fill="url(#g)" stroke="#E09A26" stroke-width="2.6"/>
     <path d="M18 14 H10 V20 C10 27 14 30 19 30 M46 14 H54 V20 C54 27 50 30 45 30" fill="none" stroke="#F0A52B" stroke-width="4" stroke-linecap="round"/>
     <rect x="28" y="39" width="8" height="9" fill="#F0A52B"/><rect x="20" y="48" width="24" height="8" rx="4" fill="url(#g)" stroke="#E09A26" stroke-width="2.4"/>
     ${heart(32, 23, 13, '#FFFFFF', 'opacity="0.85"')}</g>`,
  ),
  // календарь
  I(
    'icon_calendar',
    `${lin('p', [
      [0, '#FFFFFF'],
      [1, '#FFF0E0'],
    ])}${lin('h', [
      [0, '#FFB4CA'],
      [1, '#EE7EA2'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="9" y="13" width="46" height="44" rx="8" fill="url(#p)" stroke="#E9B8A8" stroke-width="2.4"/>
     <path d="M9 21 C9 16.5 12.5 13 17 13 H47 C51.5 13 55 16.5 55 21 V26 H9 Z" fill="url(#h)" stroke="#DC6C90" stroke-width="2.4"/>
     <rect x="18" y="6" width="6" height="13" rx="3" fill="#B07B5A"/><rect x="40" y="6" width="6" height="13" rx="3" fill="#B07B5A"/>
     ${heart(32, 41, 17, '#F58BAE')}</g>`,
  ),
  // искорка
  I(
    'icon_sparkle',
    `${rad('s', [
      [0, '#FFFFFF'],
      [0.6, '#FFE9A0'],
      [1, '#FFC24A'],
    ])}`,
    `<path d="M32 4 C34 20 40 26 60 32 C40 38 34 44 32 60 C30 44 24 38 4 32 C24 26 30 20 32 4 Z" fill="url(#s)"/>`,
  ),
  // малярный валик («Ремонт»)
  I(
    'icon_roller',
    `${PINK_GRAD}${SH}`,
    `<g filter="url(#sh)">
      <rect x="12" y="10" width="40" height="17" rx="8" fill="url(#g)" stroke="#E0608A" stroke-width="2.5"/>
      <rect x="17" y="14" width="30" height="4.5" rx="2.2" fill="#FFFFFF" opacity="0.55"/>
      <circle cx="12" cy="18.5" r="5" fill="#FFF3F6" stroke="#E0608A" stroke-width="2.5"/>
      <path d="M30 27 V37 H45 V45" fill="none" stroke="#C9956E" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="39" y="43" width="12" height="12" rx="4.5" fill="#FFD35C" stroke="#D9982E" stroke-width="2.5"/>
    </g>`,
  ),
  // настенный светильник («Освещение»)
  I(
    'icon_lamp',
    `${GOLD_GRAD}${SH}`,
    `<g filter="url(#sh)">
      <path d="M32 5 V20" stroke="#C9956E" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M16 38 C16 26 24 19 32 19 C40 19 48 26 48 38 Z" fill="url(#g)" stroke="#E39A26" stroke-width="2.5" stroke-linejoin="round"/>
      <ellipse cx="32" cy="38" rx="16" ry="4.5" fill="#FFF6D0" stroke="#E39A26" stroke-width="2.5"/>
      <circle cx="32" cy="45" r="5.5" fill="#FFF0A8"/>
      <path d="M13 52 Q 32 62 51 52" fill="none" stroke="#FFE28A" stroke-width="2.6" stroke-linecap="round" opacity="0.8"/>
    </g>`,
  ),
  // развернуть на весь экран
  I(
    'icon_fullscreen',
    `${SH}`,
    `<g filter="url(#sh)" fill="none" stroke="#E06A8E" stroke-width="6" stroke-linecap="round" stroke-linejoin="round">
      <path d="M12 25 V12 H25"/><path d="M39 12 H52 V25"/><path d="M52 39 V52 H39"/><path d="M25 52 H12 V39"/>
    </g>
    <rect x="23" y="23" width="18" height="18" rx="5" fill="#FFB6CC"/>`,
  ),
  // глазки и ушки: ватный диск с глазиком и ушком
  I(
    'icon_ears',
    `${rad('w', [
      [0, '#FFFFFF'],
      [1, '#FFE1EC'],
    ])}${lin('air', [
      [0, '#D6F2FF'],
      [1, '#8CD6F7'],
    ])}${SH}`,
    `<g filter="url(#sh)"><circle cx="31" cy="35" r="21" fill="url(#w)" stroke="#F0A8C2" stroke-width="3"/>
     <circle cx="31" cy="35" r="14" fill="#FFEAF2" opacity="0.8"/>
     <ellipse cx="27" cy="35" rx="5" ry="6.4" fill="#6B4A5A"/><circle cx="25.4" cy="32.6" r="2" fill="#FFFFFF"/>
     <path d="M38 30 C40 21 47 19 49 25 C47 30 42 32 38 32 Z" fill="#FFD0E0" stroke="#E88AA6" stroke-width="2.2" stroke-linejoin="round"/>
     <path d="M15 26 C18 15 28 10 39 11" stroke="#FFFFFF" stroke-width="3.4" fill="none" stroke-linecap="round" opacity="0.9"/></g>
     <path d="M50 8 c2.6 4.2 4 6.6 4 9.2 a4.2 4.2 0 0 1 -8.4 0 c0 -2.6 1.6 -5 4.4 -9.2z" fill="url(#air)"/>`,
  ),
  // коготки: щипцы-кусачки
  I(
    'icon_nails',
    `${lin('m', [
      [0, '#FFFFFF'],
      [1, '#AEBBCC'],
    ])}${lin('b', [
      [0, '#FFC2CE'],
      [1, '#F0708F'],
    ])}${SH}`,
    `<g filter="url(#sh)"><g transform="rotate(-28 32 32)">
     <rect x="26" y="5" width="12" height="30" rx="5" fill="url(#m)" stroke="#8FA0B4" stroke-width="2.4"/>
     <path d="M24 33 L19 53 C18 58 24 60 27 56 L32 44 L37 56 C40 60 46 58 45 53 L40 33 Z" fill="url(#b)" stroke="#DC5E80" stroke-width="2.4" stroke-linejoin="round"/>
     <circle cx="32" cy="29" r="3" fill="#DC5E80"/></g>
     <path d="M51 10 l2 4.2 4.2 2 -4.2 2 -2 4.2 -2 -4.2 -4.2 -2 4.2 -2z" fill="#FFE28A"/></g>`,
  ),
  // уходовое средство: флакон с дозатором
  I(
    'icon_care',
    `${lin('b', [
      [0, '#D8F8EC'],
      [1, '#7FD5B8'],
    ])}${lin('l', [
      [0, '#C9F5E4'],
      [1, '#58B99A'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="22" y="22" width="22" height="35" rx="8" fill="url(#b)" stroke="#4BAF8A" stroke-width="2.6"/>
     <rect x="27" y="12" width="12" height="11" rx="3" fill="#E6FAF3" stroke="#4BAF8A" stroke-width="2.4"/>
     <path d="M33 12 V7 H46 V10.5" fill="none" stroke="#4BAF8A" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
     <ellipse cx="33" cy="41" rx="7" ry="9" fill="#FFFFFF" opacity="0.75"/>
     <path d="M33 34 c3 4.2 4.6 6.8 4.6 9.4 a4.6 4.6 0 0 1 -9.2 0 c0 -2.6 1.6 -5.2 4.6 -9.4z" fill="#58B99A"/>
     <g fill="#58B99A" opacity="0.75"><circle cx="53" cy="27" r="2.2"/><circle cx="15" cy="35" r="2"/><circle cx="56" cy="38" r="1.6"/></g></g>`,
  ),
  // реклама: экран с кнопкой воспроизведения
  I(
    'icon_ad',
    `${lin('b', [
      [0, '#FFD4E1'],
      [1, '#F27FA2'],
    ])}${SH}`,
    `<g filter="url(#sh)"><rect x="8" y="14" width="48" height="36" rx="10" fill="url(#b)" stroke="#D45B84" stroke-width="2.8"/>
     <rect x="13" y="18" width="38" height="8" rx="4" fill="#FFFFFF" opacity="0.35"/>
     <path d="M27 23 L42 32 L27 41 Z" fill="#FFFFFF"/></g>
     <g fill="#FFE28A"><path d="M52 8 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6z"/></g>`,
  ),
  // подарок
  I(
    'icon_gift',
    `${lin('b', [
      [0, '#FFBED3'],
      [1, '#EE6F96'],
    ])}${GOLD_GRAD}${SH}`,
    `<g filter="url(#sh)"><rect x="12" y="27" width="40" height="28" rx="7" fill="url(#b)" stroke="#D45B84" stroke-width="2.6"/>
     <rect x="8" y="18" width="48" height="12" rx="5" fill="#FFD4E1" stroke="#D45B84" stroke-width="2.6"/>
     <rect x="28" y="18" width="8" height="37" fill="url(#g)" stroke="#E0A02E" stroke-width="1.6"/>
     <path d="M32 18 C26 8 14 10 16 16 C18 21 28 20 32 18 Z M32 18 C38 8 50 10 48 16 C46 21 36 20 32 18 Z" fill="url(#g)" stroke="#E0A02E" stroke-width="2" stroke-linejoin="round"/></g>`,
  ),
];

/* ============================ Частицы ============================ */

export const PARTICLE_TEXTURES: SvgDef[] = [
  // пузырёк
  I(
    'p_bubble',
    `${rad('b', [
      [0, '#FFFFFF', 0.15],
      [0.62, '#E6F8FF', 0.35],
      [0.9, '#9ADCF7', 0.75],
      [1, '#FFFFFF', 0.95],
    ])}`,
    `<circle cx="32" cy="32" r="27" fill="url(#b)" stroke="#FFFFFF" stroke-width="2.4" opacity="0.95"/>
     <ellipse cx="22" cy="21" rx="7.5" ry="4.6" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 22 21)"/>
     <circle cx="43" cy="44" r="3.2" fill="#FFFFFF" opacity="0.6"/>`,
  ),
  // пена (кластер пузырьков)
  I(
    'p_foam',
    `${rad('f', [
      [0, '#FFFFFF'],
      [0.7, '#F2FBFF'],
      [1, '#BFE6F7'],
    ])}`,
    `<g><circle cx="22" cy="36" r="16" fill="url(#f)" stroke="#FFFFFF" stroke-width="2"/><circle cx="42" cy="30" r="13" fill="url(#f)" stroke="#FFFFFF" stroke-width="2"/><circle cx="34" cy="46" r="11" fill="url(#f)" stroke="#FFFFFF" stroke-width="2"/></g>
     <ellipse cx="17" cy="30" rx="5" ry="3" fill="#FFFFFF" opacity="0.95" transform="rotate(-35 17 30)"/>
     <ellipse cx="38" cy="25" rx="4" ry="2.4" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 38 25)"/>`,
  ),
  // клок шерсти
  I(
    'p_fur',
    `${lin('f', [
      [0, '#FFFFFF'],
      [1, '#E4D2BC'],
    ])}`,
    `<path d="M8 46 C16 28 28 20 54 18 C44 27 42 34 45 48 C35 38 24 39 8 46 Z" fill="url(#f)" stroke="#C6AE94" stroke-width="2.4" stroke-linejoin="round"/>
     <path d="M20 38 C28 30 36 26 44 24" stroke="#FFFFFF" stroke-width="2.2" fill="none" stroke-linecap="round" opacity="0.9"/>`,
  ),
  // сердечко
  I(
    'p_heart',
    `${rad('h', [
      [0, '#FFD3E0'],
      [0.6, '#FF8FB2'],
      [1, '#EE5F8C'],
    ])}`,
    `<path d="${HEART_PATH}" fill="url(#h)" stroke="#FFFFFF" stroke-width="2.6" stroke-linejoin="round"/>
     <ellipse cx="21" cy="23" rx="5" ry="3" fill="#FFFFFF" opacity="0.75" transform="rotate(-32 21 23)"/>`,
  ),
  // монетка
  I(
    'p_coin',
    `${GOLD_GRAD}`,
    `<circle cx="32" cy="32" r="26" fill="url(#g)" stroke="#FFFFFF" stroke-width="3"/>
     <circle cx="32" cy="32" r="19" fill="none" stroke="#FFF3BE" stroke-width="2.4"/>
     ${paw(32, 34, 24, '#C9821E')}
     <path d="M17 23 C20 15 28 11 36 12" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>`,
  ),
  // звёздочка
  I(
    'p_star',
    `${GOLD_GRAD}`,
    `<path d="${STAR_PATH}" fill="url(#g)" stroke="#FFFFFF" stroke-width="4.5" stroke-linejoin="round"/>`,
  ),
  // искорка
  I(
    'p_sparkle',
    `${rad('s', [
      [0, '#FFFFFF'],
      [0.55, '#FFF0A8'],
      [1, '#FFC24A'],
    ])}`,
    `<path d="M32 3 C34.5 20 40 25.5 61 32 C40 38.5 34.5 44 32 61 C29.5 44 24 38.5 3 32 C24 25.5 29.5 20 32 3 Z" fill="url(#s)"/>`,
  ),
  // капля
  I(
    'p_drop',
    `${rad('d', [
      [0, '#E6F7FF'],
      [0.5, '#8CD6F7'],
      [1, '#4AA8E0'],
    ])}`,
    `<path d="M32 5 C40 18 51 28 51 40 C51 51 42.5 59 32 59 C21.5 59 13 51 13 40 C13 28 24 18 32 5 Z" fill="url(#d)" stroke="#FFFFFF" stroke-width="2.6"/>
     <ellipse cx="24" cy="38" rx="4.4" ry="8" fill="#FFFFFF" opacity="0.7" transform="rotate(18 24 38)"/>`,
  ),
  // поток воздуха
  I(
    'p_air',
    `${blurFilter('gl', 1.2)}`,
    `<g filter="url(#gl)" fill="none" stroke-linecap="round">
     <path d="M6 22 C20 10 34 30 58 16" stroke="#FFFFFF" stroke-width="7" opacity="0.95"/>
     <path d="M8 38 C24 28 36 46 56 34" stroke="#CDEBFF" stroke-width="6" opacity="0.9"/>
     <path d="M14 52 C26 45 36 58 50 50" stroke="#FFFFFF" stroke-width="5" opacity="0.8"/></g>`,
  ),
  // пар / облачко
  I(
    'p_steam',
    `${rad('s', [
      [0, '#FFFFFF', 0.95],
      [0.6, '#FFFFFF', 0.55],
      [1, '#E6F4FF', 0],
    ])}`,
    `<g><circle cx="32" cy="34" r="20" fill="url(#s)"/><circle cx="19" cy="38" r="12" fill="url(#s)"/><circle cx="45" cy="38" r="12" fill="url(#s)"/><circle cx="32" cy="24" r="13" fill="url(#s)"/></g>`,
  ),
  // нотка
  I(
    'p_note',
    `${lin('n', [
      [0, '#FFB4D0'],
      [1, '#B58CEA'],
    ])}`,
    `<g fill="url(#n)" stroke="#FFFFFF" stroke-width="2.4" stroke-linejoin="round">
     <ellipse cx="22" cy="48" rx="9" ry="7" transform="rotate(-18 22 48)"/><rect x="28" y="12" width="5.5" height="36" rx="2.7"/>
     <path d="M28 12 C38 12 48 18 48 28 C44 23 38 21 33.5 21 Z"/></g>`,
  ),
];

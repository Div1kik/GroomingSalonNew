import { svgDoc, lin, rad, dropShadow, blurFilter, paw, heart, type SvgDef } from './svg';

/* =========================================================================
 *  Оборудование, инструменты, помощница, логотип и элементы подсказок.
 * ========================================================================= */

export const EQ_TABLE: SvgDef = {
  key: 'eq_table',
  w: 460,
  h: 180,
  svg: svgDoc(
    460,
    180,
    `
    <ellipse cx="230" cy="168" rx="200" ry="11" fill="#5A3A4A" opacity="0.22" filter="url(#soft)"/>
    <rect x="66" y="36" width="26" height="126" rx="10" fill="url(#wood)" stroke="#B98460" stroke-width="3"/>
    <rect x="368" y="36" width="26" height="126" rx="10" fill="url(#wood)" stroke="#B98460" stroke-width="3"/>
    <rect x="56" y="150" width="46" height="12" rx="6" fill="#FFE3C6" stroke="#B98460" stroke-width="3"/>
    <rect x="358" y="150" width="46" height="12" rx="6" fill="#FFE3C6" stroke="#B98460" stroke-width="3"/>
    <rect x="92" y="112" width="276" height="14" rx="7" fill="#D9A57E" stroke="#B98460" stroke-width="2.5"/>
    <rect x="196" y="48" width="68" height="64" rx="12" fill="#FFE9D2" stroke="#B98460" stroke-width="3"/>
    <circle cx="230" cy="74" r="5.5" fill="#C99469"/>
    <path d="M196 64 H264" stroke="#E9C7A6" stroke-width="3"/>
    <rect x="10" y="8" width="440" height="38" rx="14" fill="url(#top)" stroke="#58B99A" stroke-width="3.5"/>
    <rect x="24" y="13" width="412" height="9" rx="4.5" fill="#FFFFFF" opacity="0.4"/>
    <path d="M110 36 C190 47 270 47 350 36" stroke="#FFFFFF" stroke-width="4" opacity="0.35" fill="none" stroke-linecap="round"/>
    ${paw(230, 32, 22, '#FFFFFF', 'opacity="0.9"')}
    <rect x="28" y="0" width="404" height="16" rx="8" fill="url(#mat)" stroke="#E887A6" stroke-width="3"/>
    <g stroke="#FFFFFF" stroke-width="2.2" opacity="0.55" stroke-linecap="round">
      <path d="M64 4 L56 12"/><path d="M120 4 L112 12"/><path d="M176 4 L168 12"/><path d="M236 4 L228 12"/><path d="M296 4 L288 12"/><path d="M352 4 L344 12"/><path d="M404 4 L396 12"/>
    </g>
    `,
    `${lin('wood', [
      [0, '#F0C9A2'],
      [1, '#C48F66'],
    ])}${lin('top', [
      [0, '#D6F7EA'],
      [0.5, '#A5E4CF'],
      [1, '#7FD5B8'],
    ])}${lin('mat', [
      [0, '#FFE0EA'],
      [1, '#F7A9C0'],
    ])}${blurFilter('soft', 7)}`,
  ),
};

export const EQ_MAT: SvgDef = (() => {
  const tassels: string[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const x = 280 + Math.cos(a) * 258;
    const y = 64 + Math.sin(a) * 50;
    tassels.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="#FFE0EA" stroke="#E887A6" stroke-width="2.5"/>`);
  }
  return {
    key: 'eq_mat',
    w: 560,
    h: 130,
    svg: svgDoc(
      560,
      130,
      `
      <ellipse cx="280" cy="72" rx="264" ry="50" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>
      ${tassels.join('')}
      <ellipse cx="280" cy="64" rx="256" ry="48" fill="url(#m1)" stroke="#E887A6" stroke-width="5"/>
      <ellipse cx="280" cy="64" rx="224" ry="39" fill="#FFF4F0"/>
      <ellipse cx="280" cy="64" rx="200" ry="32" fill="none" stroke="#F4A7BC" stroke-width="3.5" stroke-dasharray="11 9"/>
      ${paw(280, 63, 50, '#F7A9C0', 'opacity="0.45"')}
      <ellipse cx="176" cy="36" rx="60" ry="10" fill="#FFFFFF" opacity="0.35" transform="rotate(-14 176 36)"/>
      `,
      `${lin('m1', [
        [0, '#FFF0F3'],
        [0.55, '#FFD3DF'],
        [1, '#F8B4C8'],
      ])}${blurFilter('soft', 7)}`,
    ),
  };
})();

const TUB_PATH =
  'M48 118 C48 102 84 96 270 96 C456 96 492 102 492 118 L472 236 C468 258 442 268 270 268 C98 268 72 258 68 236 Z';
const TUB_FRONT_PATH =
  'M48 124 C48 118 70 114 270 114 C470 114 492 118 492 124 L472 236 C468 258 442 268 270 268 C98 268 72 258 68 236 Z';

export const EQ_TUB_BACK: SvgDef = {
  key: 'eq_tub_back',
  w: 540,
  h: 280,
  svg: svgDoc(
    540,
    280,
    `
    <ellipse cx="270" cy="266" rx="228" ry="12" fill="#5A3A4A" opacity="0.2" filter="url(#soft)"/>
    <!-- душ -->
    <path d="M474 172 V86 C474 44 424 34 402 62" fill="none" stroke="url(#metal)" stroke-width="14" stroke-linecap="round"/>
    <path d="M472 172 V86 C472 46 424 38 402 64" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <circle cx="474" cy="172" r="13" fill="#E3EEF6" stroke="#A9C2D4" stroke-width="3"/>
    <circle cx="474" cy="172" r="5" fill="#F58BAE"/>
    <g transform="rotate(-40 398 64)">
      <rect x="372" y="50" width="54" height="24" rx="11" fill="url(#metal)" stroke="#A9C2D4" stroke-width="3"/>
      <g fill="#FFFFFF" opacity="0.85"><circle cx="382" cy="62" r="2.2"/><circle cx="392" cy="62" r="2.2"/><circle cx="402" cy="62" r="2.2"/><circle cx="412" cy="62" r="2.2"/></g>
    </g>
    <g fill="#BFE8FB" opacity="0.85">
      <path d="M420 96 c4 6 6 10 6 14 a6 6 0 0 1 -12 0 c0 -4 2 -8 6 -14z"/>
      <path d="M446 112 c3 5 5 8 5 11 a5 5 0 0 1 -10 0 c0 -3 2 -6 5 -11z"/>
      <path d="M396 104 c3 5 5 8 5 11 a5 5 0 0 1 -10 0 c0 -3 2 -6 5 -11z" opacity="0.7"/>
    </g>
    <!-- корпус ванны -->
    <path d="${TUB_PATH}" fill="url(#tub)" stroke="#E58AA8" stroke-width="4"/>
    <ellipse cx="270" cy="112" rx="214" ry="34" fill="#FFE9F0" stroke="#E58AA8" stroke-width="4"/>
    <ellipse cx="270" cy="117" rx="192" ry="26" fill="url(#water)" opacity="0.94"/>
    <path d="M126 114 C170 104 240 102 300 104" stroke="#FFFFFF" stroke-width="5" fill="none" opacity="0.7" stroke-linecap="round"/>
    <path d="M330 124 C370 126 400 122 424 116" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.5" stroke-linecap="round"/>
    <g fill="#FFFFFF" opacity="0.6"><circle cx="150" cy="124" r="5"/><circle cx="172" cy="118" r="3.5"/><circle cx="392" cy="128" r="4.5"/><circle cx="360" cy="132" r="3"/></g>
    `,
    `${lin('tub', [
      [0, '#FFF8FA'],
      [0.5, '#FBD0DD'],
      [1, '#F2A2BE'],
    ])}${rad('water', [
      [0, '#E6F7FF'],
      [1, '#8FD3F5'],
    ])}${lin('metal', [
      [0, '#FFFFFF'],
      [1, '#B9CEDD'],
    ])}${blurFilter('soft', 7)}`,
  ),
};

export const EQ_TUB_FRONT: SvgDef = {
  key: 'eq_tub_front',
  w: 540,
  h: 280,
  svg: svgDoc(
    540,
    280,
    `
    <path d="${TUB_FRONT_PATH}" fill="url(#tubF)" stroke="#E58AA8" stroke-width="4"/>
    <path d="M60 130 C140 148 400 148 480 130" stroke="#FFFFFF" stroke-width="7" fill="none" opacity="0.75" stroke-linecap="round"/>
    ${paw(270, 196, 58, '#FFFFFF', 'opacity="0.92"')}
    <path d="M110 240 C180 254 360 254 430 240" stroke="#FFFFFF" stroke-width="5" fill="none" opacity="0.35" stroke-linecap="round"/>
    <g fill="#FFFFFF" opacity="0.55" stroke="#FFFFFF" stroke-width="2">
      <circle cx="96" cy="140" r="11"/><circle cx="122" cy="130" r="6"/><circle cx="452" cy="142" r="9"/><circle cx="430" cy="131" r="5"/><circle cx="360" cy="134" r="6"/>
    </g>
    <g fill="none" stroke="#FFFFFF" stroke-width="2.2" opacity="0.8">
      <circle cx="92" cy="136" r="4"/><circle cx="449" cy="139" r="3.2"/>
    </g>
    ${heart(188, 186, 22, '#FFFFFF', 'opacity="0.75"')}
    ${heart(352, 190, 18, '#FFFFFF', 'opacity="0.7"')}
    `,
    `${lin('tubF', [
      [0, '#FFEDF3'],
      [0.45, '#FAC6D8'],
      [1, '#F09DBB'],
    ])}`,
  ),
};

export const EQ_CAB_BACK: SvgDef = {
  key: 'eq_cab_back',
  w: 440,
  h: 430,
  svg: svgDoc(
    440,
    430,
    `
    <ellipse cx="220" cy="424" rx="208" ry="10" fill="#5A3A4A" opacity="0.2" filter="url(#soft)"/>
    <rect x="18" y="4" width="404" height="424" rx="38" fill="url(#cab)" stroke="#9A86D8" stroke-width="4"/>
    <rect x="52" y="42" width="336" height="358" rx="24" fill="url(#inside)" stroke="#C3A6E8" stroke-width="3"/>
    <ellipse cx="220" cy="64" rx="160" ry="62" fill="url(#warm)"/>
    <g fill="#E7C9F0" opacity="0.7">
      ${paw(96, 150, 30, '#E7C9F0')}
      ${paw(344, 150, 30, '#E7C9F0')}
      ${heart(96, 360, 26, '#F7C7DE', 'opacity="0.8"')}
      ${heart(344, 360, 26, '#F7C7DE', 'opacity="0.8"')}
    </g>
    <path d="M78 338 H362" stroke="#E3C7EC" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="220" cy="398" rx="150" ry="16" fill="#E5C5E4" opacity="0.7"/>
    <g fill="#FFF6D6" opacity="0.9"><circle cx="170" cy="72" r="4"/><circle cx="220" cy="66" r="4"/><circle cx="270" cy="72" r="4"/></g>
    `,
    `${lin('cab', [
      [0, '#EFE8FF'],
      [1, '#C7B6F5'],
    ])}${lin('inside', [
      [0, '#FFF8FD'],
      [1, '#F1D9F1'],
    ])}${rad('warm', [
      [0, '#FFF1C9', 0.95],
      [1, '#FFF1C9', 0],
    ])}${blurFilter('soft', 7)}`,
  ),
};

export const EQ_CAB_FRONT: SvgDef = {
  key: 'eq_cab_front',
  w: 440,
  h: 430,
  svg: svgDoc(
    440,
    430,
    `
    <path fill-rule="evenodd" d="M56 4 H384 A38 38 0 0 1 422 42 V390 A38 38 0 0 1 384 428 H56 A38 38 0 0 1 18 390 V42 A38 38 0 0 1 56 4 Z M78 48 H362 A20 20 0 0 1 382 68 V376 A20 20 0 0 1 362 396 H78 A20 20 0 0 1 58 376 V68 A20 20 0 0 1 78 48 Z" fill="url(#cabF)" stroke="#9A86D8" stroke-width="4" stroke-linejoin="round"/>
    <!-- табличка -->
    <rect x="150" y="12" width="140" height="26" rx="13" fill="#FFFFFF" opacity="0.92"/>
    ${paw(176, 25, 18, '#B9A7E8')}
    <g><circle cx="232" cy="25" r="4" fill="#FFD35C"/><circle cx="250" cy="25" r="4" fill="#8FDCC4"/><circle cx="268" cy="25" r="4" fill="#FF9EBC"/></g>
    <!-- стекло -->
    <rect x="62" y="52" width="316" height="340" rx="18" fill="#FFFFFF" opacity="0.07"/>
    <g clip-path="url(#glassClip)">
      <path d="M84 70 L156 54 L100 300 L64 300 Z" fill="#FFFFFF" opacity="0.2"/>
      <path d="M184 52 L216 50 L140 394 L108 394 Z" fill="#FFFFFF" opacity="0.13"/>
      <path d="M300 52 L330 52 L258 394 L232 394 Z" fill="#FFFFFF" opacity="0.1"/>
    </g>
    <rect x="62" y="52" width="316" height="340" rx="18" fill="none" stroke="#FFFFFF" stroke-width="3.5" opacity="0.65"/>
    <rect x="350" y="188" width="13" height="66" rx="6.5" fill="#FFFFFF" opacity="0.9" stroke="#B9A7E8" stroke-width="2.5"/>
    <rect x="58" y="418" width="46" height="13" rx="6.5" fill="#8F7AD0"/>
    <rect x="336" y="418" width="46" height="13" rx="6.5" fill="#8F7AD0"/>
    <g fill="#FFFFFF" opacity="0.75">
      <path d="M92 100 l2.4 5.4 5.8 .9 -4.2 4 .9 5.8 -4.9 -2.7 -4.9 2.7 .9 -5.8 -4.2 -4 5.8 -.9z"/>
      <circle cx="330" cy="96" r="3"/><circle cx="348" cy="112" r="2"/>
    </g>
    `,
    `${lin('cabF', [
      [0, '#F7F0FF'],
      [1, '#CDBBF5'],
    ])}<clipPath id="glassClip"><rect x="62" y="52" width="316" height="340" rx="18"/></clipPath>`,
  ),
};

/* ============================ Инструменты (курсор) ============================ */

export const TOOL_CLIPPER: SvgDef = {
  key: 'tool_clipper',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="82" cy="142" rx="54" ry="10" fill="#5A3A4A" opacity="0.16" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(-32 80 80)">
      <path d="M96 120 C116 122 126 136 142 130" fill="none" stroke="#E88AA6" stroke-width="7" stroke-linecap="round"/>
      <rect x="62" y="64" width="44" height="66" rx="20" fill="url(#coral)" stroke="#DC5E80" stroke-width="4"/>
      <rect x="70" y="74" width="10" height="38" rx="5" fill="#FFFFFF" opacity="0.38"/>
      <rect x="46" y="40" width="76" height="26" rx="10" fill="url(#metal)" stroke="#8FA0B4" stroke-width="3.5"/>
      <g stroke="#8FA0B4" stroke-width="2.4"><path d="M52 50 H116 M52 57 H116"/></g>
      <circle cx="84" cy="98" r="10" fill="#FFF3F6" stroke="#DC5E80" stroke-width="3.5"/>
      <circle cx="84" cy="98" r="3.5" fill="#DC5E80"/>
      <g fill="#FFE08A"><circle cx="98" cy="78" r="3"/><circle cx="98" cy="88" r="3"/></g>
    </g>
    <path d="M34 40 C35.5 50 39 53.5 49 55 C39 56.5 35.5 60 34 70 C32.5 60 29 56.5 19 55 C29 53.5 32.5 50 34 40 Z" fill="#FFF3B0"/>
    <path d="M120 28 C121 34 123 36 129 37 C123 38 121 40 120 46 C119 40 117 38 111 37 C117 36 119 34 120 28 Z" fill="#FFFFFF" opacity="0.9"/>
    `,
    `${lin('coral', [
      [0, '#FFC6D2'],
      [0.55, '#F68FA9'],
      [1, '#E8658A'],
    ])}${lin('metal', [
      [0, '#FFFFFF'],
      [1, '#AEBBCC'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.25)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_SPONGE: SvgDef = {
  key: 'tool_sponge',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="80" cy="134" rx="58" ry="11" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(-10 80 80)">
      <rect x="24" y="74" width="112" height="50" rx="20" fill="url(#sponge)" stroke="#E8A52E" stroke-width="4"/>
      <rect x="30" y="77" width="100" height="14" rx="7" fill="#FFF7CC" opacity="0.75"/>
      <g fill="#E8B443" opacity="0.6"><circle cx="44" cy="102" r="4"/><circle cx="62" cy="110" r="3"/><circle cx="84" cy="102" r="4.5"/><circle cx="104" cy="110" r="3"/><circle cx="118" cy="98" r="3.5"/><circle cx="72" cy="94" r="2.6"/></g>
    </g>
    <g filter="url(#sh)">
      <circle cx="56" cy="54" r="22" fill="url(#bub)" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="90" cy="42" r="16" fill="url(#bub)" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="108" cy="62" r="11" fill="url(#bub)" stroke="#FFFFFF" stroke-width="3"/>
      <circle cx="80" cy="66" r="9" fill="url(#bub)" stroke="#FFFFFF" stroke-width="3"/>
      <ellipse cx="48" cy="46" rx="8" ry="5" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 48 46)"/>
      <ellipse cx="84" cy="36" rx="6" ry="3.6" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 84 36)"/>
    </g>
    `,
    `${lin('sponge', [
      [0, '#FFF4B8'],
      [0.55, '#FFD45E'],
      [1, '#FFBE3A'],
    ])}${rad('bub', [
      [0, '#FFFFFF', 0.35],
      [0.6, '#DFF6FF', 0.5],
      [1, '#9ADCF7', 0.9],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.22)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_TOWEL: SvgDef = {
  key: 'tool_towel',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="80" cy="142" rx="58" ry="10" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(7 80 80)">
      <rect x="24" y="92" width="112" height="38" rx="16" fill="url(#t1)" stroke="#58B99A" stroke-width="4"/>
      <rect x="18" y="62" width="124" height="38" rx="16" fill="url(#t2)" stroke="#7ACFB4" stroke-width="4"/>
      <rect x="28" y="32" width="104" height="38" rx="16" fill="url(#t1)" stroke="#58B99A" stroke-width="4"/>
      <g stroke="#FFFFFF" stroke-width="5" stroke-linecap="round" opacity="0.82"><path d="M44 51 H116"/><path d="M34 81 H126"/><path d="M42 111 H118"/></g>
      ${paw(80, 82, 26, '#58B99A', 'opacity="0.5"')}
    </g>
    <g fill="#8CD6F7" opacity="0.9">
      <path d="M24 34 c3 5 5 8 5 11 a5 5 0 0 1 -10 0 c0 -3 2 -6 5 -11z"/>
      <path d="M138 26 c4 6 6 10 6 14 a6 6 0 0 1 -12 0 c0 -4 2 -8 6 -14z"/>
      <circle cx="130" cy="52" r="4"/>
    </g>
    `,
    `${lin('t1', [
      [0, '#D6F8EA'],
      [1, '#7FD5B8'],
    ])}${lin('t2', [
      [0, '#FFFFFF'],
      [1, '#D6F5E8'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.22)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_DRYER: SvgDef = {
  key: 'tool_dryer',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="92" cy="146" rx="48" ry="9" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g fill="none" stroke="#7CCBEF" stroke-width="5" stroke-linecap="round">
      <path d="M28 60 C20 66 20 78 28 84"/>
      <path d="M16 52 C4 62 4 82 16 92"/>
      <path d="M36 90 C30 94 30 102 36 106" opacity="0.7"/>
    </g>
    <g filter="url(#sh)" transform="rotate(-10 88 88)">
      <path d="M36 58 L76 50 V100 L36 88 Z" fill="url(#metal)" stroke="#93A3B6" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="70" y="38" width="76" height="66" rx="30" fill="url(#body)" stroke="#8E77D4" stroke-width="4"/>
      <rect x="78" y="46" width="24" height="9" rx="4.5" fill="#FFFFFF" opacity="0.55"/>
      <circle cx="108" cy="72" r="16" fill="#FFF6FF" opacity="0.9" stroke="#8E77D4" stroke-width="3"/>
      <circle cx="108" cy="72" r="4" fill="#B7A3EF"/>
      <circle cx="108" cy="72" r="10" fill="none" stroke="#B7A3EF" stroke-width="2.5"/>
      <circle cx="132" cy="78" r="5" fill="#FF9EBC"/>
      <rect x="120" y="64" width="18" height="5" rx="2.5" fill="#FFFFFF" opacity="0.6"/>
      <path d="M108 102 H140 L148 140 C149 148 144 152 138 152 H122 C116 152 112 148 113 142 Z" fill="url(#body)" stroke="#8E77D4" stroke-width="4"/>
      <rect x="118" y="112" width="12" height="26" rx="5" fill="#FF9EBC" opacity="0.75"/>
    </g>
    `,
    `${lin('body', [
      [0, '#F2EBFF'],
      [0.55, '#D4C6F8'],
      [1, '#A992E8'],
    ])}${lin('metal', [
      [0, '#FFFFFF'],
      [1, '#CBD6E2'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.22)}${blurFilter('soft', 6)}`,
  ),
};

/* --- Новые инструменты ухода: ватный диск, кусачки для когтей, ножницы, флакон --- */

export const TOOL_COTTON: SvgDef = {
  key: 'tool_cotton',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="86" cy="140" rx="52" ry="10" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(-12 80 80)">
      <!-- палочка-зажим -->
      <rect x="96" y="92" width="52" height="10" rx="5" fill="#F7B6CC" stroke="#E07FA0" stroke-width="3" transform="rotate(38 96 92)"/>
      <!-- ватный диск -->
      <circle cx="76" cy="76" r="42" fill="url(#cotton)" stroke="#F0B6CC" stroke-width="4"/>
      <circle cx="76" cy="76" r="30" fill="#FFE9F1" opacity="0.85"/>
      <g stroke="#F7C6D7" stroke-width="2.4" stroke-linecap="round" opacity="0.8">
        <path d="M52 84 C58 92 68 96 78 96"/><path d="M86 58 C94 62 100 70 102 80"/>
      </g>
      <ellipse cx="62" cy="60" rx="14" ry="8" fill="#FFFFFF" opacity="0.9" transform="rotate(-35 62 60)"/>
      <path d="M76 68 c3 4 4.4 6.6 4.4 9 a4.4 4.4 0 0 1 -8.8 0 c0 -2.4 1.4 -5 4.4 -9z" fill="#8FD0F0" opacity="0.85"/>
    </g>
    <path d="M28 34 C29.5 44 33 47.5 43 49 C33 50.5 29.5 54 28 64 C26.5 54 23 50.5 13 49 C23 47.5 26.5 44 28 34 Z" fill="#FFF3B0"/>
    <circle cx="126" cy="34" r="5" fill="#FFFFFF" opacity="0.9"/>
    <circle cx="140" cy="52" r="3.4" fill="#FFFFFF" opacity="0.75"/>
    `,
    `${rad('cotton', [
      [0, '#FFFFFF'],
      [0.7, '#FFF1F6'],
      [1, '#FBD3E1'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.22)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_NAILS: SvgDef = {
  key: 'tool_nails',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="84" cy="140" rx="50" ry="10" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(-38 84 78)">
      <!-- верхняя и нижняя губки кусачек -->
      <path d="M56 74 L34 60 C30 57 32 52 37 53 L64 64 Z" fill="url(#metal)" stroke="#8FA0B4" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M56 82 L34 96 C30 99 32 104 37 103 L64 92 Z" fill="url(#metal)" stroke="#8FA0B4" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- корпус -->
      <rect x="58" y="60" width="44" height="36" rx="14" fill="url(#coral)" stroke="#DC5E80" stroke-width="4"/>
      <circle cx="72" cy="78" r="7" fill="#FFF3F6" stroke="#DC5E80" stroke-width="3"/>
      <circle cx="72" cy="78" r="2.6" fill="#DC5E80"/>
      <!-- пружина и ручки -->
      <path d="M100 66 C116 60 124 52 136 46" fill="none" stroke="url(#coral)" stroke-width="11" stroke-linecap="round"/>
      <path d="M100 90 C116 96 124 104 136 110" fill="none" stroke="url(#coral)" stroke-width="11" stroke-linecap="round"/>
      <path d="M104 74 C118 74 124 72 132 66" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
      <path d="M104 82 C118 82 124 84 132 90" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
    </g>
    <path d="M36 42 C37.5 51 41 54.5 50 56 C41 57.5 37.5 61 36 70 C34.5 61 31 57.5 22 56 C31 54.5 34.5 51 36 42 Z" fill="#FFF3B0"/>
    <path d="M124 22 l3 6 6 3 -6 3 -3 6 -3 -6 -6 -3 6 -3z" fill="#FFFFFF" opacity="0.9"/>
    `,
    `${lin('coral', [
      [0, '#FFC6D2'],
      [0.55, '#F68FA9'],
      [1, '#E8658A'],
    ])}${lin('metal', [
      [0, '#FFFFFF'],
      [1, '#AEBBCC'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.25)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_COMB: SvgDef = {
  key: 'tool_comb',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="80" cy="142" rx="48" ry="10" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(-28 80 80)">
      <!-- подушечка пуходёрки с мягкими зубчиками -->
      <rect x="24" y="56" width="96" height="44" rx="20" fill="url(#pad)" stroke="#C98A5E" stroke-width="4"/>
      <path d="M44 63 L44 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M53 63 L53 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M62 63 L62 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M71 63 L71 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M80 63 L80 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M89 63 L89 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M98 63 L98 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M107 63 L107 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/><path d="M116 63 L116 83" stroke="#B98D62" stroke-width="5" stroke-linecap="round"/>
      <!-- ручка -->
      <path d="M116 78 C130 74 138 66 146 58" fill="none" stroke="url(#coral)" stroke-width="13" stroke-linecap="round"/>
      <circle cx="150" cy="50" r="15" fill="url(#coral)" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="150" cy="50" r="6.5" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.75"/>
      <path d="M36 64 Q72 58 108 64" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.55"/>
    </g>
    <path d="M34 34 C35.5 44 39 47.5 49 49 C39 50.5 35.5 54 34 64 C32.5 54 29 50.5 19 49 C29 47.5 32.5 44 34 34 Z" fill="#FFF3B0"/>
    <path d="M56 104 C57 110 59.5 112.5 65.5 114 C59.5 115.5 57 118 56 124 C55 118 52.5 115.5 46.5 114 C52.5 112.5 55 110 56 104 Z" fill="#FFFFFF" opacity="0.85"/>
    <g fill="#F7B6CC"><circle cx="46" cy="80" r="3"/><circle cx="62" cy="70" r="2.4"/><circle cx="40" cy="68" r="2"/></g>
    `,
    `${lin('coral', [
      [0, '#FFC6D2'],
      [0.55, '#F68FA9'],
      [1, '#E8658A'],
    ])}${lin('pad', [
      [0, '#FFE9C9'],
      [0.6, '#F2C08A'],
      [1, '#DE9F68'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.25)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_SCISSORS: SvgDef = {
  key: 'tool_scissors',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="88" cy="140" rx="50" ry="10" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <g filter="url(#sh)" transform="rotate(-18 80 80)">
      <!-- заднее лезвие (нижняя половина ножниц), остриё слева -->
      <path d="M20 94 Q58 98 100 86 L100 74 Q58 80 22 88 Z" fill="url(#blade2)" stroke="#8194AA" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- переднее лезвие: сходится с задним в винте (92, 80) -->
      <path d="M18 66 Q58 62 100 74 L100 86 Q58 80 20 72 Z" fill="url(#blade)" stroke="#8FA0B4" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M26 71 Q58 68 90 77" stroke="#FFFFFF" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.75"/>
      <!-- винт-ось -->
      <circle cx="92" cy="80" r="5.2" fill="#8E7A6A" stroke="#FFFFFF" stroke-width="1.8"/>
      <circle cx="92" cy="80" r="1.8" fill="#5B4A40"/>
      <!-- ручки-кольца на другой стороне от лезвий -->
      <path d="M98 76 C110 73 118 65 126 59" fill="none" stroke="url(#coral)" stroke-width="10" stroke-linecap="round"/>
      <circle cx="133" cy="52" r="13" fill="none" stroke="url(#coral)" stroke-width="10"/>
      <path d="M126 43 C132 39 140 40 143 46" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.6"/>
      <path d="M98 84 C110 87 118 95 126 101" fill="none" stroke="url(#coral)" stroke-width="10" stroke-linecap="round"/>
      <circle cx="133" cy="108" r="13" fill="none" stroke="url(#coral)" stroke-width="10"/>
      <path d="M126 117 C132 121 140 120 143 114" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.45"/>
    </g>
    <path d="M34 36 C35.5 46 39 49.5 49 51 C39 52.5 35.5 56 34 66 C32.5 56 29 52.5 19 51 C29 49.5 32.5 46 34 36 Z" fill="#FFF3B0"/>
    <path d="M52 98 C53 104 55.5 106.5 61.5 108 C55.5 109.5 53 112 52 118 C51 112 48.5 109.5 42.5 108 C48.5 106.5 51 104 52 98 Z" fill="#FFFFFF" opacity="0.85"/>
    <g fill="#F7B6CC"><circle cx="44" cy="78" r="3.2"/><circle cx="58" cy="64" r="2.4"/><circle cx="40" cy="64" r="2"/></g>
    `,
    `${lin('coral', [
      [0, '#FFC6D2'],
      [0.55, '#F68FA9'],
      [1, '#E8658A'],
    ])}${lin('blade', [
      [0, '#FFFFFF'],
      [0.6, '#E6EEF6'],
      [1, '#B9C7D8'],
    ])}${lin('blade2', [
      [0, '#E3EBF3'],
      [0.6, '#C6D2E0'],
      [1, '#9DAEC2'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.25)}${blurFilter('soft', 6)}`,
  ),
};

export const TOOL_CARE: SvgDef = {
  key: 'tool_care',
  w: 160,
  h: 160,
  svg: svgDoc(
    160,
    160,
    `
    <ellipse cx="92" cy="144" rx="46" ry="9" fill="#5A3A4A" opacity="0.15" filter="url(#soft)"/>
    <!-- облачко спрея у носика (рабочая точка — носик у (66,76)) -->
    <g fill="none" stroke="#8FDCC4" stroke-width="5" stroke-linecap="round">
      <path d="M40 66 C32 62 28 56 26 48" opacity="0.9"/>
      <path d="M38 78 C28 78 22 76 14 70" opacity="0.75"/>
      <path d="M42 90 C34 94 28 98 24 106" opacity="0.65"/>
    </g>
    <g fill="#B4EED9" opacity="0.9">
      <circle cx="24" cy="40" r="4.4"/><circle cx="12" cy="62" r="3.4"/><circle cx="20" cy="112" r="4"/><circle cx="34" cy="122" r="2.6"/>
    </g>
    <g filter="url(#sh)" transform="rotate(8 96 96)">
      <!-- дозатор -->
      <path d="M68 70 H92 V84 H68 C62 84 58 80 58 76 C58 72 62 70 68 70 Z" fill="url(#cap)" stroke="#4BAF8A" stroke-width="3.5" stroke-linejoin="round"/>
      <rect x="86" y="58" width="22" height="30" rx="7" fill="url(#cap)" stroke="#4BAF8A" stroke-width="3.5"/>
      <!-- флакон -->
      <rect x="82" y="84" width="62" height="58" rx="20" fill="url(#bottle)" stroke="#4BAF8A" stroke-width="4"/>
      <rect x="92" y="94" width="12" height="32" rx="6" fill="#FFFFFF" opacity="0.5"/>
      <ellipse cx="116" cy="112" rx="16" ry="18" fill="#FFFFFF" opacity="0.85"/>
      <path d="M116 100 c6 8 9 13 9 18 a9 9 0 0 1 -18 0 c0 -5 3 -10 9 -18z" fill="#6FC9A8"/>
      <path d="M116 112 c3 3 4 5 4 8" stroke="#FFFFFF" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="0.8"/>
    </g>
    <path d="M118 42 C119.5 51 123 54.5 132 56 C123 57.5 119.5 61 118 70 C116.5 61 113 57.5 104 56 C113 54.5 116.5 51 118 42 Z" fill="#FFF3B0"/>
    `,
    `${lin('bottle', [
      [0, '#E6FAF3'],
      [0.5, '#A9E8D2'],
      [1, '#6FC9A8'],
    ])}${lin('cap', [
      [0, '#FFFFFF'],
      [1, '#CDEBE1'],
    ])}${dropShadow('sh', 4, 5, '#7a4a4a', 0.22)}${blurFilter('soft', 6)}`,
  ),
};

/* ============================ Помощница-грумер Таня ============================ */

export const STAFF: SvgDef = {
  key: 'staff',
  w: 260,
  h: 420,
  svg: svgDoc(
    260,
    420,
    `
    <ellipse cx="130" cy="406" rx="88" ry="13" fill="#5A3A4A" opacity="0.2" filter="url(#soft)"/>
    <!-- ноги и туфельки -->
    <rect x="98" y="330" width="24" height="62" rx="10" fill="#FFF3E6" stroke="#E2B79E" stroke-width="3"/>
    <rect x="138" y="330" width="24" height="62" rx="10" fill="#FFF3E6" stroke="#E2B79E" stroke-width="3"/>
    <path d="M90 384 H130 C134 384 136 388 136 396 V398 H86 V392 C86 388 88 384 90 384 Z" fill="url(#shoes)" stroke="#D95A84" stroke-width="3"/>
    <path d="M170 384 H130 C126 384 124 388 124 396 V398 H174 V392 C174 388 172 384 170 384 Z" fill="url(#shoes)" stroke="#D95A84" stroke-width="3"/>
    <!-- платье -->
    <path d="M92 190 C72 220 58 290 54 352 C80 366 180 366 206 352 C202 290 188 220 168 190 Z" fill="url(#dress)" stroke="#E2B79E" stroke-width="3.5"/>
    <!-- фартук -->
    <path d="M104 214 C96 250 92 300 92 346 C114 356 146 356 168 346 C168 300 164 250 156 214 Z" fill="url(#apron)" stroke="#58B99A" stroke-width="3.5"/>
    <path d="M100 230 C90 244 86 256 86 264 M160 230 C170 244 174 256 174 264" stroke="#58B99A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="108" y="292" width="40" height="32" rx="9" fill="#FFFFFF" opacity="0.55" stroke="#58B99A" stroke-width="2.5"/>
    ${paw(128, 306, 22, '#58B99A', 'opacity="0.7"')}
    <path d="M112 268 H148" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
    <!-- правая рука: машет -->
    <path d="M168 200 C194 194 212 168 214 134" stroke="url(#dress)" stroke-width="28" fill="none" stroke-linecap="round"/>
    <path d="M168 200 C194 194 212 168 214 134" stroke="#E2B79E" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.0"/>
    <circle cx="214" cy="126" r="15" fill="url(#skin)" stroke="#E2A684" stroke-width="3"/>
    <path d="M204 120 C204 112 210 110 214 110 M214 110 C220 110 224 114 224 120 M214 110 V122" stroke="#E2A684" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <!-- левая рука с полотенцем -->
    <path d="M92 200 C70 216 56 240 52 262" stroke="url(#dress)" stroke-width="28" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="268" r="15" fill="url(#skin)" stroke="#E2A684" stroke-width="3"/>
    <g transform="rotate(-14 44 290)">
      <rect x="14" y="272" width="62" height="26" rx="11" fill="url(#towel)" stroke="#58B99A" stroke-width="3"/>
      <path d="M24 285 H66" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>
    </g>
    <!-- бант на шее -->
    <rect x="112" y="180" width="36" height="12" rx="6" fill="#FFFFFF" stroke="#E2B79E" stroke-width="2.5"/>
    <path d="M130 188 L108 178 V200 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M130 188 L152 178 V200 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="130" cy="188" r="6" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
    <!-- голова -->
    <circle cx="130" cy="126" r="48" fill="url(#skin)" stroke="#E2A684" stroke-width="3.5"/>
    <path d="M82 128 C78 82 108 64 134 66 C172 68 188 96 178 132 C170 104 150 94 130 96 C108 98 92 110 82 128 Z" fill="url(#hair)" stroke="#6B4630" stroke-width="2.5"/>
    <circle cx="130" cy="70" r="23" fill="url(#hair)" stroke="#6B4630" stroke-width="2.5"/>
    <path d="M104 80 L88 68 V92 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M156 80 L172 68 V92 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="130" cy="80" r="6.5" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
    <path d="M100 96 C108 86 122 82 134 84" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.25" stroke-linecap="round"/>
    <!-- лицо -->
    <g fill="#5B3A28"><ellipse cx="111" cy="128" rx="5.6" ry="7"/><ellipse cx="149" cy="128" rx="5.6" ry="7"/></g>
    <g fill="#FFFFFF"><circle cx="109" cy="125" r="2.2"/><circle cx="147" cy="125" r="2.2"/></g>
    <g stroke="#6B4630" stroke-width="3" fill="none" stroke-linecap="round"><path d="M102 114 C106 110 114 110 118 113"/><path d="M142 113 C146 110 154 110 158 114"/></g>
    <g stroke="#5B3A28" stroke-width="2.4" stroke-linecap="round"><path d="M102 127 l-5 -3 M104 131 l-5 1 M158 127 l5 -3 M156 131 l5 1"/></g>
    <ellipse cx="98" cy="143" rx="8" ry="4.6" fill="#FF9BB5" opacity="0.55"/>
    <ellipse cx="162" cy="143" rx="8" ry="4.6" fill="#FF9BB5" opacity="0.55"/>
    <path d="M119 144 C125 153 137 153 143 144" stroke="#C96A6A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M130 136 C128 139 128 141 130 142 C132 141 132 139 130 136 Z" fill="#F0A684"/>
    `,
    `${rad('skin', [
      [0, '#FFECDD'],
      [1, '#F6C2A0'],
    ])}${lin('hair', [
      [0, '#B88462'],
      [1, '#7C5338'],
    ])}${lin('dress', [
      [0, '#FFFBF5'],
      [1, '#FFE3D2'],
    ])}${lin('apron', [
      [0, '#D6F8EA'],
      [1, '#7FD5B8'],
    ])}${lin('shoes', [
      [0, '#F9A3BD'],
      [1, '#E26A90'],
    ])}${lin('towel', [
      [0, '#FFFFFF'],
      [1, '#BDEFDD'],
    ])}${blurFilter('soft', 7)}`,
  ),
};

/* ============================ Мастер Лиза (стилист-парикмахер) ============================ */

export const STAFF_LIZA: SvgDef = {
  key: 'staff_liza',
  w: 260,
  h: 420,
  svg: svgDoc(
    260,
    420,
    `
    <ellipse cx="130" cy="406" rx="88" ry="13" fill="#5A3A4A" opacity="0.2" filter="url(#soft)"/>
    <!-- ноги и туфельки -->
    <rect x="98" y="330" width="24" height="62" rx="10" fill="#FFF3E6" stroke="#E2B79E" stroke-width="3"/>
    <rect x="138" y="330" width="24" height="62" rx="10" fill="#FFF3E6" stroke="#E2B79E" stroke-width="3"/>
    <path d="M90 384 H130 C134 384 136 388 136 396 V398 H86 V392 C86 388 88 384 90 384 Z" fill="url(#shoesL)" stroke="#D95A84" stroke-width="3"/>
    <path d="M170 384 H130 C126 384 124 388 124 396 V398 H174 V392 C174 388 172 384 170 384 Z" fill="url(#shoesL)" stroke="#D95A84" stroke-width="3"/>
    <!-- платье -->
    <path d="M92 190 C72 220 58 290 54 352 C80 366 180 366 206 352 C202 290 188 220 168 190 Z" fill="url(#dressL)" stroke="#E2B79E" stroke-width="3.5"/>
    <!-- розовый фартук -->
    <path d="M104 214 C96 250 92 300 92 346 C114 356 146 356 168 346 C168 300 164 250 156 214 Z" fill="url(#apronL)" stroke="#D95A84" stroke-width="3.5"/>
    <path d="M100 230 C90 244 86 256 86 264 M160 230 C170 244 174 256 174 264" stroke="#D95A84" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="108" y="292" width="40" height="32" rx="9" fill="#FFFFFF" opacity="0.6" stroke="#D95A84" stroke-width="2.5"/>
    <!-- ножнички на кармане -->
    <g stroke="#D95A84" stroke-width="2.6" fill="none" stroke-linecap="round">
      <path d="M121 302 L139 314 M139 302 L121 314"/>
      <circle cx="120" cy="299" r="3.6" fill="#FFFFFF"/><circle cx="140" cy="299" r="3.6" fill="#FFFFFF"/>
    </g>
    <path d="M112 268 H148" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
    <!-- правая рука с ножницами (приподнята) -->
    <path d="M168 200 C196 192 214 164 212 132" stroke="url(#dressL)" stroke-width="28" fill="none" stroke-linecap="round"/>
    <circle cx="211" cy="124" r="15" fill="url(#skinL)" stroke="#E2A684" stroke-width="3"/>
    <g transform="rotate(-26 216 116)">
      <path d="M194 94 L238 128" stroke="#C9D3DE" stroke-width="7" stroke-linecap="round"/>
      <path d="M238 94 L194 128" stroke="#E9EFF4" stroke-width="7" stroke-linecap="round"/>
      <circle cx="234" cy="138" r="8" fill="none" stroke="#E58AA8" stroke-width="5"/>
      <circle cx="198" cy="138" r="8" fill="none" stroke="#E58AA8" stroke-width="5"/>
    </g>
    <!-- левая рука с расчёской -->
    <path d="M92 200 C70 216 56 240 52 262" stroke="url(#dressL)" stroke-width="28" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="268" r="15" fill="url(#skinL)" stroke="#E2A684" stroke-width="3"/>
    <g transform="rotate(-18 44 292)">
      <rect x="14" y="276" width="60" height="20" rx="8" fill="url(#combL)" stroke="#D95A84" stroke-width="3"/>
      <path d="M24 296 V306 M35 296 V306 M46 296 V306 M57 296 V306 M66 296 V306" stroke="#D95A84" stroke-width="3" stroke-linecap="round"/>
    </g>
    <!-- бант на шее -->
    <rect x="112" y="180" width="36" height="12" rx="6" fill="#FFFFFF" stroke="#E2B79E" stroke-width="2.5"/>
    <path d="M130 188 L108 178 V200 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M130 188 L152 178 V200 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="130" cy="188" r="6" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
    <!-- голова -->
    <circle cx="130" cy="126" r="48" fill="url(#skinL)" stroke="#E2A684" stroke-width="3.5"/>
    <!-- волосы: каштановые с хвостиком и розовым ободком -->
    <path d="M82 128 C78 82 108 64 134 66 C172 68 188 96 178 132 C170 104 150 94 130 96 C108 98 92 110 82 128 Z" fill="url(#hairL)" stroke="#7C463C" stroke-width="2.5"/>
    <path d="M172 94 C196 98 208 120 202 150 C196 172 182 180 170 176 C180 158 180 132 166 114 Z" fill="url(#hairL)" stroke="#7C463C" stroke-width="2.5"/>
    <circle cx="173" cy="99" r="7" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
    <path d="M84 116 C92 76 126 60 156 68" stroke="#E58AA8" stroke-width="6.5" fill="none" stroke-linecap="round"/>
    <path d="M156 68 L170 58 V82 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M156 70 L142 60 V84 Z" fill="#FF9EBC" stroke="#E06A8E" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="156" cy="71" r="5" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
    <path d="M100 96 C108 86 122 82 134 84" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.25" stroke-linecap="round"/>
    <!-- лицо -->
    <g fill="#5B3A28"><ellipse cx="111" cy="128" rx="5.6" ry="7"/><ellipse cx="149" cy="128" rx="5.6" ry="7"/></g>
    <g fill="#FFFFFF"><circle cx="109" cy="125" r="2.2"/><circle cx="147" cy="125" r="2.2"/></g>
    <g stroke="#7C463C" stroke-width="3" fill="none" stroke-linecap="round"><path d="M102 114 C106 110 114 110 118 113"/><path d="M142 113 C146 110 154 110 158 114"/></g>
    <g stroke="#5B3A28" stroke-width="2.4" stroke-linecap="round"><path d="M102 127 l-5 -3 M104 131 l-5 1 M158 127 l5 -3 M156 131 l5 1"/></g>
    <ellipse cx="98" cy="143" rx="8" ry="4.6" fill="#FF9BB5" opacity="0.55"/>
    <ellipse cx="162" cy="143" rx="8" ry="4.6" fill="#FF9BB5" opacity="0.55"/>
    <path d="M119 144 C125 153 137 153 143 144" stroke="#C96A6A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M130 136 C128 139 128 141 130 142 C132 141 132 139 130 136 Z" fill="#F0A684"/>
    `,
    `${rad('skinL', [
      [0, '#FFECDD'],
      [1, '#F6C2A0'],
    ])}${lin('hairL', [
      [0, '#E8A58E'],
      [1, '#B4685A'],
    ])}${lin('dressL', [
      [0, '#FFFBF8'],
      [1, '#FFE8EC'],
    ])}${lin('apronL', [
      [0, '#FFD9E6'],
      [1, '#F29DBA'],
    ])}${lin('shoesL', [
      [0, '#FFB3C8'],
      [1, '#E4708F'],
    ])}${lin('combL', [
      [0, '#FFE3EC'],
      [1, '#F7A9C0'],
    ])}${blurFilter('soft', 7)}`,
  ),
};

/* ============================ Грумер Макс (стрижка и уход) ============================ */

export const STAFF_MAX: SvgDef = {
  key: 'staff_max',
  w: 260,
  h: 420,
  svg: svgDoc(
    260,
    420,
    `
    <ellipse cx="130" cy="406" rx="88" ry="13" fill="#5A3A4A" opacity="0.2" filter="url(#soft)"/>
    <!-- брюки и кроссовки -->
    <rect x="96" y="312" width="30" height="80" rx="12" fill="url(#pantsM)" stroke="#4E86B8" stroke-width="3"/>
    <rect x="134" y="312" width="30" height="80" rx="12" fill="url(#pantsM)" stroke="#4E86B8" stroke-width="3"/>
    <path d="M88 384 H132 C136 384 138 388 138 396 V398 H84 V390 C84 386 86 384 88 384 Z" fill="url(#shoesM)" stroke="#3F78AA" stroke-width="3"/>
    <path d="M172 384 H128 C124 384 122 388 122 396 V398 H176 V390 C176 386 174 384 172 384 Z" fill="url(#shoesM)" stroke="#3F78AA" stroke-width="3"/>
    <path d="M94 393 H128 M132 393 H166" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.75"/>
    <!-- туника-рубашка -->
    <path d="M92 190 C74 222 62 282 58 338 C84 350 176 350 202 338 C198 282 186 222 168 190 Z" fill="url(#shirtM)" stroke="#7FA9CF" stroke-width="3.5"/>
    <!-- синий фартук с лямками -->
    <path d="M106 214 L104 192 M154 214 L156 192" stroke="#4E86B8" stroke-width="5" stroke-linecap="round"/>
    <path d="M106 212 C100 250 96 294 96 334 C118 344 142 344 164 334 C164 294 160 250 154 212 Z" fill="url(#apronM)" stroke="#4E86B8" stroke-width="3.5"/>
    <rect x="108" y="292" width="44" height="32" rx="9" fill="#FFFFFF" opacity="0.55" stroke="#4E86B8" stroke-width="2.5"/>
    ${paw(130, 306, 22, '#4E86B8', 'opacity="0.75"')}
    <path d="M112 268 H148" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="0.7"/>
    <!-- правая рука с машинкой для стрижки -->
    <path d="M168 200 C196 194 212 168 212 138" stroke="url(#shirtM)" stroke-width="28" fill="none" stroke-linecap="round"/>
    <circle cx="211" cy="130" r="15" fill="url(#skinM)" stroke="#E2A684" stroke-width="3"/>
    <g transform="rotate(-22 216 126)">
      <rect x="196" y="112" width="48" height="24" rx="10" fill="url(#clipM)" stroke="#3F78AA" stroke-width="3"/>
      <rect x="201" y="117" width="17" height="12" rx="5" fill="#FFFFFF" opacity="0.75"/>
      <path d="M246 116 H256 M246 124 H256 M246 132 H256" stroke="#9FB4C6" stroke-width="4" stroke-linecap="round"/>
      <rect x="204" y="134" width="18" height="20" rx="6" fill="#8FC4EE" stroke="#3F78AA" stroke-width="3"/>
    </g>
    <!-- левая рука с полотенцем -->
    <path d="M92 200 C70 216 56 240 52 262" stroke="url(#shirtM)" stroke-width="28" fill="none" stroke-linecap="round"/>
    <circle cx="50" cy="268" r="15" fill="url(#skinM)" stroke="#E2A684" stroke-width="3"/>
    <g transform="rotate(-14 44 290)">
      <rect x="14" y="272" width="62" height="26" rx="11" fill="url(#towelM)" stroke="#4E86B8" stroke-width="3"/>
      <path d="M24 285 H66" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.85"/>
    </g>
    <!-- синий бантик-бабочка у шеи -->
    <rect x="112" y="180" width="36" height="12" rx="6" fill="#FFFFFF" stroke="#7FA9CF" stroke-width="2.5"/>
    <path d="M130 188 L108 178 V200 Z" fill="#8FC4EE" stroke="#4E86B8" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M130 188 L152 178 V200 Z" fill="#8FC4EE" stroke="#4E86B8" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="130" cy="188" r="6" fill="#FFD35C" stroke="#E0A02A" stroke-width="2.5"/>
    <!-- голова -->
    <circle cx="130" cy="126" r="48" fill="url(#skinM)" stroke="#E2A684" stroke-width="3.5"/>
    <!-- короткие тёмные волосы с чубчиком -->
    <path d="M82 126 C78 84 106 62 134 64 C172 66 190 96 178 132 C170 104 150 92 130 94 C108 96 92 108 82 126 Z" fill="url(#hairM)" stroke="#4E3B2E" stroke-width="2.5"/>
    <path d="M110 68 C122 50 148 50 160 64 C146 58 126 60 110 68 Z" fill="url(#hairM)" stroke="#4E3B2E" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M102 94 C110 84 122 80 134 82" stroke="#FFFFFF" stroke-width="4" fill="none" opacity="0.22" stroke-linecap="round"/>
    <!-- лицо -->
    <g fill="#5B3A28"><ellipse cx="111" cy="128" rx="5.6" ry="7"/><ellipse cx="149" cy="128" rx="5.6" ry="7"/></g>
    <g fill="#FFFFFF"><circle cx="109" cy="125" r="2.2"/><circle cx="147" cy="125" r="2.2"/></g>
    <g stroke="#4E3B2E" stroke-width="3.4" fill="none" stroke-linecap="round"><path d="M101 113 C106 109 114 109 119 112"/><path d="M141 112 C146 109 154 109 159 113"/></g>
    <ellipse cx="98" cy="143" rx="8" ry="4.6" fill="#FF9BB5" opacity="0.5"/>
    <ellipse cx="162" cy="143" rx="8" ry="4.6" fill="#FF9BB5" opacity="0.5"/>
    <path d="M119 144 C125 153 137 153 143 144" stroke="#C96A6A" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M130 136 C128 139 128 141 130 142 C132 141 132 139 130 136 Z" fill="#F0A684"/>
    `,
    `${rad('skinM', [
      [0, '#FFECDD'],
      [1, '#F6C2A0'],
    ])}${lin('hairM', [
      [0, '#8E6E56'],
      [1, '#5A4638'],
    ])}${lin('shirtM', [
      [0, '#FFFFFF'],
      [1, '#E4F1FC'],
    ])}${lin('apronM', [
      [0, '#A9D6F6'],
      [1, '#6FA8D8'],
    ])}${lin('pantsM', [
      [0, '#C9DFF4'],
      [1, '#8EB9DF'],
    ])}${lin('shoesM', [
      [0, '#8FC4EE'],
      [1, '#4E86B8'],
    ])}${lin('clipM', [
      [0, '#BFE3FF'],
      [1, '#6FA8D8'],
    ])}${lin('towelM', [
      [0, '#FFFFFF'],
      [1, '#BFE0FA'],
    ])}${blurFilter('soft', 7)}`,
  ),
};

/* ============================ Логотип и подсказки ============================ */

export const LOGO: SvgDef = {
  key: 'logo',
  w: 820,
  h: 330,
  svg: svgDoc(
    820,
    330,
    `
    <!-- искорки -->
    <g fill="#FFE08A" filter="url(#glow)">
      <path d="M120 60 C122 74 127 79 141 81 C127 83 122 88 120 102 C118 88 113 83 99 81 C113 79 118 74 120 60 Z"/>
      <path d="M704 40 C705.6 50 709 53.4 719 55 C709 56.6 705.6 60 704 70 C702.4 60 699 56.6 689 55 C699 53.4 702.4 50 704 40 Z"/>
      <circle cx="168" cy="126" r="4"/><circle cx="662" cy="108" r="3.4"/><circle cx="742" cy="86" r="2.6"/>
    </g>
    <!-- эмблема: аккуратный фестончатый медальон с лапкой (без бантов и лент) -->
    ${(() => {
      const cx = 410;
      const cy = 50;
      let scallops = '';
      const N = 24;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        scallops += `<circle cx="${(cx + Math.cos(a) * 50).toFixed(1)}" cy="${(cy + Math.sin(a) * 50).toFixed(1)}" r="8.4" fill="#FFC4D7"/>`;
      }
      return `<g filter="url(#sh)">
        ${scallops}
        <circle cx="${cx}" cy="${cy}" r="51" fill="#FFFFFF" opacity="0.97"/>
        <circle cx="${cx}" cy="${cy}" r="44.5" fill="url(#emb)"/>
        <circle cx="${cx}" cy="${cy}" r="37.5" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity="0.7"/>
        <ellipse cx="${cx - 18}" cy="${cy - 26}" rx="16" ry="7" fill="#FFFFFF" opacity="0.28" transform="rotate(-32 ${cx - 18} ${cy - 26})"/>
        ${paw(cx, cy + 3, 48, '#FFFFFF')}
        <path d="M ${cx - 62} ${cy - 34} l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" fill="#FFE08A"/>
        <path d="M ${cx + 60} ${cy + 22} l2.2 6 6 2.2 -6 2.2 -2.2 6 -2.2 -6 -6 -2.2 6 -2.2 z" fill="#FFE08A" opacity="0.9"/>
      </g>`;
    })()}
    <!-- заголовок -->
    <!-- лента -->
    <g filter="url(#sh)">
      <path d="M70 240 L34 226 V286 L70 272 Z" fill="#E0698F"/>
      <path d="M750 240 L786 226 V286 L750 272 Z" fill="#E0698F"/>
      <rect x="62" y="224" width="696" height="64" rx="32" fill="url(#ribbon)" stroke="#D95A84" stroke-width="4"/>
      <rect x="86" y="232" width="648" height="12" rx="6" fill="#FFFFFF" opacity="0.28"/><!-- заголовок и подпись рисуются в MenuScene шрифтом Nunito -->
      ${heart(108, 256, 22, '#FFFFFF', 'opacity="0.9"')}
      ${heart(712, 256, 22, '#FFFFFF', 'opacity="0.9"')}
    </g>
    `,
    `${lin('title', [
      [0, '#FF9FBE'],
      [0.5, '#F2709B'],
      [1, '#E8608B'],
    ])}${lin('ribbon', [
      [0, '#FFB8CD'],
      [1, '#EE7EA2'],
    ])}${rad('emb', [
      [0, '#FFD3E0'],
      [1, '#EE7EA2'],
    ])}${lin('bow', [
      [0, '#FFC6D6'],
      [1, '#F48FB1'],
    ])}${dropShadow('sh', 5, 6, '#8a4b6a', 0.28)}${dropShadow('tsh', 5, 0, '#C9547E', 0.55)}${blurFilter('glow', 3)}`,
  ),
};

export const CALM_BUBBLE: SvgDef = {
  key: 'calm_bubble',
  w: 128,
  h: 128,
  svg: svgDoc(
    128,
    128,
    `
    <circle cx="64" cy="64" r="63" fill="url(#glow)"/>
    <circle cx="64" cy="64" r="47" fill="url(#glass)" stroke="#FFFFFF" stroke-width="5.5"/>
    <circle cx="64" cy="64" r="39" fill="none" stroke="#FFFFFF" stroke-width="2.5" opacity="0.7"/>
    ${heart(64, 63, 50, 'url(#hg)', 'stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round"')}
    <ellipse cx="46" cy="42" rx="11" ry="6.5" fill="#FFFFFF" opacity="0.85" transform="rotate(-35 46 42)"/>
    <path d="M100 28 C101.4 36 104.4 39 112 40.4 C104.4 41.8 101.4 44.8 100 53 C98.6 44.8 95.6 41.8 88 40.4 C95.6 39 98.6 36 100 28 Z" fill="#FFF3B0"/>
    <path d="M24 88 C25 93 27 95 32 96 C27 97 25 99 24 104 C23 99 21 97 16 96 C21 95 23 93 24 88 Z" fill="#FFFFFF" opacity="0.9"/>
    `,
    `${rad('glow', [
      [0, '#FFD3E2', 0.85],
      [0.6, '#FFC2D8', 0.45],
      [1, '#FFC2D8', 0],
    ])}${rad('glass', [
      [0, '#FFFFFF', 0.96],
      [0.55, '#FFE6EE', 0.86],
      [1, '#F7A9C0', 0.96],
    ])}${lin('hg', [
      [0, '#FFC6D8'],
      [1, '#EE5F8C'],
    ])}`,
  ),
};

export const HAND_HINT: SvgDef = {
  key: 'hand_hint',
  w: 96,
  h: 96,
  svg: svgDoc(
    96,
    96,
    `
    <g opacity="0.55" fill="none" stroke="#FFFFFF" stroke-width="4">
      <circle cx="40" cy="40" r="30"/><circle cx="40" cy="40" r="38" opacity="0.5"/>
    </g>
    <g filter="url(#sh)" transform="rotate(-18 48 48)">
      <rect x="38" y="10" width="17" height="44" rx="8.5" fill="#FFFFFF" stroke="#C99B85" stroke-width="3.5"/>
      <path d="M38 38 H70 C76 38 80 42 80 48 V62 C80 76 70 86 56 86 H48 C40 86 34 82 30 74 L22 58 C20 54 22 50 26 49 C30 48 33 50 35 54 L38 60 Z" fill="#FFFFFF" stroke="#C99B85" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M55 46 V60 M66 46 V60" stroke="#C99B85" stroke-width="3" stroke-linecap="round"/>
      <rect x="38" y="76" width="42" height="14" rx="6" fill="#FFC2D4" stroke="#E88AA6" stroke-width="3"/>
    </g>
    `,
    `${dropShadow('sh', 4, 5, '#7a4a4a', 0.3)}`,
  ),
};

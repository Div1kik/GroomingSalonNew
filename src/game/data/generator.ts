/**
 * Процедурная генерация клиентов: порода + окрас + имя + характер + уход.
 *
 * Каждый клиент детерминированно собирается из сида (дня и слота):
 *  - породы обычных питомцев (коты и собаки, короткая и длинная шерсть) и экзотика
 *    (енот, агама, морская свинка, кролик, ёжик);
 *  - окрас — палитра шерсти, глаз и ошейника + узор (полоски, «смокинг», носочки,
 *    пятна, колор-поинт), адекватный породе;
 *  - характер — 1–2 триггера с весами от породы (мейн-куны и пудели любят воду,
 *    шпицы и персы боятся фена, сиамы нетерпеливы и т. д.);
 *  - награда, эталонное время, уходовое средство и отзывы — по шаблонам.
 *
 * Формат id: `c<seed36>` — обычный клиент, `x<seed36>` — эксклюзивный (экзотика).
 */
import type { CoatPattern, PetArchetype, PetCoat, PetDef, PetId, TriggerId } from '../types';
import { seededRandom } from './quests';
import { i18n, lc } from '../i18n';

/* ============================ Имена ============================ */

type NamePair = [name: string, gen: string];

const CAT_NAMES: NamePair[] = [
  [i18n('Мила'), i18n('Милы')],
  [i18n('Плюша'), i18n('Плюши')],
  [i18n('Персик'), i18n('Персика')],
  [i18n('Соня'), i18n('Сони')],
  [i18n('Клякса'), i18n('Кляксы')],
  [i18n('Мотя'), i18n('Моти')],
  [i18n('Бусинка'), i18n('Бусинки')],
  [i18n('Ляля'), i18n('Ляли')],
  [i18n('Нюша'), i18n('Нюши')],
  [i18n('Тигра'), i18n('Тигры')],
  [i18n('Клёпа'), i18n('Клёпы')],
  [i18n('Муся'), i18n('Муси')],
  [i18n('Симба'), i18n('Симбы')],
  [i18n('Боня'), i18n('Бони')],
  [i18n('Тоффи'), i18n('Тоффи')],
  [i18n('Маркиза'), i18n('Маркизы')],
  [i18n('Фрося'), i18n('Фроси')],
  [i18n('Лапка'), i18n('Лапки')],
];

const DOG_NAMES: NamePair[] = [
  [i18n('Марсик'), i18n('Марсика')],
  [i18n('Рыжик'), i18n('Рыжика')],
  [i18n('Филя'), i18n('Фили')],
  [i18n('Тайсон'), i18n('Тайсона')],
  [i18n('Джек'), i18n('Джека')],
  [i18n('Лаки'), i18n('Лаки')],
  [i18n('Оскар'), i18n('Оскара')],
  [i18n('Тоша'), i18n('Тоши')],
  [i18n('Шустрик'), i18n('Шустрика')],
  [i18n('Пушок'), i18n('Пушка')],
  [i18n('Герда'), i18n('Герды')],
  [i18n('Рокси'), i18n('Рокси')],
  [i18n('Зефир'), i18n('Зефира')],
  [i18n('Кексик'), i18n('Кексика')],
  [i18n('Грей'), i18n('Грея')],
  [i18n('Уголёк'), i18n('Уголька')],
  [i18n('Рекс'), i18n('Рекса')],
  [i18n('Бим'), i18n('Бима')],
  [i18n('Лада'), i18n('Лады')],
  [i18n('Тобик'), i18n('Тобика')],
];

const EXOTIC_NAMES: NamePair[] = [
  [i18n('Фунтик'), i18n('Фунтика')],
  [i18n('Колючка'), i18n('Колючки')],
  [i18n('Сёма'), i18n('Сёмы')],
  [i18n('Пуся'), i18n('Пуси')],
  [i18n('Искра'), i18n('Искры')],
  [i18n('Мох'), i18n('Моха')],
  [i18n('Уголёк'), i18n('Уголька')],
  [i18n('Лиза'), i18n('Лизы')],
  [i18n('Тыковка'), i18n('Тыковки')],
  [i18n('Спарк'), i18n('Спарка')],
  [i18n('Шуршун'), i18n('Шуршуна')],
  [i18n('Кнопа'), i18n('Кнопы')],
];

/* ============================ Палитры окрасов ============================ */

interface PaletteDef {
  /** Описание окраса для карточки и отзывов. */
  desc: string;
  fur: [string, string, string];
  belly: [string, string];
  pom: [string, string];
  iris: [string, string];
  accent?: [string, string];
  stripe?: [string, string];
  pattern?: CoatPattern;
}

const WHITE_BELLY: [string, string] = ['#FFFFFF', '#FFF3E6'];

const PALETTES: Record<string, PaletteDef> = {
  /* --- коты --- */
  c_grey: {
    desc: i18n('плюшевый серо-голубой'),
    fur: ['#E6EAF0', '#B9C3D0', '#8A97A9'],
    belly: ['#F4F6FA', '#DDE3EC'],
    pom: ['#E6EAF0', '#B9C3D0'],
    iris: ['#FFD98A', '#D98E22'],
  },
  c_blue: {
    desc: i18n('дымчато-голубой'),
    fur: ['#DCE6F2', '#A9BDD6', '#7C93B2'],
    belly: ['#EFF4FA', '#CFDCEC'],
    pom: ['#DCE6F2', '#A9BDD6'],
    iris: ['#B8F07A', '#4C9B3C'],
  },
  c_cream: {
    desc: i18n('кремовый'),
    fur: ['#FFF8EC', '#F7E7CC', '#E7CFAB'],
    belly: WHITE_BELLY,
    pom: ['#FFF8EC', '#F3E2C8'],
    iris: ['#FFD98A', '#D98E22'],
  },
  c_choco: {
    desc: i18n('шоколадный'),
    fur: ['#D3A47C', '#A97650', '#7E5234'],
    belly: ['#F3DECA', '#DDB79A'],
    pom: ['#D3A47C', '#A97650'],
    iris: ['#FFD98A', '#C77A1A'],
  },
  c_lilac: {
    desc: i18n('сиреневый'),
    fur: ['#EFE8F7', '#D3C6E8', '#AC9CCB'],
    belly: ['#FAF6FF', '#E6DCF5'],
    pom: ['#EFE8F7', '#D3C6E8'],
    iris: ['#FFD98A', '#D98E22'],
  },
  c_white: {
    desc: i18n('белоснежный'),
    fur: ['#FFFFFF', '#F8F2EB', '#E6DACD'],
    belly: WHITE_BELLY,
    pom: ['#FFFFFF', '#F3E8DA'],
    iris: ['#A9E4FF', '#3F8FE0'],
  },
  c_black: {
    desc: i18n('чёрный с блеском'),
    fur: ['#6A6474', '#45404E', '#2A2632'],
    belly: ['#7C7684', '#4C4754'],
    pom: ['#6A6474', '#45404E'],
    iris: ['#FFD37A', '#E08A1E'],
  },
  c_red: {
    desc: i18n('рыжий'),
    fur: ['#FFE2B4', '#F7B470', '#E08E4A'],
    belly: ['#FFF7EA', '#FFE6C6'],
    pom: ['#FFE2B4', '#F7B470'],
    iris: ['#D2F5A0', '#56A94A'],
  },
  c_red_tabby: {
    desc: i18n('рыжий полосатый'),
    fur: ['#FFE0B0', '#F7B26A', '#E08942'],
    belly: ['#FFFAF0', '#FFE7C8'],
    pom: ['#FFE9CC', '#FFD3A0'],
    iris: ['#D2F5A0', '#56A94A'],
    stripe: ['#E8914A', '#C26A24'],
    pattern: 'stripes',
  },
  c_brown_tabby: {
    desc: i18n('коричневый полосатый'),
    fur: ['#F2DCBE', '#D8B488', '#B2875C'],
    belly: ['#FFF8EE', '#F2E2CC'],
    pom: ['#F2DCBE', '#D8B488'],
    iris: ['#D2F5A0', '#6A9A3A'],
    stripe: ['#A17A52', '#7A5836'],
    pattern: 'stripes',
  },
  c_grey_tabby: {
    desc: i18n('серый полосатый'),
    fur: ['#EAECEF', '#C2C8D0', '#929BA8'],
    belly: ['#F6F7F9', '#E0E4E9'],
    pom: ['#EAECEF', '#C2C8D0'],
    iris: ['#D2F5A0', '#56A94A'],
    stripe: ['#8E97A4', '#68707C'],
    pattern: 'stripes',
  },
  c_tuxedo: {
    desc: i18n('чёрно-белый «смокинг»'),
    fur: ['#5E5868', '#3B3644', '#24202A'],
    belly: WHITE_BELLY,
    pom: ['#5E5868', '#3B3644'],
    iris: ['#FFD37A', '#E08A1E'],
    pattern: 'tuxedo',
  },
  c_tux_grey: {
    desc: i18n('серо-белый «смокинг»'),
    fur: ['#B8BEC8', '#8E96A2', '#69717E'],
    belly: WHITE_BELLY,
    pom: ['#B8BEC8', '#8E96A2'],
    iris: ['#B8F07A', '#4C9B3C'],
    pattern: 'tuxedo',
  },
  c_socks_red: {
    desc: i18n('рыжий с белыми носочками'),
    fur: ['#FFE1B4', '#F7B570', '#E28F4C'],
    belly: WHITE_BELLY,
    pom: ['#FFE9CC', '#FFD3A0'],
    iris: ['#D2F5A0', '#56A94A'],
    pattern: 'socks',
  },
  c_socks_grey: {
    desc: i18n('серый с белыми носочками'),
    fur: ['#E4E8EE', '#B8C0CC', '#8C96A4'],
    belly: WHITE_BELLY,
    pom: ['#E4E8EE', '#B8C0CC'],
    iris: ['#FFD98A', '#D98E22'],
    pattern: 'socks',
  },
  c_calico: {
    desc: i18n('трёхцветная «черепашка»'),
    fur: ['#FFF8F0', '#F7EDE0', '#E8D8C6'],
    belly: WHITE_BELLY,
    pom: ['#FFEFD6', '#F3D4A8'],
    iris: ['#D2F5A0', '#56A94A'],
    accent: ['#F0A052', '#C26A2A'],
    stripe: ['#5A5050', '#2E2828'],
    pattern: 'patches',
  },
  c_patch_grey: {
    desc: i18n('серый с белым пятном'),
    fur: ['#E4E8EE', '#BAC3CE', '#8E99A8'],
    belly: WHITE_BELLY,
    pom: ['#E4E8EE', '#BAC3CE'],
    iris: ['#FFC46A', '#D07A1E'],
    accent: ['#9AA4B2', '#6A7382'],
    pattern: 'patches',
  },
  c_siamese: {
    desc: i18n('кремовый с шоколадными лапками'),
    fur: ['#FFF7EC', '#F6E5CE', '#E7CEB0'],
    belly: ['#FFFCF6', '#FFF1DF'],
    pom: ['#FFF7EC', '#F3E2CC'],
    iris: ['#A9E4FF', '#3F8FE0'],
    accent: ['#7A5E4E', '#4A342A'],
    pattern: 'points',
  },
  c_blue_points: {
    desc: i18n('кремовый с серо-голубыми лапками'),
    fur: ['#FFFAF2', '#F4E9D8', '#E2D0B8'],
    belly: ['#FFFEFA', '#FFF4E6'],
    pom: ['#FFFAF2', '#F4E9D8'],
    iris: ['#8FD4FF', '#2F7FD0'],
    accent: ['#8A93A2', '#5A6272'],
    pattern: 'points',
  },

  /* --- собаки --- */
  d_corgi_fawn: {
    desc: i18n('палевый'),
    fur: ['#FFE0B0', '#F9C27C', '#E8A258'],
    belly: ['#FFFFFF', '#FFF1E0'],
    pom: ['#FFFFFF', '#FFE9D2'],
    iris: ['#F0C48A', '#8A5A34'],
  },
  d_corgi_red: {
    desc: i18n('рыжий'),
    fur: ['#FFC994', '#F28E4C', '#D06A2E'],
    belly: ['#FFFFFF', '#FFF1E0'],
    pom: ['#FFFFFF', '#FFE1C0'],
    iris: ['#F0C48A', '#8A5A34'],
  },
  d_corgi_sable: {
    desc: i18n('соболиный'),
    fur: ['#F6D8AC', '#DBA672', '#A8744A'],
    belly: ['#FFFBF2', '#FFEBD2'],
    pom: ['#FFFBF2', '#F4E0C4'],
    iris: ['#D8B070', '#6A4222'],
  },
  d_corgi_tri: {
    desc: i18n('триколор'),
    fur: ['#7E746E', '#57504C', '#332E2C'],
    belly: ['#FFFFFF', '#FFF1E0'],
    pom: ['#FFFFFF', '#FFE9D2'],
    iris: ['#E8C080', '#8A5A34'],
  },
  d_bully_fawn: {
    desc: i18n('палевый'),
    fur: ['#FFF2DF', '#F8D9B3', '#E7BC8E'],
    belly: ['#FFFCF6', '#FFF0DC'],
    pom: ['#FFF6EA', '#FFE4C4'],
    iris: ['#F2D49A', '#8A5A2E'],
    accent: ['#8A7064', '#5E4A42'],
  },
  d_bully_cream: {
    desc: i18n('кремовый'),
    fur: ['#FFF9EE', '#F5E6CC', '#E2CCA8'],
    belly: ['#FFFFFF', '#FFF6E8'],
    pom: ['#FFFBF4', '#F6EAD4'],
    iris: ['#B8D888', '#5A7A2E'],
    accent: ['#9A8478', '#66554E'],
  },
  d_bully_brindle: {
    desc: i18n('тигровый'),
    fur: ['#DDB890', '#B98C60', '#8E6440'],
    belly: ['#FFF8EC', '#F5E2C8'],
    pom: ['#E8C8A4', '#C49A6C'],
    iris: ['#E8C080', '#8A5A2E'],
    accent: ['#6E564A', '#463630'],
  },
  d_bully_grey: {
    desc: i18n('серо-голубой'),
    fur: ['#E3E8EE', '#B6C0CC', '#8A95A4'],
    belly: ['#FAFBFD', '#E7ECF2'],
    pom: ['#EDF0F4', '#C8D0DA'],
    iris: ['#F2D49A', '#8A5A2E'],
    accent: ['#6E7682', '#474E58'],
  },
  d_bully_pied: {
    desc: i18n('чёрно-белый'),
    fur: ['#6A6470', '#46404C', '#2C2830'],
    belly: ['#FFFFFF', '#FFF2E6'],
    pom: ['#FFFFFF', '#F2E6D8'],
    iris: ['#C8A46A', '#6A4222'],
    accent: ['#3A3440', '#24202A'],
  },
  d_spitz_orange: {
    desc: i18n('рыжий пушистый'),
    fur: ['#FFF0D8', '#FFC98C', '#F19A4C'],
    belly: ['#FFFBF2', '#FFE7C4'],
    pom: ['#FFF8EC', '#FFDCAE'],
    iris: ['#F2D49A', '#6A4222'],
  },
  d_spitz_cream: {
    desc: i18n('кремовый пушистый'),
    fur: ['#FFFCF4', '#F8EBD4', '#E8D2AE'],
    belly: ['#FFFFFF', '#FFF5E6'],
    pom: ['#FFFEFA', '#F3E4CC'],
    iris: ['#F2D49A', '#6A4222'],
  },
  d_spitz_white: {
    desc: i18n('белоснежный пушистый'),
    fur: ['#FFFFFF', '#F8F3EC', '#E7DDD0'],
    belly: ['#FFFFFF', '#FFF8F0'],
    pom: ['#FFFFFF', '#F5EEE4'],
    iris: ['#B8D888', '#4A6A26'],
  },
  d_spitz_sable: {
    desc: i18n('соболиный пушистый'),
    fur: ['#F8DAB2', '#DDA674', '#A06E4A'],
    belly: ['#FFF8EE', '#F6E4CC'],
    pom: ['#F8E4C8', '#D8B48C'],
    iris: ['#F2D49A', '#6A4222'],
  },
  d_spitz_black: {
    desc: i18n('чёрный пушистый'),
    fur: ['#6E6876', '#4A4452', '#2E2A36'],
    belly: ['#7E788A', '#504A5C'],
    pom: ['#6E6876', '#4A4452'],
    iris: ['#FFD37A', '#D98A1E'],
  },
  d_poodle_apricot: {
    desc: i18n('абрикосовый'),
    fur: ['#FFE6CA', '#F7C898', '#E2A672'],
    belly: ['#F6D6BA', '#E3B58F'],
    pom: ['#FBE2C8', '#DFB48E'],
    iris: ['#C08A58', '#523322'],
  },
  d_poodle_white: {
    desc: i18n('белоснежный'),
    fur: ['#FFFFFF', '#F8F2EA', '#E7DBCD'],
    belly: ['#FFF8F0', '#F2E6D8'],
    pom: ['#FFFFFF', '#F0E6DA'],
    iris: ['#8A7A6A', '#4A3C30'],
  },
  d_poodle_choco: {
    desc: i18n('шоколадный'),
    fur: ['#CD9E7A', '#A1704C', '#75492E'],
    belly: ['#E8C4A6', '#C49A78'],
    pom: ['#D6AC8A', '#A87A58'],
    iris: ['#E8B870', '#7A4A1E'],
  },
  d_poodle_black: {
    desc: i18n('чёрный'),
    fur: ['#6C6674', '#484250', '#2C2832'],
    belly: ['#7A7486', '#4E4858'],
    pom: ['#6C6674', '#484250'],
    iris: ['#D8B070', '#5E3A18'],
  },
  d_poodle_silver: {
    desc: i18n('серебристый'),
    fur: ['#F0F2F5', '#C9CFD8', '#9EA7B4'],
    belly: ['#F8F9FB', '#DDE3EA'],
    pom: ['#EEF0F4', '#C4CBD5'],
    iris: ['#9A8A7A', '#4A3C30'],
  },
  d_poodle_red: {
    desc: i18n('красно-рыжий'),
    fur: ['#F7B884', '#E0844C', '#B8602E'],
    belly: ['#F5C8A2', '#D89A6C'],
    pom: ['#F6BC8C', '#DA8A52'],
    iris: ['#E8B870', '#7A4A1E'],
  },

  /* --- экзотика --- */
  x_racc_grey: {
    desc: i18n('классический серый в «маске»'),
    fur: ['#F1ECE6', '#C6BEB6', '#938A82'],
    belly: ['#FFFDF8', '#EFE8DC'],
    pom: ['#EDE8E2', '#C6BEB6'],
    iris: ['#F2C46A', '#9A5E28'],
    accent: ['#57504E', '#2F2A29'],
  },
  x_racc_dark: {
    desc: i18n('тёмный дымчатый'),
    fur: ['#CFC8C2', '#9C948E', '#66605C'],
    belly: ['#F8F4EE', '#E4DCD0'],
    pom: ['#C6BFB9', '#948C86'],
    iris: ['#FFD37A', '#C07A1E'],
    accent: ['#3E3838', '#201C1C'],
  },
  x_racc_silver: {
    desc: i18n('серебристый'),
    fur: ['#F8F6F3', '#D8D4D0', '#A8A29E'],
    belly: ['#FFFFFF', '#F2EEE8'],
    pom: ['#F4F1EE', '#D0CCC8'],
    iris: ['#C8A46A', '#7A5226'],
    accent: ['#6A6462', '#403B3A'],
  },
  x_racc_red: {
    desc: i18n('рыжеватый'),
    fur: ['#F3E2D2', '#D2B29A', '#9C7A62'],
    belly: ['#FFF8F0', '#EFE0CE'],
    pom: ['#EDD8C4', '#C8A48C'],
    iris: ['#FFD37A', '#C07A1E'],
    accent: ['#5E4A40', '#33261F'],
  },
  x_liz_sand: {
    desc: i18n('песочная'),
    fur: ['#FFE7A8', '#F7C26A', '#DF9448'],
    belly: ['#FFF6D8', '#F4D79B'],
    pom: ['#FFE7A8', '#F7C26A'],
    iris: ['#FFE08A', '#C77A1A'],
    accent: ['#F08A3C', '#C4611F'],
  },
  x_liz_orange: {
    desc: i18n('оранжевая'),
    fur: ['#FFD494', '#F79C50', '#D96E2A'],
    belly: ['#FFF0CE', '#F4C88E'],
    pom: ['#FFD494', '#F79C50'],
    iris: ['#FFE8A0', '#D0841E'],
    accent: ['#E06A26', '#A8451A'],
  },
  x_liz_lemon: {
    desc: i18n('лимонная'),
    fur: ['#FFF8C8', '#F2E282', '#D6BE4C'],
    belly: ['#FFFCE4', '#F4E8A8'],
    pom: ['#FFF8C8', '#F2E282'],
    iris: ['#FFE08A', '#C77A1A'],
    accent: ['#E0A030', '#B07A1E'],
  },
  x_liz_red: {
    desc: i18n('красно-медная'),
    fur: ['#FFC4A2', '#E8825E', '#B95038'],
    belly: ['#FFE6D2', '#F0B898'],
    pom: ['#FFC4A2', '#E8825E'],
    iris: ['#FFE8A0', '#D0841E'],
    accent: ['#C4503A', '#8A3424'],
  },
  x_liz_white: {
    desc: i18n('белоснежная'),
    fur: ['#FFFFFF', '#F5EFE2', '#E0D5C0'],
    belly: ['#FFFFFF', '#FAF4E8'],
    pom: ['#FFFFFF', '#F0E8D8'],
    iris: ['#FFE08A', '#C77A1A'],
    accent: ['#E8D0A8', '#B89A6E'],
  },
  x_gui_caramel: {
    desc: i18n('карамельная'),
    fur: ['#FFE9C8', '#F0B878', '#CE8A4A'],
    belly: WHITE_BELLY,
    pom: ['#FFF3E2', '#F0B878'],
    iris: ['#A8743E', '#3A2416'],
  },
  x_gui_choco: {
    desc: i18n('шоколадная'),
    fur: ['#D8AC8A', '#AE7C58', '#7E5236'],
    belly: ['#FFF6EC', '#F0DCC6'],
    pom: ['#E8C8AC', '#B88A66'],
    iris: ['#8A5A34', '#2E1C10'],
  },
  x_gui_white: {
    desc: i18n('белоснежная'),
    fur: ['#FFFFFF', '#F8F3EC', '#E7DDD0'],
    belly: ['#FFFFFF', '#FFF7EF'],
    pom: ['#FFFFFF', '#F2EAE0'],
    iris: ['#C0605A', '#5A2420'],
  },
  x_gui_black: {
    desc: i18n('чёрная с белой грудкой'),
    fur: ['#6E6874', '#494350', '#2D2934'],
    belly: WHITE_BELLY,
    pom: ['#FFFFFF', '#EFE6DA'],
    iris: ['#A8743E', '#3A2416'],
  },
  x_gui_red: {
    desc: i18n('рыжая'),
    fur: ['#FFD9A6', '#F0A45C', '#CC7A38'],
    belly: ['#FFF8EE', '#FFE9CE'],
    pom: ['#FFE6C2', '#F0B070'],
    iris: ['#8A5A34', '#3A2416'],
  },
  x_rab_white: {
    desc: i18n('белоснежный'),
    fur: ['#FFFFFF', '#F8F3EC', '#E7DDD0'],
    belly: ['#FFFFFF', '#FFF8F0'],
    pom: ['#FFFFFF', '#F2EAE0'],
    iris: ['#F08A8A', '#9A3A3A'],
  },
  x_rab_grey: {
    desc: i18n('серый'),
    fur: ['#E9ECF0', '#BCC4CF', '#8E98A6'],
    belly: ['#FAFBFD', '#E4E9EF'],
    pom: ['#F4F6F9', '#D0D6DE'],
    iris: ['#8A6A5A', '#3A241C'],
  },
  x_rab_choco: {
    desc: i18n('шоколадный'),
    fur: ['#D6AA86', '#A97A56', '#7C5236'],
    belly: ['#F7E4D0', '#DDB89A'],
    pom: ['#E8C8AC', '#B88A66'],
    iris: ['#8A6A5A', '#3A241C'],
  },
  x_rab_red: {
    desc: i18n('рыжий'),
    fur: ['#FFD9A4', '#F0A25C', '#C97A3A'],
    belly: ['#FFF8EC', '#FFE8CC'],
    pom: ['#FFE4BE', '#EFAE70'],
    iris: ['#7A5A3A', '#33200E'],
  },
  x_rab_spotted: {
    desc: i18n('пятнистый «бабочка»'),
    fur: ['#FFFDF9', '#F6EFE6', '#E4D8C8'],
    belly: ['#FFFFFF', '#FFF8F0'],
    pom: ['#FFFFFF', '#F2EAE0'],
    iris: ['#7A6A9A', '#3A2A5A'],
    stripe: ['#7A6A62', '#463A34'],
  },
  x_hedge_brown: {
    desc: i18n('бурый'),
    fur: ['#F6E8D6', '#E0C8AC', '#C8A888'],
    belly: ['#FFF8EE', '#F5E6D2'],
    pom: ['#F6E8D6', '#E0C8AC'],
    iris: ['#3E2E26', '#1A1210'],
    accent: ['#B98E62', '#6E4A2E'],
  },
  x_hedge_grey: {
    desc: i18n('серый'),
    fur: ['#F4F1EC', '#DDD6CE', '#C2B8AE'],
    belly: ['#FFFBF6', '#EFE8DE'],
    pom: ['#F4F1EC', '#DDD6CE'],
    iris: ['#3E2E26', '#1A1210'],
    accent: ['#A8A29C', '#5E5852'],
  },
  x_hedge_dark: {
    desc: i18n('тёмный'),
    fur: ['#EFE8DE', '#D6CCBE', '#B8AA98'],
    belly: ['#FFF9F0', '#EFE4D4'],
    pom: ['#EFE8DE', '#D6CCBE'],
    iris: ['#3E2E26', '#1A1210'],
    accent: ['#6E6660', '#38322E'],
  },
};

const COLLARS: Array<[string, string]> = [
  ['#FFB4C6', '#F27FA2'],
  ['#C4E6FF', '#7FB8F0'],
  ['#BDEEDC', '#6FC9A8'],
  ['#E2D2FF', '#A98BE6'],
  ['#FFE29A', '#F5B84E'],
  ['#FFC4A8', '#F58B6B'],
];

/* ============================ Породы ============================ */

interface BreedDef {
  breed: string;
  archetype: PetArchetype;
  kind: 'cat' | 'dog';
  longHair: boolean;
  exotic?: boolean;
  /** Веса триггеров (0/отсутствует — не встречается). */
  traits: Partial<Record<TriggerId, number>>;
  palettes: string[];
  /** Диапазон базовой награды. */
  reward: [number, number];
  parTime: number;
  care: string[];
  xpMult?: number;
  repWeight?: number;
}

const BREEDS: BreedDef[] = [
  /* ---- коты ---- */
  {
    breed: i18n('Британская короткошёрстная'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { love_petting: 3, water_dislike: 3, impatient: 2, dryer_fear: 2 },
    palettes: ['c_grey', 'c_cream', 'c_lilac', 'c_choco', 'c_white', 'c_black', 'c_blue'],
    reward: [46, 52],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('спрей-расчёска'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Абиссинская'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { impatient: 4, love_petting: 3, dryer_fear: 2, water_dislike: 2 },
    palettes: ['c_red', 'c_choco', 'c_lilac'],
    reward: [48, 54],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Бенгальская'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { impatient: 4, love_petting: 2, water_lover: 2, dryer_fear: 1 },
    palettes: ['c_red_tabby', 'c_brown_tabby'],
    reward: [50, 56],
    parTime: 46,
    care: [i18n('масло для блеска'), i18n('крем для шёрстки')],
  },
  {
    breed: i18n('Русская голубая'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { love_petting: 3, water_dislike: 3, impatient: 2, dryer_fear: 2 },
    palettes: ['c_blue', 'c_grey'],
    reward: [46, 52],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('спрей-расчёска')],
  },
  {
    breed: i18n('Бурманская'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { love_petting: 4, impatient: 3, water_dislike: 1 },
    palettes: ['c_choco', 'c_lilac'],
    reward: [46, 52],
    parTime: 46,
    care: [i18n('масло для блеска'), i18n('крем для шёрстки')],
  },
  {
    breed: i18n('Шартрез'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { love_petting: 3, water_dislike: 3, impatient: 1, dryer_fear: 2 },
    palettes: ['c_grey', 'c_cream'],
    reward: [46, 52],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('спрей-расчёска')],
  },
  {
    breed: i18n('Европейская короткошёрстная'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { water_dislike: 3, love_petting: 3, impatient: 3, dryer_fear: 2, water_lover: 1 },
    palettes: ['c_tuxedo', 'c_tux_grey', 'c_calico', 'c_socks_red', 'c_socks_grey', 'c_red_tabby', 'c_grey_tabby', 'c_brown_tabby', 'c_patch_grey', 'c_grey', 'c_white'],
    reward: [44, 50],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('спрей-расчёска'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Сиамская'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { impatient: 5, love_petting: 4, water_dislike: 2, dryer_fear: 1 },
    palettes: ['c_siamese', 'c_blue_points'],
    reward: [48, 54],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Тайская'),
    archetype: 'cat',
    kind: 'cat',
    longHair: false,
    traits: { impatient: 4, love_petting: 4, water_dislike: 2 },
    palettes: ['c_siamese', 'c_blue_points'],
    reward: [46, 52],
    parTime: 46,
    care: [i18n('крем для шёрстки'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Мейн-кун'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { water_lover: 3, love_petting: 3, impatient: 2, dryer_fear: 2, water_dislike: 1 },
    palettes: ['c_brown_tabby', 'c_red_tabby', 'c_tuxedo', 'c_black'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('шёлковый кондиционер'), i18n('спрей-расчёска'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Сибирская кошка'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { love_petting: 3, dryer_fear: 2, water_dislike: 2, water_lover: 2, impatient: 2 },
    palettes: ['c_red_tabby', 'c_grey_tabby', 'c_calico', 'c_white', 'c_tuxedo'],
    reward: [50, 56],
    parTime: 54,
    care: [i18n('шёлковый кондиционер'), i18n('спрей-расчёска')],
  },
  {
    breed: i18n('Персидская'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { love_petting: 4, dryer_fear: 3, water_dislike: 2, impatient: 1 },
    palettes: ['c_white', 'c_cream', 'c_grey', 'c_lilac', 'c_calico'],
    reward: [50, 56],
    parTime: 54,
    care: [i18n('шёлковый кондиционер'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Норвежская лесная'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { water_lover: 4, love_petting: 3, impatient: 2, dryer_fear: 2 },
    palettes: ['c_brown_tabby', 'c_red_tabby', 'c_white', 'c_black'],
    reward: [50, 56],
    parTime: 54,
    care: [i18n('шёлковый кондиционер'), i18n('спрей-расчёска')],
  },
  {
    breed: i18n('Турецкая ангора'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { water_lover: 5, love_petting: 3, impatient: 2, dryer_fear: 1 },
    palettes: ['c_white', 'c_calico', 'c_cream'],
    reward: [50, 56],
    parTime: 54,
    care: [i18n('шёлковый кондиционер'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Священная бирма'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { love_petting: 4, impatient: 2, dryer_fear: 2, water_dislike: 1 },
    palettes: ['c_siamese', 'c_blue_points'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('шёлковый кондиционер'), i18n('масло для блеска')],
  },
  {
    breed: i18n('Сомали'),
    archetype: 'catFluffy',
    kind: 'cat',
    longHair: true,
    traits: { impatient: 4, love_petting: 3, dryer_fear: 2 },
    palettes: ['c_red', 'c_red_tabby'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('масло для блеска'), i18n('спрей-расчёска')],
  },

  /* ---- собаки ---- */
  {
    breed: i18n('Вельш-корги-пемброк'),
    archetype: 'dogCorgi',
    kind: 'dog',
    longHair: false,
    traits: { impatient: 4, love_petting: 3, water_dislike: 2, dryer_fear: 1 },
    palettes: ['d_corgi_fawn', 'd_corgi_red', 'd_corgi_sable', 'd_corgi_tri'],
    reward: [48, 54],
    parTime: 46,
    care: [i18n('увлажняющий бальзам'), i18n('спрей-расчёска')],
  },
  {
    breed: i18n('Французский бульдог'),
    archetype: 'dogBulldog',
    kind: 'dog',
    longHair: false,
    traits: { water_dislike: 4, love_petting: 3, impatient: 2, dryer_fear: 1 },
    palettes: ['d_bully_fawn', 'd_bully_cream', 'd_bully_brindle', 'd_bully_grey'],
    reward: [48, 54],
    parTime: 48,
    care: [i18n('бальзам для складочек'), i18n('увлажняющий бальзам')],
  },
  {
    breed: i18n('Бостон-терьер'),
    archetype: 'dogBulldog',
    kind: 'dog',
    longHair: false,
    traits: { impatient: 4, water_dislike: 2, love_petting: 3, dryer_fear: 1 },
    palettes: ['d_bully_pied', 'd_bully_brindle'],
    reward: [48, 54],
    parTime: 48,
    care: [i18n('бальзам для складочек'), i18n('увлажняющий бальзам')],
  },
  {
    breed: i18n('Померанский шпиц'),
    archetype: 'dogSpitz',
    kind: 'dog',
    longHair: true,
    traits: { dryer_fear: 3, love_petting: 3, impatient: 2, water_dislike: 2 },
    palettes: ['d_spitz_orange', 'd_spitz_cream', 'd_spitz_sable'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('спрей-распутыватель'), i18n('шёлковый кондиционер')],
  },
  {
    breed: i18n('Немецкий шпиц'),
    archetype: 'dogSpitz',
    kind: 'dog',
    longHair: true,
    traits: { dryer_fear: 2, love_petting: 3, impatient: 3, water_lover: 2 },
    palettes: ['d_spitz_white', 'd_spitz_black', 'd_spitz_orange', 'd_spitz_sable'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('спрей-распутыватель'), i18n('шёлковый кондиционер')],
  },
  {
    breed: i18n('Японский шпиц'),
    archetype: 'dogSpitz',
    kind: 'dog',
    longHair: true,
    traits: { love_petting: 4, dryer_fear: 3, water_dislike: 2, impatient: 1 },
    palettes: ['d_spitz_white', 'd_spitz_cream'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('спрей-распутыватель'), i18n('шёлковый кондиционер')],
  },
  {
    breed: i18n('Королевский пудель'),
    archetype: 'dogPoodle',
    kind: 'dog',
    longHair: true,
    traits: { love_petting: 4, water_lover: 3, impatient: 3, dryer_fear: 2 },
    palettes: ['d_poodle_apricot', 'd_poodle_white', 'd_poodle_choco', 'd_poodle_black', 'd_poodle_silver'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('масло для кудряшек'), i18n('шёлковый кондиционер')],
  },
  {
    breed: i18n('Малый пудель'),
    archetype: 'dogPoodle',
    kind: 'dog',
    longHair: true,
    traits: { love_petting: 4, water_lover: 4, impatient: 3, dryer_fear: 1 },
    palettes: ['d_poodle_red', 'd_poodle_black', 'd_poodle_apricot', 'd_poodle_silver'],
    reward: [52, 58],
    parTime: 54,
    care: [i18n('масло для кудряшек'), i18n('шёлковый кондиционер')],
  },

  /* ---- экзотика ---- */
  {
    breed: i18n('Енот-полоскун'),
    archetype: 'raccoon',
    kind: 'cat',
    longHair: false,
    exotic: true,
    traits: { water_lover: 10, impatient: 4, love_petting: 2, dryer_fear: 1 },
    palettes: ['x_racc_grey', 'x_racc_dark', 'x_racc_silver', 'x_racc_red'],
    reward: [88, 94],
    parTime: 50,
    care: [i18n('масло для блеска')],
    xpMult: 1.8,
    repWeight: 2.2,
  },
  {
    breed: i18n('Бородатая агама'),
    archetype: 'lizard',
    kind: 'cat',
    longHair: false,
    exotic: true,
    traits: { heat_lover: 10, water_dislike: 5, love_petting: 2 },
    palettes: ['x_liz_sand', 'x_liz_orange', 'x_liz_lemon', 'x_liz_red', 'x_liz_white'],
    reward: [92, 98],
    parTime: 48,
    care: [i18n('спрей для чешуи')],
    xpMult: 2.0,
    repWeight: 2.3,
  },
  {
    breed: i18n('Морская свинка'),
    archetype: 'guinea',
    kind: 'cat',
    longHair: false,
    exotic: true,
    traits: { dryer_fear: 8, love_petting: 5, water_dislike: 3, impatient: 1 },
    palettes: ['x_gui_caramel', 'x_gui_choco', 'x_gui_white', 'x_gui_black', 'x_gui_red'],
    reward: [84, 90],
    parTime: 46,
    care: [i18n('бальзам для грызунов')],
    xpMult: 1.7,
    repWeight: 2.1,
  },
  {
    breed: i18n('Кролик-бабочка'),
    archetype: 'rabbit',
    kind: 'cat',
    longHair: false,
    exotic: true,
    traits: { dryer_fear: 7, love_petting: 5, water_dislike: 4, impatient: 2 },
    palettes: ['x_rab_white', 'x_rab_grey', 'x_rab_choco', 'x_rab_red', 'x_rab_spotted'],
    reward: [86, 92],
    parTime: 46,
    care: [i18n('бальзам для грызунов'), i18n('спрей-расчёска')],
    xpMult: 1.8,
    repWeight: 2.1,
  },
  {
    breed: i18n('Нидерландский карлик'),
    archetype: 'rabbit',
    kind: 'cat',
    longHair: false,
    exotic: true,
    traits: { love_petting: 6, dryer_fear: 4, impatient: 3, water_dislike: 2 },
    palettes: ['x_rab_white', 'x_rab_grey', 'x_rab_choco', 'x_rab_red', 'x_rab_spotted'],
    reward: [82, 88],
    parTime: 46,
    care: [i18n('бальзам для грызунов')],
    xpMult: 1.7,
    repWeight: 2.0,
  },
  {
    breed: i18n('Африканский карликовый ёж'),
    archetype: 'hedgehog',
    kind: 'cat',
    longHair: false,
    exotic: true,
    traits: { dryer_fear: 7, water_dislike: 5, love_petting: 4, impatient: 2 },
    palettes: ['x_hedge_brown', 'x_hedge_grey', 'x_hedge_dark'],
    reward: [88, 95],
    parTime: 48,
    care: [i18n('масло для иголочек')],
    xpMult: 1.9,
    repWeight: 2.2,
  },
];

/* ============================ Тексты ============================ */

const TRAIT_BLURB: Record<TriggerId, string> = {
  dryer_fear: i18n('Громких звуков побаивается — фен лучше не включать.'),
  water_dislike: i18n('Купание — не самая любимая процедура.'),
  impatient: i18n('Не любит ждать и начинает ёрзать.'),
  love_petting: i18n('Тает от ласки и комплиментов.'),
  water_lover: i18n('Обожает воду и с радостью плещется в ванне.'),
  heat_lover: i18n('Любит тепло: тёплый фен для него — лучшее удовольствие.'),
};

const TRAIT_LIKES: Record<TriggerId, string> = {
  dryer_fear: i18n('тихий шкаф'),
  water_dislike: i18n('тёплое полотенце'),
  impatient: i18n('быстрые процедуры'),
  love_petting: i18n('почёсывание за ушком'),
  water_lover: i18n('игры с водой'),
  heat_lover: i18n('тёплый ветерок фена'),
};

const FORBIDDEN_PAIRS: Array<[TriggerId, TriggerId]> = [
  ['dryer_fear', 'heat_lover'],
  ['water_lover', 'water_dislike'],
];

function conflicts(a: TriggerId, b: TriggerId): boolean {
  return FORBIDDEN_PAIRS.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

function weightedPick<T extends string>(entries: Array<[T, number]>, rnd: () => number): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let roll = rnd() * total;
  for (const [key, w] of entries) {
    roll -= w;
    if (roll <= 0) return key;
  }
  return entries[entries.length - 1][0];
}

/** Подбирает 1–2 триггера по весам породы, без взаимоисключающих пар. */
function pickTraits(rnd: () => number, breed: BreedDef): TriggerId[] {
  const entries = (Object.entries(breed.traits) as Array<[TriggerId, number]>).filter(([, w]) => w > 0);
  if (entries.length === 0) return ['love_petting'];
  let primary: TriggerId;
  if (breed.exotic) {
    // у экзотики ведущая черта — визитная карточка вида
    primary = entries.reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
  } else {
    primary = weightedPick(entries, rnd);
  }
  const rest = entries.filter(([t]) => t !== primary && !conflicts(primary, t));
  const out: TriggerId[] = [primary];
  if (rest.length > 0 && rnd() < (breed.exotic ? 0.55 : 0.42)) out.push(weightedPick(rest, rnd));
  return out;
}

function makeReviews(name: string, triggers: TriggerId[]): Record<1 | 2 | 3, string> {
  let wow: string;
  if (triggers.includes('dryer_fear')) wow = i18n('Спасибо, что не включали фен — {0} обожает тихий шкаф!', [name]);
  else if (triggers.includes('heat_lover')) wow = i18n('{0} блаженно грелся под тёплым феном!', [name]);
  else if (triggers.includes('water_lover')) wow = i18n('{0} плескался от души — шёрстка блестит!', [name]);
  else if (triggers.includes('love_petting')) wow = i18n('{0} растаял от ласки и комплиментов!', [name]);
  else wow = i18n('{0} сияет от счастья!', [name]);
  return {
    3: i18n('{0} Идеальная работа!', [wow]),
    2: i18n('{0} доволен, хотя немного волновался. В следующий раз получится ещё лучше!', [name]),
    1: i18n('{0} всё ещё смотрит настороженно. Ему нужно больше ласки и терпения.', [name]),
  };
}

/* ============================ Генерация ============================ */

function pick<T>(arr: T[], rnd: () => number): T {
  return arr[Math.floor(rnd() * arr.length) % arr.length];
}

function makeCoat(pal: PaletteDef, rnd: () => number): PetCoat {
  const collar = pick(COLLARS, rnd);
  return {
    fur: pal.fur,
    belly: pal.belly,
    pom: pal.pom,
    iris: pal.iris,
    collar,
    accent: pal.accent,
    stripe: pal.stripe,
    pattern: pal.pattern ?? 'plain',
    desc: pal.desc,
  };
}

/** id обычного сгенерированного клиента: `c<seed36>`. */
export function genClientId(seed: number): string {
  return `c${(seed >>> 0).toString(36)}`;
}

/** id эксклюзивного сгенерированного клиента: `x<seed36>`. */
export function genExoticId(seed: number): string {
  return `x${(seed >>> 0).toString(36)}`;
}

/** Детерминированно собирает клиента из сида. */
export function generatePetDef(seed: number, exotic = false): PetDef {
  const s = (seed >>> 0) || 1;
  const rnd = seededRandom(s * 2654435761 + (exotic ? 911 : 131));
  const pool = BREEDS.filter((b) => !!b.exotic === exotic);
  const breed = pick(pool, rnd);
  const pal = PALETTES[pick(breed.palettes, rnd)];
  const names = breed.kind === 'dog' ? DOG_NAMES : exotic ? EXOTIC_NAMES : CAT_NAMES;
  const [name, nameGen] = pick(names, rnd);
  const triggers = pickTraits(rnd, breed);
  const coat = makeCoat(pal, rnd);
  const id = exotic ? genExoticId(s) : genClientId(s);
  const reward = breed.reward[0] + Math.floor(rnd() * (breed.reward[1] - breed.reward[0] + 1));
  const blurbParts = triggers.map((t) => TRAIT_BLURB[t]);
  const kindWord = breed.kind === 'dog' ? i18n('пёс') : i18n('питомец');
  const blurb = `${name} — ${lc(breed.breed)} (${pal.desc}). ${exotic ? i18n('Эксклюзивный гость! ') : ''}${blurbParts.join(' ')}`;
  const likes = triggers.map((t) => TRAIT_LIKES[t]).join(i18n(' и '));
  return {
    id,
    name,
    nameGen,
    kind: breed.kind,
    breed: breed.breed,
    blurb,
    triggers,
    likes: likes || i18n('внимательный {0}', [kindWord]),
    collarColor: coat.collar[1],
    longHair: breed.longHair,
    careProduct: pick(breed.care, rnd),
    reward,
    parTime: breed.parTime,
    reviews: makeReviews(name, triggers),
    exotic: !!exotic,
    xpMult: breed.xpMult,
    repWeight: breed.repWeight,
    archetype: breed.archetype,
    coat,
  };
}

/* ============================ Кэш и резолвер ============================ */

const GEN_CACHE = new Map<string, PetDef>();
const MAX_CACHE = 400;

/** Возвращает PetDef по id (фиксированный питомец — null, если не найден в PETS). */
export function getGeneratedPet(hash: Record<string, PetDef>, id: PetId): PetDef | undefined {
  if (Object.prototype.hasOwnProperty.call(hash, id)) return hash[id];
  const cached = GEN_CACHE.get(id);
  if (cached) return cached;
  if (id.length < 2 || (id[0] !== 'c' && id[0] !== 'x')) return undefined;
  const seed = parseInt(id.slice(1), 36);
  if (!Number.isFinite(seed) || seed <= 0) return undefined;
  const def = generatePetDef(seed, id[0] === 'x');
  if (GEN_CACHE.size >= MAX_CACHE) {
    const first = GEN_CACHE.keys().next().value;
    if (first !== undefined) GEN_CACHE.delete(first);
  }
  GEN_CACHE.set(id, def);
  return def;
}

/** Все породы для проверок/подсказок. */
export function breedCount(exotic: boolean): number {
  return new Set(BREEDS.filter((b) => !!b.exotic === exotic).map((b) => b.breed)).size;
}

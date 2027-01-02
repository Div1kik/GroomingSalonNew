import type Phaser from 'phaser';
import { hires, addSvgTexture, type SvgDef } from './svg';
import { viewport } from '../systems/Viewport';
import type { PetId, Expression, FurState } from '../types';
import { UI_ICONS, PARTICLE_TEXTURES } from './icons';
import { MG_ICONS, MG_FACES } from './minigames';
import {
  EQ_TABLE,
  EQ_MAT,
  EQ_TUB_BACK,
  EQ_TUB_FRONT,
  EQ_CAB_BACK,
  EQ_CAB_FRONT,
  TOOL_CLIPPER,
  TOOL_SPONGE,
  TOOL_TOWEL,
  TOOL_DRYER,
  TOOL_COTTON,
  TOOL_NAILS,
  TOOL_SCISSORS,
  TOOL_COMB,
  TOOL_CARE,
  STAFF,
  STAFF_LIZA,
  STAFF_MAX,
  LOGO,
  CALM_BUBBLE,
  HAND_HINT,
} from './objects';
import { petSVG, avatarSVG, dirtOverlaySVG, foamOverlaySVG, wetOverlaySVG, clawsOverlaySVG, glossOverlaySVG } from './pets';
import { ITEM_ICONS, WEAR_TEXTURES } from './items';
import { decorSprite, decorIcon } from './decor';
import { shelfItemDefs } from './salon';
import { DECOR_ITEMS } from '../data/decor';

export {
  salonBackgroundView,
  shelfLayout,
  shelfItemSpots,
  shelfItemDefs,
  SHELF_ITEM_KEYS,
  SHELF_ITEM_ART,
  type BgView,
  type SalonBgOptions,
  type ShelfPlacement,
  type ShelfItemSpot,
  type ShelfItemId,
} from './salon';
export { addSvgTexture } from './svg';

export const PET_IDS: PetId[] = ['luna', 'barsik', 'mia', 'archi'];
export const EXPRESSIONS: Expression[] = ['happy', 'normal', 'worried', 'scared'];
export const FUR_STATES: FurState[] = ['shaggy', 'trimmed'];

export const petKey = (id: PetId, fur: FurState, expr: Expression): string => `pet_${id}_${fur}_${expr}`;
/** Кадр моргания (закрытые глаза, спокойная мордочка). */
export const petBlinkKey = (id: PetId, fur: FurState): string => `pet_${id}_${fur}_blink`;
/** Маска пыли, обрезанная по силуэту питомца в данной шерсти (v1.26). */
export const petDirtKey = (id: PetId, fur: FurState): string => `ov_dirt_${id}_${fur}`;
export const avatarKey = (id: PetId): string => `avatar_${id}`;

/** Дизайновый размер питомца (мировые единицы), к которому нормализуются текстуры. */
export const PET_DESIGN_SIZE = 520;
/** Дизайновые размеры оборудования (оригинальные размеры SVG). */
export const EQ_SIZE: Record<string, { w: number; h: number }> = {
  eq_table: { w: 460, h: 180 },
  eq_mat: { w: 560, h: 130 },
  eq_tub_back: { w: 540, h: 280 },
  eq_tub_front: { w: 540, h: 280 },
  eq_cab_back: { w: 440, h: 430 },
  eq_cab_front: { w: 440, h: 430 },
  staff: { w: 260, h: 420 },
};

/* ------------------------- плотность растровых текстур (v1.20) ------------------------- */

/**
 * Сколько device-пикселей приходится на мировую единицу (zoom холста) и DPR экрана.
 * Раньше все текстуры растеризовались с фиксированным запасом (иконки 2×, питомцы 1,25×),
 * и на 1280×720 это давало миллионы лишних пикселей: загрузка в GPU «замерзала» на старте.
 * Теперь запас считается от реального разрешения экрана: на обычном мониторе текстуры меньше,
 * на HiDPI и больших экранах — как прежде.
 */
function worldZoom(): number {
  try {
    const z = viewport.layout.zoom;
    return z > 0 ? z : 1;
  } catch {
    return 1;
  }
}
/** Масштаб растров UI-иконок: 1× на 1280×720, до 2× на HiDPI и больших мониторах. */
const iconFactor = (): number => Math.min(2, Math.max(1, Math.round(worldZoom() * 4) / 4));
/** Масштаб питомцев, украшений и наложений (дизайн 520): 1× на обычных экранах, 1,25× на HiDPI/больших. */
const petFactor = (): number => (worldZoom() >= 1.5 ? 1.25 : 1);
/** Масштаб оборудования и мебели: 1×…2× по фактическому разрешению. */
const bigFactor = (): number => Math.min(2, Math.max(1, Math.round(worldZoom() * 4) / 4));
const logoFactor = (): number => Math.min(1.4, Math.max(1, Math.round(worldZoom() * 4) / 4));

/** Иконки и частицы, которые реально нужны главному меню и его окнам (остальное — в фоновой догрузке салона). */
const MENU_TEXTURE_KEYS = new Set([
  'icon_ad', 'icon_arrow', 'icon_cabinet', 'icon_check', 'icon_clipper', 'icon_close', 'icon_coin',
  'icon_fullscreen', 'icon_gear', 'icon_gift', 'icon_heart', 'icon_info', 'icon_paw', 'icon_play',
  'icon_sound_off', 'icon_sound_on', 'icon_sparkle', 'icon_staff', 'icon_star', 'icon_trophy', 'icon_warning',
  'icon_friends', 'icon_share', 'icon_games', 'icon_lock',
]);

/**
 * Текстуры для быстрого старта (BootScene → меню): только то, что видно в меню сразу
 * (иконки кнопок и стартовых окон + логотип) — 24 текстуры вместо 66. Всё остальное
 * (иконки салона, частицы, мини-игры, оборудование, питомцы, мебель) догружается в фоне.
 */
export function buildBootTextureDefs(): SvgDef[] {
  const defs: SvgDef[] = [];
  const f = iconFactor();
  for (const d of UI_ICONS) if (MENU_TEXTURE_KEYS.has(d.key)) defs.push(hires(d, f));
  // мини-игры (v1.13): «Друзья» и «Поделиться» видны в меню VK
  for (const d of MG_ICONS) if (MENU_TEXTURE_KEYS.has(d.key)) defs.push(hires(d, f));
  for (const d of PARTICLE_TEXTURES) if (MENU_TEXTURE_KEYS.has(d.key)) defs.push(d);
  // логотип в меню показывается 700×282 — запас по фактическому масштабу экрана
  defs.push(hires(LOGO, logoFactor()));
  return defs;
}

/**
 * Текстуры салона (грузятся в фоне после появления меню): оборудование,
 * инструменты, помощница, товары, украшения, мебель, аватары и наложения состояний.
 * Увеличены в 1,25–2× относительно дизайна — чёткие на HiDPI и при zoom камеры до 2×.
 * Порядок важен: сначала то, что видно сразу при входе в салон.
 */
export function buildSalonCoreDefs(): SvgDef[] {
  const defs: SvgDef[] = [];
  const boot = new Set(buildBootTextureDefs().map((d) => d.key));
  const f = iconFactor();
  const pf = petFactor();
  const bf = bigFactor();
  // Порядок = приоритет: сначала то, что нужно салону в первую же секунду
  // (оборудование, инструменты, персонал), затем товары и иконки HUD, наложения питомца.
  const big: SvgDef[] = [
    EQ_TABLE,
    EQ_MAT,
    EQ_TUB_BACK,
    EQ_TUB_FRONT,
    EQ_CAB_BACK,
    EQ_CAB_FRONT,
    TOOL_CLIPPER,
    TOOL_SPONGE,
    TOOL_TOWEL,
    TOOL_DRYER,
    TOOL_COTTON,
    TOOL_NAILS,
    TOOL_SCISSORS,
    TOOL_COMB,
    TOOL_CARE,
    STAFF,
    STAFF_LIZA,
    STAFF_MAX,
    CALM_BUBBLE,
    HAND_HINT,
  ];
  for (const d of big) defs.push(hires(d, bf));
  // «Лавка мелочей»: иконки товаров (лоток лакомств под сердечком)
  for (const d of ITEM_ICONS) defs.push(hires(d, f));
  // иконки HUD салона, ремонта и мини-игр, которых нет в меню
  for (const d of UI_ICONS) if (!boot.has(d.key)) defs.push(hires(d, f));
  for (const d of MG_ICONS) if (!boot.has(d.key)) defs.push(hires(d, f));
  for (const d of PARTICLE_TEXTURES) if (!boot.has(d.key)) defs.push(d);
  // наложения состояния питомца (пыль, пена, мокрость) — нужны к приходу первого гостя
  defs.push(
    hires({ key: 'ov_dirt', svg: dirtOverlaySVG(), w: 520, h: 520 }, pf),
    hires({ key: 'ov_foam', svg: foamOverlaySVG(), w: 520, h: 520 }, pf),
    hires({ key: 'ov_wet', svg: wetOverlaySVG(), w: 520, h: 520 }, pf),
    // v1.34: коготки (до стрижки когтей) и глянец ухоженной шерсти (после ухода/сушки)
    hires({ key: 'ov_claws', svg: clawsOverlaySVG(), w: 520, h: 520 }, pf),
    hires({ key: 'ov_gloss', svg: glossOverlaySVG(), w: 520, h: 520 }, pf),
  );
  // аватары базовых питомцев (генерируемые создаются лениво вместе с их текстурами)
  for (const id of PET_IDS) {
    defs.push(hires({ key: avatarKey(id), svg: avatarSVG(id, 'happy'), w: 240, h: 240 }, pf >= 1.25 ? 1.25 : 1));
  }
  // мини-игры (v1.13): мордочки зверят для плиток и фигурок
  for (const d of MG_FACES) defs.push(hires(d, f));
  // интерактивный декор полок (v1.26): флакон-гель, пудра, свеча (горит/потушена), облачко пыльцы
  for (const d of shelfItemDefs()) defs.push(hires(d, f));
  return defs;
}

/**
 * Необязательные тяжёлые группы текстур (v1.22): спрайты и иконки мебели и «надеваемые»
 * украшения. Раньше они грузились вместе с салоном в меню; теперь — по требованию
 * (открылось окно «Обустройство», в зале есть расставленная мебель, начался визит с украшениями).
 */
export function buildSalonExtraDefs(): SvgDef[] {
  const defs: SvgDef[] = [];
  const f = iconFactor();
  const pf = petFactor();
  const decorF = Math.min(1.5, Math.max(1, Math.round(worldZoom() * 4) / 4));
  for (const it of DECOR_ITEMS) {
    defs.push(hires(decorSprite(it.id), decorF));
    defs.push(hires(decorIcon(it.id), f));
  }
  for (const d of WEAR_TEXTURES) defs.push(hires(d, pf));
  return defs;
}

/** Все текстуры салона разом (ядро + необязательные группы). */
export function buildSalonTextureDefs(): SvgDef[] {
  return [...buildSalonCoreDefs(), ...buildSalonExtraDefs()];
}

/** Готовы ли текстуры мебели (спрайты и иконки всех предметов). */
export function decorTexturesReady(scene: Phaser.Scene): boolean {
  return DECOR_ITEMS.every((it) => scene.textures.exists(`decor_${it.id}`) && scene.textures.exists(`dicon_${it.id}`));
}

/** Догрузка текстур мебели по требованию: для указанных предметов или для всех. */
export async function ensureDecorTextures(scene: Phaser.Scene, ids?: string[]): Promise<void> {
  const f = iconFactor();
  const decorF = Math.min(1.5, Math.max(1, Math.round(worldZoom() * 4) / 4));
  const list = ids && ids.length > 0 ? DECOR_ITEMS.filter((it) => ids.includes(it.id)) : DECOR_ITEMS;
  for (const it of list) {
    if (!scene.textures.exists(`decor_${it.id}`)) await addSvgTexture(scene, `decor_${it.id}`, hires(decorSprite(it.id), decorF).svg);
    if (!scene.textures.exists(`dicon_${it.id}`)) await addSvgTexture(scene, `dicon_${it.id}`, hires(decorIcon(it.id), f).svg);
  }
}

/** Догрузка «надеваемых» украшений по требованию (открылось окно финального штриха). */
export async function ensureWearTextures(scene: Phaser.Scene): Promise<void> {
  const pf = petFactor();
  for (const d of WEAR_TEXTURES) if (!scene.textures.exists(d.key)) await addSvgTexture(scene, d.key, hires(d, pf).svg);
}

/** Полный список базовых текстур (для отладки и проверок). */
export function buildBaseTextureDefs(): SvgDef[] {
  return [...buildBootTextureDefs(), ...buildSalonTextureDefs()];
}

/**
 * Уступает очередь браузеру на следующем тике: кадр успевает отрисоваться, а фоновая
 * догрузка ~100 текстур не растягивается на 120-мс таймаут requestIdleCallback для каждой.
 */
const yieldForIdle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let salonTexturesPromise: Promise<void> | null = null;

/**
 * Фоновая догрузка текстур салона (запускается из меню после первого кадра): только ядро
 * (оборудование, инструменты, товары, иконки, наложения, мордочки мини-игр). Мебель и украшения
 * с v1.22 грузятся по требованию (ensureDecorTextures / ensureWearTextures) — меньше пикселей и
 * памяти в меню и быстрее вход в салон.
 */
export function preloadSalonTextures(scene: Phaser.Scene): Promise<void> {
  if (!salonTexturesPromise) {
    salonTexturesPromise = (async () => {
      const defs = buildSalonCoreDefs();
      const total = defs.length;
      let done = 0;
      for (const d of defs) {
        if (!scene.textures.exists(d.key)) await addSvgTexture(scene, d.key, d.svg);
        done += 1;
        if (scene.events) scene.events.emit('salon-textures-progress', done / total);
        await yieldForIdle();
      }
    })();
  }
  return salonTexturesPromise;
}

/**
 * Текстуры мини-игр для «Игрового уголка» из главного меню (v1.21): иконки игр и мордочки зверят.
 * В салоне они уже приходят с фоновой догрузкой; в меню догружаем недостающие при открытии.
 */
export async function ensureMinigameTextures(scene: Phaser.Scene): Promise<void> {
  const f = iconFactor();
  for (const d of [...MG_ICONS, ...MG_FACES]) {
    if (!scene.textures.exists(d.key)) await addSvgTexture(scene, d.key, hires(d, f).svg);
  }
}

/** Все ли текстуры салона уже в менеджере текстур. */
export function salonTexturesReady(scene: Phaser.Scene): boolean {
  return buildSalonTextureDefs().every((d) => scene.textures.exists(d.key));
}

/** Все ключи текстур одного питомца (2 состояния шерсти × (4 эмоции + моргание)). */
export function petKeysFor(id: PetId): string[] {
  const keys: string[] = [];
  for (const fur of FUR_STATES) {
    for (const expr of EXPRESSIONS) keys.push(petKey(id, fur, expr));
    keys.push(petBlinkKey(id, fur));
    keys.push(petDirtKey(id, fur));
  }
  return keys;
}

/** Уступает очередь браузеру, чтобы между тяжёлыми растеризациями успели пройти кадр и ввод. */
const yieldToMain = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** Лениво создаёт только аватар питомца (для каталога гостей и списков — без полного набора поз). */
export async function ensureAvatar(scene: Phaser.Scene, id: PetId): Promise<void> {
  const key = avatarKey(id);
  if (scene.textures.exists(key)) return;
  const pf = petFactor();
  await addSvgTexture(scene, key, hires({ key, svg: avatarSVG(id, 'happy'), w: 240, h: 240 }, pf >= 1.25 ? 1.25 : 1).svg);
}

/**
 * Лениво генерирует текстуры питомца: для одного состояния шерсти (5 шт.) или для обоих (10 шт.).
 * Текстуры создаются по одной с уступом кадру — без «залипания» на несколько кадров подряд.
 */
export async function ensurePetTextures(scene: Phaser.Scene, id: PetId, onlyFur?: FurState): Promise<void> {
  const jobs: Array<{ key: string; svg: string }> = [];
  const add = (key: string, svg: string): void => {
    if (scene.textures.exists(key) || jobs.some((j) => j.key === key)) return;
    jobs.push({ key, svg });
  };
  // аватар для карточек и окон (для базовых уже создан на старте)
  const pf = petFactor();
  if (!scene.textures.exists(avatarKey(id))) {
    add(avatarKey(id), hires({ key: avatarKey(id), svg: avatarSVG(id, 'happy'), w: 240, h: 240 }, pf >= 1.25 ? 1.25 : 1).svg);
  }
  const furs = onlyFur ? [onlyFur] : FUR_STATES;
  for (const fur of furs) {
    for (const expr of EXPRESSIONS) {
      add(petKey(id, fur, expr), hires({ key: petKey(id, fur, expr), svg: petSVG(id, fur, expr), w: 520, h: 520 }, pf).svg);
    }
    const bKey = petBlinkKey(id, fur);
    add(bKey, hires({ key: bKey, svg: petSVG(id, fur, 'normal', true), w: 520, h: 520 }, pf).svg);
  }
  for (const job of jobs) {
    if (!scene.textures.exists(job.key)) await addSvgTexture(scene, job.key, job.svg);
    await yieldToMain();
  }
  // маска пыли, обрезанная по силуэту (v1.26) — после того как готовы и питомец, и наложение
  for (const fur of furs) composePetDirtTexture(scene, id, fur);
}

/**
 * Маска загрязнения, обрезанная по силуэту питомца (v1.26).
 *
 * Раньше оверлей `ov_dirt` (520×520) рисовался поверх спрайта целиком, без привязки к контуру:
 * пыль и пряди попадали за пределы силуэта, а после стрижки (шерсть становится уже) и умывания
 * оставался «грязный ореол» вокруг питомца. Теперь пыль компонуется в canvas-текстуру через
 * alpha-канал питомца (`source-in`) — маска всегда совпадает с текущей шерстью и не выходит за контур.
 */
export function composePetDirtTexture(scene: Phaser.Scene, id: PetId, fur: FurState): void {
  const key = petDirtKey(id, fur);
  const pKey = petKey(id, fur, 'normal');
  if (scene.textures.exists(key) || !scene.textures.exists(pKey) || !scene.textures.exists('ov_dirt')) return;
  const pet = scene.textures.get(pKey).getSourceImage() as unknown as HTMLImageElement | HTMLCanvasElement;
  const dirt = scene.textures.get('ov_dirt').getSourceImage() as unknown as HTMLImageElement | HTMLCanvasElement;
  const w = pet?.width ?? 0;
  const h = pet?.height ?? 0;
  if (!w || !h) return;
  const ct = scene.textures.createCanvas(key, w, h);
  if (!ct) return;
  const ctx = ct.getContext();
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(pet, 0, 0, w, h);
  // оставляем пыль только там, где у питомца непрозрачные пиксели
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(dirt, 0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  ct.refresh();
}

/** Одна текстура питомца (быстрый старт меню: нужен только happy-кадр). */
export async function ensurePetTexture(scene: Phaser.Scene, id: PetId, fur: FurState, expr: Expression): Promise<void> {
  const key = petKey(id, fur, expr);
  if (scene.textures.exists(key)) return;
  const def = hires({ key, svg: petSVG(id, fur, expr), w: 520, h: 520 }, petFactor());
  await addSvgTexture(scene, key, def.svg);
}

/** Освобождает память: удаляет текстуры питомца, который больше не на сцене. */
export function evictPetTextures(scene: Phaser.Scene, id: PetId): void {
  for (const key of petKeysFor(id)) {
    if (scene.textures.exists(key)) scene.textures.remove(key);
  }
  // аватар базовых питомцев остаётся на старте, остальные выгружаем вместе с питомцем
  if (!PET_IDS.includes(id) && scene.textures.exists(avatarKey(id))) scene.textures.remove(avatarKey(id));
}

import type Phaser from 'phaser';
import { hires, addSvgTexture, type SvgDef } from './svg';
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
  TOOL_CARE,
  STAFF,
  STAFF_LIZA,
  STAFF_MAX,
  LOGO,
  CALM_BUBBLE,
  HAND_HINT,
} from './objects';
import { petSVG, avatarSVG, dirtOverlaySVG, foamOverlaySVG, wetOverlaySVG } from './pets';
import { ITEM_ICONS, WEAR_TEXTURES } from './items';
import { decorSprite, decorIcon } from './decor';
import { DECOR_ITEMS } from '../data/decor';

export { salonBackgroundView, type BgView, type SalonBgOptions } from './salon';
export { addSvgTexture } from './svg';

export const PET_IDS: PetId[] = ['luna', 'barsik', 'mia', 'archi'];
export const EXPRESSIONS: Expression[] = ['happy', 'normal', 'worried', 'scared'];
export const FUR_STATES: FurState[] = ['shaggy', 'trimmed'];

export const petKey = (id: PetId, fur: FurState, expr: Expression): string => `pet_${id}_${fur}_${expr}`;
/** Кадр моргания (закрытые глаза, спокойная мордочка). */
export const petBlinkKey = (id: PetId, fur: FurState): string => `pet_${id}_${fur}_blink`;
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

/**
 * Текстуры для быстрого старта (BootScene → меню): только иконки интерфейса,
 * частицы и логотип. Тяжёлые текстуры салона (оборудование, питомцы, мебель)
 * догружаются в фоне, пока игрок в меню, — запуск перестал «замерзать».
 */
export function buildBootTextureDefs(): SvgDef[] {
  const defs: SvgDef[] = [];
  for (const d of UI_ICONS) defs.push(hires(d, 2));
  // мини-игры (v1.13): иконки кнопок и карточек
  for (const d of MG_ICONS) defs.push(hires(d, 2));
  defs.push(...PARTICLE_TEXTURES);
  // логотип в меню показывается 700×282 — 1,4× запаса достаточно для чёткости и вдвое легче
  defs.push(hires(LOGO, 1.4));
  return defs;
}

/**
 * Текстуры салона (грузятся в фоне после появления меню): оборудование,
 * инструменты, помощница, товары, украшения, мебель, аватары и наложения состояний.
 * Увеличены в 1,25–2× относительно дизайна — чёткие на HiDPI и при zoom камеры до 2×.
 * Порядок важен: сначала то, что видно сразу при входе в салон.
 */
export function buildSalonTextureDefs(): SvgDef[] {
  const defs: SvgDef[] = [];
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
    TOOL_CARE,
    STAFF,
    STAFF_LIZA,
    STAFF_MAX,
    CALM_BUBBLE,
    HAND_HINT,
  ];
  for (const d of big) defs.push(hires(d, 2));

  // аватары генерируемых и редких питомцев создаются лениво вместе с их текстурами
  for (const id of PET_IDS) {
    defs.push(hires({ key: avatarKey(id), svg: avatarSVG(id, 'happy'), w: 240, h: 240 }, 1.25));
  }
  // «Лавка мелочей»: иконки товаров и «надеваемые» украшения (в координатах питомца)
  for (const d of ITEM_ICONS) defs.push(hires(d, 2));
  // «Обустройство салона»: спрайты мебели и иконки для витрины/обстановки
  for (const it of DECOR_ITEMS) {
    defs.push(hires(decorSprite(it.id), 1.5));
    defs.push(hires(decorIcon(it.id), 2));
  }
  for (const d of WEAR_TEXTURES) defs.push(hires(d, 1.25));
  // мини-игры (v1.13): мордочки зверят для плиток и фигурок
  for (const d of MG_FACES) defs.push(hires(d, 2));
  defs.push(
    hires({ key: 'ov_dirt', svg: dirtOverlaySVG(), w: 520, h: 520 }, 1.25),
    hires({ key: 'ov_foam', svg: foamOverlaySVG(), w: 520, h: 520 }, 1.25),
    hires({ key: 'ov_wet', svg: wetOverlaySVG(), w: 520, h: 520 }, 1.25),
  );
  return defs;
}

/** Полный список базовых текстур (для отладки и проверок). */
export function buildBaseTextureDefs(): SvgDef[] {
  return [...buildBootTextureDefs(), ...buildSalonTextureDefs()];
}

/** Уступает очередь браузеру: в простое (если есть) или на следующем тике. */
const yieldForIdle = (): Promise<void> =>
  new Promise((resolve) => {
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
    if (typeof ric === 'function') ric(() => resolve(), { timeout: 120 });
    else setTimeout(resolve, 0);
  });

let salonTexturesPromise: Promise<void> | null = null;

/**
 * Фоновая догрузка текстур салона (запускается из меню после первого кадра).
 * Текстуры растеризуются и загружаются в GPU по одной с уступом браузеру,
 * поэтому меню остаётся отзывчивым, а к нажатию «Играть» всё уже готово.
 */
export function preloadSalonTextures(scene: Phaser.Scene): Promise<void> {
  if (!salonTexturesPromise) {
    salonTexturesPromise = (async () => {
      const defs = buildSalonTextureDefs();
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
  }
  return keys;
}

/** Уступает очередь браузеру, чтобы между тяжёлыми растеризациями успели пройти кадр и ввод. */
const yieldToMain = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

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
  if (!scene.textures.exists(avatarKey(id))) {
    add(avatarKey(id), hires({ key: avatarKey(id), svg: avatarSVG(id, 'happy'), w: 240, h: 240 }, 1.25).svg);
  }
  const furs = onlyFur ? [onlyFur] : FUR_STATES;
  for (const fur of furs) {
    for (const expr of EXPRESSIONS) {
      add(petKey(id, fur, expr), hires({ key: petKey(id, fur, expr), svg: petSVG(id, fur, expr), w: 520, h: 520 }, 1.25).svg);
    }
    const bKey = petBlinkKey(id, fur);
    add(bKey, hires({ key: bKey, svg: petSVG(id, fur, 'normal', true), w: 520, h: 520 }, 1.25).svg);
  }
  for (const job of jobs) {
    if (!scene.textures.exists(job.key)) await addSvgTexture(scene, job.key, job.svg);
    await yieldToMain();
  }
}

/** Одна текстура питомца (быстрый старт меню: нужен только happy-кадр). */
export async function ensurePetTexture(scene: Phaser.Scene, id: PetId, fur: FurState, expr: Expression): Promise<void> {
  const key = petKey(id, fur, expr);
  if (scene.textures.exists(key)) return;
  const def = hires({ key, svg: petSVG(id, fur, expr), w: 520, h: 520 }, 1.25);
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

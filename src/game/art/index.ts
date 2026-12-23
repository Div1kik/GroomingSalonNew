import type { SvgDef } from './svg';
import type { PetId, Expression, FurState, ThemeId } from '../types';
import { UI_ICONS, PARTICLE_TEXTURES } from './icons';
import { salonBackground, decorLayer } from './salon';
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
  STAFF,
  LOGO,
  CALM_BUBBLE,
  HAND_HINT,
} from './objects';
import { petSVG, avatarSVG, dirtOverlaySVG, foamOverlaySVG, wetOverlaySVG } from './pets';

export const PET_IDS: PetId[] = ['luna', 'barsik', 'mia', 'archi'];
export const EXPRESSIONS: Expression[] = ['happy', 'normal', 'worried', 'scared'];
export const FUR_STATES: FurState[] = ['shaggy', 'trimmed'];
export const THEMES: ThemeId[] = ['morning', 'day', 'evening', 'night'];

export const petKey = (id: PetId, fur: FurState, expr: Expression): string => `pet_${id}_${fur}_${expr}`;
export const avatarKey = (id: PetId): string => `avatar_${id}`;

/** Полный список процедурных SVG-текстур, которые загружает BootScene. */
export function buildTextureDefs(): SvgDef[] {
  const defs: SvgDef[] = [];

  for (const t of THEMES) defs.push(salonBackground(t));
  for (const l of [1, 2, 3] as const) defs.push(decorLayer(l));

  for (const id of PET_IDS) {
    for (const fur of FUR_STATES) {
      for (const expr of EXPRESSIONS) {
        defs.push({ key: petKey(id, fur, expr), svg: petSVG(id, fur, expr), w: 520, h: 520 });
      }
    }
    defs.push({ key: avatarKey(id), svg: avatarSVG(id, 'happy'), w: 240, h: 240 });
  }

  defs.push({ key: 'ov_dirt', svg: dirtOverlaySVG(), w: 520, h: 520 });
  defs.push({ key: 'ov_foam', svg: foamOverlaySVG(), w: 520, h: 520 });
  defs.push({ key: 'ov_wet', svg: wetOverlaySVG(), w: 520, h: 520 });

  defs.push(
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
    STAFF,
    LOGO,
    CALM_BUBBLE,
    HAND_HINT,
  );

  defs.push(...UI_ICONS, ...PARTICLE_TEXTURES);
  return defs;
}

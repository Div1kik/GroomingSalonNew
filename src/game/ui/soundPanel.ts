import Phaser from 'phaser';
import { audio } from '../systems/AudioEngine';
import type { GameStore } from '../systems/Save';
import { addText, COLORS, UIButton, VolumeSlider } from './widgets';
import { i18n } from '../i18n';

export interface SoundControlsHandle {
  root: Phaser.GameObjects.Container;
  refresh: () => void;
}

/**
 * Блок настроек звука для модальных окон (меню и пауза):
 * громкость музыки, громкость эффектов и переключатель «Звук вкл/выкл».
 * Значения сразу применяются к движку и сохраняются.
 */
export function addSoundControls(
  scene: Phaser.Scene,
  store: GameStore,
  opts: { y: number; onMute?: (muted: boolean) => void },
): SoundControlsHandle {
  const root = scene.add.container(0, opts.y);
  const d = store.data;

  const apply = (): void => {
    audio.setVolumes(d.musicVolume, d.sfxVolume);
    store.requestSave();
  };

  const row = (
    y: number,
    icon: string,
    label: string,
    get: () => number,
    set: (v: number) => void,
    color: number,
    preview?: 'pop',
  ): void => {
    root.add(scene.add.image(-182, y, icon).setDisplaySize(30, 30));
    root.add(addText(scene, -158, y, label, 20, COLORS.brown).setOrigin(0, 0.5));
    const pct = addText(scene, 188, y, `${Math.round(get() * 100)}%`, 17, COLORS.brownSoft).setOrigin(1, 0.5);
    root.add(pct);
    const sl = new VolumeSlider(scene, {
      x: 34,
      y,
      w: 160,
      value: get(),
      color,
      onChange: (v) => {
        set(v);
        pct.setText(`${Math.round(v * 100)}%`);
        apply();
      },
      onRelease: () => {
        if (preview) audio.play(preview);
      },
    });
    root.add(sl);
  };

  row(0, 'icon_sound_on', i18n('Музыка'), () => d.musicVolume, (v) => (d.musicVolume = v), 0xf27fa2);
  row(46, 'icon_sparkle', i18n('Эффекты'), () => d.sfxVolume, (v) => (d.sfxVolume = v), 0x63c79c, 'pop');

  const muteBtn = new UIButton(scene, {
    x: 0,
    y: 108,
    w: 290,
    h: 46,
    icon: d.muted ? 'icon_sound_off' : 'icon_sound_on',
    label: d.muted ? i18n('Звук выключен') : i18n('Звук включён'),
    color: 'cream',
    fontSize: 19,
    radius: 23,
    onClick: () => {
      const m = !store.data.muted;
      store.data.muted = m;
      audio.setMuted(m);
      store.requestSave();
      if (!m) {
        audio.unlock();
        audio.startAmbient();
      }
      refresh();
      opts.onMute?.(m);
    },
  });
  root.add(muteBtn);

  const refresh = (): void => {
    muteBtn.setLabel(store.data.muted ? i18n('Звук выключен') : i18n('Звук включён'));
    muteBtn.setIcon(store.data.muted ? 'icon_sound_off' : 'icon_sound_on');
  };
  return { root, refresh };
}

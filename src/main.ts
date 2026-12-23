import Phaser from 'phaser';
import './style.css';
import { BootScene } from './game/scenes/BootScene';
import { MenuScene } from './game/scenes/MenuScene';
import { SalonScene } from './game/scenes/SalonScene';
import { initPlatform, PlatformHooks, type PlatformInfo } from './game/systems/Storage';
import { GameStore } from './game/systems/Save';
import { audio } from './game/systems/AudioEngine';

export interface GSDebug {
  game: Phaser.Game;
  store: GameStore;
  platform: PlatformInfo;
  salon: SalonScene | null;
  errors: string[];
}

declare global {
  interface Window {
    __GS_DEBUG__?: GSDebug;
    __GS_READY__?: boolean;
  }
}

async function start(): Promise<void> {
  const platform = await initPlatform();
  const hooks = new PlatformHooks(platform);
  let store: GameStore;
  try {
    store = await GameStore.load(platform.adapter);
  } catch {
    store = await GameStore.load(platform.adapter);
  }
  audio.setMuted(store.data.muted);
  // сброс дневной статистики при каждом запуске/перезагрузке страницы
  store.prepareDay();

  const debug: GSDebug = { game: null as unknown as Phaser.Game, store, platform, salon: null, errors: [] };
  window.__GS_DEBUG__ = debug;
  window.addEventListener('error', (e) => {
    debug.errors.push(String(e.message));
    if (debug.errors.length > 12) debug.errors.shift();
  });
  window.addEventListener('unhandledrejection', (e) => {
    debug.errors.push(`rejection: ${String((e as PromiseRejectionEvent).reason)}`);
    if (debug.errors.length > 12) debug.errors.shift();
  });

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'app',
    width: 1280,
    height: 720,
    backgroundColor: '#F7DCD3',
    banner: false,
    disableContextMenu: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1280,
      height: 720,
      expandParent: false,
    },
    input: {
      activePointers: 2,
    },
    render: {
      antialias: true,
      roundPixels: false,
      powerPreference: 'high-performance',
    },
    audio: { noAudio: true },
    scene: [BootScene, MenuScene, SalonScene],
  };

  const game = new Phaser.Game(config);
  debug.game = game;
  game.registry.set('store', store);
  game.registry.set('platform', platform);
  game.registry.set('hooks', hooks);

  // звук разрешается только после первого жеста пользователя
  const unlock = (): void => {
    audio.unlock();
    audio.startAmbient();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  hooks.ready();

  // при закрытии/сворачивании страницы досохраняем прогресс
  window.addEventListener('pagehide', () => {
    void store.flush();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      audio.stopAllLoops();
      void store.flush();
    }
  });
}

void start();

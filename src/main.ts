import Phaser from 'phaser';
// Встроенный OFL-шрифт Nunito (кириллица + латиница, 4 насыщенности) — одинаковый вид на всех устройствах,
// без сетевых запросов (важно для офлайна и площадок).
import '@fontsource/nunito/cyrillic-400.css';
import '@fontsource/nunito/cyrillic-700.css';
import '@fontsource/nunito/cyrillic-800.css';
import '@fontsource/nunito/cyrillic-900.css';
import '@fontsource/nunito/latin-400.css';
import '@fontsource/nunito/latin-700.css';
import '@fontsource/nunito/latin-800.css';
import '@fontsource/nunito/latin-900.css';
import './style.css';
import { BootScene } from './game/scenes/BootScene';
import { MenuScene } from './game/scenes/MenuScene';
import { SalonScene } from './game/scenes/SalonScene';
import { initPlatform, PlatformHooks, type PlatformInfo } from './game/systems/Storage';
import { GameStore } from './game/systems/Save';
import { getPetDef } from './game/data/pets';
import { generatePetDef } from './game/data/generator';
import type { PetDef } from './game/types';
import { audio } from './game/systems/AudioEngine';
import { viewport, snapLayoutOnCanvas, type Layout } from './game/systems/Viewport';
import type { MinigamesUI } from './game/ui/minigames';
import type { HubUI } from './game/ui/hub';
import { analytics, mountStatsOverlay } from './game/systems/Analytics';
import * as branchesData from './game/data/branches';
import * as economyData from './game/data/economy';
import { petSVG as petSvgFn } from './game/art/pets';

export interface GSDebug {
  game: Phaser.Game;
  store: GameStore;
  platform: PlatformInfo;
  salon: SalonScene | null;
  /** Открытое окно мини-игр (v1.13) — для автотестов и консоли разработчика. */
  games: MinigamesUI | null;
  /** Открытый хаб «Рейтинги и достижения» (v1.31). */
  hub: HubUI | null;
  /** v1.33: чистые формулы «Моих филиалов» и экономики возвращения (для автотестов). */
  branches: typeof branchesData;
  econ: typeof economyData;
  /** v1.34: генератор SVG питомца (для визуальных зондов/проверок арта). */
  petSVG: typeof petSvgFn;
  errors: string[];
  viewport: typeof viewport;
  audio: typeof audio;
  /** Клиент по id (фиксированный или сгенерированный). */
  petDef: (id: string) => PetDef | undefined;
  /** Сгенерировать клиента по сиду (для тестов). */
  generatePet: (seed: number, exotic?: boolean) => PetDef;
  /** Локальная продуктовая аналитика (v1.22): report(), export(), reset(). */
  analytics: typeof analytics;
}

declare global {
  interface Window {
    __GS_DEBUG__?: GSDebug;
    __GS_READY__?: boolean;
  }
}

async function start(): Promise<void> {
  const platform = await initPlatform();
  // локальная аналитика: считает сессии, воронку и события; данные остаются на устройстве (v1.22)
  analytics.start(platform.platform);
  const hooks = new PlatformHooks(platform);
  let store: GameStore;
  try {
    store = await GameStore.load(platform.adapter);
  } catch {
    store = await GameStore.load(platform.adapter);
  }
  audio.setMuted(store.data.muted);
  audio.setVolumes(store.data.musicVolume, store.data.sfxVolume);
  // сброс дневной статистики при каждом запуске/перезагрузке страницы
  store.prepareDay();

  const debug: GSDebug = { game: null as unknown as Phaser.Game, store, platform, salon: null, games: null, hub: null, branches: branchesData, econ: economyData, petSVG: petSvgFn, errors: [], viewport, audio, petDef: getPetDef, generatePet: generatePetDef, analytics };
  window.__GS_DEBUG__ = debug;
  window.addEventListener('error', (e) => {
    debug.errors.push(String(e.message));
    if (debug.errors.length > 12) debug.errors.shift();
    analytics.trackThrottled('js_error');
  });
  window.addEventListener('unhandledrejection', (e) => {
    debug.errors.push(`rejection: ${String((e as PromiseRejectionEvent).reason)}`);
    if (debug.errors.length > 12) debug.errors.shift();
    analytics.trackThrottled('js_error');
  });

  // ---- адаптивный холст: буфер = CSS × DPR (≤2560 px), камера сама вписывает мир ----
  const { layout } = viewport.refresh();

  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'app',
    width: layout.canvasW,
    height: layout.canvasH,
    backgroundColor: '#F7DCD3',
    banner: false,
    disableContextMenu: true,
    scale: {
      mode: Phaser.Scale.NONE,
      width: layout.canvasW,
      height: layout.canvasH,
      autoCenter: Phaser.Scale.NO_CENTER,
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

  // ---- реакция на изменение размера окна / поворот / адресную строку ----
  const sameLayout = (a: Layout, b: Layout): boolean =>
    a.canvasW === b.canvasW && a.canvasH === b.canvasH && a.cssW === b.cssW && a.cssH === b.cssH && a.compact === b.compact;

  let resizeTimer: ReturnType<typeof setTimeout> | null = null;
  const applyResize = (): void => {
    const prev = viewport.layout;
    const next = viewport.refresh().layout;
    if (sameLayout(prev, next)) return;
    if (game.canvas) snapLayoutOnCanvas(game.canvas, game, next);
    game.events.emit('layout-changed', next, prev);
    // событие раскладки нужно активным сценам (у каждой свой EventEmitter)
    for (const sc of game.scene.getScenes(true)) {
      sc.events.emit('layout-changed', next, prev);
    }
  };
  const scheduleResize = (): void => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeTimer = null;
      applyResize();
    }, 90);
  };
  window.addEventListener('resize', scheduleResize);
  window.addEventListener('orientationchange', () => setTimeout(applyResize, 220));
  window.visualViewport?.addEventListener('resize', scheduleResize);
  document.addEventListener('fullscreenchange', scheduleResize);
  window.addEventListener('pageshow', applyResize);
  // первый кадр: гарантируем CSS-размеры холста
  if (game.canvas) snapLayoutOnCanvas(game.canvas, game, layout);

  // ---- звук разрешается только после первого жеста пользователя ----
  const unlock = (): void => {
    audio.unlock();
    audio.startAmbient();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);

  hooks.ready();

  // ---- сворачивание вкладки / блокировка экрана / фон приложения: пауза звука и игры ----
  const emitApp = (ev: string): void => {
    game.events.emit(ev);
    for (const sc of game.scene.getScenes(true)) sc.events.emit(ev);
  };
  let suspendedBySystem = false;
  const suspendGame = (blur = false): void => {
    suspendedBySystem = true;
    audio.suspend();
    emitApp(blur ? 'app-blur' : 'app-hidden');
    try {
      game.loop.sleep();
    } catch {
      /* цикл уже спит */
    }
    void store.flush();
  };
  const resumeGame = (): void => {
    if (!suspendedBySystem) return;
    suspendedBySystem = false;
    try {
      game.loop.wake();
    } catch {
      /* ignore */
    }
    // звук возобновляем по следующему касанию, чтобы не «выстрелить» звуком при разблокировке
    emitApp('app-visible');
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      analytics.pause();
      suspendGame(false);
    } else {
      analytics.resume();
      resumeGame();
    }
  });
  window.addEventListener('blur', () => {
    // в браузере потеря фокуса окном тоже ставит игру на паузу (требование площадок)
    emitApp('app-blur');
  });
  window.addEventListener('pagehide', () => {
    analytics.pause();
    analytics.flush();
    suspendGame(false);
  });
  window.addEventListener('pageshow', () => {
    analytics.resume();
    resumeGame();
  });
  // панель сводки аналитики для тестеров: откройте игру с ?stats=1
  mountStatsOverlay();
  // нативные события из Android-оболочки (MainActivity: onPause/onResume)
  window.addEventListener('gs-pause', () => suspendGame(false));
  window.addEventListener('gs-resume', () => resumeGame());
  window.addEventListener(
    'pointerdown',
    () => {
      if (document.visibilityState === 'visible') audio.resume();
    },
    { passive: true },
  );
}

void start();

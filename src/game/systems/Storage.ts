/**
 * Слой хранения прогресса.
 *
 * Сейчас поддерживаются:
 *  - localStorage (обычный браузер / GitHub Pages / WebView);
 *  - Яндекс Игры (window.YaGames → player.setData/getData, с фолбэком в localStorage);
 *  - VK Mini Apps (window.vkBridge → VKWebAppStorageSet/Get).
 *
 * Чтобы подключить площадку, достаточно добавить её SDK в index.html —
 * игра сама обнаружит его при старте. Интерфейс StorageAdapter намеренно
 * минимальный, чтобы позже добавить облачные сейвы и рекламу без правок геймплея.
 */

export interface StorageAdapter {
  readonly name: 'local' | 'memory' | 'yandex' | 'vk';
  load(): Promise<string | null>;
  save(data: string): Promise<void>;
  flush(): Promise<void>;
}

const SAVE_KEY = 'grooming-salon-save-v1';

function getLocalStorage(): Storage | null {
  try {
    const ls = window.localStorage;
    const probe = '__gs_probe__';
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return ls;
  } catch {
    return null;
  }
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly name = 'local' as const;
  private ls: Storage | null = getLocalStorage();

  async load(): Promise<string | null> {
    try {
      return this.ls?.getItem(SAVE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  async save(data: string): Promise<void> {
    try {
      this.ls?.setItem(SAVE_KEY, data);
    } catch {
      /* переполнение квоты или приватный режим — не роняем игру */
    }
  }

  async flush(): Promise<void> {
    /* localStorage синхронный */
  }
}

export class MemoryAdapter implements StorageAdapter {
  readonly name = 'memory' as const;
  private data: string | null = null;

  async load(): Promise<string | null> {
    return this.data;
  }

  async save(data: string): Promise<void> {
    this.data = data;
  }

  async flush(): Promise<void> {
    /* ничего */
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnySdk = any;

/** Яндекс Игры: player.getData/setData + локальная копия на случай офлайна. */
class YandexStorageAdapter implements StorageAdapter {
  readonly name = 'yandex' as const;
  private local = new LocalStorageAdapter();

  constructor(private player: AnySdk) {}

  async load(): Promise<string | null> {
    try {
      const data = await this.player.getData(['save']);
      if (data && typeof data.save === 'string' && data.save.length > 0) return data.save;
    } catch {
      /* нет доступа к облаку — берём локальную копию */
    }
    return this.local.load();
  }

  async save(data: string): Promise<void> {
    await this.local.save(data);
    try {
      await this.player.setData({ save: data }, false);
    } catch {
      /* попробуем в следующий раз */
    }
  }

  async flush(): Promise<void> {
    try {
      await this.local.flush();
    } catch {
      /* ignore */
    }
  }
}

/** VK Mini Apps: VKWebAppStorageSet/Get (лимит 4096 байт на ключ). */
class VKStorageAdapter implements StorageAdapter {
  readonly name = 'vk' as const;
  private local = new LocalStorageAdapter();

  constructor(private bridge: AnySdk) {}

  async load(): Promise<string | null> {
    try {
      const res = await this.bridge.send('VKWebAppStorageGet', { keys: ['save'] });
      const keys: Array<{ key: string; value: string }> = res?.keys ?? [];
      const found = keys.find((k) => k.key === 'save');
      if (found && found.value) return found.value;
    } catch {
      /* offline */
    }
    return this.local.load();
  }

  async save(data: string): Promise<void> {
    await this.local.save(data);
    try {
      await this.bridge.send('VKWebAppStorageSet', { key: 'save', value: data.slice(0, 4000) });
    } catch {
      /* ignore */
    }
  }

  async flush(): Promise<void> {
    /* VK сохраняет сразу */
  }
}

export interface PlatformInfo {
  platform: 'web' | 'yandex' | 'vk';
  adapter: StorageAdapter;
  sdk: AnySdk | null;
}

/**
 * Определяет площадку по наличию SDK и возвращает подходящий адаптер хранения.
 * Никогда не бросает исключений — в худшем случае вернёт localStorage/memory.
 */
export async function initPlatform(): Promise<PlatformInfo> {
  const w = window as AnySdk;

  if (w.YaGames && typeof w.YaGames.init === 'function') {
    try {
      const sdk = await w.YaGames.init();
      const player = await sdk.getPlayer({ scopes: false });
      if (player) {
        return { platform: 'yandex', adapter: new YandexStorageAdapter(player), sdk };
      }
    } catch {
      /* SDK есть, но не инициализировался (например, открыто вне площадки) */
    }
  }

  if (w.vkBridge && typeof w.vkBridge.send === 'function') {
    try {
      await w.vkBridge.send('VKWebAppInit');
      return { platform: 'vk', adapter: new VKStorageAdapter(w.vkBridge), sdk: w.vkBridge };
    } catch {
      /* ignore */
    }
  }

  if (getLocalStorage()) {
    return { platform: 'web', adapter: new LocalStorageAdapter(), sdk: null };
  }
  return { platform: 'web', adapter: new MemoryAdapter(), sdk: null };
}

/**
 * Хуки жизненного цикла площадок (пригодятся для Яндекс Игр / VK):
 * сообщают, что игра готова и что идёт активный геймплей.
 */
export class PlatformHooks {
  constructor(private info: PlatformInfo) {}

  get platform(): PlatformInfo['platform'] {
    return this.info.platform;
  }

  ready(): void {
    try {
      if (this.info.platform === 'yandex' && this.info.sdk?.features?.LoadingAPI) {
        this.info.sdk.features.LoadingAPI.ready();
      }
      if (this.info.platform === 'vk' && this.info.sdk) {
        void this.info.sdk.send('VKWebAppInit');
      }
    } catch {
      /* ignore */
    }
  }

  gameplayStart(): void {
    try {
      if (this.info.platform === 'yandex' && this.info.sdk?.features?.GameplayAPI) {
        this.info.sdk.features.GameplayAPI.start();
      }
    } catch {
      /* ignore */
    }
  }

  gameplayStop(): void {
    try {
      if (this.info.platform === 'yandex' && this.info.sdk?.features?.GameplayAPI) {
        this.info.sdk.features.GameplayAPI.stop();
      }
    } catch {
      /* ignore */
    }
  }

  /** Есть ли на площадке настоящая реклама (для подсказок в интерфейсе). */
  get adsAvailable(): boolean {
    return this.info.platform === 'yandex' || this.info.platform === 'vk';
  }

  /**
   * Rewarded-видео: Яндекс Игры (adv.showRewardedVideo) и VK (VKWebAppShowNativeAds).
   * Возвращает true, только если игрок досмотрел ролик до конца и награда начислена.
   * В обычном браузере / APK рекламы нет — сразу false (интерфейс покажет мягкое уведомление).
   */
  showRewarded(placementId: string): Promise<boolean> {
    const sdk = this.info.sdk;
    try {
      if (this.info.platform === 'yandex' && sdk?.adv?.showRewardedVideo) {
        return new Promise<boolean>((resolve) => {
          let rewarded = false;
          let settled = false;
          const done = (): void => {
            if (settled) return;
            settled = true;
            resolve(rewarded);
          };
          sdk.adv.showRewardedVideo({
            callbacks: {
              onOpen: () => undefined,
              onRewarded: () => {
                rewarded = true;
              },
              onClose: () => done(),
              onError: () => done(),
            },
          });
          // страховка: если площадка не вернула onClose за 90 секунд — не держим игрока
          setTimeout(done, 90000);
        });
      }
      if (this.info.platform === 'vk' && sdk?.send) {
        return Promise.resolve(
          sdk
            .send('VKWebAppShowNativeAds', { ad_format: 'reward' })
            .then((res: AnySdk) => Boolean(res?.result))
            .catch(() => false),
        );
      }
    } catch {
      /* SDK недоступен — считаем, что рекламы нет */
    }
    void placementId;
    return Promise.resolve(false);
  }

  /**
   * Межстраничная реклама (только в естественных паузах — итоги дня).
   * Возвращает управление после закрытия ролика; в браузере — сразу.
   */
  showInterstitial(): Promise<void> {
    const sdk = this.info.sdk;
    try {
      if (this.info.platform === 'yandex' && sdk?.adv?.showFullscreenAdv) {
        return new Promise<void>((resolve) => {
          let settled = false;
          const done = (): void => {
            if (settled) return;
            settled = true;
            resolve();
          };
          sdk.adv.showFullscreenAdv({ callbacks: { onClose: () => done(), onError: () => done() } });
          setTimeout(done, 30000);
        });
      }
      if (this.info.platform === 'vk' && sdk?.send) {
        return sdk
          .send('VKWebAppShowNativeAds', { ad_format: 'interstitial' })
          .then(() => undefined)
          .catch(() => undefined);
      }
    } catch {
      /* ignore */
    }
    return Promise.resolve();
  }

  /**
   * Таблица лидеров и «гости» других игроков (заглушка): сюда придёт отправка
   * результата в лидерборд площадки (например, выручка за день / мастерство).
   * Локальный рекорд уже копится в save.stats.bestDayCoins.
   */
  submitLeaderboardScore(_score: number, _meta?: Record<string, unknown>): Promise<void> {
    return Promise.resolve();
  }

  /**
   * Чтение таблицы лидеров площадки (заглушка). Пока возвращает null —
   * игра показывает локальную таблицу недели из data/social.ts; после
   * подключения SDK Яндекс Игр / VK сюда придёт реальный рейтинг игроков.
   */
  fetchLeaderboard(): Promise<Array<{ id: string; name: string; score: number }> | null> {
    return Promise.resolve(null);
  }
}

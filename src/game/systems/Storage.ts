/**
 * Слой хранения прогресса.
 *
 * Сейчас поддерживаются:
 *  - localStorage (обычный браузер / GitHub Pages / WebView);
 *  - Яндекс Игры (window.YaGames → player.setData/getData, с фолбэком в localStorage);
 *  - VK Mini Apps (window.vkBridge → VKWebAppStorageSet/Get).
 *
 * VK Bridge подключается сам (npm-пакет @vkontakte/vk-bridge), когда игра открыта
 * внутри VK / Одноклассников; SDK Яндекс Игр догружается только на доменах Яндекса.
 * На обычном сайте и в приложении RuStore используется localStorage — интернет не нужен.
 */
import { VK_CHUNK_BYTES, VK_CHUNK_PREFIX, VK_SAVE_KEY, chunkUtf8, detectVKEnv, initVKBridge, isChunkedMarker, subscribeVKBridge } from './vk';
import { analytics } from './Analytics';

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

/**
 * VK Mini Apps: VKWebAppStorageGet/Set. Один ключ хранилища VK вмещает 4096 байт,
 * поэтому большое сохранение режется на куски (<= 3600 байт) под ключами gs_c0..gs_cN,
 * а в ключ save пишется маркер {"chunks":N}. Старые сохранения (одна строка в save)
 * читаются как раньше.
 */
export class VKStorageAdapter implements StorageAdapter {
  readonly name = 'vk' as const;
  private local = new LocalStorageAdapter();

  constructor(private bridge: AnySdk) {}

  private async kvSet(key: string, value: string): Promise<void> {
    await this.bridge.send('VKWebAppStorageSet', { key, value });
  }

  private async kvGet(keys: string[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    if (keys.length === 0) return out;
    const res = await this.bridge.send('VKWebAppStorageGet', { keys });
    const list: Array<{ key: string; value: string }> = res?.keys ?? [];
    for (const k of list) out[k.key] = typeof k.value === 'string' ? k.value : '';
    return out;
  }

  async load(): Promise<string | null> {
    try {
      const one = await this.kvGet([VK_SAVE_KEY]);
      const raw = one[VK_SAVE_KEY] ?? '';
      const chunks = isChunkedMarker(raw);
      if (chunks === null) {
        if (raw) return raw;
      } else {
        const keys = Array.from({ length: chunks }, (_, i) => `${VK_CHUNK_PREFIX}${i}`);
        const parts = await this.kvGet(keys);
        const joined = keys.map((k) => parts[k] ?? '').join('');
        if (joined) return joined;
      }
    } catch {
      /* offline или нет доступа к хранилищу VK — берём локальную копию */
    }
    return this.local.load();
  }

  async save(data: string): Promise<void> {
    await this.local.save(data);
    try {
      const parts = chunkUtf8(data, VK_CHUNK_BYTES);
      if (parts.length <= 1) {
        await this.kvSet(VK_SAVE_KEY, data);
        return;
      }
      for (let i = 0; i < parts.length; i++) await this.kvSet(`${VK_CHUNK_PREFIX}${i}`, parts[i]);
      await this.kvSet(VK_SAVE_KEY, JSON.stringify({ chunks: parts.length }));
    } catch {
      /* попробуем в следующий раз */
    }
  }

  async flush(): Promise<void> {
    /* VK сохраняет сразу */
  }
}

/** На доменах Яндекс Игр SDK подключается скриптом; в остальных сборках интернет не нужен. */
function loadYandexSdk(): Promise<void> {
  return new Promise((resolve) => {
    const w = window as AnySdk;
    if (w.YaGames) {
      resolve();
      return;
    }
    let looksYandex = false;
    try {
      const host = window.location.hostname;
      looksYandex = /(^|\.)yandex\.(ru|com|net|by|kz)$/i.test(host) || /games\.s3\.yandex/i.test(host);
    } catch {
      looksYandex = false;
    }
    if (!looksYandex) {
      resolve();
      return;
    }
    try {
      const sc = document.createElement('script');
      sc.src = 'https://yandex.ru/games/sdk/v2';
      sc.async = true;
      const done = (): void => {
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(done, 2500);
      sc.onload = done;
      sc.onerror = done;
      document.head.appendChild(sc);
    } catch {
      resolve();
    }
  });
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

  // VK Mini Apps / Одноклассники: VK Bridge (внешний скрипт или npm-пакет — определяется в vk.ts)
  if (detectVKEnv() || w.vkBridge) {
    try {
      const bridge = await initVKBridge();
      if (bridge) {
        subscribeVKBridge(bridge);
        return { platform: 'vk', adapter: new VKStorageAdapter(bridge), sdk: bridge };
      }
    } catch {
      /* мост не поднялся — работаем как обычный сайт */
    }
  }

  // Яндекс Игры: SDK догружается только на доменах Яндекса
  await loadYandexSdk();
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

  if (getLocalStorage()) {
    return { platform: 'web', adapter: new LocalStorageAdapter(), sdk: null };
  }
  return { platform: 'web', adapter: new MemoryAdapter(), sdk: null };
}

/**
 * Хуки жизненного цикла площадок (пригодятся для Яндекс Игр / VK):
 * сообщают, что игра готова и что идёт активный геймплей.
 */
export interface PurchaseResult {
  ok: boolean;
  /** Идентификатор заказа площадки (для защиты от повторного начисления). */
  orderId: string;
  reason: 'ok' | 'cancel' | 'fail' | 'unsupported';
}

export class PlatformHooks {
  private bannerClosedByUser = false;
  private bannerOn = false;
  private lastInterstitialAt = 0;
  private pendingScore = 0;
  private readySent = false;

  constructor(private info: PlatformInfo) {
    try {
      window.addEventListener('gs-banner-closed', () => {
        this.bannerClosedByUser = true;
        this.bannerOn = false;
      });
    } catch {
      /* ignore */
    }
  }

  get platform(): PlatformInfo['platform'] {
    return this.info.platform;
  }

  /** Игра открыта внутри VK Mini Apps / Одноклассников. */
  get isVK(): boolean {
    return this.info.platform === 'vk' && !!this.info.sdk;
  }

  /** Первый запуск во VK: нужно показать экран согласия с правилами (требование VK Mini Apps). */
  get needsConsent(): boolean {
    return this.info.platform === 'vk';
  }

  /** Покупка виртуальных ценностей за голоса VK (только во VK Mini Apps). */
  get paymentsAvailable(): boolean {
    return this.info.platform === 'vk' && !!this.info.sdk?.send;
  }

  /** Социальные механики VK: рекорды, приглашение друзей, «поделиться». */
  get socialAvailable(): boolean {
    return this.info.platform === 'vk' && !!this.info.sdk?.send;
  }

  /** Инициализация площадки при запуске: VK Bridge шлёт VKWebAppInit. */
  ready(): void {
    try {
      if (this.info.platform === 'vk' && this.info.sdk) {
        void this.info.sdk.send('VKWebAppInit');
      }
    } catch {
      /* ignore */
    }
  }

  /**
   * Игра действительно загружена и показывает меню. Требование Яндекс Игр: LoadingAPI.ready()
   * вызывается, когда игрок уже может взаимодействовать с игрой (v1.20: раньше звали сразу после
   * создания Phaser.Game — до готовности меню, и лоадер площадки исчезал на пустом экране).
   */
  gameReady(): void {
    if (this.readySent) return;
    this.readySent = true;
    try {
      if (this.info.platform === 'yandex' && this.info.sdk?.features?.LoadingAPI) {
        this.info.sdk.features.LoadingAPI.ready();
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

  /** Отладочный флаг рекламы (для автотестов): null — по площадке, true/false — принудительно. */
  private adsForce: boolean | null = null;

  /** Принудительно включить/выключить рекламу в тестах. */
  setDebugAds(v: boolean | null): void {
    this.adsForce = v;
  }

  /** Есть ли на площадке настоящая реклама (для подсказок и кнопок в интерфейсе). */
  get adsAvailable(): boolean {
    if (this.adsForce !== null) return this.adsForce;
    return this.info.platform === 'yandex' || this.info.platform === 'vk';
  }

  /**
   * Rewarded-видео: Яндекс Игры (adv.showRewardedVideo) и VK (VKWebAppShowNativeAds).
   * Возвращает true, только если игрок досмотрел ролик до конца и награда начислена.
   * В обычном браузере / APK рекламы нет — сразу false (интерфейс покажет мягкое уведомление).
   */
  showRewarded(placementId: string): Promise<boolean> {
    // v1.22: обезличенный учёт запросов рекламы (локально, без сети)
    analytics.track('ad_request', { [String(placementId).replace(/[^a-z0-9_]/gi, '_')]: 1 });
    const settle = (ok: boolean): boolean => {
      analytics.track(ok ? 'ad_rewarded' : 'ad_unavailable');
      return ok;
    };
    return this.showRewardedRaw(placementId).then(settle, () => settle(false));
  }

  private showRewardedRaw(placementId: string): Promise<boolean> {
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
   * Не чаще раза в 60 секунд (требование VK: не чаще раза в 30 с и не подряд).
   * Возвращает управление после закрытия ролика; в браузере — сразу.
   */
  showInterstitial(): Promise<void> {
    const sdk = this.info.sdk;
    const now = Date.now();
    if (now - this.lastInterstitialAt < 60000) return Promise.resolve();
    try {
      if (this.info.platform === 'yandex' && sdk?.adv?.showFullscreenAdv) {
        this.lastInterstitialAt = now;
        analytics.track('interstitial');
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
        this.lastInterstitialAt = now;
        analytics.track('interstitial');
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

  /* ------------------------- Баннер в меню ------------------------- */

  /** Можно ли показать баннер (есть реклама на площадке и игрок его не закрывал). */
  get canShowBanner(): boolean {
    return this.adsAvailable && !this.bannerClosedByUser;
  }

  get bannerVisible(): boolean {
    return this.bannerOn;
  }

  /**
   * Баннер площадки внизу экрана (только в главном меню, вне геймплея).
   * VK: VKWebAppShowBannerAd с layout_type «resize» — площадка сама подгоняет высоту под игру.
   */
  async showBanner(): Promise<boolean> {
    if (!this.canShowBanner || this.bannerOn) return false;
    const sdk = this.info.sdk;
    try {
      if (this.info.platform === 'vk' && sdk?.send) {
        const res = await sdk.send('VKWebAppShowBannerAd', {
          banner_location: 'bottom',
          layout_type: 'resize',
          can_close: true,
          height_type: 'compact',
        });
        this.bannerOn = Boolean(res?.result);
        return this.bannerOn;
      }
      if (this.info.platform === 'yandex' && sdk?.adv?.showBannerAdv) {
        await sdk.adv.showBannerAdv();
        this.bannerOn = true;
        return true;
      }
    } catch {
      /* баннера нет — просто не показываем */
    }
    return false;
  }

  async hideBanner(): Promise<void> {
    if (!this.bannerOn) return;
    this.bannerOn = false;
    const sdk = this.info.sdk;
    try {
      if (this.info.platform === 'vk' && sdk?.send) await sdk.send('VKWebAppHideBannerAd');
      else if (this.info.platform === 'yandex' && sdk?.adv?.hideBannerAdv) await sdk.adv.hideBannerAdv();
    } catch {
      /* ignore */
    }
  }

  /**
   * Открывает внешнюю ссылку (сообщество игры, поддержка) с учётом площадки:
   * во VK Mini Apps — встроенным браузером (VKWebAppOpenWebView), иначе — новой вкладкой.
   */
  openExternal(url: string): void {
    if (!url) return;
    if (this.info.platform === 'vk' && this.info.sdk?.send) {
      try {
        void Promise.resolve(this.info.sdk.send('VKWebAppOpenWebView', { url })).catch(() => {
          try {
            window.open(url, '_blank', 'noopener');
          } catch {
            /* ignore */
          }
        });
        return;
      } catch {
        /* ignore — уходим в обычный window.open */
      }
    }
    try {
      window.open(url, '_blank', 'noopener');
    } catch {
      /* ignore */
    }
  }

  /* ------------------------- Соц. механики VK ------------------------- */

  /** «Поделиться» (VKWebAppShare). Без бонусов и навязчивых окон. */
  async share(): Promise<boolean> {
    const sdk = this.info.sdk;
    if (this.info.platform !== 'vk' || !sdk?.send) return false;
    try {
      await sdk.send('VKWebAppShare', {});
      return true;
    } catch {
      return false;
    }
  }

  /** Пригласить друзей в игру (VKWebAppShowInviteBox). */
  async inviteFriends(): Promise<boolean> {
    const sdk = this.info.sdk;
    if (this.info.platform !== 'vk' || !sdk?.send) return false;
    try {
      const res = await sdk.send('VKWebAppShowInviteBox', {});
      return Boolean(res?.success);
    } catch {
      return false;
    }
  }

  /** Родная таблица рекордов VK (VKWebAppShowLeaderBoardBox) с результатом игрока. */
  async showLeaderboard(score?: number): Promise<boolean> {
    const sdk = this.info.sdk;
    if (this.info.platform !== 'vk' || !sdk?.send) return false;
    const value = Math.max(0, Math.round(score ?? this.pendingScore));
    try {
      const res = await sdk.send('VKWebAppShowLeaderBoardBox', { user_result: value });
      return Boolean(res?.success);
    } catch {
      return false;
    }
  }

  /**
   * Покупка виртуального набора за голоса VK (VKWebAppShowOrderBox).
   * Товар настраивается в панели управления приложением VK (ключ товара = item).
   */
  async purchaseItem(item: string): Promise<PurchaseResult> {
    const sdk = this.info.sdk;
    if (this.info.platform !== 'vk' || !sdk?.send) return { ok: false, orderId: '', reason: 'unsupported' };
    try {
      const res = await sdk.send('VKWebAppShowOrderBox', { type: 'item', item });
      if (res?.status === 'success') return { ok: true, orderId: String(res.order_id ?? ''), reason: 'ok' };
      return { ok: false, orderId: '', reason: res?.status === 'cancel' ? 'cancel' : 'fail' };
    } catch {
      return { ok: false, orderId: '', reason: 'fail' };
    }
  }

  /**
   * Лучший результат игрока для рекордов (VKWebAppShowLeaderBoardBox получает его при показе).
   * Локальный рекорд — save.stats.bestDayCoins.
   */
  submitLeaderboardScore(score: number, _meta?: Record<string, unknown>): Promise<void> {
    if (Number.isFinite(score)) this.pendingScore = Math.max(this.pendingScore, Math.round(score));
    return Promise.resolve();
  }

  get bestScore(): number {
    return this.pendingScore;
  }

  /**
   * Чтение таблицы лидеров площадки. Во VK рейтинг показывается родным окном
   * (см. showLeaderboard), поэтому здесь null — игра рисует локальную таблицу недели.
   */
  fetchLeaderboard(): Promise<Array<{ id: string; name: string; score: number }> | null> {
    return Promise.resolve(null);
  }
}

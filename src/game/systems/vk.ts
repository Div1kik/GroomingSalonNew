/**
 * Интеграция с VK Mini Apps (Этап 4, v1.14): обнаружение запуска внутри VK / OK,
 * инициализация VK Bridge (npm-пакет @vkontakte/vk-bridge, подключается динамически),
 * подписка на события скрытия/показа приложения и закрытия баннера, а также
 * перенос больших сохранений в несколько ключей хранилища VK (лимит 4096 байт на ключ).
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyBridge = any;

/** Запущено ли приложение внутри VK / Одноклассников (по параметрам запуска, referrer или родителю). */
export function detectVKEnv(): boolean {
  try {
    const q = `${window.location.search}${window.location.hash}`;
    if (/(?:^|[?#&])(vk_app_id|vk_user_id|vk_ref|vk_platform|vk_language|vk_access_token_settings|vk_is_app_user|vk_ts)=/.test(q)) return true;
  } catch {
    /* ignore */
  }
  try {
    if (/vk\.(com|ru)|vk-apps\.com|vk\.me|ok\.ru|odnoklassniki\.ru/i.test(document.referrer || '')) return true;
  } catch {
    /* ignore */
  }
  try {
    const anc = window.location.ancestorOrigins;
    if (anc) {
      for (let i = 0; i < anc.length; i++) {
        if (/vk\.(com|ru)|vk-apps\.com|ok\.ru|odnoklassniki\.ru/i.test(anc[i])) return true;
      }
    }
  } catch {
    /* ignore */
  }
  return false;
}

/**
 * Режет строку на куски не длиннее maxBytes байт в UTF-8, не разрывая суррогатные пары.
 * Нужно для хранилища VK: один ключ VKWebAppStorageSet вмещает 4096 байт.
 */
export function chunkUtf8(text: string, maxBytes: number): string[] {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let curBytes = 0;
  for (const ch of text) {
    const b = enc.encode(ch).length;
    if (curBytes + b > maxBytes && cur.length > 0) {
      out.push(cur);
      cur = '';
      curBytes = 0;
    }
    cur += ch;
    curBytes += b;
  }
  if (cur.length > 0 || out.length === 0) out.push(cur);
  return out;
}

/** Служебные ключи хранилища VK для «склеенного» сохранения. */
export const VK_SAVE_KEY = 'save';
export const VK_CHUNK_PREFIX = 'gs_c';
export const VK_CHUNK_BYTES = 3600;

/** Маркер многоключевого сохранения: {"chunks":N}. */
export function isChunkedMarker(value: string): number | null {
  if (!value || value[0] !== '{' || value.indexOf('"chunks"') < 0 || value.length > 64) return null;
  try {
    const o = JSON.parse(value) as { chunks?: unknown };
    if (typeof o.chunks === 'number' && Number.isInteger(o.chunks) && o.chunks >= 0 && o.chunks <= 64) return o.chunks;
  } catch {
    /* не маркер */
  }
  return null;
}

/**
 * Подключает VK Bridge: при наличии внешнего скрипта (window.vkBridge) используется он
 * (удобно для тестов и интеграций), иначе — npm-пакет @vkontakte/vk-bridge.
 * Возвращает объект моста или null, если инициализация не удалась.
 */
export async function initVKBridge(): Promise<AnyBridge | null> {
  const w = window as AnyBridge;
  if (w.vkBridge && typeof w.vkBridge.send === 'function') {
    try {
      await w.vkBridge.send('VKWebAppInit');
      return w.vkBridge;
    } catch {
      return null;
    }
  }
  if (!detectVKEnv()) return null;
  try {
    const mod = (await import('@vkontakte/vk-bridge')) as AnyBridge;
    const bridge: AnyBridge = mod?.default ?? mod?.bridge;
    if (!bridge || typeof bridge.send !== 'function') return null;
    await bridge.send('VKWebAppInit');
    return bridge;
  } catch {
    return null;
  }
}

let subscribed = false;

/**
 * Подписка на события VK Bridge: скрытие/показ приложения превращаются в те же
 * события gs-pause / gs-resume, что и у Android-оболочки (звук и игра встают на паузу),
 * а закрытие баннера игроком запоминается, чтобы не показывать его снова.
 */
export function subscribeVKBridge(bridge: AnyBridge): void {
  if (subscribed || !bridge || typeof bridge.subscribe !== 'function') return;
  subscribed = true;
  try {
    bridge.subscribe((e: AnyBridge) => {
      const type = e?.detail?.type;
      if (type === 'VKWebAppViewHide') window.dispatchEvent(new Event('gs-pause'));
      else if (type === 'VKWebAppViewRestore') window.dispatchEvent(new Event('gs-resume'));
      else if (type === 'VKWebAppBannerAdClosedByUser') window.dispatchEvent(new Event('gs-banner-closed'));
    });
  } catch {
    /* ignore */
  }
}

/**
 * Локализация игры (v1.23): русский (основной язык, тексты в коде) и английский.
 *
 * Ключ перевода — сам русский текст (он же остаётся текстом для русской версии).
 * Английские переводы лежат в `locales/en.ts` (собраны из нескольких частей).
 * Подстановки в строках — {0}, {1}, … (позиционные параметры второго аргумента).
 *
 * Язык выбирается один раз при загрузке страницы:
 *  1) параметр адреса `?lang=ru|en` (например, для тестов);
 *  2) выбор игрока (localStorage, кнопка в настройках);
 *  3) язык площадки (vk_language у VK Mini Apps) или браузера;
 *     русский — для ru/be/uk/kk/ky/uz/tg/hy/az, иначе английский.
 *
 * Смена языка перезагружает страницу: так все экраны и данные гарантированно
 * пересобираются на новом языке без рассинхрона.
 */
import { EN } from './locales/en';

export type Lang = 'ru' | 'en';

export const LANG_STORAGE_KEY = 'grooming-salon-lang';

/** Языки, для которых показываем русскую версию. */
const RU_PREFIX = /^(ru|be|uk|kk|ky|uz|tg|hy|az)/i;

function readUrlLang(): Lang | null {
  try {
    const v = new URLSearchParams(window.location.search).get('lang');
    return v === 'ru' || v === 'en' ? v : null;
  } catch {
    return null;
  }
}

function readStoredLang(): Lang | null {
  try {
    const v = window.localStorage.getItem(LANG_STORAGE_KEY);
    return v === 'ru' || v === 'en' ? v : null;
  } catch {
    return null;
  }
}

function readEnvLang(): Lang {
  try {
    const q = `${window.location.search}${window.location.hash}`;
    const m = q.match(/(?:^|[?#&])vk_language=([a-z_]+)/i);
    const nav = m ? m[1] : (typeof navigator !== 'undefined' ? navigator.language : 'ru') || 'ru';
    return RU_PREFIX.test(nav) ? 'ru' : 'en';
  } catch {
    return 'ru';
  }
}

function detectLang(): Lang {
  return readUrlLang() ?? readStoredLang() ?? readEnvLang();
}

let current: Lang = detectLang();

export function getLang(): Lang {
  return current;
}

/** Запоминает выбранный язык; применяется после перезагрузки страницы. */
export function setLang(lang: Lang): void {
  current = lang;
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* ignore — приватный режим без хранилища */
  }
}

/** Смена языка с перезапуском интерфейса. */
export function switchLangAndReload(lang: Lang): void {
  setLang(lang);
  try {
    // выбор игрока важнее параметра ?lang=… в адресе — убираем его, чтобы после перезагрузки
    // не вернулся прежний язык
    const u = new URL(window.location.href);
    if (u.searchParams.has('lang')) {
      u.searchParams.delete('lang');
      window.history.replaceState(null, '', u.toString());
    }
  } catch {
    /* ignore */
  }
  try {
    window.location.reload();
  } catch {
    /* ignore */
  }
}

/**
 * Перевод строки. Первый аргумент — русский текст (он же ключ в английском словаре),
 * необязательные params подставляются вместо {0}, {1}, … в обоих языках.
 */
export function i18n(ru: string, params?: Array<string | number | boolean | null | undefined>): string {
  let s: string = ru;
  if (current === 'en') {
    const en = EN[ru];
    if (en !== undefined) s = en;
  }
  if (params && params.length > 0 && s.indexOf('{') >= 0) {
    s = s.replace(/\{(\d+)\}/g, (m, idx: string) => {
      const v = params[Number(idx)];
      return v === undefined || v === null ? '' : String(v);
    });
  }
  return s;
}

let ruByEn: Map<string, string> | null = null;

/**
 * Канонический русский ключ строки — для хранения в сохранении (альбом пород и т. п.),
 * чтобы данные не зависели от языка: если строка уже русский ключ словаря — она и есть,
 * если английский перевод — возвращается его русский ключ. Показывать потом через i18n().
 */
export function canonicalRu(text: string): string {
  if (Object.prototype.hasOwnProperty.call(EN, text)) return text;
  if (!ruByEn) {
    ruByEn = new Map();
    for (const [ru, en] of Object.entries(EN)) {
      if (!ruByEn.has(en)) ruByEn.set(en, ru);
    }
  }
  return ruByEn.get(text) ?? text;
}

/**
 * Нижний регистр для русского текста; в английском регистр сохраняется —
 * породы и названия остаются с заглавной буквы («British Shorthair», а не «british shorthair»).
 */
export function lc(text: string): string {
  return current === 'ru' ? text.toLowerCase() : text;
}

/** Языки для меню настроек: подпись кнопки на текущем языке. */
export function langName(): string {
  if (current === 'en') return 'English';
  return 'Русский';
}

// Атрибут lang документа, заголовок вкладки и описание страницы — под выбранный язык.
try {
  document.documentElement.lang = current;
  if (current === 'en') {
    document.title = i18n('Груминг-салон «Лапки и бантики»');
    const md = document.querySelector('meta[name="description"]');
    if (md) {
      md.setAttribute(
        'content',
        i18n('Груминг-салон «Лапки и бантики» — уютная 2D-игра от Easy Dopamine Games: стрижка, мытьё, сушка и забота о питомцах.'),
      );
    }
    const appTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appTitle) appTitle.setAttribute('content', i18n('Лапки и бантики'));
  }
} catch {
  /* ignore */
}

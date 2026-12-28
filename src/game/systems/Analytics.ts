import { i18n } from '../i18n';
/**
 * Локальная продуктовая аналитика (v1.22).
 *
 * Считает воронку первого опыта и ключевые события (визиты, дни, уровни, покупки,
 * мини-игры, энергия, реклама, ошибки) и хранит только обезличенные счётчики
 * на устройстве игрока (localStorage, ключ `grooming-salon-analytics-v1`).
 * Никаких сетевых запросов, идентификаторов и персональных данных нет —
 * это согласуется с политикой конфиденциальности («без сторонних трекеров»).
 *
 * Как смотреть:
 *   __GS_DEBUG__.analytics.report()   — сводка воронки и счётчиков (консоль)
 *   __GS_DEBUG__.analytics.export()   — JSON для разработчика
 *   ?stats=1 в адресе страницы       — панель со сводкой поверх игры (для тестеров)
 *   __GS_DEBUG__.analytics.reset()    — очистить локальную статистику
 */

export type AnalyticsProps = Record<string, number | string | boolean>;

export interface AnalyticsState {
  v: number;
  /** Сколько раз запускали игру (сессий). */
  sessions: number;
  firstAt: number;
  lastAt: number;
  /** Дни активности (YYYY-MM-DD, последние 60). */
  activeDays: string[];
  /** Суммарное время в игре, мс (сессии, завершённые уходом со страницы). */
  totalMs: number;
  /** Счётчики событий за всё время. */
  counters: Record<string, number>;
  /** Событие → номер сессии, в которой оно случилось впервые. */
  firstSession: Record<string, number>;
  /** Событие → сколько мс прошло от старта сессии до первого срабатывания. */
  firstElapsedMs: Record<string, number>;
  /** Последние события: [время, имя]. */
  events: Array<[number, string]>;
  /** Накопленное время текущей сессии (сбрасывается при старте). */
  lastSessionMs: number;
}

export interface AnalyticsReport {
  sessions: number;
  daysActive: number;
  /** Вернулся ли игрок на следующий календарный день после первого запуска. */
  returnedNextDay: boolean;
  activeDays: string[];
  avgSessionSec: number;
  totalMin: number;
  counters: Record<string, number>;
  firstSession: Record<string, number>;
  funnel: {
    menuReadyMs: number | null;
    firstVisitSec: number | null;
    firstDaySec: number | null;
    firstMinigameSec: number | null;
    firstPurchaseSec: number | null;
    visitDone: number;
    dayDone: number;
    daysMax: number;
    levelMax: number;
    visitsPerSession: number;
  };
  eventsLast: Array<[number, string]>;
}

const KEY = 'grooming-salon-analytics-v1';

function emptyState(): AnalyticsState {
  return {
    v: 1,
    sessions: 0,
    firstAt: 0,
    lastAt: 0,
    activeDays: [],
    totalMs: 0,
    counters: {},
    firstSession: {},
    firstElapsedMs: {},
    events: [],
    lastSessionMs: 0,
  };
}

function dayKey(ts: number): string {
  const d = new Date(ts);
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function dayAfter(key: string): string {
  const p = key.split('-').map(Number);
  if (p.length !== 3 || p.some(Number.isNaN)) return '';
  const ts = new Date(p[0], p[1] - 1, p[2]).getTime() + 86400000;
  return dayKey(ts);
}

function loadState(): AnalyticsState {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyState();
    const j = JSON.parse(raw) as Partial<AnalyticsState>;
    const st = emptyState();
    st.sessions = Math.max(0, Math.round(Number(j.sessions) || 0));
    st.firstAt = Math.max(0, Number(j.firstAt) || 0);
    st.lastAt = Math.max(0, Number(j.lastAt) || 0);
    st.activeDays = Array.isArray(j.activeDays) ? j.activeDays.filter((x): x is string => typeof x === 'string').slice(-60) : [];
    st.totalMs = Math.max(0, Number(j.totalMs) || 0);
    if (j.counters && typeof j.counters === 'object') {
      for (const [k, v] of Object.entries(j.counters)) {
        if (typeof v === 'number' && Number.isFinite(v)) st.counters[k] = Math.max(0, Math.round(v));
      }
    }
    if (j.firstSession && typeof j.firstSession === 'object') {
      for (const [k, v] of Object.entries(j.firstSession)) if (typeof v === 'number' && Number.isFinite(v)) st.firstSession[k] = Math.round(v);
    }
    if (j.firstElapsedMs && typeof j.firstElapsedMs === 'object') {
      for (const [k, v] of Object.entries(j.firstElapsedMs)) if (typeof v === 'number' && Number.isFinite(v)) st.firstElapsedMs[k] = Math.round(v);
    }
    if (Array.isArray(j.events)) {
      st.events = j.events
        .filter((e): e is [number, string] => Array.isArray(e) && typeof e[0] === 'number' && typeof e[1] === 'string')
        .slice(-80);
    }
    return st;
  } catch {
    return emptyState();
  }
}

class Analytics {
  private st: AnalyticsState = emptyState();
  private started = false;
  private sessionStart = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** События, которые не пишутся чаще раза в минуту (защита от раздувания, например ошибки). */
  private throttled: Record<string, number> = {};

  get enabled(): boolean {
    return this.started;
  }

  /** Запуск сессии: загружает накопленные счётчики, отмечает день активности. */
  start(platform: string): void {
    if (this.started) return;
    this.st = loadState();
    const now = Date.now();
    if (!this.st.firstAt) this.st.firstAt = now;
    this.st.lastAt = now;
    this.st.sessions += 1;
    this.st.lastSessionMs = 0;
    const today = dayKey(now);
    if (!this.st.activeDays.includes(today)) {
      this.st.activeDays.push(today);
      if (this.st.activeDays.length > 60) this.st.activeDays.splice(0, this.st.activeDays.length - 60);
    }
    this.sessionStart = typeof performance !== 'undefined' ? performance.now() : 0;
    this.started = true;
    this.track('app_open', { platform, returning: this.st.sessions > 1 ? 1 : 0 });
  }

  /** Записать событие (только счётчик и факт «впервые в сессии N»). */
  track(name: string, props?: AnalyticsProps): void {
    if (!this.started) return;
    this.st.counters[name] = (this.st.counters[name] ?? 0) + 1;
    if (this.st.firstSession[name] === undefined) {
      this.st.firstSession[name] = this.st.sessions;
      try {
        this.st.firstElapsedMs[name] = Math.round(performance.now() - this.sessionStart);
      } catch {
        this.st.firstElapsedMs[name] = 0;
      }
    }
    this.st.events.push([Date.now(), name]);
    if (this.st.events.length > 80) this.st.events.splice(0, this.st.events.length - 80);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        const key = `${name}.${k}`;
        if (typeof v === 'number' && Number.isFinite(v)) {
          // числовые параметры суммируем и запоминаем максимум отдельным счётчиком
          this.st.counters[key] = (this.st.counters[key] ?? 0) + Math.round(v);
          const mk = `${key}.max`;
          this.st.counters[mk] = Math.max(this.st.counters[mk] ?? 0, Math.round(v));
        }
      }
    }
    this.scheduleSave();
  }

  /** Событие с ограничением частоты (не чаще раза в 60 секунд) — например, ошибки. */
  trackThrottled(name: string, windowMs = 60000): void {
    if (!this.started) return;
    const now = Date.now();
    if (now - (this.throttled[name] ?? 0) < windowMs) return;
    this.throttled[name] = now;
    this.track(name);
  }

  /** Уход в фон / скрытие вкладки: добавляем время сессии и сохраняем. */
  pause(): void {
    if (!this.started) return;
    try {
      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      const add = Math.max(0, now - this.sessionStart);
      this.sessionStart = now;
      this.st.totalMs += add;
      this.st.lastSessionMs += add;
    } catch {
      /* ignore */
    }
    this.saveNow();
  }

  /** Возврат на страницу: продолжаем отсчёт времени сессии. */
  resume(): void {
    if (!this.started) return;
    this.sessionStart = typeof performance !== 'undefined' ? performance.now() : 0;
  }

  /** Сводка для разработчика: воронка первого опыта, удержание по дням, счётчики. */
  report(): AnalyticsReport {
    const st = this.st;
    const c = st.counters;
    const firstDay = st.activeDays[0] ?? '';
    const daysPlayed = Math.max(0, Math.round(c['day_done'] ?? 0));
    return {
      sessions: st.sessions,
      daysActive: st.activeDays.length,
      returnedNextDay: firstDay !== '' && st.activeDays.includes(dayAfter(firstDay)),
      activeDays: [...st.activeDays],
      avgSessionSec: st.sessions > 0 ? Math.round(st.totalMs / st.sessions / 1000) : 0,
      totalMin: Math.round(st.totalMs / 60000),
      counters: { ...c },
      firstSession: { ...st.firstSession },
      funnel: {
        menuReadyMs: st.firstElapsedMs['menu_ready'] ?? null,
        firstVisitSec: st.firstElapsedMs['visit_done'] !== undefined ? Math.round(st.firstElapsedMs['visit_done'] / 1000) : null,
        firstDaySec: st.firstElapsedMs['day_done'] !== undefined ? Math.round(st.firstElapsedMs['day_done'] / 1000) : null,
        firstMinigameSec: st.firstElapsedMs['minigame_start'] !== undefined ? Math.round(st.firstElapsedMs['minigame_start'] / 1000) : null,
        firstPurchaseSec: st.firstElapsedMs['purchase'] !== undefined ? Math.round(st.firstElapsedMs['purchase'] / 1000) : null,
        visitDone: Math.round(c['visit_done'] ?? 0),
        dayDone: daysPlayed,
        daysMax: Math.round(c['day_done.day.max'] ?? 0),
        levelMax: Math.round(c['level_up.level.max'] ?? 1),
        visitsPerSession: st.sessions > 0 ? Math.round(((c['visit_done'] ?? 0) / st.sessions) * 10) / 10 : 0,
      },
      eventsLast: st.events.slice(-30).map((e) => [e[0], e[1]] as [number, string]),
    };
  }

  export(): string {
    return JSON.stringify({ state: this.st, report: this.report() }, null, 2);
  }

  reset(): void {
    this.st = emptyState();
    try {
      window.localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }

  private scheduleSave(): void {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.saveNow();
    }, 900);
  }

  private saveNow(): void {
    if (!this.started) return;
    try {
      this.st.lastAt = Date.now();
      window.localStorage.setItem(KEY, JSON.stringify(this.st));
    } catch {
      /* приватный режим / переполнение — статистика не критична */
    }
  }

  /** Сбросить отложенную запись (pagehide). */
  flush(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.saveNow();
  }
}

export const analytics = new Analytics();

/** DOM-панель со сводкой аналитики (`?stats=1`) — для тестеров, без девтулзов. */
export function mountStatsOverlay(): void {
  if (typeof document === 'undefined') return;
  let url = '';
  try {
    url = window.location.search || '';
  } catch {
    url = '';
  }
  if (!/[?&](stats|analytics)=1/.test(url)) return;
  if (document.getElementById('gs-stats')) return;
  const el = document.createElement('pre');
  el.id = 'gs-stats';
  el.style.cssText = [
    'position:fixed',
    'top:8px',
    'right:8px',
    'z-index:99999',
    'max-width:360px',
    'max-height:70vh',
    'overflow:auto',
    'margin:0',
    'padding:10px 12px',
    'border-radius:12px',
    'background:rgba(40,24,36,0.86)',
    'color:#fff',
    'font:11px/1.4 ui-monospace,Consolas,monospace',
    'white-space:pre-wrap',
    'pointer-events:none',
  ].join(';');
  document.body.appendChild(el);
  const paint = (): void => {
    try {
      const r = analytics.report();
      el.textContent =
        i18n('СЕССИИ: {0} · дней: {1} · возврат D1: {2}\n', [r.sessions, r.daysActive, r.returnedNextDay ? i18n('да') : i18n('нет')]) +
        i18n('ср. сессия: {0} с · всего: {1} мин\n', [r.avgSessionSec, r.totalMin]) +
        i18n('меню готово: {0} мс · 1-й визит: {1} с\n', [r.funnel.menuReadyMs ?? '—', r.funnel.firstVisitSec ?? '—']) +
        i18n('1-й день: {0} с · 1-я мини-игра: {1} с\n', [r.funnel.firstDaySec ?? '—', r.funnel.firstMinigameSec ?? '—']) +
        i18n('визитов: {0} · дней: {1} · макс. ур.: {2}\n', [r.funnel.visitDone, r.funnel.dayDone, r.funnel.levelMax]) +
        i18n('счётчики: {0}', [JSON.stringify(r.counters)]);
    } catch {
      el.textContent = 'analytics error';
    }
  };
  paint();
  setInterval(paint, 2000);
}

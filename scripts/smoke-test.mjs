/**
 * Smoke-тест игры «Груминг-салон «Лапки и бантики»».
 *
 * Поднимает локальный статический сервер над dist/ (по пути /GroomingSalonNew/,
 * как на GitHub Pages), открывает игру в headless-Chrome (playwright-core),
 * реальными кликами и перетаскиваниями проходит основной цикл:
 * меню и ежедневный подарок → клиент → индивидуальный маршрут ухода (глазки/ушки,
 * коготки, стрижка, ножницы, мытьё, уходовое средство, вытирание, сушка) → награда
 * и реклама ×2 → «свободная минутка» → магазин → задания → пауза → ремонт →
 * перезагрузка (сохранение и пассивный доход) → итоги дня → мобильный вид.
 * Скриншоты складываются в test-output/.
 *
 * Запуск:  npm run build && npm run test:smoke
 * Переменные: CHROME_PATH — путь к Chrome/Chromium (необязательно).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const OUT = path.join(ROOT, 'test-output');
const BASE = '/GroomingSalonNew/';

fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      try {
        let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        if (!urlPath.startsWith(BASE)) {
          res.writeHead(404);
          res.end('not found');
          return;
        }
        urlPath = urlPath.slice(BASE.length);
        if (urlPath === '' || urlPath.endsWith('/')) urlPath += 'index.html';
        const filePath = path.join(DIST, urlPath);
        if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          res.writeHead(404);
          res.end('not found');
          return;
        }
        res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('Не найден Chrome/Chromium. Укажите CHROME_PATH.');
}

const results = [];
let failures = 0;
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failures++;
  console.log(`${ok ? '  ✔' : '  ✘'} ${name}${detail ? ` — ${detail}` : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  if (!fs.existsSync(path.join(DIST, 'index.html'))) {
    throw new Error('dist/ не найден — сначала выполните npm run build');
  }
  const { server, port } = await startServer();
  // ?lang=ru фиксирует русский интерфейс (у headless-Chrome язык браузера английский — v1.23)
  const url = `http://127.0.0.1:${port}${BASE}?lang=ru`;
  const browser = await chromium.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  });

  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });

  // ------ утилиты координат ------
  let box = { x: 0, y: 0, width: 1280, height: 720 };
  const refreshBox = async () => {
    box = await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const r = c.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    });
  };
  const layout = () => page.evaluate(() => { const v = window.__GS_DEBUG__.viewport.layout; return { left: v.left, top: v.top, worldW: v.worldW, worldH: v.worldH }; });
  const gx = async (x) => { const l = await layout(); return box.x + ((x - l.left) / l.worldW) * box.width; };
  const gy = async (y) => { const l = await layout(); return box.y + ((y - l.top) / l.worldH) * box.height; };
  const clickW = async (x, y) => { await page.mouse.click(await gx(x), await gy(y)); };
  // клики/перетаскивания по МИРУ салона (с учётом панорамы и масштаба камеры салона)
  const worldToCss = async (x, y) => {
    const wv = await page.evaluate(() => {
      const sc = window.__GS_DEBUG__.salon ?? window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      const c = sc?.cameras?.main;
      return c ? { x: c.worldView.x, y: c.worldView.y, w: c.worldView.width, h: c.worldView.height } : null;
    });
    if (!wv) return { x: box.x + (x / 1280) * box.width, y: box.y + (y / 720) * box.height };
    return { x: box.x + ((x - wv.x) / wv.w) * box.width, y: box.y + ((y - wv.y) / wv.h) * box.height };
  };
  const clickWorld = async (x, y) => { const p = await worldToCss(x, y); await page.mouse.click(p.x, p.y); };
  const moveWorld = async (x, y, opts) => { const p = await worldToCss(x, y); await page.mouse.move(p.x, p.y, opts); };
  const snap = () => page.evaluate(() => window.__GS_DEBUG__.salon?.getSnapshot() ?? null);
  const waitFor = async (pred, timeout = 15000, step = 80) => {
    const until = Date.now() + timeout;
    let s = null;
    while (Date.now() < until) {
      s = await snap();
      if (s && pred(s)) return s;
      await sleep(step);
    }
    return s;
  };
  const shot = async (name) => {
    await page.screenshot({ path: path.join(OUT, name) });
    console.log(`    📸 ${name}`);
  };
  const menuModalName = () => page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  const audioState = () => page.evaluate(() => ({ ...window.__GS_DEBUG__.audio.debugState(), modal: window.__GS_DEBUG__.salon?.getSnapshot?.().modal ?? null }));
  const menuCoins = () => page.evaluate(() => window.__GS_DEBUG__.store.data.coins);
  // Y кнопки в открытом модальном окне по началу её подписи (локальные координаты панели)
  const modalBtnY = (prefix) =>
    page.evaluate((pfx) => {
      const sc = window.__GS_DEBUG__.salon;
      let found = null;
      const walk = (o) => {
        if (!o || found !== null) return;
        if (typeof o.text === 'string' && o.text.startsWith(pfx) && o.parentContainer && typeof o.parentContainer.y === 'number') {
          found = Math.round(o.parentContainer.y);
          return;
        }
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      walk(sc.modal.root);
      return found;
    }, prefix);

  // ================= 1. Загрузка и меню =================
  console.log('\n[1] Загрузка и главное меню: ежедневный подарок');
  await page.goto(url, { waitUntil: 'load' });
  const bootText = await page.evaluate(() => document.getElementById('boot-screen')?.textContent ?? '');
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 30000 });
  // v1.32: в веб-сборке настоящей рекламы нет — платформенные хуки это знают; для проверок рекламных кнопок включаем принудительно
  const webAds = await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    const real = h.adsAvailable;
    h.setDebugAds(true);
    return real;
  });
  check('Реклама (v1.32): без площадки с рекламой (веб/APK) рекламные кнопки скрываются — adsAvailable=false до принудительного включения в тесте', webAds === false, `adsAvailable=${webAds}`);
  await sleep(1200);
  await refreshBox();
  const a0 = await audioState();
  check('До первого жеста звук не запущен', a0.unlocked === false && a0.ctx !== 'running', `ctx=${a0.ctx}`);
  // при первом входе за день появляется окно ежедневного подарка (якорь возвращения)
  await page.waitForFunction(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name === 'dailyGift', null, { timeout: 5000 }).catch(() => undefined);
  const giftInfo = await page.evaluate(() => ({ modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name, info: window.__GS_DEBUG__.store.dailyGift(), coins: window.__GS_DEBUG__.store.data.coins }));
  check('Первый вход за день: окно «Ежедневный подарок» (25 монет)', giftInfo.modal === 'dailyGift' && giftInfo.info.available === true && giftInfo.info.reward === 25, JSON.stringify(giftInfo));
  await shot('01-daily-gift.png');
  await page.keyboard.press('Enter');
  await sleep(600);
  const giftAfter = await page.evaluate(() => ({ modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name, coins: window.__GS_DEBUG__.store.data.coins, gift: window.__GS_DEBUG__.store.data.dailyGift }));
  check('Подарок получен: +25 монет, окно закрылось', giftAfter.modal === null && giftAfter.coins === giftInfo.coins + 25 && !!giftAfter.gift.lastKey && giftAfter.gift.streak === 1, JSON.stringify(giftAfter));
  check('Повторно подарок в тот же день не предлагается', (await page.evaluate(() => window.__GS_DEBUG__.store.dailyGift().available)) === false);
  // v1.22: локальная аналитика — сессия, готовность меню и подарок
  const an0 = await page.evaluate(() => {
    const a = window.__GS_DEBUG__.analytics;
    return { ok: !!a && a.enabled === true, r: a ? a.report() : null, exported: a ? a.export() : '', stored: !!localStorage.getItem('grooming-salon-analytics-v1') };
  });
  check(
    'Аналитика (v1.22): сессия, готовность меню и подарок отмечены; сводка и экспорт работают, данные — на устройстве',
    an0.ok && an0.r.sessions === 1 && an0.r.counters.app_open === 1 && an0.r.counters.menu_ready === 1 && an0.r.counters.daily_gift === 1 && an0.r.daysActive === 1 && (an0.r.funnel.menuReadyMs ?? 0) > 0 && an0.exported.includes('"sessions"') && an0.stored === true,
    JSON.stringify({ sessions: an0.r?.sessions, counters: an0.r?.counters, funnel: an0.r?.funnel }),
  );
  await shot('01-menu.png');
  const menuOk = await page.evaluate(() => window.__GS_DEBUG__.game.scene.isActive('Menu'));
  check('Меню загружено', menuOk);
  // v1.14: подпись издателя Easy Dopamine Games, рейтинг 6+ и окно «Об игре»
  const menuBrand = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string') out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.children);
    return { text: out.join(' | ') };
  });
  check(
    'Подпись «© Easy Dopamine Games · 6+» в меню и на экране загрузки; VK-кнопок в обычной веб-версии нет',
    menuBrand.text.includes('Easy Dopamine Games') && menuBrand.text.includes('6+') && bootText.includes('Easy Dopamine Games') && bootText.includes('6+') && !menuBrand.text.includes('Рекорды VK'),
    '',
  );
  await clickW(1108, 44); // кнопка «Об игре» в правом верхнем углу меню
  await sleep(500);
  const aboutWeb = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string') out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.modal.panel);
    return { modal: sc.modal.name, text: out.join(' | ') };
  });
  check(
    'Кнопка «Об игре»: издатель Easy Dopamine Games, версия 1.34.0, рейтинг 6+, правовые разделы и кнопка «Сообщество»',
    aboutWeb.modal === 'about' && aboutWeb.text.includes('Easy Dopamine Games') && aboutWeb.text.includes('1.34.0') && aboutWeb.text.includes('6+') && aboutWeb.text.includes('Конфиденциальность') && aboutWeb.text.includes('Реклама и покупки') && aboutWeb.text.includes('Сообщество'),
    aboutWeb.text.slice(0, 110),
  );
  await shot('01a-about.png');
  // v1.22.2: кнопка «Сообщество» открывает сообщество ВКонтакте (ссылка поддержки из company.ts)
  await page.evaluate(() => {
    window.__gsOpenOrig = window.open;
    window.__gsOpened = [];
    window.open = (u) => {
      window.__gsOpened.push(String(u));
      return null;
    };
  });
  await clickW(760, 665); // кнопка «Сообщество» в окне «Об игре»
  await sleep(500);
  const supportClick = await page.evaluate(() => {
    window.open = window.__gsOpenOrig;
    return {
      opened: window.__gsOpened ?? [],
      modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null,
    };
  });
  check(
    'Кнопка «Сообщество» в «Об игре» открывает сообщество ВКонтакте (vk.com/club243880222) и закрывает окно',
    supportClick.opened.includes('https://vk.com/club243880222') && supportClick.modal === null,
    JSON.stringify(supportClick),
  );
  await clickW(1108, 44); // открыть «Об игре» снова и проверить закрытие по Esc
  await sleep(500);
  await page.keyboard.press('Escape');
  await sleep(450);
  const aboutClosed = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  check('Окно «Об игре» закрывается по Esc', aboutClosed === null, String(aboutClosed));

  // ================= v1.27: постепенные разблокировки систем и обучение первого визита =================
  // На свежем сохранении открыт только уход: «Игровой уголок» и «Таблица лидеров» закрыты и подсказывают условие
  await clickW(506, 566);
  await sleep(500);
  const lockedInfo = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
    const st = window.__GS_DEBUG__.store;
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.children);
    return {
      modal: sc.modal?.name ?? null,
      games: window.__GS_DEBUG__.games ?? null,
      text: out.join(' | '),
      unlocked: { reno: st.isUnlocked('reno'), quests: st.isUnlocked('quests'), games: st.isUnlocked('games'), upgrades: st.isUnlocked('upgrades'), decor: st.isUnlocked('decor') },
      alpha: { games: sc.gamesBtn?.alpha ?? 1, leaders: sc.leadersBtn?.alpha ?? 1 },
    };
  });
  check(
    'Разблокировки (v1.27): на свежем сохранении открыт только уход — «Игровой уголок» приглушён, не открывается и подсказывает «Откроется на 4-й день или на 4 уровне»',
    lockedInfo.modal === null && lockedInfo.games === null && lockedInfo.text.includes('Откроется на 4-й день или на 4 уровне') && lockedInfo.alpha.games < 0.7 && lockedInfo.alpha.leaders === 1 && !lockedInfo.unlocked.games && !lockedInfo.unlocked.reno && !lockedInfo.unlocked.quests && !lockedInfo.unlocked.upgrades && !lockedInfo.unlocked.decor,
    JSON.stringify({ modal: lockedInfo.modal, unlocked: lockedInfo.unlocked, alpha: lockedInfo.alpha, textTail: lockedInfo.text.slice(-120) }),
  );
  const unlockLogic = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const d = st.data;
    const keep = { day: d.day, xp: d.xp, level: d.level };
    const fresh = { reno: false, quests: false, games: false, upgrades: false, decor: false };
    const all = ['reno', 'quests', 'games', 'upgrades', 'decor'];
    const out = {};
    d.unlocks = { ...fresh };
    d.day = 1;
    d.level = 1;
    d.xp = 0;
    out.none = all.filter((id) => st.isUnlocked(id));
    d.day = 2;
    out.day2 = st.syncUnlocks();
    d.day = 3;
    out.day3 = st.syncUnlocks();
    d.day = 4;
    out.day4 = st.syncUnlocks();
    d.day = 5;
    out.day5 = st.syncUnlocks();
    // уровень открывает так же, как день: на 3 уровне в 1-й день открываются «Ремонт» и «Задания»
    d.unlocks = { ...fresh };
    d.day = 1;
    d.level = 3;
    out.level3 = st.syncUnlocks();
    // восстанавливаем день/уровень и открываем всё, чтобы дальше проверки шли по привычному сценарию
    d.day = keep.day;
    d.level = keep.level;
    d.xp = keep.xp;
    d.unlocks = { reno: true, quests: true, games: true, upgrades: true, decor: true };
    st.requestSave();
    return out;
  });
  check(
    'Разблокировки (v1.27): «Ремонт» — день 2/ур. 2, «Задания» — день 3/ур. 3, «Игровой уголок» — день 4/ур. 4, «Улучшения» и «Обустройство» — день 5/ур. 5; уровень открывает так же, как день',
    unlockLogic.none.length === 0 &&
      JSON.stringify(unlockLogic.day2) === '["reno"]' &&
      JSON.stringify(unlockLogic.day3) === '["quests"]' &&
      JSON.stringify(unlockLogic.day4) === '["games"]' &&
      JSON.stringify(unlockLogic.day5) === '["upgrades","decor"]' &&
      JSON.stringify(unlockLogic.level3) === '["reno","quests"]',
    JSON.stringify(unlockLogic),
  );
  // v1.28: пороги опыта первых уровней снижены — 2 ур. после второго гостя, 3 ур. в первый день, 4 ур. к «Игровому уголку»
  const xpCurve = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const d = st.data;
    const keep = { xp: d.xp, level: d.level };
    const at = (xp) => {
      d.xp = xp;
      return st.addXp(0).newLevel;
    };
    const out = { x0: at(0), x79: at(79), x80: at(80), x199: at(199), x200: at(200), x399: at(399), x400: at(400) };
    d.xp = keep.xp;
    d.level = keep.level;
    st.requestSave();
    return out;
  });
  check(
    'Видимая прогрессия (v1.28): пороги опыта 80 / 200 / 400 — 2 ур. на 80, 3 ур. на 200, 4 ур. на 400 XP',
    xpCurve.x0 === 1 && xpCurve.x79 === 1 && xpCurve.x80 === 2 && xpCurve.x199 === 2 && xpCurve.x200 === 3 && xpCurve.x399 === 3 && xpCurve.x400 === 4,
    JSON.stringify(xpCurve),
  );

  // v1.21: «Игровой уголок» доступен прямо из главного меню (те же лапки и рекорды)
  // v1.26: кнопки в нижнем ряду разъехались — «Игровой уголок» слева (506,566), «Таблица лидеров» справа (774,566)
  await clickW(506, 566);
  await sleep(800);
  const menuGames = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.games;
    const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string') out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.modal.panel);
    return { modal: sc.modal.name ?? null, screen: g?.screen ?? null, text: out.join(' | ') };
  });
  check(
    '«Игровой уголок» в главном меню: лобби мини-игр с лапками открывается из меню',
    menuGames.modal === 'games' && menuGames.screen === 'lobby' && menuGames.text.includes('Три в ряд') && menuGames.text.includes('Блоки') && menuGames.text.includes('Пазл') && menuGames.text.includes('Лапки: 5 из 5'),
    JSON.stringify({ modal: menuGames.modal, screen: menuGames.screen, tail: menuGames.text.slice(-90) }),
  );
  await shot('01b-menu-games.png');
  await page.keyboard.press('Escape');
  await sleep(500);
  const menuAfterGames = await page.evaluate(() => ({
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null,
    games: window.__GS_DEBUG__.games,
    scenes: window.__GS_DEBUG__.game.scene.getScenes(true).map((s) => s.sys.settings.key),
  }));
  check('«Игровой уголок» закрывается по Esc и возвращает в меню', menuAfterGames.modal === null && menuAfterGames.games === null && menuAfterGames.scenes.includes('Menu'), JSON.stringify(menuAfterGames));

  // v1.26: «Таблица лидеров» — отдельная кнопка на главном экране (открывает экран таблицы сразу, с вкладками)
  await page.evaluate(() => {
    window.__realFetchMenu = window.fetch;
    window.fetch = async (url, opts) => {
      const u = String(url);
      if (u.includes('supabase.co')) {
        if (u.includes('/rest/v1/gs_leaderboard')) return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
        return new Response(null, { status: 204 });
      }
      return window.__realFetchMenu(url, opts);
    };
  });
  await clickW(774, 566);
  await sleep(900);
  // v1.31: хаб «Рейтинги и достижения» (лидеры, достижения со ступенями, каталог гостей, развитие сети)
  const hubText = () =>
    page.evaluate(() => {
      const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      const out = [];
      const walk = (o) => {
        if (!o) return;
        if (typeof o.text === 'string') out.push(o.text);
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      walk(sc.modal.panel);
      const h = window.__GS_DEBUG__.hub;
      return { modal: sc.modal.name ?? null, tab: h?.tab ?? null, rating: h?.rating ?? null, text: out.join(' | ') };
    });
  const findHubTextPos = (pfx) =>
    page.evaluate((prefix) => {
      const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      let found = null;
      const walk = (o, ax, ay) => {
        if (!o || found) return;
        const x = ax + (o.x || 0);
        const y = ay + (o.y || 0);
        if (typeof o.text === 'string' && o.text.startsWith(prefix)) {
          found = { x, y };
          return;
        }
        if (Array.isArray(o.list)) o.list.forEach((c) => walk(c, x, y));
      };
      walk(sc.modal.panel, 0, 0);
      return found;
    }, pfx);
  const menuHub = await hubText();
  check(
    'Хаб «Рейтинги и достижения» (v1.31): кнопка в меню открывает окно с вкладками «Рейтинги», «Достижения», «Гости», «Развитие сети»; во вкладке рейтингов есть «Три в ряд», «Блоки» и «Салоны района»',
    menuHub.modal === 'hub' && menuHub.tab === 'ratings' && menuHub.text.includes('Рейтинги и достижения') && menuHub.text.includes('Рейтинги') && menuHub.text.includes('Достижения') && menuHub.text.includes('Гости') && menuHub.text.includes('Развитие сети') && menuHub.text.includes('Три в ряд') && menuHub.text.includes('Блоки') && menuHub.text.includes('Салоны района') && (menuHub.text.includes('Пока рекордов нет') || menuHub.text.includes('Загружаем рекорды')),
    JSON.stringify(menuHub).slice(0, 320),
  );
  await shot('01c-menu-hub.png');
  const achTabPos = await findHubTextPos('Достижения');
  if (achTabPos) await clickW(achTabPos.x, achTabPos.y);
  await sleep(500);
  const hubAch = await hubText();
  check(
    'Хаб → «Достижения» (v1.31): ступени Бронза/Серебро/Золото, фильтры категорий, прогресс и награды ступеней',
    hubAch.tab === 'achievements' && hubAch.text.includes('Открыто:') && hubAch.text.includes('Бронза') && hubAch.text.includes('Серебро') && hubAch.text.includes('Золото') && hubAch.text.includes('Прогресс:') && hubAch.text.includes('Груминг') && hubAch.text.includes('Команда') && hubAch.text.includes('Мини-игры'),
    hubAch.text.slice(0, 300),
  );
  await shot('01c2-hub-achievements.png');
  // v1.32: фильтр категорий перерисовывает только сетку карточек (без полной перерисовки вкладки)
  const teamChip = await findHubTextPos('Команда');
  if (teamChip) await clickW(teamChip.x, teamChip.y);
  await sleep(300);
  const hubAchTeam = await hubText();
  check(
    'Хаб → «Достижения» (v1.32): фильтр «Команда» показывает «Дружную команду» и «Ночную смену 24/7», а не «Лапки в надёжных руках»',
    hubAchTeam.tab === 'achievements' && hubAchTeam.text.includes('Дружная команда') && hubAchTeam.text.includes('Ночная смена 24/7') && !hubAchTeam.text.includes('Лапки в надёжных руках'),
    hubAchTeam.text.slice(-240),
  );
  const allChip = await findHubTextPos('Все');
  if (allChip) await clickW(allChip.x, allChip.y);
  await sleep(300);
  const guestsTabPos = await findHubTextPos('Гости');
  if (guestsTabPos) await clickW(guestsTabPos.x, guestsTabPos.y);
  await sleep(1000);
  const hubGuests = await hubText();
  check(
    'Хаб → «Гости» (v1.31): каталог посетителей (Луна, Барсик, эксклюзивные Тимоша/Гоша/Буся) со статусами книги знакомств',
    hubGuests.tab === 'guests' && hubGuests.text.includes('Книга знакомств') && hubGuests.text.includes('Луна') && hubGuests.text.includes('Барсик') && hubGuests.text.includes('Тимоша') && hubGuests.text.includes('Эксклюзив') && hubGuests.text.includes('Ещё не встречались'),
    hubGuests.text.slice(0, 300),
  );
  await shot('01c3-hub-guests.png');
  const netTabPos = await findHubTextPos('Развитие сети');
  if (netTabPos) await clickW(netTabPos.x, netTabPos.y);
  await sleep(500);
  const hubNet = await hubText();
  check(
    'Хаб → «Развитие сети» (v1.31): ранги легенды и этапы «Популярный салон», «Салон мечты», «Легенда района», «Второй район» с порогами и полосами прогресса',
    hubNet.tab === 'network' && hubNet.text.includes('Ранги легенды') && hubNet.text.includes('Популярный салон') && hubNet.text.includes('Салон мечты') && hubNet.text.includes('Легенда района') && hubNet.text.includes('Второй район') && hubNet.text.includes('Готовность к сети') && hubNet.text.includes('Порог:') && hubNet.text.includes('Фонд развития сети') && hubNet.text.includes('Внести 100 монет в фонд'),
    hubNet.text.slice(-300),
  );
  await shot('01c4-hub-network.png');
  await page.keyboard.press('Escape');
  await sleep(500);
  const menuAfterLeaders = await page.evaluate(() => ({
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null,
    hub: window.__GS_DEBUG__.hub,
    games: window.__GS_DEBUG__.games,
    scenes: window.__GS_DEBUG__.game.scene.getScenes(true).map((s) => s.sys.settings.key),
  }));
  check('Хаб из меню закрывается по Esc и возвращает в меню', menuAfterLeaders.modal === null && menuAfterLeaders.hub === null && menuAfterLeaders.scenes.includes('Menu'), JSON.stringify(menuAfterLeaders));

  // v1.31: логика «бесконечного хвоста», достижений, экстра-целей мини-игр и утешительного бонуса недели
  const v131 = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const d = st.data;
    const backup = JSON.parse(JSON.stringify(d));
    // 1) ранги легенды после потолка уровней (9): опыт не теряется и не сбрасывает салон
    d.xp = 3200;
    d.level = 9;
    d.legendXp = 0;
    const r1 = st.addXp(400);
    const r2 = st.addXp(200);
    const legend = { r1, r2, legendXp: d.legendXp, xpKept: d.xp, level: d.level, staff: d.upgrades.staff };
    // 2) достижения: ступени и разовые награды
    for (const k of Object.keys(d.stats)) d.stats[k] = 0;
    d.metClients = [];
    d.metBreeds = [];
    d.employees = [];
    d.achievements = {};
    for (const k of Object.keys(d.reno)) d.reno[k] = 0;
    d.decor = { owned: [], placed: {} };
    d.upgrades.staff = 0;
    d.minigames.totalWins = 0;
    d.minigames.bestMatch3 = 0;
    d.minigames.bestTetris = 0;
    d.minigames.bestPuzzle = 0;
    d.level = 1;
    d.legendXp = 0;
    d.coins = 0;
    d.dayCoins = 0;
    d.stats.totalPets = 5;
    const ach1 = st.ensureAchievements();
    d.stats.totalPets = 40;
    const ach2 = st.ensureAchievements();
    const achAgain = st.ensureAchievements();
    const achState = { ach1, ach2, achAgain, tier: d.achievements.groom_pets ?? 0, coins: d.coins };
    // 3) прогрессивный бонус за партию: 1 ур. — без бонуса, 2 ур. — +5% (12 → 13)
    d.minigames.day = d.day;
    d.minigames.paidWins = 0;
    d.minigames.energy = 5;
    d.level = 1;
    const winLv1 = st.addMinigameWin('tetris', 200);
    d.minigames.paidWins = 0;
    d.level = 2;
    const winLv2 = st.addMinigameWin('tetris', 200);
    // 4) экстра-цель дня мини-игр: 4 уровень → цель 3 партии, награда 45 монет
    d.level = 4;
    d.legendXp = 0;
    d.minigames.paidWins = 0;
    d.mgExtra = { day: 0, week: 0, dayPlays: 0, weekPlays: 0, dayClaimed: false, weekClaimed: false };
    const coins0 = d.coins;
    const w1 = st.addMinigameWin('match3', 200);
    const w2 = st.addMinigameWin('match3', 200);
    const mid = st.mgExtraInfo();
    const w3 = st.addMinigameWin('match3', 200);
    const done = st.mgExtraInfo();
    const claimDay = st.claimMgExtra('day');
    const claimDay2 = st.claimMgExtra('day');
    const extra = { w1, w2, w3, mid, done, claimDay, claimDay2, coinsDelta: d.coins - coins0 };
    // 5) утешительный бонус за неполную неделю (день 8, заказ недели 1 наполовину)
    d.day = 8;
    d.weekGoals = { week: 1, goals: [{ templateId: 'serve', title: 'x', target: 14, progress: 7, reward: 160, claimed: false }] };
    d.coins = 0;
    d.inventory = {};
    st.ensureWeekGoals();
    const cons = { ...(d.weekConsolation ?? {}), coinsNow: d.coins, balm: d.inventory.care_balm ?? 0, newWeek: d.weekGoals.week, goals: d.weekGoals.goals.length };
    const taken = st.takeWeekConsolation();
    const taken2 = st.takeWeekConsolation();
    // 6) v1.32: пассивный доход — 24/7 без множителя ×1.25 (Таня 1 ур. + 24/7 = 40 монет/ч при множителе 1)
    d.level = 1;
    d.legendXp = 0;
    d.upgrades.staff = 1;
    d.upgrades.mode247 = 1;
    d.upgrades.interior = 0;
    d.employees = [];
    const passiveRate = st.passiveRatePerHour();
    // 7) v1.32: фонд развития сети — взносы монетами (сток в эндгейме)
    d.coins = 250;
    d.networkFund = 0;
    const f1 = st.donateNetworkFund(100);
    const f2 = st.donateNetworkFund(100);
    const f3 = st.donateNetworkFund(100);
    const fund = { f1, f2, f3, coins: d.coins, fund: d.networkFund };
    // восстановление исходного сейва
    for (const k of Object.keys(d)) delete d[k];
    Object.assign(d, backup);
    return { legend, achState, winLv1, winLv2, extra, cons, taken: !!taken, takenTwice: taken2, passiveRate, fund };
  });
  check(
    'Бесконечный хвост (v1.31): после 9 уровня опыт копит ранги легенды (400→ранг 1, +200→ранг 2), уровень и прогресс не сбрасываются',
    v131.legend.r1.legendUp === false && v131.legend.r1.legendRank === 1 && v131.legend.r2.legendUp === true && v131.legend.r2.legendRank === 2 && v131.legend.legendXp === 600 && v131.legend.xpKept === 3800 && v131.legend.level === 9 && v131.legend.staff === 0,
    JSON.stringify(v131.legend),
  );
  check(
    'Достижения (v1.31): бронза за 5 питомцев (+30), серебро за 40 (+90), повторно не начисляется; ступень в сейве',
    v131.achState.ach1.length === 1 && v131.achState.ach1[0].id === 'groom_pets' && v131.achState.ach1[0].tier === 1 && v131.achState.ach1[0].reward === 30 && v131.achState.ach2.length === 1 && v131.achState.ach2[0].tier === 2 && v131.achState.ach2[0].reward === 90 && v131.achState.achAgain.length === 0 && v131.achState.tier === 2 && v131.achState.coins === 120,
    JSON.stringify(v131.achState),
  );
  check(
    'Прогрессивный бонус за партию (v1.31): на 1 уровне — базовая награда (12), на 2 уровне — +5% (13, бонус 1)',
    v131.winLv1.coins === 12 && v131.winLv1.levelBonus === 0 && v131.winLv2.coins === 13 && v131.winLv2.levelBonus === 1 && v131.winLv2.base === 12,
    JSON.stringify({ lv1: v131.winLv1, lv2: v131.winLv2 }),
  );
  check(
    'Экстра-цель дня мини-игр (v1.31): 4 уровень → 3 партии по 14 монет (12+2 за уровень), награда 45 монет, повторно не берётся',
    v131.extra.w1.coins === 14 && v131.extra.w1.levelBonus === 2 && v131.extra.mid.dayPlays === 2 && v131.extra.mid.dayTarget === 3 && v131.extra.mid.dayClaimable === false && v131.extra.done.dayPlays === 3 && v131.extra.done.dayClaimable === true && v131.extra.done.dayReward === 45 && v131.extra.claimDay === 45 && v131.extra.claimDay2 === null && v131.extra.coinsDelta === 87,
    JSON.stringify(v131.extra),
  );
  check(
    'Утешительный бонус за неполную неделю (v1.31): день 8 → заказ недели 1 на 7/14 даёт 16 монет и 1 бальзам, неделя 2 стартует с 3 заказов',
    v131.cons.week === 1 && v131.cons.coins === 16 && v131.cons.coinsNow === 16 && v131.cons.balm === 1 && v131.cons.newWeek === 2 && v131.cons.goals === 3 && v131.taken === true && v131.takenTwice === null,
    JSON.stringify(v131.cons),
  );
  check(
    'Баланс пассива (v1.32): Таня 1 ур. + 24/7 = 40 монет/ч (без множителя ×1.25), лимит офлайна 4 ч при 24/7 (проверено в окне «С возвращением»)',
    v131.passiveRate === 40,
    `rate=${v131.passiveRate}`,
  );
  check(
    'Фонд развития сети (v1.32): взнос 100 монет списывает монеты и копит фонд (250→100→50, третий взнос отклонён)',
    v131.fund.f1 === true && v131.fund.f2 === true && v131.fund.f3 === false && v131.fund.coins === 50 && v131.fund.fund === 200,
    JSON.stringify(v131.fund),
  );
  await page.evaluate(() => {
    if (window.__realFetchMenu) window.fetch = window.__realFetchMenu;
  });

  // v1.33: «Мои филиалы» — экономика районов, фонд, 24/7, мини-игры и VIP-заказ (чистая логика)
  const v133 = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const mod = window.__GS_DEBUG__.branches;
    const econ = window.__GS_DEBUG__.econ;
    const d = st.data;
    const backup = JSON.parse(JSON.stringify(d));
    const now = Date.now();
    // база: 9 уровень (множитель салона 1.1), помощница 1 ур. + 24/7, без сотрудников и ремонта
    d.level = 9;
    d.xp = 3200;
    d.legendXp = 0;
    for (const k of Object.keys(d.upgrades)) d.upgrades[k] = 0;
    d.upgrades.staff = 1;
    d.upgrades.mode247 = 1;
    d.employees = [];
    d.branches = { owned: {}, vip: null };
    d.networkFund = 200;
    d.coins = 5000;
    d.achievements = {};
    for (const k of Object.keys(d.stats)) d.stats[k] = 0;
    d.metClients = [];
    d.metBreeds = [];
    d.decor = { owned: [], placed: {} };
    for (const k of Object.keys(d.reno)) d.reno[k] = 0;
    d.reputation = 3;
    d.minigames.totalWins = 0;
    d.minigames.bestMatch3 = 0;
    d.minigames.bestTetris = 0;
    d.minigames.bestPuzzle = 0;
    d.daySlot = 0;
    const rateBefore = st.passiveRatePerHour();
    const unlocked = st.branchesUnlocked();
    // 1) «Тихий дворик»: 300 = 200 из фонда сети + 100 монет
    const canYard = st.canOpenBranch('yard');
    const openYard = st.openBranch('yard');
    const yard1 = JSON.parse(JSON.stringify(d.branches.owned.yard));
    const coinsAfterOpen = d.coins;
    const fundAfterOpen = d.networkFund;
    const passiveAfterOpen = st.passiveRatePerHour();
    const boomYard = mod.isBoom(d, 'yard', now);
    const rateYard1 = mod.branchRate(d, 'yard', now);
    // 2) уровень точки 2: 120 монет, база 25 → 32.5 (33)
    const up1 = st.upgradeBranch('yard');
    d.coins = 10;
    const upDenied = st.upgradeBranch('yard');
    d.coins = 4780;
    const base2 = Math.round(25 * 1.3);
    // 3) персонал: наём 100 и 220, обучение 50/90/140 (+25% за уровень)
    const hire0 = st.hireBranchStaff('yard', 0);
    const train1 = st.trainBranchStaff('yard', 0);
    const train2 = st.trainBranchStaff('yard', 0);
    const train3 = st.trainBranchStaff('yard', 0);
    const hire1 = st.hireBranchStaff('yard', 1);
    const staffState = [...d.branches.owned.yard.staff];
    const coinsAfterStaff = d.coins;
    const staffSum = 8 * 1.5 + 12; // слот 0 — 3 ур. обучения, слот 1 — 1 ур.
    // 4) скины: Уют +5% (120), Люкс +15% (650)
    const skinCozy = st.setBranchSkin('yard', 'cozy');
    const rateCozy = mod.branchRate(d, 'yard', now);
    const skinLux = st.setBranchSkin('yard', 'lux');
    const rateLux = mod.branchRate(d, 'yard', now);
    const skinState = d.branches.owned.yard.skin;
    const expLux = Math.round((32.5 + staffSum) * 1.15 * (boomYard ? 1.3 : 1));
    // 5) 24/7 по кнопке: в общий сбор складываются салон и филиал, лимит общий (4 ч при 24/7)
    d.lastSeen = now - 3 * 3600 * 1000;
    const off = econ.computeOfflineIncome(d, now, 1.1);
    const salonPart = off.parts.find((p) => p.id === 'salon');
    const yardPart = off.parts.find((p) => p.id === 'yard');
    const offSum = off.parts.reduce((s, p) => s + p.coins, 0);
    // 6) бонус сети в мини-играх: +100% к базе за каждые 300 монет/ч дохода филиалов (кап ×4)
    d.minigames.day = d.day;
    d.minigames.paidWins = 0;
    d.level = 1;
    const winNet = st.addMinigameWin('tetris', 200);
    d.level = 9;
    const expNet = Math.round(12 * Math.min(4, rateLux / 300));
    // 7) VIP-заказ сети: делегирование (25% гонорара), «Провести самому» → слот дня, лимит 3 в день
    d.branches.vip = null;
    const vs0 = st.vipOrder();
    const coinsBeforeVip = d.coins;
    const del = st.delegateVipOrder();
    const delCoins = d.coins - coinsBeforeVip;
    const delAgain = st.delegateVipOrder();
    const vs1 = st.vipOrder();
    d.branches.vip = null;
    const manualStart = st.startVipOrderManual();
    const vs2 = st.vipOrder();
    const sched = st.currentSchedule();
    const vipSlot = sched.findIndex((s) => s.vipOrder);
    const vipSlotVip = vipSlot >= 0 ? !!sched[vipSlot].vip : false;
    st.completeVipOrderManual();
    const vs3 = st.vipOrder();
    d.branches.vip = { lastAt: 0, manual: false, day: d.day, count: 3 };
    const vsLimit = st.vipOrder();
    d.branches.vip.count = 2;
    const vsOk = st.vipOrder();
    d.branches.vip = null;
    // 8) достижение категории «Сеть»: первая точка (1 филиал → бронза +60)
    const fresh = st.ensureAchievements();
    const netAch = fresh.find((a) => a.id === 'net_points') ?? null;
    const branchesAfter = JSON.parse(JSON.stringify(d.branches));
    // восстановление
    for (const k of Object.keys(d)) delete d[k];
    Object.assign(d, backup);
    return {
      rateBefore, unlocked, canYard, openYard, yard1, coinsAfterOpen, fundAfterOpen, passiveAfterOpen, boomYard, rateYard1,
      up1, upDenied, base2, hire0, train1, train2, train3, hire1, staffState, coinsAfterStaff, skinCozy, rateCozy, skinLux, rateLux, skinState, expLux,
      off: { coins: off.coins, hours: off.hours, capHours: off.capHours, rate: off.rate, partIds: off.parts.map((p) => p.id), salonRate: salonPart?.rate, yardPartRate: yardPart?.rate, offSum, yardPartCoins: yardPart?.coins },
      winNet, expNet, vs0, del, delCoins, delAgain, vs1avail: vs1.available, vs1Remain: vs1.remainingMs, manualStart, manualPending: vs2.manualPending, vipSlot, vipSlotVip, manualAfter: vs3.manualPending, vsLimitAvail: vsLimit.available, vsOkAvail: vsOk.available, netAch, branchesAfter,
    };
  });
  check(
    '«Мои филиалы» (v1.33): вкладка открыта с 9 уровня; салон 9 ур. (помощница 1 ур. + 24/7) даёт 44 монеты/ч',
    v133.unlocked === true && v133.rateBefore === 44,
    `unlocked=${v133.unlocked}, rate=${v133.rateBefore}`,
  );
  check(
    '«Мои филиалы» (v1.33): «Тихий дворик» открыт за 300 монет — 200 из фонда сети и 100 монет; доход филиала 25/ч (с бумом дня +30%), сеть = салон + филиал',
    v133.canYard.ok === true && v133.canYard.fromFund === 200 && v133.canYard.needCoins === 100 && v133.openYard === true && v133.yard1.level === 1 && v133.yard1.staff.join(',') === '0,0' && v133.yard1.skin === 'standard' && v133.coinsAfterOpen === 4900 && v133.fundAfterOpen === 0 && v133.rateYard1 === (v133.boomYard ? 33 : 25) && v133.passiveAfterOpen === 44 + v133.rateYard1,
    JSON.stringify({ can: v133.canYard, yard: v133.yard1, coins: v133.coinsAfterOpen, fund: v133.fundAfterOpen, boom: v133.boomYard, rate: v133.rateYard1, passive: v133.passiveAfterOpen }),
  );
  check(
    '«Мои филиалы» (v1.33): уровень точки 2 за 120 монет (база 33/ч), при нехватке монет покупка отклоняется',
    v133.up1 === true && v133.upDenied === false && v133.base2 === 33,
    JSON.stringify({ up1: v133.up1, denied: v133.upDenied, base2: v133.base2 }),
  );
  check(
    '«Мои филиалы» (v1.33): персонал — наём 2 мастеров (100 и 220) и обучение до 3 ур. (50/90/140), четвёртый уровень отклонён; +25% к ставке за обучение',
    v133.hire0 === true && v133.hire1 === true && v133.train1 === true && v133.train2 === true && v133.train3 === false && v133.staffState.join(',') === '3,1' && v133.coinsAfterStaff === 4540 - 220,
    JSON.stringify({ staff: v133.staffState, coins: v133.coinsAfterStaff }),
  );
  check(
    '«Мои филиалы» (v1.33): скины «Уют» (+5%) за 120 и «Люкс» (+15%) за 650 повышают доход района; формула (база + мастера) × скин × бум',
    v133.skinCozy === true && v133.skinLux === true && v133.skinState === 'lux' && v133.rateCozy === Math.round((32.5 + 24) * 1.05 * (v133.boomYard ? 1.3 : 1)) && v133.rateLux === v133.expLux && v133.rateLux >= 65,
    JSON.stringify({ cozy: v133.rateCozy, lux: v133.rateLux, exp: v133.expLux, skin: v133.skinState }),
  );
  check(
    'Возвращение в игру (v1.33): общий сбор = салон + филиалы с разбивкой по районам (3 ч, лимит 4 ч при 24/7, ставка 44 + район)',
    v133.off.hours === 3 && v133.off.capHours === 4 && v133.off.partIds.length === 2 && v133.off.partIds.includes('salon') && v133.off.partIds.includes('yard') && v133.off.salonRate === 44 && v133.off.yardPartRate === v133.rateLux && v133.off.yardPartCoins === v133.rateLux * 3 && v133.off.coins === v133.off.offSum && v133.off.rate === 44 + v133.rateLux,
    JSON.stringify(v133.off),
  );
  check(
    'Мини-игры (v1.33): бонус сети растёт от дохода филиалов (доход 65/ч → +3 к базе 12), уровень 1 без бонуса уровня',
    v133.winNet.levelBonus === 0 && v133.winNet.networkBonus === v133.expNet && v133.winNet.coins === 12 + v133.expNet && v133.expNet > 0,
    JSON.stringify(v133.winNet) + ' exp=' + v133.expNet,
  );
  check(
    'VIP-заказ сети (v1.33): «Делегировать» даёт 25% гонорара мгновенно и запускает кулдаун; «Провести самому» помечает следующий слот дня VIP-заказом (+100% к статусу VIP); лимит 3 заказа в день',
    v133.vs0.available === true && v133.vs0.district?.id === 'yard' && v133.vs0.manualReward >= 95 && v133.del === v133.vs0.delegateReward && v133.delCoins === v133.del && v133.delAgain === null && v133.vs1avail === false && v133.vs1Remain > 0 && v133.manualStart === true && v133.manualPending === true && v133.vipSlot === 0 && v133.vipSlotVip === true && v133.manualAfter === false && v133.vsLimitAvail === false && v133.vsOkAvail === true,
    JSON.stringify({ vs0: v133.vs0, del: v133.del, delCoins: v133.delCoins, remain: v133.vs1Remain, slot: v133.vipSlot, limit: v133.vsLimitAvail, ok: v133.vsOkAvail }),
  );
  check(
    'Достижения сети (v1.33): категория «Сеть» — открытие первого филиала даёт бронзу «Первая точка» (+60 монет)',
    !!v133.netAch && v133.netAch.tier === 1 && v133.netAch.reward === 60,
    JSON.stringify(v133.netAch),
  );

  // ================= 1b. Звук: окно настроек, ползунки, mute =================
  console.log('\n[1b] Звук: сэмпловый банк, адаптивная музыка, громкость');
  await clickW(1236, 44); // кнопка «Звук» в правом верхнем углу меню
  await sleep(500);
  check('Окно настроек звука открылось', (await menuModalName()) === 'sound');
  // синтез сэмплов идёт порциями уже после жеста — ждём готовности ядра, лупов, подложек и пэдов
  await page
    .waitForFunction(
      () => {
        const a = window.__GS_DEBUG__.audio.debugState();
        return a.unlocked && a.samples >= 20 && a.loops === 4 && a.beds === 4 && a.pads === 6;
      },
      null,
      { timeout: 9000 },
    )
    .catch(() => undefined);
  await sleep(350);
  await shot('20-sound-modal.png');
  let a = await audioState();
  check('Звук разблокирован по жесту, сэмплы синтезированы', a.unlocked === true && a.samples >= 20 && a.loops === 4 && a.beds === 4, `ctx=${a.ctx}, samples=${a.samples}, render=${a.renderMs}ms`);
  check('Адаптивная музыка меню запущена (настроение «menu»)', a.mood === 'menu' && a.scheduledNotes > 0, `mood=${a.mood}, notes=${a.scheduledNotes}`);

  // ползунок «Музыка» → ~25% (дорожка центрирована в (674, 312), ширина 160)
  await page.mouse.move(674, 312);
  await page.mouse.down();
  await page.mouse.move(594 + 40, 312, { steps: 6 });
  await page.mouse.up();
  await sleep(200);
  // ползунок «Эффекты» → ~50% (строка на y=358)
  await page.mouse.move(674, 358);
  await page.mouse.down();
  await page.mouse.move(594 + 80, 358, { steps: 6 });
  await page.mouse.up();
  await sleep(200);
  a = await audioState();
  const volStore = await page.evaluate(() => ({ m: window.__GS_DEBUG__.store.data.musicVolume, s: window.__GS_DEBUG__.store.data.sfxVolume }));
  check('Ползунок музыки меняет громкость (25%)', Math.abs(volStore.m - 0.25) < 0.06 && Math.abs(a.musicVolume - volStore.m) < 0.001, `store=${volStore.m.toFixed(2)}, engine=${a.musicVolume.toFixed(2)}`);
  check('Ползунок эффектов меняет громкость (50%)', Math.abs(volStore.s - 0.5) < 0.06 && Math.abs(a.sfxVolume - volStore.s) < 0.001, `store=${volStore.s.toFixed(2)}, engine=${a.sfxVolume.toFixed(2)}`);
  // переключатель mute
  await clickW(640, 420);
  await sleep(200);
  const mOn = await page.evaluate(() => ({ s: window.__GS_DEBUG__.store.data.muted, e: window.__GS_DEBUG__.audio.muted }));
  await clickW(640, 420);
  await sleep(200);
  const mOff = await page.evaluate(() => ({ s: window.__GS_DEBUG__.store.data.muted, e: window.__GS_DEBUG__.audio.muted }));
  check('Переключатель «Звук вкл/выкл» работает', mOn.s === true && mOn.e === true && mOff.s === false && mOff.e === false, `${mOn.s}→${mOff.s}`);
  await shot('20b-sound-modal-after.png');
  await clickW(640, 582); // «Готово» (окно v1.23 стало выше — добавлена строка выбора языка)
  await sleep(500);
  check('Окно звука закрывается кнопкой «Готово»', (await menuModalName()) === null);

  // ================= 2. Вход в игру и интро клиента =================
  console.log('\n[2] Старт игры и карточка клиента');
  await clickW(640, 392);
  const salonReady = await page.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 30000 }).then(() => true).catch(() => false);
  check('Сцена салона запущена', salonReady);
  await refreshBox();
  // v1.15: день начинается со свободной минутки — гостя приглашает сам игрок,
  // поэтому мини-игры и обустройство доступны сразу, ещё до приглашения клиента
  let s = await waitFor((x) => x.idle === true, 8000);
  const startGames = await page.evaluate(() => ({ alpha: window.__GS_DEBUG__.salon.gamesBtn?.alpha ?? 0 }));
  check(
    'Старт дня: свободная минутка и активная кнопка «Игры» без приглашённого гостя',
    s?.idle === true && s?.stage === null && startGames.alpha === 1,
    JSON.stringify({ idle: s?.idle, stage: s?.stage, alpha: startGames.alpha }),
  );
  // v1.22: в салон грузится только ядро текстур — мебель и украшения подгружаются по требованию
  const texLazy = await page.evaluate(() => {
    const t = window.__GS_DEBUG__.salon.textures;
    return { eq: t.exists('eq_table'), ov: t.exists('ov_dirt'), games: t.exists('icon_games'), decor: t.exists('decor_wall_clock'), dicon: t.exists('dicon_wall_clock'), wear: t.exists('wear_bow_pink') };
  });
  check(
    'Текстуры (v1.22): при входе в салон загружено ядро (оборудование, наложения, иконки), а мебель и украшения — ещё нет',
    texLazy.eq && texLazy.ov && texLazy.games && !texLazy.decor && !texLazy.dicon && !texLazy.wear,
    JSON.stringify(texLazy),
  );
  // v1.26: «живой» декор полок — гель-флакон, пудра, свеча (отдельные спрайты поверх фона)
  await sleep(300);
  const shelf0 = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const d = sc.debugShelf();
    return {
      ...d,
      tex: ['sh_item_pump', 'sh_item_powder', 'sh_item_candle_lit', 'sh_item_candle_out'].every((k) => sc.textures.exists(k)),
    };
  });
  check(
    'Декор полок (v1.26): на полках — флакон-гель, пудра и горящая свеча (свои текстуры, не запечены в фон)',
    shelf0.items.some((i) => i.id === 'pump') &&
      shelf0.items.some((i) => i.id === 'powder') &&
      shelf0.items.filter((i) => i.id === 'candle').length === 1 &&
      shelf0.items.every((i) => i.id !== 'candle' || i.tex === 'sh_item_candle_lit') &&
      shelf0.candleLit === true &&
      shelf0.tex,
    JSON.stringify({ items: shelf0.items, tex: shelf0.tex }),
  );
  // свеча: клик тушит и снова зажигает (по очереди для каждой свечи)
  const candlePos = shelf0.items.find((i) => i.id === 'candle');
  await clickWorld(candlePos.x, candlePos.y - 26);
  await sleep(260);
  const shelf1 = await page.evaluate(() => window.__GS_DEBUG__.salon.debugShelf());
  await clickWorld(candlePos.x, candlePos.y - 26);
  await sleep(260);
  const shelf2 = await page.evaluate(() => window.__GS_DEBUG__.salon.debugShelf());
  check(
    'Свеча на полке (v1.26): клик тушит (текстура потушенной), повторный клик — снова горит',
    shelf1.candleLit === false &&
      shelf2.candleLit === true &&
      shelf1.items.filter((i) => i.id === 'candle').every((i) => i.tex === 'sh_item_candle_out') &&
      shelf2.items.filter((i) => i.id === 'candle').every((i) => i.tex === 'sh_item_candle_lit'),
    JSON.stringify({ l0: shelf0.candleLit, l1: shelf1.candleLit, l2: shelf2.candleLit }),
  );
  // гель-флакон: подпрыгивает и возвращается на место; пудра: осыпаются частицы и сами исчезают
  const spotPump = shelf0.items.find((i) => i.id === 'pump');
  const spotPowder = shelf0.items.find((i) => i.id === 'powder');
  await clickWorld(spotPump.x, spotPump.y - 30);
  // в headless кадр может подвисать — ловим минимальное смещение за время прыжка
  let pumpMid = 0;
  for (let t = 0; t < 14; t++) {
    await sleep(35);
    const dy = await page.evaluate(() => window.__GS_DEBUG__.salon.debugShelf().items.find((i) => i.id === 'pump')?.dy ?? 0);
    pumpMid = Math.min(pumpMid, dy);
    if (pumpMid < -2) break;
  }
  await sleep(450);
  const pumpEnd = await page.evaluate(() => window.__GS_DEBUG__.salon.debugShelf().items.find((i) => i.id === 'pump')?.dy ?? 0);
  await clickWorld(spotPowder.x, spotPowder.y - 30);
  await sleep(180);
  const powderMid = await page.evaluate(() => window.__GS_DEBUG__.salon.debugShelf().particles);
  await sleep(1300);
  const powderEnd = await page.evaluate(() => window.__GS_DEBUG__.salon.debugShelf().particles);
  check(
    'Гель-флакон подпрыгивает при клике и возвращается на полку',
    pumpMid < -2 && pumpEnd === 0,
    JSON.stringify({ pumpMid, pumpEnd }),
  );
  check(
    'Пудра осыпает частицы при клике, частицы тают и удаляются (нет утечки объектов)',
    powderMid > 0 && powderEnd === 0,
    JSON.stringify({ powderMid, powderEnd }),
  );
  // v1.16: карточку «Ждём клиента» можно свернуть стрелочкой и вернуть обратно, хотя гостя ещё нет
  const clipIdle0 = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { tabX: sc.clipTab.x, tabY: sc.clipTab.y, clipX: Math.round(sc.clipRoot.x), left: Math.round(window.__GS_DEBUG__.viewport.layout.left), tabVis: sc.clipTab.visible };
  });
  await clickW(clipIdle0.tabX, clipIdle0.tabY);
  s = await waitFor((x) => x.clipboardCollapsed === true, 4000);
  let idleColX = clipIdle0.clipX;
  for (let t = 0; t < 20; t++) {
    await sleep(120);
    idleColX = await page.evaluate(() => Math.round(window.__GS_DEBUG__.salon.clipRoot.x));
    if (idleColX < clipIdle0.left - 100) break;
  }
  check('В «свободную минутку» без гостя карточка «Ждём клиента» сворачивается стрелочкой', s?.clipboardCollapsed === true && idleColX < clipIdle0.left - 100 && clipIdle0.tabVis === true, JSON.stringify({ collapsed: s?.clipboardCollapsed, clipX: idleColX, tabX: clipIdle0.tabX }));
  await sleep(400);
  const tabCol = await page.evaluate(() => { const sc = window.__GS_DEBUG__.salon; return { x: sc.clipTab.x, y: sc.clipTab.y }; });
  await clickW(tabCol.x, tabCol.y);
  s = await waitFor((x) => x.clipboardCollapsed === false, 4000);
  check('Карточка «Ждём клиента» разворачивается обратно', s?.clipboardCollapsed === false, 'collapsed=' + s?.clipboardCollapsed);
  await sleep(500);
  await clickW(1252, 246); // кнопка «Игры» на правой кромке
  s = await waitFor((x) => x.modal === 'games', 4000);
  check('Сразу со старта открывается «Игровой уголок» (гость ещё не приглашён)', s?.modal === 'games' && s?.idle === true, `modal=${s?.modal}, idle=${s?.idle}`);
  await page.keyboard.press('Escape');
  await waitFor((x) => x.modal === null, 3000);
  await sleep(500);
  await clickW(825, 612); // «Позвать гостя»
  s = await waitFor((x) => x.clientCardOpen === true, 12000);
  check('Появилась карточка заказа (немодальная)', s?.clientCardOpen === true && s?.modalOpen === false, `card=${s?.clientCardOpen}, modal=${s?.modal}`);
  check(
    'Камера салона на старте: весь базовый зал (масштаб 1, центр 640), кнопки камеры — в HUD',
    Math.abs((s?.camZoom ?? 0) - 1) < 0.001 && s?.camMinZoom === 1 && Math.abs((s?.camX ?? 0) - 640) < 1 && (await page.evaluate(() => !!window.__GS_DEBUG__.salon.camCtl)),
    JSON.stringify({ z: s?.camZoom, min: s?.camMinZoom, x: s?.camX }),
  );
  await sleep(350);
  await shot('02-intro-luna.png');
  // v1.27: первый визит — компактная обучающая карточка «Первый гость» вместо полной карточки заказа
  const tutCard = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.clientCard);
    return { text: out.join(' | '), tutorialSeen: window.__GS_DEBUG__.store.data.tutorialSeen };
  });
  check(
    'Первый визит (v1.27): компактная обучающая карточка «Первый гость» — без особенностей, пожеланий и совета, с порядком этапов и «Пропустить обучение»',
    tutCard.tutorialSeen === false &&
      tutCard.text.includes('Первый гость') &&
      tutCard.text.includes('Пропустить обучение') &&
      tutCard.text.includes('Начать уход') &&
      tutCard.text.includes('Порядок ухода') &&
      !tutCard.text.includes('Особенности:') &&
      !tutCard.text.includes('Пожелание') &&
      !tutCard.text.includes('Совет:'),
    JSON.stringify({ seen: tutCard.tutorialSeen, text: tutCard.text.slice(0, 200) }),
  );
  // v1.26: маска загрязнения обрезана по силуэту питомца (оверлей ov_dirt больше не выходит за контур)
  const dirtMask = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const key = sc.pet.dirtTextureKey;
    const out = { key, clipped: sc.textures.exists('ov_dirt_luna_shaggy'), alpha: sc.pet.dirtImg.alpha, corner: -1, opaque: 0 };
    if (out.clipped) {
      try {
        const src = sc.textures.get('ov_dirt_luna_shaggy').getSourceImage();
        const c2 = src.getContext('2d');
        const d = c2.getImageData(0, 0, src.width, src.height).data;
        out.corner = d[3];
        for (let i = 3; i < d.length; i += 4) if (d[i] > 8) out.opaque++;
      } catch (err) {
        out.err = String(err);
      }
    }
    return out;
  });
  check(
    'Маска загрязнения (v1.26): у Луны — обрезанная по силуэту текстура ov_dirt_luna_shaggy (в углу прозрачно, пыль есть только на шерсти)',
    dirtMask.key === 'ov_dirt_luna_shaggy' && dirtMask.clipped && dirtMask.alpha === 1 && dirtMask.corner === 0 && dirtMask.opaque > 500,
    JSON.stringify(dirtMask),
  );

  // пока окно заказа открыто, язычок карточки клиента скрыт (окно его перекрывает)
  const tabHidden = await page.evaluate(() => window.__GS_DEBUG__.salon.clipTab.visible);
  check('Язычок карточки клиента скрыт, пока открыто окно заказа', tabHidden === false, `visible=${tabHidden}`);

  // окно заказа можно закрыть — игра при этом не останавливается
  const clockBefore = s?.clock ?? 0;
  await page.keyboard.press('Escape');
  await sleep(800);
  s = await snap();
  check('Карточка заказа закрывается по Esc', s?.clientCardOpen === false && !s?.modalOpen, `card=${s?.clientCardOpen}`);
  check('Время идёт с закрытой карточкой заказа', (s?.clock ?? 0) > clockBefore, `clock ${clockBefore.toFixed(1)}→${(s?.clock ?? 0).toFixed(1)}`);
  // v1.9: карточка клиента слева (клипборд) сворачивается вбок стрелочкой-язычком и разворачивается обратно
  const clipState0 = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const l = window.__GS_DEBUG__.viewport.layout;
    return { tabX: sc.clipTab.x, tabY: sc.clipTab.y, clipX: Math.round(sc.clipRoot.x), left: Math.round(l.left), flip: sc.clipTabArrow.flipX };
  });
  check('У карточки клиента слева есть стрелочка-язычок сбоку', clipState0.flip === true && clipState0.tabX > clipState0.clipX + 100, JSON.stringify(clipState0));
  await clickW(clipState0.tabX, clipState0.tabY); // язычок на правом краю карточки клиента
  s = await waitFor((x) => x.clipboardCollapsed === true, 3000);
  // ждём, пока карточка доедет до края (в headless кадры медленнее реального времени)
  let colState = { collapsed: false, clipX: 0, tabX: 0, tabY: 0, left: 0, flip: false };
  for (let t = 0; t < 25; t++) {
    await sleep(120);
    colState = await page.evaluate(() => {
      const sc = window.__GS_DEBUG__.salon;
      const l = window.__GS_DEBUG__.viewport.layout;
      return { collapsed: sc.clipboardCollapsed, clipX: Math.round(sc.clipRoot.x), tabX: Math.round(sc.clipTab.x), tabY: Math.round(sc.clipTab.y), left: Math.round(l.left), flip: sc.clipTabArrow.flipX };
    });
    if (colState.clipX < colState.left - 100 && Math.abs(colState.tabX - (colState.left + 20)) < 2) break;
  }
  check(
    'Карточка клиента слева сворачивается влево: остаётся только язычок со стрелочкой у края экрана',
    colState.collapsed === true && colState.clipX < colState.left - 100 && Math.abs(colState.tabX - (colState.left + 20)) < 2 && colState.flip === false,
    JSON.stringify(colState),
  );
  await shot('02c-clipboard-collapsed.png');
  // регрессия: смена вида камеры не должна «возвращать» свёрнутую карточку,
  // иначе она вновь появляется без стрелки, а язычок остаётся у края экрана
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await page.mouse.move(640, 420);
  await page.mouse.wheel(0, -400);
  await sleep(450);
  const colMoved = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const l = window.__GS_DEBUG__.viewport.layout;
    return { collapsed: sc.clipboardCollapsed, clipX: Math.round(sc.clipRoot.x), tabX: Math.round(sc.clipTab.x), tabY: Math.round(sc.clipTab.y), left: Math.round(l.left), camZ: sc.camZ };
  });
  check(
    'Свёрнутая карточка остаётся свёрнутой при смене вида камеры',
    colMoved.collapsed === true && colMoved.clipX < colMoved.left - 100 && Math.abs(colMoved.tabX - (colMoved.left + 20)) < 2,
    JSON.stringify(colMoved),
  );
  check('Колесо мыши не масштабирует салон (зума в салоне нет)', Math.abs(colMoved.camZ - 1) < 0.01, 'camZ=' + colMoved.camZ);
  await clickW(colMoved.tabX, colMoved.tabY); // язычок у края экрана — вернуть карточку
  s = await waitFor((x) => x.clipboardCollapsed === false, 3000);
  // ждём, пока твин с Back.easeOut доиграет (в headless кадры медленнее реального времени)
  let expState = { collapsed: false, clipX: -1, flip: false, cardOpen: false };
  for (let t = 0; t < 25; t++) {
    await sleep(120);
    expState = await page.evaluate(() => {
      const sc = window.__GS_DEBUG__.salon;
      return { collapsed: sc.clipboardCollapsed, clipX: Math.round(sc.clipRoot.x), flip: sc.clipTabArrow.flipX, cardOpen: sc.clientCardOpen };
    });
    if (Math.abs(expState.clipX - clipState0.clipX) <= 1) break;
  }
  check(
    'Карточка клиента слева разворачивается обратно по стрелочке',
    expState.collapsed === false && Math.abs(expState.clipX - clipState0.clipX) <= 1 && expState.flip === true && expState.cardOpen === false,
    JSON.stringify(expState),
  );
  await shot('02d-clipboard-expanded-again.png');

  // повторно открыть — кликом по карточке клиента слева (мировые 200, 500)
  await clickW(200, 500);
  s = await waitFor((x) => x.clientCardOpen === true, 3000);
  check('Карточка заказа открывается снова по клику на карточку клиента', s?.clientCardOpen === true);
  await sleep(300);
  await shot('02b-intro-reopened.png');
  // закрыть крестиком в окне заказа (мировые 938, 142)
  await clickW(938, 142);
  await sleep(500);
  s = await snap();
  check('Карточка заказа закрывается крестиком', s?.clientCardOpen === false);
  await clickW(200, 500);
  s = await waitFor((x) => x.clientCardOpen === true, 3000);

  await page.evaluate(() => window.__GS_DEBUG__.salon.setTimeScale(2.2));
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage !== 'intro' && x.stage !== null && !x.modalOpen && !x.clientCardOpen, 5000);
  check('Уход начался после «Начать уход»', s?.stage === 'ears' && !s?.modalOpen, `stage=${s?.stage}`);
  // v1.27: подсказка-обучалка первого визита появляется над полосой подсказки для текущего этапа
  await sleep(350);
  const tutTip = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.tutTipRoot);
    return { visible: !!sc.tutTipRoot?.visible, text: out.join(' '), stage: sc.tutTipStage, seen: sc.tutTipSeen ? sc.tutTipSeen.size : 0 };
  });
  check(
    'Первый визит (v1.27): на первом этапе над полосой подсказки появилась обучалка «Зажми и веди ватным диском… — прогресс идёт, только пока двигаешь»',
    tutTip.visible && tutTip.stage === 'ears' && tutTip.text.includes('ватным диском') && tutTip.text.includes('пока двигаешь'),
    JSON.stringify(tutTip),
  );
  check(
    'У Луны индивидуальный маршрут: глазки/ушки → коготки → стрижка → ножницы → мытьё → уход → вытирание → сушка',
    JSON.stringify(s?.route) === JSON.stringify(['ears', 'nails', 'cut', 'scissors', 'wash', 'care', 'towel', 'dry']),
    JSON.stringify(s?.route),
  );

  // ================= 3. Прохождение этапов реальным вводом =================
  console.log('\n[3] Уход за Луной: глазки/ушки → коготки → стрижка → ножницы → мытьё → уход → вытирание → сушка');
  await sleep(500);
  await shot('03-ears.png');
  // адаптивная музыка переключилась на дневное настроение, эмбиент — на утро
  await page
    .waitForFunction(() => window.__GS_DEBUG__.audio.debugState().mood === 'day', null, { timeout: 8000 })
    .catch(() => undefined);
  const sa1 = await audioState();
  const notes1 = sa1.scheduledNotes;
  await sleep(1300);
  const sa2 = await audioState();
  check('Музыка салона адаптировалась (день, утро) и продолжает звучать', sa1.mood === 'day' && sa1.ambience === 'morning' && sa1.pads === 6 && sa2.scheduledNotes > notes1, `mood=${sa1.mood}, amb=${sa1.ambience}, pads=${sa1.pads}, notes ${notes1}→${sa2.scheduledNotes}`);

  // v1.5: «зажать и держать» больше не продвигает процедуру — инструментом нужно водить
  const hold0 = await snap();
  await moveWorld(640, 350);
  await page.mouse.down();
  await sleep(800);
  const hold1 = await snap();
  await page.mouse.up();
  await sleep(150);
  check(
    'Удержание инструмента без движения не продвигает процедуру (нужно водить)',
    hold1?.stage === 'ears' && Math.abs((hold1?.stepProgress ?? 0) - (hold0?.stepProgress ?? 0)) < 0.02,
    `прогресс ${hold0?.stepProgress?.toFixed(3)}→${hold1?.stepProgress?.toFixed(3)}`,
  );
  // v1.15: ватный диск — по мордочке (с кольцом-подсказкой), а «100%» не выходит за рамки подсказки
  const earsUi = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const old = sc.promptPct.text;
    sc.promptPct.setText('100%');
    const right = sc.promptPct.x + sc.promptPct.width;
    sc.promptPct.setText(old);
    return { prompt: sc.promptHint.text, marker: !!sc.faceMarker, right: Math.round(right) };
  });
  check(
    'Ватный диск: подсказка про мордочку, кольцо-зона вокруг мордочки, «100%» внутри рамки',
    earsUi.prompt === 'Води ватным диском по мордочке' && earsUi.marker === true && earsUi.right <= 300,
    JSON.stringify(earsUi),
  );
  // ведение диском по грудке (вне мордочки) не продвигает процедуру
  const chest0 = (await snap())?.stepProgress ?? 0;
  await moveWorld(640, 420);
  await page.mouse.down();
  for (let k = 0; k < 10; k++) {
    await moveWorld(600 + (k % 2) * 80, 400 + (k % 3) * 24, { steps: 3 });
    await sleep(45);
  }
  await page.mouse.up();
  await sleep(150);
  const chest1 = (await snap())?.stepProgress ?? 0;
  check('Ватный диск вне мордочки не чистит шёрстку (работает только по мордочке)', chest1 < 0.02 && Math.abs(chest1 - chest0) < 0.02, `прогресс ${chest0.toFixed(3)}→${chest1.toFixed(3)}`);

  // v1.5: лакомство из «Лавки мелочей» — кнопка под сердечком (мир: 805, 444)
  const invBefore = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  const calmBeforeTreat = (await snap())?.calm ?? 0;
  await clickWorld(805, 444);
  await sleep(350);
  const afterTreat = await snap();
  const invAfterTreat = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  check(
    'Лакомство в процессе визита: «Печенье-лапка» снижает стресс и расходуется из запаса',
    afterTreat?.treatUsed === true && invAfterTreat.treat_biscuit === (invBefore.treat_biscuit ?? 0) - 1 && (afterTreat?.calm ?? 0) > calmBeforeTreat + 8 && afterTreat?.modalOpen === false,
    JSON.stringify({ before: invBefore.treat_biscuit, after: invAfterTreat.treat_biscuit, calm: `${calmBeforeTreat.toFixed(1)}→${afterTreat?.calm?.toFixed(1)}` }),
  );
  await sleep(200);
  await shot('03b-treat.png');
  // повторно то же лакомство этому гостю не даётся
  await clickWorld(805, 444);
  await sleep(300);
  const invAfterTreat2 = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  check('Второе лакомство тому же гостю не тратится', invAfterTreat2.treat_biscuit === invAfterTreat.treat_biscuit, `запас=${invAfterTreat2.treat_biscuit}`);

  /** Водим инструментом по питомцу, на коготках жмём лапки, и периодически гладим (сердечко). */
  async function workUntil(pred, timeoutMs = 60000) {
    const until = Date.now() + timeoutMs;
    let last = await snap();
    let shotTaken = false;
    let i = 0;
    while (Date.now() < until) {
      last = await snap();
      if (!last || pred(last)) return last;
      if (last.modalOpen) {
        // модалка (например, выбор средства/сушки/украшения или результат) — выходим, её обработает тест
        return last;
      }
      if (last.stage === 'nails') {
        const paw = last.paws.find((p) => !p.done);
        if (paw) {
          await clickWorld(paw.x, paw.y);
          await sleep(170);
          continue;
        }
      }
      // v1.15: ватный диск работает только по мордочке (овал вокруг головы) — водим в нём
      const ears = last.stage === 'ears';
      const px = ears ? 616 + (i % 3) * 24 : 600 + (i % 3) * 36;
      const py = ears ? 280 + (i % 4) * 14 : 350 + (i % 4) * 26;
      await moveWorld(px, py);
      await page.mouse.down();
      for (let k = 0; k < 9; k++) {
        const tx = ears ? 604 + ((k + i) % 2) * 54 : 590 + ((k + i) % 2) * 96;
        const ty = ears ? 268 + ((k * 2 + i) % 3) * 22 : 330 + ((k * 2 + i) % 3) * 52;
        await moveWorld(tx, ty, { steps: 3 });
        await sleep(55);
      }
      await page.mouse.up();
      if (!shotTaken && i === 4) {
        shotTaken = true;
        await page.screenshot({ path: path.join(OUT, `stage-${last.stage}.png`) });
        console.log(`    📸 stage-${last.stage}.png`);
      }
      // погладить (сердечко)
      await clickWorld(842, 336);
      await sleep(120);
      i++;
    }
    return await snap();
  }

  /** Между клиентами: дожидаемся «свободной минутки» и зовём гостя кнопкой. */
  async function callNextFromIdle(petId) {
    let st = await waitFor((x) => x.idle === true || (x.clientCardOpen === true && x.petId === petId), 8000);
    if (st?.idle) {
      await sleep(350);
      await clickW(825, 612); // кнопка «Позвать гостя» над полосой подсказки
    }
    st = await waitFor((x) => x.clientCardOpen === true && x.petId === petId, 15000);
    return st;
  }

  // --- глазки и ушки → коготки
  s = await workUntil((x) => x.stage === 'nails', 45000);
  check('Глазки и ушки протёрты ватным диском, начались коготки', s?.stage === 'nails', `stage=${s?.stage}, ears=${s?.stepProgress}`);
  await sleep(450);
  await shot('04-nails.png');
  const nails0 = await snap();
  check('Коготки: 4 лапки-цели ждут щипцов', nails0?.stage === 'nails' && nails0?.paws.length === 4 && nails0.paws.every((p) => !p.done), JSON.stringify(nails0?.paws));
  await clickWorld(nails0.paws[0].x, nails0.paws[0].y);
  await sleep(220);
  const nails1 = await snap();
  check('Нажатие на лапку подстригает коготок (1/4)', nails1?.nailsDone === 1 && nails1?.stage === 'nails', `done=${nails1?.nailsDone}`);
  s = await workUntil((x) => x.stage === 'cut', 25000);
  check('Коготки подстрижены (4/4), началась стрижка машинкой', s?.stage === 'cut', `stage=${s?.stage}, nails=${s?.nailsDone}`);
  await sleep(450);
  await shot('05-cut.png');
  // v1.5: игрушка из «Лавки мелочей» (мир: 879, 444) — антистресс на 8 секунд
  const invBeforeToy = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  await clickWorld(879, 444);
  await sleep(350);
  const afterToy = await snap();
  const invAfterToy = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory, guard: window.__GS_DEBUG__.salon.current?.guardTimer ?? 0 }));
  check(
    'Игрушка в процессе визита: «Мячик с бубенчиком» даёт антистресс и расходуется из запаса',
    afterToy?.toyUsed === true && invAfterToy.toy_ball === (invBeforeToy.toy_ball ?? 0) - 1 && invAfterToy.guard > 5 && afterToy?.modalOpen === false,
    JSON.stringify({ ball: `${invBeforeToy.toy_ball}→${invAfterToy.toy_ball}`, guard: invAfterToy.guard.toFixed(1) }),
  );

  // --- стрижка → ножницы (длинная шерсть)
  s = await workUntil((x) => x.stage === 'scissors', 45000);
  check('Стрижка завершена, длинношёрстной Луне — ровнение ножницами', s?.stage === 'scissors' && s?.fur === 0, `stage=${s?.stage}, fur=${s?.fur?.toFixed(2)}, panics=${s?.panics}`);
  await sleep(450);
  await shot('06-scissors.png');

  // --- ножницы → мытьё
  s = await workUntil((x) => x.stage === 'wash', 45000);
  check('Ножницы → мытьё губкой', s?.stage === 'wash', `stage=${s?.stage}, panics=${s?.panics}`);
  await sleep(600);
  await shot('07-wash.png');

  // --- мытьё → выбор уходового средства (свобода выбора из «Лавки мелочей»)
  s = await workUntil((x) => x.stage === 'care', 50000);
  check('Мытьё → окно выбора уходового средства «Чем ухаживаем?»', s?.stage === 'care' && s?.modal === 'careChoice', `stage=${s?.stage}, modal=${s?.modal}, dirt=${s?.dirt?.toFixed(2)}`);
  // v1.26: после умывания маска загрязнения сброшена гарантированно — альфа 0, цель 0, текстура под текущую шерсть
  const dirtCleared = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { alpha: sc.pet.dirtImg.alpha, target: sc.pet.overlayTarget.dirt, key: sc.pet.dirtTextureKey, trimmed: sc.textures.exists('ov_dirt_luna_trimmed') };
  });
  check(
    'После умывания маска загрязнения сброшена полностью (альфа 0, цель 0, текстура под стриженую шерсть)',
    dirtCleared.alpha === 0 && dirtCleared.target === 0 && dirtCleared.key === 'ov_dirt_luna_trimmed' && dirtCleared.trimmed,
    JSON.stringify(dirtCleared),
  );
  // v1.34: внешний вид отражает процедуры — коготки после стрижки когтей скрыты, после уходового средства появляется глянец
  const coatState = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return {
      clawsKey: sc.pet.clawsImg.texture.key,
      clawsAlpha: sc.pet.clawsImg.alpha,
      clawsTarget: sc.pet.overlayTarget.claws,
      glossKey: sc.pet.glossImg.texture.key,
      glossAlpha: sc.pet.glossImg.alpha,
      glossTarget: sc.pet.overlayTarget.gloss,
    };
  });
  check(
    'Внешний вид после процедур (v1.34): коготки скрыты после этапа «Коготки», после уходового средства виден глянец ухоженной шерсти',
    coatState.clawsKey === 'ov_claws' && coatState.clawsAlpha === 0 && coatState.clawsTarget === 0 && coatState.glossKey === 'ov_gloss' && coatState.glossAlpha > 0.8 && coatState.glossTarget > 0.8,
    JSON.stringify(coatState),
  );
  await sleep(450);
  await shot('08-care-choice.png');
  const careText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(window.__GS_DEBUG__.salon.modal.root);
    return out.join(' | ');
  });
  check(
    'В окне выбора — все средства: стандартный уход, ромашковый бальзам, кокосовое масло, спрей-блеск, маска с арганой',
    careText.includes('Стандартный уход') && careText.includes('Ромашковый бальзам') && careText.includes('Кокосовое масло') && careText.includes('Спрей-блеск') && careText.includes('Маска с арганой'),
    '',
  );
  // выбираем «Ромашковый бальзам» (вторая карточка; центр кнопки — мир 474, 502)
  await clickW(474, 502);
  s = await waitFor((x) => x.modal === null && x.stage === 'care' && x.careId === 'care_balm', 4000);
  const invAfterCare = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  check(
    'Выбран «Ромашковый бальзам»: этап ухода начался, средство списано из запаса',
    s?.careId === 'care_balm' && !s?.modalOpen && invAfterCare.care_balm === 0,
    JSON.stringify({ care: s?.careId, modal: s?.modal, balm: invAfterCare.care_balm }),
  );
  await sleep(350);
  await shot('08-care.png');

  // --- уход → вытирание
  s = await workUntil((x) => x.stage === 'towel', 45000);
  check('Уход нанесён → вытирание полотенцем', s?.stage === 'towel' && (s?.calm ?? 0) > 40, `stage=${s?.stage}, calm=${Math.round(s?.calm ?? 0)}`);
  await sleep(500);
  await shot('09-towel.png');

  // --- вытирание → выбор сушки
  s = await workUntil((x) => x.modal === 'dryChoice', 45000);
  check('Появился выбор способа сушки', s?.modal === 'dryChoice', `modal=${s?.modal}, wet=${s?.wet?.toFixed(2)}`);
  await sleep(350);
  await shot('10-dry-choice.png');

  // Луна боится фена → выбираем шкаф (основное действие)
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === 'cabinet' && !x.modalOpen, 5000);
  check('Выбран тихий сушильный шкаф', s?.stage === 'cabinet' && s?.drying === 'cabinet');
  await sleep(700);
  await shot('11-cabinet.png');

  // v1.5: после сушки — финальный штрих: выбор украшения
  s = await waitFor((x) => x.modal === 'styleChoice', 30000);
  check('После процедур открывается окно финального украшения', s?.modal === 'styleChoice' && s?.styleId === null, `modal=${s?.modal}`);
  await sleep(400);
  await shot('11a-style-choice.png');
  const styleText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(window.__GS_DEBUG__.salon.modal.root);
    return out.join(' | ');
  });
  check(
    'В окне украшений: «Без украшения», бантик-роза, ленточка-сирень, ромашка, бандана, коронка',
    styleText.includes('Без украшения') && styleText.includes('Бантик-роза') && styleText.includes('Ленточка-сирень') && styleText.includes('Ромашка за ушком') && styleText.includes('Мятная бандана') && styleText.includes('Золотая коронка'),
    '',
  );
  // надеваем «Бантик-розу» (вторая карточка; кнопка — мир 424, 492)
  await clickW(424, 492);
  s = await waitFor((x) => x.styleId === 'bow_pink' && !x.modalOpen, 4000);
  const invAfterBow = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  check('Украшение «Бантик-роза» надето на питомца и списано из запаса', s?.styleId === 'bow_pink' && invAfterBow.bow_pink === 0, JSON.stringify({ style: s?.styleId, bow: invAfterBow.bow_pink }));
  await sleep(500);
  await shot('11b-finish-bow.png');

  // ждём результат
  s = await waitFor((x) => x.modal === 'result', 30000);
  check('Клиент обслужен, показан экран награды', s?.modal === 'result', `stars=${s?.lastReward?.stars}, coins=${s?.lastReward?.coins}`);
  // v1.34: на финале визита питомец — стриженый, с глянцем ухоженной шерсти и без коготков
  const finishCoat = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { fur: sc.pet.fur, claws: sc.pet.overlayTarget.claws, gloss: sc.pet.overlayTarget.gloss };
  });
  // на экране награды виден кадр сушки (стадия dry/cabinet — глянец 0.75), после закрытия окна — финальная стадия (0.9)
  check(
    'Финал визита (v1.34): постриженная шерсть, глянец ухоженной шерсти и скрытые коготки',
    finishCoat.fur === 'trimmed' && finishCoat.claws === 0 && finishCoat.gloss > 0.6,
    JSON.stringify(finishCoat),
  );
  const reward = s?.lastReward;
  check('Награда начислена (монеты/звёзды выросли)', (s?.coins ?? 0) > 60 && (s?.stars ?? 0) >= 1, `coins=${s?.coins}, stars=${s?.stars}`);
  // v1.22: аналитика воронки и ленивая догрузка украшений
  const an1 = await page.evaluate(() => ({ r: window.__GS_DEBUG__.analytics.report(), wear: window.__GS_DEBUG__.salon.textures.exists('wear_bow_pink') }));
  check(
    'Аналитика (v1.22): визит учтён в воронке (visit_done=1, звёзды/монеты, время до первого визита)',
    an1.r.counters.visit_done === 1 && an1.r.counters.visit_start === 1 && (an1.r.counters['visit_done.stars'] ?? 0) >= 1 && an1.r.funnel.firstVisitSec !== null && an1.r.funnel.visitDone === 1,
    JSON.stringify({ c: an1.r.counters, f: an1.r.funnel }).slice(0, 220),
  );
  check('Текстуры (v1.22): украшения догрузились по требованию к финальному штриху (wear_bow_pink)', an1.wear === true);
  check('Учтён характер (боится фена → шкаф)', reward?.dryMethod === 'cabinet' && reward?.triggerBonus >= 10, `bonus=${reward?.triggerBonus}`);
  check(
    'Свобода выбора учтена в награде: в отчёте бальзам и бантик, бантик даёт +20% опыта',
    reward?.careId === 'care_balm' && reward?.styleId === 'bow_pink' && Math.abs((reward?.bonusXpPct ?? 0) - 0.2) < 1e-6 && (reward?.repExtra ?? 0) === 0,
    JSON.stringify({ care: reward?.careId, style: reward?.styleId, xpPct: reward?.bonusXpPct, rep: reward?.repExtra }),
  );
  // v1.29: первый визит дня ×2 и «следующая цель» на экране награды
  const resText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    const m = window.__GS_DEBUG__.salon.modal;
    walk(m.root);
    walk(m.panel);
    return out.join(' | ');
  });
  check(
    'Цикл (v1.29): первый визит дня оплачен ×2 — на экране награды есть «первый визит дня ×2»',
    (reward?.firstVisitBonus ?? 0) > 0 && reward?.coins === 2 * (reward?.firstVisitBonus ?? 0) && resText.includes('первый визит дня ×2'),
    JSON.stringify({ bonus: reward?.firstVisitBonus, coins: reward?.coins, tail: resText.slice(-170) }),
  );
  check(
    'Цикл (v1.29): «следующая цель» на экране награды — «До 2 уровня: … опыта» и «Следующий гость: Барсик»',
    /До 2 уровня: \d+ опыта/.test(resText) && resText.includes('Следующий гость: Барсик'),
    resText.slice(-220),
  );
  const careStats = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.stats }));
  check('Статистика ухода учтена (глазки, коготки, ножницы, средство)', careStats.earsCleaned === 1 && careStats.nailsClipped === 1 && careStats.scissorsUsed === 1 && careStats.careApplied === 1 && careStats.careSteps === 4, JSON.stringify({ ears: careStats.earsCleaned, nails: careStats.nailsClipped, sc: careStats.scissorsUsed, care: careStats.careApplied, steps: careStats.careSteps }));
  const meet1 = await page.evaluate(() => ({ met: [...window.__GS_DEBUG__.store.data.metClients], first: window.__GS_DEBUG__.salon.getSnapshot().lastReward?.firstMeet, coins: window.__GS_DEBUG__.store.data.coins }));
  check(
    'Книга знакомств: Луна записана, начислен бонус новичка +15',
    meet1.met.includes('luna') && meet1.first === true && meet1.coins >= 85 + (reward?.coins ?? 0) + 15,
    JSON.stringify({ met: meet1.met, first: meet1.first, coins: meet1.coins, rewardCoins: reward?.coins }),
  );
  await sleep(1300);
  await shot('12-result.png');

  // Rewarded-реклама на экране награды: ×2 монеты (в браузере SDK нет — подменяем просмотр успехом)
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    h.showRewarded = () => Promise.resolve(true);
  });
  const coinsBeforeAd = (await snap())?.coins ?? 0;
  const adYResult = await modalBtnY('×2 монеты');
  check('Кнопка «×2 за рекламу» стоит ниже подписей о бонусах (не перекрывает их)', adYResult !== null && adYResult > 0, `adY=${adYResult}`);
  await clickW(640, 360 + adYResult); // кнопка «×2 монеты за рекламу»
  await sleep(650);
  s = await snap();
  const adStats = await page.evaluate(() => ({ views: window.__GS_DEBUG__.store.data.stats.adViews }));
  check('Реклама ×2 на экране награды удваивает монеты за визит', s?.coins === coinsBeforeAd + (reward?.coins ?? 0) && adStats.views === 1, `coins ${coinsBeforeAd}→${s?.coins} (+${reward?.coins}), views=${adStats.views}`);
  await shot('12b-result-ad.png');

  // ================= 3b. Свободная минутка между клиентами =================
  console.log('\n[3b] Свободная минутка: время на обустройство салона');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.idle === true, 6000);
  check('После клиента началась «свободная минутка» (окно на кастомизацию)', s?.idle === true && s?.stage === null && s?.modalOpen === false, `idle=${s?.idle}, stage=${s?.stage}`);
  const idleA = s;
  // v1.30: обслуженный питомец убегает к двери и скрывается — на сцене его больше нет
  const idleB = await waitFor((x) => x.petVisible === false, 3000, 100);
  check('v1.30: питомец после визита уходит из зала (в «свободную минутку» его нет на сцене)', idleB?.petVisible === false, `petVisible=${idleB?.petVisible}`);
  check('Таймер простоя идёт, часы двигаются к приходу гостя', (idleB?.idleLeft ?? 99) < (idleA?.idleLeft ?? 0) && (idleB?.clock ?? 0) > (idleA?.clock ?? 0), `left ${idleA?.idleLeft?.toFixed(1)}→${idleB?.idleLeft?.toFixed(1)}, clock ${idleA?.clock?.toFixed(0)}→${idleB?.clock?.toFixed(0)}`);
  // v1.30: кнопка «Позвать гостя» стала компактнее и по высоте близка к соседним
  const idleBtns = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return {
      play: [sc.idlePlayBtn.bw, sc.idlePlayBtn.bh],
      reno: [sc.idleDecorBtn.bw, sc.idleDecorBtn.bh],
      call: [sc.idleCallBtn.bw, sc.idleCallBtn.bh],
    };
  });
  check(
    'v1.30: кнопка «Позвать гостя» компактная (250×54) и по высоте не спорит с «Поиграть»/«Обустроить салон»',
    idleBtns.call[0] === 250 && idleBtns.call[1] === 54 && idleBtns.play[1] === 46 && idleBtns.reno[1] === 46,
    JSON.stringify(idleBtns),
  );
  await shot('13-idle.png');
  // во время простоя можно обустроить салон: окно ремонта открывается с кнопки, таймер на паузе
  await clickW(560, 612); // «Обустроить салон»
  s = await waitFor((x) => x.modal === 'decor', 4000);
  check('Во время «свободной минутки» открывается окно обустройства салона', s?.modal === 'decor' && s?.idle === true, `modal=${s?.modal}, idle=${s?.idle}`);
  const idlePausedA = (await snap())?.idleLeft ?? 0;
  await sleep(550);
  const idlePausedB = (await snap())?.idleLeft ?? 0;
  check('Пока открыто окно обустройства, таймер простоя стоит', Math.abs(idlePausedA - idlePausedB) < 0.05, `${idlePausedA.toFixed(2)}→${idlePausedB.toFixed(2)}`);
  await page.keyboard.press('Escape');
  await sleep(500);
  s = await snap();
  check('После закрытия обустройства простой продолжается', s?.modal === null && s?.idle === true, `modal=${s?.modal}, idle=${s?.idle}`);

  // ---------- v1.13–1.16: «Игровой уголок» — бесконечные мини-игры в свободную минутку ----------
  console.log('  [3c] Мини-игры: кнопка «Игры», «Три в ряд», «Блоки», «Пазл» — бесконечные партии и реклама');
  const setGameTimeScale = (v) =>
    page.evaluate((s) => {
      const sc = window.__GS_DEBUG__.salon;
      sc.time.timeScale = s;
      sc.tweens.timeScale = s;
    }, v);
  // медленный headless-рендер: ускоряем игровые таймеры и твины мини-игр
  await setGameTimeScale(6);
  const gamesBtnState = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { vis: !!sc.gamesBtn, alpha: sc.gamesBtn?.alpha ?? 0 };
  });
  check('В свободную минутку кнопка «Мини-игры» на правой кромке активна', gamesBtnState.vis && gamesBtnState.alpha === 1, JSON.stringify(gamesBtnState));
  await clickW(1252, 246);
  s = await waitFor((x) => x.modal === 'games', 4000);
  check('Кнопка «Мини-игры» открывает «Игровой уголок» поверх свободной минутки', s?.modal === 'games' && s?.idle === true, `modal=${s?.modal}, idle=${s?.idle}`);
  const gameText = () =>
    page.evaluate(() => {
      const sc = window.__GS_DEBUG__.salon;
      const out = [];
      const walk = (o) => {
        if (!o) return;
        if (typeof o.text === 'string') out.push(o.text);
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      walk(sc.modal.panel);
      return out.join(' | ');
    });
  let gText = await gameText();
  check(
    'Лобби: три бесконечные игры — «Три в ряд», «Блоки» (девять квадратов 3×3), «Пазл» — с наградами за партию и счётчиком',
    gText.includes('Три в ряд') && gText.includes('Блоки') && gText.includes('ДЕВЯТЬ КВАДРАТОВ') && gText.includes('Пазл') && gText.includes('+12 монет за партию') && gText.includes('+10 монет за партию') && gText.includes('Оплачиваемых партий сегодня: 5 из 5'),
    gText.slice(0, 160),
  );
  check(
    'Энергия мини-игр (v1.20): в лобби запас «Лапки: 5 из 5», «запас полон», партия стоит 1 лапку, есть кнопки «+2 лапки за рекламу (4)» и «+1 лапка за 20 монет»',
    gText.includes('Лапки: 5 из 5') && gText.includes('запас полон') && gText.includes('партия — 1 лапка') && gText.includes('+2 лапки за рекламу (4)') && gText.includes('+1 лапка за 20 монет'),
    gText.slice(-260),
  );
  const energyStart = await page.evaluate(() => ({ info: window.__GS_DEBUG__.store.mgEnergyInfo(), energy: window.__GS_DEBUG__.store.data.minigames.energy }));
  check(
    'Энергия мини-игр: старт с полным запасом (5), рекламных лапок сегодня 4, цена лапки 20 монет',
    energyStart.info.energy === 5 && energyStart.info.max === 5 && energyStart.info.nextInMs === 0 && energyStart.info.adLeft === 4 && energyStart.info.adLimit === 4 && energyStart.info.coinPrice === 20 && energyStart.energy === 5,
    JSON.stringify(energyStart),
  );
  await sleep(350);
  await shot('13a-games-lobby.png');
  const idleG0 = (await snap())?.idleLeft ?? 0;
  await sleep(500);
  const idleG1 = (await snap())?.idleLeft ?? 0;
  check('Пока открыт игровой уголок, таймер свободной минутки стоит', Math.abs(idleG0 - idleG1) < 0.05, `${idleG0.toFixed(2)}→${idleG1.toFixed(2)}`);
  const coinsMg0 = (await snap())?.coins ?? 0;

  // --- «Три в ряд»: раунды с целью и запасом ходов, обмен кликами по плиткам, поражение и «Продолжить за рекламу»
  // позиция кнопки в раскладке 1280×720 по началу её подписи (сумма координат по цепочке родителей)
  const findTextPos = (prefix) =>
    page.evaluate((pfx) => {
      const sc = window.__GS_DEBUG__.salon;
      let found = null;
      const walk = (o, ax, ay) => {
        if (!o || found) return;
        const x = ax + (o.x || 0);
        const y = ay + (o.y || 0);
        if (typeof o.text === 'string' && o.text.startsWith(pfx)) {
          found = { x, y };
          return;
        }
        if (Array.isArray(o.list)) o.list.forEach((c) => walk(c, x, y));
      };
      walk(sc.modal.panel, 0, 0);
      return found;
    }, prefix);
  await page.evaluate(() => window.__GS_DEBUG__.games.startGame('match3'));
  await sleep(700);
  // v1.19: каждая партия стоит 1 лапку энергии — проверяем списание при запуске
  const m3Energy = await page.evaluate(() => ({
    energy: window.__GS_DEBUG__.store.data.minigames.energy,
    nextInMs: window.__GS_DEBUG__.store.mgEnergyInfo().nextInMs,
    screen: window.__GS_DEBUG__.games.screen,
  }));
  check(
    'Энергия мини-игр: запуск партии списывает 1 лапку и запускает таймер восстановления',
    m3Energy.energy === 4 && m3Energy.screen === 'match3' && m3Energy.nextInMs > 0 && m3Energy.nextInMs <= 480000,
    JSON.stringify(m3Energy),
  );
  gText = await gameText();
  check('В экране игры виден остаток лапок («Лапки: 4 из 5»)', gText.includes('Лапки: 4 из 5'), gText.slice(-160));
  const m3a = await page.evaluate(() => window.__GS_DEBUG__.games.active.debugState());
  check(
    '«Три в ряд» (v1.24): поле 8×8 без готовых троек, раунд 1 с целью 420 и запасом 16 ходов, подсказка есть',
    m3a.status === 'playing' && m3a.board.length === 64 && m3a.moves === 0 && m3a.round === 1 && m3a.goal === 420 && m3a.movesLeft === 16 && m3a.roundGained === 0 && Array.isArray(m3a.hint) && m3a.hint.length === 2,
    JSON.stringify({ status: m3a.status, cells: m3a.board.length, moves: m3a.moves, round: m3a.round, goal: m3a.goal, movesLeft: m3a.movesLeft, hint: m3a.hint }),
  );
  // v1.24: подсказка лимитирована — 3 бесплатных на партию, дальше «за рекламу» (+2, одна тратится сразу)
  gText = await gameText();
  check('«Три в ряд»: подсказка с лимитом — на старте «Подсказка · 3»', m3a.hintsLeft === 3 && gText.includes('Подсказка · 3'), `hints=${m3a.hintsLeft}, tail=${gText.slice(-140)}`);
  for (let h = 0; h < 3; h++) {
    const hp = await findTextPos('Подсказка');
    if (hp) await clickW(hp.x, hp.y);
    await sleep(380);
  }
  const m3Hints0 = await page.evaluate(() => window.__GS_DEBUG__.games.active.debugState().hintsLeft);
  gText = await gameText();
  check('«Три в ряд»: три бесплатные подсказки израсходованы — кнопка стала «Подсказка за рекламу»', m3Hints0 === 0 && gText.includes('Подсказка за рекламу'), `hints=${m3Hints0}, tail=${gText.slice(-140)}`);
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    window.__realShowRewarded = h.showRewarded;
    h.showRewarded = () => Promise.resolve(true);
  });
  const hintsAd0 = await page.evaluate(() => ({ ad: window.__GS_DEBUG__.store.data.stats.adViews, used: window.__GS_DEBUG__.analytics.report().counters.hint_used ?? 0 }));
  const hpAd = await findTextPos('Подсказка');
  if (hpAd) await clickW(hpAd.x, hpAd.y);
  await sleep(700);
  const hintsAd1 = await page.evaluate(() => ({
    hints: window.__GS_DEBUG__.games.active.debugState().hintsLeft,
    ad: window.__GS_DEBUG__.store.data.stats.adViews,
    used: window.__GS_DEBUG__.analytics.report().counters.hint_used ?? 0,
    adHint: window.__GS_DEBUG__.analytics.report().counters.hint_ad ?? 0,
  }));
  gText = await gameText();
  check(
    '«Три в ряд»: подсказка за рекламу даёт +2 (одна тратится сразу) — остаётся «Подсказка · 1», ролик и аналитика учтены',
    hintsAd1.hints === 1 && hintsAd1.ad === hintsAd0.ad + 1 && hintsAd1.used >= 3 && hintsAd1.adHint >= 1 && gText.includes('Подсказка · 1'),
    JSON.stringify({ ...hintsAd1, adBefore: hintsAd0.ad }),
  );
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    if (window.__realShowRewarded) h.showRewarded = window.__realShowRewarded;
  });
  await sleep(300);
  const tileScreen = (i) => ({ x: 352 + ((i % 8) - 3.5) * 68, y: 402 + (Math.floor(i / 8) - 3.5) * 68 });
  const tp1 = tileScreen(m3a.hint[0]);
  const tp2 = tileScreen(m3a.hint[1]);
  for (let t = 0; t < 6; t++) {
    await page.mouse.click(tp1.x, tp1.y);
    await sleep(300);
    if (await page.evaluate((i) => window.__GS_DEBUG__.games.active?.selected === i, m3a.hint[0])) break;
  }
  const waitM3 = async (pred, timeout = 9000) => {
    const until = Date.now() + timeout;
    let st = null;
    while (Date.now() < until) {
      st = await page.evaluate(() => window.__GS_DEBUG__.games.active?.debugState() ?? null);
      if (st && pred(st)) return st;
      await sleep(120);
    }
    return st;
  };
  for (let t = 0; t < 4; t++) {
    await page.mouse.click(tp2.x, tp2.y);
    const st = await waitM3((x) => x.moves >= 1, 1800);
    if (st && st.moves >= 1) break;
  }
  const m3b = await waitM3((x) => x.moves >= 1 && x.board.length === 64, 12000);
  await sleep(500);
  const m3b2 = await page.evaluate(() => window.__GS_DEBUG__.games.active.debugState());
  check(
    'Зверята меняются местами по клику и собирают ряд: очки растут, ход засчитан (осталось 15 из 16), партия продолжается',
    m3b?.moves === 1 && m3b2.score > 0 && m3b2.movesLeft === 15 && m3b2.roundGained === m3b2.score && m3b2.status === 'playing',
    JSON.stringify({ score: m3b2.score, moves: m3b2.moves, movesLeft: m3b2.movesLeft, status: m3b2.status }),
  );
  await shot('13b-match3.png');
  // авто-игра на ускоренных таймерах: десятки ходов подряд без долгих ожиданий
  await setGameTimeScale(18);
  const m3end = await page.evaluate(async () => {
    const a = window.__GS_DEBUG__.games.active;
    const mk = (seed) => {
      let x = (seed >>> 0) || 1;
      return () => {
        x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
        return x / 4294967296;
      };
    };
    const coins0 = window.__GS_DEBUG__.store.data.coins;
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    if (!window.__realShowInterstitial) window.__realShowInterstitial = h.showInterstitial;
    window.__interCalls = 0;
    h.showInterstitial = () => {
      window.__interCalls += 1;
      return Promise.resolve();
    };
    a.rng = mk(1);
    a.newGame();
    await new Promise((r) => setTimeout(r, 400));
    // проходим первый раунд авто-игрой (лучший ход): цель 420 за 16 ходов набирается с запасом
    let steps = 0;
    while (a.debugState().status === 'playing' && a.debugState().round < 2 && steps < 40) {
      const mv = a.bestMove();
      if (mv) await a.trySwap(mv[0], mv[1]);
      else await new Promise((r) => setTimeout(r, 200));
      steps++;
    }
    const afterRound = a.debugState();
    // дальше играем до поражения (ходы кончились раньше цели), но не дольше 30 ходов — потом форсируем поражение
    let guard = 0;
    while (a.debugState().status === 'playing' && guard < 30) {
      const mv = a.bestMove();
      if (mv) await a.trySwap(mv[0], mv[1]);
      else await new Promise((r) => setTimeout(r, 200));
      guard++;
    }
    if (a.debugState().status === 'playing') a.debugForceLose();
    await new Promise((r) => setTimeout(r, 400));
    const st = a.debugState();
    return { afterRound, st, res: a.lastResult, coins: window.__GS_DEBUG__.store.data.coins - coins0, mg: { ...window.__GS_DEBUG__.store.data.minigames }, inter: window.__interCalls };
  });
  await setGameTimeScale(6);
  check(
    '«Три в ряд»: цель раунда (420) набрана — начинается раунд 2 с целью 630, полным запасом ходов (16) и бонусом за сэкономленные',
    m3end.afterRound.status === 'playing' && m3end.afterRound.round === 2 && m3end.afterRound.goal === 630 && m3end.afterRound.movesLeft === 16 && m3end.afterRound.roundGained === 0 && m3end.afterRound.score >= 420,
    JSON.stringify({ round: m3end.afterRound.round, goal: m3end.afterRound.goal, movesLeft: m3end.afterRound.movesLeft, score: m3end.afterRound.score, moves: m3end.afterRound.moves }),
  );
  check(
    '«Три в ряд»: ходы кончились раньше цели — поражение, рекорд по очкам и +12 монет записаны',
    m3end.st.status === 'ended' && m3end.st.movesLeft <= 0 && m3end.st.score >= 150 && m3end.res?.coins === 12 && m3end.mg.paidWins === 1 && m3end.mg.bestMatch3 === m3end.st.score && m3end.coins === 12,
    JSON.stringify({ status: m3end.st.status, movesLeft: m3end.st.movesLeft, score: m3end.st.score, round: m3end.st.round, res: m3end.res, mg: m3end.mg }),
  );
  check('Реклама (v1.20): межстраничная не показывается в момент появления итогов партии — игрок сначала видит результат', m3end.inter === 0, `inter=${m3end.inter}`);
  await sleep(500);
  await shot('13c-match3-result.png');
  // «Продолжить за рекламу» в «Трёх в ряд»: на проигранной с нулём очков партии (без побочных монет) жмём кнопку с подменённым роликом
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    window.__realShowRewarded = h.showRewarded;
    h.showRewarded = () => Promise.resolve(true);
  });
  await page.evaluate(() => {
    const a = window.__GS_DEBUG__.games.active;
    a.newGame();
    a.debugForceLose();
  });
  await sleep(500);
  gText = await gameText();
  check('«Три в ряд»: при поражении есть кнопка «Продолжить: +10 ходов за рекламу»', gText.includes('Продолжить: +10 ходов за рекламу'), gText.slice(-160));
  const m3AdViews = await page.evaluate(() => window.__GS_DEBUG__.store.data.stats.adViews);
  const m3RevPos = await findTextPos('Продолжить');
  if (m3RevPos) await clickW(m3RevPos.x, m3RevPos.y);
  let m3Rev = null;
  for (let t = 0; t < 40; t++) {
    await sleep(150);
    const st = await page.evaluate(() => {
      const a = window.__GS_DEBUG__.games.active;
      return a ? { ...a.debugState(), adViews: window.__GS_DEBUG__.store.data.stats.adViews } : null;
    });
    if (st && st.revived && st.status === 'playing' && st.movesLeft === 10) {
      m3Rev = st;
      break;
    }
  }
  check(
    '«Три в ряд»: «Продолжить за рекламу» добавляет 10 ходов и возвращает в игру',
    !!m3Rev && m3Rev.adViews === m3AdViews + 1 && m3Rev.revived === true && m3Rev.round === 1 && m3Rev.movesLeft === 10,
    JSON.stringify({ revived: m3Rev?.revived, round: m3Rev?.round, movesLeft: m3Rev?.movesLeft, adViews: m3Rev?.adViews }),
  );
  await sleep(300);
  await shot('13c2-match3-revived.png');
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    if (window.__realShowRewarded) h.showRewarded = window.__realShowRewarded;
  });

  // --- «Блоки»: крупное поле 9×9 из девяти квадратов 3×3, фигурки перетаскивают мышью с подноса на фоне справа
  await page.evaluate(() => window.__GS_DEBUG__.games.startGame('tetris'));
  await sleep(900);
  const b0 = await page.evaluate(() => {
    const a = window.__GS_DEBUG__.games.active;
    return { ...a.debugState(), layout: a.debugLayout(), spots: [a.findSpot(0), a.findSpot(1), a.findSpot(2)] };
  });
  check(
    '«Блоки» (v1.24): поле 9×9 (клетка 62 px, поле 558 px), фигурки на подносе — в натуральную величину (клетка 62 px, как на поле)',
    b0.status === 'playing' && b0.board.length === 81 && b0.layout.cell === 62 && b0.layout.cell * 9 === 558 && b0.layout.trayCell === 62 && b0.layout.traySlots.every((s) => s.scale >= 0.5 && s.scale <= 1) && b0.pieces.length === 3 && b0.pieces.every(Boolean) && b0.spots[0] !== null,
    JSON.stringify({ layout: b0.layout, pieces: b0.pieces, spots: b0.spots }),
  );
  check(
    '«Блоки»: поднос — столбец из трёх фигурок в натуре (реальный размер, зона захвата — вся фигурка) справа от поля, слева от панели',
    (() => {
      const L = b0.layout;
      const boardRight = L.bx + (L.cell * 9) / 2;
      const half = (L.trayCell * 5) / 2;
      return (
        L.traySlots.every((s) => s.x === L.trayX) &&
        L.trayX - half > boardRight + 12 &&
        L.trayX + half < L.px &&
        L.traySlots[0].y < L.traySlots[1].y &&
        L.traySlots[1].y < L.traySlots[2].y
      );
    })(),
    JSON.stringify({ tray: b0.layout.traySlots, boardRight: b0.layout.bx + (b0.layout.cell * 9) / 2, panelX: b0.layout.px }),
  );
  await shot('13d-blocks.png');
  // v1.24: подсказка лимитирована (3 бесплатных на партию, как в «Трёх в ряд»)
  gText = await gameText();
  check('«Блоки»: подсказка с лимитом — на старте «Подсказка · 3»', b0.hintsLeft === 3 && gText.includes('Подсказка · 3'), `hints=${b0.hintsLeft}, tail=${gText.slice(-140)}`);
  const bHintPos = await findTextPos('Подсказка');
  if (bHintPos) await clickW(bHintPos.x, bHintPos.y);
  await sleep(1100);
  const bHintsAfter = await page.evaluate(() => window.__GS_DEBUG__.games.active.debugState().hintsLeft);
  gText = await gameText();
  check('«Блоки»: клик по подсказке тратит одну — «Подсказка · 2»', bHintsAfter === 2 && gText.includes('Подсказка · 2'), `hints=${bHintsAfter}, tail=${gText.slice(-140)}`);
  const bDrag = await page.evaluate(() => {
    const a = window.__GS_DEBUG__.games.active;
    const spot = a.findSpot(0);
    const pc = a.debugState().pieces[0];
    if (!spot || !pc) return null;
    const L = a.debugLayout();
    const sl = L.traySlots[0];
    // берём фигурку не за центр, а правее и ниже на 10 px — зона нажатия по всей фигурке
    const ox = 10;
    const oy = 10;
    const W = pc.w * L.cell;
    const H = pc.h * L.cell;
    const tw = W * sl.scale;
    const th = H * sl.scale;
    const fracX = (ox + tw / 2) / tw;
    const fracY = (oy + th / 2) / th;
    // при переносе фигурка «висит» над курсором: подъём = половина высоты + зазор (мышь / палец из констант игры)
    const lift = -(H / 2) - L.liftMouse;
    const boardLeft = L.bx - (L.cell * 9) / 2;
    const boardTop = L.by - (L.cell * 9) / 2;
    return {
      spot,
      w: pc.w,
      h: pc.h,
      size: pc.size,
      W,
      H,
      fracX,
      fracY,
      lift,
      slotX: 640 + sl.x + ox,
      slotY: 360 + sl.y + oy,
      cellX: 640 + boardLeft + spot.col * L.cell + fracX * W,
      cellY: 360 + boardTop + spot.row * L.cell + fracY * H - lift,
    };
  });
  let b1 = null;
  let bGhost = null;
  for (let t = 0; t < 3 && bDrag; t++) {
    const mx = (bDrag.slotX + bDrag.cellX) / 2;
    const my = (bDrag.slotY + bDrag.cellY) / 2;
    await page.mouse.move(bDrag.slotX, bDrag.slotY);
    await sleep(150);
    await page.mouse.down();
    await sleep(200);
    await page.mouse.move(mx, my, { steps: 6 });
    await sleep(220);
    const gNow = await page.evaluate(() => {
      const a = window.__GS_DEBUG__.games.active;
      return a.drag ? { x: a.drag.ghost.x, y: a.drag.ghost.y, lift: a.drag.lift } : null;
    });
    if (gNow) {
      bGhost = {
        ...gNow,
        expectX: mx - 640 - bDrag.fracX * bDrag.W + bDrag.W / 2,
        expectY: my - 360 + bDrag.lift - bDrag.fracY * bDrag.H + bDrag.H / 2,
      };
    }
    await page.mouse.move(bDrag.cellX, bDrag.cellY, { steps: 6 });
    await sleep(350);
    await page.mouse.up();
    const until = Date.now() + 3000;
    while (Date.now() < until) {
      const st = await page.evaluate(() => window.__GS_DEBUG__.games.active?.debugState() ?? null);
      if (st && st.pieces[0] === null) {
        b1 = st;
        break;
      }
      await sleep(120);
    }
    if (b1) break;
  }
  check(
    '«Блоки» (v1.24): фигурка хватается за любую точку, плавно следует за курсором и висит над ним (призрак выше курсора на половину высоты фигурки + зазор)',
    !!bGhost && Math.abs(bGhost.x - bGhost.expectX) < 4 && Math.abs(bGhost.y - bGhost.expectY) < 4 && Math.abs(bGhost.lift - bDrag.lift) < 0.01 && bGhost.lift <= -(bDrag.H / 2) - 8,
    JSON.stringify({ ghost: bGhost, drag: bDrag && { W: bDrag.W, H: bDrag.H, lift: bDrag.lift } }),
  );
  check(
    '«Блоки»: фигурка перетаскивается мышью с подноса на поле и занимает ровно свои клетки',
    !!b1 && b1.pieces[0] === null && b1.board.filter((v) => v >= 0).length === bDrag?.size && b1.score === (bDrag?.size ?? 0) * 2,
    JSON.stringify({ pieces: b1?.pieces, filled: b1?.board.filter((v) => v >= 0).length, drag: { ...bDrag }, score: b1?.score }),
  );
  await shot('13d2-blocks-placed.png');
  // автоигра до поражения: ряды/столбцы/квадраты 3×3 исчезают, очки растут
  const bEnd = await page.evaluate(async () => {
    const a = window.__GS_DEBUG__.games.active;
    let steps = 0;
    for (let i = 0; i < 800; i++) {
      if (a.debugState().status !== 'playing') break;
      a.debugAutoDrop();
      steps++;
      if (i % 20 === 0) await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => setTimeout(r, 400));
    return { steps, st: a.debugState(), res: a.lastResult, coins: window.__GS_DEBUG__.store.data.coins, mg: { ...window.__GS_DEBUG__.store.data.minigames } };
  });
  check(
    '«Блоки»: полные ряды и квадраты исчезают, партия длится до заполнения поля и даёт +12 монет и рекорд',
    bEnd.st.status === 'ended' && bEnd.st.lines > 0 && bEnd.st.score >= 150 && bEnd.res?.coins === 12 && bEnd.mg.paidWins === 2 && bEnd.mg.bestTetris === bEnd.st.score && bEnd.coins === coinsMg0 + 24,
    JSON.stringify({ status: bEnd.st.status, score: bEnd.st.score, lines: bEnd.st.lines, res: bEnd.res, mg: bEnd.mg }),
  );
  await sleep(500);
  await shot('13e-blocks-result.png');
  gText = await gameText();
  check('При поражении в «Блоках» есть кнопка «Продолжить за рекламу»', gText.includes('Продолжить за рекламу'), gText.slice(-160));
  // «Продолжить за рекламу»: подменяем rewarded-рекламу площадки на успешный ролик и жмём кнопку
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    window.__realShowRewarded = h.showRewarded;
    h.showRewarded = () => Promise.resolve(true);
  });
  const adViewsBefore = await page.evaluate(() => window.__GS_DEBUG__.store.data.stats.adViews);
  const filledBeforeRevive = bEnd.st.board.filter((v) => v >= 0).length;
  // позиция кнопки в раскладке 1280×720: сумма координат по цепочке родителей (панель → контент → оверлей)
  const revivePos = await findTextPos('Продолжить');
  if (revivePos) await clickW(revivePos.x, revivePos.y);
  let bRev = null;
  for (let t = 0; t < 40; t++) {
    await sleep(150);
    const st = await page.evaluate(() => {
      const a = window.__GS_DEBUG__.games.active;
      return a ? { ...a.debugState(), spots: [a.findSpot(0), a.findSpot(1), a.findSpot(2)], adViews: window.__GS_DEBUG__.store.data.stats.adViews } : null;
    });
    if (st && st.revived && st.status === 'playing') {
      bRev = st;
      break;
    }
  }
  check(
    '«Блоки»: «Продолжить за рекламу» очищает самые загруженные квадраты 3×3, даёт лёгкие фигурки и возвращает в игру',
    !!bRev && bRev.adViews === adViewsBefore + 1 && bRev.board.filter((v) => v >= 0).length < filledBeforeRevive && bRev.pieces.every(Boolean) && bRev.spots.filter(Boolean).length >= 2,
    JSON.stringify({ revived: bRev?.revived, filledBeforeRevive, filledAfter: bRev?.board.filter((v) => v >= 0).length, spots: bRev?.spots, adViews: bRev?.adViews }),
  );
  await sleep(400);
  await shot('13e2-blocks-revived.png');
  const bEnd2 = await page.evaluate(async () => {
    const a = window.__GS_DEBUG__.games.active;
    for (let i = 0; i < 800; i++) {
      if (a.debugState().status !== 'playing') break;
      a.debugAutoDrop();
      if (i % 20 === 0) await new Promise((r) => setTimeout(r, 40));
    }
    await new Promise((r) => setTimeout(r, 400));
    return { st: a.debugState(), res: a.lastResult, coins: window.__GS_DEBUG__.store.data.coins, mg: { ...window.__GS_DEBUG__.store.data.minigames } };
  });
  gText = await gameText();
  check(
    '«Блоки»: продолженная партия завершается с бо́льшим счётом — рекорд обновлён, повторной рекламы нет',
    bEnd2.st.status === 'ended' && bEnd2.st.revived === true && bEnd2.st.score >= bEnd.st.score && bEnd2.res?.paid === true && bEnd2.mg.bestTetris === bEnd2.st.score && bEnd2.mg.paidWins === 3 && bEnd2.coins === coinsMg0 + 36 && !gText.includes('Продолжить за рекламу'),
    JSON.stringify({ score: bEnd2.st.score, res: bEnd2.res, mg: bEnd2.mg, coins: bEnd2.coins }),
  );
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    if (window.__realShowRewarded) h.showRewarded = window.__realShowRewarded;
  });
  // v1.20: межстраничная реклама показывается при уходе с экрана итогов («К играм»), а не при его появлении
  const resLeaveBtn = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.games;
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    g.lastAdAt = 0;
    g.lastInterstitialAt = 0;
    window.__interCalls = 0;
    if (!window.__realShowInterstitial) window.__realShowInterstitial = h.showInterstitial;
    h.showInterstitial = () => {
      window.__interCalls += 1;
      return Promise.resolve();
    };
    const sc = window.__GS_DEBUG__.salon;
    const hits = [];
    const walk = (o, ax, ay) => {
      if (!o) return;
      const x = ax + (o.x || 0);
      const y = ay + (o.y || 0);
      if (typeof o.text === 'string' && o.text === 'К играм') hits.push({ x, y });
      if (Array.isArray(o.list)) o.list.forEach((c) => walk(c, x, y));
    };
    walk(sc.modal.panel, 0, 0);
    return hits[hits.length - 1] ?? null;
  });
  if (resLeaveBtn) await clickW(resLeaveBtn.x, resLeaveBtn.y);
  await sleep(550);
  const interLeave = await page.evaluate(() => ({ calls: window.__interCalls, screen: window.__GS_DEBUG__.games?.screen ?? null }));
  check('Реклама (v1.20): при уходе с экрана итогов («К играм») межстраничная показывается один раз', !!resLeaveBtn && interLeave.calls === 1 && interLeave.screen === 'lobby', JSON.stringify(interLeave));
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    if (window.__realShowInterstitial) h.showInterstitial = window.__realShowInterstitial;
  });

  // --- «Пазл»: портреты 4×4 один за другим — партия без конца; кусочки-пазлы с замками, поднос на фоне
  await page.evaluate(() => window.__GS_DEBUG__.games.startGame('puzzle'));
  await page.waitForFunction(() => window.__GS_DEBUG__.games.active?.ready === true, null, { timeout: 15000 }).catch(() => undefined);
  await sleep(600);
  const pz0 = await page.evaluate(() => {
    const a = window.__GS_DEBUG__.games.active;
    const st = a.debugState();
    const L = a.debugLayout();
    const pkey = 'mgpzj_' + st.petId;
    const tex = a.scene.textures.exists(pkey) ? a.scene.textures.get(pkey) : null;
    let atlas = null;
    if (tex) {
      const src = tex.getSourceImage();
      const W = src.width;
      const data = src.getContext('2d').getImageData(0, 0, W, src.height).data;
      const alpha = (x, y) => data[(y * W + x) * 4 + 3];
      const P = L.piecePad;
      const C = L.pieceCell;
      const T = L.pieceTile;
      // «поле» за пределами клетки (замок выступает не дальше 0.32·C, поле — 0.34·C)
      const R = P - 3;
      const a0 = Math.round(P + 0.38 * C);
      const a1 = Math.round(P + 0.62 * C);
      // пиксели контура/заливки в «поле» за пределами клетки с каждой стороны кусочка (там может быть только выступ-замок)
      const padSide = (r, c, side) => {
        const ox = c * T;
        const oy = r * T;
        let n = 0;
        const scan = (x0, x1, y0, y1) => {
          for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) if (alpha(ox + x, oy + y) > 40) n++;
        };
        if (side === 'right') scan(P + C + 6, P + C + R, a0, a1);
        if (side === 'left') scan(P - R, P - 6, a0, a1);
        if (side === 'bottom') scan(a0, a1, P + C + 6, P + C + R);
        if (side === 'top') scan(a0, a1, P - R, P - 6);
        return n;
      };
      // у каждой внутренней границы замок ровно с одной стороны: у соседа — выемка (нет пикселей в «поле»)
      let pairs = 0;
      let complement = 0;
      let tabs = 0;
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 4; c++) {
          if (c < 3) {
            const a = padSide(r, c, 'right') > 20;
            const b = padSide(r, c + 1, 'left') > 20;
            pairs++;
            if (a !== b) complement++;
            if (a) tabs++;
          }
          if (r < 3) {
            const a = padSide(r, c, 'bottom') > 20;
            const b = padSide(r + 1, c, 'top') > 20;
            pairs++;
            if (a !== b) complement++;
            if (a) tabs++;
          }
        }
      }
      atlas = { corner: alpha(2, 2), pairs, complement, tabs, frames: tex.has('q0') && tex.has('q15'), size: W };
    }
    const imgs = a.trayLayer.list.filter((o) => o.texture);
    const jitter = {
      tilted: imgs.filter((o) => Math.abs(o.angle) > 0.5).length,
      total: imgs.length,
      minLeft: imgs.length ? Math.min(...imgs.map((o) => o.x - o.displayWidth / 2)) : 0,
      maxRight: imgs.length ? Math.max(...imgs.map((o) => o.x + o.displayWidth / 2)) : 0,
      boardRight: L.bx + 2 * L.cell + 12,
      cardsX: L.px,
    };
    const ghosts = a.boardLayer.list.filter((o) => o.texture && o.texture.key === 'mgpz_' + st.petId).length;
    const gridLines = a.boardLayer.list.filter((o) => o.type === 'Graphics').length;
    return { ready: a.ready, st, tex: a.scene.textures.exists('mgpz_' + st.petId), atlas, jitter, ghosts, gridLines };
  });
  check(
    '«Пазл»: портрет 4×4 загружен и нарезан на 16 кусочков-пазлов — у всех 24 внутренних границ замок с одной стороны и выемка с другой',
    pz0.ready && pz0.tex && !!pz0.atlas && pz0.atlas.frames && pz0.atlas.corner === 0 && pz0.atlas.pairs === 24 && pz0.atlas.complement === 24 && pz0.atlas.tabs > 0 && pz0.atlas.tabs < 24,
    JSON.stringify({ atlas: pz0.atlas }),
  );
  check(
    '«Пазл»: поле под кусочки-пазлы — одна полупрозрачная картина целиком, без квадратной сетки клеток',
    pz0.ghosts === 1 && pz0.gridLines === 1,
    JSON.stringify({ ghosts: pz0.ghosts, gridGraphics: pz0.gridLines }),
  );
  check(
    '«Пазл»: кусочки на подносе вперемешку и слегка развёрнуты; поднос на фоне и не наползает ни на картину, ни на правую колонку',
    pz0.st.tray.length === 16 && pz0.st.tray.every((v) => v >= 0) && pz0.st.tray.some((v, i) => v !== i) && pz0.jitter.total === 16 && pz0.jitter.tilted > 0 && pz0.jitter.minLeft > pz0.jitter.boardRight + 2 && pz0.jitter.maxRight < pz0.jitter.cardsX - 4,
    JSON.stringify({ tray: pz0.st.tray, jitter: pz0.jitter }),
  );
  await shot('13f-puzzle.png');
  const pzClick = await page.evaluate(() => {
    const a = window.__GS_DEBUG__.games.active;
    const L = a.debugLayout();
    const s = 0;
    const piece = a.tray[s];
    return {
      piece,
      tx: 640 + L.tx + ((s % 4) - 1.5) * L.trayGap,
      ty: 360 + L.ty + (Math.floor(s / 4) - 1.5) * L.trayGap,
      bx: 640 + L.bx + ((piece % 4) - 1.5) * L.cell,
      by: 360 + L.by + (Math.floor(piece / 4) - 1.5) * L.cell,
    };
  });
  for (let t = 0; t < 6; t++) {
    await page.mouse.click(pzClick.tx, pzClick.ty);
    await sleep(300);
    if (await page.evaluate(() => window.__GS_DEBUG__.games.active?.selected === 0)) break;
  }
  for (let t = 0; t < 4; t++) {
    await page.mouse.click(pzClick.bx, pzClick.by);
    const done = await page
      .waitForFunction((p) => window.__GS_DEBUG__.games.active?.placed[p] === true, pzClick.piece, { timeout: 2500 })
      .then(() => true)
      .catch(() => false);
    if (done) break;
  }
  await sleep(500);
  const pz1 = await page.evaluate(() => window.__GS_DEBUG__.games.active.debugState());
  check('«Пазл»: кусочек выбирается на подносе и встаёт на своё место по клику (+15 очков)', pz1.placed[pzClick.piece] === true && pz1.moves === 1 && pz1.mistakes === 0 && pz1.score === 15, JSON.stringify({ placed: pz1.placed, moves: pz1.moves, score: pz1.score }));
  // промах: выбираем следующий кусочек и жмём на чужое (пустое) место картины
  const pzWrong = await page.evaluate(() => {
    const a = window.__GS_DEBUG__.games.active;
    const s = a.tray.findIndex((v) => v >= 0);
    const piece = a.tray[s];
    let wrongCell = -1;
    for (let k = 1; k < 16; k++) {
      const c = (piece + k) % 16;
      if (!a.placed[c]) {
        wrongCell = c;
        break;
      }
    }
    const L = a.debugLayout();
    return {
      s,
      piece,
      wrongCell,
      wrongFree: wrongCell >= 0,
      sx: 640 + L.tx + ((s % 4) - 1.5) * L.trayGap,
      sy: 360 + L.ty + (Math.floor(s / 4) - 1.5) * L.trayGap,
      wc: wrongCell >= 0 ? 640 + L.bx + ((wrongCell % 4) - 1.5) * L.cell : 0,
      wr: wrongCell >= 0 ? 360 + L.by + (Math.floor(wrongCell / 4) - 1.5) * L.cell : 0,
    };
  });
  if (pzWrong.wrongFree) {
    const sx = pzWrong.sx;
    const sy = pzWrong.sy;
    for (let t = 0; t < 6; t++) {
      await page.mouse.click(sx, sy);
      await sleep(300);
      if (await page.evaluate((i) => window.__GS_DEBUG__.games.active?.selected === i, pzWrong.s)) break;
    }
    const wc = pzWrong.wc;
    const wr = pzWrong.wr;
    for (let t = 0; t < 4; t++) {
      await page.mouse.click(wc, wr);
      const got = await page
        .waitForFunction(() => window.__GS_DEBUG__.games.active?.debugState().mistakes === 1, null, { timeout: 2500 })
        .then(() => true)
        .catch(() => false);
      if (got) break;
    }
    await sleep(400);
    const pzW = await page.evaluate(() => window.__GS_DEBUG__.games.active.debugState());
    check('«Пазл»: кусочек не на своём месте — промах засчитан, клетка остаётся пустой', pzW.mistakes === 1 && pzW.placed[pzWrong.wrongCell] === false, JSON.stringify({ mistakes: pzW.mistakes, moves: pzW.moves }));
  }
  await shot('13g-puzzle-placed.png');
  const pzEnd = await page.evaluate(async () => {
    const a = window.__GS_DEBUG__.games.active;
    const firstPet = a.debugState().petId;
    const deadline = Date.now() + 45000;
    while (Date.now() < deadline) {
      const st = a.debugState();
      if (st.portraits >= 1 && st.ready && !st.busy && st.petId !== firstPet && st.placed.filter(Boolean).length >= 1) break;
      if (st.ready && !st.busy) a.debugAutoPlace();
      await new Promise((r) => setTimeout(r, 120));
    }
    await new Promise((r) => setTimeout(r, 300));
    const before = window.__GS_DEBUG__.store.data.coins;
    // на картине нового портрета не должно остаться кусочков прошлого (только подсказки-призраки и сетка)
    const boardPieces = a.boardLayer.list.filter((o) => o.texture && String(o.texture.key).startsWith('mgpzj_')).length;
    a.finishRun();
    await new Promise((r) => setTimeout(r, 300));
    return { firstPet, st: a.debugState(), boardPieces, res: a.lastResult, coins: window.__GS_DEBUG__.store.data.coins - before, mg: { ...window.__GS_DEBUG__.store.data.minigames } };
  });
  check(
    '«Пазл»: собранный портрет сам сменяется следующим (без остатков прошлого), очки копятся без конца; «Закончить» даёт +10 монет и рекорд по очкам',
    pzEnd.st.status === 'ended' && pzEnd.st.portraits === 1 && pzEnd.st.petId !== pzEnd.firstPet && pzEnd.st.placed.some(Boolean) && pzEnd.boardPieces === pzEnd.st.placed.filter(Boolean).length && pzEnd.st.score >= 340 && pzEnd.res?.coins === 10 && pzEnd.mg.paidWins === 4 && pzEnd.mg.bestPuzzle === pzEnd.st.score && pzEnd.coins === 10,
    JSON.stringify({ pet: `${pzEnd.firstPet}→${pzEnd.st.petId}`, boardPieces: pzEnd.boardPieces, placed: pzEnd.st.placed.filter(Boolean).length, score: pzEnd.st.score, portraits: pzEnd.st.portraits, res: pzEnd.res, mg: pzEnd.mg }),
  );
  await sleep(500);
  await shot('13h-puzzle-result.png');
  await page.evaluate(() => window.__GS_DEBUG__.games.goLobby());
  await sleep(450);
  gText = await gameText();
  check('После партий лобби показывает рекорды по очкам и оставшиеся награды (1 из 5)', gText.includes('Оплачиваемых партий сегодня: 1 из 5') && gText.includes('Рекорд:') && !gText.includes('Рекорд: пока нет'), gText.slice(0, 160));
  await shot('13i-games-lobby-after.png');

  // --- v1.19: энергия мини-игр («лапки») — запас, восстановление, реклама, монеты и окно «Лапки закончились»
  const energyLobby = await page.evaluate(() => ({ info: window.__GS_DEBUG__.store.mgEnergyInfo(), energy: window.__GS_DEBUG__.store.data.minigames.energy }));
  check(
    'Энергия мини-игр: три сыгранные партии списали 3 лапки (осталось 2 из 5), в лобби виден остаток',
    energyLobby.energy === 2 && energyLobby.info.energy === 2 && gText.includes('Лапки: 2 из 5') && gText.includes('следующая через'),
    JSON.stringify({ energy: energyLobby.energy, info: energyLobby.info }),
  );
  // восстановление: одна лапка приходит по истечении 8 минут (проверяем сдвигом таймера в прошлое)
  const energyRegen = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const mg = st.data.minigames;
    mg.energy = 0;
    mg.nextEnergyAt = Date.now() - 1;
    const info = st.mgEnergyInfo();
    return { energy: info.energy, nextInMs: info.nextInMs };
  });
  await sleep(700);
  gText = await gameText();
  check(
    'Энергия мини-игр: лапка восстанавливается сама по таймеру (8 минут) и счётчик в лобби обновляется',
    energyRegen.energy === 1 && energyRegen.nextInMs > 0 && energyRegen.nextInMs <= 480000 && gText.includes('Лапки: 1 из 5'),
    JSON.stringify({ ...energyRegen, text: gText.slice(-120) }),
  );
  // покупка лапки за монеты (v1.20: 20 монет) кнопкой в лобби
  const coinsBeforeBuy = await page.evaluate(() => window.__GS_DEBUG__.store.data.coins);
  const coinBtnPos = await findTextPos('+1 лапка за 20');
  if (coinBtnPos) await clickW(coinBtnPos.x, coinBtnPos.y);
  await sleep(400);
  const energyBought = await page.evaluate(() => ({
    energy: window.__GS_DEBUG__.store.data.minigames.energy,
    coinUsed: window.__GS_DEBUG__.store.data.minigames.energyCoinUsed,
    coins: window.__GS_DEBUG__.store.data.coins,
  }));
  check(
    'Энергия мини-игр: «+1 лапка за 20 монет» списывает 20 монет и добавляет лапку (2 из 5)',
    !!coinBtnPos && energyBought.energy === 2 && energyBought.coinUsed === 1 && energyBought.coins === coinsBeforeBuy - 20,
    JSON.stringify({ energyBought, coinsBeforeBuy }),
  );
  // +1 лапка за рекламу (Rewarded) кнопкой в лобби
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    window.__realShowRewarded = h.showRewarded;
    h.showRewarded = () => Promise.resolve(true);
  });
  const adViewsE0 = await page.evaluate(() => window.__GS_DEBUG__.store.data.stats.adViews);
  const adBtnPos = await findTextPos('+2 лапки за рекламу');
  if (adBtnPos) await clickW(adBtnPos.x, adBtnPos.y);
  await sleep(600);
  const energyAd = await page.evaluate(() => ({
    energy: window.__GS_DEBUG__.store.data.minigames.energy,
    adUsed: window.__GS_DEBUG__.store.data.minigames.energyAdUsed,
    adViews: window.__GS_DEBUG__.store.data.stats.adViews,
  }));
  gText = await gameText();
  check(
    'Энергия мини-игр: «+2 лапки за рекламу» показывает ролик, засчитывает просмотр и добавляет 2 лапки (4 из 5, осталось 3 рекламы)',
    !!adBtnPos && energyAd.energy === 4 && energyAd.adUsed === 1 && energyAd.adViews === adViewsE0 + 1 && gText.includes('+2 лапки за рекламу (3)'),
    JSON.stringify({ energyAd, adViewsE0 }),
  );
  // нет лапок: клик «Играть» открывает окно «Лапки закончились»; «Смотреть рекламу» возвращает в игру
  await page.evaluate(() => {
    const mg = window.__GS_DEBUG__.store.data.minigames;
    mg.energy = 0;
    mg.nextEnergyAt = Date.now() + 300000;
  });
  await sleep(700);
  const playBtnPos = await findTextPos('Играть');
  if (playBtnPos) await clickW(playBtnPos.x, playBtnPos.y);
  await sleep(500);
  gText = await gameText();
  check(
    'Энергия мини-игр: без лапок партия не начинается — окно «Лапки закончились» с таймером, рекламой и покупкой за монеты',
    gText.includes('Лапки закончились') && gText.includes('Следующая лапка через') && gText.includes('Смотреть рекламу: +2 лапки (3)') && gText.includes('Купить за 20 монет') && gText.includes('Лапки: 0 из 5'),
    gText.slice(-220),
  );
  await sleep(200);
  await shot('13j-games-no-energy.png');
  const adViewsE1 = await page.evaluate(() => window.__GS_DEBUG__.store.data.stats.adViews);
  const dialogAdPos = await findTextPos('Смотреть рекламу');
  if (dialogAdPos) await clickW(dialogAdPos.x, dialogAdPos.y);
  await page.waitForFunction(() => window.__GS_DEBUG__.games.screen === 'match3' && !!window.__GS_DEBUG__.games.active, null, { timeout: 6000 }).catch(() => undefined);
  await sleep(500);
  const energyDialogRes = await page.evaluate(() => ({
    screen: window.__GS_DEBUG__.games.screen,
    game: window.__GS_DEBUG__.games.active?.id ?? null,
    energy: window.__GS_DEBUG__.store.data.minigames.energy,
    adUsed: window.__GS_DEBUG__.store.data.minigames.energyAdUsed,
    adViews: window.__GS_DEBUG__.store.data.stats.adViews,
  }));
  check(
    'Энергия мини-игр: в окне «Лапки закончились» реклама даёт +2 лапки (партия списывает одну — остаётся 1) и сразу запускает выбранную партию',
    !!dialogAdPos && energyDialogRes.screen === 'match3' && energyDialogRes.game === 'match3' && energyDialogRes.energy === 1 && energyDialogRes.adUsed === 2 && energyDialogRes.adViews === adViewsE1 + 1,
    JSON.stringify(energyDialogRes),
  );
  await shot('13j2-games-energy-started.png');
  // дневной лимит рекламных лапок: 4 в день
  await page.evaluate(() => {
    window.__GS_DEBUG__.games.goLobby();
    const mg = window.__GS_DEBUG__.store.data.minigames;
    mg.energy = 2;
    mg.nextEnergyAt = 0;
    mg.energyAdUsed = 4;
  });
  await sleep(700);
  gText = await gameText();
  const energyLimit = await page.evaluate(() => window.__GS_DEBUG__.store.mgEnergyInfo());
  check(
    'Энергия мини-игр: лимит рекламных лапок — 4 в день (кнопка «+2 лапки за рекламу (0)» неактивна)',
    energyLimit.adLeft === 0 && gText.includes('+2 лапки за рекламу (0)') && gText.includes('Лапки: 2 из 5'),
    JSON.stringify({ adLeft: energyLimit.adLeft, text: gText.slice(-120) }),
  );
  // v1.22: аналитика мини-игр и энергии
  const anMg = await page.evaluate(() => window.__GS_DEBUG__.analytics.report());
  check(
    'Аналитика (v1.22): мини-игры и энергия учтены (minigame_start/end, minigames_open, energy_empty, energy_ad, energy_coins)',
    anMg.counters.minigame_start >= 3 && anMg.counters.minigame_end >= 1 && anMg.counters.minigames_open >= 1 && (anMg.counters.energy_empty ?? 0) >= 1 && (anMg.counters.energy_ad ?? 0) >= 1 && (anMg.counters.energy_coins ?? 0) >= 1,
    JSON.stringify(Object.fromEntries(Object.entries(anMg.counters).filter(([k]) => /minigame|energy|minigames/.test(k)))).slice(0, 240),
  );
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    if (window.__realShowRewarded) h.showRewarded = window.__realShowRewarded;
    // к концу блока — полный запас лапок, чтобы не влиять на оставшиеся проверки
    const mg = window.__GS_DEBUG__.store.data.minigames;
    mg.energy = 5;
    mg.nextEnergyAt = 0;
  });
  await setGameTimeScale(1);

  // ================= v1.25: таблица лидеров мини-игр (вкладки «Три в ряд» / «Блоки», Supabase, ник) =================
  console.log('\n[3d] Таблица лидеров мини-игр: кнопка в лобби, вкладки, ник, отправка рекордов в Supabase (fetch-мок)');
  // Мок сети: запросы к Supabase (таблица gs_leaderboard + RPC gs_submit_score) обслуживает window.__lb
  await page.evaluate(() => {
    window.__lb = {
      calls: [],
      posts: [],
      rows: [
        { game: 'match3', player_id: 'gs-seed00000001', name: 'Мята-котик', score: 1234 },
        { game: 'match3', player_id: 'gs-seed00000002', name: 'Печенька', score: 640 },
        { game: 'tetris', player_id: 'gs-seed00000003', name: 'Блок-мастер', score: 890 },
      ],
    };
    window.__realFetch = window.fetch;
    window.fetch = async (url, opts) => {
      const u = String(url);
      if (u.includes('supabase.co')) {
        window.__lb.calls.push({ url: u, method: (opts && opts.method) || 'GET' });
        if (u.includes('/rpc/gs_submit_score')) {
          const b = JSON.parse(opts.body);
          window.__lb.posts.push(b);
          const i = window.__lb.rows.findIndex((r) => r.game === b.p_game && r.player_id === b.p_player_id);
          if (i >= 0) window.__lb.rows[i] = { ...window.__lb.rows[i], name: b.p_name, score: Math.max(window.__lb.rows[i].score, b.p_score) };
          else window.__lb.rows.push({ game: b.p_game, player_id: b.p_player_id, name: b.p_name, score: b.p_score });
          return new Response(null, { status: 204 });
        }
        if (u.includes('/rest/v1/gs_leaderboard')) {
          const m = u.match(/game=eq\.(\w+)/);
          const game = m ? m[1] : 'match3';
          const rows = window.__lb.rows
            .filter((r) => r.game === game)
            .sort((a, b) => b.score - a.score)
            .map((r) => ({ player_id: r.player_id, name: r.name, score: r.score }));
          return new Response(JSON.stringify(rows), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
      }
      return window.__realFetch(url, opts);
    };
  });
  const lbBtn = await findTextPos('Таблица лидеров');
  if (lbBtn) await clickW(lbBtn.x, lbBtn.y);
  await sleep(1000);
  const lb0 = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.games;
    return { screen: g.screen, game: g.leadersGame, modal: window.__GS_DEBUG__.salon.modal.name, profile: { ...window.__GS_DEBUG__.store.data.profile }, posts: window.__lb.posts.length, calls: window.__lb.calls.length };
  });
  gText = await gameText();
  check(
    'Таблица лидеров (v1.25): кнопка в лобби открывает экран с вкладкой «Три в ряд»; без ника рекорды не отправляются, таблица с сервера показана',
    !!lbBtn && lb0.screen === 'leaders' && lb0.game === 'match3' && lb0.modal === 'games' && lb0.profile.nick === '' && /^gs-[0-9a-f]{24}$/.test(lb0.profile.id) && lb0.posts === 0 && lb0.calls >= 1 && gText.includes('Мята-котик') && gText.includes('1234') && gText.includes('Задать ник') && gText.includes('Ваш рекорд'),
    JSON.stringify({ screen: lb0.screen, game: lb0.game, profile: lb0.profile, posts: lb0.posts, calls: lb0.calls }),
  );
  await shot('13k-leaders.png');
  // ник: кнопка «Задать ник» → DOM-поле ввода; запрещённый ник не сохраняется
  const nickBtn = await findTextPos('Задать ник');
  if (nickBtn) await clickW(nickBtn.x, nickBtn.y);
  await sleep(500);
  const nickDlg = await page.evaluate(() => ({ input: !!document.getElementById('gs-nick-input'), id: document.getElementById('gs-nick-input')?.value ?? null }));
  await page.fill('#gs-nick-input', 'fuck you');
  const nickSave = await findTextPos('Сохранить');
  if (nickSave) await clickW(nickSave.x, nickSave.y);
  await sleep(500);
  gText = await gameText();
  const nickBad = await page.evaluate(() => ({ nick: window.__GS_DEBUG__.store.data.profile.nick, input: !!document.getElementById('gs-nick-input') }));
  check(
    'Ник (v1.25): DOM-поле ввода открывается; запрещённый ник отклоняется фильтром, диалог остаётся открытым',
    !!nickBtn && nickDlg.input === true && nickBad.nick === '' && nickBad.input === true && gText.includes('Ник не подошёл'),
    JSON.stringify({ nickDlg, nickBad }),
  );
  // v1.30: в диалоге есть пояснение, что смена ника переименует запись; чужой ник из таблицы занять нельзя
  check('v1.30: в диалоге ника есть пояснение «Смена ника переименует вашу запись в таблице — рекорд останется ваш»', gText.includes('Смена ника переименует вашу запись в таблице'), gText.slice(0, 200));
  await page.fill('#gs-nick-input', 'мята-котик'); // ник другого игрока из таблицы (регистр не важен)
  const nickSaveDup = await findTextPos('Сохранить');
  if (nickSaveDup) await clickW(nickSaveDup.x, nickSaveDup.y);
  await sleep(500);
  gText = await gameText();
  const nickDup = await page.evaluate(() => ({ nick: window.__GS_DEBUG__.store.data.profile.nick, input: !!document.getElementById('gs-nick-input') }));
  check(
    'v1.30: ник другого игрока из таблицы («Мята-котик») не сохраняется — «Этот ник уже занят другим игроком», диалог открыт',
    nickDup.nick === '' && nickDup.input === true && gText.includes('Этот ник уже занят другим игроком'),
    JSON.stringify({ nickDup, tail: gText.slice(-160) }),
  );
  // нормальный ник → сохраняется, рекорды обеих игр уходят в RPC, в таблице появляются ник и место
  await page.fill('#gs-nick-input', 'Мастер Лапок');
  const nickSave2 = await findTextPos('Сохранить');
  if (nickSave2) await clickW(nickSave2.x, nickSave2.y);
  await sleep(1500);
  const lb1 = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.games;
    const st = window.__GS_DEBUG__.store;
    let stored = null;
    try {
      const raw = JSON.parse(localStorage.getItem('grooming-salon-save-v1') || '{}');
      stored = raw.profile?.nick ?? null;
    } catch {
      stored = null;
    }
    return {
      nick: st.data.profile.nick,
      id: st.data.profile.id,
      stored,
      input: !!document.getElementById('gs-nick-input'),
      screen: g.screen,
      game: g.leadersGame,
      posts: window.__lb.posts,
      best: { match3: st.data.minigames.bestMatch3, tetris: st.data.minigames.bestTetris },
      rows: window.__lb.rows.length,
    };
  });
  gText = await gameText();
  const postM3 = lb1.posts.find((p) => p.p_game === 'match3');
  const postBp = lb1.posts.find((p) => p.p_game === 'tetris');
  check(
    'Ник сохранён (в т.ч. в сохранении): рекорды «Трёх в ряд» и «Блоков» отправлены в Supabase (RPC gs_submit_score), в таблице появились «(вы)» и место',
    lb1.nick === 'Мастер Лапок' && lb1.stored === 'Мастер Лапок' && lb1.input === false && lb1.screen === 'leaders' && lb1.posts.length === 2 && !!postM3 && !!postBp && postM3.p_name === 'Мастер Лапок' && postBp.p_name === 'Мастер Лапок' && postM3.p_player_id === lb1.id && postBp.p_player_id === lb1.id && postM3.p_score === lb1.best.match3 && postBp.p_score === lb1.best.tetris && lb1.best.match3 > 0 && lb1.best.tetris > 0 && gText.includes('Мастер Лапок (вы)') && gText.includes('Место в таблице'),
    JSON.stringify({ nick: lb1.nick, stored: lb1.stored, posts: lb1.posts, best: lb1.best, tail: gText.slice(-180) }),
  );
  await shot('13k2-leaders-nick.png');
  // переключаемая вкладка «Блоки» — своя таблица; «Три в ряд» остаётся отдельной
  const tabBlocks = await findTextPos('Блоки');
  if (tabBlocks) await clickW(tabBlocks.x, tabBlocks.y);
  await sleep(1000);
  const lb2 = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.games;
    return { screen: g.screen, game: g.leadersGame };
  });
  gText = await gameText();
  check(
    'Переключаемая вкладка «Блоки»: показывается таблица «Блоков» (чужой рекорд и свой «(вы)»), вкладки не смешиваются',
    lb2.screen === 'leaders' && lb2.game === 'tetris' && gText.includes('Блок-мастер') && gText.includes('890') && gText.includes('Мастер Лапок (вы)'),
    JSON.stringify({ lb2, tail: gText.slice(0, 220) }),
  );
  await shot('13k3-leaders-blocks.png');
  // «К играм» возвращает в лобби, мок сети убираем
  const lbBackBtn = await findTextPos('К играм');
  if (lbBackBtn) await clickW(lbBackBtn.x, lbBackBtn.y);
  await sleep(600);
  const lbBack = await page.evaluate(() => ({ screen: window.__GS_DEBUG__.games?.screen ?? null, modal: window.__GS_DEBUG__.salon.modal.name }));
  check('Из таблицы лидеров «К играм» возвращает в лобби «Игрового уголка»', lbBack.screen === 'lobby' && lbBack.modal === 'games', JSON.stringify(lbBack));
  await page.evaluate(() => {
    if (window.__realFetch) window.fetch = window.__realFetch;
  });

  await page.keyboard.press('Escape');
  await sleep(600);
  s = await snap();
  const gamesGone = await page.evaluate(() => ({ modal: window.__GS_DEBUG__.salon.modal.name, g: window.__GS_DEBUG__.games, ui: window.__GS_DEBUG__.salon.gamesUI }));
  check('Игровой уголок закрывается по Esc, свободная минутка продолжается', s?.modal === null && s?.idle === true && gamesGone.g === null && gamesGone.ui === null, JSON.stringify(gamesGone));
  // дневной лимит наград: 5-я результативная партия платит, следующие — уже нет; партия ниже порога очков — без монет
  const mgLimit = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const before = st.data.coins;
    const a = st.addMinigameWin('puzzle', 400);
    const b = st.addMinigameWin('puzzle', 400);
    const c = st.addMinigameWin('tetris', 90);
    const d = st.addMinigameWin('tetris', 400);
    return { a, b, c, d, coins: st.data.coins - before, paid: st.data.minigames.paidWins, left: st.mgRewardsLeft() };
  });
  check('Дневной лимит наград: 5 результативных партий в день; партия ниже порога очков монет не приносит', mgLimit.a.coins === 10 && mgLimit.b.coins === 0 && mgLimit.c.coins === 0 && mgLimit.d.coins === 0 && mgLimit.coins === 10 && mgLimit.paid === 5 && mgLimit.left === 0, JSON.stringify(mgLimit));

  // ================= 4. Второй клиент: обычный фен =================
  console.log('\n[4] Второй клиент (Барсик) — свой маршрут, ветка с обычным феном');
  await sleep(200);
  await clickW(825, 612); // «Позвать гостя»
  s = await waitFor((x) => x.clientCardOpen === true && x.petId === 'barsik', 15000);
  check('Кнопка «Позвать гостя» сразу приводит следующего клиента', s?.clientCardOpen === true && s?.petId === 'barsik' && s?.idle === false, `pet=${s?.petId}, idle=${s?.idle}`);
  check('Второй клиент — Барсик (не любит воду)', s?.clientCardOpen === true && s?.petId === 'barsik', `pet=${s?.petId}, card=${s?.clientCardOpen}`);
  const barsikRoute = s?.route ?? [];
  check(
    'Маршрут Барсика отличается от маршрута Луны, без ножниц (короткая шерсть), с уходом',
    JSON.stringify(barsikRoute) !== JSON.stringify(['ears', 'nails', 'cut', 'scissors', 'wash', 'care', 'towel', 'dry']) && !barsikRoute.includes('scissors') && barsikRoute.includes('nails') && barsikRoute.includes('ears') && barsikRoute.includes('care') && barsikRoute[barsikRoute.length - 1] === 'dry',
    JSON.stringify(barsikRoute),
  );
  check('Счётчик обслуженных за день = 1', s?.servedToday === 1);
  await sleep(300);
  await shot('14-intro-barsik.png');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === x.route[0] && !x.modalOpen && !x.clientCardOpen, 5000);
  check('Уход за Барсиком начался с первого этапа его маршрута', s?.stage === s?.route[0] && s?.stage === 'nails', `stage=${s?.stage}, route=${JSON.stringify(s?.route)}`);

  // проходим весь маршрут Барсика до выбора сушки, проверяя каждый переход
  const bRoute = s?.route ?? [];
  let bIdx = 0;
  for (let guard = 0; guard < 12; guard++) {
    const cur = await snap();
    if (!cur || cur.modal === 'dryChoice' || cur.modal === 'result') break;
    if (cur.modal === 'careChoice') {
      // стандартный уход без бонусов (основное действие по Enter)
      await page.keyboard.press('Enter');
      await sleep(450);
      continue;
    }
    const idx = cur.routeIdx;
    const nextStage = cur.route[idx + 1];
    s = await workUntil((x) => x.routeIdx > idx || x.modalOpen || x.stage === 'finish', 60000);
    if (s?.modal === 'dryChoice' || s?.modal === 'result') break;
    bIdx = idx + 1;
    if (s?.stage !== nextStage) break;
  }
  s = await waitFor((x) => x.modal === 'dryChoice' || x.modal === 'result', 6000, 150);
  check('Барсик: пройдены все этапы маршрута до выбора сушки', s?.modal === 'dryChoice' && bIdx >= bRoute.length - 2, `modal=${s?.modal}, route=${JSON.stringify(bRoute)}, reached=${bIdx}, panics=${s?.panics}`);
  // чуть-чуть не хватает опыта до 2 уровня — досыпаем 50 XP (порог 2 ур. — 80 XP, v1.28),
  // чтобы гарантированно проверить окно повышения уровня (сама награда за Барсика даст остаток)
  await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    d.xp = 50;
    d.level = 1;
    // v1.28: «Ремонт и гости» ещё закрыт — на 2 уровне он откроется прямо в окне «Новый уровень!»
    d.unlocks.reno = false;
  });
  await sleep(300);
  // основной вариант для Барсика (не боится фена) — обычный фен
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === 'dry' && x.drying === 'dryer' && !x.modalOpen, 5000);
  check('Выбран обычный фен', s?.stage === 'dry' && s?.drying === 'dryer', `stage=${s?.stage}, drying=${s?.drying}`);
  await sleep(450);
  await shot('09b-dryer.png');
  s = await workUntil((x) => x.modal === 'result' || x.modal === 'styleChoice', 45000);
  if (s?.modal === 'styleChoice') {
    // без украшения — основной вариант по Enter
    await sleep(300);
    await page.keyboard.press('Enter');
    s = await waitFor((x) => x.modal === 'result', 8000);
  }
  check('Барсик обслужен феном, показана награда', s?.modal === 'result' && s?.lastReward?.dryMethod === 'dryer', `stars=${s?.lastReward?.stars}, panics=${s?.lastReward?.panics}`);
  check('Цикл (v1.29): повторный визит дня без множителя ×2 (бонус первого визита — 0)', s?.lastReward?.firstVisitBonus === 0, `firstVisitBonus=${s?.lastReward?.firstVisitBonus}`);
  check('Визит без украшения: средство — стандартный уход, бонусов от выбора нет', s?.lastReward?.careId === 'care_base' && s?.lastReward?.styleId === undefined && (s?.lastReward?.bonusXpPct ?? 0) === 0, JSON.stringify({ care: s?.lastReward?.careId, style: s?.lastReward?.styleId, xp: s?.lastReward?.bonusXpPct }));
  const meet2 = await page.evaluate(() => ({ met: [...window.__GS_DEBUG__.store.data.metClients], first: window.__GS_DEBUG__.salon.getSnapshot().lastReward?.firstMeet }));
  check('Новый знакомый Барсик добавлен в книгу знакомств', meet2.met.includes('barsik') && meet2.met.length === 2 && meet2.first === true, JSON.stringify(meet2));
  await sleep(900);
  await shot('09c-result-barsik.png');
  // после награды возможен экран повышения уровня, затем снова «свободная минутка»
  await page.keyboard.press('Enter');
  await sleep(700);
  let mid = await snap();
  let sawLevelUp = mid?.modal === 'levelup';
  let levelUpText = '';
  if (sawLevelUp) {
    await sleep(400);
    await shot('09d-levelup.png');
    levelUpText = await page.evaluate(() => {
      const out = [];
      const walk = (o) => {
        if (!o) return;
        if (typeof o.text === 'string' && o.text) out.push(o.text);
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      const m = window.__GS_DEBUG__.salon.modal;
      walk(m.root);
      walk(m.panel);
      return out.join(' | ');
    });
    await page.keyboard.press('Enter');
    await sleep(500);
  }
  s = await callNextFromIdle('mia');
  if (!sawLevelUp && s?.level >= 2) sawLevelUp = true;
  check('Повышение уровня (2 ур.) показано или достигнуто', sawLevelUp || (s?.level ?? 0) >= 2, `level=${s?.level}, xp=${s?.xp}`);
  check(
    'Видимая прогрессия (v1.28): окно «Новый уровень» показывает открывшийся раздел и опыт до следующего уровня',
    levelUpText.includes('Открылось: Ремонт и гости') && levelUpText.includes('До 3 уровня') && levelUpText.includes('опыта'),
    levelUpText.slice(0, 260),
  );
  check('Третий клиент — Мия (нетерпеливая)', s?.clientCardOpen === true && s?.petId === 'mia', `pet=${s?.petId}, card=${s?.clientCardOpen}`);
  check('Счётчик обслуженных за день = 2', s?.servedToday === 2);
  const miaRoute = s?.route ?? [];
  check('У Мии третий вариант маршрута (стрижка → глазки → коготки → мытьё → уход → …)', JSON.stringify(miaRoute) === JSON.stringify(['cut', 'ears', 'nails', 'wash', 'care', 'towel', 'dry']), JSON.stringify(miaRoute));
  await sleep(250);
  await page.keyboard.press('Enter');
  await waitFor((x) => x.stage === 'cut' && !x.modalOpen && !x.clientCardOpen, 5000);
  await sleep(400);

  // ================= 5. Магазин улучшений =================
  console.log('\n[5] Магазин, задания, пауза');
  // авто-пауза при потере фокуса окна (требование площадок)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  s = await waitFor((x) => x.modal === 'pause', 3000);
  check('Авто-пауза при потере фокуса', s?.modal === 'pause', `modal=${s?.modal}`);
  const pauseText = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string') out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.modal.panel);
    return out.join(' | ');
  });
  check('В окне паузы — подпись «© Easy Dopamine Games · 6+»', pauseText.includes('Easy Dopamine Games') && pauseText.includes('6+'), '');
  await page.keyboard.press('Escape');
  await sleep(500);
  s = await snap();
  check('Игра продолжается после снятия паузы', s?.modal === null && s?.stage === 'cut', `modal=${s?.modal}, stage=${s?.stage}`);

  // v1.13: во время ухода за гостем кнопка «Мини-игры» приглушена и не открывает игры
  const mgLockedOn = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { alpha: sc.gamesBtn?.alpha ?? 0, modal: sc.modal.name };
  });
  await clickW(1252, 246);
  await sleep(500);
  const mgLockedOff = await page.evaluate(() => ({ modal: window.__GS_DEBUG__.salon.modal.name, stage: window.__GS_DEBUG__.salon.getSnapshot().stage }));
  check('Во время ухода кнопка «Игры» приглушена и не открывает мини-игры (только подсказка)', mgLockedOn.alpha === 0.5 && mgLockedOn.modal === null && mgLockedOff.modal === null && mgLockedOff.stage === 'cut', JSON.stringify({ on: mgLockedOn, off: mgLockedOff }));

  await clickW(935, 34);
  s = await waitFor((x) => x.modal === 'shop', 3000);
  check('Магазин улучшений открылся', s?.modal === 'shop');
  await sleep(350);
  await shot('10-shop.png');
  const coinsBefore = s?.coins ?? 0;
  // первая карточка (Умная машинка, 80 монет): кнопка покупки
  await clickW(546, 187);
  await sleep(450);
  const bought = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { clipper: d.upgrades.clipper, coins: d.coins };
  });
  check('Апгрейд «Умная машинка» куплен', bought.clipper === 1 && bought.coins === coinsBefore - 80, `clipper=${bought.clipper}, coins ${coinsBefore}→${bought.coins}`);
  let expectedCoins = bought.coins;
  await sleep(300);
  await shot('11-shop-bought.png');
  // Rewarded-реклама в магазине: +50 монет (до 3 раз в день)
  const shopViewsBefore = await page.evaluate(() => window.__GS_DEBUG__.store.data.stats.adViews);
  await clickW(208, 84);
  await sleep(650);
  const shopAd = await page.evaluate(() => ({ coins: window.__GS_DEBUG__.store.data.coins, left: window.__GS_DEBUG__.store.adExtraLeft(), views: window.__GS_DEBUG__.store.data.stats.adViews }));
  check('Реклама в магазине даёт +50 монет (лимит 3/день)', shopAd.coins === bought.coins + 50 && shopAd.left === 2 && shopAd.views === shopViewsBefore + 1, JSON.stringify({ ...shopAd, before: shopViewsBefore }));
  await shot('11b-shop-ad.png');
  await page.keyboard.press('Escape');
  await sleep(350);

  await clickW(793, 34);
  s = await waitFor((x) => x.modal === 'quests', 3000);
  check('Окно заданий и целей открылось', s?.modal === 'quests');
  await sleep(350);
  await shot('12-quests.png');
  const dayQuestText = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string') out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.modal.panel);
    return out.join(' | ');
  });
  check(
    'Экстра-награда мини-игр в заданиях дня (v1.31): отдельный необязательный блок «Дополнительно · мини-игры» с прогрессом и наградой',
    dayQuestText.includes('Дополнительно · мини-игры') && dayQuestText.includes('Сыграйте результативных партий:') && dayQuestText.includes('награда') && dayQuestText.includes('Получить'),
    dayQuestText.slice(-260),
  );
  // v1.21: вкладка «Неделя» — недельные заказы и альбом пород
  const weekTabPos = await findTextPos('Неделя');
  if (weekTabPos) await clickW(weekTabPos.x, weekTabPos.y);
  await sleep(650);
  const weekInfo = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const st = window.__GS_DEBUG__.store;
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string') out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(sc.modal.panel);
    const wk = window.__GS_DEBUG__.store.data.weekGoals;
    return {
      modal: sc.modal.name,
      text: out.join(' | '),
      week: wk.week,
      goals: wk.goals.map((g) => ({ id: g.templateId, target: g.target, reward: g.reward })),
      breeds: [...st.data.metBreeds],
    };
  });
  check(
    'Вкладка «Неделя» (v1.21): три недельных заказа с крупными целями и прогрессом за неделю',
    !!weekTabPos && weekInfo.modal === 'quests' && weekInfo.text.includes('Недельные заказы · неделя 1') && weekInfo.text.includes('Прогресс за неделю:') && weekInfo.goals.length === 3 && weekInfo.goals[0].id === 'serve' && weekInfo.goals.every((g) => g.target >= 5 && g.reward >= 120),
    JSON.stringify({ goals: weekInfo.goals, tail: weekInfo.text.slice(-120) }),
  );
  check(
    'Экстра-награда мини-игр на вкладке «Неделя» (v1.31): отдельный необязательный блок «Дополнительно · мини-игры за неделю»',
    weekInfo.text.includes('Дополнительно · мини-игры за неделю') && weekInfo.text.includes('Результативных партий за неделю:'),
    weekInfo.text.slice(-240),
  );
  check(
    'Альбом пород (v1.21): породы обслуженных гостей (Луна, Барсик) записаны в альбом, окно показывает счётчик',
    weekInfo.breeds.includes('Сибирская кошка') && weekInfo.breeds.includes('Рыжий полосатик') && weekInfo.breeds.length === new Set(weekInfo.breeds).size && weekInfo.text.includes(`Альбом пород: ${weekInfo.breeds.length}`),
    JSON.stringify(weekInfo.breeds),
  );
  await shot('12b-week-goals.png');
  const weekClaim = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    st.questProgress('served', 999);
    const before = st.data.coins;
    const got = st.claimWeekGoal(0);
    const again = st.claimWeekGoal(0);
    return { got, again, gain: st.data.coins - before, claimed: st.data.weekGoals.goals[0].claimed };
  });
  if (weekClaim.got) expectedCoins += weekClaim.got;
  check(
    'Недельный заказ «Обслужи 14 питомцев»: награда начисляется один раз, повторно забрать нельзя',
    weekClaim.got >= 140 && weekClaim.again === null && weekClaim.gain === weekClaim.got && weekClaim.claimed === true,
    JSON.stringify(weekClaim),
  );
  // возвращаемся на вкладку «День», чтобы дальше закрыть окно как обычно
  const dayTabPos = await findTextPos('День');
  if (dayTabPos) await clickW(dayTabPos.x, dayTabPos.y);
  await sleep(500);
  // окна магазина/заданий/паузы закрываются кликом по затемнению
  await clickW(60, 300);
  await sleep(500);
  s = await snap();
  check('Окно заданий закрывается кликом мимо', s?.modal === null && !s?.modalOpen, `modal=${s?.modal}`);
  await clickW(793, 34);
  await waitFor((x) => x.modal === 'quests', 3000);
  await page.keyboard.press('Escape');
  await sleep(400);

  await clickW(1226, 34);
  s = await waitFor((x) => x.modal === 'pause', 3000);
  check('Пауза открылась', s?.modal === 'pause');
  await sleep(300);
  await shot('13-pause.png');
  // в окне паузы — настройки звука: mute и ползунок громкости музыки
  await clickW(640, 502);
  await sleep(220);
  const pm1 = await page.evaluate(() => window.__GS_DEBUG__.store.data.muted);
  await clickW(640, 502);
  await sleep(220);
  const pm2 = await page.evaluate(() => window.__GS_DEBUG__.store.data.muted);
  check('Переключатель звука в окне паузы работает', pm1 === true && pm2 === false, `${pm1}→${pm2}`);
  await moveWorld(634, 394);
  await page.mouse.down();
  await moveWorld(594 + 112, 394, { steps: 6 });
  await page.mouse.up();
  await sleep(220);
  const pv = await page.evaluate(() => ({ s: window.__GS_DEBUG__.store.data.musicVolume, e: window.__GS_DEBUG__.audio.musicVolume }));
  check('Громкость музыки регулируется в паузе (~70%)', Math.abs(pv.s - 0.7) < 0.06 && Math.abs(pv.e - pv.s) < 0.001, `store=${pv.s.toFixed(2)}, engine=${pv.e.toFixed(2)}`);
  await page.keyboard.press('Escape');
  await sleep(350);

  // ================= 5b. Ремонт 2.0, коллекция, гости и рейтинг =================
  console.log('\n[5b] Ремонт 2.0, коллекция, гости и таблица лидеров');
  // выдаём монеты и уровень, чтобы проверить покупки ремонта и стилей
  await page.evaluate(() => {
    const s = window.__GS_DEBUG__.store;
    s.data.coins += 900;
    s.data.xp = 300;
    s.data.level = 3;
    s.requestSave();
    window.__GS_DEBUG__.salon.refreshTopBar();
    window.__GS_DEBUG__.salon.refreshHudBadges();
  });
  await sleep(250);
  await clickW(1075, 34); // кнопка «Ремонт» в топбаре
  s = await waitFor((x) => x.modal === 'renovation', 3000);
  check('Окно «Ремонт и гости» открылось', s?.modal === 'renovation', `modal=${s?.modal}`);
  await sleep(400);
  await shot('30-reno-zones.png');
  const zonesText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(window.__GS_DEBUG__.salon.modal.root);
    walk(window.__GS_DEBUG__.salon.modal.panel);
    return out.join(' | ');
  });
  check('В «Ремонте» 5 зон, включая «Уголок отдыха»', zonesText.includes('Уголок отдыха') && zonesText.includes('Стены и обои') && zonesText.includes('Освещение'), '');
  // репутация: высокая приводит дополнительного клиента; в салоне копится по звёздам за заказы
  const flow = await page.evaluate(() => {
    const s = window.__GS_DEBUG__.store;
    const oldDay = s.data.day;
    const oldRep = s.data.reputation;
    s.data.day = 2;
    s.data.reputation = 4.5;
    const hi = s.currentSchedule().filter((x) => !x.night).length;
    s.data.reputation = 2;
    const lo = s.currentSchedule().filter((x) => !x.night).length;
    s.data.day = oldDay;
    s.data.reputation = oldRep;
    s.data.level = 3;
    return { hi, lo, repNow: oldRep };
  });
  check('Высокая репутация увеличивает поток клиентов', flow.hi === flow.lo + 1, JSON.stringify(flow));
  // репутация — скользящее среднее звёзд: за отличные визиты держится у 3.0, а плохая оценка её снижает
  const repMech = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const r0 = st.data.reputation;
    st.updateReputation(1, 1);
    const r1 = st.data.reputation;
    st.data.reputation = r0;
    return { r0, r1 };
  });
  check(
    'Репутация салона обновляется по звёздам за заказы',
    flow.repNow > 2.3 && flow.repNow <= 3.05 && repMech.r1 < repMech.r0 - 0.1,
    `rep=${flow.repNow.toFixed(2)}, механика ${repMech.r0.toFixed(2)}→${repMech.r1.toFixed(2)}`,
  );
  const renoState = () => page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { reno: { ...d.reno }, style: d.style, owned: [...d.stylesOwned], coins: d.coins, collection: [...d.collection], visited: [...(d.social.visitDay === d.day ? d.social.visited : [])], bg: window.__GS_DEBUG__.salon.bgKey };
  });
  let r0 = await renoState();
  const bgBefore = r0.bg;
  // «Стены и обои» — первый уровень (120)
  await clickW(512, 235);
  await sleep(500);
  let r1 = await renoState();
  check('Ремонт зоны «Стены и обои» куплен', r1.reno.walls === 1 && r1.coins === r0.coins - 120, `walls=${r1.reno.walls}, coins ${r0.coins}→${r1.coins}`);
  // «Пол и ковёр» — первый уровень (140)
  await clickW(1038, 235);
  await sleep(500);
  let r2 = await renoState();
  check('Ремонт зоны «Пол и ковёр» куплен', r2.reno.floor === 1 && r2.coins === r1.coins - 140, `floor=${r2.reno.floor}, coins ${r1.coins}→${r2.coins}`);
  await page.waitForFunction((prev) => window.__GS_DEBUG__.salon.bgKey !== prev, bgBefore, { timeout: 6000 }).catch(() => undefined);
  let r3 = await renoState();
  check('Фон салона перестроился под ремонт', r3.bg !== bgBefore && r3.bg.includes("11000_classic"), `bg=${r3.bg}`);

  // вкладка «Стили» и покупка «Мятного бриза» (220)
  await clickW(422, 124);
  await sleep(400);
  await shot('31-reno-styles.png');
  await clickW(640, 368);
  await sleep(500);
  let r4 = await renoState();
  check('Стиль «Мятный бриз» куплен и применён', r4.style === 'mint' && r4.owned.includes('mint') && r4.coins === r3.coins - 220, `style=${r4.style}, coins ${r3.coins}→${r4.coins}`);
  await page.waitForFunction(() => window.__GS_DEBUG__.salon.bgKey.includes('_mint_'), null, { timeout: 6000 }).catch(() => undefined);
  r4 = await renoState();
  check('Фон салона сменил стиль на мятный', r4.bg.includes('_mint_'), `bg=${r4.bg}`);

  // вкладка «Коллекция»
  await clickW(640, 124);
  await sleep(400);
  await shot('32-reno-collection.png');
  const collText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(window.__GS_DEBUG__.salon.modal.root);
    walk(window.__GS_DEBUG__.salon.modal.panel);
    window.__GS_DEBUG__.salon.children.list.forEach(walk);
    return out.join(' | ');
  });
  check('Коллекция трофеев и «Книга знакомств» отрисованы', collText.includes('Первая звёздочка') && collText.includes('Дизайнер салона') && collText.includes('Книга знакомств') && collText.includes('Новые знакомые'), '');
  check('Трофей «Первая звёздочка» получен автоматически', Array.isArray(r4.collection) && r4.collection.includes('first_star'), `collection=${JSON.stringify(r4.collection)}`);

  // v1.5: вкладка «Лавка» — покупка товаров за монеты и подарочный набор за рекламу
  await clickW(1076, 124);
  await sleep(450);
  await shot('33a-reno-items.png');
  const itemsText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(window.__GS_DEBUG__.salon.modal.root);
    walk(window.__GS_DEBUG__.salon.modal.panel);
    return out.join(' | ');
  });
  check(
    'Вкладка «Лавка»: средства ухода, лакомства, игрушки и украшения на витрине',
    itemsText.includes('Лавка мелочей') && itemsText.includes('Ромашковый бальзам') && itemsText.includes('Печенье-лапка') && itemsText.includes('Мячик с бубенчиком') && itemsText.includes('Бантик-роза') && itemsText.includes('Золотая коронка') && itemsText.includes('Подарочный набор за рекламу'),
    '',
  );
  const invShop0 = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  const coinsShop0 = (await snap())?.coins ?? 0;
  // «Печенье-лапка» — 5-я карточка в верхнем ряду (кнопка покупки — мир 1050, 332), цена 16
  await clickW(1050, 332);
  await sleep(500);
  const invShop1 = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  const coinsShop1 = (await snap())?.coins ?? 0;
  check(
    'Покупка в лавке: «Печенье-лапка» за 16 монет появилось в запасе',
    invShop1.treat_biscuit === (invShop0.treat_biscuit ?? 0) + 1 && coinsShop1 === coinsShop0 - 16,
    JSON.stringify({ biscuits: `${invShop0.treat_biscuit}→${invShop1.treat_biscuit}`, coins: `${coinsShop0}→${coinsShop1}` }),
  );
  await shot('33b-reno-items-bought.png');
  // подарочный набор за рекламу (кнопка в шапке вкладки — мир 1000, 170); hooks.showRewarded уже подменён на успех
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    h.showRewarded = () => Promise.resolve(true);
  });
  await clickW(1000, 170);
  await sleep(700);
  const invShop2 = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory, avail: window.__GS_DEBUG__.store.adBundleAvailable() }));
  check(
    'Подарочный набор за рекламу (1/день): бальзам, маска, снеки, игрушка и украшения в запасе',
    invShop2.avail === false && invShop2.care_mask === (invShop1.care_mask ?? 0) + 1 && invShop2.treat_fish === (invShop1.treat_fish ?? 0) + 1 && invShop2.ribbon_lilac === (invShop1.ribbon_lilac ?? 0) + 1 && invShop2.toy_ball === (invShop1.toy_ball ?? 0) + 1,
    JSON.stringify({ avail: invShop2.avail, mask: invShop2.care_mask, fish: invShop2.treat_fish, ribbon: invShop2.ribbon_lilac, ball: invShop2.toy_ball }),
  );
  // повторный просмотр в тот же день набор не выдаёт
  await clickW(1000, 170);
  await sleep(450);
  const invShop3 = await page.evaluate(() => ({ ...window.__GS_DEBUG__.store.data.inventory }));
  check('Повторный набор за рекламу в тот же день не выдаётся', invShop3.care_mask === invShop2.care_mask && invShop3.ribbon_lilac === invShop2.ribbon_lilac, `mask=${invShop3.care_mask}, ribbon=${invShop3.ribbon_lilac}`);
  await shot('33c-reno-items-bundle.png');

  // вкладка «Гости и рейтинг»
  await clickW(858, 124);
  await sleep(400);
  await shot('33-reno-social.png');
  const socialText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    walk(window.__GS_DEBUG__.salon.modal.root);
    walk(window.__GS_DEBUG__.salon.modal.panel);
    window.__GS_DEBUG__.salon.children.list.forEach(walk);
    return out.join(' | ');
  });
  check('Рейтинг района отрисован с игроком и честно подписан (виртуальные соперники)', socialText.includes('Лучшие салоны района') && socialText.includes('виртуальные соперники') && socialText.includes('Соседи по району') && socialText.includes('Лапки и бантики'), socialText.slice(0, 160));
  const beforeVisit = await renoState();
  await clickW(534, 247); // кнопка «В гости» у первого гостя
  s = await waitFor((x) => x.modal === 'guestSalon', 6000);
  check('Салон гостя открывается по кнопке «В гости»', s?.modal === 'guestSalon', `modal=${s?.modal}`);
  await sleep(500);
  await shot('34-guest-salon.png');
  await clickW(494, 659); // «Подарок +N» внутри салона гостя
  await sleep(500);
  const afterVisit = await renoState();
  check('Подарок в гостях приносит монеты', afterVisit.visited.length === 1 && afterVisit.coins > beforeVisit.coins, `visited=${JSON.stringify(afterVisit.visited)}, coins ${beforeVisit.coins}→${afterVisit.coins}`);
  await shot('34b-guest-salon-gift.png');
  // повторный клик по кнопке подарка не даёт награду
  await clickW(494, 659);
  await sleep(350);
  const afterVisit2 = await renoState();
  check('Повторный подарок тому же гостю недоступен', afterVisit2.visited.length === 1 && afterVisit2.coins === afterVisit.coins, `coins=${afterVisit2.coins}`);
  await clickW(816, 659); // «Назад» — возврат в окно ремонта (вкладка «Гости»)
  s = await waitFor((x) => x.modal === 'renovation', 5000);
  check('Из гостей можно вернуться в окно ремонта', s?.modal === 'renovation', `modal=${s?.modal}`);
  await sleep(450);
  await page.keyboard.press('Escape');
  await sleep(500);
  s = await snap();
  check('Окно ремонта закрывается по Esc', s?.modal === null && !s?.modalOpen, `modal=${s?.modal}`);
  expectedCoins = (await renoState()).coins;

  // ================= 5c. Обустройство салона: мебель, расширение, сотрудники =================
  console.log('\n[5c] Обустройство салона: покупка мебели, расстановка, расширение зала, сотрудники');
  await page.evaluate(() => {
    const s = window.__GS_DEBUG__.store;
    s.data.coins += 2600;
    s.data.xp = 3100; // 8 уровень: открыты оба расширения и наём сотрудников
    s.data.level = 8;
    s.requestSave();
    window.__GS_DEBUG__.salon.refreshTopBar();
    window.__GS_DEBUG__.salon.refreshHudBadges();
    window.__GS_DEBUG__.salon.openDecorModal('shop');
  });
  // v1.22: мебель догружается по требованию перед открытием окна — даём запас времени
  s = await waitFor((x) => x.modal === 'decor', 15000);
  check('Окно «Обустройство салона» открывается (вкладка «Мебель»)', s?.modal === 'decor', `modal=${s?.modal}`);
  const decorTexNow = await page.evaluate(() => ({ sprite: window.__GS_DEBUG__.salon.textures.exists('decor_wall_clock'), icon: window.__GS_DEBUG__.salon.textures.exists('dicon_wall_clock') }));
  check('Текстуры (v1.22): при открытии «Обустройства» мебель догружается по требованию (спрайты и иконки)', decorTexNow.sprite && decorTexNow.icon, JSON.stringify(decorTexNow));
  await sleep(450);
  await shot('35-decor-shop.png');
  // v1.7: окно «Обустройство» не закрывается случайным касанием
  await clickW(640, 640); // пустое место панели под карточками
  await sleep(350);
  s = await snap();
  check('Касание по фону окна «Обустройство салона» не закрывает его', s?.modal === 'decor' && s?.modalOpen === true, `modal=${s?.modal}`);
  await clickW(40, 360); // затемнение за пределами панели
  await sleep(350);
  s = await snap();
  check('Окно «Обустройство салона» не закрывается касанием вне панели (только крестик или Esc)', s?.modal === 'decor', `modal=${s?.modal}`);
  const modalText = () =>
    page.evaluate(() => {
      const out = [];
      const walk = (o) => {
        if (!o) return;
        if (typeof o.text === 'string' && o.text) out.push(o.text);
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      walk(window.__GS_DEBUG__.salon.modal.root);
      walk(window.__GS_DEBUG__.salon.modal.panel);
      return out.join(' | ');
    });
  let dText = await modalText();
  check(
    'Витрина мебели: набор «Уютный дом» и праздничный набор «Новый год»',
    dText.includes('Уютный дом') && dText.includes('Праздничный набор «Новый год»') && dText.includes('Фикус в кашпо') && dText.includes('Новогодняя ёлочка') && dText.includes('Галерея выпускников'),
    '',
  );
  const decorState = () =>
    page.evaluate(() => {
      const d = window.__GS_DEBUG__.store.data;
      const sn = window.__GS_DEBUG__.salon.getSnapshot();
      return {
        coins: d.coins,
        owned: [...d.decor.owned],
        placed: { ...d.decor.placed },
        space: d.space,
        employees: [...d.employees],
        bonuses: sn.decorBonuses,
        imgs: window.__GS_DEBUG__.salon.decorImgs.length,
      };
    });
  // покупки: Фикус (130), Часы (80), Лежанка (110)
  let dc0 = await decorState();
  await clickW(895, 324); // «Фикус в кашпо» — 5-я карточка
  await sleep(450);
  let dc1 = await decorState();
  check('Покупка мебели: «Фикус в кашпо» за 130 монет', dc1.owned.includes('floor_plant') && dc1.coins === dc0.coins - 130, JSON.stringify({ owned: dc1.owned, coins: `${dc0.coins}→${dc1.coins}` }));
  await clickW(207, 324); // «Часы с котиком»
  await sleep(450);
  let dc2 = await decorState();
  check('Покупка мебели: «Часы с котиком» за 80 монет', dc2.owned.includes('wall_clock') && dc2.coins === dc1.coins - 80, JSON.stringify({ owned: dc2.owned, coins: `${dc1.coins}→${dc2.coins}` }));
  await clickW(551, 452); // «Лежанка-облачко» (3-я карточка 2-го ряда)
  await sleep(450);
  let dc3 = await decorState();
  check('Покупка мебели: «Лежанка-облачко» за 110 монет', dc3.owned.includes('low_catbed') && dc3.coins === dc2.coins - 110, JSON.stringify({ owned: dc3.owned, coins: `${dc2.coins}→${dc3.coins}` }));
  check('Купленные предметы недоступны для повторной покупки', (await page.evaluate(() => window.__GS_DEBUG__.store.canBuyDecor('floor_plant').reason)) === 'owned');
  // v1.13: мебель стала крупнее и соразмерной залу; гирлянда — широкая, для неё нужны широкие места под полками
  const decorSizes = await page.evaluate(() => {
    // v1.20: текстуры растеризуются под фактическое разрешение экрана (zoom), поэтому меряем
    // мировые размеры (растр / zoom) — они и есть то, как предмет выглядит в зале
    const zoom = window.__GS_DEBUG__.viewport.layout.zoom || 1;
    const tex = (k) => { const t = window.__GS_DEBUG__.salon.textures.get(k); return { w: Math.round(t.source[0].width / zoom), h: Math.round(t.source[0].height / zoom) }; };
    return { garland: tex('decor_wall_garland'), photo: tex('decor_wall_photo'), clock: tex('decor_wall_clock'), plant: tex('decor_floor_plant'), catbed: tex('decor_low_catbed'), hang: tex('decor_hang_plant') };
  });
  check(
    'v1.13: гирлянда заметно шире фоторамки, напольные и настольные предметы соразмерны залу (мировые размеры)',
    decorSizes.garland.w >= 190 && decorSizes.garland.w > decorSizes.photo.w * 1.5 && decorSizes.plant.h >= 160 && decorSizes.hang.h >= 170 && decorSizes.catbed.w >= 100,
    JSON.stringify(decorSizes),
  );
  const slotFits = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const owned = st.data.decor.owned;
    const had = owned.includes('wall_garland');
    if (!had) owned.push('wall_garland');
    const before = st.data.space;
    st.data.space = 2;
    const garlandNarrow = st.canPlaceDecor('w_left2', 'wall_garland');
    const garlandWide = st.canPlaceDecor('w_left', 'wall_garland');
    const photoNarrow = st.canPlaceDecor('w_left2', 'wall_clock');
    const kind = st.canPlaceDecor('w_left', 'floor_plant').reason;
    st.data.space = before;
    if (!had) owned.pop();
    return { garlandNarrow: garlandNarrow.reason, garlandWide: garlandWide.ok, photoNarrow: photoNarrow.ok, kind };
  });
  check(
    'Широкая гирлянда — только на широкие места под полками, у эмблемы — лишь узкие настенные предметы',
    slotFits.garlandNarrow === 'size' && slotFits.garlandWide === true && slotFits.photoNarrow === true && slotFits.kind === 'kind',
    JSON.stringify(slotFits),
  );

  // вкладка «Обстановка»: план салона с масштабом/панорамой, выбор места и расстановка
  await clickW(310, 142);
  await sleep(450);
  check('Вкладка «Обстановка» открылась', (await page.evaluate(() => window.__GS_DEBUG__.salon.decorTab)) === 'place');
  await sleep(500);
  await shot('35a-decor-fit.png');
  // В headless-браузере кадры редкие: твины плана и реагирование интерфейса ждём опросом состояния
  const waitDecorView = async (pred, timeout = 6000) => {
    const until = Date.now() + timeout;
    let sn = null;
    while (Date.now() < until) {
      sn = await snap();
      if (sn && pred(sn)) return sn;
      await sleep(120);
    }
    return sn;
  };
  const waitDecorSel = async (slotId, timeout = 6000) => {
    const until = Date.now() + timeout;
    while (Date.now() < until) {
      if ((await page.evaluate(() => window.__GS_DEBUG__.salon.decorSelected)) === slotId) return true;
      await sleep(120);
    }
    return false;
  };
  const selectDecorSlot = async (wx, wy, slotId) => {
    for (let t = 0; t < 6; t++) {
      await clickW(wx, wy);
      if (await waitDecorSel(slotId, 1200)) return true;
    }
    return false;
  };
  const clickDecorPlace = async (slotId, itemId) => {
    for (let t = 0; t < 6; t++) {
      await clickW(939, 376);
      const until = Date.now() + 1600;
      while (Date.now() < until) {
        await sleep(150);
        const st = await decorState();
        if (st.placed[slotId] === itemId) return st;
      }
    }
    return await decorState();
  };
  const fitDecor = async () => {
    for (let t = 0; t < 6; t++) {
      await clickW(810, 220);
      const sn = await waitDecorView((x) => Math.abs(x.decorZoom - 1) < 0.01 && Math.abs(x.decorViewX - 640) < 1 && Math.abs(x.decorViewY - 360) < 1, 1500);
      if (sn && Math.abs(sn.decorZoom - 1) < 0.01) return sn;
    }
    return await snap();
  };
  // место «Ковёр слева» (мир 392, 654) на плане: (476 + (x-640)*0.5625, 396.5 + (y-360)*0.5625) = (337, 562)
  await selectDecorSlot(337, 562, 'f_left');
  const pvSel = await waitDecorView((x) => x.decorZoom > 1.5 && Math.abs(x.decorViewX - 392) < 3, 3000);
  check(
    'Клик по маркеру места выбирает его и приближает это место на плане',
    (await page.evaluate(() => window.__GS_DEBUG__.salon.decorSelected)) === 'f_left' && (pvSel?.decorZoom ?? 0) > 1.5 && Math.abs((pvSel?.decorViewX ?? 0) - 392) < 3,
    JSON.stringify({ zoom: pvSel?.decorZoom, cx: pvSel?.decorViewX, cy: pvSel?.decorViewY }),
  );
  await shot('35a-decor-slot.png');
  // v1.10: полноценный просмотр — колесо мыши меняет масштаб плана, перетаскивание двигает обзор
  await page.mouse.move(476, 396);
  await page.mouse.wheel(0, -250);
  await sleep(350);
  const pvZoomIn = await snap();
  check('Колесо мыши приближает план салона во вкладке «Обстановка»', (pvZoomIn?.decorZoom ?? 0) > 2.4, 'zoom=' + (pvZoomIn?.decorZoom ?? 0).toFixed(2));
  await page.mouse.move(500, 430);
  await page.mouse.down();
  await page.mouse.move(400, 370, { steps: 6 });
  await page.mouse.up();
  await sleep(350);
  const pvPan = await snap();
  check(
    'План салона можно перетаскивать (панорама по залу)',
    Math.abs((pvPan?.decorViewX ?? 0) - (pvZoomIn?.decorViewX ?? 0)) > 20 || Math.abs((pvPan?.decorViewY ?? 0) - (pvZoomIn?.decorViewY ?? 0)) > 20,
    JSON.stringify({ from: [Math.round(pvZoomIn?.decorViewX ?? 0), Math.round(pvZoomIn?.decorViewY ?? 0)], to: [Math.round(pvPan?.decorViewX ?? 0), Math.round(pvPan?.decorViewY ?? 0)] }),
  );
  await shot('35a2-decor-pan.png');
  const pvFit = await fitDecor(); // кнопка «показать весь зал»
  check(
    'Кнопка «весь зал» возвращает общий вид плана',
    Math.abs((pvFit?.decorZoom ?? 0) - 1) < 0.01 && Math.abs((pvFit?.decorViewX ?? 0) - 640) < 1 && Math.abs((pvFit?.decorViewY ?? 0) - 360) < 1,
    JSON.stringify({ zoom: pvFit?.decorZoom, cx: pvFit?.decorViewX, cy: pvFit?.decorViewY }),
  );
  // «Поставить» первый подходящий предмет (Фикус) — крупная карточка справа
  let dp1 = await clickDecorPlace('f_left', 'floor_plant');
  check(
    'Фикус поставлен на «Ковёр слева»: спрайт в зале и бонус −3% спада спокойствия',
    dp1.placed.f_left === 'floor_plant' && dp1.imgs === 1 && Math.abs(dp1.bonuses.calmDecay - 0.03) < 1e-6,
    JSON.stringify({ placed: dp1.placed, imgs: dp1.imgs, bonuses: dp1.bonuses }),
  );
  // стена под полкой слева (443, 332) → (365, 381) — Часы
  await fitDecor();
  await selectDecorSlot(365, 381, 'w_left');
  let dp2 = await clickDecorPlace('w_left', 'wall_clock');
  check(
    'Часы повешены на «Стену под полкой слева»: +2% чаевых',
    dp2.placed.w_left === 'wall_clock' && dp2.imgs === 2 && Math.abs(dp2.bonuses.tipPct - 0.02) < 1e-6,
    JSON.stringify({ placed: dp2.placed, bonuses: dp2.bonuses }),
  );
  // передний план слева (962, 710) → (657, 593) — Лежанка
  await fitDecor();
  await selectDecorSlot(657, 593, 'p_left');
  let dp3 = await clickDecorPlace('p_left', 'low_catbed');
  check(
    'Лежанка поставлена на «Передний план слева»: суммарно −7% спада спокойствия',
    dp3.placed.p_left === 'low_catbed' && dp3.imgs === 3 && Math.abs(dp3.bonuses.calmDecay - 0.07) < 1e-6,
    JSON.stringify({ placed: dp3.placed, bonuses: dp3.bonuses }),
  );
  await fitDecor();
  await sleep(250);
  await shot('35b-decor-placed.png');
  // закрытое место «Стена слева от эмблемы» (518, 150) → (407, 278)
  await selectDecorSlot(407, 278, 'w_left2');
  dText = await modalText();
  check('Закрытое место подсказывает нужное расширение', dText.includes('Нужно расширение «Просторный зал»'), '');
  // нельзя поставить неподходящий предмет / некупленный / в закрытое место
  const placeChecks = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    return {
      kind: st.canPlaceDecor('w_left', 'floor_plant').reason,
      notOwned: st.canPlaceDecor('f_right', 'floor_lamp').reason,
      mismatch: st.placeDecor('w_right', 'low_catbed'),
      ok: st.placeDecor('f_right', 'floor_plant'),
    };
  });
  check(
    'Проверка расстановки: тип места, наличие предмета, перенос предмета',
    placeChecks.kind === 'kind' && !placeChecks.mismatch && placeChecks.ok === true,
    JSON.stringify(placeChecks),
  );
  // вернём фикус на «Ковёр слева» (он перенёсся), чтобы проверить перенос через интерфейс не мешал
  await page.evaluate(() => {
    window.__GS_DEBUG__.store.placeDecor('f_left', 'floor_plant');
    window.__GS_DEBUG__.salon.refreshDecorations();
    window.__GS_DEBUG__.salon.buildDecorTab();
  });
  await sleep(300);

  // вкладка «Расширение и штат»
  await clickW(970, 142);
  await sleep(450);
  dText = await modalText();
  check(
    'Вкладка «Расширение и штат»: залы 5 и 8 уровня, сотрудники и пассивный доход',
    dText.includes('Просторный зал') && dText.includes('Большой салон') && dText.includes('Мастер Лиза') && dText.includes('Грумер Макс') && dText.includes('Пассивный доход'),
    '',
  );
  await shot('35c-decor-space.png');
  let ds0 = await decorState();
  await clickW(516, 448); // «Расширить · 450» (Просторный зал)
  await sleep(500);
  let ds1 = await decorState();
  check('Расширение «Просторный зал» куплено за 450 монет (с 5 ур.)', ds1.space === 1 && ds1.coins === ds0.coins - 450, JSON.stringify({ space: ds1.space, coins: `${ds0.coins}→${ds1.coins}` }));
  await clickW(1056, 266); // «Нанять» Мастера Лизу (400)
  await sleep(500);
  let ds2 = await decorState();
  const rate1 = await page.evaluate(() => window.__GS_DEBUG__.store.passiveRatePerHour());
  check(
    'Сотрудник Мастер Лиза нанят на рабочее место №1 и приносит пассивный доход',
    ds2.employees.includes('liza') && !ds2.employees.includes('max') && ds2.coins === ds1.coins - 400 && rate1 >= 24,
    JSON.stringify({ employees: ds2.employees, coins: `${ds1.coins}→${ds2.coins}`, rate: rate1 }),
  );
  // ждём, пока доиграет появление сотрудника с подскоком (в headless кадры медленнее реального времени)
  let emp1 = { ids: [], vis: false, liza: false };
  for (let t = 0; t < 25; t++) {
    emp1 = await page.evaluate(() => {
      const sc = window.__GS_DEBUG__.salon;
      return { ids: sc.empActors.map((a) => a.id), vis: sc.empActors.length > 0 && sc.empActors.every((a) => a.img.visible && a.img.alpha > 0.9 && a.label.visible), liza: sc.textures.exists('staff_liza') };
    });
    if (emp1.ids.join(',') === 'liza' && emp1.vis && emp1.liza) break;
    await sleep(120);
  }
  check('Нанятый сотрудник появился в зале: Мастер Лиза стоит на своём месте с подписью', emp1.ids.join(',') === 'liza' && emp1.vis && emp1.liza, JSON.stringify(emp1));
  const maxBlocked = await page.evaluate(() => window.__GS_DEBUG__.store.canHireEmployee('max').reason);
  check('Второй сотрудник недоступен без второго рабочего места', maxBlocked === 'space', String(maxBlocked));
  await clickW(516, 590); // «Расширить · 850» (Большой салон)
  await sleep(500);
  let ds3 = await decorState();
  check('Расширение «Большой салон» куплено за 850 монет (с 8 ур.)', ds3.space === 2 && ds3.coins === ds2.coins - 850, JSON.stringify({ space: ds3.space, coins: `${ds2.coins}→${ds3.coins}` }));
  await clickW(1056, 374); // «Нанять» Грумера Макса (650)
  await sleep(500);
  let ds4 = await decorState();
  const rate2 = await page.evaluate(() => window.__GS_DEBUG__.store.passiveRatePerHour());
  check(
    'Грумер Макс нанят на рабочее место №2: пассивный доход вырос',
    ds4.employees.includes('liza') && ds4.employees.includes('max') && ds4.coins === ds3.coins - 650 && rate2 > rate1,
    JSON.stringify({ employees: ds4.employees, coins: `${ds3.coins}→${ds4.coins}`, rate: `${rate1}→${rate2}` }),
  );
  await shot('35d-decor-space-after.png');
  let emp2 = { ids: [], vis: false, tex: false };
  for (let t = 0; t < 25; t++) {
    emp2 = await page.evaluate(() => {
      const sc = window.__GS_DEBUG__.salon;
      return { ids: sc.empActors.map((a) => a.id), vis: sc.empActors.length >= 2 && sc.empActors.every((a) => a.img.visible && a.img.alpha > 0.9 && a.label.visible), tex: sc.textures.exists('staff_liza') && sc.textures.exists('staff_max') };
    });
    if (emp2.ids.join(',') === 'liza,max' && emp2.vis && emp2.tex) break;
    await sleep(120);
  }
  check('В зале оба сотрудника: Мастер Лиза и Грумер Макс (отдельные спрайты и подписи)', emp2.ids.join(',') === 'liza,max' && emp2.vis && emp2.tex, JSON.stringify(emp2));
  // подвесные места открылись после второго расширения
  const hangOk = await page.evaluate(() => window.__GS_DEBUG__.store.canPlaceDecor('h_left', null).ok);
  check('После второго расширения открылись подвесные места под потолком', hangOk === true);
  const camT2 = await snap();
  check(
    'Расширение зала расширяет обзор камеры (масштаб 0.82, центр зала) и мир салона',
    Math.abs((camT2?.camZoom ?? 0) - 0.82) < 0.03 && camT2?.camMinZoom === 0.82 && Math.abs((camT2?.camX ?? 0) - 640) < 2,
    JSON.stringify({ z: camT2?.camZoom, min: camT2?.camMinZoom, x: camT2?.camX, y: camT2?.camY }),
  );
  // v1.26: крылья зала — полки появляются в новых простенках и не перекрывают окна
  let wingShelves = { sig: '', pump: 0, powder: 0, candle: 0, xs: [], overlaps: [] };
  for (let t = 0; t < 30; t++) {
    wingShelves = await page.evaluate(() => {
      const d = window.__GS_DEBUG__.salon.debugShelf();
      const count = (id) => d.items.filter((i) => i.id === id).length;
      // мировые X полок: свеча стоит на x+208 (правая полка), флакон-гель — на x+19 (левая)
      const xs = [
        ...new Set([
          ...d.items.filter((i) => i.id === 'candle').map((i) => i.x - 208),
          ...d.items.filter((i) => i.id === 'pump').map((i) => i.x - 19),
        ]),
      ].sort((a, b) => a - b);
      // окна основного зала и крыльев (x..x+228): полка шириной 226 не должна с ними пересекаться
      const windows = [[56, 284], [996, 1224], [-292, -64], [-814, -586], [-1336, -1108], [1310, 1538], [1832, 2060]];
      const overlaps = xs.filter((x) => windows.some(([a, b]) => x < b && x + 226 > a));
      return { sig: d.sig, pump: count('pump'), powder: count('powder'), candle: count('candle'), xs, overlaps };
    });
    if (wingShelves.sig.includes('right:') && wingShelves.sig.includes('left:-1074')) break;
    await sleep(150);
  }
  check(
    'Расширение зала (v1.26): полки появились в крыльях (всего 5: 2 флакона-геля, 2 пудры, 3 свечи) и ни одна не перекрывает окна',
    wingShelves.pump === 2 && wingShelves.powder === 2 && wingShelves.candle === 3 && wingShelves.xs.length === 5 && wingShelves.overlaps.length === 0,
    JSON.stringify(wingShelves),
  );
  await page.keyboard.press('Escape');
  await sleep(500);
  expectedCoins = (await renoState()).coins;

  // ================= 5d. Камера салона: панорама и возврат общего вида =================
  console.log('\n[5d] Камера салона: панорама и кнопка «весь зал»');
  const empInView = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const wv = sc.cameras.main.worldView;
    return sc.empActors.map((a) => ({ id: a.id, inView: a.img.x > wv.x + 40 && a.img.x < wv.right - 40 && a.img.y < wv.bottom && a.img.y - a.img.displayHeight > wv.y }));
  });
  check('Сотрудники видны в общем обзоре салона без панорамы', empInView.length === 2 && empInView.every((e) => e.inView), JSON.stringify(empInView));
  await shot('35e-employees.png');
  let cs = await snap();
  // зума в салоне нет: колесо мыши не меняет масштаб
  await page.mouse.move(640, 420);
  await page.mouse.wheel(0, -400);
  await sleep(350);
  cs = await snap();
  check('Колесо мыши не масштабирует салон (зума нет, обзор всегда «весь зал»)', Math.abs((cs?.camZoom ?? 0) - 0.82) < 0.03, 'zoom=' + (cs?.camZoom ?? 0).toFixed(3));
  const camUi = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { inBtn: sc.camBtnIn === undefined, outBtn: sc.camBtnOut === undefined, fit: !!sc.camBtnFit, kids: sc.camCtl?.list?.length ?? 0 };
  });
  check('У камеры справа только кнопка «весь зал» (кнопок «+»/«−» нет)', camUi.inBtn && camUi.outBtn && camUi.fit && camUi.kids === 1, JSON.stringify(camUi));
  // перетаскивание пустого места сцены двигает камеру влево-вправо и немного вверх-вниз
  const camBeforeDrag = cs;
  await page.mouse.move(380, 600);
  await page.mouse.down();
  await page.mouse.move(280, 560, { steps: 8 });
  await page.mouse.up();
  await sleep(400);
  cs = await snap();
  check(
    'Сцену салона можно перетаскивать: панорама влево-вправо и немного вверх-вниз',
    Math.abs((cs?.camX ?? 0) - (camBeforeDrag?.camX ?? 0)) > 20 && Math.abs((cs?.camY ?? 0) - (camBeforeDrag?.camY ?? 0)) > 5 && Math.abs((cs?.camZoom ?? 0) - 0.82) < 0.03,
    JSON.stringify({ from: [Math.round(camBeforeDrag?.camX ?? 0), Math.round(camBeforeDrag?.camY ?? 0)], to: [Math.round(cs?.camX ?? 0), Math.round(cs?.camY ?? 0)] }),
  );
  await shot('42b-camera-panned.png');
  // кнопка «весь зал» справа возвращает общий вид
  await clickW(1252, 300);
  await sleep(700);
  cs = await snap();
  check(
    'Кнопка «весь зал» возвращает общий вид камеры (как после расширения)',
    Math.abs((cs?.camZoom ?? 0) - 0.82) < 0.03 && Math.abs((cs?.camX ?? 0) - 640) < 2 && Math.abs((cs?.camY ?? 0) - 439) < 3,
    JSON.stringify({ z: cs?.camZoom, x: cs?.camX, y: cs?.camY }),
  );
  await shot('42c-camera-fit.png');

  // ================= 6. Сохранение прогресса =================
  console.log('\n[6] Сохранение прогресса (перезагрузка страницы)');
  await clickW(1226, 34);
  const pauseAgain = await waitFor((x) => x.modal === 'pause', 3000);
  check('Пауза открывается повторно', pauseAgain?.modal === 'pause', `modal=${pauseAgain?.modal}`);
  await sleep(480);
  const pauseBeforeMenu = await snap();
  check('Окно паузы на месте перед переходом в меню', pauseBeforeMenu?.modal === 'pause', `modal=${pauseBeforeMenu?.modal}`);
  await clickW(640, 295); // кнопка «В главное меню» в обновлённом окне паузы
  let backToMenu = true;
  try {
    await page.waitForFunction(() => window.__GS_DEBUG__.game.scene.isActive('Menu'), null, { timeout: 8000 });
  } catch {
    backToMenu = false;
  }
  if (!backToMenu) {
    await shot('debug-step6.png');
    console.log('    debug:', JSON.stringify(await snap()));
    console.log('    scene:', JSON.stringify(await page.evaluate(() => ({ menu: window.__GS_DEBUG__.game.scene.isActive('Menu'), salon: window.__GS_DEBUG__.game.scene.isActive('Salon') }))));
  }
  check('Возврат в главное меню из паузы', backToMenu);
  await sleep(700);
  // v1.20: задание дня и прогресс смены переживают перезапуск, а награду задания нельзя получить дважды
  const questGuard = await page.evaluate(() => {
    const s = window.__GS_DEBUG__.store;
    s.questProgress('served', 99);
    const got = s.claimQuest(0);
    return { got: got ?? 0, claimed: s.data.quests[0].claimed, served: s.data.servedToday, daySlot: s.data.daySlot, dayCoins: s.data.dayCoins };
  });
  expectedCoins += questGuard.got;
  await page.evaluate(() => window.__GS_DEBUG__.store.saveNow());
  await sleep(300);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('grooming-salon-save-v1') || 'null'));
  check('Сейв записан в localStorage', !!saved && saved.coins === expectedCoins && saved.upgrades?.clipper === 1, `coins=${saved?.coins} (ожидалось ${expectedCoins}), clipper=${saved?.upgrades?.clipper}`);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 30000 });
  await page.evaluate(() => window.__GS_DEBUG__.game.registry.get('hooks').setDebugAds(true));
  await sleep(800);
  const afterReload = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { coins: d.coins, clipper: d.upgrades.clipper, stars: d.stars, xp: d.xp, level: d.level, served: d.servedToday, day: d.day, musicVolume: d.musicVolume, sfxVolume: d.sfxVolume, reno: { ...d.reno }, style: d.style, owned: [...d.stylesOwned], collection: [...d.collection], inventory: { ...d.inventory }, bundleDay: d.ads.bundleDay, decorOwned: [...d.decor.owned], decorPlaced: { ...d.decor.placed }, space: d.space, employees: [...d.employees] };
  });
  check(
    'Обустройство салона сохраняется: мебель, расстановка, расширения и сотрудники',
    afterReload.decorOwned.includes('floor_plant') && afterReload.decorOwned.includes('wall_clock') && afterReload.decorOwned.includes('low_catbed') && afterReload.decorPlaced.f_left === 'floor_plant' && afterReload.decorPlaced.w_left === 'wall_clock' && afterReload.decorPlaced.p_left === 'low_catbed' && afterReload.space === 2 && afterReload.employees.join(',') === 'liza,max',
    JSON.stringify({ owned: afterReload.decorOwned, placed: afterReload.decorPlaced, space: afterReload.space, employees: afterReload.employees }),
  );
  check(
    'Запас «Лавки мелочей» и лимит набора за рекламу сохраняются между запусками',
    afterReload.inventory.treat_biscuit === 4 && afterReload.inventory.care_mask === 1 && afterReload.inventory.ribbon_lilac === 1 && afterReload.inventory.care_balm === 1 && afterReload.inventory.toy_ball === 1 && afterReload.inventory.bow_pink === 1 && afterReload.bundleDay === 1,
    JSON.stringify({ inv: afterReload.inventory, bundleDay: afterReload.bundleDay }),
  );
  check('Прогресс восстановлен после перезагрузки', afterReload.coins === expectedCoins && afterReload.clipper === 1 && afterReload.stars >= 1 && afterReload.xp > 0, JSON.stringify({ coins: afterReload.coins, expect: expectedCoins, clipper: afterReload.clipper }));
  check('Ремонт, стиль и трофеи сохраняются', afterReload.reno.walls === 1 && afterReload.reno.floor === 1 && afterReload.style === 'mint' && afterReload.owned.includes('mint') && afterReload.collection.includes('first_star'), JSON.stringify({ reno: afterReload.reno, style: afterReload.style, coll: afterReload.collection }));
  check('Громкость звука сохраняется между запусками', Math.abs(afterReload.musicVolume - 0.7) < 0.06 && Math.abs(afterReload.sfxVolume - 0.5) < 0.06, `music=${afterReload.musicVolume.toFixed(2)}, sfx=${afterReload.sfxVolume.toFixed(2)}`);
  const afterReloadDay = await page.evaluate(() => {
    const s = window.__GS_DEBUG__.store;
    s.questProgress('served', 99);
    const again = s.claimQuest(0);
    return { again: again ?? null, claimed: s.data.quests[0].claimed, served: s.data.servedToday, daySlot: s.data.daySlot, daysPlayed: s.data.stats.daysPlayed };
  });
  check(
    'Задание дня и его награда переживают перезагрузку — повторно забрать нельзя',
    questGuard.got > 0 && afterReloadDay.again === null && afterReloadDay.claimed === true && afterReloadDay.served === questGuard.served,
    JSON.stringify({ before: questGuard, after: afterReloadDay }),
  );
  check('Прогресс смены сохранён (обслужено и номер следующего клиента)', afterReloadDay.served === questGuard.served && afterReloadDay.daySlot === questGuard.daySlot, `served=${afterReloadDay.served}, daySlot=${afterReloadDay.daySlot}`);
  check('Счётчик сыгранных дней не растёт от перезагрузок', afterReloadDay.daysPlayed === 1, `daysPlayed=${afterReloadDay.daysPlayed}`);
  const anReload = await page.evaluate(() => window.__GS_DEBUG__.analytics.report());
  check(
    'Аналитика (v1.22): перезагрузка страницы — новая сессия, счётчики накапливаются',
    anReload.sessions === 2 && anReload.counters.app_open === 2 && anReload.counters.visit_done >= 2 && anReload.daysActive === 1,
    JSON.stringify({ sessions: anReload.sessions, appOpen: anReload.counters.app_open, visitDone: anReload.counters.visit_done }),
  );
  await refreshBox();
  await shot('14-menu-after-reload.png');

  // v1.31: хаб «Рейтинги и достижения» после открытия «Игрового уголка» — облачные таблицы и рейтинг салонов
  await page.evaluate(() => {
    window.__realFetchHub = window.fetch;
    window.fetch = async (url, opts) => {
      const u = String(url);
      if (u.includes('supabase.co')) {
        if (u.includes('/rest/v1/gs_leaderboard')) {
          return new Response(JSON.stringify([{ player_id: 'gs-seed00000001', name: 'Мята-котик', score: 1234 }]), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response(null, { status: 204 });
      }
      return window.__realFetchHub(url, opts);
    };
  });
  await clickW(774, 566);
  await sleep(1200);
  const hubLoaded = await hubText();
  check(
    'Хаб → «Рейтинги» (v1.31): при открытых мини-играх таблица «Трёх в ряд» грузится сразу — вкладки «Три в ряд»/«Блоки»/«Салоны района», строка с сервера, свой рекорд и ник',
    hubLoaded.modal === 'hub' && hubLoaded.tab === 'ratings' && hubLoaded.rating === 'match3' && hubLoaded.text.includes('Мята-котик') && hubLoaded.text.includes('Блоки') && hubLoaded.text.includes('Салоны района') && hubLoaded.text.includes('Ваш рекорд') && hubLoaded.text.includes('Ваш ник'),
    JSON.stringify(hubLoaded).slice(0, 320),
  );
  const salonTab = await findHubTextPos('Салоны района');
  if (salonTab) await clickW(salonTab.x, salonTab.y);
  await sleep(600);
  const hubSalon = await hubText();
  check(
    'Хаб → «Салоны района» (v1.31): локальный рейтинг салонов недели и личные рекорды',
    hubSalon.rating === 'salon' && hubSalon.text.includes('Лучшие салоны района') && hubSalon.text.includes('Ваши рекорды') && hubSalon.text.includes('Лучшая выручка за день'),
    hubSalon.text.slice(0, 300),
  );
  await shot('14b-hub-ratings.png');
  // v1.33: вкладка «Мои филиалы» — карта города 2.5D, открытие района и повышение уровня кнопками
  await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    window.__keepLv133 = { level: d.level, xp: d.xp, coins: d.coins, branches: JSON.parse(JSON.stringify(d.branches ?? null)), networkFund: d.networkFund, achievements: JSON.parse(JSON.stringify(d.achievements ?? {})) };
    // вкладка «Мои филиалы» открывается с 9 уровня (xp — чтобы saveNow не откатил уровень назад)
    d.xp = 3200;
    d.level = 9;
    d.coins = 0;
    d.networkFund = 0;
    d.branches = { owned: {}, vip: null };
    // досчитываем достижения, зависящие от уровня (например, «Растущий салон»), до замера монет
    window.__GS_DEBUG__.store.ensureAchievements();
    d.coins = 5000;
    window.__GS_DEBUG__.hub.setTab('branches');
  });
  await sleep(900);
  const hubBranches = await hubText();
  check(
    'Хаб → «Мои филиалы» (v1.33): карта города с 5 районами, обзор без зума, сводка сети, карточка салона, подсказка и VIP-заказ',
    hubBranches.modal === 'hub' && hubBranches.tab === 'branches' && hubBranches.text.includes('Солнечный квартал') && hubBranches.text.includes('Тихий дворик') && hubBranches.text.includes('Парковая аллея') && hubBranches.text.includes('Деловой проспект') && hubBranches.text.includes('Золотая набережная') && hubBranches.text.includes('Сеть: филиалов 0 из 4') && hubBranches.text.includes('VIP-заказ сети') && hubBranches.text.includes('Нажмите на район на карте, чтобы открыть филиал или улучшить его') && hubBranches.text.includes('Доход салона: +'),
    hubBranches.text.slice(-420),
  );
  await shot('14c-hub-branches.png');
  // выбираем «Тихий дворик» тапом по подписи на карте (зум-фокус и карточка района)
  const yardLabelPos = await findHubTextPos('Тихий дворик');
  if (yardLabelPos) await clickW(yardLabelPos.x, yardLabelPos.y);
  await sleep(700);
  const hubBranchesYard = await hubText();
  check(
    '«Мои филиалы» (v1.33): тап по району на карте открывает карточку «Тихого дворика» с ценой, доходом и кнопкой открытия',
    hubBranchesYard.text.includes('Цена открытия: 300 монет') && hubBranchesYard.text.includes('Доход на 1 уровне: +25 монет/ч') && hubBranchesYard.text.includes('Открыть район · 300 монет') && hubBranchesYard.text.includes('Обзор'),
    hubBranchesYard.text.slice(-300),
  );
  await shot('14c1-hub-branches-yard.png');
  const openDistrictPos = await findHubTextPos('Открыть район ·');
  if (openDistrictPos) await clickW(openDistrictPos.x, openDistrictPos.y);
  await sleep(700);
  const hubBranchesOpen = await hubText();
  const branchOpenState = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { yard: d.branches?.owned?.yard ?? null, coins: d.coins, ach: d.achievements?.net_points ?? 0 };
  });
  check(
    '«Мои филиалы» (v1.33): «Тихий дворик» открыт за 300 монет (+60 за достижение «Первая точка») — карточка показывает доход, уровень точки, мастеров и скины',
    !!branchOpenState.yard && branchOpenState.yard.level === 1 && branchOpenState.coins === 5000 - 300 + 60 && branchOpenState.ach === 1 && hubBranchesOpen.text.includes('Доход района: +') && hubBranchesOpen.text.includes('Уровень точки 1 из 5') && hubBranchesOpen.text.includes('Мастер · слот 1: свободно') && hubBranchesOpen.text.includes('Скин и вывеска') && hubBranchesOpen.text.includes('VIP-заказ · Тихий дворик') && hubBranchesOpen.text.includes('Провести самому'),
    JSON.stringify(branchOpenState) + ' | ' + hubBranchesOpen.text.slice(-360),
  );
  await shot('14c2-hub-branches-open.png');
  const upgradeSpotPos = await findHubTextPos('Улучшить ·');
  if (upgradeSpotPos) await clickW(upgradeSpotPos.x, upgradeSpotPos.y);
  await sleep(600);
  const hubBranchesLv2 = await hubText();
  const branchLv2 = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { level: d.branches?.owned?.yard?.level ?? 0, coins: d.coins };
  });
  check(
    '«Мои филиалы» (v1.33): кнопка «Улучшить» поднимает уровень точки до 2 из 5 и списывает 120 монет',
    branchLv2.level === 2 && branchLv2.coins === 4760 - 120 && hubBranchesLv2.text.includes('Уровень точки 2 из 5'),
    JSON.stringify(branchLv2) + ' | ' + hubBranchesLv2.text.slice(-260),
  );
  await shot('14c3-hub-branches-lv2.png');
  // возвращаем исходное состояние сейва (и сразу пишем его в localStorage, иначе
  // следующий за этой проверкой reload подхватит тестовые 9 уровень и 3200 опыта)
  await page.evaluate(async () => {
    const d = window.__GS_DEBUG__.store.data;
    const k = window.__keepLv133;
    d.level = k.level;
    d.xp = k.xp;
    d.coins = k.coins;
    d.branches = k.branches ?? { owned: {}, vip: null };
    d.networkFund = k.networkFund;
    d.achievements = k.achievements ?? {};
    delete window.__keepLv133;
    await window.__GS_DEBUG__.store.saveNow();
    window.__GS_DEBUG__.hub.setTab('ratings');
  });
  await sleep(600);
  await page.keyboard.press('Escape');
  await sleep(500);
  await page.evaluate(() => {
    if (window.__realFetchHub) window.fetch = window.__realFetchHub;
  });

  // ================= 6u. Обновление Android-сборки поверх текущей версии =================
  console.log('\n[6u] Автообновление APK (Android-оболочка)');
  // в браузере нативного моста нет — проверка ничего не делает
  const noNativeUpdate = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0].checkForUpdate());
  check('В браузере обновление не предлагается (веб-версия всегда свежая)', noNativeUpdate === null);
  await page.route('**/update.json*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ versionCode: 99, versionName: '9.9.9', apkUrl: 'https://example.test/app-debug.apk', notes: 'Тестовое обновление' }),
    }),
  );
  await page.evaluate(() => {
    window.__updateUrl = null;
    window.GSUpdater = { versionCode: () => 1, downloadAndInstall: (u) => { window.__updateUrl = u; }, openUrl: (u) => { window.__updateUrl = u; } };
    return window.__GS_DEBUG__.game.scene.getScenes(true)[0].checkForUpdate();
  });
  await page.waitForFunction(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name === 'update', null, { timeout: 5000 }).catch(() => undefined);
  const updModal = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  check('Android-оболочка: новая версия найдена — показано окно «Доступно обновление»', updModal === 'update', String(updModal));
  await sleep(350);
  await shot('14d-update-modal.png');
  await page.keyboard.press('Enter');
  await sleep(400);
  const updUrl = await page.evaluate(() => window.__updateUrl);
  check('Кнопка «Обновить сейчас» запускает установку нового APK поверх текущей версии', updUrl === 'https://example.test/app-debug.apk', String(updUrl));
  await page.keyboard.press('Escape');
  await sleep(450);
  await page.unroute('**/update.json*');
  await page.evaluate(() => {
    delete window.GSUpdater;
  });

  // ================= 6a. Возвращение в игру: пассивный доход помощницы (24/7) =================
  console.log('\n[6a] Пассивный доход помощницы, пока игрока не было');
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('grooming-salon-save-v1'));
    raw.upgrades.staff = 1;
    raw.upgrades.mode247 = 1;
    raw.coins = 500;
    raw.lastSeen = Date.now() - 2 * 3600 * 1000; // «игрока не было 2 часа»
    localStorage.setItem('grooming-salon-save-v1', JSON.stringify(raw));
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 30000 });
  await page.evaluate(() => window.__GS_DEBUG__.game.registry.get('hooks').setDebugAds(true));
  await sleep(1300);
  await refreshBox();
  const offInfo = await page.evaluate(() => ({
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null,
    pending: window.__GS_DEBUG__.store.pendingOffline(),
    coins: window.__GS_DEBUG__.store.data.coins,
  }));
  check(
    'Окно «С возвращением»: Таня и режим 24/7 накопили доход за 2 часа',
    offInfo.modal === 'offline' && !!offInfo.pending && offInfo.pending.coins > 0 && offInfo.pending.mode247 === true && offInfo.pending.hasStaff === true && Math.abs(offInfo.pending.hours - 2) < 0.05 && offInfo.pending.capHours === 4,
    JSON.stringify({ modal: offInfo.modal, pending: offInfo.pending }),
  );
  await shot('14a-offline.png');
  await page.keyboard.press('Enter');
  await sleep(650);
  const offAfter = await page.evaluate(() => ({
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null,
    pending: window.__GS_DEBUG__.store.pendingOffline(),
    coins: window.__GS_DEBUG__.store.data.coins,
  }));
  check('Пассивный доход зачислен, повторно не предлагается', offAfter.pending === null && offAfter.coins === offInfo.coins + (offInfo.pending?.coins ?? 0) && offAfter.modal === null, JSON.stringify(offAfter));

  // ================= 6b. Итоги дня и переход на новый день =================
  console.log('\n[6b] Итоги дня и новый день');
  await clickW(640, 392);
  await page.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 40000 });
  await refreshBox();
  s = await waitFor((x) => x.idle === true, 10000);
  // v1.20: прогресс смены сохраняется между запусками — день продолжается с того же места
  check('После перезагрузки смена продолжается с того же места: свободная минутка и счётчик обслуженных (2) сохранён', s?.idle === true && s?.day === 1 && s?.servedToday === 2 && s?.queueLeft === 2, `day=${s?.day}, idle=${s?.idle}, served=${s?.servedToday}, queue=${s?.queueLeft}`);
  await sleep(500);
  await clickW(825, 612); // «Позвать гостя»
  s = await waitFor((x) => x.clientCardOpen === true, 12000);
  check('Гость приглашён кнопкой «Позвать гостя» (следующий по очереди — Мия)', s?.clientCardOpen === true && s?.idle === false && s?.petId === 'mia', `card=${s?.clientCardOpen}, idle=${s?.idle}, pet=${s?.petId}`);
  check('Маршрут Мии после перезагрузки тот же (стрижка → глазки → коготки …)', JSON.stringify(s?.route) === JSON.stringify(['cut', 'ears', 'nails', 'wash', 'care', 'towel', 'dry']), JSON.stringify(s?.route));
  await sleep(250);
  await page.keyboard.press('Enter');
  await waitFor((x) => x.stage === x.route[0] && x.stage !== 'intro' && !x.modalOpen, 5000);
  await sleep(300);
  // v1.28: подсказка «что дальше» после дня — опыт до уровня и ближайшая закрытая система
  const hintProbe = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const d = st.data;
    const keep = { day: d.day, xp: d.xp, level: d.level, unlocks: { ...d.unlocks } };
    d.unlocks = { reno: false, quests: false, games: false, upgrades: false, decor: false };
    d.day = 1;
    d.level = 1;
    d.xp = 30;
    const hint = window.__GS_DEBUG__.salon.nextUnlockHint();
    d.day = keep.day;
    d.level = keep.level;
    d.xp = keep.xp;
    d.unlocks = keep.unlocks;
    st.requestSave();
    return hint;
  });
  check(
    'Видимая прогрессия (v1.28): подсказка итогов дня — «До 2 уровня: 50 опыта» и ближайшая закрытая система «Ремонт и гости: откроется на 2-й день или на 2 уровне»',
    hintProbe.includes('До 2 уровня: 50 опыта') && hintProbe.includes('Ремонт и гости: откроется на 2-й день или на 2 уровне'),
    hintProbe,
  );
  await page.evaluate(() => window.__GS_DEBUG__.salon.endDay());
  s = await waitFor((x) => x.modal === 'summary', 4000);
  check('Итоги дня открылись', s?.modal === 'summary');
  await sleep(500);
  const sumText = await page.evaluate(() => {
    const out = [];
    const walk = (o) => {
      if (!o) return;
      if (typeof o.text === 'string' && o.text) out.push(o.text);
      if (Array.isArray(o.list)) o.list.forEach(walk);
    };
    const m = window.__GS_DEBUG__.salon.modal;
    walk(m.root);
    walk(m.panel);
    return out.join(' | ');
  });
  check(
    'Видимая прогрессия (v1.28): в итогах дня видно, сколько опыта до следующего уровня',
    sumText.includes('До ') && sumText.includes('уровня:') && sumText.includes('опыта'),
    sumText.slice(-170),
  );
  await shot('14b-day-summary.png');
  // Rewarded-реклама в итогах дня: дополнительный бонус
  await page.evaluate(() => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    h.showRewarded = () => Promise.resolve(true);
  });
  const sumCoins = (await snap())?.coins ?? 0;
  const adYSummary = await modalBtnY('Бонус дня');
  await clickW(640, 360 + adYSummary); // кнопка «Бонус дня за рекламу»
  await sleep(650);
  const sumAd = await page.evaluate(() => ({ coins: window.__GS_DEBUG__.store.data.coins, avail: window.__GS_DEBUG__.store.dayBonusAvailable() }));
  check('Реклама в итогах дня начисляет бонус (раз в день)', sumAd.coins > sumCoins && sumAd.avail === false, `coins ${sumCoins}→${sumAd.coins}`);
  await shot('14c-summary-ad.png');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.day === 2 && x.idle === true, 15000);
  check('День 2 начинается со свободной минутки', s?.day === 2 && s?.idle === true && (s?.clock ?? 0) >= 600 && (s?.clock ?? 0) < 660, `day=${s?.day}, clock=${Math.round(s?.clock ?? 0)}, idle=${s?.idle}`);
  await sleep(500);
  await clickW(825, 612); // «Позвать гостя»
  s = await waitFor((x) => x.day === 2 && x.clientCardOpen === true, 15000);
  check('Начался день 2 с новым клиентом', s?.day === 2 && s?.clientCardOpen === true && (s?.clock ?? 0) >= 600 && (s?.clock ?? 0) < 660, `day=${s?.day}, clock=${Math.round(s?.clock ?? 0)}, card=${s?.clientCardOpen}`);
  const day2 = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { questsDay: d.questsDay, served: d.servedToday, quests: d.quests.length, day: d.day };
  });
  check('Задания дня обновлены на день 2', day2.questsDay === 2 && day2.served === 0 && day2.quests === 3, JSON.stringify(day2));

  // ================= 8. Адаптив: 1920×1080, 4:3, 20:9 =================
  console.log('\n[8] Адаптив и масштабирование');
  await page.keyboard.press('Enter');
  await waitFor((x) => x.stage === x.route[0] && x.stage !== 'intro' && !x.modalOpen && !x.clientCardOpen, 5000);
  await sleep(300);
  const layoutInfo = () => page.evaluate(() => {
    const v = window.__GS_DEBUG__.viewport.layout;
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    return { cssW: Math.round(r.width), cssH: Math.round(r.height), bufW: c.width, bufH: c.height, zoom: +v.zoom.toFixed(3), left: Math.round(v.left), right: Math.round(v.right), top: Math.round(v.top), bottom: Math.round(v.bottom), worldW: Math.round(v.worldW), worldH: Math.round(v.worldH), compact: v.compact, dpr: +v.dpr.toFixed(2) };
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await sleep(1100);
  await refreshBox();
  let li = await layoutInfo();
  check('1920×1080: буфер 1920×1080, zoom 1.5, виден весь мир 1280×720', li.bufW === 1920 && li.bufH === 1080 && li.cssW === 1920 && Math.abs(li.zoom - 1.5) < 0.01 && li.worldW === 1280 && li.worldH === 720, JSON.stringify(li));
  await shot('17-layout-1920x1080.png');
  await page.setViewportSize({ width: 1024, height: 768 });
  await sleep(1100);
  await refreshBox();
  li = await layoutInfo();
  check('1024×768 (4:3): без полей, вертикальный вылет (мир 1280×960)', li.bufW === 1024 && li.bufH === 768 && li.worldW === 1280 && li.worldH === 960 && li.top === -120 && li.bottom === 840, JSON.stringify(li));
  const anchors = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const v = window.__GS_DEBUG__.viewport.layout;
    const s = sc.uiScale;
    const lift = sc.compact ? 108 : 0;
    // HUD живёт в координатах экранной раскладки, а в мире сдвинут/масштабирован вместе с камерой
    const z = sc.camZ;
    const ox = (wx) => (wx - sc.camCX) * z + 640;
    const oy = (wy) => (wy - sc.camCY) * z + 360;
    return { clipDx: Math.round(ox(sc.clipRoot.x) - (v.left + 16 + 157 * s)), clipDy: Math.round(oy(sc.clipRoot.y) - (v.bottom - 10 - 169 * s - lift)), rightDx: Math.round(ox(sc.topRightBox.x) - (v.right - 8)), promptDx: Math.round(ox(sc.promptRoot.x) - 640), promptDy: Math.round(oy(sc.promptRoot.y) - (v.bottom - 8)), topDy: Math.round(oy(sc.topLeftBox.y) - (v.top + 34)) };
  });
  check('HUD привязан к краям видимой области', Math.abs(anchors.clipDx) <= 1 && Math.abs(anchors.clipDy) <= 1 && Math.abs(anchors.rightDx) <= 1 && anchors.promptDx === 0 && Math.abs(anchors.promptDy) <= 1 && Math.abs(anchors.topDy) <= 1, JSON.stringify(anchors));
  await shot('18-layout-1024x768.png');
  await page.setViewportSize({ width: 1920, height: 900 });
  await sleep(1100);
  await refreshBox();
  li = await layoutInfo();
  check('1920×900 (20:9): без полей, боковой вылет (мир 1536×720)', li.bufW === 1920 && li.bufH === 900 && li.worldW === 1536 && li.worldH === 720 && li.left === -128 && li.right === 1408, JSON.stringify(li));
  await shot('19-layout-20x9.png');
  await page.setViewportSize({ width: 1280, height: 720 });
  await sleep(1000);
  await refreshBox();
  li = await layoutInfo();
  check('Возврат к 1280×720: прежняя раскладка', li.bufW === 1280 && li.bufH === 720 && li.worldW === 1280 && li.worldH === 720, JSON.stringify(li));

  // ================= 9. Эксклюзивные клиенты, генератор и разнообразие питомцев =================
  console.log('\n[9] Процедурные клиенты, эксклюзивная экзотика и разнообразие питомцев');
  // генератор: породы, окрасы, характеры, отсутствие запрещённых сочетаний
  const genStats = await page.evaluate(() => {
    const gen = window.__GS_DEBUG__.generatePet;
    const breeds = new Set();
    const coats = new Set();
    let bad = 0;
    let longHair = 0;
    let twoTraits = 0;
    for (let i = 1; i <= 140; i++) {
      const def = gen(i * 97 + 11, false);
      breeds.add(def.breed);
      coats.add(def.coat?.desc ?? '');
      if (!def.name || !def.breed || !def.coat || !def.reviews?.[3] || def.triggers.length < 1 || def.triggers.length > 2) bad++;
      if (def.triggers.includes('dryer_fear') && def.triggers.includes('heat_lover')) bad++;
      if (def.triggers.includes('water_lover') && def.triggers.includes('water_dislike')) bad++;
      if (def.longHair) longHair++;
      if (def.triggers.length === 2) twoTraits++;
    }
    const exBreeds = new Set();
    let exBad = 0;
    for (let i = 1; i <= 80; i++) {
      const def = gen(i * 53 + 7, true);
      exBreeds.add(def.breed);
      if (!def.exotic || !(def.xpMult >= 1.6) || !(def.repWeight >= 2) || def.triggers.length === 0) exBad++;
    }
    return { breeds: breeds.size, coats: coats.size, bad, longHair, twoTraits, exBreeds: exBreeds.size, exBad };
  });
  check(
    'Генератор клиентов: 20+ пород, 25+ окрасов, 1–2 корректных триггера, есть длинношёрстные',
    genStats.breeds >= 20 && genStats.coats >= 25 && genStats.bad === 0 && genStats.longHair > 10 && genStats.twoTraits > 5,
    JSON.stringify(genStats),
  );
  check('Сгенерированная экзотика: 6 видов (енот, агама, свинка, кролики, ёж) с усиленными наградами', genStats.exBreeds === 6 && genStats.exBad === 0, JSON.stringify({ exBreeds: genStats.exBreeds, exBad: genStats.exBad }));

  const FIXED_REGULAR = ['luna', 'barsik', 'mia', 'archi', 'iriska', 'bublik', 'grom'];
  const variety = await page.evaluate((fixedIds) => {
    const st = window.__GS_DEBUG__.store;
    const defOf = window.__GS_DEBUG__.petDef;
    const backup = { day: st.data.day, level: st.data.level, reputation: st.data.reputation };
    const fixed = new Set();
    const generated = new Set();
    let lowExotic = 0;
    let missing = 0;
    for (let d = 2; d <= 30; d++) {
      st.data.day = d;
      st.data.level = 1;
      st.data.reputation = 3;
      for (const sl of st.currentSchedule()) {
        const def = defOf(sl.petId);
        if (!def) {
          missing++;
          continue;
        }
        if (def.exotic) lowExotic++;
        else if (def.coat) generated.add(sl.petId);
        else fixed.add(sl.petId);
      }
    }
    const exoticBreeds = new Set();
    let exoticSlots = 0;
    let badMinute = 0;
    for (let d = 2; d <= 30; d++) {
      st.data.day = d;
      st.data.level = 6;
      st.data.reputation = 3.8;
      for (const sl of st.currentSchedule()) {
        const def = defOf(sl.petId);
        if (def?.exotic) {
          exoticBreeds.add(def.breed);
          exoticSlots++;
          if (sl.minute < 21 * 60 || sl.minute >= 22 * 60) badMinute++;
        }
      }
    }
    // в ротации должны встречаться все постоянные клиенты
    const fixedSeen = [...fixedIds].filter((id) => fixed.has(id)).length;
    st.data.day = 1;
    st.data.level = 6;
    const day1 = st.currentSchedule().map((s) => s.petId);
    st.data.day = backup.day;
    st.data.level = backup.level;
    st.data.reputation = backup.reputation;
    return { fixedSeen, generated: generated.size, lowExotic, missing, exoticBreeds: [...exoticBreeds], exoticSlots, badMinute, day1 };
  }, FIXED_REGULAR);
  check(
    'Постоянные 7 клиентов (вкл. Ириску, Бублика, Грома) чередуются с процедурными новичками',
    variety.fixedSeen === 7 && variety.generated >= 60 && variety.missing === 0,
    JSON.stringify({ fixedSeen: variety.fixedSeen, generated: variety.generated, missing: variety.missing }),
  );
  check(
    'На 1 уровне экзотики нет, а первый день — знакомство с четырьмя питомцами',
    variety.lowExotic === 0 && JSON.stringify(variety.day1) === JSON.stringify(['luna', 'barsik', 'mia', 'archi']),
    JSON.stringify({ lowExotic: variety.lowExotic, day1: variety.day1 }),
  );
  check(
    'С 3+ уровня вечером приходят эксклюзивные гости разных видов (енот, агама, свинка, кролики, ёж)',
    variety.exoticBreeds.length >= 4 && variety.exoticSlots >= 5 && variety.badMinute === 0,
    JSON.stringify({ breeds: variety.exoticBreeds, slots: variety.exoticSlots, badMinute: variety.badMinute }),
  );

  // сгенерированный длинношёрстный клиент: карточка, особенности, маршрут с ножницами
  const genSeed = await page.evaluate(() => {
    const gen = window.__GS_DEBUG__.generatePet;
    for (let i = 1; i < 500; i++) {
      const d = gen(9000 + i, false);
      if (d.longHair && d.triggers.includes('love_petting') && d.coat?.pattern && d.coat.pattern !== 'plain') return 9000 + i;
    }
    return 9001;
  });
  await page.evaluate((seed) => {
    const sc = window.__GS_DEBUG__.salon;
    const def = window.__GS_DEBUG__.generatePet(seed, false);
    sc.schedule = [{ minute: sc.clock, petId: def.id, night: false }];
    sc.slotIndex = 0;
    sc.closing = false;
    sc.clearClient();
    void sc.startNextClient(++sc.flowToken);
  }, genSeed);
  s = await waitFor((x) => x.clientCardOpen === true && String(x.petId).startsWith('c'), 15000);
  check(
    'Сгенерированный клиент приходит в салон: карточка, характер и маршрут с ножницами',
    s?.clientCardOpen === true && String(s?.petId).startsWith('c') && s?.exotic === false && s?.route?.includes('scissors') && s?.route?.includes('care') && s?.triggers?.includes('love_petting'),
    JSON.stringify({ pet: s?.petId, route: s?.route, triggers: s?.triggers }),
  );
  await sleep(350);
  await shot('39-generated-card.png');
  await page.keyboard.press('Escape');
  await sleep(400);

  // v1.21: колтуны у длинношёрстного гостя — перед стрижкой этап «Колтуны» (пуходёрка)
  await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    // два слота в расписании: обслуживаем второй (slotIndex=1 → slotIndex-1 = 1), это средний вариант
    // маршрута (variant 1) — у длинношёрстной Луны в нём колтуны перед стрижкой
    sc.schedule = [{ minute: sc.clock, petId: 'barsik', night: false }, { minute: sc.clock, petId: 'luna', night: false }];
    sc.slotIndex = 1;
    sc.closing = false;
    sc.clearClient();
    void sc.startNextClient(++sc.flowToken);
  });
  s = await waitFor((x) => x.clientCardOpen === true && x.petId === 'luna', 15000);
  check(
    'Колтуны (v1.21): у длинношёрстного гостя со средним маршрутом этап «Колтуны» идёт первым — пуходёркой',
    s?.clientCardOpen === true && s?.route?.[0] === 'comb' && s?.route?.includes('scissors') && s?.route?.includes('cut'),
    JSON.stringify(s?.route),
  );
  await sleep(300);
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === 'comb' && !x.modalOpen && !x.clientCardOpen, 6000);
  const combStart = s?.comb ?? 1;
  await shot('39b-comb.png');
  await workUntil((x) => x.stage !== 'comb' || x.modalOpen, 45000);
  // этап переходит в следующий через ~430 мс после завершения (анимация) — дожидаемся перехода
  await waitFor((x) => x.stage !== 'comb' && (x.routeIdx ?? 0) >= 1, 4000).catch(() => null);
  await sleep(150);
  const combAfter = await page.evaluate(() => ({ mats: window.__GS_DEBUG__.store.data.stats.matsCombed, steps: window.__GS_DEBUG__.store.data.stats.careSteps }));
  s = await snap();
  check(
    'Колтуны распутаны пуходёркой: этап пройден, статистика ухода учтена, следующий этап маршрута начался',
    combStart > 0 && s?.stage !== 'comb' && combAfter.mats >= 1 && (s?.routeIdx ?? 0) >= 1,
    JSON.stringify({ mats: combAfter.mats, steps: combAfter.steps, stage: s?.stage, routeIdx: s?.routeIdx }),
  );
  await page.evaluate(() => {
    // убираем тестового клиента, чтобы не мешать следующему блоку (эксклюзивный Гоша подставит своё расписание)
    const sc = window.__GS_DEBUG__.salon;
    sc.clearClient();
  });

  // эксклюзивный визит: подставляем Гошу (бородатая агама, любит тепло, не любит воду)
  const exBefore = await page.evaluate(() => ({
    rep: window.__GS_DEBUG__.store.data.reputation,
    xp: window.__GS_DEBUG__.store.data.xp,
    served: window.__GS_DEBUG__.store.data.stats.exoticServed,
  }));
  await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    sc.tweens.killTweensOf(sc.pet.root);
    sc.setTimeScale(2.2);
    sc.schedule = [{ minute: sc.clock, petId: 'lizard', night: false }];
    sc.slotIndex = 0;
    sc.closing = false;
    sc.clearClient();
    void sc.startNextClient(++sc.flowToken);
  });
  s = await waitFor((x) => x.clientCardOpen === true && x.petId === 'lizard', 15000);
  check(
    'Эксклюзивный клиент Гоша (агама) с особыми особенностями: любит тепло, не любит воду',
    s?.clientCardOpen === true && s?.exotic === true && s?.triggers?.includes('heat_lover') && s?.triggers?.includes('water_dislike'),
    JSON.stringify({ pet: s?.petId, exotic: s?.exotic, triggers: s?.triggers }),
  );
  await sleep(350);
  await shot('40-exotic-card.png');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === x.route[0] && x.stage !== 'intro' && !x.modalOpen && !x.clientCardOpen, 6000);
  for (let guard = 0; guard < 12; guard++) {
    const cur = await snap();
    if (!cur || cur.modal === 'dryChoice' || cur.modal === 'result') break;
    if (cur.modal === 'careChoice') {
      await page.keyboard.press('Enter');
      await sleep(450);
      continue;
    }
    const idx = cur.routeIdx;
    s = await workUntil((x) => x.routeIdx > idx || x.modalOpen || x.stage === 'finish', 60000);
    if (s?.modal === 'dryChoice' || s?.modal === 'result') break;
  }
  s = await waitFor((x) => x.modal === 'dryChoice' || x.modal === 'result', 6000, 150);
  check('Гоша прошёл свой маршрут до выбора сушки', s?.modal === 'dryChoice', `modal=${s?.modal}, panics=${s?.panics}`);
  await sleep(300);
  await shot('40b-exotic-dry-choice.png');
  await page.keyboard.press('Enter'); // теплолюбивому основной вариант — фен
  s = await waitFor((x) => x.stage === 'dry' && x.drying === 'dryer' && !x.modalOpen, 6000);
  check('Теплолюбивый Гоша сушится феном (тихий шкаф ему холодный)', s?.stage === 'dry' && s?.drying === 'dryer', `stage=${s?.stage}, drying=${s?.drying}`);
  await sleep(400);
  await shot('40c-exotic-dryer.png');
  s = await workUntil((x) => x.modal === 'result' || x.modal === 'styleChoice', 45000);
  if (s?.modal === 'styleChoice') {
    await sleep(300);
    await page.keyboard.press('Enter');
    s = await waitFor((x) => x.modal === 'result', 8000);
  }
  const exReward = s?.lastReward;
  check(
    'Эксклюзивный клиент: повышенные монеты, опыт и репутация при отличном визите',
    s?.modal === 'result' && exReward?.exotic === true && exReward?.exoticBonus === true && (exReward?.triggerBonus ?? 0) >= 15 && (exReward?.coins ?? 0) >= 130 && (exReward?.xp ?? 0) >= 150,
    JSON.stringify({ stars: exReward?.stars, coins: exReward?.coins, xp: exReward?.xp, bonus: exReward?.triggerBonus, ex: exReward?.exotic, exB: exReward?.exoticBonus }),
  );
  await sleep(1100);
  await shot('41-exotic-result.png');
  const exAfter = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { served: d.stats.exoticServed, perfect: d.stats.exoticPerfect, rep: d.reputation, xp: d.xp };
  });
  const repGrew = (exReward?.stars ?? 0) < 3 || exAfter.rep > exBefore.rep + 0.07;
  check(
    'Эксклюзивный визит засчитан: статистика, опыт и репутация выросли',
    exAfter.served === exBefore.served + 1 && repGrew && exAfter.xp > exBefore.xp + 150,
    JSON.stringify({ ...exAfter, repBefore: +exBefore.rep.toFixed(2), xpBefore: exBefore.xp }),
  );
  const metAfter = await page.evaluate(() => [...window.__GS_DEBUG__.store.data.metClients]);
  check('Гоша записан в книгу знакомств, бонус новичка учтён', exReward?.firstMeet === true && metAfter.includes('lizard'), JSON.stringify({ firstMeet: exReward?.firstMeet, met: metAfter.slice(-4) }));

  // ================= 10. v1.12: пожелания, интерес клиентов, VIP и события дня =================
  console.log('\n[10] Пожелания гостей, интерес клиентов, VIP и события дня');
  const interestFlow = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const b = { day: st.data.day, level: st.data.level, reputation: st.data.reputation, interest: st.data.interest };
    st.data.day = 5;
    st.data.level = 6;
    st.data.reputation = 4.2;
    st.data.interest = 95;
    const hi = st.currentSchedule();
    st.data.interest = 10;
    const lo = st.currentSchedule();
    let vipDays = 0;
    let chanceDays = 0;
    for (let d = 2; d <= 40; d++) {
      st.data.day = d;
      st.data.level = 1;
      st.data.reputation = 3;
      st.data.interest = 0;
      if (st.currentSchedule().some((sl) => sl.vip)) vipDays++;
      st.data.level = 6;
      st.data.interest = 95;
      if (st.currentSchedule().some((sl) => sl.vip)) chanceDays++;
    }
    Object.assign(st.data, b);
    return { hi: hi.length, lo: lo.length, hiVip: hi.some((sl) => sl.vip), vipDays, chanceDays };
  });
  check(
    'Высокий интерес клиентов добавляет гостя в день',
    interestFlow.hi === interestFlow.lo + 1,
    JSON.stringify(interestFlow),
  );
  check(
    'VIP-гости приходят: гарантированно в «День VIP-гостя» и по шансу интереса',
    interestFlow.vipDays >= 2 && interestFlow.chanceDays > interestFlow.vipDays,
    JSON.stringify(interestFlow),
  );

  const evInfo = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const sc = window.__GS_DEBUG__.salon;
    const backupDay = st.data.day;
    const out = [];
    let wishDay = -1;
    for (let d = 2; d <= 40; d++) {
      st.data.day = d;
      const sn = sc.getSnapshot();
      out.push(sn.eventId);
      if (sn.eventId === 'wish_festival' && wishDay < 0) wishDay = d;
    }
    st.data.day = backupDay;
    return { ids: out, wishDay };
  });
  check(
    'Со 2-го дня у каждой смены своё событие (5 видов: щедрый день, сарафанное радио, день желаний, спа-день, VIP)',
    new Set(evInfo.ids).size >= 5 && evInfo.wishDay >= 2,
    JSON.stringify({ unique: [...new Set(evInfo.ids)], wishDay: evInfo.wishDay }),
  );

  const vipBefore = await page.evaluate((wishDay) => {
    const st = window.__GS_DEBUG__.store;
    st.data.day = wishDay;
    st.data.interest = 30;
    return { interest: st.data.interest };
  }, evInfo.wishDay);
  await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    sc.modal.closeSilent?.();
    sc.tweens.killTweensOf(sc.pet.root);
    sc.setTimeScale(2.2);
    sc.schedule = [{ minute: sc.clock, petId: 'luna', night: false, vip: true }];
    sc.slotIndex = 0;
    sc.closing = false;
    sc.clearClient();
    void sc.startNextClient(++sc.flowToken);
  });
  s = await waitFor((x) => x.clientCardOpen === true && x.petId === 'luna', 15000);
  check(
    'VIP-гость: два пожелания на визит и статус VIP',
    s?.clientCardOpen === true && s?.vip === true && s?.wishes?.length === 2 && s?.wishes?.every((w) => w.label && w.id),
    JSON.stringify({ vip: s?.vip, wishes: s?.wishes }),
  );
  const clipWishInfo = await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    return { kids: sc.clipWish?.list?.length ?? 0 };
  });
  check('Пожелания показаны чипами на карточке клиента слева', clipWishInfo.kids >= 4, JSON.stringify(clipWishInfo));
  await sleep(350);
  await shot('43-wishes-vip-card.png');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage !== 'intro' && x.stage !== null && !x.modalOpen && !x.clientCardOpen, 8000);
  check('Уход за VIP-гостем начался', s?.stage === s?.route?.[0], 'stage=' + s?.stage);
  // детерминированно проверяем живое выполнение пожелания «Почеши 5 раз»
  await page.evaluate(() => {
    const sc = window.__GS_DEBUG__.salon;
    const c = sc.current;
    c.wishes = ['petting'];
    c.wishLive = [false];
    c.wishAnnounced = [true];
    c.petCount = 0;
    const t = sc.time.now;
    for (let i = 0; i < 5; i++) sc.tryPet(t + i * 400);
    sc.lastPetAt = 0;
  });
  await sleep(300);
  s = await snap();
  check('Пожелание «Почеши 5 раз» отмечается выполненным вживую (галочка на планшете)', s?.wishes?.length === 1 && s?.wishes?.[0]?.done === true, JSON.stringify(s?.wishes));
  await shot('43a-wish-live.png');
  for (let guard = 0; guard < 14; guard++) {
    const cur = await snap();
    if (!cur || cur.modal === 'dryChoice' || cur.modal === 'result' || cur.modal === 'styleChoice') break;
    if (cur.modal === 'careChoice') {
      await page.keyboard.press('Enter');
      await sleep(450);
      continue;
    }
    const idx = cur.routeIdx;
    s = await workUntil((x) => x.routeIdx > idx || x.modalOpen || x.stage === 'finish', 60000);
    if (s?.modal === 'dryChoice' || s?.modal === 'result' || s?.modal === 'styleChoice') break;
  }
  s = await waitFor((x) => x.modal === 'dryChoice' || x.modal === 'styleChoice' || x.modal === 'result', 8000, 150);
  if (s?.modal === 'dryChoice') {
    await page.keyboard.press('Enter');
    await sleep(300);
    s = await workUntil((x) => x.modal === 'styleChoice' || x.modal === 'result', 45000);
  }
  if (s?.modal === 'styleChoice') {
    await sleep(250);
    await page.keyboard.press('Enter');
    s = await waitFor((x) => x.modal === 'result', 8000);
  }
  const vipReward = s?.lastReward;
  check(
    'VIP-визит: пожелание засчитано, VIP-бонус и монеты за «День исполнения желаний»',
    s?.modal === 'result' &&
      vipReward?.vip === true &&
      (vipReward?.wishesDone ?? 0) >= 1 &&
      (vipReward?.wishCoins ?? 0) === 12 * (vipReward?.wishesDone ?? 0) &&
      vipReward?.eventId === 'wish_festival',
    JSON.stringify({ vip: vipReward?.vip, vipB: vipReward?.vipBonus, wDone: vipReward?.wishesDone, wc: vipReward?.wishCoins, ev: vipReward?.eventId, coins: vipReward?.coins }),
  );
  const intAfter = await page.evaluate(() => window.__GS_DEBUG__.store.data.interest);
  check(
    'Интерес клиентов вырос за визит и отражён в награде',
    (vipReward?.interestGain ?? 0) >= 9 && intAfter === vipReward?.interest && intAfter > vipBefore.interest,
    JSON.stringify({ before: vipBefore.interest, gain: vipReward?.interestGain, after: intAfter }),
  );
  await sleep(1100);
  await shot('43b-wishes-result.png');

  // ================= 7. Мобильный ландшафт (touch) =================
  console.log('\n[7] Мобильный вид (844×390, touch)');
  const gameErrors = await page.evaluate(() => window.__GS_DEBUG__.errors);
  check('Нет ошибок страницы (desktop)', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('Нет внутренних ошибок игры', gameErrors.length === 0, gameErrors.slice(0, 3).join(' | '));
  // освобождаем CPU перед мобильным прогоном (в headless рендер софтверный)
  await page.close();
  await context.close();
  // ================= 11. v1.14: платформа VK Mini Apps (подменённый VK Bridge) =================
  console.log('\n[11] Платформа VK Mini Apps: согласие, VK Bridge, баннер, рекорды, покупка набора, облачное хранилище');
  const vctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const vpage = await vctx.newPage();
  const verrors = [];
  vpage.on('pageerror', (e) => verrors.push(e.message));
  const vsleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const vshot = async (n) => {
    await vpage.screenshot({ path: path.join(OUT, n) });
    console.log(`    📸 ${n}`);
  };
  const vsnap = () => vpage.evaluate(() => window.__GS_DEBUG__.salon?.getSnapshot() ?? null);
  const vwait = async (pred, timeout = 15000, step = 100) => {
    const until = Date.now() + timeout;
    let x = null;
    while (Date.now() < until) {
      x = await vsnap();
      if (x && pred(x)) return x;
      await vsleep(step);
    }
    return x;
  };
  const vText = (panelExpr) =>
    vpage.evaluate((expr) => {
      const sc = window.__GS_DEBUG__.salon ?? window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      const root = expr === 'panel' ? sc.modal.panel : sc.children;
      const out = [];
      const walk = (o) => {
        if (!o) return;
        if (typeof o.text === 'string') out.push(o.text);
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      walk(root);
      return out.join(' | ');
    }, panelExpr);
  await vpage.addInitScript(() => {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
    const store = {};
    const calls = [];
    const subs = [];
    window.__vk = { store, calls, emit: (type) => subs.forEach((f) => f({ detail: { type, object: {} } })) };
    window.vkBridge = {
      send(method, params) {
        calls.push([method, params]);
        switch (method) {
          case 'VKWebAppInit':
            return Promise.resolve({ result: true });
          case 'VKWebAppStorageSet':
            store[params.key] = params.value;
            return Promise.resolve({ result: true });
          case 'VKWebAppStorageGet':
            return Promise.resolve({ keys: (params.keys || []).map((k) => ({ key: k, value: store[k] ?? '' })) });
          case 'VKWebAppShowNativeAds':
            return Promise.resolve({ result: true });
          case 'VKWebAppShowBannerAd':
            return Promise.resolve({ result: true, banner_width: 320, banner_height: 50, banner_location: 'bottom', layout_type: 'resize', height_type: 'compact' });
          case 'VKWebAppHideBannerAd':
            return Promise.resolve({ result: true, banner_width: 320, banner_height: 50, banner_location: 'bottom', layout_type: 'resize', height_type: 'compact' });
          case 'VKWebAppShowOrderBox':
            return Promise.resolve({ status: 'success', order_id: 'ord-777' });
          case 'VKWebAppShowLeaderBoardBox':
            return Promise.resolve({ success: true });
          case 'VKWebAppShowInviteBox':
            return Promise.resolve({ success: true });
          case 'VKWebAppShare':
            return Promise.resolve([]);
          case 'VKWebAppOpenWebView':
            return Promise.resolve({ result: true });
          default:
            return Promise.reject(new Error('unsupported ' + method));
        }
      },
      subscribe(fn) {
        subs.push(fn);
      },
    };
  });
  await vsleep(500);
  await vpage.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await vpage.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 30000 });
  await vsleep(1300);
  const vkPlat = await vpage.evaluate(() => ({
    platform: window.__GS_DEBUG__.platform.platform,
    adapter: window.__GS_DEBUG__.platform.adapter.name,
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name,
  }));
  check('VK Mini Apps: площадка и хранилище VK определены, при первом запуске — экран согласия', vkPlat.platform === 'vk' && vkPlat.adapter === 'vk' && vkPlat.modal === 'consent', JSON.stringify(vkPlat));
  await vshot('44-vk-consent.png');
  const vkConsentText = await vText('panel');
  check(
    'Экран согласия: Easy Dopamine Games, рейтинг 6+, конфиденциальность и кнопка «Принять и играть»',
    vkConsentText.includes('Easy Dopamine Games') && vkConsentText.includes('6+') && vkConsentText.includes('персональные данные') && vkConsentText.includes('Принять и играть'),
    vkConsentText.slice(0, 110),
  );
  await vpage.mouse.click(640, 360 + 270 - 46); // «Об игре и документах»
  await vsleep(600);
  let vkModal = await vpage.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name);
  const vkAboutText = await vText('panel');
  check(
    'Окно «Об игре»: издатель Easy Dopamine Games, версия 1.34.0, рейтинг 6+, разделы про рекламу и покупки',
    vkModal === 'about' && vkAboutText.includes('Разработчик: Easy Dopamine Games') && vkAboutText.includes('1.34.0') && vkAboutText.includes('6+') && vkAboutText.includes('Реклама и покупки'),
    vkAboutText.slice(0, 100),
  );
  await vshot('44a-vk-about.png');
  // v1.22.2: во VK «Сообщество» открывается встроенным браузером (VKWebAppOpenWebView)
  await vpage.mouse.click(760, 665); // кнопка «Сообщество»
  await vsleep(900);
  const vkSupport = await vpage.evaluate(() => ({
    calls: window.__vk.calls.filter((c) => c[0] === 'VKWebAppOpenWebView').map((c) => c[1]?.url),
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null,
  }));
  check(
    'VK: кнопка «Сообщество» открывает сообщество через VKWebAppOpenWebView и возвращает на экран согласия',
    vkSupport.calls.includes('https://vk.com/club243880222') && vkSupport.modal === 'consent',
    JSON.stringify(vkSupport),
  );
  await vpage.mouse.click(640, 360 + 270 - 46); // «Об игре и документах» снова
  await vsleep(600);
  await vpage.keyboard.press('Escape');
  await vsleep(500);
  vkModal = await vpage.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name);
  check('Закрытие окна «Об игре» возвращает на экран согласия', vkModal === 'consent', String(vkModal));
  await vpage.keyboard.press('Enter'); // принять согласие
  await vsleep(800);
  const vkAfterConsent = await vpage.evaluate(() => ({
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name,
    consent: window.__GS_DEBUG__.store.data.flags.consentSeen,
  }));
  check('Согласие принято и запоминается: дальше открывается ежедневный подарок', vkAfterConsent.consent === true && vkAfterConsent.modal === 'dailyGift', JSON.stringify(vkAfterConsent));
  await vpage.keyboard.press('Enter'); // забрать подарок
  await vsleep(1400);
  const vkBanner1 = await vpage.evaluate(() => ({
    banner: window.__vk.calls.filter((c) => c[0] === 'VKWebAppShowBannerAd').length,
    vis: window.__GS_DEBUG__.game.registry.get('hooks').bannerVisible,
    modal: window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name,
  }));
  check('Баннер площадки показывается в главном меню после стартовых окон', vkBanner1.banner === 1 && vkBanner1.vis === true && vkBanner1.modal === null, JSON.stringify(vkBanner1));
  await vshot('44b-vk-menu.png');
  const vkMenuText = await vText('scene');
  check(
    'Меню VK: подпись «© Easy Dopamine Games · 6+» и кнопки «Рекорды VK» / «Друзья» / «Поделиться»',
    vkMenuText.includes('Easy Dopamine Games') && vkMenuText.includes('6+') && vkMenuText.includes('Рекорды VK') && vkMenuText.includes('Друзья') && vkMenuText.includes('Поделиться'),
    '',
  );
  await vpage.mouse.click(640 - 160, 620); // «Рекорды VK»
  await vsleep(300);
  await vpage.mouse.click(640 + 5, 620); // «Друзья»
  await vsleep(300);
  await vpage.mouse.click(640 + 165, 620); // «Поделиться»
  await vsleep(300);
  const vkClicks = await vpage.evaluate(() => {
    const names = window.__vk.calls.map((c) => c[0]);
    return { lb: names.includes('VKWebAppShowLeaderBoardBox'), invite: names.includes('VKWebAppShowInviteBox'), share: names.includes('VKWebAppShare') };
  });
  check(
    'Кнопки VK-ряда вызывают родные окна площадки: рекорды, приглашение друзей и «поделиться»',
    vkClicks.lb && vkClicks.invite && vkClicks.share,
    JSON.stringify(vkClicks),
  );
  const vkHooks = await vpage.evaluate(async () => {
    const h = window.__GS_DEBUG__.game.registry.get('hooks');
    const share = await h.share();
    const rewarded = await h.showRewarded('test');
    await h.showInterstitial();
    await h.showInterstitial();
    const calls = window.__vk.calls;
    const names = calls.map((c) => c[0]);
    return {
      share,
      rewarded,
      leaderboard: names.includes('VKWebAppShowLeaderBoardBox'),
      invite: names.includes('VKWebAppShowInviteBox'),
      ads: calls.filter((c) => c[0] === 'VKWebAppShowNativeAds').map((c) => c[1]?.ad_format),
      social: h.socialAvailable,
      pay: h.paymentsAvailable,
    };
  });
  check(
    'VK-хуки площадки: «поделиться», rewarded-реклама, доступность соц. механик и покупок',
    vkHooks.share === true && vkHooks.rewarded === true && vkHooks.leaderboard && vkHooks.invite && vkHooks.social === true && vkHooks.pay === true,
    JSON.stringify(vkHooks),
  );
  check(
    'Межстраничная реклама VK: формат interstitial и не чаще раза в 60 секунд',
    vkHooks.ads.includes('reward') && vkHooks.ads.filter((f) => f === 'interstitial').length === 1,
    JSON.stringify(vkHooks.ads),
  );
  const vkChunks = await vpage.evaluate(async () => {
    const st = window.__GS_DEBUG__.store;
    st.data.metClients = Array.from({ length: 300 }, (_, i) => 'client_' + i + '_' + 'x'.repeat(20));
    await st.saveNow();
    const keys = Object.keys(window.__vk.store);
    const loaded = await window.__GS_DEBUG__.platform.adapter.load();
    return {
      chunks: keys.filter((k) => k.startsWith('gs_c')).length,
      marker: window.__vk.store.save,
      maxChunk: Math.max(...keys.filter((k) => k.startsWith('gs_c')).map((k) => window.__vk.store[k].length)),
      size: JSON.stringify(st.data).length,
      same: loaded === JSON.stringify(st.data),
    };
  });
  check(
    'Облачное сохранение VK больше 4 КБ режется на куски (<= 3600 байт) и восстанавливается без потерь',
    vkChunks.chunks >= 2 && vkChunks.marker === JSON.stringify({ chunks: vkChunks.chunks }) && vkChunks.maxChunk <= 3600 && vkChunks.same === true,
    JSON.stringify({ chunks: vkChunks.chunks, maxChunk: vkChunks.maxChunk, size: vkChunks.size }),
  );
  await vpage.mouse.click(640, 392); // «Играть»
  await vpage.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 40000 });
  const vkIdle = await vwait((x) => x.idle === true, 10000);
  await vsleep(500);
  await vpage.mouse.click(825, 612); // «Позвать гостя» (v1.15: гость приходит по приглашению)
  const vkIntro = await vwait((x) => x.clientCardOpen === true || x.stage !== null, 15000);
  await vsleep(400);
  void vkIdle;
  const vkHideBanner = await vpage.evaluate(() => ({
    hides: window.__vk.calls.filter((c) => c[0] === 'VKWebAppHideBannerAd').length,
    vis: window.__GS_DEBUG__.game.registry.get('hooks').bannerVisible,
  }));
  check('При входе в салон баннер прячется (VKWebAppHideBannerAd)', vkIntro !== null && vkHideBanner.hides >= 1 && vkHideBanner.vis === false, JSON.stringify(vkHideBanner));
  await vpage.keyboard.press('Enter'); // начать уход (закрыть карточку заказа)
  await vsleep(800);
  await vpage.evaluate(() => window.__vk.emit('VKWebAppViewHide'));
  await vsleep(700);
  const vkPaused = await vpage.evaluate(() => ({ modal: window.__GS_DEBUG__.salon.modal.name, ctx: window.__GS_DEBUG__.audio.debugState().ctx }));
  check('VKWebAppViewHide: звук останавливается, игра встаёт на паузу', vkPaused.modal === 'pause' && vkPaused.ctx === 'suspended', JSON.stringify(vkPaused));
  await vshot('44c-vk-pause.png');
  await vpage.evaluate(() => window.__vk.emit('VKWebAppViewRestore'));
  await vsleep(500);
  await vpage.keyboard.press('Escape');
  await vsleep(500);
  await vpage.evaluate(() => window.__GS_DEBUG__.salon.openShop());
  await vsleep(700);
  await vshot('44d-vk-shop.png');
  const vkShopText = await vText('panel');
  check('В «Улучшениях» во VK есть необязательный «Набор мастера»', vkShopText.includes('Набор мастера'), vkShopText.slice(0, 90));
  const vkCoins0 = await vpage.evaluate(() => window.__GS_DEBUG__.store.data.coins);
  await vpage.mouse.click(640 + 272, 360 - 276); // кнопка «Набор мастера» в шапке окна
  await vsleep(600);
  vkModal = await vpage.evaluate(() => window.__GS_DEBUG__.salon.modal.name);
  const vkKitText = await vText('panel');
  check(
    'Окно «Набор мастера»: +250 монет и товары, пометка о необязательности покупки',
    vkModal === 'kit' && vkKitText.includes('+250 монет') && vkKitText.includes('Ромашковый бальзам') && vkKitText.includes('необязательна'),
    vkKitText.slice(0, 90),
  );
  await vshot('44e-vk-kit.png');
  await vpage.mouse.click(640 + 116, 360 + 186); // «Купить»
  await vsleep(1100);
  const vkBuy = await vpage.evaluate(() => ({
    coins: window.__GS_DEBUG__.store.data.coins,
    orders: [...window.__GS_DEBUG__.store.data.orders],
    balm: window.__GS_DEBUG__.store.itemCount('care_balm'),
    ordersCalls: window.__vk.calls.filter((c) => c[0] === 'VKWebAppShowOrderBox').map((c) => c[1]),
    modal: window.__GS_DEBUG__.salon.modal.name,
  }));
  check(
    'Покупка за голоса VK: VKWebAppShowOrderBox(groomer_kit) начисляет +250 монет и товары, окно «Улучшения» возвращается',
    vkBuy.coins === vkCoins0 + 250 && vkBuy.orders.includes('ord-777') && vkBuy.balm >= 4 && vkBuy.ordersCalls.length === 1 && vkBuy.ordersCalls[0].item === 'groomer_kit' && vkBuy.modal === 'shop',
    JSON.stringify({ coins: `${vkCoins0}→${vkBuy.coins}`, orders: vkBuy.orders, modal: vkBuy.modal }),
  );
  await vpage.mouse.click(640 + 272, 360 - 276);
  await vsleep(600);
  await vpage.mouse.click(640 + 116, 360 + 186);
  await vsleep(1000);
  const vkBuy2 = await vpage.evaluate(() => ({ coins: window.__GS_DEBUG__.store.data.coins, orders: [...window.__GS_DEBUG__.store.data.orders] }));
  check('Повторный заказ с тем же order_id не начисляет награду дважды', vkBuy2.coins === vkBuy.coins && vkBuy2.orders.filter((o) => o === 'ord-777').length === 1, JSON.stringify(vkBuy2));
  await vpage.keyboard.press('Escape');
  await vsleep(400);
  const vkGameErrs = await vpage.evaluate(() => window.__GS_DEBUG__.errors);
  check('VK-прогон без ошибок страницы и игры', verrors.length === 0 && vkGameErrs.length === 0, [...verrors, ...vkGameErrs].slice(0, 3).join(' | '));
  await vctx.close();

  const mctx = await browser.newContext({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const mpage = await mctx.newPage();
  const merrors = [];
  mpage.on('pageerror', (e) => merrors.push(e.message));
  await mpage.goto(url, { waitUntil: 'load', timeout: 60000 });
  await mpage.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 60000 });
  // на телефоне тоже показывается ежедневный подарок — забираем его перед стартом
  await mpage.waitForFunction(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name === 'dailyGift', null, { timeout: 8000 }).catch(() => undefined);
  await sleep(250);
  await mpage.screenshot({ path: path.join(OUT, '15a-mobile-gift.png') });
  console.log('    📸 15a-mobile-gift.png');
  await mpage.keyboard.press('Enter');
  await sleep(650);
  await mpage.screenshot({ path: path.join(OUT, '15-mobile-menu.png') });
  console.log('    📸 15-mobile-menu.png');
  const mobileLayout = await mpage.evaluate(() => {
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    const v = window.__GS_DEBUG__.viewport.layout;
    return {
      coversW: Math.abs(r.width - window.innerWidth) <= 1 && Math.abs(r.left) <= 1,
      coversH: Math.abs(r.height - window.innerHeight) <= 1 && Math.abs(r.top) <= 1,
      buf: `${c.width}x${c.height}`,
      bufHiDpi: c.width === Math.round(window.innerWidth * Math.min(window.devicePixelRatio, 2.5)) || c.width === 1688,
      worldW: Math.round(v.worldW),
      worldH: Math.round(v.worldH),
      compact: v.compact,
      scrollX: document.documentElement.scrollWidth <= window.innerWidth + 1,
    };
  });
  check('Мобильный холст занимает весь экран (без полей) и учитывает DPR', mobileLayout.coversW && mobileLayout.coversH && mobileLayout.bufHiDpi && mobileLayout.worldW >= 1280 && mobileLayout.worldH >= 720 && mobileLayout.scrollX, JSON.stringify(mobileLayout));
  check('На телефоне включён компактный крупный HUD', mobileLayout.compact === true, `compact=${mobileLayout.compact}`);
  // тап по «Играть» на мобильном (координаты мира → страница через раскладку)
  const mbox = await mpage.evaluate(() => {
    const r = document.querySelector('canvas').getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height, v: window.__GS_DEBUG__.viewport.layout };
  });
  await mpage.touchscreen.tap(
    mbox.x + ((640 - mbox.v.left) / mbox.v.worldW) * mbox.width,
    mbox.y + ((392 - mbox.v.top) / mbox.v.worldH) * mbox.height,
  );
  const mSalon = await mpage.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 30000 }).then(() => true).catch(() => false);
  // v1.15: сначала свободная минутка, гостя приглашаем тапом по «Позвать гостя»
  const mIdle = await mpage
    .waitForFunction(() => window.__GS_DEBUG__.salon?.getSnapshot().idle === true, null, { timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  if (mIdle) {
    await sleep(500);
    const mCall = await mpage.evaluate(() => {
      const r = document.querySelector('canvas').getBoundingClientRect();
      const v = window.__GS_DEBUG__.viewport.layout;
      return { x: r.left + ((880 - v.left) / v.worldW) * r.width, y: r.top + ((612 - v.top) / v.worldH) * r.height };
    });
    await mpage.touchscreen.tap(mCall.x, mCall.y);
  }
  const mIntro = await mpage
    .waitForFunction(() => window.__GS_DEBUG__.salon?.getSnapshot().clientCardOpen === true, null, { timeout: 40000 })
    .then(() => true)
    .catch(() => false);
  check('На мобильном игра запускается, ждёт приглашения и показывает клиента', mSalon && mIdle && mIntro);
  await sleep(350);
  await mpage.screenshot({ path: path.join(OUT, '16-mobile-salon.png') });
  console.log('    📸 16-mobile-salon.png');
  // инструмент на телефоне (zoom ≠ 1, есть сдвиг камеры) должен стоять ровно под пальцем
  const mTool = await (async () => {
    await mpage.keyboard.press('Enter');
    const inCut = await mpage
      .waitForFunction(() => {
        const s = window.__GS_DEBUG__.salon?.getSnapshot();
        return s && s.stage === s.route[0] && s.stage !== 'intro' && !s.modalOpen && !s.clientCardOpen;
      }, null, { timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    if (!inCut) return { inCut };
    await sleep(600);
    const cdp = await mpage.context().newCDPSession(mpage);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 420, y: 190 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 426, y: 186 }] });
    await sleep(350);
    const r = await mpage.evaluate(() => {
      const d = window.__GS_DEBUG__;
      const sc = d.salon;
      const cam = sc.cameras.main;
      const p = sc.input.activePointer;
      p.updateWorldPoint(cam);
      const box = sc.toolBox;
      // экранная позиция инструмента в пикселях буфера (камера с zoom и origin 0.5)
      const screenX = (box.x - cam.midPoint.x) * cam.zoom + cam.width / 2;
      const screenY = (box.y - cam.midPoint.y) * cam.zoom + cam.height / 2;
      return {
        dx: Math.round(screenX - p.position.x),
        dy: Math.round(screenY - p.position.y),
        worldDx: Math.round(box.x - p.worldX),
        worldDy: Math.round(box.y - p.worldY),
        zoom: cam.zoom,
        visible: box.visible,
      };
    });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await mpage.screenshot({ path: path.join(OUT, '16b-mobile-tool.png') });
    console.log('    📸 16b-mobile-tool.png');
    return { inCut, ...r };
  })();
  check(
    'На телефоне инструмент точно под пальцем (учтены zoom и сдвиг камеры)',
    mTool.inCut === true && mTool.visible === true && mTool.zoom > 1.01 && Math.abs(mTool.dx) <= 2 && Math.abs(mTool.dy) <= 2 && mTool.worldDx === 0 && mTool.worldDy === 0,
    JSON.stringify(mTool),
  );
  check('На мобильном нет JS-ошибок', merrors.length === 0, merrors.join('; '));

  // ================= 12. v1.23: английская локализация и переключатель языка =================
  console.log('\n[12] Локализация EN: загрузочный экран, меню, «Как играть», «Звук» и переключатель языка');
  await mctx.close();
  const ectx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
  const epage = await ectx.newPage();
  const eerrors = [];
  epage.on('pageerror', (e) => eerrors.push(e.message));
  epage.on('console', (m) => {
    if (m.type() === 'error') eerrors.push('console: ' + m.text());
  });
  const esleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // клик по мировым координатам (как clickW в основном прогоне)
  const eclick = async (x, y) => {
    const p = await epage.evaluate(
      ([wx, wy]) => {
        const r = document.querySelector('canvas').getBoundingClientRect();
        const v = window.__GS_DEBUG__.viewport.layout;
        return { x: r.left + ((wx - v.left) / v.worldW) * r.width, y: r.top + ((wy - v.top) / v.worldH) * r.height };
      },
      [x, y],
    );
    await epage.mouse.click(p.x, p.y);
  };
  // видимые тексты сцены/модалки: ищем маркеры и кириллицу
  const eTexts = (target) =>
    epage.evaluate((where) => {
      const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      const out = [];
      const walk = (o) => {
        if (!o) return;
        if (typeof o.text === 'string' && o.visible !== false) out.push(o.text);
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      if (where === 'panel') walk(sc.modal?.panel);
      else walk(sc.children);
      return { modal: sc.modal?.name ?? null, texts: out, cyr: out.filter((t) => /[А-Яа-яЁё]/.test(t)) };
    }, target);

  await epage.goto(url.replace('?lang=ru', '?lang=en'), { waitUntil: 'load', timeout: 90000 });
  const enBoot = await epage.evaluate(() => ({
    boot: document.getElementById('boot-screen')?.textContent ?? '',
    htmlLang: document.documentElement.lang,
    title: document.title,
  }));
  await epage.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
  await epage.waitForFunction(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name === 'dailyGift', null, { timeout: 8000 }).catch(() => undefined);
  await esleep(900);
  check(
    'EN: загрузочный экран, заголовок вкладки и атрибут lang — на английском',
    enBoot.boot.includes('Paws & Bows') && enBoot.boot.includes('loading the cosiness') && enBoot.htmlLang === 'en' && enBoot.title === 'Grooming Salon “Paws & Bows”',
    JSON.stringify({ lang: enBoot.htmlLang, title: enBoot.title, boot: enBoot.boot.slice(0, 60) }),
  );
  const enGift = await eTexts('panel');
  check(
    'EN: окно ежедневного подарка переведено, кириллицы на экране нет',
    enGift.modal === 'dailyGift' && enGift.texts.includes('Daily gift') && enGift.texts.some((t) => t.startsWith('Collect 25 coins')) && enGift.cyr.length === 0,
    JSON.stringify({ modal: enGift.modal, cyr: enGift.cyr.slice(0, 3), sample: enGift.texts.slice(0, 4) }),
  );
  await epage.screenshot({ path: path.join(OUT, '17-en-gift.png') });
  console.log('    📸 17-en-gift.png');
  await epage.keyboard.press('Enter');
  await esleep(700);
  const enMenu = await eTexts('scene');
  check(
    'EN: главное меню переведено (Play, How to play, Reset progress, Game Corner), кириллицы нет',
    enMenu.texts.includes('Play') && enMenu.texts.includes('How to play') && enMenu.texts.includes('Reset progress') && enMenu.texts.includes('Game Corner') && enMenu.cyr.length === 0,
    JSON.stringify({ cyr: enMenu.cyr.slice(0, 3), sample: enMenu.texts.slice(0, 8) }),
  );
  await epage.screenshot({ path: path.join(OUT, '17a-en-menu.png') });
  console.log('    📸 17a-en-menu.png');

  // «Как играть» — кнопка под «Играть» в меню
  await eclick(510, 485);
  await esleep(600);
  const enHowto = await eTexts('panel');
  check(
    'EN: окно «How to play» переведено, кириллицы нет',
    enHowto.modal === 'howto' && enHowto.texts.includes('How to play') && enHowto.texts.includes('Got it') && enHowto.texts.includes('A variety of care steps') && enHowto.cyr.length === 0,
    JSON.stringify({ modal: enHowto.modal, cyr: enHowto.cyr.slice(0, 3), sample: enHowto.texts.slice(0, 4) }),
  );
  await epage.screenshot({ path: path.join(OUT, '17b-en-howto.png') });
  console.log('    📸 17b-en-howto.png');
  await epage.keyboard.press('Escape');
  await esleep(500);

  // «Звук» — кнопка в правом верхнем углу меню; в окне новая кнопка языка
  await eclick(1236, 44);
  await esleep(600);
  const enSound = await eTexts('panel');
  check(
    'EN: окно Sound переведено, есть кнопка Language: English, кириллицы нет',
    enSound.modal === 'sound' && enSound.texts.includes('Sound') && enSound.texts.includes('Music') && enSound.texts.includes('Effects') && enSound.texts.includes('Sound on') && enSound.texts.includes('Language: English') && enSound.texts.includes('Done') && enSound.cyr.length === 0,
    JSON.stringify({ modal: enSound.modal, cyr: enSound.cyr.slice(0, 3), sample: enSound.texts.slice(0, 8) }),
  );
  await epage.screenshot({ path: path.join(OUT, '17c-en-sound.png') });
  console.log('    📸 17c-en-sound.png');

  // переключатель языка: клик по «Language: English» → выбор сохраняется, ?lang= убирается, страница перезагружается на русском
  const enNav = epage.waitForNavigation({ waitUntil: 'load', timeout: 60000 }).catch(() => undefined);
  await eclick(640, 490);
  await enNav;
  await epage.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
  await esleep(700);
  const ruAfterSwitch = await epage.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    stored: (() => {
      try {
        return localStorage.getItem('grooming-salon-lang');
      } catch {
        return null;
      }
    })(),
    search: location.search,
  }));
  const ruMenu = await eTexts('scene');
  check(
    'Переключатель языка: выбор сохраняется (localStorage), ?lang= убирается, интерфейс становится русским',
    ruAfterSwitch.lang === 'ru' && ruAfterSwitch.title.includes('Лапки и бантики') && ruAfterSwitch.stored === 'ru' && !/[?&]lang=/.test(ruAfterSwitch.search) && ruMenu.texts.includes('Играть') && ruMenu.texts.includes('Как играть'),
    JSON.stringify({ lang: ruAfterSwitch.lang, stored: ruAfterSwitch.stored, search: ruAfterSwitch.search, title: ruAfterSwitch.title }),
  );
  await epage.screenshot({ path: path.join(OUT, '17d-lang-switch-ru.png') });
  console.log('    📸 17d-lang-switch-ru.png');
  check('EN-прогон и переключение языка — без JS-ошибок', eerrors.length === 0, eerrors.slice(0, 3).join(' | '));
  await ectx.close();

  // ================= Итоги =================
  // закрытие headless-браузера иногда подвисает на софтверном рендере — не ждём вечно
  await Promise.race([browser.close().catch(() => undefined), sleep(5000)]);
  server.closeAllConnections?.();
  server.close();

  console.log('\n================ ИТОГ ================');
  console.log(`Проверок: ${results.length}, успешно: ${results.length - failures}, провалено: ${failures}`);
  process.exit(failures > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('SMOKE TEST CRASH:', e);
  process.exit(1);
});

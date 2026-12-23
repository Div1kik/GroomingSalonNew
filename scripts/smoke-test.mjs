/**
 * Smoke-тест игры «Груминг-салон «Лапки и бантики»».
 *
 * Поднимает локальный статический сервер над dist/ (по пути /GroomingSalonNew/,
 * как на GitHub Pages), открывает игру в headless-Chrome (playwright-core),
 * реальными кликами и перетаскиваниями проходит основной цикл:
 * меню → клиент → стрижка → мытьё → вытирание → сушка в шкафу → результат →
 * магазин → задания → пауза → перезагрузка (проверка сохранения) → мобильный вид.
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
  const url = `http://127.0.0.1:${port}${BASE}`;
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
  const gx = (x) => box.x + (x / 1280) * box.width;
  const gy = (y) => box.y + (y / 720) * box.height;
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

  // ================= 1. Загрузка и меню =================
  console.log('\n[1] Загрузка и главное меню');
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 30000 });
  await sleep(900);
  await refreshBox();
  const muted = await page.evaluate(() => window.__GS_DEBUG__.store.data.muted);
  if (muted) await page.evaluate(() => window.__GS_DEBUG__.store.data.muted && null);
  await shot('01-menu.png');
  const menuOk = await page.evaluate(() => window.__GS_DEBUG__.game.scene.isActive('Menu'));
  check('Меню загружено', menuOk);

  // ================= 2. Вход в игру и интро клиента =================
  console.log('\n[2] Старт игры и карточка клиента');
  await page.mouse.click(gx(640), gy(392));
  const salonReady = await page.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 15000 }).then(() => true).catch(() => false);
  check('Сцена салона запущена', salonReady);
  await refreshBox();
  let s = await waitFor((x) => x.modal === 'intro', 8000);
  check('Появилась карточка нового клиента', s?.modal === 'intro', `modal=${s?.modal}, pet=${s?.petId}`);
  await sleep(350);
  await shot('02-intro-luna.png');

  await page.evaluate(() => window.__GS_DEBUG__.salon.setTimeScale(2.2));
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.modal === null && x.stage === 'cut', 4000);
  check('Стрижка началась после «Начать стрижку»', s?.stage === 'cut' && !s?.modalOpen);

  // ================= 3. Прохождение этапов реальным вводом =================
  console.log('\n[3] Стрижка → мытьё → вытирание → сушка');
  await sleep(500);
  await shot('03-cut.png');

  /** Водим инструментом по питомцу и периодически гладим (сердечко). */
  async function workUntil(pred, timeoutMs = 60000) {
    const until = Date.now() + timeoutMs;
    let last = await snap();
    let shotTaken = false;
    let i = 0;
    while (Date.now() < until) {
      last = await snap();
      if (!last || pred(last)) return last;
      if (last.modalOpen) {
        // модалка (например, выбор сушки или результат) — выходим, её обработает тест
        return last;
      }
      const px = 600 + (i % 3) * 36;
      const py = 350 + (i % 4) * 26;
      await page.mouse.move(gx(px), gy(py));
      await page.mouse.down();
      for (let k = 0; k < 9; k++) {
        const tx = 590 + ((k + i) % 2) * 96;
        const ty = 330 + ((k * 2 + i) % 3) * 52;
        await page.mouse.move(gx(tx), gy(ty), { steps: 3 });
        await sleep(55);
      }
      await page.mouse.up();
      if (!shotTaken && i === 4) {
        shotTaken = true;
        await page.screenshot({ path: path.join(OUT, `stage-${last.stage}.png`) });
        console.log(`    📸 stage-${last.stage}.png`);
      }
      // погладить (сердечко)
      await page.mouse.click(gx(842), gy(336));
      await sleep(120);
      i++;
    }
    return await snap();
  }

  // --- стрижка → мытьё
  s = await workUntil((x) => x.stage === 'wash', 45000);
  check('Стрижка завершена, началось мытьё', s?.stage === 'wash', `stage=${s?.stage}, fur=${s?.fur?.toFixed(2)}, panics=${s?.panics}`);
  await sleep(600);
  await shot('04-wash.png');

  // --- мытьё → вытирание
  s = await workUntil((x) => x.stage === 'towel', 50000);
  check('Мытьё завершено, началось вытирание', s?.stage === 'towel', `stage=${s?.stage}, dirt=${s?.dirt?.toFixed(2)}`);
  await sleep(500);
  await shot('05-towel.png');

  // --- вытирание → выбор сушки
  s = await workUntil((x) => x.modal === 'dryChoice', 45000);
  check('Появился выбор способа сушки', s?.modal === 'dryChoice', `modal=${s?.modal}, wet=${s?.wet?.toFixed(2)}`);
  await sleep(350);
  await shot('06-dry-choice.png');

  // Луна боится фена → выбираем шкаф (основное действие)
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === 'cabinet' && !x.modalOpen, 5000);
  check('Выбран тихий сушильный шкаф', s?.stage === 'cabinet' && s?.drying === 'cabinet');
  await sleep(700);
  await shot('07-cabinet.png');

  // ждём результат
  s = await waitFor((x) => x.modal === 'result', 30000);
  check('Клиент обслужен, показан экран награды', s?.modal === 'result', `stars=${s?.lastReward?.stars}, coins=${s?.lastReward?.coins}`);
  const reward = s?.lastReward;
  check('Награда начислена (монеты/звёзды выросли)', (s?.coins ?? 0) > 60 && (s?.stars ?? 0) >= 1, `coins=${s?.coins}, stars=${s?.stars}`);
  check('Учтён характер (боится фена → шкаф)', reward?.dryMethod === 'cabinet' && reward?.triggerBonus >= 10, `bonus=${reward?.triggerBonus}`);
  await sleep(1300);
  await shot('08-result.png');

  // ================= 4. Второй клиент: обычный фен =================
  console.log('\n[4] Второй клиент (Барсик) — ветка с обычным феном');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.modal === 'intro' && x.petId === 'barsik', 15000);
  check('Второй клиент — Барсик (не любит воду)', s?.modal === 'intro' && s?.petId === 'barsik', `pet=${s?.petId}`);
  check('Счётчик обслуженных за день = 1', s?.servedToday === 1);
  await sleep(300);
  await shot('09-intro-barsik.png');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === 'cut' && !x.modalOpen, 5000);
  check('Стрижка Барсика началась', s?.stage === 'cut');

  s = await workUntil((x) => x.stage === 'wash', 45000);
  check('Барсик: стрижка → мытьё', s?.stage === 'wash', `stage=${s?.stage}`);
  s = await workUntil((x) => x.stage === 'towel', 50000);
  check('Барсик: мытьё → вытирание', s?.stage === 'towel', `stage=${s?.stage}, panics=${s?.panics}`);
  s = await workUntil((x) => x.modal === 'dryChoice', 45000);
  check('Барсик: появился выбор сушки', s?.modal === 'dryChoice');
  // чуть-чуть не хватает опыта до 2 уровня — досыпаем 80 XP, чтобы гарантированно
  // проверить окно повышения уровня (сама награда за Барсика даст остаток)
  await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    d.xp = 80;
    d.level = 1;
  });
  await sleep(300);
  // основной вариант для Барсика (не боится фена) — обычный фен
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.stage === 'dry' && x.drying === 'dryer' && !x.modalOpen, 5000);
  check('Выбран обычный фен', s?.stage === 'dry' && s?.drying === 'dryer', `stage=${s?.stage}, drying=${s?.drying}`);
  await sleep(450);
  await shot('09b-dryer.png');
  s = await workUntil((x) => x.modal === 'result', 45000);
  check('Барсик обслужен феном, показана награда', s?.modal === 'result' && s?.lastReward?.dryMethod === 'dryer', `stars=${s?.lastReward?.stars}, panics=${s?.lastReward?.panics}`);
  await sleep(900);
  await shot('09c-result-barsik.png');
  // после награды возможен экран повышения уровня (опыт 66 + 61 > порог 2 уровня)
  await page.keyboard.press('Enter');
  await sleep(700);
  let mid = await snap();
  let sawLevelUp = mid?.modal === 'levelup';
  if (sawLevelUp) {
    await sleep(400);
    await shot('09d-levelup.png');
    await page.keyboard.press('Enter');
  }
  s = await waitFor((x) => x.modal === 'intro' && x.petId === 'mia', 15000);
  if (!sawLevelUp && s?.level >= 2) {
    // окно уровня могло появиться и закрыться, пока мы снимали состояние — проверим по опыту
    sawLevelUp = true;
  }
  check('Повышение уровня (2 ур.) показано или достигнуто', sawLevelUp || (s?.level ?? 0) >= 2, `level=${s?.level}, xp=${s?.xp}`);
  if (!sawLevelUp && s?.modal !== 'intro') {
    await page.keyboard.press('Enter');
    s = await waitFor((x) => x.modal === 'intro' && x.petId === 'mia', 15000);
  }
  check('Третий клиент — Мия (нетерпеливая)', s?.modal === 'intro' && s?.petId === 'mia', `pet=${s?.petId}, modal=${s?.modal}`);
  check('Счётчик обслуженных за день = 2', s?.servedToday === 2);
  await sleep(250);
  await page.keyboard.press('Enter');
  await waitFor((x) => x.stage === 'cut' && !x.modalOpen, 5000);
  await sleep(400);

  // ================= 5. Магазин улучшений =================
  console.log('\n[5] Магазин, задания, пауза');
  await page.mouse.click(gx(968), gy(34));
  s = await waitFor((x) => x.modal === 'shop', 3000);
  check('Магазин улучшений открылся', s?.modal === 'shop');
  await sleep(350);
  await shot('10-shop.png');
  const coinsBefore = s?.coins ?? 0;
  // первая карточка (Умная машинка, 80 монет): кнопка покупки
  await page.mouse.click(gx(546), gy(187));
  await sleep(450);
  const bought = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { clipper: d.upgrades.clipper, coins: d.coins };
  });
  check('Апгрейд «Умная машинка» куплен', bought.clipper === 1 && bought.coins === coinsBefore - 80, `clipper=${bought.clipper}, coins ${coinsBefore}→${bought.coins}`);
  await sleep(300);
  await shot('11-shop-bought.png');
  await page.keyboard.press('Escape');
  await sleep(350);

  await page.mouse.click(gx(812), gy(34));
  s = await waitFor((x) => x.modal === 'quests', 3000);
  check('Окно заданий и целей открылось', s?.modal === 'quests');
  await sleep(350);
  await shot('12-quests.png');
  await page.keyboard.press('Escape');
  await sleep(350);

  await page.mouse.click(gx(1226), gy(34));
  s = await waitFor((x) => x.modal === 'pause', 3000);
  check('Пауза открылась', s?.modal === 'pause');
  await sleep(300);
  await shot('13-pause.png');
  await page.keyboard.press('Escape');
  await sleep(350);

  // ================= 6. Сохранение прогресса =================
  console.log('\n[6] Сохранение прогресса (перезагрузка страницы)');
  await page.mouse.click(gx(1226), gy(34));
  const pauseAgain = await waitFor((x) => x.modal === 'pause', 3000);
  check('Пауза открывается повторно', pauseAgain?.modal === 'pause', `modal=${pauseAgain?.modal}`);
  await sleep(250);
  await page.mouse.click(gx(640), gy(428));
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
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('grooming-salon-save-v1') || 'null'));
  check('Сейв записан в localStorage', !!saved && saved.coins === bought.coins && saved.upgrades?.clipper === 1, `coins=${saved?.coins}, clipper=${saved?.upgrades?.clipper}`);
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 30000 });
  await sleep(800);
  const afterReload = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { coins: d.coins, clipper: d.upgrades.clipper, stars: d.stars, xp: d.xp, level: d.level, served: d.servedToday, day: d.day };
  });
  check('Прогресс восстановлен после перезагрузки', afterReload.coins === bought.coins && afterReload.clipper === 1 && afterReload.stars >= 1 && afterReload.xp > 0, JSON.stringify(afterReload));
  await refreshBox();
  await shot('14-menu-after-reload.png');

  // ================= 6b. Итоги дня и переход на новый день =================
  console.log('\n[6b] Итоги дня и новый день');
  await page.mouse.click(gx(640), gy(392));
  await page.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 15000 });
  await refreshBox();
  s = await waitFor((x) => x.modal === 'intro', 15000);
  check('Повторный вход в салон (день 1)', s?.modal === 'intro' && s?.day === 1, `day=${s?.day}, modal=${s?.modal}`);
  await sleep(250);
  await page.keyboard.press('Enter');
  await waitFor((x) => x.stage === 'cut' && !x.modalOpen, 5000);
  await sleep(300);
  await page.evaluate(() => window.__GS_DEBUG__.salon.endDay());
  s = await waitFor((x) => x.modal === 'summary', 4000);
  check('Итоги дня открылись', s?.modal === 'summary');
  await sleep(500);
  await shot('14b-day-summary.png');
  await page.keyboard.press('Enter');
  s = await waitFor((x) => x.day === 2 && x.modal === 'intro', 15000);
  check('Начался день 2 с новым клиентом', s?.day === 2 && s?.modal === 'intro' && (s?.clock ?? 0) >= 600 && (s?.clock ?? 0) < 660, `day=${s?.day}, clock=${Math.round(s?.clock ?? 0)}, modal=${s?.modal}`);
  const day2 = await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    return { questsDay: d.questsDay, served: d.servedToday, quests: d.quests.length, day: d.day };
  });
  check('Задания дня обновлены на день 2', day2.questsDay === 2 && day2.served === 0 && day2.quests === 3, JSON.stringify(day2));

  // ================= 7. Мобильный ландшафт (touch) =================
  console.log('\n[7] Мобильный вид (844×390, touch)');
  const gameErrors = await page.evaluate(() => window.__GS_DEBUG__.errors);
  check('Нет ошибок страницы (desktop)', errors.length === 0, errors.slice(0, 3).join(' | '));
  check('Нет внутренних ошибок игры', gameErrors.length === 0, gameErrors.slice(0, 3).join(' | '));
  // освобождаем CPU перед мобильным прогоном (в headless рендер софтверный)
  await page.close();
  await context.close();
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
  await sleep(900);
  await mpage.screenshot({ path: path.join(OUT, '15-mobile-menu.png') });
  console.log('    📸 15-mobile-menu.png');
  const mobileLayout = await mpage.evaluate(() => {
    const c = document.querySelector('canvas');
    const r = c.getBoundingClientRect();
    return {
      fitsW: r.left >= -1 && r.right <= window.innerWidth + 1,
      fitsH: r.top >= -1 && r.bottom <= window.innerHeight + 1,
      ratio: Math.abs(r.width / r.height - 1280 / 720) < 0.02,
      scrollX: document.documentElement.scrollWidth <= window.innerWidth + 1,
    };
  });
  check('Канвас вписан в мобильный экран без искажений', mobileLayout.fitsW && mobileLayout.fitsH && mobileLayout.ratio && mobileLayout.scrollX, JSON.stringify(mobileLayout));
  // тап по «Играть» на мобильном
  const mbox = await mpage.evaluate(() => {
    const r = document.querySelector('canvas').getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });
  await mpage.touchscreen.tap(mbox.x + (640 / 1280) * mbox.width, mbox.y + (392 / 720) * mbox.height);
  const mSalon = await mpage.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 30000 }).then(() => true).catch(() => false);
  const mIntro = await mpage
    .waitForFunction(() => window.__GS_DEBUG__.salon?.getSnapshot().modal === 'intro', null, { timeout: 40000 })
    .then(() => true)
    .catch(() => false);
  check('На мобильном игра запускается и показывает клиента', mSalon && mIntro);
  await sleep(350);
  await mpage.screenshot({ path: path.join(OUT, '16-mobile-salon.png') });
  console.log('    📸 16-mobile-salon.png');
  check('На мобильном нет JS-ошибок', merrors.length === 0, merrors.join('; '));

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

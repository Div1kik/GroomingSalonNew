// Диагностика «как играется» (v1.31.0): скорость старта, FPS в ключевых экранах, отклик хаба,
// мобильный режим с троттлингом CPU. Запуск: node scripts/_probe-review.mjs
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
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let u = decodeURIComponent((req.url || '/').split('?')[0]);
      if (!u.startsWith(BASE)) { res.writeHead(404); res.end(); return; }
      u = u.slice(BASE.length);
      if (u === '' || u.endsWith('/')) u += 'index.html';
      const f = path.join(DIST, u);
      if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}
function findChrome() {
  for (const c of [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']) if (c && fs.existsSync(c)) return c;
  throw new Error('no chrome');
}

const INIT = () => {
  const p = (window.__probe = { longtasks: [], gaps: [], frames: 0, t0: performance.now() });
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) p.longtasks.push({ at: Math.round(e.startTime), dur: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] });
  } catch {}
  let last = performance.now();
  const tick = (t) => {
    p.frames++;
    const gap = t - last;
    if (gap > 50) p.gaps.push({ at: Math.round(t), gap: Math.round(gap) });
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__fpsReset = () => { p.frames = 0; p.t0 = performance.now(); };
  window.__fpsGet = () => { const sec = (performance.now() - p.t0) / 1000; const f = p.frames; p.frames = 0; p.t0 = performance.now(); return { fps: +(f / Math.max(0.001, sec)).toFixed(1), frames: f, sec: +sec.toFixed(2) }; };
};

// простая реализация без перегрузок: два прогона
async function review(label, opts) {
  const { width, height, dpr = 1, mobile = false, cpu = 1, swiftshader = true } = opts;
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (swiftshader) args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  else args.push('--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization');
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: mobile, isMobile: mobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.addInitScript(INIT);
  if (cpu > 1) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  }
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}${BASE}?lang=ru`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
  const tReady = Date.now() - t0;
  const css = async (wx, wy) =>
    page.evaluate(([x, y]) => {
      const v = window.__GS_DEBUG__.viewport.layout;
      const c = document.querySelector('canvas').getBoundingClientRect();
      return { x: c.left + ((x - v.left) / v.worldW) * c.width, y: c.top + ((y - v.top) / v.worldH) * c.height };
    }, [wx, wy]);
  const clickW = async (wx, wy) => { const p = await css(wx, wy); await page.mouse.click(p.x, p.y); };
  const fps = async (ms) => { await page.evaluate(() => window.__fpsReset()); await sleep(ms); return page.evaluate(() => window.__fpsGet()); };
  const stats = () => page.evaluate(() => ({ textures: Object.keys(window.__GS_DEBUG__.game.textures.list).length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, errors: window.__GS_DEBUG__.errors.slice() }));
  const shot = async (n) => { await page.screenshot({ path: path.join(OUT, n) }); console.log(`    📸 ${n}`); };

  const gl = await page.evaluate(() => {
    try {
      const c = document.createElement('canvas');
      const g = c.getContext('webgl');
      const e = g && g.getExtension('WEBGL_debug_renderer_info');
      return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a';
    } catch { return 'err'; }
  });
  console.log(`\n======= ${label} =======`);
  console.log(`WebGL renderer: ${gl}`);
  console.log(`старт до меню: ${tReady} мс; ` + JSON.stringify(await stats()));
  await sleep(750);
  const giftModal = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  if (giftModal) { await page.keyboard.press('Enter'); await sleep(550); }
  console.log(`окно при входе: ${giftModal}; FPS меню:`, JSON.stringify(await fps(2000)));

  // хаб
  const hubY = l => l; // placeholder
  const isCompact = await page.evaluate(() => window.__GS_DEBUG__.viewport.layout.compact);
  const hubBtn = isCompact ? [818, 566] : [774, 566];
  const th0 = Date.now();
  await clickW(hubBtn[0], hubBtn[1]);
  await page.waitForFunction(() => window.__GS_DEBUG__.hub != null, null, { timeout: 5000 });
  const hubOpen = Date.now() - th0;
  const tabMs = await page.evaluate(() => {
    const h = window.__GS_DEBUG__.hub;
    const out = {};
    for (const t of ['achievements', 'guests', 'network', 'ratings']) {
      const s = performance.now();
      h.setTab(t);
      out[t] = +(performance.now() - s).toFixed(1);
    }
    return out;
  });
  console.log(`хаб: открытие ${hubOpen} мс; перерисовка вкладок, мс:`, JSON.stringify(tabMs));
  await page.evaluate(() => window.__GS_DEBUG__.hub.setTab('achievements'));
  await sleep(350);
  await shot(`review-${label.replace(/[^a-z0-9]+/gi, '-')}-hub-ach.png`);
  console.log('FPS хаб (1.5 с):', JSON.stringify(await fps(1500)), JSON.stringify(await stats()));
  await page.keyboard.press('Escape');
  await sleep(450);

  // в салон
  const playBtn = isCompact ? [640, 384] : [640, 392];
  const tp0 = Date.now();
  await clickW(playBtn[0], playBtn[1]);
  await page.waitForFunction(() => window.__GS_DEBUG__.salon && window.__GS_DEBUG__.salon.getSnapshot().scene === 'salon', null, { timeout: 30000 });
  const tSalon = Date.now() - tp0;
  await page.waitForFunction(() => { const s = window.__GS_DEBUG__.salon?.getSnapshot(); return s && (s.idle || s.modalOpen); }, null, { timeout: 15000 });
  await sleep(600);
  const snap1 = await page.evaluate(() => { const s = window.__GS_DEBUG__.salon.getSnapshot(); return { idle: s.idle, modal: s.modal, stage: s.stage, day: s.day }; });
  console.log(`«Играть» → салон: ${tSalon} мс; состояние:`, JSON.stringify(snap1), JSON.stringify(await stats()));
  console.log('FPS свободная минутка (2 с):', JSON.stringify(await fps(2000)));
  await shot(`review-${label.replace(/[^a-z0-9]+/gi, '-')}-idle.png`);

  // мини-игры: для замера открываем игровой уголок принудительно (на свежем сейве он ещё закрыт)
  const gamesAllowed = await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    st.data.unlocks.games = true;
    return st.isUnlocked('games');
  });
  console.log('игровой уголок открыт:', gamesAllowed);
  if (gamesAllowed) {
    const tg0 = Date.now();
    await page.evaluate(() => window.__GS_DEBUG__.salon.openMinigames());
    await page.waitForFunction(() => window.__GS_DEBUG__.games != null, null, { timeout: 15000 });
    const tGames = Date.now() - tg0;
    await sleep(400);
    console.log(`открытие «Игрового уголка»: ${tGames} мс; FPS лобби (1.5 с):`, JSON.stringify(await fps(1500)), JSON.stringify(await stats()));
    const tm0 = Date.now();
    await page.evaluate(() => window.__GS_DEBUG__.games.startGame('match3'));
    await sleep(500);
    console.log(`старт «Трёх в ряд»: ${Date.now() - tm0} мс (вместе с 0.5 с ожидания); FPS партии (2 с):`, JSON.stringify(await fps(2000)), JSON.stringify(await stats()));
    await shot(`review-${label.replace(/[^a-z0-9]+/gi, '-')}-match3.png`);
    await page.keyboard.press('Escape');
    await sleep(500);
  }

  // первый гость
  await page.evaluate(() => { const s = window.__GS_DEBUG__.salon; return s && s.getSnapshot().idle; });
  if (await page.evaluate(() => window.__GS_DEBUG__.salon.getSnapshot().idle)) {
    const tc0 = Date.now();
    await clickW(825, 612);
    await page.waitForFunction(() => window.__GS_DEBUG__.salon.getSnapshot().clientCardOpen === true, null, { timeout: 10000 });
    const tCard = Date.now() - tc0;
    await sleep(450);
    console.log(`«Позвать гостя» → карточка: ${tCard} мс; FPS с карточкой (1.5 с):`, JSON.stringify(await fps(1500)));
    await shot(`review-${label.replace(/[^a-z0-9]+/gi, '-')}-intro.png`);
  }

  const p = await page.evaluate(() => ({ longtasks: window.__probe.longtasks, gaps: window.__probe.gaps.slice(0, 20) }));
  console.log(`долгих задач (>50мс) за сессию: ${p.longtasks.length}; суммарно ${p.longtasks.reduce((a, b) => a + b.dur, 0)} мс; первые:`, JSON.stringify(p.longtasks.slice(0, 6)));
  console.log(`разрывы кадров >50мс:`, JSON.stringify(p.gaps));
  console.log(`ошибки страницы:`, JSON.stringify(errors), 'ошибки игры:', JSON.stringify((await stats()).errors));
  await context.close();
  await browser.close();
}

const { server, port } = await startServer();
globalThis.server = { port };
try {
  const gpu = process.env.GPU === '1';
  const only = process.env.ONLY || '';
  const cpu = Number(process.env.CPU || 4);
  if (only !== 'mobile') await review(`desktop-1280x720-${gpu ? 'gpu' : 'sw'}`, { width: 1280, height: 720, swiftshader: !gpu });
  if (only !== 'desktop') await review(`mobile-844x390-cpu${cpu}x-${gpu ? 'gpu' : 'sw'}`, { width: 844, height: 390, dpr: 2, mobile: true, cpu, swiftshader: !gpu });
} catch (e) {
  console.error('PROBE ERROR', e);
  process.exit(1);
} finally {
  server.close();
}

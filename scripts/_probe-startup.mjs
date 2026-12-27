// Временный диагностический скрипт: фризы на старте (long tasks, разрывы кадров), тайминги, синтез звука.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const BASE = '/GroomingSalonNew/';
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      if (!urlPath.startsWith(BASE)) { res.writeHead(404); res.end(); return; }
      urlPath = urlPath.slice(BASE.length);
      if (urlPath === '' || urlPath.endsWith('/')) urlPath += 'index.html';
      const filePath = path.join(DIST, urlPath);
      if (!filePath.startsWith(DIST) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

function findChrome() {
  const candidates = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('no chrome');
}

const INIT = () => {
  const p = (window.__probe = { longtasks: [], gaps: [], marks: {} });
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) p.longtasks.push({ start: Math.round(e.startTime), dur: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] });
  } catch {}
  let last = performance.now();
  let maxGap = 0;
  const tick = (t) => {
    const gap = t - last;
    if (gap > 40) p.gaps.push({ at: Math.round(t), gap: Math.round(gap) });
    if (gap > maxGap) maxGap = gap;
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

async function run(browser, url, opts) {
  const { label, width, height, dpr = 1, mobile = false, cpu = 1 } = opts;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: mobile, isMobile: mobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.addInitScript(INIT);
  let cdp = null;
  if (cpu > 1) { cdp = await context.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu }); }
  const t0 = Date.now();
  await page.goto(url, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
  const tReady = Date.now() - t0;
  const atReady = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.game;
    const tex = g.textures.list;
    const keys = Object.keys(tex);
    return { textures: keys.length, nav: Math.round(performance.now()), bootVisible: !!document.getElementById('boot-screen'), marks: window.__probe.marks };
  });
  await sleep(5000);
  await page.evaluate(() => { window.__probe.clickNav = Math.round(performance.now()); });
  const after5 = await page.evaluate(() => {
    const p = window.__probe;
    const g = window.__GS_DEBUG__.game;
    return { textures: Object.keys(g.textures.list).length, longtasks: p.longtasks.slice(), gaps: p.gaps.slice(), audio: window.__GS_DEBUG__.audio.debugState(), mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
  });
  // клик «Играть» (мир 640,392) — первый жест: разблокирует звук и стартует синтез
  const modalName = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  await page.evaluate(() => { window.__probe.gestureNav = Math.round(performance.now()); });
  if (modalName) {
    await page.keyboard.press('Enter');
    await sleep(800);
  }
  await page.evaluate(() => { window.__probe.playNav = Math.round(performance.now()); });
  console.log(`окно при входе в меню: ${modalName}`);
  const css = await page.evaluate(() => {
    const v = window.__GS_DEBUG__.viewport.layout; const c = document.querySelector('canvas').getBoundingClientRect();
    return { x: c.left + ((640 - v.left) / v.worldW) * c.width, y: c.top + ((392 - v.top) / v.worldH) * c.height };
  });
  await page.mouse.click(css.x, css.y);
  const tClick = Date.now();
  await page.waitForFunction(() => { const s = window.__GS_DEBUG__.salon; return !!s && !!s.getSnapshot; }, null, { timeout: 30000 });
  const tSalon = Date.now() - tClick;
  // ждём «свободную минутку» (старт дня) или модалку
  await sleep(4500);
  const afterSalon = await page.evaluate(() => {
    const p = window.__probe;
    const s = window.__GS_DEBUG__.salon; const snap = s ? s.getSnapshot() : null;
    const g = window.__GS_DEBUG__.game;
    return { nav: Math.round(performance.now()), snap: snap ? { modal: snap.modal, day: snap.day, stage: snap.stage, pet: snap.petId } : null, textures: Object.keys(g.textures.list).length, longtasks: p.longtasks.slice(), gaps: p.gaps.slice(), audio: window.__GS_DEBUG__.audio.debugState(), mem: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, errors: window.__GS_DEBUG__.errors };
  });
  console.log(`\n=== ${label} ===`);
  console.log(`ready: ${tReady} ms (nav ${atReady.nav} ms), текстуры к меню: ${atReady.textures}, boot-screen на месте: ${atReady.bootVisible}`);
  console.log(`после 5 с в меню: текстур ${after5.textures}, heap ${after5.mem} МБ, звук:`, JSON.stringify(after5.audio));
  console.log(`долгие задачи до меню:`, JSON.stringify(after5.longtasks.filter((t) => t.start < atReady.nav)));
  console.log(`долгие задачи в меню (после готовности):`, JSON.stringify(after5.longtasks.filter((t) => t.start >= atReady.nav)));
  console.log(`разрывы кадров (>40мс) за весь заход:`, JSON.stringify(after5.gaps.slice(0, 40)));
  console.log(`клик «Играть» → сцена салона: ${tSalon} ms; снимок через 4.5 с:`, JSON.stringify(afterSalon.snap), `текстур ${afterSalon.textures}, heap ${afterSalon.mem} МБ`);
  console.log(`звук после входа:`, JSON.stringify(afterSalon.audio));
  const marks = await page.evaluate(() => ({ gestureNav: window.__probe.gestureNav, playNav: window.__probe.playNav }));
  console.log(`долгие задачи после жеста (nav>=${marks.gestureNav}):`, JSON.stringify(afterSalon.longtasks.filter((t) => t.start >= marks.gestureNav)));
  console.log(`долгие задачи после «Играть» (nav>=${marks.playNav}):`, JSON.stringify(afterSalon.longtasks.filter((t) => t.start >= marks.playNav)));
  console.log(`разрывы кадров после жеста:`, JSON.stringify(afterSalon.gaps.filter((g) => g.at >= marks.gestureNav)));
  console.log(`все разрывы кадров (>40мс):`, JSON.stringify(afterSalon.gaps.slice(0, 60)));
  console.log(`ошибки:`, JSON.stringify(errors.concat(afterSalon.errors || [])));
  await context.close();
}

const { server, port } = await startServer();
const url = `http://127.0.0.1:${port}${BASE}`;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  await run(browser, url, { label: 'desktop 1280x720', width: 1280, height: 720 });
  await run(browser, url, { label: 'mobile 844x390 dpr2 CPU x4', width: 844, height: 390, dpr: 2, mobile: true, cpu: 4 });
} finally {
  await browser.close();
  server.close();
}

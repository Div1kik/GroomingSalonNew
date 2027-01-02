// Профилирование быстродействия (v1.34): где уходит время главного потока в меню, салоне и во время работы.
// Запуск: node scripts/_probe-perf.mjs        (GPU=1 — аппаратный WebGL, CPU=4 — троттлинг CPU, ONLY=mobile|desktop)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, process.env.DIST_DIR || 'dist');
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
  const p = (window.__perf = { frames: 0, t0: performance.now(), longtasks: [] });
  try {
    new PerformanceObserver((l) => { for (const e of l.getEntries()) p.longtasks.push({ at: Math.round(e.startTime), dur: Math.round(e.duration) }); }).observe({ entryTypes: ['longtask'] });
  } catch {}
  const tick = () => { p.frames++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.__fpsReset = () => { p.frames = 0; p.t0 = performance.now(); };
  window.__fpsGet = () => { const sec = (performance.now() - p.t0) / 1000; const f = p.frames; p.frames = 0; p.t0 = performance.now(); return { fps: +(f / Math.max(0.001, sec)).toFixed(1), frames: f }; };
};

function summarizeProfile(profile, nodes) {
  // self time по функции (hitCount — число сэмплов, интервал 200 мкс)
  const byId = new Map();
  for (const n of nodes) byId.set(n.id, n);
  const self = new Map();
  for (const id of profile.samples || []) {
    const n = byId.get(id);
    if (!n) continue;
    const cf = n.callFrame;
    const key = `${cf.functionName || '(anon)'} @ ${String(cf.url || '').split('/').pop()?.split('?')[0] || 'native'}:${cf.lineNumber + 1}`;
    self.set(key, (self.get(key) || 0) + 1);
  }
  const total = [...self.values()].reduce((a, b) => a + b, 0) || 1;
  return [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${((v / total) * 100).toFixed(1)}%  ${k}`);
}

async function run(label, opts) {
  const { width, height, dpr = 1, mobile = false, cpu = 1, swiftshader = false } = opts;
  const args = ['--autoplay-policy=no-user-gesture-required'];
  if (swiftshader) args.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  else args.push('--use-gl=angle', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization');
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args });
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, hasTouch: mobile, isMobile: mobile });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e.message)));
  await page.addInitScript(INIT);
  const cdp = await context.newCDPSession(page);
  if (cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });

  const css = async (wx, wy) =>
    page.evaluate(([x, y]) => {
      const v = window.__GS_DEBUG__.viewport.layout;
      const c = document.querySelector('canvas').getBoundingClientRect();
      return { x: c.left + ((x - v.left) / v.worldW) * c.width, y: c.top + ((y - v.top) / v.worldH) * c.height };
    }, [wx, wy]);
  const clickW = async (wx, wy) => { const p = await css(wx, wy); await page.mouse.click(p.x, p.y); };
  const fps = async (ms) => { await page.evaluate(() => window.__fpsReset()); await sleep(ms); return page.evaluate(() => window.__fpsGet()); };

  console.log(`\n======= ${label} =======`);
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}${BASE}?lang=ru`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 120000 });
  console.log(`старт до меню: ${Date.now() - t0} мс`);
  // A0: первые секунды после готовности меню (фоновая догрузка текстур, синтез звука, окна)
  await cdp.send('Profiler.start');
  const fpsBoot = await fps(3000);
  let { profile: bootProfile } = await cdp.send('Profiler.stop');
  console.log(`меню сразу после старта FPS: ${JSON.stringify(fpsBoot)}`);
  console.log('старт, топ функций:\n  ' + summarizeProfile(bootProfile, bootProfile.nodes).join('\n  '));
  await sleep(600);
  const gift = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  if (gift) { await page.keyboard.press('Enter'); await sleep(700); }
  const info = await page.evaluate(() => {
    const g = window.__GS_DEBUG__.game;
    const l = window.__GS_DEBUG__.viewport.layout;
    return { canvas: `${g.canvas.width}×${g.canvas.height}`, zoom: +l.zoom.toFixed(3), dpr: l.dpr, textures: Object.keys(g.textures.list).length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
  });
  console.log('окружение:', JSON.stringify(info));
  const sceneCounts = (sceneKey) =>
    page.evaluate((key) => {
      const sc = window.__GS_DEBUG__.game.scene.getScene(key);
      if (!sc || !sc.sys.isActive()) return null;
      const out = {};
      let total = 0;
      const walk = (o) => {
        if (!o) return;
        const t = o.type || '?';
        out[t] = (out[t] || 0) + 1;
        total++;
        if (Array.isArray(o.list)) o.list.forEach(walk);
      };
      sc.children.list.forEach(walk);
      return { total, out };
    }, sceneKey);
  console.log('объекты меню:', JSON.stringify(await sceneCounts('Menu')));

  // --- A: меню ---
  await cdp.send('Profiler.start');
  const fpsMenu = await fps(2500);
  let { profile } = await cdp.send('Profiler.stop');
  console.log(`меню FPS (после загрузки): ${JSON.stringify(fpsMenu)}`);
  console.log('меню, топ функций:\n  ' + summarizeProfile(profile, profile.nodes).join('\n  '));

  // --- B: вход в салон ---
  const isCompact = await page.evaluate(() => window.__GS_DEBUG__.viewport.layout.compact);
  const tp0 = Date.now();
  await clickW(isCompact ? 640 : 640, isCompact ? 384 : 392);
  await page.waitForFunction(() => window.__GS_DEBUG__.salon && window.__GS_DEBUG__.salon.getSnapshot().scene === 'salon', null, { timeout: 60000 });
  const tSalon = Date.now() - tp0;
  await page.waitForFunction(() => { const s = window.__GS_DEBUG__.salon?.getSnapshot(); return s && (s.idle || s.modalOpen); }, null, { timeout: 30000 });
  console.log(`вход в салон: ${tSalon} мс`);

  // --- C: свободная минутка (питомец на сцене, idle) ---
  await sleep(600);
  console.log('объекты салона:', JSON.stringify(await sceneCounts('Salon')));
  console.log(
    'Graphics салона (по числу команд):',
    JSON.stringify(
      await page.evaluate(() => {
        const sc = window.__GS_DEBUG__.game.scene.getScene('Salon');
        const out = [];
        const textsOf = (cont) => {
          const acc = [];
          const t = (o) => {
            if (!o) return;
            if (typeof o.text === 'string' && o.text) acc.push(o.text.slice(0, 18));
            if (Array.isArray(o.list)) o.list.forEach(t);
          };
          t(cont);
          return acc.slice(0, 4);
        };
        const walk = (o, path) => {
          if (!o) return;
          if (o.type === 'Graphics') {
            const pc = o.parentContainer;
            out.push({
              cmds: o.commandBuffer?.length ?? 0,
              p: path,
              txt: pc ? textsOf(pc) : [],
              pc: pc ? { x: Math.round(pc.x), y: Math.round(pc.y), kids: pc.list.length, types: pc.list.map((k) => k.type).join(',') } : null,
              rootIdx: pc ? sc.children.list.indexOf(pc) : sc.children.list.indexOf(o),
            });
          }
          if (Array.isArray(o.list)) o.list.forEach((c) => walk(c, path + '>' + (o.type || '?')));
        };
        sc.children.list.forEach((o) => walk(o, ''));
        return out.sort((a, b) => b.cmds - a.cmds).slice(0, 16);
      }),
    ),
  );
  await cdp.send('Profiler.start');
  const fpsIdle = await fps(2500);
  ({ profile } = await cdp.send('Profiler.stop'));
  console.log(`свободная минутка FPS: ${JSON.stringify(fpsIdle)}`);
  console.log('idle, топ функций:\n  ' + summarizeProfile(profile, profile.nodes).join('\n  '));

  // --- D: визит клиента и работа инструментом ---
  await clickW(825, 612);
  await page.waitForFunction(() => window.__GS_DEBUG__.salon.getSnapshot().clientCardOpen === true, null, { timeout: 20000 }).catch(() => undefined);
  await sleep(500);
  // скип обучения/карточки: жмём основную кнопку Enter (Начать уход)
  await page.keyboard.press('Enter');
  await sleep(900);
  const stageBefore = await page.evaluate(() => window.__GS_DEBUG__.salon.getSnapshot().stage);
  await cdp.send('Profiler.start');
  // водим пальцем/курсором по рабочей зоне ~3 с
  const a = await css(560, 360);
  const b = await css(720, 430);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  const tw0 = Date.now();
  let k = 0;
  while (Date.now() - tw0 < 3200) {
    const t = (k % 40) / 40;
    const x = a.x + (b.x - a.x) * Math.sin(t * Math.PI * 2);
    const y = a.y + (b.y - a.y) * (0.5 - 0.5 * Math.cos(t * Math.PI * 2));
    await page.mouse.move(x, y);
    k++;
    await sleep(16);
  }
  await page.mouse.up();
  ({ profile } = await cdp.send('Profiler.stop'));
  const during = await page.evaluate(() => ({ stage: window.__GS_DEBUG__.salon.getSnapshot().stage, fps: +window.__GS_DEBUG__.game.loop.actualFps.toFixed(1), longtasks: window.__perf.longtasks.length }));
  console.log(`работа инструментом: стадия ${stageBefore} → ${during.stage}, ${k} движений, actualFps ${during.fps}`);
  console.log('работа, топ функций:\n  ' + summarizeProfile(profile, profile.nodes).join('\n  '));

  // --- E: плавность в работе (кадры) ---
  const fpsWork = await fps(1500);
  console.log(`FPS под нагрузкой после работы: ${JSON.stringify(fpsWork)}`);
  const lt = await page.evaluate(() => ({ n: window.__perf.longtasks.length, sum: window.__perf.longtasks.reduce((s, x) => s + x.dur, 0), top: window.__perf.longtasks.sort((x, y) => y.dur - x.dur).slice(0, 5) }));
  console.log(`долгие задачи (>50 мс): ${lt.n}, суммарно ${lt.sum} мс, крупнейшие: ${JSON.stringify(lt.top)}`);
  console.log('ошибки страницы:', JSON.stringify(errors), 'ошибки игры:', JSON.stringify(await page.evaluate(() => window.__GS_DEBUG__.errors.slice())));
  await context.close();
  await browser.close();
}

const { server, port } = await startServer();
globalThis.server = { port };
try {
  const gpu = process.env.GPU === '1';
  const only = process.env.ONLY || '';
  const cpu = Number(process.env.CPU || 4);
  if (only !== 'mobile') await run(`desktop-${gpu ? 'gpu' : 'sw'}`, { width: 1280, height: 720, swiftshader: !gpu });
  if (only !== 'desktop') await run(`mobile-844x390-cpu${cpu}x-${gpu ? 'gpu' : 'sw'}`, { width: 844, height: 390, dpr: 2, mobile: true, cpu, swiftshader: !gpu });
} catch (e) {
  console.error('PROBE ERROR', e);
  process.exit(1);
} finally {
  server.close();
}

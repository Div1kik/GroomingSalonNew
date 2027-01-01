// Диагностика вкладки «Мои филиалы» (v1.33.0): отклик открытия карты, FPS с ambient-анимациями,
// скриншоты карты (пустая сеть / открытые районы / скины / VIP-заказ), ошибки страницы.
// Запуск: node scripts/_probe-branches.mjs   (GPU=1 — аппаратный WebGL, ONLY+CPU — как в _probe-review)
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
  const p = (window.__probe = { frames: 0, t0: performance.now() });
  const tick = () => { p.frames++; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.__fpsReset = () => { p.frames = 0; p.t0 = performance.now(); };
  window.__fpsGet = () => { const sec = (performance.now() - p.t0) / 1000; const f = p.frames; p.frames = 0; p.t0 = performance.now(); return { fps: +(f / Math.max(0.001, sec)).toFixed(1), frames: f }; };
};

async function run(label, opts) {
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
  const tag = label.replace(/[^a-z0-9]+/gi, '-');
  const shot = async (n) => { await page.screenshot({ path: path.join(OUT, `branches-${tag}-${n}.png`) }); console.log(`    📸 branches-${tag}-${n}.png`); };
  const fps = async (ms) => { await page.evaluate(() => window.__fpsReset()); await sleep(ms); return page.evaluate(() => window.__fpsGet()); };
  const css = async (wx, wy) =>
    page.evaluate(([x, y]) => {
      const v = window.__GS_DEBUG__.viewport.layout;
      const c = document.querySelector('canvas').getBoundingClientRect();
      return { x: c.left + ((x - v.left) / v.worldW) * c.width, y: c.top + ((y - v.top) / v.worldH) * c.height };
    }, [wx, wy]);
  const clickW = async (wx, wy) => { const p = await css(wx, wy); await page.mouse.click(p.x, p.y); };
  const hubTexts = () =>
    page.evaluate(() => {
      const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      const out = [];
      const walk = (o) => { if (!o) return; if (typeof o.text === 'string') out.push(o.text); if (Array.isArray(o.list)) o.list.forEach(walk); };
      walk(sc.modal.panel);
      return out.join(' | ');
    });
  const findText = (pfx) =>
    page.evaluate((prefix) => {
      const sc = window.__GS_DEBUG__.game.scene.getScenes(true)[0];
      let found = null;
      const walk = (o, ax, ay) => {
        if (!o || found) return;
        const x = ax + (o.x || 0); const y = ay + (o.y || 0);
        if (typeof o.text === 'string' && o.text.startsWith(prefix)) { found = { x, y }; return; }
        if (Array.isArray(o.list)) o.list.forEach((c) => walk(c, x, y));
      };
      walk(sc.modal.panel, 0, 0);
      return found;
    }, pfx);

  console.log(`\n======= ${label} =======`);
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:${port}${BASE}?lang=ru`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
  console.log(`старт до меню: ${Date.now() - t0} мс`);
  await sleep(750);
  const giftModal = await page.evaluate(() => window.__GS_DEBUG__.game.scene.getScenes(true)[0]?.modal?.name ?? null);
  if (giftModal) { await page.keyboard.press('Enter'); await sleep(550); }
  // готовим состояние: 9 уровень и монеты, чтобы вкладка была открыта
  await page.evaluate(() => {
    const d = window.__GS_DEBUG__.store.data;
    d.level = 9; d.xp = 3200; d.coins = 50000;
    d.branches = { owned: {}, vip: null };
    window.__GS_DEBUG__.store.ensureAchievements();
  });
  await clickW(774, 566);
  await page.waitForFunction(() => window.__GS_DEBUG__.hub != null, null, { timeout: 5000 });

  // 1) пустая сеть (все районы закрыты, выбран «Тихий дворик»)
  const tOpen = await page.evaluate(() => { const s = performance.now(); window.__GS_DEBUG__.hub.setTab('branches'); return +(performance.now() - s).toFixed(1); });
  await sleep(700);
  console.log(`открытие вкладки «Мои филиалы» (bake карты): ${tOpen} мс; FPS карты (2 с):`, JSON.stringify(await fps(2000)));
  console.log('текст:', (await hubTexts()).slice(-300));
  await shot('01-empty');

  // 2) выбираем «Золотую набережную» кликом по подписи на карте (зум-фокус)
  const embPos = await findText('Золотая набережная');
  if (embPos) await clickW(embPos.x, embPos.y - 40);
  await sleep(650);
  console.log('после выбора района (низ карты):', (await hubTexts()).slice(-220));
  await shot('02-focus-locked');

  // 3) открываем все районы и качаем до среднего уровня + разные скины
  await page.evaluate(() => {
    const st = window.__GS_DEBUG__.store;
    const d = st.data;
    for (const id of ['yard', 'park', 'avenue', 'embankment']) st.openBranch(id);
    d.coins = 500000;
    const plan = { yard: ['cozy', 5, 3], park: ['modern', 4, 3], avenue: ['lux', 3, 2], embankment: ['standard', 2, 2] };
    for (const [id, p] of Object.entries(plan)) {
      const [skin, lvl, train] = p;
      for (let i = 0; i < lvl; i++) st.upgradeBranch(id);
      for (let s = 0; s < 3; s++) { st.hireBranchStaff(id, s); for (let t = 1; t < train; t++) st.trainBranchStaff(id, s); }
      st.setBranchSkin(id, skin);
    }
    st.ensureAchievements();
  });
  await page.evaluate(() => window.__GS_DEBUG__.hub.setTab('ratings'));
  await page.evaluate(() => window.__GS_DEBUG__.hub.setTab('branches'));
  await sleep(700);
  // выбираем «Парковую аллею» (подпись на карте)
  const parkPos = await findText('Парковая аллея');
  if (parkPos) await clickW(parkPos.x, parkPos.y - 40);
  await sleep(650);
  console.log('открытая сеть, выбран район:', (await hubTexts()).slice(-420));
  await shot('03-network-park');
  // 4) «Тихий дворик» (уютный скин) и VIP-блок
  const yardPos = await findText('Тихий дворик');
  if (yardPos) await clickW(yardPos.x, yardPos.y - 40);
  await sleep(650);
  await shot('04-network-yard');
  // 4b) «Делегировать +N»: мгновенные монеты, кулдаун и счётчик дня
  const delegBtn = await findText('Делегировать +');
  const beforeDel = await page.evaluate(() => { const d = window.__GS_DEBUG__.store.data; return { coins: d.coins, vip: JSON.parse(JSON.stringify(d.branches.vip ?? null)) }; });
  if (delegBtn) await clickW(delegBtn.x, delegBtn.y);
  await sleep(500);
  const afterDel = await page.evaluate(() => { const s = window.__GS_DEBUG__.store; const v = s.vipOrder(); return { coins: s.data.coins, vip: JSON.parse(JSON.stringify(s.data.branches.vip ?? null)), available: v.available, remainingMs: v.remainingMs }; });
  console.log('после «Делегировать»:', JSON.stringify({ delta: afterDel.coins - beforeDel.coins, vip: afterDel.vip, available: afterDel.available, remainingMin: Math.round(afterDel.remainingMs / 60000) }));
  await shot('04b-vip-delegated');
  // сбрасываем кулдаун, пересобираем карту и жмём «Обзор» (возврат к городу целиком)
  await page.evaluate(() => { const st = window.__GS_DEBUG__.store; st.data.branches.vip = { ...st.data.branches.vip, lastAt: 0, day: st.data.day - 1 }; window.__GS_DEBUG__.hub.setTab('ratings'); window.__GS_DEBUG__.hub.setTab('branches'); });
  await sleep(700);
  const obzPos = await findText('Обзор');
  if (obzPos) await clickW(obzPos.x, obzPos.y);
  await sleep(700);
  console.log('обзор сети:', (await hubTexts()).slice(-200));
  await shot('04c-overview-network');
  // вкладка «Достижения» → фильтр «Сеть»
  await page.evaluate(() => window.__GS_DEBUG__.hub.setTab('achievements'));
  await sleep(450);
  const setChip = await findText('Сеть');
  if (setChip) await clickW(setChip.x, setChip.y);
  await sleep(550);
  const achSet = await hubTexts();
  console.log('достижения «Сеть»:', JSON.stringify({ chip: !!setChip, first: achSet.includes('Первая точка'), builder: achSet.includes('Строитель сети'), income: achSet.includes('Доход сети'), tiers: achSet.includes('Бронза') }));
  await shot('04d-ach-network');
  // вкладка «Развитие сети» — сводка филиалов и новый текст фонда
  await page.evaluate(() => window.__GS_DEBUG__.hub.setTab('network'));
  await sleep(450);
  const netTxt = await hubTexts();
  console.log('развитие сети:', JSON.stringify({ summary: netTxt.includes('филиалов 4 из 4'), fund: netTxt.includes('фонд идёт в оплату филиалов') }));
  await shot('04e-hub-network-branches');
  // возвращаемся к карте и жмём «Провести самому»
  await page.evaluate(() => window.__GS_DEBUG__.hub.setTab('branches'));
  await sleep(700);
  const vipBtn = await findText('Провести самому');
  if (vipBtn) await clickW(vipBtn.x, vipBtn.y);
  await sleep(1700);
  const afterVip = await page.evaluate(() => ({ scene: window.__GS_DEBUG__.game.scene.getScenes(true).map((s) => s.sys.settings.key), salon: !!window.__GS_DEBUG__.salon, manual: window.__GS_DEBUG__.store.data.branches.vip?.manual ?? null }));
  console.log('после «Провести самому»:', JSON.stringify(afterVip));
  if (afterVip.salon) {
    await sleep(1200);
    const snap = await page.evaluate(() => { const s = window.__GS_DEBUG__.salon.getSnapshot(); return { scene: s.scene, idle: s.idle, modal: s.modal, vip: !!s.vip, clientCardOpen: s.clientCardOpen }; });
    console.log('снимок салона:', JSON.stringify(snap));
    await shot('05-vip-salon');
    // «Позвать гостя» — следующий гость дня должен прийти как «★ VIP-заказ сети»
    await clickW(825, 612);
    await page.waitForFunction(() => window.__GS_DEBUG__.salon.getSnapshot().clientCardOpen === true, null, { timeout: 15000 }).catch(() => undefined);
    await sleep(550);
    const vipGuest = await page.evaluate(() => {
      const s = window.__GS_DEBUG__.salon.getSnapshot();
      const sc = window.__GS_DEBUG__.game.scene.getScene('Salon');
      const texts = [];
      const walk = (o) => { if (!o) return; if (typeof o.text === 'string') texts.push(o.text); if (Array.isArray(o.list)) o.list.forEach(walk); };
      walk(sc.children);
      return { idle: s.idle, card: s.clientCardOpen, vip: !!s.vip, texts: texts.filter((t) => t.includes('VIP-заказ') || t.includes('VIP-гость')).slice(0, 4) };
    });
    console.log('VIP-заказ у гостя:', JSON.stringify(vipGuest));
    await shot('06-vip-client-card');
  }
  const st = await page.evaluate(() => ({ textures: Object.keys(window.__GS_DEBUG__.game.textures.list).length, heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null, errors: window.__GS_DEBUG__.errors.slice() }));
  console.log('итог:', JSON.stringify(st), 'ошибки страницы:', JSON.stringify(errors));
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
  if (only !== 'desktop') await run(`mobile-cpu${cpu}x-${gpu ? 'gpu' : 'sw'}`, { width: 844, height: 390, dpr: 2, mobile: true, cpu, swiftshader: !gpu });
} catch (e) {
  console.error('PROBE ERROR', e);
  process.exit(1);
} finally {
  server.close();
}

// Визуальный зонд арта питомцев (v1.34): рендерит лист со всеми питомцами в двух состояниях шерсти
// и наложениями состояний (грязь/пена/мокрость/коготки/глянец) и сохраняет скриншоты.
// Запуск: node scripts/_probe-pets.mjs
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

const { server, port } = await startServer();
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1560, height: 1120 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message)));
try {
  await page.goto(`http://127.0.0.1:${port}${BASE}?lang=ru`, { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 120000 });
  await sleep(800);
  await page.evaluate(() => {
    const d = window.__GS_DEBUG__;
    const svgToUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const overlay = document.createElement('div');
    overlay.id = 'pet-sheet';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#FFF6EF;overflow:auto;padding:14px;font:13px sans-serif;color:#5B4636;display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start;';
    const add = (label, layers) => {
      const cell = document.createElement('div');
      cell.style.cssText = 'position:relative;width:236px;height:250px;background:#fff;border-radius:14px;box-shadow:0 2px 6px rgba(90,60,60,.12)';
      for (const url of layers) {
        const img = new Image();
        img.src = url;
        img.style.cssText = 'position:absolute;left:4px;top:2px;width:228px;height:228px';
        cell.appendChild(img);
      }
      const cap = document.createElement('div');
      cap.textContent = label;
      cap.style.cssText = 'position:absolute;left:0;right:0;bottom:6px;text-align:center;font-weight:bold';
      cell.appendChild(cap);
      overlay.appendChild(cell);
    };
    const pets = ['luna', 'barsik', 'mia', 'archi', 'iriska', 'bublik', 'grom', 'raccoon', 'lizard', 'guinea'];
    for (const id of pets) add(`${id} · shaggy`, [svgToUrl(d.petSVG(id, 'shaggy', 'happy', false))]);
    for (const id of pets) add(`${id} · trimmed`, [svgToUrl(d.petSVG(id, 'trimmed', 'happy', false))]);
    document.body.appendChild(overlay);
  });
  await sleep(900);
  await page.screenshot({ path: path.join(OUT, 'pets-sheet.png') });
  console.log('📸 pets-sheet.png');

  // Второй лист: состояния визита на примере Луны и Барсика (грязь+коготки → пена → мокрый → пострижен+глянец)
  await page.waitForFunction(() => ['ov_dirt', 'ov_foam', 'ov_wet', 'ov_claws', 'ov_gloss'].every((k) => window.__GS_DEBUG__.game.textures.exists(k)), null, { timeout: 40000 }).catch(() => undefined);
  await page.evaluate(() => {
    const d = window.__GS_DEBUG__;
    const sheet = document.getElementById('pet-sheet');
    sheet.innerHTML = '';
    const defsSvg = (d.petSVG('luna', 'shaggy', 'normal', false).match(/<defs>[\s\S]*?<\/defs>/) || [''])[0];
    const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="520" viewBox="0 0 520 520">${defsSvg}${inner}</svg>`;
    const extra = (body) => wrap(`<defs><filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="6"/></filter><radialGradient id="dust" cx=".5" cy=".5" r=".55"><stop offset="0" stop-color="#E3D7C6" stop-opacity=".75"/><stop offset=".6" stop-color="#D2C3AE" stop-opacity=".5"/><stop offset="1" stop-color="#C4B39E" stop-opacity="0"/></radialGradient><radialGradient id="bubG" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#E3F6FF" stop-opacity=".55"/><stop offset=".9" stop-color="#A7DFF7" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity=".98"/></radialGradient><radialGradient id="dropG" cx=".4" cy=".4" r=".7"><stop offset="0" stop-color="#E6F7FF"/><stop offset=".5" stop-color="#8CD6F7"/><stop offset="1" stop-color="#4AA8E0"/></radialGradient></defs>${body}`);
    const url = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    const add = (label, layers) => {
      const cell = document.createElement('div');
      cell.style.cssText = 'position:relative;width:236px;height:250px;background:#fff;border-radius:14px;box-shadow:0 2px 6px rgba(90,60,60,.12)';
      for (const u of layers) {
        const img = new Image();
        img.src = u;
        img.style.cssText = 'position:absolute;left:4px;top:2px;width:228px;height:228px';
        cell.appendChild(img);
      }
      const cap = document.createElement('div');
      cap.textContent = label;
      cap.style.cssText = 'position:absolute;left:0;right:0;bottom:6px;text-align:center;font-weight:bold';
      cell.appendChild(cap);
      sheet.appendChild(cell);
    };
    // наложения берём из игры через временные текстуры нельзя — рисуем через те же функции: они не экспортированы,
    // поэтому состояния собираем из текстур, созданных в менеджере (оверлеи уже сгенерированы фоновой догрузкой)
    const tex = (key) => {
      const src = d.game.textures.exists(key) ? d.game.textures.get(key).getSourceImage() : null;
      return src ? src.src : null;
    };
    for (const id of ['luna', 'barsik']) {
      add(`${id}: грязный + коготки`, [url(d.petSVG(id, 'shaggy', 'happy', false)), tex('ov_dirt'), tex('ov_claws')].filter(Boolean));
      add(`${id}: мытьё (пена)`, [url(d.petSVG(id, 'shaggy', 'normal', false)), tex('ov_wet'), tex('ov_foam')].filter(Boolean));
      add(`${id}: после стрижки, мокрый`, [url(d.petSVG(id, 'trimmed', 'normal', false)), tex('ov_wet')].filter(Boolean));
      add(`${id}: ухоженный (глянец)`, [url(d.petSVG(id, 'trimmed', 'happy', false)), tex('ov_gloss')].filter(Boolean));
    }
  });
  await sleep(900);
  await page.screenshot({ path: path.join(OUT, 'pets-states.png') });
  console.log('📸 pets-states.png');
  console.log('ошибки:', JSON.stringify(errors));
} catch (e) {
  console.error('PROBE ERROR', e);
} finally {
  await context.close();
  await browser.close();
  server.close();
}

// Временный зонд v1.22: аналитика после запуска и ленивая загрузка текстур при входе в салон.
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
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (!u.startsWith(BASE)) { res.writeHead(404); res.end(); return; }
  u = u.slice(BASE.length); if (u === '' || u.endsWith('/')) u += 'index.html';
  const f = path.join(DIST, u);
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}${BASE}`;
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find((c) => fs.existsSync(c));
const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e.message)));
await page.goto(url, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
await page.keyboard.press('Enter'); // подарок
await sleep(600);
console.log('analytics:', JSON.stringify(await page.evaluate(() => { const r = window.__GS_DEBUG__.analytics.report(); return { sessions: r.sessions, counters: r.counters, funnel: r.funnel, stored: !!localStorage.getItem('grooming-salon-analytics-v1') }; })));
await page.mouse.click(640, 392); // «Играть»
await page.waitForFunction(() => !!window.__GS_DEBUG__.salon, null, { timeout: 60000 });
await sleep(250);
console.log('textures at salon:', JSON.stringify(await page.evaluate(() => { const t = window.__GS_DEBUG__.salon.textures; return { count: Object.keys(t.list).length, eq: t.exists('eq_table'), ov: t.exists('ov_dirt'), decor: t.exists('decor_wall_clock'), dicon: t.exists('dicon_wall_clock'), wear: t.exists('wear_bow_pink') }; })));
console.log('errors:', JSON.stringify(errs));
await browser.close(); server.close();

// Временный диагностический скрипт: размеры и число текстур (мегапиксели) на старте и в меню.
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
await page.goto(url, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
const stats = () => page.evaluate(() => {
  const list = window.__GS_DEBUG__.game.textures.list;
  let px = 0; const big = [];
  const keys = Object.keys(list).filter((k) => !k.startsWith('__'));
  for (const k of keys) {
    const t = list[k]; const s = t.source?.[0] ?? t.sources?.[0]; const w = t.width || s?.width || 0; const h = t.height || s?.height || 0;
    px += w * h; if (w * h > 400000) big.push(`${k} ${w}x${h}`);
  }
  return { count: keys.length, megapixels: +(px / 1e6).toFixed(1), big: big.slice(0, 30) };
});
console.log('save bytes:', await page.evaluate(() => (localStorage.getItem('grooming-salon-save-v1')||'').length)); console.log('к меню:', JSON.stringify(await stats()));
await sleep(6000);
console.log('через 6 с в меню:', JSON.stringify(await stats()));
const js = fs.statSync(path.join(DIST, 'assets', fs.readdirSync(path.join(DIST, 'assets')).find((f) => /^index-.*\.js$/.test(f)))).size;
console.log('размер JS:', js, 'байт');
await browser.close(); server.close();

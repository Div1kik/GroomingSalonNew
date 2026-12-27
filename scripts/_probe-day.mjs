// Временный диагностический скрипт: сохраняется ли прогресс дня между перезапусками и можно ли
// повторно забрать награду задания после перезагрузки.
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
const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
const page = await context.newPage();
const ready = async () => { await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 }); };
const snap = () => page.evaluate(() => {
  const d = window.__GS_DEBUG__.store.data;
  return { day: d.day, servedToday: d.servedToday, dayCoins: d.dayCoins, dayStars: d.dayStars, coins: d.coins, quests: d.quests.map((q) => ({ id: q.templateId, progress: q.progress, target: q.target, claimed: q.claimed, reward: q.reward })) };
});
await page.goto(url, { waitUntil: 'commit' });
await ready();
await page.keyboard.press('Enter'); // подарок
await new Promise((r) => setTimeout(r, 500));
// имитируем «середину дня»: один обслуженный клиент и одно выполненное задание
const before = await page.evaluate(() => {
  const s = window.__GS_DEBUG__.store;
  s.data.servedToday = 1; s.data.dayCoins = 82; s.data.dayStars = 3;
  s.questProgress('served', 3);
  const c0 = s.data.coins;
  const got = s.claimQuest(0);
  return { got, coinsBefore: c0, quest0: { ...s.data.quests[0] } };
});
await page.evaluate(() => window.__GS_DEBUG__.store.saveNow());
await new Promise((r) => setTimeout(r, 400));
await page.reload({ waitUntil: 'commit' });
await ready();
const after = await snap();
// можно ли снова выполнить и забрать то же задание после перезагрузки
const again = await page.evaluate(() => {
  const s = window.__GS_DEBUG__.store;
  s.questProgress('served', 3);
  const c0 = s.data.coins;
  const got = s.claimQuest(0);
  return { got, coinsBefore: c0, quest0: { ...s.data.quests[0] } };
});
console.log('до перезагрузки:', JSON.stringify(before));
console.log('после перезагрузки:', JSON.stringify(after));
console.log('повторное задание после перезагрузки:', JSON.stringify(again));
await browser.close(); server.close();

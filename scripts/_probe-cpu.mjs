// Временный диагностический скрипт: CPU-профиль загрузки (кто съедает главный поток до меню).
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
  for (const c of [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']) if (c && fs.existsSync(c)) return c;
  throw new Error('no chrome');
}

const { server, port } = await startServer();
const url = `http://127.0.0.1:${port}${BASE}`;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
await cdp.send('Profiler.enable');
await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
await cdp.send('Profiler.start');
await page.goto(url, { waitUntil: 'commit' });
await page.waitForFunction(() => window.__GS_READY__ === true, null, { timeout: 90000 });
const { profile } = await cdp.send('Profiler.stop');
// агрегируем self-time по функции и печатаем цепочку родителей для самых горячих
const nodes = new Map(profile.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of profile.nodes) for (const c of n.children || []) parent.set(c, n.id);
const self = new Map();
const dt = profile.timeDeltas; const samples = profile.samples;
for (let i = 0; i < samples.length; i++) {
  const n = nodes.get(samples[i]);
  if (!n) continue;
  const f = n.callFrame;
  const key = `${f.functionName || '(anon)'} @ ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber}`;
  self.set(key, (self.get(key) || 0) + (dt[i] || 0));
}
const top = [...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
console.log('CPU-профиль до меню (self-time, мс):');
for (const [k, v] of top) console.log(`  ${(v / 1000).toFixed(0).padStart(5)} ms  ${k}`);
// цепочки родителей для топ-узлов
for (const [k] of top.slice(0, 4)) {
  const id = profile.nodes.find((n) => { const f = n.callFrame; return `${f.functionName || '(anon)'} @ ${(f.url || '').split('/').pop()}:${f.lineNumber + 1}:${f.columnNumber}` === k; })?.id;
  let cur = id; const chain = [];
  for (let depth = 0; cur && depth < 8; depth++) {
    const f = nodes.get(cur).callFrame;
    chain.push(`${f.functionName || '(anon)'}:${f.lineNumber + 1}`);
    cur = parent.get(cur);
  }
  console.log('   chain:', chain.join(' ← '));
}
await context.close();
await browser.close();
server.close();

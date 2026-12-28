/**
 * Генерация картинок для сообщества ВКонтакте «Лапки и бантики» (https://vk.com/club243880222):
 *   assets/avatar.png  — аватар 400×400 (из public/icon-512.png)
 *   assets/cover.png   — обложка 1590×400 (VK сам обрежет под нужный формат)
 *   assets/posts/*.png — картинки к постам (копии удачных скриншотов из test-output/)
 *
 * Запуск: node vk-community/gen-assets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'assets');
const POSTS = path.join(OUT, 'posts');
fs.mkdirSync(POSTS, { recursive: true });

function findChrome() {
  const list = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  ].filter(Boolean);
  for (const p of list) if (fs.existsSync(p)) return p;
  throw new Error('Не найден Chrome/Chromium');
}

const dataUrl = (p, mime) => `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`;
const ICON = dataUrl(path.join(ROOT, 'public', 'icon-512.png'), 'image/png');
const FONT800 = dataUrl(path.join(ROOT, 'node_modules', '@fontsource', 'nunito', 'files', 'nunito-cyrillic-800-normal.woff2'), 'font/woff2');
const FONT600 = dataUrl(path.join(ROOT, 'node_modules', '@fontsource', 'nunito', 'files', 'nunito-cyrillic-600-normal.woff2'), 'font/woff2');
const FONT800L = dataUrl(path.join(ROOT, 'node_modules', '@fontsource', 'nunito', 'files', 'nunito-latin-800-normal.woff2'), 'font/woff2');

const COVER_HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
@font-face{font-family:N;font-weight:800;src:url("${FONT800}"),url("${FONT800L}");}
@font-face{font-family:N;font-weight:600;src:url("${FONT600}");}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1590px;height:400px;overflow:hidden;font-family:N,'Segoe UI',sans-serif;
  background:radial-gradient(1200px 500px at 82% 110%, #ffd0e0 0%, transparent 60%),
             radial-gradient(900px 420px at 8% -10%, #fff3d6 0%, transparent 60%),
             linear-gradient(110deg,#ffe6ee 0%,#fff1e6 55%,#f3e9ff 100%);
  position:relative}
.blob{position:absolute;border-radius:50%;background:#fff;opacity:.55}
.b1{width:260px;height:260px;left:-70px;top:-90px}
.b2{width:220px;height:220px;right:-60px;top:-70px;opacity:.4}
.b3{width:130px;height:130px;right:330px;bottom:-50px;opacity:.45}
.paw{position:absolute;opacity:.32}
.cover{position:absolute;inset:0;display:flex;align-items:center;gap:44px;padding:0 92px}
.badge{width:252px;height:252px;border-radius:50%;flex:none;box-shadow:0 18px 40px rgba(190,90,130,.28), 0 0 0 14px rgba(255,255,255,.75)}
.badge img{width:100%;height:100%;display:block;border-radius:50%}
.txt{display:flex;flex-direction:column;gap:10px;max-width:1020px}
h1{font-size:98px;line-height:.98;color:#7a4a52;letter-spacing:-1px;text-shadow:0 3px 0 rgba(255,255,255,.85)}
h1 span{color:#e0568a}
.sub{font-size:37px;font-weight:600;color:#8a6470}
.chips{display:flex;gap:14px;margin-top:16px;flex-wrap:wrap}
.chip{font-size:25px;font-weight:600;color:#7a4a52;background:rgba(255,255,255,.82);border:2px solid rgba(255,255,255,.95);
  padding:10px 24px;border-radius:999px;box-shadow:0 6px 18px rgba(190,120,150,.16)}
.chip b{color:#d94c82;font-weight:800}
</style></head><body>
<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>
<div class="cover">
  <div class="badge"><img src="${ICON}"></div>
  <div class="txt">
    <h1>Лапки <span>и</span> бантики</h1>
    <div class="sub">Уютная игра про груминг-салон — стригите, мойте и наряжайте питомцев</div>
    <div class="chips">
      <div class="chip"><b>🐾</b> 20+ пород</div>
      <div class="chip"><b>✂️</b> Уход и стрижка</div>
      <div class="chip"><b>🎮</b> Мини-игры</div>
      <div class="chip"><b>🏡</b> Свой салон</div>
    </div>
  </div>
</div>
</body></html>`;

const AVATAR_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
*{margin:0;padding:0}body{width:400px;height:400px;overflow:hidden}
img{width:400px;height:400px;display:block}
</style></head><body><img src="${ICON}"></body></html>`;

const POST_IMAGES = [
  ['01-menu.png', '01-menu.png'],
  ['02-intro-luna.png', '02-intro-luna.png'],
  ['05-cut.png', '03-strizhka.png'],
  ['11b-finish-bow.png', '04-finish-bow.png'],
  ['08-result.png', '05-result.png'],
  ['12b-week-goals.png', '06-week-goals.png'],
  ['35-decor-shop.png', '07-decor.png'],
  ['decor-03-salon-maxbg.png', '08-salon-max.png'],
  ['13b-match3.png', '09-match3.png'],
  ['13d-blocks.png', '10-blocks.png'],
  ['13f-puzzle.png', '11-puzzle.png'],
  ['41-exotic-result.png', '12-exotic.png'],
];

const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
try {
  // обложка
  const p1 = await browser.newPage({ viewport: { width: 1590, height: 400 }, deviceScaleFactor: 1 });
  await p1.setContent(COVER_HTML, { waitUntil: 'load' });
  await p1.evaluate(() => document.fonts.ready);
  await p1.waitForTimeout(150);
  await p1.screenshot({ path: path.join(OUT, 'cover.png') });
  await p1.close();

  // аватар
  const p2 = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1 });
  await p2.setContent(AVATAR_HTML, { waitUntil: 'load' });
  await p2.waitForTimeout(150);
  await p2.screenshot({ path: path.join(OUT, 'avatar.png') });
  await p2.close();

  // картинки к постам
  for (const [src, dst] of POST_IMAGES) {
    const from = path.join(ROOT, 'test-output', src);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(POSTS, dst));
    else console.warn('нет скриншота:', src);
  }
  console.log('Готово:', fs.readdirSync(OUT), fs.readdirSync(POSTS));
} finally {
  await browser.close();
}

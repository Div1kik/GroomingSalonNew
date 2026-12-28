/**
 * Генерация картинок для сообщества ВКонтакте Easy Dopamine Games (https://vk.com/club243880222):
 *   assets/avatar.png      — аватар сообщества 400×400 (бренд студии)
 *   assets/cover.png       — обложка сообщества 1590×400 (студия и список игр)
 *   assets/game-avatar.png — аватар 400×400 в стиле «Лапок и бантиков» (запасной)
 *   assets/game-cover.png  — обложка 1590×400 для сообщества «Лапок и бантиков» (запасная)
 *   assets/posts/*.png     — картинки к постам (копии удачных скриншотов из test-output/)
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
const FONTS = path.join(ROOT, 'node_modules', '@fontsource', 'nunito', 'files');
const ICON = dataUrl(path.join(ROOT, 'public', 'icon-512.png'), 'image/png');
const font = (script, weight) => dataUrl(path.join(FONTS, `nunito-${script}-${weight}-normal.woff2`), 'font/woff2');
const FONT_CSS = `
@font-face{font-family:N;font-weight:600;src:url("${font('cyrillic', 600)}"),url("${font('latin', 600)}");}
@font-face{font-family:N;font-weight:700;src:url("${font('cyrillic', 700)}"),url("${font('latin', 700)}");}
@font-face{font-family:N;font-weight:800;src:url("${font('cyrillic', 800)}"),url("${font('latin', 800)}");}
`;

const CHIP = '.chips{display:flex;gap:14px;margin-top:16px;flex-wrap:wrap}.chip{font-size:25px;font-weight:600;padding:10px 24px;border-radius:999px}';

const GAME_COVER_HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
${FONT_CSS}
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
.cover{position:absolute;inset:0;display:flex;align-items:center;gap:44px;padding:0 92px}
.badge{width:252px;height:252px;border-radius:50%;flex:none;box-shadow:0 18px 40px rgba(190,90,130,.28), 0 0 0 14px rgba(255,255,255,.75)}
.badge img{width:100%;height:100%;display:block;border-radius:50%}
.txt{display:flex;flex-direction:column;gap:10px;max-width:1020px}
h1{font-size:98px;line-height:.98;color:#7a4a52;letter-spacing:-1px;text-shadow:0 3px 0 rgba(255,255,255,.85)}
h1 span{color:#e0568a}
.sub{font-size:37px;font-weight:600;color:#8a6470}
${CHIP}.chip{color:#7a4a52;background:rgba(255,255,255,.82);border:2px solid rgba(255,255,255,.95);box-shadow:0 6px 18px rgba(190,120,150,.16)}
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

const STUDIO_AVATAR_HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
${FONT_CSS}
*{box-sizing:border-box;margin:0;padding:0}
body{width:400px;height:400px;overflow:hidden;font-family:N,'Segoe UI',sans-serif;
  background:radial-gradient(420px 300px at 80% 0%, #2b2f3a 0%, transparent 70%),
             linear-gradient(150deg,#1c1f27 0%,#14161b 60%,#101216 100%);
  display:flex;align-items:center;justify-content:center}
.card{width:308px;height:308px;border-radius:64px;border:10px solid #facc15;background:rgba(250,204,21,.06);
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;
  box-shadow:0 0 0 10px rgba(250,204,21,.12), inset 0 0 60px rgba(250,204,21,.10)}
.ed{font-size:158px;font-weight:800;color:#facc15;line-height:.86;letter-spacing:-4px}
.games{font-size:34px;font-weight:700;color:#e6e8ee;letter-spacing:10px;margin-top:6px;padding-left:10px}
.studio{font-size:15px;font-weight:600;color:#9ca3af;letter-spacing:3px;margin-top:10px}
</style></head><body>
<div class="card">
  <div class="ed">ED</div>
  <div class="games">GAMES</div>
  <div class="studio">EASY DOPAMINE</div>
</div>
</body></html>`;

const STUDIO_COVER_HTML = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>
${FONT_CSS}
*{box-sizing:border-box;margin:0;padding:0}
body{width:1590px;height:400px;overflow:hidden;font-family:N,'Segoe UI',sans-serif;
  background:radial-gradient(900px 420px at 88% -10%, rgba(250,204,21,.20) 0%, transparent 60%),
             radial-gradient(700px 380px at 4% 110%, rgba(56,189,248,.14) 0%, transparent 60%),
             linear-gradient(120deg,#14161b 0%,#1c1f27 60%,#222633 100%);
  position:relative}
.cover{position:absolute;inset:0;display:flex;align-items:center;gap:46px;padding:0 92px}
.badge{width:244px;height:244px;border-radius:56px;flex:none;box-shadow:0 20px 44px rgba(0,0,0,.45), 0 0 0 8px rgba(250,204,21,.14);
  background:linear-gradient(150deg,#1c1f27 0%,#14161b 60%,#101216 100%);display:flex;align-items:center;justify-content:center}
.badge .inner{width:184px;height:184px;border-radius:38px;border:6px solid #facc15;display:flex;flex-direction:column;align-items:center;justify-content:center;
  box-shadow:inset 0 0 36px rgba(250,204,21,.10)}
.badge .ed{font-size:96px;font-weight:800;color:#facc15;line-height:.86;letter-spacing:-2px}
.badge .games{font-size:21px;font-weight:700;color:#e6e8ee;letter-spacing:6px;margin-top:4px;padding-left:6px}
.txt{display:flex;flex-direction:column;gap:10px;max-width:1100px}
h1{font-size:78px;line-height:1;font-weight:800;color:#f8fafc;letter-spacing:-1px}
h1 span{color:#facc15}
.sub{font-size:34px;font-weight:600;color:#b6bcc8}
${CHIP}.chip{color:#e6e8ee;background:rgba(255,255,255,.07);border:2px solid rgba(255,255,255,.14);box-shadow:0 6px 18px rgba(0,0,0,.25)}
.chip b{color:#facc15;font-weight:800}
</style></head><body>
<div class="cover">
  <div class="badge"><div class="inner"><div class="ed">ED</div><div class="games">GAMES</div></div></div>
  <div class="txt">
    <h1>Easy <span>Dopamine</span> Games</h1>
    <div class="sub">Независимая студия уютных игр — маленькие игры с большой заботой</div>
    <div class="chips">
      <div class="chip"><b>🐾</b> Лапки и бантики</div>
      <div class="chip"><b>⛏</b> Rock Lab</div>
      <div class="chip"><b>🏺</b> Артефакты Времени</div>
    </div>
  </div>
</div>
</body></html>`;

const GAME_AVATAR_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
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
  const shoot = async (html, w, h, outName) => {
    const p = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.setContent(html, { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: path.join(OUT, outName) });
    await p.close();
  };
  await shoot(STUDIO_COVER_HTML, 1590, 400, 'cover.png');
  await shoot(STUDIO_AVATAR_HTML, 400, 400, 'avatar.png');
  await shoot(GAME_COVER_HTML, 1590, 400, 'game-cover.png');
  await shoot(GAME_AVATAR_HTML, 400, 400, 'game-avatar.png');

  for (const [src, dst] of POST_IMAGES) {
    const from = path.join(ROOT, 'test-output', src);
    if (fs.existsSync(from)) fs.copyFileSync(from, path.join(POSTS, dst));
    else console.warn('нет скриншота:', src);
  }
  console.log('Готово:', fs.readdirSync(OUT), fs.readdirSync(POSTS));
} finally {
  await browser.close();
}

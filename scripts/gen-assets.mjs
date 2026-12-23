/**
 * Генерация иконок приложения, favicon, PWA-иконок и заставок Android
 * из единого SVG-исходника (без бинарных исходников в репозитории).
 *
 * Запуск: npm run gen:assets
 * Требуется локальный Chrome/Chromium (playwright-core) — как для smoke-теста.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RES = path.join(ROOT, 'android/app/src/main/res');
const PUBLIC = path.join(ROOT, 'public');

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ];
  for (const c of candidates) if (c && fs.existsSync(c)) return c;
  throw new Error('Не найден Chrome/Chromium. Укажите CHROME_PATH.');
}

/** Лапка в локальных координатах (центр 0,0, размер ≈ 100). */
function paw(color, opacity = 1) {
  return `<g fill="${color}" opacity="${opacity}">
    <path d="M 0 -2 C 20 -2 34 14 34 30 C 34 44 22 50 12 46 C 6 43.5 3 43 0 43 C -3 43 -6 43.5 -12 46 C -22 50 -34 44 -34 30 C -34 14 -20 -2 0 -2 Z"/>
    <ellipse cx="-37" cy="-12" rx="12" ry="16" transform="rotate(-24 -37 -12)"/>
    <ellipse cx="-14" cy="-33" rx="12.5" ry="17" transform="rotate(-8 -14 -33)"/>
    <ellipse cx="14" cy="-33" rx="12.5" ry="17" transform="rotate(8 14 -33)"/>
    <ellipse cx="37" cy="-12" rx="12" ry="16" transform="rotate(24 37 -12)"/>
  </g>`;
}

/** Медальон-эмблема: белый круг + розовая лапка. Размер задаётся через r (радиус белого круга). */
function badge(r, withSparkles = true) {
  let scallops = '';
  const N = 26;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    scallops += `<circle cx="${(Math.cos(a) * r * 1.02).toFixed(2)}" cy="${(Math.sin(a) * r * 1.02).toFixed(2)}" r="${(r * 0.13).toFixed(2)}" fill="#FFFFFF" opacity="0.55"/>`;
  }
  const k = r / 140;
  const sparks = withSparkles
    ? `<path d="M ${-r * 1.62} ${-r * 0.95} l ${r * 0.07} ${r * 0.2} ${r * 0.2} ${r * 0.07} -${r * 0.2} ${r * 0.07} -${r * 0.07} ${r * 0.2} -${r * 0.07} -${r * 0.2} -${r * 0.2} -${r * 0.07} ${r * 0.2} -${r * 0.07} z" fill="#FFE08A"/>
       <path d="M ${r * 1.62} ${r * 0.72} l ${r * 0.055} ${r * 0.16} ${r * 0.16} ${r * 0.055} -${r * 0.16} ${r * 0.055} -${r * 0.055} ${r * 0.16} -${r * 0.055} -${r * 0.16} -${r * 0.16} -${r * 0.055} ${r * 0.16} -${r * 0.055} z" fill="#FFF3B0"/>`
    : '';
  return `
    <defs>
      <linearGradient id="bgr" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFFFFF"/>
        <stop offset="1" stop-color="#FFF1F5"/>
      </linearGradient>
      <linearGradient id="pawr" x1="0" y1="0" x2="0.8" y2="1">
        <stop offset="0" stop-color="#FF9DBD"/>
        <stop offset="1" stop-color="#EE5F8C"/>
      </linearGradient>
      <filter id="bsh" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="${6 * k}" stdDeviation="${9 * k}" flood-color="#B8456C" flood-opacity="0.28"/>
      </filter>
    </defs>
    ${scallops}
    <g filter="url(#bsh)">
      <circle cx="0" cy="0" r="${r}" fill="url(#bgr)"/>
      <circle cx="0" cy="0" r="${(r * 0.86).toFixed(2)}" fill="none" stroke="#FFD3E0" stroke-width="${(r * 0.045).toFixed(2)}"/>
      <g transform="translate(0 ${(r * 0.03).toFixed(2)}) scale(${(r / 140) * 1.02})">${paw('url(#pawr)')}</g>
      <ellipse cx="${-r * 0.34}" cy="${-r * 0.6}" rx="${r * 0.26}" ry="${r * 0.1}" fill="#FFFFFF" opacity="0.9" transform="rotate(-28 ${-r * 0.34} ${-r * 0.6})"/>
    </g>
    ${sparks}`;
}

function iconSvg({ rounded = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#FFD3E2"/>
        <stop offset="0.55" stop-color="#F9A7C2"/>
        <stop offset="1" stop-color="#EC6E99"/>
      </linearGradient>
      <radialGradient id="hi" cx="28%" cy="18%" r="70%">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
      </radialGradient>
      ${rounded ? '<clipPath id="rc"><rect x="0" y="0" width="512" height="512" rx="116"/></clipPath>' : '<clipPath id="rc"><circle cx="256" cy="256" r="256"/></clipPath>'}
    </defs>
    <g clip-path="url(#rc)">
      <rect x="0" y="0" width="512" height="512" fill="url(#bg)"/>
      <rect x="0" y="0" width="512" height="512" fill="url(#hi)"/>
      <circle cx="256" cy="548" r="300" fill="#FFFFFF" opacity="0.08"/>
      <g transform="translate(256 256) scale(1.02)">${badge(138)}</g>
    </g>
  </svg>`;
}

function foregroundSvg() {
  // адаптивная иконка: прозрачный фон, эмблема в безопасной зоне (66dp из 108dp)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="108" height="108">
    <g transform="translate(54 54) scale(0.198)">${badge(140, false)}</g>
  </svg>`;
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFD3E2"/>
      <stop offset="1" stop-color="#EC6E99"/>
    </linearGradient>
    <linearGradient id="p" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#FF9DBD"/>
      <stop offset="1" stop-color="#EE5F8C"/>
    </linearGradient>
  </defs>
  <rect x="0" y="0" width="64" height="64" rx="15" fill="url(#bg)"/>
  <circle cx="32" cy="32" r="21" fill="#FFFFFF"/>
  <g transform="translate(32 33) scale(0.3)">
    <path d="M 0 -2 C 20 -2 34 14 34 30 C 34 44 22 50 12 46 C 6 43.5 3 43 0 43 C -3 43 -6 43.5 -12 46 C -22 50 -34 44 -34 30 C -34 14 -20 -2 0 -2 Z" fill="url(#p)"/>
    <ellipse cx="-37" cy="-12" rx="12" ry="16" transform="rotate(-24 -37 -12)" fill="url(#p)"/>
    <ellipse cx="-14" cy="-33" rx="12.5" ry="17" transform="rotate(-8 -14 -33)" fill="url(#p)"/>
    <ellipse cx="14" cy="-33" rx="12.5" ry="17" transform="rotate(8 14 -33)" fill="url(#p)"/>
    <ellipse cx="37" cy="-12" rx="12" ry="16" transform="rotate(24 37 -12)" fill="url(#p)"/>
  </g>
</svg>
`;

function b64(file) {
  return fs.readFileSync(file).toString('base64');
}
const font800 = b64(path.join(ROOT, 'node_modules/@fontsource/nunito/files/nunito-cyrillic-800-normal.woff2'));
const font900 = b64(path.join(ROOT, 'node_modules/@fontsource/nunito/files/nunito-cyrillic-900-normal.woff2'));

function splashHtml(w, h) {
  const m = Math.min(w, h);
  const badgeSize = Math.round(m * 0.44);
  const title = Math.round(m * 0.105);
  const sub = Math.round(m * 0.042);
  return `<!doctype html><html><head><style>
    @font-face { font-family: Nunito; font-weight: 800; src: url(data:font/woff2;base64,${font800}) format('woff2'); }
    @font-face { font-family: Nunito; font-weight: 900; src: url(data:font/woff2;base64,${font900}) format('woff2'); }
    html,body { margin:0; width:${w}px; height:${h}px; overflow:hidden; }
    body { display:flex; flex-direction:column; align-items:center; justify-content:center;
      background: radial-gradient(circle at 50% 38%, #FFF7F9 0%, #FCE1E8 48%, #F6C3D4 100%);
      font-family: Nunito, 'Segoe UI', sans-serif; }
    .badge { width:${badgeSize}px; height:${badgeSize}px; }
    .title { margin-top:${Math.round(m * 0.035)}px; font-weight:900; font-size:${title}px; color:#EE6E99;
      text-shadow: 0 ${Math.max(2, Math.round(m * 0.008))}px 0 #FFFFFF; letter-spacing:${Math.round(m * 0.004)}px; white-space:nowrap; }
    .sub { margin-top:${Math.round(m * 0.018)}px; font-weight:800; font-size:${sub}px; color:#FFFFFF;
      background:linear-gradient(90deg,#FFB3C9,#F07FA4); padding:${Math.round(sub * 0.28)}px ${Math.round(sub * 1.1)}px;
      border-radius:999px; letter-spacing:${Math.round(sub * 0.32)}px; white-space:nowrap; }
  </style></head><body>
    <svg class="badge" viewBox="-160 -160 320 320" xmlns="http://www.w3.org/2000/svg">${badge(140)}</svg>
    <div class="title">Лапки и бантики</div>
    <div class="sub">ГРУМИНГ-САЛОН</div>
  </body></html>`;
}

async function renderPng(browser, html, w, h, transparent = false) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts ? document.fonts.ready : null);
  const buf = await page.screenshot({ omitBackground: transparent, type: 'png', clip: { x: 0, y: 0, width: w, height: h } });
  await page.close();
  return buf;
}

function svgHtml(svg, w, h) {
  return `<!doctype html><html><body style="margin:0;background:transparent"><div style="width:${w}px;height:${h}px">${svg
    .replace(/width="[^"]*"/, `width="${w}"`)
    .replace(/height="[^"]*"/, `height="${h}"`)}</div></body></html>`;
}

function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  console.log('  ✓', path.relative(ROOT, file));
}

const browser = await chromium.launch({
  executablePath: findChrome(),
  headless: true,
  args: ['--hide-scrollbars'],
});
try {
  console.log('Иконки приложения…');
  const iconFull = iconSvg({ rounded: true });
  const iconRound = iconSvg({ rounded: false });
  const fg = foregroundSvg();

  // Android: обычные и круглые иконки
  const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
  for (const [d, s] of Object.entries(legacy)) {
    write(path.join(RES, `mipmap-${d}/ic_launcher.png`), await renderPng(browser, svgHtml(iconFull, s, s), s, s, true));
    write(path.join(RES, `mipmap-${d}/ic_launcher_round.png`), await renderPng(browser, svgHtml(iconRound, s, s), s, s, true));
  }
  // Android: адаптивная иконка (foreground 108dp)
  const adaptive = { mdpi: 108, hdpi: 162, xhdpi: 216, xxhdpi: 324, xxxhdpi: 432 };
  for (const [d, s] of Object.entries(adaptive)) {
    write(path.join(RES, `mipmap-${d}/ic_launcher_foreground.png`), await renderPng(browser, svgHtml(fg, s, s), s, s, true));
  }

  // Web / PWA
  write(path.join(PUBLIC, 'favicon.svg'), FAVICON_SVG);
  write(path.join(PUBLIC, 'icon-192.png'), await renderPng(browser, svgHtml(iconFull, 192, 192), 192, 192, true));
  write(path.join(PUBLIC, 'icon-512.png'), await renderPng(browser, svgHtml(iconFull, 512, 512), 512, 512, true));
  const maskableSvg = iconSvg({ rounded: true }).replaceAll('rx="116"', 'rx="0"');
  write(path.join(PUBLIC, 'icon-maskable-512.png'), await renderPng(browser, svgHtml(maskableSvg, 512, 512), 512, 512, true));
  write(path.join(PUBLIC, 'apple-touch-icon.png'), await renderPng(browser, svgHtml(iconFull, 180, 180), 180, 180, false));

  console.log('Заставки Android…');
  // портрет 2:3 и альбом 3:2 по плотностям (mdpi — базовый)
  const splashSizes = {
    mdpi: [320, 480],
    hdpi: [480, 800],
    xhdpi: [720, 1280],
    xxhdpi: [960, 1600],
    xxxhdpi: [1280, 1920],
  };
  for (const [d, [pw, ph]] of Object.entries(splashSizes)) {
    write(path.join(RES, `drawable-port-${d}/splash.png`), await renderPng(browser, splashHtml(pw, ph), pw, ph));
    write(path.join(RES, `drawable-land-${d}/splash.png`), await renderPng(browser, splashHtml(ph, pw), ph, pw));
  }
  // базовый drawable/splash.png (страховка для планшетов/нестандартных экранов)
  write(path.join(RES, 'drawable/splash.png'), await renderPng(browser, splashHtml(480, 320), 480, 320));
} finally {
  await browser.close();
}
console.log('Готово.');

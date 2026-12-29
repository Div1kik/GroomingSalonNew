/**
 * Комплект графики для Huawei AppGallery из уже сгенерированных ресурсов:
 *  - docs/store/appgallery/icon-216.png — иконка 216×216 без скруглённых углов
 *    (AppGallery скругляет сам; источник — public/icon-maskable-512.png, полный квадрат);
 *  - docs/store/appgallery/icon-512.png — та же иконка 512×512 (запасной вариант);
 *  - docs/store/appgallery/screenshots/*.png — скриншоты 1280×720 → 800×450 (16:9).
 *
 * Запуск: npm run gen:appgallery
 * Требуется локальный Chrome/Chromium (playwright-core) — как для gen:assets и smoke-теста.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC_ICON = path.join(ROOT, 'public/icon-maskable-512.png');
const SRC_SHOTS = path.join(ROOT, 'docs/store/screenshots');
const OUT = path.join(ROOT, 'docs/store/appgallery');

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

/** Перерисовать PNG через canvas браузера в нужный размер (PNG, без потери альфа-канала). */
async function resizePng(browser, srcFile, w, h) {
  const dataUrl = 'data:image/png;base64,' + fs.readFileSync(srcFile).toString('base64');
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const out = await page.evaluate(
    async ({ dataUrl, w, h }) => {
      const img = new Image();
      img.src = dataUrl;
      await img.decode();
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      return cv.toDataURL('image/png');
    },
    { dataUrl, w, h },
  );
  await page.close();
  return Buffer.from(out.split(',')[1], 'base64');
}

function write(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
  console.log('  ✓', path.relative(ROOT, file));
}

const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
try {
  console.log('AppGallery: иконки…');
  write(path.join(OUT, 'icon-216.png'), await resizePng(browser, SRC_ICON, 216, 216));
  write(path.join(OUT, 'icon-512.png'), await resizePng(browser, SRC_ICON, 512, 512));

  console.log('AppGallery: скриншоты 800×450…');
  for (const f of fs.readdirSync(SRC_SHOTS).filter((n) => n.endsWith('.png')).sort()) {
    write(path.join(OUT, 'screenshots', f), await resizePng(browser, path.join(SRC_SHOTS, f), 800, 450));
  }
} finally {
  await browser.close();
}
console.log('Готово.');

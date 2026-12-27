// Собирает публичные веб-страницы политики конфиденциальности и пользовательского соглашения
// из docs/PRIVACY.md и docs/TERMS.md → public/privacy.html, public/terms.html.
// Страницы попадают в dist/ и доступны по стабильным адресам (их указываем в кабинетах площадок).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function inline(t) {
  let s = esc(t);
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, href) => {
    const h = href.replace(/^PRIVACY\.md/, './privacy.html').replace(/^TERMS\.md/, './terms.html').replace(/\.md$/, '.html');
    return `<a href="${h}">${text}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  return s;
}

function mdToHtml(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^### /.test(line)) { out.push(`<h3>${inline(line.slice(4))}</h3>`); i++; continue; }
    if (/^## /.test(line)) { out.push(`<h2>${inline(line.slice(3))}</h2>`); i++; continue; }
    if (/^# /.test(line)) { out.push(`<h1>${inline(line.slice(2))}</h1>`); i++; continue; }
    if (/^\|/.test(line)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { rows.push(lines[i]); i++; }
      const cells = (r) => r.split('|').slice(1, -1).map((c) => c.trim());
      const body = rows.filter((r) => !/^\|[\s:|-]+\|?$/.test(r));
      const [head, ...rest] = body;
      out.push('<table><thead><tr>' + cells(head).map((c) => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>');
      for (const r of rest) out.push('<tr>' + cells(r).map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>');
      out.push('</tbody></table>');
      continue;
    }
    if (/^[-*] /.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*] /.test(lines[i])) { items.push(lines[i].slice(2)); i++; }
      out.push('<ul>' + items.map((t) => `<li>${inline(t)}</li>`).join('') + '</ul>');
      continue;
    }
    if (/^\d+\. /.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\. /.test(lines[i])) { items.push(lines[i].replace(/^\d+\. /, '')); i++; }
      out.push('<ol>' + items.map((t) => `<li>${inline(t)}</li>`).join('') + '</ol>');
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(#|\||[-*] |\d+\. )/.test(lines[i])) { para.push(lines[i]); i++; }
    out.push(`<p>${inline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}

const page = (title, body) => `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; background: #fdf3ee; color: #4a342f; font-family: "Segoe UI", Roboto, Arial, sans-serif; line-height: 1.55; }
  main { max-width: 860px; margin: 0 auto; padding: 28px 18px 48px; }
  h1 { color: #c9557b; font-size: 1.7rem; margin: 0 0 6px; }
  h2 { color: #b24a6e; font-size: 1.2rem; margin: 28px 0 8px; }
  h3 { font-size: 1.05rem; margin: 20px 0 6px; }
  a { color: #c9557b; }
  table { border-collapse: collapse; width: 100%; margin: 10px 0; font-size: 0.95rem; }
  th, td { border: 1px solid #efd4cb; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #fbe6e0; }
  .back { display: inline-block; margin-top: 26px; padding: 8px 16px; border-radius: 18px; background: #f48fb1; color: #fff; text-decoration: none; }
  code { background: #f7e3dc; padding: 1px 5px; border-radius: 6px; }
</style>
</head>
<body><main>
${body}
<p><a class="back" href="./">← Вернуться в игру</a></p>
</main></body>
</html>
`;

for (const [src, dst, title] of [
  ['docs/PRIVACY.md', 'public/privacy.html', 'Политика конфиденциальности — «Лапки и бантики»'],
  ['docs/TERMS.md', 'public/terms.html', 'Пользовательское соглашение — «Лапки и бантики»'],
]) {
  const md = fs.readFileSync(path.join(ROOT, src), 'utf8');
  fs.writeFileSync(path.join(ROOT, dst), page(title, mdToHtml(md)), 'utf8');
  console.log('written', dst);
}

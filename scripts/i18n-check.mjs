/**
 * Проверка локализации (v1.23): каждый вызов i18n('…') в src/ имеет английский перевод,
 * переводы не содержат кириллицы, плейсхолдеры {0}, {1}… совпадают в ключе и переводе.
 *
 * Запуск:  node scripts/i18n-check.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = path.resolve('src');
const LOCALES = path.resolve(ROOT, 'game/locales');
const CYR = /[А-Яа-яЁё]/;

function walk(dir) {
  const out = [];
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    const st = fs.statSync(p);
    if (st.isDirectory()) {
      if (path.resolve(p) === LOCALES) continue;
      out.push(...walk(p));
    } else if (f.endsWith('.ts')) out.push(p);
  }
  return out;
}

/** Ключи и значения из файлов-словарей (объектные литералы `export const EN_* = { … }`). */
function readDict(file) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const dict = new Map();
  const visit = (node) => {
    if (ts.isPropertyAssignment(node) && (ts.isStringLiteral(node.name) || ts.isIdentifier(node.name) || ts.isNumericLiteral(node.name))) {
      const key = node.name.text;
      let val = null;
      if (ts.isStringLiteral(node.initializer) || ts.isNoSubstitutionTemplateLiteral(node.initializer)) val = node.initializer.text;
      if (val !== null) {
        if (dict.has(key)) console.warn(`  ⚠ дубль ключа в ${path.basename(file)}: ${JSON.stringify(key)}`);
        dict.set(key, val);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return dict;
}

const EN = new Map();
for (const f of ['en-core.ts', 'en-data.ts', 'en-salon.ts', 'en-minigames.ts', 'en-hub.ts']) {
  for (const [k, v] of readDict(path.join(LOCALES, f))) EN.set(k, v);
}

/** Все вызовы i18n(...) в коде: ключ, число параметров, файл. */
const calls = [];
const placeholders = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => Number(m[1]));
for (const file of walk(ROOT)) {
  const src = fs.readFileSync(file, 'utf8');
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'i18n') {
      const a0 = node.arguments[0];
      if (!a0) return;
      if (ts.isStringLiteral(a0) || ts.isNoSubstitutionTemplateLiteral(a0)) {
        const params = node.arguments[1] && ts.isArrayLiteralExpression(node.arguments[1]) ? node.arguments[1].elements.length : 0;
        calls.push({ key: a0.text, params, file: path.relative(ROOT, file), line: sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1 });
      }
      // динамический ключ (например, i18n(canonicalRu(b))) — переводится по значению из словаря, пропускаем
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
}

const used = new Set();
const missing = [];
const badPlaceholders = [];
const badCyr = [];
for (const c of calls) {
  used.add(c.key);
  const en = EN.get(c.key);
  if (en === undefined) {
    missing.push(c);
    continue;
  }
  if (CYR.test(en)) badCyr.push(c);
  const kp = new Set(placeholders(c.key));
  const ep = new Set(placeholders(en));
  if ([...kp].some((i) => !ep.has(i))) badPlaceholders.push({ ...c, en });
}
const unused = [...EN.keys()].filter((k) => !used.has(k));

console.log(`Вызовов i18n(): ${calls.length}, уникальных ключей: ${used.size}`);
console.log(`Переводов в словаре: ${EN.size}`);
if (missing.length) {
  console.error(`\n✗ Без перевода (${missing.length}):`);
  for (const m of missing) console.error(`  ${m.file}:${m.line} ${JSON.stringify(m.key)}`);
}
if (badPlaceholders.length) {
  console.error(`\n✗ Расходятся плейсхолдеры (${badPlaceholders.length}):`);
  for (const m of badPlaceholders) console.error(`  ${m.file}:${m.line} ${JSON.stringify(m.key)} → ${JSON.stringify(m.en)}`);
}
if (badCyr.length) {
  console.error(`\n✗ Кириллица в переводе (${badCyr.length}):`);
  for (const m of badCyr) console.error(`  ${m.file}:${m.line} ${JSON.stringify(m.key)} → ${JSON.stringify(EN.get(m.key))}`);
}
if (unused.length) console.log(`\nℹ Не используются в коде (${unused.length}): ${unused.map((k) => JSON.stringify(k)).join(', ')}`);
const ok = !missing.length && !badPlaceholders.length && !badCyr.length;
console.log(ok ? '\n✓ Словарь полный и согласованный' : '\n✗ Есть замечания');
process.exitCode = ok ? 0 : 1;

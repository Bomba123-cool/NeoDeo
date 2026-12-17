// Проверка переводов: интерфейс (t(), pl()) и учебный контент (украинский и английский).
//   node scripts/check-i18n.mjs                — всё (запускается из npm run test:content)
//   node scripts/check-i18n.mjs ui [файлы…]    — только интерфейс, можно указать файлы из src/
//   node scripts/check-i18n.mjs content        — только учебный контент
//   node scripts/check-i18n.mjs chunk <путь>   — одна часть словаря (src/i18n/…/*.js)
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  ROOT, UI_TARGETS, CONTENT_LANGS, contentByFile, contentDir, chunkName,
  uiFiles, scanUi, uiChunkPath, readDict,
} from './lib/i18n-files.mjs';

const [mode = 'all', ...args] = process.argv.slice(2);
const errors = [];
const warns = [];
const MAX = 15;

const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const count = (s, re) => (String(s).match(re) || []).length;

// Перевод должен сохранять служебную разметку
function checkPair(where, key, val, { ui, isPlural }) {
  if (isPlural) {
    const n = val.split('|').length;
    const need = ui === 'en' ? 2 : 3;
    if (n !== need) errors.push(`${where}: «${key}» — нужно ${need} формы через «|», а не ${n}`);
    return;
  }
  if (vars(key) !== vars(val)) errors.push(`${where}: «${key.slice(0, 50)}» — в переводе другие подстановки {…}: ${vars(val) || 'нет'} вместо ${vars(key)}`);
  if (count(key, /___/g) !== count(val, /___/g)) errors.push(`${where}: «${key.slice(0, 50)}» — в переводе другое число пропусков ___`);
  if (count(key, /\*\*/g) !== count(val, /\*\*/g)) warns.push(`${where}: «${key.slice(0, 50)}» — разное число выделений **`);
}

async function checkChunk(path, keys, ui) {
  if (!keys.length && !existsSync(join(ROOT, path))) return;
  if (!existsSync(join(ROOT, path))) { errors.push(`${path}: нет файла (запустите node scripts/i18n-sync.mjs)`); return; }
  const d = await readDict(path);
  const missing = keys.filter((k) => !d[k]);
  const extra = Object.keys(d).filter((k) => !keys.includes(k));
  if (missing.length) errors.push(`${path}: нет перевода у ${missing.length} фраз, например: ${missing.slice(0, 3).map((k) => `«${k.slice(0, 50)}»`).join(', ')}`);
  if (extra.length) errors.push(`${path}: ${extra.length} лишних ключей (ключ изменён при переводе или фраза ушла из кода): ${extra.slice(0, 3).map((k) => `«${k.slice(0, 50)}»`).join(', ')}`);
  for (const k of keys) if (d[k]) checkPair(path, k, d[k], { ui, isPlural: path.includes('/ui/') && /^[^|]+\|[^|]+\|[^|]+$/.test(k) });
}

async function checkUi(files) {
  for (const f of files) {
    const { keys, loose, bad } = scanUi(f);
    for (const b of bad) errors.push(`${f}: ${b}`);
    if (loose.length) errors.push(`${f}: строки без t() (${loose.length}):\n      ${loose.slice(0, MAX).join('\n      ')}`);
    for (const ui of UI_TARGETS) await checkChunk(uiChunkPath(ui, f), keys, ui);
  }
}

async function checkContent() {
  for (const [course, uis] of Object.entries(CONTENT_LANGS)) {
    const byFile = await contentByFile(course);
    for (const ui of uis) {
      for (const [f, keys] of Object.entries(byFile)) await checkChunk(`${contentDir(ui, course)}/${chunkName(f)}.js`, keys, ui);
    }
  }
}

async function checkOneChunk(path) {
  const m = path.match(/src\/i18n\/(ui|content)\/(uk|en)\/(.+)\.js$/);
  if (!m) { console.error('Укажите путь вида src/i18n/ui/uk/pages-Home.js или src/i18n/content/uk/nl/grammar.js'); process.exit(1); }
  const [, kind, ui, rest] = m;
  if (kind === 'ui') {
    const f = uiFiles().find((x) => uiChunkPath(ui, x).endsWith(`/${rest}.js`));
    if (!f) { errors.push(`${path}: нет такого файла интерфейса`); return; }
    await checkChunk(path, scanUi(f).keys, ui);
  } else {
    const [course, name] = rest.split('/');
    const byFile = await contentByFile(course);
    const f = Object.keys(byFile).find((x) => chunkName(x) === name);
    await checkChunk(path, byFile[f] || [], ui);
  }
}

if (mode === 'chunk') await checkOneChunk(args[0] || '');
if (mode === 'all' || mode === 'ui') await checkUi(args.length ? args : uiFiles());
if (mode === 'all' || mode === 'content') await checkContent();

if (warns.length) console.log(`Предупреждения (${warns.length}):\n  ${warns.slice(0, 40).join('\n  ')}`);
if (errors.length) {
  console.log(`❌ Переводы: ошибок ${errors.length}\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log('✅ Переводы в порядке');

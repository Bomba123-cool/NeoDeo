// Общие функции для словарей переводов: поиск фраз интерфейса в коде и строк учебного контента.
// Используется в scripts/i18n-sync.mjs (создать/обновить заготовки словарей)
// и scripts/check-i18n.mjs (проверка полноты, часть npm run test:content).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseSync } from 'rolldown/utils';
import { CONTENT_LANGS, CYR } from '../../src/data/localize.js';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const UI_TARGETS = ['uk', 'en'];

/* ===================== Учебный контент ===================== */
// Файлы курса в порядке подключения. Строка относится к первому файлу, где встретилась.
export const CONTENT_SOURCES = {
  nl: ['a1', 'levels', 'extra', 'vocab', 'grammar', 'texts', 'songs'].map((f) => `src/data/${f}.js`),
  en: ['words-a1', 'words-a2', 'words-b1', 'words-b2', 'levels', 'grammar', 'texts'].map((f) => `src/data/en/${f}.js`),
};
export { CONTENT_LANGS };
export const contentDir = (ui, course) => `src/i18n/content/${ui}/${course}`;
export const chunkName = (file) => file.split('/').pop().replace(/\.js$/, '');

// Строки с кириллицей из модуля данных. В словах тем [слово, перевод, произношение]
// произношение не переводится (для украинского оно пересчитывается автоматически).
export async function contentStringsOf(file) {
  const mod = await import(pathToFileURL(join(ROOT, file)).href);
  const isSongs = file.endsWith('/songs.js');
  const acc = [];
  const seen = new Set();
  const add = (s) => { if (CYR.test(s) && !seen.has(s)) { seen.add(s); acc.push(s); } };
  const walk = (v) => {
    if (typeof v === 'string') add(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v)) {
        if (k === 'words' && !isSongs && Array.isArray(x) && x.every(Array.isArray)) x.forEach((w) => walk(w[1]));
        else walk(x);
      }
    }
  };
  walk(Object.values(mod));
  return acc;
}

// { файл: [строки] } без повторов между файлами
export async function contentByFile(course) {
  const out = {};
  const all = new Set();
  for (const f of CONTENT_SOURCES[course]) {
    out[f] = (await contentStringsOf(f)).filter((s) => !all.has(s));
    out[f].forEach((s) => all.add(s));
  }
  return out;
}

/* ===================== Интерфейс ===================== */
// Эти файлы не проверяются: учебный контент (у него свои словари), картинки (ключи — русские
// слова), сам модуль переводов и админка (ею пользуется только владелец сайта).
const UI_SKIP = [
  /^src\/data\/talks\.js$/, // переводы внутри файла, полноту проверяет scripts/check-path.mjs
  /^src\/i18n\//,
  /^src\/data\/(a1|levels|extra|vocab|grammar|texts|songs|pictures|localize|split|nl)\.js$/,
  /^src\/data\/en\//,
  /^src\/pages\/Admin\.jsx$/,
];
export function uiFiles() {
  const out = [];
  (function walk(dir) {
    for (const f of readdirSync(join(ROOT, dir))) {
      const p = `${dir}/${f}`;
      if (statSync(join(ROOT, p)).isDirectory()) walk(p);
      else if (/\.(js|jsx)$/.test(f) && !UI_SKIP.some((r) => r.test(p))) out.push(p);
    }
  })('src');
  return out.sort();
}
export const uiChunkName = (file) => file.replace(/^src\//, '').replace(/\.(js|jsx)$/, '').replace(/\//g, '-');
export const uiChunkPath = (lang, file) => `src/i18n/ui/${lang}/${uiChunkName(file)}.js`;

const strOf = (n) => (n?.type === 'Literal' && typeof n.value === 'string' ? n.value
  : n?.type === 'TemplateLiteral' && n.expressions.length === 0 ? n.quasis[0].value.cooked : null);

// Разбор файла интерфейса: фразы для словаря и строки, которые забыли обернуть в t()
export function scanUi(file) {
  const src = readFileSync(join(ROOT, file), 'utf8');
  const { program, errors } = parseSync(file, src, { lang: file.endsWith('.jsx') ? 'jsx' : 'js' });
  const lineOf = (pos) => src.slice(0, pos).split('\n').length;
  const lines = src.split('\n');
  const ignored = (pos) => /i18n-ignore/.test(lines[lineOf(pos) - 1] || '');
  const keys = [];
  const loose = [];
  const bad = [];
  if (errors?.length) return { keys, loose, bad: errors.map((e) => `синтаксис: ${e.message}`), src };
  const skip = new Set();
  const visit = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(visit); return; }
    if (n.type === 'CallExpression' && n.callee?.type === 'Identifier') {
      const name = n.callee.name;
      if (name === 't' && n.arguments.length) {
        const s = strOf(n.arguments[0]);
        if (s != null) { keys.push(s); skip.add(n.arguments[0]); }
        else if (!ignored(n.start)) bad.push(`строка ${lineOf(n.start)}: t() принимает только готовую строку, без \${…}`);
      }
      if ((name === 'pl' || name === 'plural') && n.arguments.length === 4) {
        const forms = n.arguments.slice(1).map(strOf);
        if (forms.every((x) => x != null)) { keys.push(forms.join('|')); n.arguments.slice(1).forEach((a) => skip.add(a)); }
      }
    }
    if (!skip.has(n) && !ignored(n.start ?? 0)) {
      if (n.type === 'Literal' && typeof n.value === 'string' && CYR.test(n.value)) loose.push(`строка ${lineOf(n.start)}: «${n.value.slice(0, 60)}»`);
      if (n.type === 'JSXText' && CYR.test(n.value)) loose.push(`строка ${lineOf(n.start)}: «${n.value.trim().slice(0, 60)}»`);
      if (n.type === 'TemplateElement' && CYR.test(n.value.cooked || '')) loose.push(`строка ${lineOf(n.start)}: «${n.value.cooked.trim().slice(0, 60)}»`);
    }
    for (const [k, v] of Object.entries(n)) if (k !== 'parent' && v && typeof v === 'object') visit(v);
  };
  visit(program);
  return { keys: [...new Set(keys)], loose, bad, src };
}

/* ===================== Файлы словарей ===================== */
export async function readDict(path) {
  const full = join(ROOT, path);
  if (!existsSync(full)) return {};
  // ?t= — чтобы Node не отдал старую версию из кэша модулей
  return (await import(`${pathToFileURL(full).href}?t=${Date.now()}`)).default || {};
}

export function dictSource(header, keys, values) {
  const body = keys.map((k) => `  ${JSON.stringify(k)}: ${JSON.stringify(values[k] ?? '')},`).join('\n');
  return `${header}\nexport default {\n${body}\n};\n`;
}

export const rel = (p) => relative(ROOT, p);

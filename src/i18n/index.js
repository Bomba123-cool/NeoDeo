// Язык интерфейса сайта (на каком языке объяснения): русский, украинский или английский.
// Не путать с изучаемым языком (data/course.js).
//
// Как переводить интерфейс:
//   t('Русская фраза')                 — ключ это сама русская фраза; перевод лежит в i18n/ui/<язык>.js
//   t('Привет, {name}!', { name })     — подстановки в фигурных скобках
//   t('Нажмите {b}', { b: <b>…</b> })  — если подставляется разметка, вернётся массив для JSX
//   pl(n, 'слово', 'слова', 'слов')    — число и слово в нужной форме (в словаре ключ «слово|слова|слов»)
// Русский — исходный язык: его словаря нет, фраза показывается как есть.
// Полноту словарей проверяет npm run test:content (scripts/check-i18n.mjs).
// Выбор хранится в localStorage и в настройках профиля; при смене языка страница перезагружается.
import { Fragment, createElement } from 'react';

const KEY = 'neodeo:ui';

export const UI_LANGS = {
  ru: { id: 'ru', name: 'Русский', short: 'РУ', flag: '🇷🇺', locale: 'ru-RU' },
  uk: { id: 'uk', name: 'Українська', short: 'УК', flag: '🇺🇦', locale: 'uk-UA' },
  en: { id: 'en', name: 'English', short: 'EN', flag: '🇬🇧', locale: 'en-GB' },
};

function storage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

// Язык браузера — только для нового посетителя. Тот, у кого уже есть прогресс
// (сайт раньше был только на русском), остаётся на русском, пока сам не сменит.
function guess() {
  const ls = storage();
  try { if (ls?.getItem('neodeo:v3') || ls?.getItem('neodeo:v2')) return 'ru'; } catch { /* приватный режим */ }
  const list = typeof navigator !== 'undefined' ? [...(navigator.languages || []), navigator.language] : [];
  for (const l of list) {
    const code = String(l || '').toLowerCase().slice(0, 2);
    if (code === 'uk') return 'uk';
    if (code === 'ru' || code === 'be' || code === 'kk') return 'ru';
    if (code === 'en') return 'en';
  }
  return list.length ? 'en' : 'ru';
}

function readUi() {
  try {
    const v = storage()?.getItem(KEY);
    if (UI_LANGS[v]) return v;
  } catch { /* приватный режим */ }
  return guess();
}

export const UI = readUi();
export const UI_LANG = UI_LANGS[UI];

// Был ли язык интерфейса выбран явно
export const uiChosen = () => { try { return !!storage()?.getItem(KEY); } catch { return true; } };

export function saveUi(lang) {
  if (!UI_LANGS[lang]) return;
  try { storage()?.setItem(KEY, lang); } catch { /* приватный режим */ }
}

const DICT = UI === 'uk' ? (await import('./ui/uk.js')).default
  : UI === 'en' ? (await import('./ui/en.js')).default
    : null;

if (typeof document !== 'undefined') document.documentElement.lang = UI;

const VAR = /\{(\w+)\}/g;
const isNode = (v) => v !== null && typeof v === 'object';

// Перевод фразы интерфейса
export function t(src, vars) {
  const s = (DICT && DICT[src]) || src;
  if (!vars) return s;
  if (!Object.values(vars).some(isNode)) return s.replace(VAR, (m, k) => (k in vars ? String(vars[k]) : m));
  // Подстановка разметки: собираем массив для JSX
  const out = [];
  let last = 0;
  for (const m of s.matchAll(VAR)) {
    if (m.index > last) out.push(s.slice(last, m.index));
    out.push(m[1] in vars ? createElement(Fragment, { key: `${m[1]}${m.index}` }, vars[m[1]]) : m[0]);
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

// Формы множественного числа. В словаре хранятся через «|»:
//   русский и украинский — 3 формы (1 / 2–4 / 5+), английский — 2 (1 / остальное).
const rules = new Intl.PluralRules(UI_LANG.locale);
export function plural(n, one, few, many) {
  const key = `${one}|${few}|${many}`;
  const forms = ((DICT && DICT[key]) || key).split('|');
  const cat = rules.select(Math.abs(n));
  if (forms.length === 2) return cat === 'one' ? forms[0] : forms[1];
  if (cat === 'one') return forms[0];
  if (cat === 'few') return forms[1];
  if (cat === 'many') return forms[2];
  return forms[1]; // дробные числа: «1,5 часа»
}
export const pl = (n, one, few, many) => `${n} ${plural(n, one, few, many)}`;

// Числа и даты в формате выбранного языка
export const fmtNum = (n) => Number(n).toLocaleString(UI_LANG.locale);
export const fmtDate = (d, opts) => new Date(d).toLocaleDateString(UI_LANG.locale, opts);

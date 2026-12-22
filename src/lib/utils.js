// Общие утилиты без зависимостей от React
import { COURSE } from '../data/course.js';
import { t } from '../i18n/index.js';

// Формы множественного числа зависят от языка интерфейса — см. i18n/index.js
export { plural, pl } from '../i18n/index.js';

export function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const sample = (arr, n, rnd) => shuffle(arr, rnd).slice(0, n);
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));


// Даты в формате YYYY-MM-DD
export const ymd = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => ymd(new Date());
export function addDays(day, n) {
  const [y, m, d] = day.split('-').map(Number);
  return ymd(new Date(y, m - 1, d + n));
}
export function daysBetween(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}
// День по Амстердаму — общий для «Вызова дня» у всех пользователей
export function amsterdamDay() {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch {
    return today();
  }
}
export const fmtTime = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const userTimezone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Amsterdam'; } catch { return 'Europe/Amsterdam'; }
};

// Детерминированный генератор: «Вызов дня» одинаков для всех
export function seeded(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Сравнение введённого ответа: регистр, пунктуация и диакритика не важны
export const normalize = (s) =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, "'")
    .replace(/[.,!?¿¡…"«»:;()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function lev(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp;
    }
  }
  return prev[b.length];
}

// Проверка письменного ответа: 'exact' | 'article' (забыт артикль) | 'typo' | 'de-het' (слово верное, артикль не тот) | 'wrong'
export function checkTyped(input, answers) {
  const got = normalize(input);
  if (!got) return 'wrong';
  const list = (Array.isArray(answers) ? answers : [answers]).map(normalize);
  if (list.includes(got)) return 'exact';
  const noArt = (s) => s.replace(/^(de|het)\s+/, '');
  if (list.some((a) => noArt(a) !== a && noArt(a) === got)) return 'article';
  const tol = (len) => (len >= 12 ? 2 : len >= 5 ? 1 : 0);
  // de вместо het — не опечатка: у длинных слов разница в две буквы раньше проходила как «почти правильно»
  const art = (s) => /^(de|het)\s/.exec(s)?.[1] || '';
  const swapped = (a) => !!art(a) && !!art(got) && art(a) !== art(got);
  if (list.some((a) => !swapped(a) && lev(a, got) <= tol(a.length))) return 'typo';
  if (list.some((a) => swapped(a) && lev(noArt(a), noArt(got)) <= tol(noArt(a).length))) return 'de-het';
  return 'wrong';
}

// Подсветка артикля: возвращает { art, rest }
export function splitArticle(nl) {
  const m = /^(de|het)\s+(.+)$/.exec(nl);
  return m ? { art: m[1], rest: m[2] } : { art: null, rest: nl };
}

export const stripArticle = (nl) => nl.replace(/^(de|het|een)\s+/i, '');

export const greeting = (h = new Date().getHours()) => {
  const [night, morning, day, evening] = COURSE.greeting;
  return h < 5 ? [night, t('Доброй ночи')] : h < 12 ? [morning, t('Доброе утро')] : h < 18 ? [day, t('Добрый день')] : [evening, t('Добрый вечер')];
};

export function debounce(fn, ms) {
  let t;
  const d = (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  d.flush = (...args) => { clearTimeout(t); fn(...args); };
  d.cancel = () => clearTimeout(t);
  return d;
}

export const cx = (...a) => a.filter(Boolean).join(' ');

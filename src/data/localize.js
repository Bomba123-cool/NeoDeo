// Учебный контент на других языках объяснений (украинский, английский).
// Исходный контент написан по-русски (src/data/…). Переводы лежат в словарях
// src/i18n/content/<язык>/<курс>/*.js: ключ — русская строка, значение — перевод.
// Перевод применяется при сборке — ДО деления курса на бесплатную и платную части
// (data/split.js), поэтому переводы платных уроков попадают только в платные пакеты
// на сервере, а словари целиком в файлы сайта не попадают.
// Используется в vite.config.js и scripts/lib/virtual-course.mjs.

// Какие курсы на какие языки переведены (русский — исходный)
export const CONTENT_LANGS = { nl: ['uk', 'en'], en: ['uk'] };

// Ключи курсов: nl, en — с русского (так пакеты назывались и раньше); nl-uk, en-uk, nl-en
export const COURSE_KEYS = ['nl', 'en', ...Object.entries(CONTENT_LANGS).flatMap(([c, uis]) => uis.map((u) => `${c}-${u}`))];
export function parseCourseKey(key) {
  const [course, ui = 'ru'] = String(key).split('-');
  return { course, ui };
}

export const CYR = /[А-Яа-яЁёІіЇїЄєҐґ]/;

// Примерное произношение (русскими буквами) → украинскими буквами.
// «и» → «і», «ы» → «и», «э» → «е», «е» в начале слова или после гласной → «є»,
// «ё» → «йо»/«ьо», «г» (взрывной, как в английском good) → «ґ», «ъ» → апостроф.
const VOW = 'аеёиоуыэюяіїєАЕЁИОУЫЭЮЯІЇЄ';
export function ukPhonetic(s) {
  let out = '';
  const chars = [...String(s)];
  // предыдущая буква без учёта знаков ударения
  const prevLetter = (i) => { for (let j = i - 1; j >= 0; j--) if (!/[̀-ͯ]/.test(chars[j])) return chars[j]; return ''; };
  chars.forEach((c, i) => {
    const lower = c.toLowerCase();
    const up = c !== lower;
    const p = prevLetter(i);
    const afterCons = p && /[а-яёa-z]/i.test(p) && !VOW.includes(p) && p !== 'ь' && p !== 'ъ' && p !== 'й';
    let r;
    switch (lower) {
      case 'и': r = 'і'; break;
      case 'ы': r = 'и'; break;
      case 'э': r = 'е'; break;
      case 'е': r = afterCons ? 'е' : 'є'; break;
      case 'ё': r = afterCons ? 'ьо' : 'йо'; break;
      case 'г': r = 'ґ'; break;
      case 'ъ': r = '’'; break;
      default: r = lower;
    }
    out += up ? r[0].toUpperCase() + r.slice(1) : r;
  });
  return out;
}

// Применяет словарь к курсу. missing — куда сложить строки без перевода
// (в сборке они остаются по-русски; npm run test:content такие строки не пропустит).
export function localizeCourse(C, songs, ui, dict, missing = new Set()) {
  if (ui === 'ru') return { C, songs };
  const tr = (s) => {
    if (typeof s !== 'string' || !CYR.test(s)) return s;
    const v = dict[s];
    if (typeof v === 'string' && v) return v;
    missing.add(s);
    return s;
  };
  const walk = (v) => {
    if (typeof v === 'string') return tr(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  // Слова тем: [слово, перевод, произношение] → [слово, перевод, произношение, русский перевод].
  // Русский перевод нужен только для подбора картинки (data/pictures.js).
  const word = ([w, ru, pr = '']) => [w, tr(ru), ui === 'uk' && pr ? ukPhonetic(pr) : '', ru];
  const { TOPICS_RAW, ...rest } = C;
  const out = { ...walk(rest), TOPICS_RAW: TOPICS_RAW.map((t) => ({ ...walk({ ...t, words: [] }), words: t.words.map(word) })) };
  return { C: out, songs: walk(songs) };
}

// Строки курса, которым нужен перевод: всё с кириллицей, кроме произношения слов
export function courseStrings(C, songs) {
  const acc = new Set();
  const walk = (v) => {
    if (typeof v === 'string') { if (CYR.test(v)) acc.add(v); }
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk({ ...C, TOPICS_RAW: C.TOPICS_RAW.map((t) => ({ ...t, words: t.words.map(([, ru]) => ru) })) });
  walk(songs);
  return acc;
}

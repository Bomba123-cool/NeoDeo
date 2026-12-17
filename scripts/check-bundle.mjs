// Проверяет собранный сайт (dist): платных уроков NeoDeo Plus в нём быть не должно.
// Запуск после сборки: npm run build && npm run test:bundle
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { COURSE_KEYS } from '../src/data/localize.js';

const dist = new URL('../dist/', import.meta.url).pathname;
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|html|css|json)$/.test(f)) files.push(p);
  }
})(dist);
if (!files.length) { console.error('Нет папки dist — сначала npm run build'); process.exit(1); }
const site = files.map((f) => readFileSync(f, 'utf8')).join('\n');

// Длинные строки, удобные для поиска: без кавычек и переносов (их сборщик может экранировать)
const strings = (obj, acc = new Set()) => {
  if (typeof obj === 'string') { if (obj.length >= 25 && !/["'\\\n`]/.test(obj)) acc.add(obj); }
  else if (obj && typeof obj === 'object') for (const v of Object.values(obj)) strings(v, acc);
  return acc;
};

let failed = 0;
// Открытые строки всех вариантов курса: в платном пакете с переводом могут остаться
// русские исходники (для подбора картинок), которые в русском варианте и так открыты
const courses = {};
for (const lang of COURSE_KEYS) courses[lang] = await import(`./lib/virtual-course.mjs?lang=${lang}`);
const open = new Set(Object.values(courses).flatMap(({ free, catalog }) => [...strings(free), ...strings(catalog)]));
for (const lang of COURSE_KEYS) {
  const { free, pack } = courses[lang];
  const secret = [...strings(pack)].filter((s) => ![...open].some((o) => o.includes(s)));
  const control = [...strings(free)].slice(0, 50);
  const seen = control.filter((s) => site.includes(s)).length;
  const leaked = secret.filter((s) => site.includes(s));
  console.log(`${lang}: проверено ${secret.length} строк платной части; контроль бесплатной части ${seen}/${control.length}`);
  if (seen < control.length * 0.9) { console.log('  ✗ проверка не работает: бесплатные строки не находятся в сборке'); failed++; }
  if (leaked.length) { console.log(`  ✗ в сборку попали платные уроки (${leaked.length}), например: «${leaked[0].slice(0, 60)}»`); failed++; }
}
if (failed) process.exit(1);
console.log('✅ Платных уроков в сборке нет');

// Готовит платную часть курса (NeoDeo Plus) для загрузки на сервер — для каждого курса
// и языка объяснений: nl, en (с русского), nl-uk, en-uk, nl-en (см. src/data/localize.js).
// Пакеты nl-uk, en-uk, nl-en требуют миграции 0006_ui_languages.sql.
// Запуск: npm run premium:pack — создаёт .premium/upload.sql (папка не попадает в git).
// Загрузка в базу (нужен вход в Supabase CLI):
//   npx supabase@3.5.0 db query --remote=<ref> --yes -f .premium/upload.sql
// Сайт сам заметит новую версию и перекачает уроки у подписчиков.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { COURSE_KEYS } from '../src/data/localize.js';

const out = fileURLToPath(new URL('../.premium/', import.meta.url));
const TAG = '$neodeo_pack$';
const rows = [];
for (const lang of COURSE_KEYS) {
  const { pack, missing } = await import(`./lib/virtual-course.mjs?lang=${lang}`);
  if (missing.size) throw new Error(`${lang}: нет перевода у ${missing.size} строк — сначала npm run test:content`);
  const json = JSON.stringify(pack);
  if (json.includes(TAG)) throw new Error('В уроках встретилась служебная строка $neodeo_pack$');
  const version = createHash('sha256').update(json).digest('hex').slice(0, 16);
  rows.push({ lang, version, json });
  console.log(`${lang}: версия ${version}, ${(json.length / 1024).toFixed(0)} КБ — тем ${pack.TOPICS_RAW.length}, грамматики ${pack.GRAMMAR.length}, текстов ${pack.TEXTS.length}, песен ${pack.SONGS.length}`);
}

const sql = [
  '-- Сгенерировано scripts/premium-pack.mjs. Не редактировать вручную.',
  'begin;',
  ...rows.map(({ lang, version, json }) =>
    `insert into private.premium_packs (lang, version, data) values ('${lang}', '${version}', ${TAG}${json}${TAG}::jsonb)\n` +
    '  on conflict (lang) do update set version = excluded.version, data = excluded.data, updated_at = now();'),
  "select lang, version, pg_size_pretty(pg_column_size(data)::bigint) as size from private.premium_packs order by lang;",
  'commit;',
  '',
].join('\n');
mkdirSync(out, { recursive: true });
writeFileSync(`${out}upload.sql`, sql);
console.log('\nГотово: .premium/upload.sql');

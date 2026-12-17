// Создаёт и обновляет заготовки словарей переводов (украинский и английский).
//   node scripts/i18n-sync.mjs                    — интерфейс и учебный контент
//   node scripts/i18n-sync.mjs ui [файлы…]        — только интерфейс (можно указать файлы из src/)
//   node scripts/i18n-sync.mjs content            — только учебный контент
// Новые фразы добавляются с пустым переводом "", исчезнувшие из кода — удаляются,
// готовые переводы сохраняются. Пустые переводы находит npm run test:content.
import { mkdirSync, writeFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import {
  ROOT, UI_TARGETS, CONTENT_LANGS, contentByFile, contentDir, chunkName,
  uiFiles, scanUi, uiChunkPath, readDict, dictSource,
} from './lib/i18n-files.mjs';

const [mode = 'all', ...only] = process.argv.slice(2);
const write = (path, text) => { mkdirSync(dirname(join(ROOT, path)), { recursive: true }); writeFileSync(join(ROOT, path), text); };

// Индекс словаря: собирает части; пустые переводы не затирают готовые из других частей
function writeIndex(dir, file) {
  const parts = existsSync(join(ROOT, dir)) ? readdirSync(join(ROOT, dir)).filter((f) => f.endsWith('.js') && f !== 'index.js').sort() : [];
  const rel = file.endsWith('/index.js') ? './' : `./${dir.split('/').pop()}/`;
  const lines = [
    '// Сгенерировано scripts/i18n-sync.mjs — не редактировать вручную.',
    ...parts.map((p, i) => `import p${i} from '${rel}${p}';`),
    '',
    'const dict = {};',
    `for (const part of [${parts.map((_, i) => `p${i}`).join(', ')}]) for (const [k, v] of Object.entries(part)) if (v) dict[k] = v;`,
    'export default dict;',
    '',
  ];
  write(file, lines.join('\n'));
}

let added = 0, removed = 0;
async function syncChunk(path, header, keys) {
  const old = await readDict(path);
  added += keys.filter((k) => !(k in old)).length;
  removed += Object.keys(old).filter((k) => !keys.includes(k)).length;
  if (!keys.length) { if (existsSync(join(ROOT, path))) rmSync(join(ROOT, path)); return; }
  write(path, dictSource(header, keys, old));
}

if (mode === 'all' || mode === 'ui') {
  const files = only.length ? only.map((f) => f.replace(/^\.\//, '')) : uiFiles();
  for (const f of files) {
    const { keys, bad } = scanUi(f);
    if (bad.length) console.log(`${f}:\n  ${bad.join('\n  ')}`);
    for (const lang of UI_TARGETS) {
      await syncChunk(uiChunkPath(lang, f), `// Перевод интерфейса (${lang}) для ${f}. Ключ — русская фраза из t() или формы pl() через «|».`, keys);
    }
  }
  // Части словаря от удалённых файлов
  if (!only.length) {
    const live = new Set(files.map((f) => uiChunkPath('x', f).split('/').pop()));
    for (const lang of UI_TARGETS) {
      const dir = join(ROOT, `src/i18n/ui/${lang}`);
      if (existsSync(dir)) for (const p of readdirSync(dir)) if (!live.has(p)) { rmSync(join(dir, p)); console.log(`удалён ${lang}/${p}`); }
    }
  }
  for (const lang of UI_TARGETS) writeIndex(`src/i18n/ui/${lang}`, `src/i18n/ui/${lang}.js`);
}

if (mode === 'all' || mode === 'content') {
  for (const [course, uis] of Object.entries(CONTENT_LANGS)) {
    const byFile = await contentByFile(course);
    for (const ui of uis) {
      const dir = contentDir(ui, course);
      for (const [f, keys] of Object.entries(byFile)) {
        await syncChunk(`${dir}/${chunkName(f)}.js`, `// Перевод учебного контента (${ui}) для ${f}. Ключ — русская строка, значение — перевод.`, keys);
      }
      writeIndex(dir, `${dir}/index.js`);
    }
  }
}
console.log(`Готово: добавлено фраз ${added}, удалено ${removed}`);

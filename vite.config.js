import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { splitCourse } from './src/data/split.js';
import { localizeCourse, parseCourseKey } from './src/data/localize.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const COURSE_FILES = { nl: 'src/data/nl.js', en: 'src/data/en/index.js' };
const SONG_FILES = { nl: 'src/data/songs.js' };
const DICT_DIR = (ui, course) => `src/i18n/content/${ui}/${course}/index.js`;

// Курс делится на бесплатную часть и платную (NeoDeo Plus), см. src/data/split.js.
//  • virtual:neodeo-course/<курс> — бесплатные уроки и витрина платных (только названия).
//  • virtual:neodeo-pack/<курс>   — платные уроки; нужны только локальному тестовому серверу.
// <курс> — изучаемый язык и язык объяснений: nl, en (с русского), nl-uk, en-uk, nl-en.
// Переводы контента (src/data/localize.js) применяются до деления на части, поэтому
// переводы платных уроков тоже попадают только в платный пакет.
// В сборке курс считается заранее в Node, и в файлы сайта попадают только готовые
// бесплатные данные. Платная часть в сборке всегда пустая: её выдаёт сервер.
function neodeoCourse() {
  let command = 'serve';
  const PREFIX = /^virtual:neodeo-(course|pack)\/((?:nl|en)(?:-(?:uk|en))?)$/;
  return {
    name: 'neodeo-course',
    configResolved(c) { command = c.command; },
    resolveId(id) { return PREFIX.test(id) ? `\0${id}` : null; },
    async load(id) {
      const m = id.startsWith('\0') && id.slice(1).match(PREFIX);
      if (!m) return null;
      const [, kind, key] = m;
      const { course, ui } = parseCourseKey(key);
      if (command === 'serve') {
        const songs = SONG_FILES[course] ? `import { SONGS } from '/${SONG_FILES[course]}';` : 'const SONGS = [];';
        const dict = ui === 'ru' ? 'const DICT = {};' : `import DICT from '/${DICT_DIR(ui, course)}';`;
        return [
          `import * as C0 from '/${COURSE_FILES[course]}';`,
          songs,
          dict,
          "import { splitCourse } from '/src/data/split.js';",
          "import { localizeCourse } from '/src/data/localize.js';",
          `const L = localizeCourse(C0, SONGS, '${ui}', DICT);`,
          'const s = splitCourse(L.C, L.songs);',
          kind === 'course' ? 'export const free = s.free; export const catalog = s.catalog;' : 'export const pack = s.pack;',
        ].join('\n');
      }
      if (kind === 'pack') return 'export const pack = null;';
      const imp = (f) => import(pathToFileURL(`${root}${f}`).href);
      const C = await imp(COURSE_FILES[course]);
      const songs = SONG_FILES[course] ? (await imp(SONG_FILES[course])).SONGS : [];
      const dict = ui === 'ru' ? {} : (await imp(DICT_DIR(ui, course))).default;
      const missing = new Set();
      const L = localizeCourse(C, songs, ui, dict, missing);
      if (missing.size) this.warn(`${key}: без перевода ${missing.size} строк — останутся по-русски (npm run test:content)`);
      const { free, catalog } = splitCourse(L.C, L.songs);
      return `export const free = ${JSON.stringify(free)};\nexport const catalog = ${JSON.stringify(catalog)};`;
    },
  };
}

// Content-Security-Policy добавляется только в сборку: GitHub Pages не умеет
// отдавать заголовки, поэтому политика живёт в <meta>. В режиме разработки
// Vite вставляет встроенные скрипты, и строгая политика ему мешала бы.
function csp(env) {
  let supa = '';
  try { if (env.VITE_SUPABASE_URL) supa = new URL(env.VITE_SUPABASE_URL).origin; } catch { /* пусто */ }
  const connect = ["'self'", supa, supa && supa.replace(/^https:/, 'wss:')].filter(Boolean).join(' ');
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    `img-src 'self' data: blob:${supa ? ` ${supa}` : ''}`,
    "font-src 'self'",
    `connect-src ${connect}`,
    "media-src 'self' blob:",
    // Встроенные видео песен в разделе «Музыка»
    "frame-src https://www.youtube-nocookie.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'upgrade-insecure-requests',
  ].join('; ');
  return {
    name: 'neodeo-csp',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<!--CSP-->', `<meta http-equiv="Content-Security-Policy" content="${policy}" />`),
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: './',
    publicDir: 'static',
    plugins: [react(), neodeoCourse(), csp(env)],
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 1000,
    },
  };
});

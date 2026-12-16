import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { splitCourse } from './src/data/split.js';

const root = fileURLToPath(new URL('.', import.meta.url));
const COURSE_FILES = { nl: 'src/data/nl.js', en: 'src/data/en/index.js' };
const SONG_FILES = { nl: 'src/data/songs.js' };

// Курс делится на бесплатную часть и платную (NeoDeo Plus), см. src/data/split.js.
//  • virtual:neodeo-course/<язык> — бесплатные уроки и витрина платных (только названия).
//  • virtual:neodeo-pack/<язык>   — платные уроки; нужны только локальному тестовому серверу.
// В сборке курс считается заранее в Node, и в файлы сайта попадают только готовые
// бесплатные данные. Платная часть в сборке всегда пустая: её выдаёт сервер.
function neodeoCourse() {
  let command = 'serve';
  const PREFIX = /^virtual:neodeo-(course|pack)\/(nl|en)$/;
  return {
    name: 'neodeo-course',
    configResolved(c) { command = c.command; },
    resolveId(id) { return PREFIX.test(id) ? `\0${id}` : null; },
    async load(id) {
      const m = id.startsWith('\0') && id.slice(1).match(PREFIX);
      if (!m) return null;
      const [, kind, lang] = m;
      if (command === 'serve') {
        const songs = SONG_FILES[lang] ? `import { SONGS } from '/${SONG_FILES[lang]}';` : 'const SONGS = [];';
        return [
          `import * as C from '/${COURSE_FILES[lang]}';`,
          songs,
          "import { splitCourse } from '/src/data/split.js';",
          'const s = splitCourse(C, SONGS);',
          kind === 'course' ? 'export const free = s.free; export const catalog = s.catalog;' : 'export const pack = s.pack;',
        ].join('\n');
      }
      if (kind === 'pack') return 'export const pack = null;';
      const C = await import(pathToFileURL(`${root}${COURSE_FILES[lang]}`).href);
      const songs = SONG_FILES[lang] ? (await import(pathToFileURL(`${root}${SONG_FILES[lang]}`).href)).SONGS : [];
      const { free, catalog } = splitCourse(C, songs);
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

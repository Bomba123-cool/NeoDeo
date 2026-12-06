import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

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
    plugins: [react(), csp(env)],
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 900,
    },
  };
});

// Приём прогресса со старых адресов (см. static/move.js).
// Импортируется первым в main.jsx: проверка «здесь ещё пусто» должна пройти
// до того, как остальной код прочитает или запишет localStorage.
//
// Защита: данные принимаются, только если
//  — посетитель пришёл со старого адреса NeoDeo (document.referrer),
//  — в этом браузере на neodeo.nl ещё нет своего прогресса,
//  — ключи из короткого списка и разумного размера.
const FROM = ['https://bomba123-cool.github.io/', 'https://neodeo.pages.dev/'];
const KEYS = ['neodeo:v3', 'neodeo:v2', 'neodeo:ui', 'neodeo:lang', 'neodeo:new-seen'];
const PREFIX = '#neodeo-move=';
const MAX = 3_000_000;

function bytesFrom(b64) {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function decode(payload) {
  const bytes = bytesFrom(payload.slice(1));
  if (payload[0] === 'j') return new TextDecoder().decode(bytes);
  if (payload[0] !== 'z' || typeof DecompressionStream === 'undefined') return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

async function accept(payload) {
  try {
    const text = await decode(payload);
    if (!text || text.length > MAX) return;
    const data = JSON.parse(text);
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    for (const k of KEYS) {
      const v = data[k];
      if (typeof v !== 'string' || v.length > MAX) continue;
      if (k === 'neodeo:v3' || k === 'neodeo:v2' || k === 'neodeo:new-seen') {
        const parsed = JSON.parse(v);
        if (!parsed || typeof parsed !== 'object') continue;
      }
      localStorage.setItem(k, v);
    }
  } catch { /* повреждённые данные — просто начинаем на новом адресе */ }
}

function start() {
  const hash = location.hash;
  if (!hash.startsWith(PREFIX)) return false;
  const [payload = '', rest = ''] = hash.slice(PREFIX.length).split('&to=');
  let to = '#/';
  try { const t = decodeURIComponent(rest); if (/^#\/[\w\-/.?=&%]*$/.test(t)) to = t; } catch { /* оставляем главную */ }
  const clean = () => history.replaceState(null, '', location.pathname + to);

  let fresh = false;
  try { fresh = KEYS.every((k) => localStorage.getItem(k) === null); } catch { /* хранилище недоступно */ }
  if (!fresh || !FROM.includes(document.referrer) || !payload || payload.length > MAX) {
    clean();
    return false;
  }
  // Приложение не запускается, пока данные не записаны; потом страница перезагружается
  accept(payload).finally(() => { clean(); location.reload(); });
  return true;
}

export const moving = start();

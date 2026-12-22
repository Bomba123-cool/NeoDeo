// Опыт, который ещё не дошёл до сервера: нет сети, закрыли вкладку, сервер ограничил скорость.
// Лежит в localStorage и привязан к аккаунту, поэтому переживает перезапуск и не достаётся другому человеку.
const KEY = 'neodeo:xp-outbox';
const MAX = 5000;         // больше за день сервер не начислит
export const BATCH = 300; // предел сервера на один запрос

function read() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    return o && typeof o.u === 'string' && Number.isFinite(o.n) ? { u: o.u, n: Math.max(0, Math.min(MAX, Math.floor(o.n))) } : null;
  } catch { return null; }
}
function write(o) {
  try { if (o) localStorage.setItem(KEY, JSON.stringify(o)); else localStorage.removeItem(KEY); } catch { /* хранилище недоступно */ }
}

// Вошли в аккаунт: с этого момента опыт копится для него. Чужой остаток не трогаем — просто забываем.
export function openOutbox(userId) { if (read()?.u !== userId) write({ u: userId, n: 0 }); }
export const closeOutbox = () => write(null);
export function addXpToSend(n) {
  const o = read();
  if (o && n > 0) write({ u: o.u, n: Math.min(MAX, o.n + n) });
}
export function xpToSend(userId) { const o = read(); return o?.u === userId ? o.n : 0; }
// Забираем порцию до отправки: две открытые вкладки не отправят один и тот же опыт дважды.
// Если отправить не вышло, порцию возвращают через addXpToSend.
export function takeXp(userId) {
  const n = Math.min(BATCH, xpToSend(userId));
  if (n > 0) write({ u: userId, n: read().n - n });
  return n;
}

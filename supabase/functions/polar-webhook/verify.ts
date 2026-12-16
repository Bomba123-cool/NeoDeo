// Проверка подписи уведомлений по стандарту Standard Webhooks (https://www.standardwebhooks.com).
// Без зависимостей от Deno — проверяется и в Node (scripts/test-webhook.mjs).
const enc = new TextEncoder();
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)));
function fromB64(s: string): Uint8Array | null {
  try { return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); } catch { return null; }
}

// Ключи: по стандарту (base64 после whsec_) и старый вариант Polar (строка секрета целиком)
function keys(secret: string): Uint8Array[] {
  const list: Uint8Array[] = [];
  const std = secret.startsWith('whsec_') ? fromB64(secret.slice(6)) : null;
  if (std?.length) list.push(std);
  list.push(enc.encode(secret));
  return list;
}

export async function sign(key: Uint8Array, msg: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

// Сравнение за постоянное время
function same(a: string, b: string): boolean {
  const x = enc.encode(a), y = enc.encode(b);
  let diff = x.length === y.length ? 0 : 1;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

// Возвращает webhook-id, если подпись верна и уведомление не старше 5 минут, иначе null
export async function verifyWebhook(headers: Headers, body: string, secret: string, now = Date.now()): Promise<string | null> {
  const id = headers.get('webhook-id') ?? '';
  const ts = headers.get('webhook-timestamp') ?? '';
  const sigs = (headers.get('webhook-signature') ?? '').split(' ')
    .map((s) => s.split(',')).filter(([v]) => v === 'v1').map(([, s]) => s ?? '');
  if (!secret || !id || id.length > 200 || !/^\d{1,12}$/.test(ts) || !sigs.length) return null;
  if (Math.abs(now / 1000 - Number(ts)) > 5 * 60) return null;
  const msg = `${id}.${ts}.${body}`;
  for (const key of keys(secret)) {
    const expected = await sign(key, msg);
    if (sigs.some((s) => same(s, expected))) return id;
  }
  return null;
}

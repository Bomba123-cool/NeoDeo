// NeoDeo — оплата подписки NeoDeo Plus через Polar.
// Вызывается с сайта вошедшим пользователем:
//   { action: 'checkout', plan: 'month' | 'year' } → { url } — страница оплаты Polar
//   { action: 'portal' }                           → { url } — управление подпиской (отмена, карта, чеки)
// Секреты функции: POLAR_ACCESS_TOKEN (права checkouts:write и customer_sessions:write),
// POLAR_SERVER (sandbox | production), POLAR_PRODUCT_MONTH, POLAR_PRODUCT_YEAR, SITE_URL.
// Необязательный ALLOWED_ORIGINS — дополнительные адреса сайта через запятую.
import { createClient } from 'npm:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
function publicKey(): string {
  try {
    const keys = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') || '{}');
    if (keys.default) return keys.default;
  } catch { /* старый формат ключей */ }
  return env('SUPABASE_ANON_KEY');
}
const SITE_URL = env('SITE_URL').replace(/\/+$/, '');
const API = env('POLAR_SERVER') === 'production' ? 'https://api.polar.sh' : 'https://sandbox-api.polar.sh';
const PRODUCTS: Record<string, string> = { month: env('POLAR_PRODUCT_MONTH'), year: env('POLAR_PRODUCT_YEAR') };

function origins(): Set<string> {
  const list = [SITE_URL, ...env('ALLOWED_ORIGINS').split(',')].map((s) => s.trim()).filter(Boolean);
  const set = new Set<string>();
  for (const u of list) { try { set.add(new URL(u).origin); } catch { /* пропускаем неверный адрес */ } }
  return set;
}
const ALLOWED = origins();

function cors(req: Request): Record<string, string> {
  const o = req.headers.get('origin') ?? '';
  return {
    'Access-Control-Allow-Origin': ALLOWED.has(o) ? o : [...ALLOWED][0] ?? 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), 'Content-Type': 'application/json' } });

async function polar(path: string, body: unknown) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('POLAR_ACCESS_TOKEN')}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(req) });
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);
  const origin = req.headers.get('origin');
  if (origin && !ALLOWED.has(origin)) return json(req, { error: 'forbidden' }, 403);
  if (!SITE_URL || !env('POLAR_ACCESS_TOKEN')) return json(req, { error: 'not_configured' }, 503);

  // Кто вызывает — по токену входа Supabase
  const auth = req.headers.get('authorization') ?? '';
  const sb = createClient(env('SUPABASE_URL'), publicKey(), { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser(auth.replace(/^Bearer\s+/i, ''));
  if (!user) return json(req, { error: 'not_authenticated' }, 401);

  let body: { action?: string; plan?: string } = {};
  try { body = await req.json(); } catch { /* пустое тело */ }

  if (body.action === 'checkout') {
    const product = PRODUCTS[body.plan ?? ''];
    if (!product) return json(req, { error: 'bad_plan' }, 400);
    // Не даём оформить вторую подписку поверх действующей
    const { data: st } = await sb.rpc('premium_status');
    if (st?.source === 'subscription' && st?.active) return json(req, { error: 'already_subscribed' }, 409);
    const r = await polar('/v1/checkouts/', {
      products: [product],
      external_customer_id: user.id,
      customer_email: user.email,
      success_url: `${SITE_URL}/#/premium?paid=1`,
      locale: 'ru',
    });
    if (!r.ok || typeof r.data?.url !== 'string') {
      console.error('checkout failed', r.status, JSON.stringify(r.data).slice(0, 500));
      return json(req, { error: 'payment_unavailable' }, 502);
    }
    return json(req, { url: r.data.url });
  }

  if (body.action === 'portal') {
    const r = await polar('/v1/customer-sessions/', { external_customer_id: user.id, return_url: `${SITE_URL}/#/premium` });
    if (r.status === 404 || r.status === 422) return json(req, { error: 'no_customer' }, 404);
    if (!r.ok || typeof r.data?.customer_portal_url !== 'string') {
      console.error('portal failed', r.status, JSON.stringify(r.data).slice(0, 500));
      return json(req, { error: 'payment_unavailable' }, 502);
    }
    return json(req, { url: r.data.customer_portal_url });
  }

  return json(req, { error: 'bad_action' }, 400);
});

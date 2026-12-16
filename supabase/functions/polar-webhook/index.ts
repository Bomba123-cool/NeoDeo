// NeoDeo — уведомления Polar о подписках (оплата, продление, отмена).
// Адрес для Polar: https://<проект>.supabase.co/functions/v1/polar-webhook
// Подпись проверяется по стандарту Standard Webhooks. Секрет функции: POLAR_WEBHOOK_SECRET (whsec_…).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { verifyWebhook } from './verify.ts';

const env = (k: string) => Deno.env.get(k) ?? '';

function secretKey(): string {
  try {
    const keys = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}');
    if (keys.default) return keys.default;
  } catch { /* старый формат ключей */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const body = await req.text();
  if (body.length > 512 * 1024) return new Response('too large', { status: 413 });
  const id = await verifyWebhook(req.headers, body, env('POLAR_WEBHOOK_SECRET'));
  if (!id) return new Response('invalid signature', { status: 401 });

  let event: { type?: string; data?: Record<string, unknown> };
  try { event = JSON.parse(body); } catch { return new Response('bad json', { status: 400 }); }
  if (!event.type?.startsWith('subscription.') || !event.data) return new Response('ignored', { status: 202 });

  const admin = createClient(env('SUPABASE_URL'), secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.rpc('polar_apply', { p_event_id: id, p_type: event.type, p_data: event.data });
  if (error) {
    console.error('polar_apply failed', error.message);
    return new Response('error', { status: 500 }); // Polar повторит позже
  }
  if (data === 'no_user') console.warn('subscription without NeoDeo user', event.data?.id);
  return new Response(String(data), { status: 200 });
});

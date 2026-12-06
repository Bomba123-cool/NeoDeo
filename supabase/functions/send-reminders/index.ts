// NeoDeo — рассылка напоминаний о занятиях.
// Вызывается раз в час из pg_cron (см. migrations/0002_cron.sql).
// Секреты функции: CRON_SECRET, RESEND_API_KEY, MAIL_FROM, SITE_URL.
import { createClient } from 'npm:@supabase/supabase-js@2';

type Due = { user_id: string; email: string; username: string; unsub_token: string; streak: number; daily_goal: number };

const env = (k: string) => Deno.env.get(k) ?? '';
const CRON_SECRET = env('CRON_SECRET');
const RESEND_API_KEY = env('RESEND_API_KEY');
const MAIL_FROM = env('MAIL_FROM') || 'NeoDeo <no-reply@example.com>';
const SITE_URL = env('SITE_URL').replace(/\/+$/, '');

function secretKey(): string {
  try {
    const keys = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}');
    if (keys.default) return keys.default;
  } catch { /* старый формат ключей */ }
  return env('SUPABASE_SERVICE_ROLE_KEY');
}

// Сравнение строк за постоянное время — чтобы секрет нельзя было подобрать по времени ответа
async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha), y = new Uint8Array(hb);
  let diff = a.length === b.length ? 0 : 1;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

const PHRASES = [
  ['Tijd voor Nederlands!', 'Время для нидерландского!'],
  ['Elke dag een beetje.', 'Каждый день понемногу.'],
  ['Oefening baart kunst.', 'Повторение — мать учения.'],
  ['Je kunt het!', 'У тебя получится!'],
  ['Even oefenen?', 'Немного потренируемся?'],
];

function letter(u: Due) {
  const [nl, ru] = PHRASES[Math.floor(Math.random() * PHRASES.length)];
  const name = esc(u.username);
  const open = `${SITE_URL}/#/`;
  const unsub = `${SITE_URL}/#/unsubscribe?t=${encodeURIComponent(u.unsub_token)}`;
  const streakLine = u.streak > 0
    ? `Ваша серия — <b>${u.streak}</b> ${plural(u.streak, 'день', 'дня', 'дней')} подряд. Не прерывайте её!`
    : 'Начните новую серию дней сегодня.';
  const subject = u.streak > 1 ? `🔥 ${u.streak} ${plural(u.streak, 'день', 'дня', 'дней')} подряд — продолжим?` : `${nl} — пара минут нидерландского`;
  const html = `<!doctype html><html lang="ru"><body style="margin:0;background:#f6f5f2;font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#16161b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:20px;padding:32px;border:1px solid #e8e6e0">
<tr><td>
<div style="width:44px;height:44px;border-radius:12px;background:#ff6a1a;color:#fff;font-weight:800;font-size:22px;line-height:44px;text-align:center">N</div>
<h1 style="font-size:24px;margin:20px 0 4px">${esc(nl)}</h1>
<p style="color:#6c6c78;margin:0 0 20px">${esc(ru)}</p>
<p style="font-size:16px;line-height:1.5">Привет, ${name}! ${streakLine} Сегодняшняя цель — ${u.daily_goal} XP, это примерно ${Math.round(u.daily_goal / 5)} минут.</p>
<p style="margin:28px 0"><a href="${open}" style="background:#ff6a1a;color:#fff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:12px;display:inline-block">Заниматься</a></p>
<p style="font-size:13px;color:#a2a2ad;line-height:1.5">Вы получили это письмо, потому что включили напоминания в NeoDeo.<br>
<a href="${unsub}" style="color:#6c6c78">Отписаться от напоминаний</a></p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `${nl} — ${ru}\n\nПривет, ${u.username}! Сегодняшняя цель — ${u.daily_goal} XP.\nЗаниматься: ${open}\n\nОтписаться: ${unsub}`;
  return { subject, html, text, unsub };
}

function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function send(u: Due, day: string): Promise<boolean> {
  const { subject, html, text, unsub } = letter(u);
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `reminder/${u.user_id}/${day}`,
      },
      body: JSON.stringify({
        from: MAIL_FROM,
        to: [u.email],
        subject,
        html,
        text,
        headers: { 'List-Unsubscribe': `<${unsub}>` },
      }),
    });
    if (res.ok) return true;
    if (res.status === 429 || res.status >= 500) {
      await sleep(Math.min(10, Number(res.headers.get('retry-after')) || 2 ** attempt) * 1000);
      continue;
    }
    console.error('resend error', res.status); // без адреса почты в логах
    return false;
  }
  return false;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!CRON_SECRET || !(await safeEqual(req.headers.get('x-cron-secret') ?? '', CRON_SECRET))) {
    return new Response('Unauthorized', { status: 401 });
  }
  if (!RESEND_API_KEY || !SITE_URL) {
    return new Response('Missing RESEND_API_KEY or SITE_URL', { status: 500 });
  }

  const admin = createClient(env('SUPABASE_URL'), secretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await admin.rpc('claim_due_reminders', { max_rows: 300 });
  if (error) {
    console.error('claim_due_reminders failed', error.message);
    return new Response('DB error', { status: 500 });
  }

  const day = new Date().toISOString().slice(0, 10);
  let sent = 0, failed = 0;
  for (const u of (data ?? []) as Due[]) {
    if (await send(u, day)) sent++; else failed++;
    await sleep(250); // бережём лимит Resend
  }
  return Response.json({ due: data?.length ?? 0, sent, failed });
});

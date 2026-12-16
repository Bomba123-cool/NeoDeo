// Проверка подписи уведомлений Polar (supabase/functions/polar-webhook/verify.ts).
// Запуск: npm run test:webhook
import { createHmac, randomBytes } from 'node:crypto';
import { verifyWebhook } from '../supabase/functions/polar-webhook/verify.ts';

let passed = 0, failed = 0;
const check = (name, cond) => { if (cond) { passed++; console.log(`  ✓ ${name}`); } else { failed++; console.log(`  ✗ ${name}`); } };

const raw = randomBytes(24);
const secret = `whsec_${raw.toString('base64')}`;
const now = Date.now();
const ts = String(Math.floor(now / 1000));
const body = JSON.stringify({ type: 'subscription.active', data: { id: 'sub_1' } });
const sig = (key, id = 'msg_1', t = ts, b = body) => createHmac('sha256', key).update(`${id}.${t}.${b}`).digest('base64');
const h = (o) => new Headers({ 'webhook-id': 'msg_1', 'webhook-timestamp': ts, 'webhook-signature': `v1,${sig(raw)}`, ...o });

check('верная подпись принимается', (await verifyWebhook(h({}), body, secret, now)) === 'msg_1');
check('несколько подписей: подходит одна из них', (await verifyWebhook(h({ 'webhook-signature': `v1,AAAA v1,${sig(raw)}` }), body, secret, now)) === 'msg_1');
check('старый формат секрета Polar (строка целиком) принимается', (await verifyWebhook(h({ 'webhook-signature': `v1,${sig(Buffer.from(secret))}` }), body, secret, now)) === 'msg_1');
check('изменённое тело отклоняется', (await verifyWebhook(h({}), body.replace('sub_1', 'sub_2'), secret, now)) === null);
check('чужой секрет отклоняется', (await verifyWebhook(h({ 'webhook-signature': `v1,${sig(randomBytes(24))}` }), body, secret, now)) === null);
check('подмена id отклоняется', (await verifyWebhook(h({ 'webhook-id': 'msg_2' }), body, secret, now)) === null);
check('старое уведомление (10 минут) отклоняется', (await verifyWebhook(h({}), body, secret, now + 10 * 60 * 1000)) === null);
check('без подписи отклоняется', (await verifyWebhook(h({ 'webhook-signature': '' }), body, secret, now)) === null);
check('подпись v2 не принимается', (await verifyWebhook(h({ 'webhook-signature': `v2,${sig(raw)}` }), body, secret, now)) === null);
check('без секрета ничего не принимается', (await verifyWebhook(h({}), body, '', now)) === null);
check('кривой timestamp отклоняется', (await verifyWebhook(h({ 'webhook-timestamp': '1e9' }), body, secret, now)) === null);

console.log(`\n${failed ? '❌' : '✅'} Пройдено: ${passed}, ошибок: ${failed}\n`);
process.exit(failed ? 1 : 0);

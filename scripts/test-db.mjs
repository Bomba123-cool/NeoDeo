// Тесты безопасности базы данных NeoDeo.
// Запуск: npm run test:db
// Поднимает Postgres прямо в Node (PGlite), имитирует окружение Supabase
// (роли anon/authenticated/service_role, их права по умолчанию, схему auth)
// и проверяет миграцию: RLS, права на колонки, лимиты, функции.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

const db = new PGlite();
let passed = 0, failed = 0;
const ok = (name) => { passed++; console.log(`  ✓ ${name}`); };
const bad = (name, info) => { failed++; console.log(`  ✗ ${name}${info ? ` — ${info}` : ''}`); };
const check = (name, cond, info) => (cond ? ok(name) : bad(name, info));

// ---------- Окружение, похожее на Supabase ----------
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage, create on schema public to anon, authenticated, service_role;
  -- Так Supabase раздаёт права на новые объекты в public
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

  create schema auth;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email varchar(255),
    email_confirmed_at timestamptz,
    raw_user_meta_data jsonb,
    deleted_at timestamptz,
    banned_until timestamptz,
    created_at timestamptz default now(),
    last_sign_in_at timestamptz
  );
  create table auth.sessions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references auth.users (id) on delete cascade
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;

  -- Упрощённое хранилище Supabase Storage
  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean default false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(),
    bucket_id text references storage.buckets (id),
    name text not null,
    owner uuid default nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  );
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role;
  grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
  grant select on storage.buckets to anon, authenticated, service_role;
  grant execute on function storage.foldername(text) to anon, authenticated, service_role;
`);

for (const file of ['0001_init.sql', '0003_avatars_admin.sql', '0004_social.sql', '0005_premium.sql', '0006_ui_languages.sql', '0007_moderation.sql']) {
  try {
    await db.exec(readFileSync(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8'));
    ok(`миграция ${file} применяется`);
  } catch (e) {
    bad(`миграция ${file} применяется`, e.message);
    process.exit(1);
  }
}

// ---------- Помощники ----------
let AAL = 'aal1'; // уровень входа: aal2 — вход с кодом 2FA
async function as(role, uid, query, params = []) {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
  await db.query(`select set_config('request.jwt.claims', $1, false)`, [uid ? JSON.stringify({ sub: uid, aal: AAL }) : '']);
  if (role !== 'postgres') await db.exec(`set role ${role}`);
  try {
    return await db.query(query, params);
  } finally {
    await db.exec('reset role');
  }
}
async function fails(name, role, uid, query, params, pattern) {
  try {
    await as(role, uid, query, params);
    bad(name, 'запрос выполнился, а должен был упасть');
  } catch (e) {
    if (pattern && !pattern.test(e.message)) bad(name, `другая ошибка: ${e.message}`);
    else ok(name);
  }
}
async function succeeds(name, role, uid, query, params) {
  try {
    const r = await as(role, uid, query, params);
    ok(name);
    return r;
  } catch (e) {
    bad(name, e.message);
    return null;
  }
}
async function signUp(email, meta, confirmed = true) {
  const r = await db.query(
    `insert into auth.users (email, email_confirmed_at, raw_user_meta_data) values ($1, $2, $3) returning id`,
    [email, confirmed ? new Date().toISOString() : null, JSON.stringify(meta)],
  );
  return r.rows[0].id;
}
const one = (r) => r?.rows?.[0];

// ---------- Регистрация ----------
console.log('\nРегистрация и проверка данных формы');
const A = await signUp('a@example.test', {
  username: 'Anna', level: 'A2', goals: ['work', 'hack', 'work'], daily_goal: 999,
  study_days: [7, 1, 1, 9, '3'], reminder_hour: 99, email_reminders: true, timezone: 'Mars/Olympus',
});
const pa = one(await db.query('select * from public.profiles where id = $1', [A]));
check('профиль создаётся автоматически', !!pa);
check('недопустимые цели отбрасываются', JSON.stringify(pa.goals) === '["work"]', JSON.stringify(pa.goals));
check('неверная дневная цель → 50', pa.daily_goal === 50);
check('дни занятий очищены и отсортированы', JSON.stringify(pa.study_days) === '[1,3,7]', JSON.stringify(pa.study_days));
check('неверный час → 19', pa.reminder_hour === 19);
check('неизвестный часовой пояс → Europe/Amsterdam', pa.timezone === 'Europe/Amsterdam');
check('опыт и серия начинаются с нуля, тариф free', pa.xp === 0 && pa.streak === 0 && pa.plan === 'free');

const B = await signUp('b@example.test', { username: 'Boris', timezone: 'Asia/Tokyo' });
check('корректный часовой пояс сохраняется', one(await db.query('select timezone from public.profiles where id=$1', [B])).timezone === 'Asia/Tokyo');

for (const [name, meta] of [
  ['имя без username отклоняется', {}],
  ['имя короче 3 символов отклоняется', { username: 'ab' }],
  ['имя с HTML отклоняется', { username: '<script>' }],
  ['имя с пробелом отклоняется', { username: 'a b c' }],
  ['занятое имя (другой регистр) отклоняется', { username: 'anna' }],
  ['зарезервированное имя отклоняется', { username: 'Admin' }],
]) {
  try { await signUp(`x${Math.random()}@example.test`, meta); bad(name, 'регистрация прошла'); }
  catch { ok(name); }
}
const C = await signUp('c@example.test', { username: 'Катя_99' });
check('кириллица в имени разрешена', !!C);

// ---------- Чтение ----------
console.log('\nЧтение данных (RLS и права на колонки)');
const COLS = 'id, username, level, goals, settings, progress, xp, streak, plan';
let r = await succeeds('пользователь читает свой профиль', 'authenticated', A, `select ${COLS} from public.profiles`);
check('…и видит только одну строку — свою', r?.rows.length === 1 && r.rows[0].id === A, `строк: ${r?.rows.length}`);
r = await as('authenticated', A, `select ${COLS} from public.profiles where id = $1`, [B]);
check('чужой профиль по id не виден', r.rows.length === 0);
await fails('токен отписки прочитать нельзя', 'authenticated', A, 'select unsub_token from public.profiles', [], /permission denied/);
await fails('select * запрещён (служебные колонки закрыты)', 'authenticated', A, 'select * from public.profiles', [], /permission denied/);
await fails('гость (anon) не читает профили', 'anon', null, 'select id from public.profiles', [], /permission denied/);
await fails('таблица опыта по дням закрыта', 'authenticated', A, 'select * from public.xp_daily', [], /permission denied/);
await fails('таблица вызова дня закрыта', 'authenticated', A, 'select * from public.challenge', [], /permission denied/);
await fails('auth.users недоступна пользователю', 'authenticated', A, 'select email from auth.users', [], /permission denied/);

// ---------- Изменение ----------
console.log('\nИзменение данных');
await succeeds('можно менять свои настройки', 'authenticated', A,
  `update public.profiles set settings = '{"theme":"dark"}', level = 'B1', goals = '{study}', reminder_hour = 8 where id = $1`, [A]);
await succeeds('можно сменить имя', 'authenticated', A, `update public.profiles set username = 'Anna_NL' where id = $1`, [A]);
r = await as('authenticated', A, `update public.profiles set settings = '{"x":1}' where id = $1`, [B]);
check('чужой профиль изменить нельзя (0 строк)', r.affectedRows === 0, `затронуто: ${r.affectedRows}`);
check('…и он действительно не изменился', JSON.stringify(one(await db.query('select settings from public.profiles where id=$1', [B])).settings) === '{}');
for (const col of ['xp = 999999', 'streak = 500', "plan = 'pro'", 'unsub_token = gen_random_uuid()', 'last_reminded = now()', 'xp_bucket = 1e9', 'id = gen_random_uuid()']) {
  await fails(`напрямую нельзя: ${col.split(' =')[0]}`, 'authenticated', A, `update public.profiles set ${col} where id = $1`, [A], /permission denied/);
}
await fails('нельзя занять чужое имя', 'authenticated', A, `update public.profiles set username = 'BORIS' where id = $1`, [A], /duplicate|unique/);
await fails('нельзя поставить имя с HTML', 'authenticated', A, `update public.profiles set username = '<b>x</b>' where id = $1`, [A], /check/);
await fails('недопустимый уровень отклоняется', 'authenticated', A, `update public.profiles set level = 'C2' where id = $1`, [A], /check/);
await fails('недопустимая цель отклоняется', 'authenticated', A, `update public.profiles set goals = '{hack}' where id = $1`, [A], /check/);
await fails('неверный день недели отклоняется', 'authenticated', A, `update public.profiles set study_days = '{0,8}' where id = $1`, [A], /check/);
await fails('неверный часовой пояс отклоняется', 'authenticated', A, `update public.profiles set timezone = 'Nope/Nowhere' where id = $1`, [A], /invalid_timezone/);
await fails('настройки > 8 КБ отклоняются', 'authenticated', A,
  `update public.profiles set settings = jsonb_build_object('x', repeat('a', 9000)) where id = $1`, [A], /check/);
await fails('прогресс > 256 КБ отклоняется', 'authenticated', A,
  `update public.profiles set progress = jsonb_build_object('x', repeat('a', 270000)) where id = $1`, [A], /check/);
await fails('прогресс не-объект отклоняется', 'authenticated', A, `update public.profiles set progress = '[1,2]' where id = $1`, [A], /check/);
await fails('пользователь не может удалить строку профиля', 'authenticated', A, 'delete from public.profiles where id = $1', [A], /permission denied/);
await fails('пользователь не может вставить профиль', 'authenticated', A,
  `insert into public.profiles (id, username) values (gen_random_uuid(), 'hacker')`, [], /permission denied/);

// ---------- Опыт ----------
console.log('\nНачисление опыта (лимиты против накрутки)');
await fails('гость не может начислить опыт', 'anon', null, 'select public.grant_xp(10)', [], /permission denied/);
r = one(await as('authenticated', A, 'select public.grant_xp(1000) as r')).r;
check('за один вызов — не больше 300 XP', r.granted === 300 && r.xp === 300, JSON.stringify(r));
check('серия дней начинается с 1', r.streak === 1);
r = one(await as('authenticated', A, 'select public.grant_xp(300) as r')).r;
check('сразу повторно — «ведро» пустое, почти ничего', r.granted <= 5, JSON.stringify(r));
r = one(await as('authenticated', A, 'select public.grant_xp(-50) as r')).r;
check('отрицательный опыт не отнимает очки', r.granted === 0 && r.xp >= 300);
let total = 0;
for (let i = 0; i < 25; i++) {
  await db.query(`update public.profiles set xp_bucket = 300 where id = $1`, [A]); // будто прошло время
  total = one(await as('authenticated', A, 'select public.grant_xp(300) as r')).r.today;
}
check('дневной лимит 5000 XP', total === 5000, `сегодня: ${total}`);
r = one(await db.query('select xp, streak from public.profiles where id=$1', [A]));
check('опыт в профиле совпадает с дневным', r.xp === 5000, `xp: ${r.xp}`);
await db.query(`update public.profiles set last_day = (now() at time zone timezone)::date - 1, streak = 4 where id = $1`, [B]);
r = one(await as('authenticated', B, 'select public.grant_xp(20) as r')).r;
check('занятие на следующий день продолжает серию', r.streak === 5, JSON.stringify(r));
await db.query(`update public.profiles set last_day = (now() at time zone timezone)::date - 3, streak = 9 where id = $1`, [C]);
r = one(await as('authenticated', C, 'select public.grant_xp(20) as r')).r;
check('пропуск дней обнуляет серию', r.streak === 1, JSON.stringify(r));

// ---------- Рейтинг ----------
console.log('\nРейтинг');
r = one(await succeeds('гость видит рейтинг', 'anon', null, `select public.leaderboard('all') as r`))?.r;
check('рейтинг отсортирован по опыту', r?.rows[0]?.username === 'Anna_NL' && r.rows.length === 3, JSON.stringify(r?.rows));
check('в рейтинге нет почты и id', r && !JSON.stringify(r).includes('@') && !JSON.stringify(r).includes(A));
check('у гостя нет «моего места»', r?.me === null);
r = one(await as('authenticated', B, `select public.leaderboard('week') as r`)).r;
check('недельный рейтинг показывает моё место', r.me?.username === 'Boris' && r.me.rank === 2, JSON.stringify(r.me));

// ---------- Вызов дня ----------
console.log('\nВызов дня');
await fails('гость не может отправить результат', 'anon', null, 'select public.submit_challenge(10, 10, 60000)', [], /permission denied/);
await fails('неверное число заданий отклоняется', 'authenticated', A, 'select public.submit_challenge(10, 11, 60000)', [], /invalid_result/);
await fails('слишком быстрое время отклоняется', 'authenticated', A, 'select public.submit_challenge(10, 10, 100)', [], /invalid_result/);
await fails('счёт больше 10 отклоняется', 'authenticated', A, 'select public.submit_challenge(50, 10, 60000)', [], /invalid_result/);
r = one(await as('authenticated', A, 'select public.submit_challenge(7, 10, 60000) as r')).r;
check('первая попытка засчитана', r.first === true && r.rank === 1 && r.players === 1, JSON.stringify(r));
r = one(await as('authenticated', A, 'select public.submit_challenge(10, 10, 20000) as r')).r;
check('повторная попытка не улучшает результат', r.first === false);
check('…в базе остался первый результат', one(await db.query('select score from public.challenge where user_id=$1', [A])).score === 7);
await as('authenticated', B, 'select public.submit_challenge(9, 10, 90000)');
r = one(await succeeds('гость видит таблицу вызова', 'anon', null, 'select public.challenge_board() as r'))?.r;
check('таблица вызова отсортирована по счёту', r?.rows[0]?.username === 'Boris' && r.rows[1].username === 'Anna_NL');

// ---------- Имя пользователя ----------
console.log('\nПроверка имени');
const avail = async (role, uid, n) => one(await as(role, uid, 'select public.username_available($1) as v', [n])).v;
check('свободное имя доступно', await avail('anon', null, 'Lieke') === true);
check('занятое имя недоступно', await avail('anon', null, 'boris') === false);
check('своё текущее имя «доступно» себе', await avail('authenticated', A, 'anna_nl') === true);
check('недопустимое имя недоступно', await avail('anon', null, 'a b') === false);
check('зарезервированное имя недоступно', await avail('anon', null, 'support') === false);

// ---------- Напоминания ----------
console.log('\nНапоминания и отписка');
await fails('пользователь не может получить список рассылки', 'authenticated', A, 'select * from public.claim_due_reminders()', [], /permission denied/);
await fails('гость не может получить список рассылки', 'anon', null, 'select * from public.claim_due_reminders()', [], /permission denied/);
await db.query(`update public.profiles set email_reminders = true, study_days = '{1,2,3,4,5,6,7}', last_day = null, last_reminded = null,
  reminder_hour = extract(hour from now() at time zone timezone) where id in ($1, $2)`, [B, C]);
const D = await signUp('d@example.test', { username: 'Dirk', email_reminders: true }, false);
await db.query(`update public.profiles set study_days = '{1,2,3,4,5,6,7}', reminder_hour = extract(hour from now() at time zone timezone) where id = $1`, [D]);
r = await succeeds('сервис получает список рассылки', 'service_role', null, 'select * from public.claim_due_reminders()');
const emails = r?.rows.map((x) => x.email).sort() || [];
check('в списке те, кому пора напомнить', JSON.stringify(emails) === '["b@example.test","c@example.test"]', JSON.stringify(emails));
check('неподтверждённая почта не получает писем', !emails.includes('d@example.test'));
r = await as('service_role', null, 'select * from public.claim_due_reminders()');
check('повторно в тот же день — никому', r.rows.length === 0, `строк: ${r.rows.length}`);
const tokenB = one(await db.query('select unsub_token from public.profiles where id=$1', [B])).unsub_token;
r = one(await as('anon', null, 'select public.unsubscribe_reminders($1) as v', [tokenB]));
check('отписка по ссылке из письма работает', r.v === true && one(await db.query('select email_reminders from public.profiles where id=$1', [B])).email_reminders === false);
r = one(await as('anon', null, 'select public.unsubscribe_reminders(gen_random_uuid()) as v'));
check('случайный токен ничего не отписывает', r.v === false);

// ---------- Права на функции ----------
console.log('\nПрава на вызов функций');
const priv = async (role, fn) => one(await db.query(`select has_function_privilege($1, $2, 'execute') as v`, [role, fn])).v;
check('handle_new_user нельзя вызвать вручную', !(await priv('authenticated', 'public.handle_new_user()')) && !(await priv('anon', 'public.handle_new_user()')));
check('claim_due_reminders только у service_role', !(await priv('authenticated', 'public.claim_due_reminders(integer)')) && (await priv('service_role', 'public.claim_due_reminders(integer)')));
check('delete_account не у гостя', !(await priv('anon', 'public.delete_account()')));
const definers = (await db.query(`
  select p.proname, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef`)).rows;
check('у всех SECURITY DEFINER функций задан пустой search_path',
  definers.length >= 8 && definers.every((f) => (f.proconfig || []).some((c) => /^search_path=("")?$/.test(c))),
  JSON.stringify(definers));
const noRls = (await db.query(`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`)).rows;
check('RLS включён на всех таблицах', noRls.length === 0, JSON.stringify(noRls));

// ---------- Удаление аккаунта ----------
console.log('\nУдаление аккаунта');
await fails('гость не может удалить аккаунт', 'anon', null, 'select public.delete_account()', [], /permission denied/);
await succeeds('пользователь удаляет свой аккаунт', 'authenticated', A, 'select public.delete_account()');
const left = one(await db.query(`select
  (select count(*) from auth.users where id = $1)::int as u,
  (select count(*) from public.profiles where id = $1)::int as p,
  (select count(*) from public.xp_daily where user_id = $1)::int as x,
  (select count(*) from public.challenge where user_id = $1)::int as c`, [A]));
check('удалены пользователь, профиль, опыт и результаты', left.u + left.p + left.x + left.c === 0, JSON.stringify(left));
check('другие аккаунты не затронуты', one(await db.query('select count(*)::int as n from public.profiles')).n === 3);

// ---------- Аватарки ----------
console.log('\nАватарки и публичный профиль');
const TS = '1733500000000';
await succeeds('можно выбрать готовую аватарку', 'authenticated', B, `update public.profiles set avatar = 'p:fox' where id = $1`, [B]);
await succeeds('можно поставить своё фото из своей папки', 'authenticated', B, `update public.profiles set avatar = $2 where id = $1`, [B, `u:${B}/${TS}.jpg`]);
for (const [name, val] of [
  ['нельзя указать фото из чужой папки', `u:${C}/${TS}.jpg`],
  ['нельзя указать внешнюю ссылку', 'https://evil.example/x.jpg'],
  ['нельзя указать javascript:', 'javascript:alert(1)'],
  ['нельзя указать SVG', `u:${B}/${TS}.svg`],
  ['нельзя выйти из папки через ../', `u:${B}/../${C}/${TS}.jpg`],
]) await fails(name, 'authenticated', B, `update public.profiles set avatar = $2 where id = $1`, [B, val], /check constraint|violates/);
await as('authenticated', B, 'select public.grant_xp(40)');
r = one(await as('anon', null, `select public.leaderboard('all') as v`)).v;
check('рейтинг показывает аватарку', r.rows.some((x) => x.username === 'Boris' && x.avatar === `u:${B}/${TS}.jpg`), JSON.stringify(r.rows));
check('в рейтинге по-прежнему нет id и почты', r.rows.every((x) => !('id' in x) && !('email' in x)));
const pub = one(await succeeds('гость открывает публичный профиль по имени', 'anon', null, `select public.public_profile('boris') as v`)).v;
check('профиль содержит имя, аватарку и опыт', pub?.username === 'Boris' && pub.avatar === `u:${B}/${TS}.jpg` && pub.xp >= 40, JSON.stringify(pub));
check('в публичном профиле нет id, почты, токенов и прогресса',
  pub && ['id', 'email', 'unsub_token', 'progress', 'settings', 'timezone'].every((k) => !(k in pub)), JSON.stringify(pub));
check('несуществующий профиль → пусто', one(await as('anon', null, `select public.public_profile('nobody_here') as v`)).v === null);

console.log('\nХранилище фотографий');
const putObj = (uid, name) => as('authenticated', uid, `insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [name]);
await succeeds('загрузка фото в свою папку', 'authenticated', B, `insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [`${B}/${TS}.jpg`]);
await fails('загрузка в чужую папку запрещена', 'authenticated', B, `insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [`${C}/${TS}.jpg`], /row-level security/);
await fails('загрузка не-JPEG имени запрещена', 'authenticated', B, `insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [`${B}/evil.svg`], /row-level security/);
await fails('гость не может загружать', 'anon', null, `insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [`${B}/${TS}1.jpg`], /row-level security|permission denied/);
for (let i = 1; i <= 3; i++) await putObj(B, `${B}/${TS}${i}.jpg`);
await fails('не больше 4 файлов в папке', 'authenticated', B, `insert into storage.objects (bucket_id, name) values ('avatars', $1)`, [`${B}/${TS}9.jpg`], /row-level security/);
r = await as('authenticated', C, `select name from storage.objects where bucket_id = 'avatars'`);
check('чужие файлы через API не видны', r.rows.length === 0, `строк: ${r.rows.length}`);
r = await as('authenticated', C, `delete from storage.objects where bucket_id = 'avatars' returning name`);
check('чужие файлы удалить нельзя', r.rows.length === 0);
const bucket = one(await db.query(`select * from storage.buckets where id = 'avatars'`));
check('хранилище: публичное чтение, до 256 КБ, только JPEG',
  bucket?.public === true && Number(bucket.file_size_limit) === 262144 && JSON.stringify(bucket.allowed_mime_types) === '["image/jpeg"]', JSON.stringify(bucket));

// ---------- Админ-панель ----------
console.log('\nАдмин-панель');
const ADM = await signUp('owner@example.test', { username: 'Sasha_owner' });
const ADM2 = await signUp('owner2@example.test', { username: 'Second_owner' });
await db.query('insert into private.admins (user_id) values ($1), ($2)', [ADM, ADM2]);
await db.query('insert into auth.sessions (user_id) values ($1), ($1)', [C]);

const ADMIN_CALLS = [
  ['admin_stats', 'select public.admin_stats()', []],
  ['admin_users', `select public.admin_users('', 50, 0)`, []],
  ['admin_delete_user', 'select public.admin_delete_user($1)', [C]],
  ['admin_ban_user', 'select public.admin_ban_user($1, 24)', [C]],
  ['admin_clear_avatar', 'select public.admin_clear_avatar($1)', [B]],
  ['admin_log_list', 'select public.admin_log_list()', []],
];
AAL = 'aal2';
for (const [fn, q, p] of ADMIN_CALLS) await fails(`${fn}: обычный пользователь (даже с 2FA) получает отказ`, 'authenticated', B, q, p, /forbidden/);
for (const [fn, q, p] of ADMIN_CALLS) await fails(`${fn}: гость получает отказ`, 'anon', null, q, p, /permission denied/);
AAL = 'aal1';
for (const [fn, q, p] of ADMIN_CALLS) await fails(`${fn}: админ без кода 2FA получает отказ`, 'authenticated', ADM, q, p, /forbidden/);
r = one(await as('authenticated', ADM, 'select public.admin_status() as v')).v;
check('admin_status: админ без 2FA видит admin=true, aal1', r.admin === true && r.aal === 'aal1', JSON.stringify(r));
r = one(await as('authenticated', B, 'select public.admin_status() as v')).v;
check('admin_status: обычный пользователь видит admin=false', r.admin === false);
await fails('список админов недоступен пользователю', 'authenticated', B, 'select * from private.admins', [], /permission denied/);
await fails('журнал админа недоступен пользователю', 'authenticated', B, 'select * from private.admin_log', [], /permission denied/);
await fails('пользователь не может назначить себя админом', 'authenticated', B, 'insert into private.admins (user_id) values ($1)', [B], /permission denied/);
await fails('служебную проверку админа нельзя вызвать напрямую', 'authenticated', B, 'select private.require_admin()', [], /permission denied/);

AAL = 'aal2';
r = one(await succeeds('админ с 2FA видит статистику', 'authenticated', ADM, 'select public.admin_stats() as v')).v;
check('…число пользователей верное', r?.users === 5, JSON.stringify(r));
r = one(await succeeds('админ с 2FA ищет пользователей', 'authenticated', ADM, `select public.admin_users('bor', 50, 0) as v`)).v;
check('…находит по имени и видит почту', r?.total === 1 && r.rows[0].username === 'Boris' && r.rows[0].email === 'b@example.test', JSON.stringify(r));
r = one(await as('authenticated', ADM, `select public.admin_users('example.test', 2, 0) as v`)).v;
check('…поиск по почте и постраничный вывод', r.total === 5 && r.rows.length === 2, JSON.stringify(r).slice(0, 200));
r = one(await as('authenticated', ADM, `select public.admin_users('%', 50, 0) as v`)).v;
check('…символ % не работает как шаблон', r.total === 0);
await fails('админ не может удалить себя', 'authenticated', ADM, 'select public.admin_delete_user($1)', [ADM], /cannot_target_self/);
await fails('админ не может удалить другого админа', 'authenticated', ADM, 'select public.admin_delete_user($1)', [ADM2], /cannot_target_admin/);
await fails('админ не может заблокировать другого админа', 'authenticated', ADM, 'select public.admin_ban_user($1, 24)', [ADM2], /cannot_target_admin/);
await fails('неверный срок блокировки отклоняется', 'authenticated', ADM, 'select public.admin_ban_user($1, -5)', [C], /invalid_duration/);
await fails('несуществующий пользователь → not_found', 'authenticated', ADM, 'select public.admin_delete_user($1)', ['00000000-0000-0000-0000-000000000000'], /not_found/);

await succeeds('блокировка на 24 часа', 'authenticated', ADM, 'select public.admin_ban_user($1, 24)', [C]);
r = one(await db.query(`select banned_until > now() + interval '23 hours' as b, (select count(*)::int from auth.sessions where user_id = $1) as s from auth.users where id = $1`, [C]));
check('…срок установлен, все сеансы завершены', r.b === true && r.s === 0, JSON.stringify(r));
await succeeds('разблокировка', 'authenticated', ADM, 'select public.admin_ban_user($1, 0)', [C]);
check('…срок снят', one(await db.query('select banned_until from auth.users where id = $1', [C])).banned_until === null);

r = await as('authenticated', ADM, `select name from storage.objects where bucket_id = 'avatars'`);
check('админ видит файлы пользователя', r.rows.length === 4, `строк: ${r.rows.length}`);
r = await as('authenticated', ADM, `delete from storage.objects where bucket_id = 'avatars' and name like $1 returning name`, [`${B}/%`]);
check('админ удаляет фото пользователя', r.rows.length === 4);
AAL = 'aal1';
await putObj(B, `${B}/${TS}.jpg`);
r = await as('authenticated', ADM, `select name from storage.objects where bucket_id = 'avatars'`);
check('без 2FA админ чужих файлов не видит', r.rows.length === 0, `строк: ${r.rows.length}`);
AAL = 'aal2';
await succeeds('админ убирает аватарку', 'authenticated', ADM, 'select public.admin_clear_avatar($1)', [B]);
check('…аватарка снята', one(await db.query('select avatar from public.profiles where id = $1', [B])).avatar === null);

await succeeds('админ удаляет аккаунт', 'authenticated', ADM, 'select public.admin_delete_user($1)', [C]);
r = one(await db.query(`select (select count(*) from auth.users where id = $1)::int as u, (select count(*) from public.profiles where id = $1)::int as p`, [C]));
check('…пользователь и профиль удалены', r.u + r.p === 0, JSON.stringify(r));
r = one(await as('authenticated', ADM, 'select public.admin_log_list() as v')).v;
check('журнал записал все действия админа',
  JSON.stringify(r.map((x) => x.action).sort()) === JSON.stringify(['ban', 'clear_avatar', 'delete', 'unban']) && r.every((x) => x.admin === 'Sasha_owner'),
  JSON.stringify(r));
AAL = 'aal1';


// ---------- Друзья, присутствие, дуэли, гонки ----------
console.log('\nДрузья, статус «в сети», дуэли и гонки');
const F1 = await signUp('f1@example.test', { username: 'Fenna' });
const F2 = await signUp('f2@example.test', { username: 'Gerrit' });
const F3 = await signUp('f3@example.test', { username: 'Hanna' });
const val = async (role, uid, q, p = []) => one(await as(role, uid, q, p))?.v;
const privCheck0 = async (role, fn) => one(await db.query(`select has_function_privilege($1, $2, 'execute') as v`, [role, fn])).v;

await fails('гость не видит таблицу друзей', 'anon', null, 'select * from public.friendships', [], /permission denied/);
await fails('пользователь не читает таблицу друзей напрямую', 'authenticated', F1, 'select * from public.friendships', [], /permission denied/);
await fails('пользователь не пишет в таблицу дуэлей напрямую', 'authenticated', F1,
  `insert into public.duels (challenger, opponent, lang, level, seed, c_score, c_ms) values ($1, $2, 'nl', 'A1', 1, 10, 9000)`, [F1, F2], /permission denied/);
await fails('гость не вызывает friends_list', 'anon', null, 'select public.friends_list()', [], /permission denied/);
await fails('нельзя отправить заявку несуществующему', 'authenticated', F1, `select public.friend_request('nobody_here')`, [], /user_not_found/);
await fails('нельзя добавить себя', 'authenticated', F1, `select public.friend_request('fenna')`, [], /cannot_friend_self/);

check('заявка отправлена (имя без учёта регистра)', (await val('authenticated', F1, `select public.friend_request('  GERRIT ') as v`)).status === 'sent');
check('повторная заявка не дублируется', (await val('authenticated', F1, `select public.friend_request('Gerrit') as v`)).status === 'sent'
  && one(await db.query('select count(*)::int as n from public.friendships')).n === 1);
let fl = await val('authenticated', F2, 'select public.friends_list() as v');
check('получатель видит входящую заявку', fl.incoming.length === 1 && fl.incoming[0].username === 'Fenna' && fl.friends.length === 0);
check('отправитель видит исходящую', (await val('authenticated', F1, 'select public.friends_list() as v')).outgoing[0]?.username === 'Gerrit');
await fails('чужую заявку не принять за другого', 'authenticated', F3, 'select public.friend_respond($1, true)', [F1], /not_found/);
await fails('отправитель не может принять свою же заявку', 'authenticated', F1, 'select public.friend_respond($1, true)', [F2], /not_found/);

// Статус «в сети» не виден, пока вы не друзья
await succeeds('touch_presence работает', 'authenticated', F2, 'select public.touch_presence()');
r = one(await as('authenticated', F1, `select public.public_profile('Gerrit') as v`)).v;
check('до дружбы статус «в сети» скрыт', r.online === null && r.last_seen === null && r.relation === 'sent', JSON.stringify(r));
await fails('дуэль не с другом запрещена', 'authenticated', F1, `select public.duel_create($1, 'nl', 'A1', 7, 8, 30000)`, [F2], /not_friends/);
await fails('гонка не с другом запрещена', 'authenticated', F1, 'select public.race_create($1)', [F2], /not_friends/);

check('заявка принята', (await val('authenticated', F2, 'select public.friend_respond($1, true) as v', [F1])).status === 'friends');
fl = await val('authenticated', F1, 'select public.friends_list() as v');
check('теперь оба друзья, Gerrit в сети', fl.friends.length === 1 && fl.friends[0].username === 'Gerrit' && fl.friends[0].online === true && !!fl.friends[0].last_seen, JSON.stringify(fl.friends));
r = one(await as('authenticated', F1, `select public.public_profile('Gerrit') as v`)).v;
check('профиль друга показывает «в сети» и отношение', r.online === true && r.relation === 'friends');
r = one(await as('anon', null, `select public.public_profile('Gerrit') as v`)).v;
check('гостю статус «в сети» не виден', r.online === null && r.last_seen === null && r.relation === null);

await succeeds('скрываем свой статус', 'authenticated', F2, 'update public.profiles set show_online = false where id = $1', [F2]);
fl = await val('authenticated', F1, 'select public.friends_list() as v');
check('при show_online = false друг не видит статус', fl.friends[0].online === false && fl.friends[0].last_seen === null);
await fails('last_seen нельзя подделать напрямую', 'authenticated', F2, `update public.profiles set last_seen = now() + interval '1 year' where id = $1`, [F2], /permission denied/);
await succeeds('возвращаем статус', 'authenticated', F2, 'update public.profiles set show_online = true where id = $1', [F2]);

// Встречная заявка и отказ
check('встречная заявка сразу делает друзьями', (await (async () => {
  await as('authenticated', F3, `select public.friend_request('Fenna')`);
  return (await val('authenticated', F1, `select public.friend_request('Hanna') as v`)).status;
})()) === 'friends');
await succeeds('Hanna удаляет из друзей', 'authenticated', F3, 'select public.friend_remove($1)', [F1]);
await as('authenticated', F3, `select public.friend_request('Gerrit')`);
check('отклонение заявки', (await val('authenticated', F2, 'select public.friend_respond($1, false) as v', [F3])).status === 'declined');
fl = await val('authenticated', F3, 'select public.friends_list() as v');
check('отправителю отказ не показывается (заявка «ждёт»)', fl.outgoing.length === 1 && fl.friends.length === 0);
check('у получателя отклонённой заявки нет во входящих', (await val('authenticated', F2, 'select public.friends_list() as v')).incoming.length === 0);
check('повтор отклонённой заявки ничего не меняет', (await val('authenticated', F3, `select public.friend_request('Gerrit') as v`)).status === 'sent'
  && (await val('authenticated', F2, 'select public.friends_list() as v')).incoming.length === 0);

r = await val('authenticated', F3, 'select public.friend_suggestions() as v');
check('подсказки не включают себя', Array.isArray(r) && !r.some((x) => x.username === 'Hanna'));

// Дуэли
await fails('дуэль с неверным результатом отклоняется', 'authenticated', F1, `select public.duel_create($1, 'nl', 'A1', 7, 11, 30000)`, [F2], /invalid_result/);
await fails('дуэль со слишком быстрым временем отклоняется', 'authenticated', F1, `select public.duel_create($1, 'nl', 'A1', 7, 10, 100)`, [F2], /invalid_result/);
await fails('дуэль с неизвестным языком отклоняется', 'authenticated', F1, `select public.duel_create($1, 'xx', 'A1', 7, 5, 30000)`, [F2], /invalid_result/);
const D1 = (await val('authenticated', F1, `select public.duel_create($1, 'nl', 'A2', 12345, 8, 40000) as v`, [F2]));
check('дуэль создана', !!D1);
let dl = await val('authenticated', F2, 'select public.duels_list() as v');
check('соперник видит вызов, но не чужой результат', dl.incoming.length === 1 && dl.incoming[0].seed === 12345 && !('my_score' in dl.incoming[0]) && !JSON.stringify(dl.incoming[0]).includes('40000'));
check('счётчик входящих в touch_presence', (await val('authenticated', F2, 'select public.touch_presence() as v')).duels === 1);
await fails('автор не может сыграть за соперника', 'authenticated', F1, 'select public.duel_play($1, 10, 9000)', [D1], /not_found/);
await fails('посторонний не может сыграть', 'authenticated', F3, 'select public.duel_play($1, 10, 9000)', [D1], /not_found/);
r = await val('authenticated', F2, 'select public.duel_play($1, 8, 35000) as v', [D1]);
check('ничья по очкам решается временем (быстрее — победа)', r.result === 'win' && r.their_score === 8, JSON.stringify(r));
await fails('второй раз сыграть нельзя', 'authenticated', F2, 'select public.duel_play($1, 10, 9000)', [D1], /duel_closed/);
dl = await val('authenticated', F1, 'select public.duels_list() as v');
check('у автора дуэль в истории как поражение', dl.history[0]?.result === 'loss' && dl.history[0]?.their_score === 8);
check('счёт побед в списке друзей', (await val('authenticated', F2, 'select public.friends_list() as v')).friends[0].wins === 1);

const D2 = await val('authenticated', F1, `select public.duel_create($1, 'en', 'B1', 99, 5, 60000) as v`, [F2]);
await db.query(`update public.duels set expires_at = now() - interval '1 minute' where id = $1`, [D2]);
await fails('просроченную дуэль сыграть нельзя', 'authenticated', F2, 'select public.duel_play($1, 9, 20000)', [D2], /duel_expired/);
check('просроченная дуэль в истории', (await val('authenticated', F2, 'select public.duels_list() as v')).history.some((h) => h.state === 'expired'));
const D3 = await val('authenticated', F1, `select public.duel_create($1, 'nl', 'A1', 5, 5, 60000) as v`, [F2]);
await fails('посторонний не может отклонить', 'authenticated', F3, 'select public.duel_close($1)', [D3], /not_found/);
await succeeds('соперник отклоняет дуэль', 'authenticated', F2, 'select public.duel_close($1)', [D3]);
for (let i = 0; i < 3; i++) await as('authenticated', F1, `select public.duel_create($1, 'nl', 'A1', ${i + 10}, 5, 60000)`, [F2]);
await fails('не больше трёх открытых дуэлей одному другу', 'authenticated', F1, `select public.duel_create($1, 'nl', 'A1', 50, 5, 60000)`, [F2], /duel_limit/);

// Гонки
await db.query(`insert into public.xp_daily (user_id, day, amount) values ($1, $3, 120), ($2, $3, 80)`, [F1, F2, one(await db.query(`select (now() at time zone 'Europe/Amsterdam')::date as d`)).d]);
const R1 = await val('authenticated', F1, 'select public.race_create($1) as v', [F2]);
check('гонка создана', !!R1);
await fails('вторая гонка той же паре на этой неделе запрещена', 'authenticated', F2, 'select public.race_create($1)', [F1], /race_exists/);
await fails('автор не может принять свою гонку', 'authenticated', F1, 'select public.race_respond($1, true)', [R1], /not_found/);
await succeeds('соперник принимает гонку', 'authenticated', F2, 'select public.race_respond($1, true)', [R1]);
r = await val('authenticated', F2, 'select public.races_list() as v');
check('гонка считает опыт недели', r.current[0]?.status === 'active' && r.current[0].my_xp === 80 && r.current[0].their_xp === 120, JSON.stringify(r.current));

// Удаление из друзей закрывает открытые вызовы
await succeeds('удаление из друзей', 'authenticated', F2, 'select public.friend_remove($1)', [F1]);
check('открытые дуэли бывших друзей закрыты', one(await db.query(`select count(*)::int as n from public.duels where status = 'pending' and (challenger = $1 or opponent = $1)`, [F1])).n === 0);
check('после удаления друзей нет', (await val('authenticated', F1, 'select public.friends_list() as v')).friends.length === 0);

// Удаление аккаунта убирает все связи
await as('authenticated', F3, 'select public.delete_account()');
check('удаление аккаунта стирает заявки', one(await db.query('select count(*)::int as n from public.friendships where requester = $1 or addressee = $1', [F3])).n === 0);
check('в рейтинге есть общий опыт для рамок', 'total' in (one(await as('anon', null, `select public.leaderboard('all') as v`)).v.rows[0] || { total: 0 }));

// ---------- Подписка NeoDeo Plus и промокоды ----------
console.log('\nПодписка и промокоды');
const P1 = await signUp('plus1@example.test', { username: 'Plus_one' });
const P2 = await signUp('plus2@example.test', { username: 'Plus_two' });
await db.query(`insert into private.premium_packs (lang, version, data) values ('nl', 'abcdef12', '{"TOPICS_RAW":[{"id":"secret"}]}')`);

for (const t of ['premium_packs', 'subscriptions', 'promo_codes', 'promo_redemptions', 'promo_attempts', 'webhook_events']) {
  await fails(`таблица private.${t} закрыта для пользователя`, 'authenticated', P1, `select * from private.${t}`, [], /permission denied/);
}
await fails('пользователь не может выдать себе подписку', 'authenticated', P1,
  `insert into private.promo_redemptions (code_id, user_id) values (1, $1)`, [P1], /permission denied/);
await fails('гость не видит статус подписки', 'anon', null, 'select public.premium_status()', [], /permission denied|not authenticated/);
let st = await val('authenticated', P1, 'select public.premium_status() as v');
check('без подписки доступа нет', st.active === false && st.source === null && st.packs.nl === 'abcdef12', JSON.stringify(st));
await fails('платные уроки без подписки не выдаются', 'authenticated', P1, `select public.premium_pack('nl')`, [], /premium_required/);
await fails('гостю платные уроки не выдаются', 'anon', null, `select public.premium_pack('nl')`, [], /permission denied/);

// Уведомления Polar может присылать только сервер
const sub = (o) => JSON.stringify({ id: 'sub_1', status: 'active', customer_id: 'cus_1', product_id: 'prod_m', recurring_interval: 'month',
  current_period_end: new Date(Date.now() + 30 * 864e5).toISOString(), cancel_at_period_end: false, modified_at: '2026-12-01T10:00:00Z',
  customer: { external_id: P1 }, ...o });
await fails('пользователь не может вызвать polar_apply', 'authenticated', P1, 'select public.polar_apply($1, $2, $3)', ['evt_x', 'subscription.active', sub({})], /permission denied/);
await fails('гость не может вызвать polar_apply', 'anon', null, 'select public.polar_apply($1, $2, $3)', ['evt_x', 'subscription.active', sub({})], /permission denied/);
check('сервер записывает подписку', (await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_1', 'subscription.active', sub({})])) === 'ok');
check('повтор того же уведомления пропускается', (await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_1', 'subscription.active', sub({})])) === 'duplicate');
st = await val('authenticated', P1, 'select public.premium_status() as v');
check('после оплаты доступ открыт', st.active === true && st.source === 'subscription' && st.subscription?.interval === 'month', JSON.stringify(st));
const pk = await val('authenticated', P1, `select public.premium_pack('nl') as v`);
check('подписчик получает платные уроки', pk?.version === 'abcdef12' && pk.data.TOPICS_RAW[0].id === 'secret');
// Пакеты для других языков объяснений (0006_ui_languages.sql)
await db.query(`insert into private.premium_packs (lang, version, data) values ('nl-uk', 'abcdef34', '{"TOPICS_RAW":[{"id":"secret-uk"}]}'), ('nl-en', 'abcdef56', '{"TOPICS_RAW":[]}')`);
const pkUk = await val('authenticated', P1, `select public.premium_pack('nl-uk') as v`);
check('подписчик получает уроки с украинским переводом', pkUk?.version === 'abcdef34' && pkUk.data.TOPICS_RAW[0].id === 'secret-uk');
st = await val('authenticated', P1, 'select public.premium_status() as v');
check('статус подписки называет версии всех пакетов', st.packs['nl-uk'] === 'abcdef34' && st.packs['nl-en'] === 'abcdef56' && st.packs.nl === 'abcdef12', JSON.stringify(st.packs));
check('неизвестный ключ пакета ничего не выдаёт', (await val('authenticated', P1, `select public.premium_pack('nl-de') as v`)) == null);
try {
  await db.query(`insert into private.premium_packs (lang, version, data) values ('de', 'abcdef78', '{}')`);
  bad('пакет с неизвестным языком не сохраняется', 'запись прошла');
} catch { ok('пакет с неизвестным языком не сохраняется'); }
check('чужая подписка не даёт доступа', (await val('authenticated', P2, 'select public.premium_status() as v')).active === false);

// Старое уведомление, пришедшее позже, не отменяет новое
await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_2', 'subscription.revoked', sub({ status: 'canceled', ended_at: '2026-11-01T00:00:00Z', modified_at: '2026-11-01T00:00:00Z' })]);
check('устаревшее уведомление не закрывает доступ', (await val('authenticated', P1, 'select public.premium_status() as v')).active === true);
// Отмена в конце периода: доступ остаётся до конца оплаченного срока
await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_3', 'subscription.canceled', sub({ cancel_at_period_end: true, modified_at: '2026-12-02T00:00:00Z' })]);
st = await val('authenticated', P1, 'select public.premium_status() as v');
check('после отмены доступ до конца периода', st.active === true && st.subscription.cancel_at_period_end === true);
await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_4', 'subscription.revoked', sub({ status: 'canceled', ended_at: '2026-12-03T00:00:00Z', modified_at: '2026-12-03T00:00:00Z' })]);
check('после окончания подписки доступ закрыт', (await val('authenticated', P1, 'select public.premium_status() as v')).active === false);
await fails('после окончания уроки не выдаются', 'authenticated', P1, `select public.premium_pack('nl')`, [], /premium_required/);
check('подписка с чужим или неверным id не привязывается',
  (await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_5', 'subscription.active', sub({ id: 'sub_2', customer: { external_id: 'not-a-uuid' } })])) === 'no_user');
check('прочие уведомления игнорируются', (await val('service_role', null, 'select public.polar_apply($1, $2, $3) as v', ['evt_6', 'order.paid', sub({})])) === 'ignored');

// Промокоды
await fails('обычный пользователь не может создать промокод', 'authenticated', P1, `select public.admin_promo_create('x', 30, 1)`, [], /forbidden/);
await fails('админ без 2FA не может создать промокод', 'authenticated', ADM, `select public.admin_promo_create('x', 30, 1)`, [], /forbidden/);
AAL = 'aal2';
await fails('промокод: неверный срок', 'authenticated', ADM, `select public.admin_promo_create('x', 0, 1)`, [], /bad_days/);
await fails('промокод: слишком много людей', 'authenticated', ADM, `select public.admin_promo_create('x', 30, 1000)`, [], /bad_uses/);
const fam = await val('authenticated', ADM, `select public.admin_promo_create('Семья', null, 2) as v`);
const month = await val('authenticated', ADM, `select public.admin_promo_create('Пробный месяц', 30, 1) as v`);
check('промокод создаётся в формате NEO + 8 символов', /^NEO[A-Z2-9]{8}$/.test(fam.code) && fam.code !== month.code, JSON.stringify(fam));
const plist = await val('authenticated', ADM, 'select public.admin_promo_list() as v');
check('админ видит список промокодов', plist.length === 2 && plist.some((c) => c.note === 'Семья' && c.days === null));
check('создание промокода записано в журнал', (await val('authenticated', ADM, 'select public.admin_log_list() as v')).some((l) => l.action === 'promo_create' && l.target_name === 'Семья'));
AAL = 'aal1';

const pretty = `${fam.code.slice(0, 3)}-${fam.code.slice(3, 7)}-${fam.code.slice(7).toLowerCase()} `;
st = await val('authenticated', P1, 'select public.redeem_promo($1) as v', [pretty]);
check('семейный промокод открывает доступ навсегда (регистр и дефисы не важны)', st.active === true && st.forever === true && st.source === 'promo', JSON.stringify(st));
const redeem = (uid, code) => val('authenticated', uid, 'select public.redeem_promo($1) as v', [code]);
check('тот же промокод нельзя ввести дважды', (await redeem(P1, fam.code)).error === 'promo_already_used');
st = await val('authenticated', P2, 'select public.redeem_promo($1) as v', [month.code]);
check('промокод на 30 дней', st.active === true && st.forever === false && Math.abs(new Date(st.until) - Date.now() - 30 * 864e5) < 864e5, JSON.stringify(st));
const P3 = await signUp('plus3@example.test', { username: 'Plus_three' });
check('исчерпанный промокод не работает', (await redeem(P3, month.code)).error === 'promo_exhausted');
AAL = 'aal2';
await val('authenticated', ADM, 'select public.admin_promo_disable($1) as v', [fam.id]);
AAL = 'aal1';
check('отключённый промокод не работает', (await redeem(P3, fam.code)).error === 'promo_invalid');
check('отключение не забирает уже выданный доступ', (await val('authenticated', P1, 'select public.premium_status() as v')).active === true);
for (let i = 0; i < 8; i++) await redeem(P3, 'NEO-AAAA-AAAA');
check('после 10 попыток в час ввод кода блокируется', (await redeem(P3, 'NEO-BBBB-BBBB')).error === 'too_many_attempts');
check('после блокировки доступ так и не открылся', !(await val('authenticated', P3, 'select public.premium_status() as v')).active);
await fails('гость не может вводить промокоды', 'anon', null, 'select public.redeem_promo($1)', ['NEO-AAAA-AAAA'], /permission denied/);
await as('authenticated', P1, 'select public.delete_account()');
check('удаление аккаунта стирает промокоды пользователя', one(await db.query('select count(*)::int as n from private.promo_redemptions where user_id = $1', [P1])).n === 0);
check('подписка удалённого аккаунта остаётся без владельца', one(await db.query(`select count(*)::int as n from private.subscriptions where id = 'sub_1' and user_id is null`)).n === 1);
check('новые функции подписки недоступны гостю',
  !(await privCheck0('anon', 'public.redeem_promo(text)')) && !(await privCheck0('anon', 'public.admin_promo_create(text,integer,integer)')) && !(await privCheck0('authenticated', 'private.premium_until(uuid)')));

// ---------- Жалобы и блокировка ----------
const M1 = await signUp('mod1@example.test', { username: 'Mod_one' });
const M2 = await signUp('mod2@example.test', { username: 'Mod_two' });
const M3 = await signUp('mod3@example.test', { username: 'Mod_three' });
await db.query(`update public.profiles set xp = 50, last_day = current_date where id = any($1::uuid[])`, [[M1, M2, M3]]);
await as('authenticated', M1, `select public.friend_request('Mod_two')`);
await as('authenticated', M2, `select public.friend_request('Mod_one')`);
await as('authenticated', M1, `select public.duel_create($1, 'nl', 'A1', 7, 5, 9000)`, [M2]);
await as('authenticated', M1, `select public.race_create($1)`, [M2]);
await as('authenticated', M2, `select public.block_user(' mod_ONE ')`);
const pair = async (q) => one(await db.query(q, [M1, M2])).n;
check('блокировка заканчивает дружбу', (await pair('select count(*)::int as n from public.friendships where requester in ($1,$2) and addressee in ($1,$2)')) === 0);
check('блокировка отменяет дуэль и гонку',
  (await pair(`select count(*)::int as n from public.duels where status = 'pending' and challenger in ($1,$2) and opponent in ($1,$2)`)) === 0
  && (await pair('select count(*)::int as n from public.races where creator in ($1,$2) and rival in ($1,$2)')) === 0);
check('заблокированный думает, что заявка отправлена', (await val('authenticated', M1, `select public.friend_request('Mod_two') as v`)).status === 'sent');
check('но заявка не создаётся', (await pair('select count(*)::int as n from public.friendships where requester in ($1,$2) and addressee in ($1,$2)')) === 0);
await fails('заблокировавший сначала должен разблокировать', 'authenticated', M2, `select public.friend_request('Mod_one')`, [], /blocked_by_you/);
const names = async (uid, fn) => (await val('authenticated', uid, `select public.${fn} as v`)).rows.map((x) => x.username);
check('заблокированный пропал из рейтинга у того, кто заблокировал', !(await names(M2, "leaderboard('all')")).includes('Mod_one') && (await names(M2, "leaderboard('all')")).includes('Mod_three'));
check('у остальных рейтинг прежний', (await names(M3, "leaderboard('all')")).includes('Mod_one') && (await names(M1, "leaderboard('all')")).includes('Mod_two'));
check('в подсказках друзей нет ни того, ни другого',
  !(await val('authenticated', M1, 'select public.friend_suggestions() as v')).some((x) => x.username === 'Mod_two')
  && !(await val('authenticated', M2, 'select public.friend_suggestions() as v')).some((x) => x.username === 'Mod_one'));
check('в профиле видно только свою блокировку', (await val('authenticated', M2, `select public.public_profile('Mod_one') as v`)).blocked === true
  && (await val('authenticated', M1, `select public.public_profile('Mod_two') as v`)).blocked === false);
check('список заблокированных — только свой', (await val('authenticated', M2, 'select public.blocked_list() as v')).map((x) => x.username).join() === 'Mod_one'
  && (await val('authenticated', M1, 'select public.blocked_list() as v')).length === 0);
await as('authenticated', M1, `select public.unblock_user('Mod_two')`);
check('чужую блокировку снять нельзя', (await val('authenticated', M2, 'select public.blocked_list() as v')).length === 1);
await as('authenticated', M2, `select public.unblock_user('Mod_one')`);
check('после разблокировки заявка снова доходит', (await val('authenticated', M1, `select public.friend_request('Mod_two') as v`)).status === 'sent'
  && (await pair('select count(*)::int as n from public.friendships where requester in ($1,$2) and addressee in ($1,$2)')) === 1);
await fails('себя заблокировать нельзя', 'authenticated', M1, `select public.block_user('Mod_one')`, [], /cannot_target_self/);

await succeeds('жалоба отправляется', 'authenticated', M1, `select public.report_user('mod_two', 'photo', $1)`, ['  плохое фото  ']);
await as('authenticated', M1, `select public.report_user('Mod_two', 'photo')`);
check('повторная жалоба не дублируется', one(await db.query('select count(*)::int as n from private.reports')).n === 1);
await fails('жалоба с неизвестной причиной', 'authenticated', M1, `select public.report_user('Mod_two', 'x')`, [], /bad_reason/);
await fails('жалоба на себя', 'authenticated', M1, `select public.report_user('Mod_one', 'name')`, [], /cannot_target_self/);
await fails('гость не может жаловаться', 'anon', null, `select public.report_user('Mod_two', 'name')`, [], /permission denied/);
await fails('гость не может блокировать', 'anon', null, `select public.block_user('Mod_two')`, [], /permission denied/);
await fails('жалобы напрямую не читаются', 'authenticated', M1, 'select * from private.reports', [], /permission denied/);
await fails('блокировки напрямую не читаются', 'authenticated', M1, 'select * from private.blocks', [], /permission denied/);
await fails('ученик не видит список жалоб', 'authenticated', M2, 'select public.admin_reports_list()', [], /forbidden/);
await fails('админ без кода 2FA не видит жалобы', 'authenticated', ADM, 'select public.admin_reports_list()', [], /forbidden/);
AAL = 'aal2';
const reps = await val('authenticated', ADM, 'select public.admin_reports_list() as v');
check('админ видит жалобу', reps.length === 1 && reps[0].target_name === 'Mod_two' && reps[0].details === 'плохое фото' && reps[0].reporter === 'Mod_one', JSON.stringify(reps));
await as('authenticated', ADM, 'select public.admin_report_close($1)', [reps[0].id]);
check('разобранная жалоба уходит из списка', (await val('authenticated', ADM, 'select public.admin_reports_list() as v')).length === 0);
AAL = 'aal1';
await db.query(`insert into private.reports (reporter, target, reason, target_name) select $1, $2, 'other', 'Mod_two' from generate_series(1, 20)`, [M3, M2]);
await fails('не больше 20 жалоб в сутки', 'authenticated', M3, `select public.report_user('Mod_one', 'name')`, [], /report_limit/);
check('старые функции без проверки блокировок закрыты',
  !(await privCheck0('authenticated', 'private.friend_request(text)')) && !(await privCheck0('authenticated', 'private.leaderboard(text)')) && !(await privCheck0('anon', 'private.public_profile(text)')));
await as('authenticated', M2, 'select public.delete_account()');
check('удаление аккаунта убирает жалобы на него', one(await db.query('select count(*)::int as n from private.reports where target = $1', [M2])).n === 0);

const privDefiners = (await db.query(`
  select p.proname, p.proconfig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef`)).rows;
check('новые SECURITY DEFINER функции тоже с пустым search_path',
  privDefiners.every((f) => (f.proconfig || []).some((c) => /^search_path=("")?$/.test(c))), JSON.stringify(privDefiners));
const privCheck = async (role, fn) => one(await db.query(`select has_function_privilege($1, $2, 'execute') as v`, [role, fn])).v;
check('функции админа недоступны гостю', !(await privCheck('anon', 'public.admin_delete_user(uuid)')) && !(await privCheck('anon', 'public.admin_users(text,integer,integer)')));
check('private.check_target закрыта', !(await privCheck('authenticated', 'private.check_target(uuid,uuid)')));

console.log(`\n${failed ? '❌' : '✅'} Пройдено: ${passed}, ошибок: ${failed}\n`);
process.exit(failed ? 1 : 0);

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
    banned_until timestamptz
  );
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`);

const sql = readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url), 'utf8');
try {
  await db.exec(sql);
  ok('миграция 0001_init.sql применяется');
} catch (e) {
  bad('миграция 0001_init.sql применяется', e.message);
  process.exit(1);
}

// ---------- Помощники ----------
async function as(role, uid, query, params = []) {
  await db.exec('reset role');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid || '']);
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

console.log(`\n${failed ? '❌' : '✅'} Пройдено: ${passed}, ошибок: ${failed}\n`);
process.exit(failed ? 1 : 0);

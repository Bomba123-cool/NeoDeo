-- =====================================================================
--  NeoDeo 2.0 — схема базы данных
--  Принципы безопасности:
--   • RLS включён на всех таблицах; пользователь видит и меняет только свою строку.
--   • Права на колонки: опыт, серию дней, тариф и токен отписки нельзя изменить напрямую.
--   • Всё, что влияет на рейтинг, проходит через функции с проверками и лимитами.
--   • Функции SECURITY DEFINER с пустым search_path; право на вызов выдаётся точечно.
-- =====================================================================

-- ---------- Профили ----------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  username        text not null,
  created_at      timestamptz not null default now(),
  level           text check (level in ('A1', 'A2', 'B1', 'B2')),
  goals           text[] not null default '{}'
                  check (goals <@ array['move', 'work', 'study', 'exam', 'travel', 'family', 'fun']::text[]),
  daily_goal      smallint not null default 50 check (daily_goal in (20, 50, 100, 150)),
  study_days      smallint[] not null default '{1,2,3,4,5,6,7}'
                  check (study_days <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[] and cardinality(study_days) <= 7),
  reminder_hour   smallint not null default 19 check (reminder_hour between 0 and 23),
  email_reminders boolean not null default false,
  timezone        text not null default 'Europe/Amsterdam' check (char_length(timezone) between 1 and 64),
  settings        jsonb not null default '{}'
                  check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 8192),
  progress        jsonb not null default '{}'
                  check (jsonb_typeof(progress) = 'object' and octet_length(progress::text) <= 262144),
  xp              integer not null default 0 check (xp >= 0),
  streak          integer not null default 0 check (streak >= 0),
  last_day        date,
  last_reminded   date,
  plan            text not null default 'free' check (plan in ('free', 'plus', 'pro')),
  unsub_token     uuid not null default gen_random_uuid() unique,
  xp_bucket       real not null default 300,
  xp_bucket_at    timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[A-Za-z0-9_.А-Яа-яЁё-]{3,20}$'),
  constraint profiles_username_reserved check (lower(username) <> all (array[
    'admin', 'administrator', 'root', 'support', 'neodeo', 'moderator', 'system',
    'null', 'undefined', 'help', 'info', 'staff'
  ]))
);
comment on table public.profiles is 'Профиль ученика NeoDeo (1:1 с auth.users)';

create unique index profiles_username_key on public.profiles (lower(username));
create index profiles_xp_idx on public.profiles (xp desc) where xp > 0;
create index profiles_reminders_idx on public.profiles (reminder_hour) where email_reminders;

-- Опыт по дням (для недельного рейтинга и дневного лимита)
create table public.xp_daily (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null,
  amount  integer not null default 0 check (amount between 0 and 5000),
  primary key (user_id, day)
);
create index xp_daily_day_idx on public.xp_daily (day);

-- Результаты вызова дня: одна (первая) попытка в день
create table public.challenge (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  score      smallint not null check (score between 0 and 10),
  total      smallint not null check (total = 10),
  ms         integer not null check (ms between 5000 and 3600000),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
create index challenge_day_idx on public.challenge (day, score desc, ms);

-- ---------- Доступ ----------
alter table public.profiles enable row level security;
alter table public.xp_daily enable row level security;
alter table public.challenge enable row level security;

-- Supabase по умолчанию выдаёт anon/authenticated все права на новые таблицы — забираем
revoke all on public.profiles, public.xp_daily, public.challenge from public, anon, authenticated;

create policy "Профиль: чтение своего" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy "Профиль: изменение своего" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
-- Политик для xp_daily и challenge нет: доступ только через функции ниже

-- Читать можно всё, кроме служебных полей (токен отписки, лимиты)
grant select (id, username, created_at, level, goals, daily_goal, study_days, reminder_hour,
              email_reminders, timezone, settings, progress, xp, streak, last_day, plan)
  on public.profiles to authenticated;
-- Менять — только собственные настройки; xp, streak, plan и пр. меняют лишь функции сервера
grant update (username, level, goals, daily_goal, study_days, reminder_hour,
              email_reminders, timezone, settings, progress)
  on public.profiles to authenticated;

-- ---------- Проверка часового пояса ----------
create function public.profiles_check_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.timezone is distinct from old.timezone then
    if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
      raise exception 'invalid_timezone' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_check_timezone
  before insert or update of timezone on public.profiles
  for each row execute function public.profiles_check_timezone();

-- ---------- Создание профиля при регистрации ----------
-- Данные из формы регистрации (raw_user_meta_data) не доверенные: берём только допустимые значения
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m     jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  uname text := btrim(coalesce(m ->> 'username', ''));
  lvl   text;
  g     text[];
  dg    smallint;
  sd    smallint[];
  rh    smallint;
  tz    text;
begin
  if uname !~ '^[A-Za-z0-9_.А-Яа-яЁё-]{3,20}$' then
    raise exception 'invalid_username' using errcode = '22023';
  end if;

  lvl := case when m ->> 'level' in ('A1', 'A2', 'B1', 'B2') then m ->> 'level' end;

  select coalesce(array_agg(distinct v), '{}') into g
  from jsonb_array_elements_text(case when jsonb_typeof(m -> 'goals') = 'array' then m -> 'goals' else '[]'::jsonb end) as v
  where v in ('move', 'work', 'study', 'exam', 'travel', 'family', 'fun');

  dg := case when m ->> 'daily_goal' in ('20', '50', '100', '150') then (m ->> 'daily_goal')::smallint else 50 end;

  select coalesce(array_agg(d order by d), '{1,2,3,4,5,6,7}') into sd
  from (
    select distinct v::smallint as d
    from jsonb_array_elements_text(case when jsonb_typeof(m -> 'study_days') = 'array' then m -> 'study_days' else '[]'::jsonb end) as v
    where v in ('1', '2', '3', '4', '5', '6', '7')
  ) s;

  rh := case when coalesce(m ->> 'reminder_hour', '') ~ '^[0-9]{1,2}$' and (m ->> 'reminder_hour')::int between 0 and 23
             then (m ->> 'reminder_hour')::smallint else 19 end;

  tz := case when exists (select 1 from pg_catalog.pg_timezone_names where name = m ->> 'timezone')
             then m ->> 'timezone' else 'Europe/Amsterdam' end;

  insert into public.profiles (id, username, level, goals, daily_goal, study_days, reminder_hour, email_reminders, timezone)
  values (new.id, uname, lvl, g, dg, sd, rh, coalesce(m ->> 'email_reminders', '') = 'true', tz);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Начисление опыта ----------
-- Лимиты: 300 XP за вызов, 5000 XP в сутки, «ведро токенов» (3 XP/с, ёмкость 300),
-- поэтому накрутить рейтинг скриптом не получится.
create function public.grant_xp(amount integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  uid     uuid := auth.uid();
  req     integer := greatest(0, least(coalesce(grant_xp.amount, 0), 300));
  p       public.profiles%rowtype;
  t       date;
  already integer;
  bucket  real;
  added   integer;
  new_st  integer;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  select * into p from public.profiles where id = uid for update;
  if not found then
    raise exception 'profile not found' using errcode = 'P0002';
  end if;

  t := (now() at time zone p.timezone)::date;
  select coalesce((select x.amount from public.xp_daily x where x.user_id = uid and x.day = t), 0) into already;

  bucket := least(300, p.xp_bucket + extract(epoch from (now() - p.xp_bucket_at))::real * 3);
  added  := greatest(0, least(req, 5000 - already, floor(bucket)::integer));

  new_st := case
    when req = 0 then p.streak
    when p.last_day = t then greatest(p.streak, 1)
    when p.last_day = t - 1 then p.streak + 1
    else 1
  end;

  update public.profiles
     set xp = xp + added,
         streak = new_st,
         last_day = case when req > 0 then t else last_day end,
         xp_bucket = bucket - added,
         xp_bucket_at = now()
   where id = uid;

  if added > 0 then
    insert into public.xp_daily as x (user_id, day, amount) values (uid, t, added)
    on conflict (user_id, day) do update set amount = x.amount + excluded.amount;
  end if;

  return jsonb_build_object('xp', p.xp + added, 'streak', new_st, 'today', already + added, 'granted', added);
end;
$$;

-- ---------- Рейтинг ----------
create function public.leaderboard(period text default 'week')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid  uuid := auth.uid();
  wk   date := date_trunc('week', now() at time zone 'Europe/Amsterdam')::date;
  v_rows jsonb;
  v_me   jsonb;
begin
  with scores as (
    select p.id, p.username, p.level,
           case when p.last_day >= (now() at time zone p.timezone)::date - 1 then p.streak else 0 end as streak,
           case when period = 'week' then coalesce(w.xp, 0) else p.xp end as xp
    from public.profiles p
    left join (
      select x.user_id, sum(x.amount)::integer as xp
      from public.xp_daily x
      where x.day >= wk and period = 'week'
      group by x.user_id
    ) w on w.user_id = p.id
  ),
  ranked as (
    select s.*, row_number() over (order by s.xp desc, s.username) as rank
    from scores s
    where s.xp > 0
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'username', r.username, 'level', r.level,
                                                  'streak', r.streak, 'xp', r.xp, 'me', r.id = uid) order by r.rank)
              from ranked r where r.rank <= 50), '[]'::jsonb),
    (select jsonb_build_object('rank', r.rank, 'username', r.username, 'level', r.level,
                               'streak', r.streak, 'xp', r.xp, 'me', true)
     from ranked r where r.id = uid)
  into v_rows, v_me;

  return jsonb_build_object('rows', v_rows, 'me', v_me);
end;
$$;

-- ---------- Вызов дня ----------
create function public.submit_challenge(p_score integer, p_total integer, p_ms integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid     uuid := auth.uid();
  d       date := (now() at time zone 'Europe/Amsterdam')::date;
  v_first boolean;
  rnk     integer;
  players integer;
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if p_total is distinct from 10 or p_score is null or p_score not between 0 and 10
     or p_ms is null or p_ms not between 5000 and 3600000 then
    raise exception 'invalid_result' using errcode = '22023';
  end if;

  insert into public.challenge (user_id, day, score, total, ms)
  values (uid, d, p_score, p_total, p_ms)
  on conflict (user_id, day) do nothing;
  v_first := found;

  select r.rank, r.players into rnk, players
  from (
    select c.user_id, row_number() over (order by c.score desc, c.ms) as rank, count(*) over () as players
    from public.challenge c where c.day = d
  ) r
  where r.user_id = uid;

  return jsonb_build_object('first', v_first, 'rank', rnk, 'players', players);
end;
$$;

create function public.challenge_board()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select c.user_id, p.username, c.score, c.total, c.ms,
           row_number() over (order by c.score desc, c.ms) as rank
    from public.challenge c
    join public.profiles p on p.id = c.user_id
    where c.day = (now() at time zone 'Europe/Amsterdam')::date
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'username', r.username, 'score', r.score,
                                                          'total', r.total, 'ms', r.ms, 'me', r.user_id = auth.uid())
                                       order by r.rank)
                      from ranked r where r.rank <= 50), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', r.rank, 'username', r.username, 'score', r.score,
                                     'total', r.total, 'ms', r.ms, 'me', true)
           from ranked r where r.user_id = auth.uid())
  );
$$;

-- ---------- Вспомогательные функции аккаунта ----------
create function public.username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(btrim(name), '') ~ '^[A-Za-z0-9_.А-Яа-яЁё-]{3,20}$'
     and lower(btrim(name)) <> all (array['admin', 'administrator', 'root', 'support', 'neodeo', 'moderator',
                                          'system', 'null', 'undefined', 'help', 'info', 'staff'])
     and not exists (
       select 1 from public.profiles p
       where lower(p.username) = lower(btrim(name)) and p.id is distinct from auth.uid()
     );
$$;

-- Удаление аккаунта: каскадно удаляет профиль, опыт и результаты
create function public.delete_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  delete from auth.users where id = uid;
end;
$$;

-- Отписка по ссылке из письма (без входа в аккаунт)
create function public.unsubscribe_reminders(token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if token is null then
    return false;
  end if;
  update public.profiles set email_reminders = false where unsub_token = token;
  return found;
end;
$$;

-- Для функции рассылки: кого пора напомнить прямо сейчас (в их местный час и день занятий),
-- если сегодня ещё не занимались и не получали письмо. Сразу помечает как «напомнено».
create function public.claim_due_reminders(max_rows integer default 500)
returns table (user_id uuid, email text, username text, unsub_token uuid, streak integer, daily_goal smallint)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  return query
  with due as (
    select p.id
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.email_reminders
      and u.email is not null
      and u.email_confirmed_at is not null
      and u.deleted_at is null
      and (u.banned_until is null or u.banned_until < now())
      and extract(hour from now() at time zone p.timezone)::integer = p.reminder_hour
      and extract(isodow from now() at time zone p.timezone)::smallint = any (p.study_days)
      and (p.last_day is null or p.last_day < (now() at time zone p.timezone)::date)
      and (p.last_reminded is null or p.last_reminded < (now() at time zone p.timezone)::date)
    order by p.id
    limit greatest(1, least(coalesce(max_rows, 500), 1000))
    for update of p skip locked
  ),
  marked as (
    update public.profiles p
       set last_reminded = (now() at time zone p.timezone)::date
      from due
     where p.id = due.id
    returning p.id, p.username, p.unsub_token, p.streak, p.last_day, p.timezone, p.daily_goal
  )
  select m.id, u.email::text, m.username, m.unsub_token,
         case when m.last_day >= (now() at time zone m.timezone)::date - 1 then m.streak else 0 end,
         m.daily_goal
  from marked m
  join auth.users u on u.id = m.id;
end;
$$;

-- ---------- Права на вызов функций ----------
-- В Postgres/Supabase функции по умолчанию может вызвать кто угодно — закрываем всё и открываем точечно
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant execute on function public.grant_xp(integer) to authenticated;
grant execute on function public.submit_challenge(integer, integer, integer) to authenticated;
grant execute on function public.delete_account() to authenticated;
grant execute on function public.leaderboard(text) to anon, authenticated;
grant execute on function public.challenge_board() to anon, authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.unsubscribe_reminders(uuid) to anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;

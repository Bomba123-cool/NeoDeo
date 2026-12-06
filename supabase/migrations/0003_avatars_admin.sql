-- =====================================================================
--  NeoDeo 2.0 — аватарки, публичный профиль и админ-панель
--  • Аватарка: готовая картинка (p:<id>) или своё фото (u:<id пользователя>/<время>.jpg)
--    в публичном хранилище avatars. Загружать и удалять можно только в своей папке.
--  • Админ: список в закрытой схеме private, все действия — через функции, которые
--    требуют вход с кодом 2FA (aal2) и пишут журнал действий.
-- =====================================================================

-- ---------- Аватарка в профиле ----------
alter table public.profiles add column avatar text;
alter table public.profiles add constraint profiles_avatar_format check (
  avatar is null
  or avatar ~ '^p:[a-z0-9-]{1,24}$'
  or (avatar ~ '^u:[0-9a-f-]{36}/[0-9]{10,16}\.jpg$' and left(avatar, 39) = 'u:' || id::text || '/')
);
grant select (avatar), update (avatar) on public.profiles to authenticated;

-- ---------- Хранилище фотографий ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 262144, array['image/jpeg'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- Админы и журнал (закрытая схема, недоступна через API) ----------
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table private.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create table private.admin_log (
  id          bigint generated always as identity primary key,
  at          timestamptz not null default now(),
  admin_id    uuid not null,
  action      text not null check (action in ('delete', 'ban', 'unban', 'clear_avatar')),
  target_id   uuid,
  target_name text,
  detail      text
);
create index admin_log_at_idx on private.admin_log (at desc);
alter table private.admins enable row level security;
alter table private.admin_log enable row level security;
revoke all on private.admins, private.admin_log from public, anon, authenticated;

-- Админ = есть в списке И вошёл с кодом из приложения (aal2)
create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
     and exists (select 1 from private.admins a where a.user_id = (select auth.uid()));
$$;

create function private.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return auth.uid();
end;
$$;

-- Нельзя трогать себя и других админов
create function private.check_target(target uuid, me uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if target is null or target = me then
    raise exception 'cannot_target_self' using errcode = '22023';
  end if;
  if exists (select 1 from private.admins a where a.user_id = target) then
    raise exception 'cannot_target_admin' using errcode = '42501';
  end if;
  select p.username into v_name from public.profiles p where p.id = target;
  if not found and not exists (select 1 from auth.users u where u.id = target) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return v_name;
end;
$$;

-- Сколько фото уже лежит в папке пользователя (для лимита загрузок; обходит RLS, чтобы политика не ссылалась сама на себя)
create function private.my_avatar_files()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from storage.objects o
  where o.bucket_id = 'avatars' and (storage.foldername(o.name))[1] = (select auth.uid())::text;
$$;

revoke all on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
-- Нужны политикам хранилища (они выполняются от имени пользователя)
grant execute on function private.is_admin(), private.my_avatar_files() to authenticated;

-- ---------- Политики хранилища ----------
create policy "Аватарки: загрузка в свою папку" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and name ~ '^[0-9a-f-]{36}/[0-9]{10,16}\.jpg$'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.my_avatar_files()) < 4
  );
create policy "Аватарки: свои файлы или админ" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));
create policy "Аватарки: удаление своих файлов или админом" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_admin())));

-- ---------- Рейтинг и вызов дня с аватарками ----------
create or replace function public.leaderboard(period text default 'week')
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
    select p.id, p.username, p.level, p.avatar,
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
                                                  'avatar', r.avatar, 'streak', r.streak, 'xp', r.xp,
                                                  'me', r.id = uid) order by r.rank)
              from ranked r where r.rank <= 50), '[]'::jsonb),
    (select jsonb_build_object('rank', r.rank, 'username', r.username, 'level', r.level,
                               'avatar', r.avatar, 'streak', r.streak, 'xp', r.xp, 'me', true)
     from ranked r where r.id = uid)
  into v_rows, v_me;

  return jsonb_build_object('rows', v_rows, 'me', v_me);
end;
$$;

create or replace function public.challenge_board()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select c.user_id, p.username, p.avatar, c.score, c.total, c.ms,
           row_number() over (order by c.score desc, c.ms) as rank
    from public.challenge c
    join public.profiles p on p.id = c.user_id
    where c.day = (now() at time zone 'Europe/Amsterdam')::date
  )
  select jsonb_build_object(
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', r.rank, 'username', r.username, 'avatar', r.avatar,
                                                          'score', r.score, 'total', r.total, 'ms', r.ms,
                                                          'me', r.user_id = auth.uid())
                                       order by r.rank)
                      from ranked r where r.rank <= 50), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', r.rank, 'username', r.username, 'avatar', r.avatar, 'score', r.score,
                                     'total', r.total, 'ms', r.ms, 'me', true)
           from ranked r where r.user_id = auth.uid())
  );
$$;

-- ---------- Публичный профиль (по имени) ----------
-- Только то, что и так видно в рейтинге, плюс достижения и число выученных слов
create function public.public_profile(name text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'username', p.username,
    'avatar', p.avatar,
    'level', p.level,
    'xp', p.xp,
    'streak', case when p.last_day >= (now() at time zone p.timezone)::date - 1 then p.streak else 0 end,
    'joined', p.created_at::date,
    'rank', case when p.xp > 0 then (select count(*) + 1 from public.profiles q where q.xp > p.xp) end,
    'words', case when jsonb_typeof(p.progress -> 'known') = 'object'
                  then (select count(*) from jsonb_object_keys(p.progress -> 'known')) else 0 end,
    'achievements', case when jsonb_typeof(p.progress -> 'achievements') = 'object'
                         then coalesce((select jsonb_agg(k order by k) from (
                                select k from jsonb_object_keys(p.progress -> 'achievements') k
                                where k ~ '^[a-z0-9]{1,20}$' limit 40) a), '[]'::jsonb)
                         else '[]'::jsonb end
  )
  from public.profiles p
  where lower(p.username) = lower(btrim(name));
$$;

-- ---------- Админ-панель ----------
-- Есть ли у меня права админа и вошёл ли я с кодом 2FA (отвечает только про себя)
create function public.admin_status()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'admin', exists (select 1 from private.admins a where a.user_id = (select auth.uid())),
    'aal', coalesce((select auth.jwt() ->> 'aal'), 'aal1')
  );
$$;

create function public.admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform private.require_admin();
  select jsonb_build_object(
    'users', count(*),
    'new_week', count(*) filter (where p.created_at >= now() - interval '7 days'),
    'active_today', count(*) filter (where p.last_day = (now() at time zone p.timezone)::date),
    'active_week', count(*) filter (where p.last_day >= (now() at time zone p.timezone)::date - 6),
    'total_xp', coalesce(sum(p.xp), 0),
    'photos', count(*) filter (where p.avatar like 'u:%'),
    'reminders', count(*) filter (where p.email_reminders),
    'banned', (select count(*) from auth.users u where u.banned_until > now())
  ) into v
  from public.profiles p;
  return v;
end;
$$;

create function public.admin_users(q text default '', p_limit integer default 50, p_offset integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  needle text := lower(btrim(coalesce(q, '')));
  lim    integer := least(greatest(coalesce(p_limit, 50), 1), 100);
  off    integer := greatest(coalesce(p_offset, 0), 0);
  v_total integer;
  v_rows  jsonb;
begin
  perform private.require_admin();
  if char_length(needle) > 100 then
    raise exception 'query_too_long' using errcode = '22023';
  end if;

  with found as (
    select u.id, u.email::text as email, u.created_at, u.last_sign_in_at, u.email_confirmed_at, u.banned_until,
           p.username, p.level, p.xp, p.streak, p.last_day, p.avatar, p.plan
    from auth.users u
    left join public.profiles p on p.id = u.id
    where needle = ''
       or strpos(lower(coalesce(p.username, '')), needle) > 0
       or strpos(lower(coalesce(u.email::text, '')), needle) > 0
  )
  select
    (select count(*) from found),
    coalesce((select jsonb_agg(jsonb_build_object(
        'id', f.id, 'username', f.username, 'email', f.email, 'created_at', f.created_at,
        'last_sign_in_at', f.last_sign_in_at, 'confirmed', f.email_confirmed_at is not null,
        'banned_until', case when f.banned_until > now() then f.banned_until end,
        'level', f.level, 'xp', coalesce(f.xp, 0), 'streak', coalesce(f.streak, 0), 'last_day', f.last_day,
        'avatar', f.avatar, 'plan', f.plan,
        'is_admin', exists (select 1 from private.admins a where a.user_id = f.id)
      ) order by f.created_at desc)
      from (select * from found order by created_at desc limit lim offset off) f), '[]'::jsonb)
  into v_total, v_rows;

  return jsonb_build_object('total', v_total, 'rows', v_rows);
end;
$$;

create function public.admin_delete_user(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me     uuid := private.require_admin();
  v_name text := private.check_target(target, me);
begin
  delete from auth.users where id = target;
  insert into private.admin_log (admin_id, action, target_id, target_name)
  values (me, 'delete', target, v_name);
end;
$$;

-- p_hours = 0 — разблокировать; иначе срок блокировки в часах (до 100 лет)
create function public.admin_ban_user(target uuid, p_hours integer)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  me      uuid := private.require_admin();
  v_name  text := private.check_target(target, me);
  v_until timestamptz;
begin
  if p_hours is null or p_hours not between 0 and 876000 then
    raise exception 'invalid_duration' using errcode = '22023';
  end if;
  v_until := case when p_hours = 0 then null else now() + make_interval(hours => p_hours) end;
  update auth.users set banned_until = v_until where id = target;
  if v_until is not null then
    -- Завершаем все сеансы: обновить токен входа больше не получится
    delete from auth.sessions where user_id = target;
  end if;
  insert into private.admin_log (admin_id, action, target_id, target_name, detail)
  values (me, case when v_until is null then 'unban' else 'ban' end, target, v_name,
          case when v_until is null then null else p_hours || ' ч' end);
  return v_until;
end;
$$;

create function public.admin_clear_avatar(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me     uuid := private.require_admin();
  v_name text := private.check_target(target, me);
begin
  update public.profiles set avatar = null where id = target;
  insert into private.admin_log (admin_id, action, target_id, target_name)
  values (me, 'clear_avatar', target, v_name);
end;
$$;

create function public.admin_log_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  perform private.require_admin();
  select coalesce(jsonb_agg(jsonb_build_object(
           'at', l.at, 'action', l.action, 'target_name', l.target_name, 'detail', l.detail,
           'admin', (select p.username from public.profiles p where p.id = l.admin_id)
         ) order by l.at desc), '[]'::jsonb)
  into v
  from (select * from private.admin_log order by at desc limit 100) l;
  return v;
end;
$$;

-- ---------- Права на вызов ----------
revoke execute on function public.public_profile(text), public.admin_status(), public.admin_stats(),
  public.admin_users(text, integer, integer), public.admin_delete_user(uuid), public.admin_ban_user(uuid, integer),
  public.admin_clear_avatar(uuid), public.admin_log_list()
  from public, anon, authenticated;
grant execute on function public.public_profile(text) to anon, authenticated;
grant execute on function public.admin_status(), public.admin_stats(), public.admin_users(text, integer, integer),
  public.admin_delete_user(uuid), public.admin_ban_user(uuid, integer), public.admin_clear_avatar(uuid),
  public.admin_log_list()
  to authenticated;

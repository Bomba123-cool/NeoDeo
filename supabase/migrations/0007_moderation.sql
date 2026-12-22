-- =====================================================================
--  NeoDeo 2.0 — 0007: жалобы и блокировка пользователей
--  Нужны ученикам и обязательны для App Store и Google Play: в сервисе видны
--  чужие имена и фото.
--  Безопасность:
--   • Таблицы лежат в закрытой схеме private: из браузера к ним доступа нет,
--     только через функции ниже, каждая проверяет auth.uid().
--   • Кто пожаловался и кто кого заблокировал, другой человек не узнаёт:
--     его заявка в друзья выглядит как отправленная.
--   • Жалобы читает только админ с кодом 2FA. Лимиты: 20 жалоб в сутки, 500 блокировок.
-- =====================================================================

create table private.blocks (
  blocker    uuid not null references public.profiles (id) on delete cascade,
  blocked    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  constraint blocks_not_self check (blocker <> blocked)
);
create index blocks_blocked_idx on private.blocks (blocked);

create table private.reports (
  id          bigint generated always as identity primary key,
  reporter    uuid references public.profiles (id) on delete set null,
  target      uuid not null references public.profiles (id) on delete cascade,
  reason      text not null check (reason in ('name', 'photo', 'cheating', 'other')),
  details     text check (char_length(details) <= 500),
  -- Как человек выглядел в момент жалобы: имя и фото он может успеть сменить
  target_name   text not null,
  target_avatar text,
  created_at  timestamptz not null default now(),
  closed_at   timestamptz,
  closed_by   uuid references auth.users (id) on delete set null
);
create index reports_target_idx on private.reports (target);
create index reports_reporter_idx on private.reports (reporter, created_at);
create index reports_open_idx on private.reports (created_at desc) where closed_at is null;

alter table private.blocks enable row level security;
alter table private.reports enable row level security;
revoke all on private.blocks, private.reports from public, anon, authenticated;

-- Новое действие в журнале админа
alter table private.admin_log drop constraint admin_log_action_check;
alter table private.admin_log add constraint admin_log_action_check
  check (action in ('delete', 'ban', 'unban', 'clear_avatar', 'promo_create', 'promo_disable', 'report_close'));

-- ---------- Вспомогательные функции ----------
-- Есть ли блокировка между двумя людьми, в любую сторону
create function private.is_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.blocks x
                 where (x.blocker = a and x.blocked = b) or (x.blocker = b and x.blocked = a));
$$;

create function private.find_other(name text, me uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v uuid;
begin
  select p.id into v from public.profiles p where lower(p.username) = lower(btrim(coalesce(name, '')));
  if v is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  if v = me then
    raise exception 'cannot_target_self' using errcode = '22023';
  end if;
  return v;
end;
$$;

revoke all on function private.is_blocked(uuid, uuid), private.find_other(text, uuid) from public, anon, authenticated;

-- ---------- Блокировка ----------
create function public.block_user(name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := private.require_uid();
  v_to  uuid := private.find_other(name, uid);
begin
  if (select count(*) from private.blocks b where b.blocker = uid) >= 500 then
    raise exception 'block_limit' using errcode = '54000';
  end if;
  insert into private.blocks (blocker, blocked) values (uid, v_to) on conflict do nothing;
  -- Дружба, заявки и незавершённые вызовы между этими людьми заканчиваются
  delete from public.friendships f
   where (f.requester = uid and f.addressee = v_to) or (f.requester = v_to and f.addressee = uid);
  update public.duels set status = 'cancelled', finished_at = now()
   where status = 'pending' and ((challenger = uid and opponent = v_to) or (challenger = v_to and opponent = uid));
  delete from public.races
   where status in ('pending', 'active') and ((creator = uid and rival = v_to) or (creator = v_to and rival = uid));
end;
$$;

create function public.unblock_user(name text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  uuid := private.require_uid();
  v_to uuid := private.find_other(name, uid);
begin
  delete from private.blocks b where b.blocker = uid and b.blocked = v_to;
end;
$$;

create function public.blocked_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  v   jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('username', p.username, 'at', b.created_at) order by b.created_at desc), '[]'::jsonb)
    into v
  from private.blocks b join public.profiles p on p.id = b.blocked
  where b.blocker = uid;
  return v;
end;
$$;

-- ---------- Жалоба ----------
create function public.report_user(name text, p_reason text, p_details text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := private.require_uid();
  v_to  uuid := private.find_other(name, uid);
  v_txt text := nullif(left(btrim(coalesce(p_details, '')), 500), '');
begin
  if p_reason is null or p_reason not in ('name', 'photo', 'cheating', 'other') then
    raise exception 'bad_reason' using errcode = '22023';
  end if;
  if (select count(*) from private.reports r where r.reporter = uid and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'report_limit' using errcode = '54000';
  end if;
  -- Повторная жалоба на то же самое, пока первую не разобрали, ничего не добавляет
  if exists (select 1 from private.reports r
             where r.reporter = uid and r.target = v_to and r.reason = p_reason and r.closed_at is null) then
    return;
  end if;
  insert into private.reports (reporter, target, reason, details, target_name, target_avatar)
  select uid, p.id, p_reason, v_txt, p.username, p.avatar from public.profiles p where p.id = v_to;
end;
$$;

-- ---------- Админ: разбор жалоб ----------
create function public.admin_reports_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare v jsonb;
begin
  perform private.require_admin();
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', r.id, 'at', r.created_at, 'reason', r.reason, 'details', r.details,
           'target', r.target, 'target_name', r.target_name, 'target_avatar', r.target_avatar,
           'now_name', (select p.username from public.profiles p where p.id = r.target),
           'reporter', (select p.username from public.profiles p where p.id = r.reporter)
         ) order by r.created_at), '[]'::jsonb)
    into v
  from (select * from private.reports where closed_at is null order by created_at limit 100) r;
  return v;
end;
$$;

create function public.admin_report_close(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_admin();
  r  private.reports%rowtype;
begin
  update private.reports set closed_at = now(), closed_by = me
   where id = p_id and closed_at is null returning * into r;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into private.admin_log (admin_id, action, target_id, target_name) values (me, 'report_close', r.target, r.target_name);
end;
$$;

-- ---------- Заявки в друзья: заблокированные не могут писать друг другу ----------
-- Старая функция переезжает в закрытую схему, а новая сначала проверяет блокировку.
alter function public.friend_request(text) set schema private;
revoke all on function private.friend_request(text) from public, anon, authenticated;

create function public.friend_request(name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  uuid := private.require_uid();
  v_to uuid;
begin
  select p.id into v_to from public.profiles p where lower(p.username) = lower(btrim(coalesce(name, '')));
  if v_to is not null and exists (select 1 from private.blocks b where b.blocker = uid and b.blocked = v_to) then
    raise exception 'blocked_by_you' using errcode = '22023';
  end if;
  -- Нас заблокировали: не сообщаем об этом
  if v_to is not null and exists (select 1 from private.blocks b where b.blocker = v_to and b.blocked = uid) then
    return jsonb_build_object('status', 'sent');
  end if;
  return private.friend_request(name);
end;
$$;

-- ---------- Подсказки, рейтинг и профиль ----------
alter function public.friend_suggestions() set schema private;
revoke all on function private.friend_suggestions() from public, anon, authenticated;
create function public.friend_suggestions()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x.v order by x.ord), '[]'::jsonb)
  from jsonb_array_elements(private.friend_suggestions()) with ordinality as x(v, ord)
  where not private.is_blocked(auth.uid(), (x.v ->> 'id')::uuid);
$$;

-- Имена, которые заблокировал текущий человек (в рейтингах он их больше не видит)
create function private.my_blocked_names()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(p.username), '{}') from private.blocks b join public.profiles p on p.id = b.blocked
  where b.blocker = auth.uid();
$$;
revoke all on function private.my_blocked_names() from public, anon, authenticated;

create function private.hide_blocked(board jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with hidden as (select private.my_blocked_names() as names)
  select case when cardinality(h.names) = 0 then board else jsonb_set(board, '{rows}', coalesce((
           select jsonb_agg(x.v order by x.ord) from jsonb_array_elements(board -> 'rows') with ordinality as x(v, ord)
           where x.v ->> 'username' <> all (h.names)), '[]'::jsonb)) end
  from hidden h;
$$;
revoke all on function private.hide_blocked(jsonb) from public, anon, authenticated;

alter function public.leaderboard(text) set schema private;
revoke all on function private.leaderboard(text) from public, anon, authenticated;
create function public.leaderboard(period text default 'week')
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$ select private.hide_blocked(private.leaderboard(period)) $$;

alter function public.challenge_board() set schema private;
revoke all on function private.challenge_board() from public, anon, authenticated;
create function public.challenge_board()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$ select private.hide_blocked(private.challenge_board()) $$;

alter function public.public_profile(text) set schema private;
revoke all on function private.public_profile(text) from public, anon, authenticated;
create function public.public_profile(name text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when v is null then null
    else v || jsonb_build_object('blocked', exists (
      select 1 from private.blocks b join public.profiles p on p.id = b.blocked
      where b.blocker = auth.uid() and lower(p.username) = lower(btrim(name)))) end
  from (select private.public_profile(name) as v) q;
$$;

-- ---------- Права на вызов ----------
revoke execute on function public.block_user(text), public.unblock_user(text), public.blocked_list(),
  public.report_user(text, text, text), public.friend_request(text), public.friend_suggestions(),
  public.admin_reports_list(), public.admin_report_close(bigint),
  public.leaderboard(text), public.challenge_board(), public.public_profile(text) from public, anon;
grant execute on function public.block_user(text), public.unblock_user(text), public.blocked_list(),
  public.report_user(text, text, text), public.friend_request(text), public.friend_suggestions(),
  public.admin_reports_list(), public.admin_report_close(bigint) to authenticated;
-- Рейтинг, вызов дня и профиль видны и гостям — как раньше
grant execute on function public.leaderboard(text), public.challenge_board(), public.public_profile(text) to anon, authenticated;

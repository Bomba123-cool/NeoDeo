-- =====================================================================
--  NeoDeo 2.0 — 0004: друзья, статус «в сети», дуэли и недельные гонки
--  Безопасность:
--   • Новые таблицы закрыты RLS без политик: читать и менять их можно только
--     через функции ниже, каждая из которых проверяет auth.uid().
--   • Статус «в сети» и время последнего визита видят только взаимные друзья,
--     и только если человек не выключил это в настройках (show_online).
--   • Вызывать на дуэль и в гонку можно только друзей. Есть лимиты на заявки и вызовы.
--   • Результат дуэли присылает браузер (как и в вызове дня): сервер проверяет диапазоны
--     и что каждый игрок отвечает один раз.
-- =====================================================================

-- ---------- Статус «в сети» ----------
alter table public.profiles add column last_seen timestamptz;
alter table public.profiles add column show_online boolean not null default true;
-- last_seen меняет только touch_presence; show_online — сам пользователь
grant select (last_seen, show_online), update (show_online) on public.profiles to authenticated;

-- ---------- Таблицы ----------
create table public.friendships (
  requester  uuid not null references public.profiles (id) on delete cascade,
  addressee  uuid not null references public.profiles (id) on delete cascade,
  status     text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (requester, addressee),
  constraint friendships_not_self check (requester <> addressee)
);
-- Одна запись на пару, в какую бы сторону ни была заявка
create unique index friendships_pair_key on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee_idx on public.friendships (addressee, status);

create table public.duels (
  id          uuid primary key default gen_random_uuid(),
  challenger  uuid not null references public.profiles (id) on delete cascade,
  opponent    uuid not null references public.profiles (id) on delete cascade,
  lang        text not null check (lang in ('nl', 'en')),
  level       text not null check (level in ('A1', 'A2', 'B1', 'B2')),
  seed        integer not null check (seed > 0),
  c_score     smallint not null check (c_score between 0 and 10),
  c_ms        integer not null check (c_ms between 5000 and 3600000),
  o_score     smallint check (o_score between 0 and 10),
  o_ms        integer check (o_ms between 5000 and 3600000),
  status      text not null default 'pending' check (status in ('pending', 'done', 'declined', 'cancelled')),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '48 hours',
  finished_at timestamptz,
  constraint duels_not_self check (challenger <> opponent)
);
create index duels_opponent_idx on public.duels (opponent, status);
create index duels_challenger_idx on public.duels (challenger, status);

create table public.races (
  id         uuid primary key default gen_random_uuid(),
  creator    uuid not null references public.profiles (id) on delete cascade,
  rival      uuid not null references public.profiles (id) on delete cascade,
  week       date not null,
  status     text not null default 'pending' check (status in ('pending', 'active', 'declined')),
  created_at timestamptz not null default now(),
  constraint races_not_self check (creator <> rival)
);
-- Одна гонка на пару в неделю
create unique index races_pair_week_key on public.races (least(creator, rival), greatest(creator, rival), week);
create index races_rival_idx on public.races (rival, week);

alter table public.friendships enable row level security;
alter table public.duels enable row level security;
alter table public.races enable row level security;
revoke all on public.friendships, public.duels, public.races from public, anon, authenticated;

-- ---------- Вспомогательные функции (закрытая схема) ----------
create function private.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester = a and f.addressee = b) or (f.requester = b and f.addressee = a))
  );
$$;

create function private.this_week()
returns date
language sql
stable
set search_path = ''
as $$ select date_trunc('week', now() at time zone 'Europe/Amsterdam')::date $$;

-- Победитель дуэли: больше верных ответов, при равенстве — быстрее
create function private.duel_winner(st text, ch uuid, op uuid, cs smallint, cm integer, os smallint, om integer)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when st <> 'done' then null
    when cs > os or (cs = os and cm < om) then ch
    when os > cs or (cs = os and om < cm) then op
    else null
  end
$$;

create function private.require_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare v uuid := auth.uid();
begin
  if v is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  return v;
end;
$$;

revoke all on function private.are_friends(uuid, uuid), private.this_week(), private.duel_winner(text, uuid, uuid, smallint, integer, smallint, integer),
  private.require_uid() from public, anon, authenticated;

-- ---------- Присутствие ----------
-- Браузер вызывает раз в минуту, пока вкладка открыта. Возвращает счётчики для значка в меню.
create function public.touch_presence()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  update public.profiles set last_seen = now()
   where id = uid and (last_seen is null or last_seen < now() - interval '30 seconds');
  return jsonb_build_object(
    'requests', (select count(*) from public.friendships f where f.addressee = uid and f.status = 'pending'),
    'duels', (select count(*) from public.duels d where d.opponent = uid and d.status = 'pending' and d.expires_at > now()),
    'races', (select count(*) from public.races r where r.rival = uid and r.status = 'pending' and r.week = private.this_week())
  );
end;
$$;

-- ---------- Друзья ----------
create function public.friend_request(name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid   uuid := private.require_uid();
  v_to  uuid;
  v_rel public.friendships%rowtype;
begin
  select p.id into v_to from public.profiles p where lower(p.username) = lower(btrim(coalesce(name, '')));
  if v_to is null then
    raise exception 'user_not_found' using errcode = 'P0002';
  end if;
  if v_to = uid then
    raise exception 'cannot_friend_self' using errcode = '22023';
  end if;

  select * into v_rel from public.friendships f
   where (f.requester = uid and f.addressee = v_to) or (f.requester = v_to and f.addressee = uid)
   for update;

  if found then
    if v_rel.status = 'accepted' then
      return jsonb_build_object('status', 'friends');
    end if;
    -- Человек сам звал нас в друзья (или мы раньше отклонили) — встречная заявка = дружба
    if v_rel.requester = v_to then
      if (select count(*) from public.friendships f where uid in (f.requester, f.addressee) and f.status = 'accepted') >= 200 then
        raise exception 'friend_limit' using errcode = '54000';
      end if;
      update public.friendships set status = 'accepted', updated_at = now()
       where requester = v_to and addressee = uid;
      return jsonb_build_object('status', 'friends');
    end if;
    -- Наша заявка уже есть. Отклонённую можно повторить через 30 дней; отправителю отказ не показываем.
    if v_rel.status = 'declined' and v_rel.updated_at < now() - interval '30 days' then
      update public.friendships set status = 'pending', created_at = now(), updated_at = now()
       where requester = uid and addressee = v_to;
    end if;
    return jsonb_build_object('status', 'sent');
  end if;

  if (select count(*) from public.friendships f where uid in (f.requester, f.addressee) and f.status = 'accepted') >= 200 then
    raise exception 'friend_limit' using errcode = '54000';
  end if;
  if (select count(*) from public.friendships f where f.requester = uid and f.status = 'pending') >= 30 then
    raise exception 'request_limit' using errcode = '54000';
  end if;

  insert into public.friendships (requester, addressee) values (uid, v_to);
  return jsonb_build_object('status', 'sent');
end;
$$;

create function public.friend_respond(other uuid, accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  if accept and (select count(*) from public.friendships f where uid in (f.requester, f.addressee) and f.status = 'accepted') >= 200 then
    raise exception 'friend_limit' using errcode = '54000';
  end if;
  update public.friendships
     set status = case when accept then 'accepted' else 'declined' end, updated_at = now()
   where requester = other and addressee = uid and status = 'pending';
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object('status', case when accept then 'friends' else 'declined' end);
end;
$$;

-- Удалить из друзей или отозвать свою заявку
create function public.friend_remove(other uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  delete from public.friendships f
   where (f.requester = uid and f.addressee = other)
      or (f.requester = other and f.addressee = uid and f.status = 'accepted');
  -- Незавершённые вызовы между бывшими друзьями закрываем
  update public.duels set status = 'cancelled', finished_at = now()
   where status = 'pending' and ((challenger = uid and opponent = other) or (challenger = other and opponent = uid));
  delete from public.races
   where status = 'pending' and ((creator = uid and rival = other) or (creator = other and rival = uid));
end;
$$;

create function public.friends_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  wk  date := private.this_week();
  v   jsonb;
begin
  with rel as (
    select case when f.requester = uid then f.addressee else f.requester end as other,
           f.status, f.requester = uid as mine, f.created_at, f.updated_at
    from public.friendships f
    where uid in (f.requester, f.addressee)
  ),
  cards as (
    select r.*, p.username, p.avatar, p.level, p.xp,
           case when p.last_day >= (now() at time zone p.timezone)::date - 1 then p.streak else 0 end as streak,
           (r.status = 'accepted' and p.show_online and p.last_seen > now() - interval '3 minutes') as online,
           case when r.status = 'accepted' and p.show_online then p.last_seen end as seen
    from rel r join public.profiles p on p.id = r.other
  )
  select jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', c.other, 'username', c.username, 'avatar', c.avatar, 'level', c.level, 'xp', c.xp,
               'streak', c.streak, 'online', c.online, 'last_seen', c.seen, 'since', c.updated_at,
               'week_xp', coalesce((select sum(x.amount) from public.xp_daily x where x.user_id = c.other and x.day >= wk), 0),
               'wins', (select count(*) from public.duels d where d.status = 'done' and private.duel_winner(d.status, d.challenger, d.opponent, d.c_score, d.c_ms, d.o_score, d.o_ms) = uid
                          and ((d.challenger = uid and d.opponent = c.other) or (d.challenger = c.other and d.opponent = uid))),
               'losses', (select count(*) from public.duels d where d.status = 'done' and private.duel_winner(d.status, d.challenger, d.opponent, d.c_score, d.c_ms, d.o_score, d.o_ms) = c.other
                          and ((d.challenger = uid and d.opponent = c.other) or (d.challenger = c.other and d.opponent = uid))))
             order by c.online desc, c.seen desc nulls last, c.username)
      from cards c where c.status = 'accepted'), '[]'::jsonb),
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.other, 'username', c.username, 'avatar', c.avatar, 'level', c.level,
                                          'xp', c.xp, 'at', c.created_at) order by c.created_at desc)
      from cards c where c.status = 'pending' and not c.mine), '[]'::jsonb),
    -- Отклонённые заявки отправитель видит как ожидающие
    'outgoing', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.other, 'username', c.username, 'avatar', c.avatar, 'level', c.level,
                                          'xp', c.xp, 'at', c.created_at) order by c.created_at desc)
      from cards c where c.mine and c.status in ('pending', 'declined')), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

-- Кого можно позвать в друзья: активные ученики, сначала того же уровня
create function public.friend_suggestions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid  uuid := private.require_uid();
  v_lv text := (select p.level from public.profiles p where p.id = uid);
  v    jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'username', s.username, 'avatar', s.avatar,
                                               'level', s.level, 'xp', s.xp) order by s.ord), '[]'::jsonb)
    into v
  from (
    select p.id, p.username, p.avatar, p.level, p.xp,
           row_number() over (order by (p.level is not distinct from v_lv) desc, p.last_day desc nulls last, p.xp desc) as ord
    from public.profiles p
    where p.id <> uid
      and p.xp > 0
      and p.last_day >= current_date - 30
      and not exists (select 1 from public.friendships f
                       where (f.requester = uid and f.addressee = p.id) or (f.requester = p.id and f.addressee = uid))
      and not exists (select 1 from auth.users u where u.id = p.id and u.banned_until > now())
    order by ord
    limit 8
  ) s;
  return v;
end;
$$;

-- ---------- Дуэли ----------
-- Вызывающий сначала проходит 10 заданий сам, потом создаёт дуэль со своим результатом
create function public.duel_create(opponent uuid, p_lang text, p_level text, p_seed integer, p_score integer, p_ms integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  uuid := private.require_uid();
  v_id uuid;
begin
  if not private.are_friends(uid, opponent) then
    raise exception 'not_friends' using errcode = '42501';
  end if;
  if p_lang is null or p_lang not in ('nl', 'en') or p_level is null or p_level not in ('A1', 'A2', 'B1', 'B2')
     or p_seed is null or p_seed <= 0 or p_score is null or p_score not between 0 and 10
     or p_ms is null or p_ms not between 5000 and 3600000 then
    raise exception 'invalid_result' using errcode = '22023';
  end if;
  if (select count(*) from public.duels d where d.challenger = uid and d.status = 'pending' and d.expires_at > now()) >= 20
     or (select count(*) from public.duels d where d.challenger = uid and d.opponent = duel_create.opponent
                                              and d.status = 'pending' and d.expires_at > now()) >= 3
     or (select count(*) from public.duels d where d.challenger = uid and d.created_at > now() - interval '1 day') >= 50 then
    raise exception 'duel_limit' using errcode = '54000';
  end if;
  insert into public.duels (challenger, opponent, lang, level, seed, c_score, c_ms)
  values (uid, duel_create.opponent, p_lang, p_level, p_seed, p_score, p_ms)
  returning id into v_id;
  return v_id;
end;
$$;

create function public.duel_play(p_id uuid, p_score integer, p_ms integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  d   public.duels%rowtype;
  w   uuid;
begin
  if p_score is null or p_score not between 0 and 10 or p_ms is null or p_ms not between 5000 and 3600000 then
    raise exception 'invalid_result' using errcode = '22023';
  end if;
  select * into d from public.duels x where x.id = p_id and x.opponent = uid for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if d.status <> 'pending' then
    raise exception 'duel_closed' using errcode = '22023';
  end if;
  if d.expires_at <= now() then
    raise exception 'duel_expired' using errcode = '22023';
  end if;
  update public.duels set o_score = p_score, o_ms = p_ms, status = 'done', finished_at = now()
   where id = p_id
   returning * into d;
  w := private.duel_winner(d.status, d.challenger, d.opponent, d.c_score, d.c_ms, d.o_score, d.o_ms);
  return jsonb_build_object('their_score', d.c_score, 'their_ms', d.c_ms, 'my_score', d.o_score, 'my_ms', d.o_ms,
                            'result', case when w = uid then 'win' when w is null then 'draw' else 'loss' end);
end;
$$;

-- Отклонить (соперник) или отменить (автор) ещё не сыгранную дуэль
create function public.duel_close(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  update public.duels
     set status = case when opponent = uid then 'declined' else 'cancelled' end, finished_at = now()
   where id = p_id and status = 'pending' and uid in (challenger, opponent);
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

create function public.duels_list()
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
  with mine as (
    select d.*, case when d.challenger = uid then d.opponent else d.challenger end as other,
           d.challenger = uid as is_challenger,
           case when d.status = 'pending' and d.expires_at <= now() then 'expired' else d.status end as state
    from public.duels d
    where uid in (d.challenger, d.opponent)
  ),
  dl as (
    select m.*, p.username, p.avatar,
           private.duel_winner(m.status, m.challenger, m.opponent, m.c_score, m.c_ms, m.o_score, m.o_ms) as winner
    from mine m join public.profiles p on p.id = m.other
  )
  select jsonb_build_object(
    -- Результат соперника скрыт, пока вы не сыграли
    'incoming', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'username', r.username, 'avatar', r.avatar, 'friend', r.other,
                                          'lang', r.lang, 'level', r.level, 'seed', r.seed,
                                          'created_at', r.created_at, 'expires_at', r.expires_at) order by r.created_at desc)
      from dl r where r.state = 'pending' and not r.is_challenger), '[]'::jsonb),
    'outgoing', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'username', r.username, 'avatar', r.avatar, 'friend', r.other,
                                          'lang', r.lang, 'level', r.level, 'my_score', r.c_score, 'my_ms', r.c_ms,
                                          'created_at', r.created_at, 'expires_at', r.expires_at) order by r.created_at desc)
      from dl r where r.state = 'pending' and r.is_challenger), '[]'::jsonb),
    'history', coalesce((
      select jsonb_agg(h.j order by h.at desc) from (
        select jsonb_build_object(
                 'id', r.id, 'username', r.username, 'avatar', r.avatar, 'friend', r.other, 'state', r.state,
                 'lang', r.lang, 'level', r.level, 'challenger', r.is_challenger,
                 'my_score', case when r.is_challenger then r.c_score else r.o_score end,
                 'my_ms', case when r.is_challenger then r.c_ms else r.o_ms end,
                 'their_score', case when r.state = 'done' then (case when r.is_challenger then r.o_score else r.c_score end) end,
                 'their_ms', case when r.state = 'done' then (case when r.is_challenger then r.o_ms else r.c_ms end) end,
                 'result', case when r.state <> 'done' then null when r.winner = uid then 'win' when r.winner is null then 'draw' else 'loss' end,
                 'at', coalesce(r.finished_at, r.expires_at)) as j,
               coalesce(r.finished_at, r.expires_at) as at
        from dl r where r.state <> 'pending'
        order by coalesce(r.finished_at, r.expires_at) desc
        limit 30
      ) h), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

-- ---------- Недельные гонки ----------
create function public.race_create(rival uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid  uuid := private.require_uid();
  wk   date := private.this_week();
  v_id uuid;
begin
  if not private.are_friends(uid, rival) then
    raise exception 'not_friends' using errcode = '42501';
  end if;
  if (select count(*) from public.races r where r.creator = uid and r.week = wk) >= 10 then
    raise exception 'race_limit' using errcode = '54000';
  end if;
  insert into public.races (creator, rival, week) values (uid, race_create.rival, wk)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'race_exists' using errcode = '23505';
  end if;
  return v_id;
end;
$$;

create function public.race_respond(p_id uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
begin
  update public.races set status = case when accept then 'active' else 'declined' end
   where id = p_id and rival = uid and status = 'pending' and week = private.this_week();
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
end;
$$;

-- Гонки этой недели и итоги четырёх прошлых. Очки — опыт за неделю (пн–вс).
create function public.races_list()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := private.require_uid();
  wk  date := private.this_week();
  v   jsonb;
begin
  with mine as (
    select r.*, case when r.creator = uid then r.rival else r.creator end as other, r.creator = uid as is_creator
    from public.races r
    where uid in (r.creator, r.rival)
      and r.week >= wk - 28
      and (r.week = wk or r.status = 'active')
      and r.status <> 'declined'
  ),
  scored as (
    select m.*, p.username, p.avatar,
           coalesce((select sum(x.amount) from public.xp_daily x where x.user_id = uid and x.day between m.week and m.week + 6), 0) as my_xp,
           coalesce((select sum(x.amount) from public.xp_daily x where x.user_id = m.other and x.day between m.week and m.week + 6), 0) as their_xp
    from mine m join public.profiles p on p.id = m.other
  )
  select jsonb_build_object(
    'week', wk,
    'current', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'username', s.username, 'avatar', s.avatar, 'friend', s.other, 'status', s.status,
        'creator', s.is_creator, 'my_xp', s.my_xp, 'their_xp', s.their_xp) order by s.created_at)
      from scored s where s.week = wk), '[]'::jsonb),
    'past', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'username', s.username, 'avatar', s.avatar, 'week', s.week, 'my_xp', s.my_xp, 'their_xp', s.their_xp,
        'result', case when s.my_xp > s.their_xp then 'win' when s.my_xp < s.their_xp then 'loss' else 'draw' end)
        order by s.week desc)
      from scored s where s.week < wk), '[]'::jsonb)
  ) into v;
  return v;
end;
$$;

-- ---------- Рейтинг: общий опыт для рамок аватарок ----------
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
    select p.id, p.username, p.level, p.avatar, p.xp as total,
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
                                                  'avatar', r.avatar, 'streak', r.streak, 'xp', r.xp, 'total', r.total,
                                                  'me', r.id = uid) order by r.rank)
              from ranked r where r.rank <= 50), '[]'::jsonb),
    (select jsonb_build_object('rank', r.rank, 'username', r.username, 'level', r.level,
                               'avatar', r.avatar, 'streak', r.streak, 'xp', r.xp, 'total', r.total, 'me', true)
     from ranked r where r.id = uid)
  into v_rows, v_me;

  return jsonb_build_object('rows', v_rows, 'me', v_me);
end;
$$;

-- ---------- Публичный профиль: отношение к вам и статус «в сети» для друзей ----------
create or replace function public.public_profile(name text)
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
                                where k ~ '^[a-z0-9]{1,20}$' limit 60) a), '[]'::jsonb)
                         else '[]'::jsonb end,
    'relation', case
      when auth.uid() is null then null
      when p.id = auth.uid() then 'self'
      else (select case when f.status = 'accepted' then 'friends'
                        when f.requester = auth.uid() then 'sent'
                        when f.status = 'pending' then 'incoming'
                        else null end
            from public.friendships f
            where (f.requester = auth.uid() and f.addressee = p.id) or (f.requester = p.id and f.addressee = auth.uid()))
    end,
    'online', case when private.are_friends(auth.uid(), p.id) and p.show_online
                   then p.last_seen > now() - interval '3 minutes' end,
    'last_seen', case when private.are_friends(auth.uid(), p.id) and p.show_online then p.last_seen end
  )
  from public.profiles p
  where lower(p.username) = lower(btrim(name));
$$;

-- ---------- Права на вызов ----------
revoke execute on function public.touch_presence(), public.friend_request(text), public.friend_respond(uuid, boolean),
  public.friend_remove(uuid), public.friends_list(), public.friend_suggestions(),
  public.duel_create(uuid, text, text, integer, integer, integer), public.duel_play(uuid, integer, integer),
  public.duel_close(uuid), public.duels_list(), public.race_create(uuid), public.race_respond(uuid, boolean),
  public.races_list() from public, anon;
grant execute on function public.touch_presence(), public.friend_request(text), public.friend_respond(uuid, boolean),
  public.friend_remove(uuid), public.friends_list(), public.friend_suggestions(),
  public.duel_create(uuid, text, text, integer, integer, integer), public.duel_play(uuid, integer, integer),
  public.duel_close(uuid), public.duels_list(), public.race_create(uuid), public.race_respond(uuid, boolean),
  public.races_list() to authenticated;
-- leaderboard и public_profile пересозданы через create or replace — их права сохранились

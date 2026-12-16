-- =====================================================================
--  NeoDeo 2.0 — 0005: подписка NeoDeo Plus и промокоды
--  • Платные уроки (B1–B2, тексты, музыка) лежат в закрытой таблице
--    private.premium_packs и выдаются функцией premium_pack только тем,
--    у кого есть действующая подписка или промокод.
--  • Подписки приходят от платёжного сервиса Polar: его уведомления проверяет
--    функция supabase/functions/polar-webhook и записывает через polar_apply,
--    которую может вызвать только сервер (service_role).
--  • Промокоды создаёт админ (вход с 2FA). Ввод кода ограничен 10 попытками в час.
--  • Все новые таблицы — в закрытой схеме private, клиентам недоступны.
-- =====================================================================

-- ---------- Платные уроки ----------
create table private.premium_packs (
  lang       text primary key check (lang in ('nl', 'en')),
  version    text not null check (version ~ '^[0-9a-f]{8,64}$'),
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

-- ---------- Подписки Polar ----------
create table private.subscriptions (
  id                   text primary key check (length(id) between 1 and 100),
  user_id              uuid references auth.users (id) on delete set null,
  customer_id          text,
  product_id           text,
  status               text not null,
  recurring_interval   text,
  current_period_end   timestamptz,
  cancel_at_period_end boolean not null default false,
  ends_at              timestamptz,
  ended_at             timestamptz,
  modified_at          timestamptz not null,
  updated_at           timestamptz not null default now()
);
create index subscriptions_user_idx on private.subscriptions (user_id);

-- Уже обработанные уведомления (Polar может прислать одно и то же повторно)
create table private.webhook_events (
  id   text primary key,
  type text not null,
  at   timestamptz not null default now()
);

-- ---------- Промокоды ----------
create table private.promo_codes (
  id         bigint generated always as identity primary key,
  code       text not null unique check (code ~ '^NEO[A-Z2-9]{8}$'),
  note       text not null default '' check (length(note) <= 60),
  days       integer check (days between 1 and 3650),       -- null — навсегда
  max_uses   integer not null check (max_uses between 1 and 100),
  uses       integer not null default 0,
  active     boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create table private.promo_redemptions (
  code_id bigint not null references private.promo_codes (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now(),
  until   timestamptz,                                       -- null — навсегда
  primary key (code_id, user_id)
);
create index promo_redemptions_user_idx on private.promo_redemptions (user_id);
create table private.promo_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  at      timestamptz not null default now()
);
create index promo_attempts_user_idx on private.promo_attempts (user_id, at);

alter table private.premium_packs enable row level security;
alter table private.subscriptions enable row level security;
alter table private.webhook_events enable row level security;
alter table private.promo_codes enable row level security;
alter table private.promo_redemptions enable row level security;
alter table private.promo_attempts enable row level security;
revoke all on private.premium_packs, private.subscriptions, private.webhook_events,
  private.promo_codes, private.promo_redemptions, private.promo_attempts
  from public, anon, authenticated;

-- Журнал админа: новые действия с промокодами
alter table private.admin_log drop constraint admin_log_action_check;
alter table private.admin_log add constraint admin_log_action_check
  check (action in ('delete', 'ban', 'unban', 'clear_avatar', 'promo_create', 'promo_disable'));

-- ---------- До какого момента открыт доступ ----------
-- Подписка: до конца оплаченного периода + 2 дня (на случай задержки уведомления о продлении).
-- Промокод: до даты из промокода или навсегда (infinity).
create function private.premium_until(p_uid uuid)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select max(u) from (
    select case
             when s.status in ('active', 'trialing', 'past_due')
               then coalesce(s.current_period_end, s.modified_at + interval '1 day') + interval '2 days'
             when s.status = 'canceled' and s.ended_at is null then s.ends_at
           end as u
      from private.subscriptions s
     where s.user_id = p_uid
    union all
    select coalesce(r.until, 'infinity'::timestamptz)
      from private.promo_redemptions r
     where r.user_id = p_uid
  ) x;
$$;

create function private.premium_info(p_uid uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_until timestamptz := private.premium_until(p_uid);
  v_sub private.subscriptions;
  v_promo timestamptz;
begin
  select * into v_sub from private.subscriptions s
   where s.user_id = p_uid
   order by (s.status in ('active', 'trialing', 'past_due')) desc, s.modified_at desc
   limit 1;
  select max(coalesce(r.until, 'infinity'::timestamptz)) into v_promo from private.promo_redemptions r where r.user_id = p_uid;
  return jsonb_build_object(
    'active', coalesce(v_until > now(), false),
    'forever', v_until = 'infinity'::timestamptz,
    'until', case when v_until is null or v_until = 'infinity'::timestamptz then null else v_until end,
    'source', case
                when v_until is null or v_until <= now() then null
                when v_promo is not null and v_promo >= v_until then 'promo'
                else 'subscription'
              end,
    'subscription', case when v_sub.id is null then null else jsonb_build_object(
      'status', v_sub.status,
      'interval', v_sub.recurring_interval,
      'cancel_at_period_end', v_sub.cancel_at_period_end,
      'current_period_end', v_sub.current_period_end
    ) end,
    'packs', (select coalesce(jsonb_object_agg(p.lang, p.version), '{}'::jsonb) from private.premium_packs p)
  );
end;
$$;

-- ---------- Для пользователя ----------
create function public.premium_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return private.premium_info(private.require_uid());
end;
$$;

create function public.premium_pack(p_lang text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_uid();
  v jsonb;
begin
  if coalesce(private.premium_until(me) > now(), false) is not true then
    raise exception 'premium_required' using errcode = '42501';
  end if;
  select jsonb_build_object('version', p.version, 'data', p.data) into v
    from private.premium_packs p where p.lang = p_lang;
  return v;
end;
$$;

-- Ошибки возвращаются как {"error": ...}, а не исключением: иначе откатилась бы
-- и запись о попытке, и ограничение на подбор кода не работало бы.
create function public.redeem_promo(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_uid();
  v_code text := regexp_replace(upper(coalesce(left(p_code, 40), '')), '[^A-Z0-9]', '', 'g');
  v private.promo_codes;
begin
  delete from private.promo_attempts where user_id = me and at < now() - interval '1 day';
  if (select count(*) from private.promo_attempts a where a.user_id = me and a.at > now() - interval '1 hour') >= 10 then
    return jsonb_build_object('error', 'too_many_attempts');
  end if;
  insert into private.promo_attempts (user_id) values (me);

  select * into v from private.promo_codes c where c.code = v_code and c.active for update;
  if v.id is null then
    return jsonb_build_object('error', 'promo_invalid');
  end if;
  if exists (select 1 from private.promo_redemptions r where r.code_id = v.id and r.user_id = me) then
    return jsonb_build_object('error', 'promo_already_used');
  end if;
  if v.uses >= v.max_uses then
    return jsonb_build_object('error', 'promo_exhausted');
  end if;

  update private.promo_codes set uses = uses + 1 where id = v.id;
  insert into private.promo_redemptions (code_id, user_id, until)
  values (v.id, me, case when v.days is null then null else now() + make_interval(days => v.days) end);
  return private.premium_info(me);
end;
$$;

-- ---------- Уведомления Polar (только сервер) ----------
create function public.polar_apply(p_event_id text, p_type text, p_data jsonb)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text := p_data ->> 'id';
  v_ext text := p_data -> 'customer' ->> 'external_id';
  v_user uuid;
  v_mod timestamptz := coalesce((p_data ->> 'modified_at')::timestamptz, (p_data ->> 'created_at')::timestamptz, now());
begin
  if p_event_id is null or length(p_event_id) > 200 or v_id is null or p_type not like 'subscription.%' then
    return 'ignored';
  end if;
  insert into private.webhook_events (id, type) values (p_event_id, left(p_type, 60)) on conflict do nothing;
  if not found then
    return 'duplicate';
  end if;
  delete from private.webhook_events where at < now() - interval '30 days';

  if v_ext ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select u.id into v_user from auth.users u where u.id = v_ext::uuid;
  end if;

  insert into private.subscriptions as s (id, user_id, customer_id, product_id, status, recurring_interval,
    current_period_end, cancel_at_period_end, ends_at, ended_at, modified_at)
  values (
    v_id, v_user, p_data ->> 'customer_id', p_data ->> 'product_id', coalesce(p_data ->> 'status', 'unknown'),
    p_data ->> 'recurring_interval', (p_data ->> 'current_period_end')::timestamptz,
    coalesce((p_data ->> 'cancel_at_period_end')::boolean, false),
    (p_data ->> 'ends_at')::timestamptz, (p_data ->> 'ended_at')::timestamptz, v_mod
  )
  on conflict (id) do update set
    user_id = coalesce(excluded.user_id, s.user_id),
    customer_id = excluded.customer_id,
    product_id = excluded.product_id,
    status = excluded.status,
    recurring_interval = excluded.recurring_interval,
    current_period_end = excluded.current_period_end,
    cancel_at_period_end = excluded.cancel_at_period_end,
    ends_at = excluded.ends_at,
    ended_at = excluded.ended_at,
    modified_at = excluded.modified_at,
    updated_at = now()
  -- Уведомления могут прийти не по порядку: более старое не затирает новое
  where s.modified_at <= excluded.modified_at;

  return case when v_user is null then 'no_user' else 'ok' end;
end;
$$;

-- ---------- Админ: промокоды ----------
create function private.new_promo_code()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea := uuid_send(gen_random_uuid());
  s text := 'NEO';
  i integer;
begin
  -- Байты 0–5 и 10–11 случайного UUID полностью случайны; 256 делится на 32 без остатка
  foreach i in array array[0, 1, 2, 3, 4, 5, 10, 11] loop
    s := s || substr(abc, get_byte(b, i) % 32 + 1, 1);
  end loop;
  return s;
end;
$$;

create function public.admin_promo_list()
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
           'id', c.id, 'code', c.code, 'note', c.note, 'days', c.days, 'max_uses', c.max_uses,
           'uses', c.uses, 'active', c.active, 'created_at', c.created_at,
           'users', (select coalesce(jsonb_agg(p.username order by r.at), '[]'::jsonb)
                       from private.promo_redemptions r join public.profiles p on p.id = r.user_id
                      where r.code_id = c.id)
         ) order by c.created_at desc), '[]'::jsonb)
    into v
    from (select * from private.promo_codes order by created_at desc limit 200) c;
  return v;
end;
$$;

create function public.admin_promo_create(p_note text, p_days integer, p_max_uses integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_admin();
  v_note text := btrim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]]', '', 'g'));
  v_code text;
  v_id bigint;
begin
  if length(v_note) > 60 then
    raise exception 'bad_note' using errcode = '22023';
  end if;
  if p_days is not null and (p_days < 1 or p_days > 3650) then
    raise exception 'bad_days' using errcode = '22023';
  end if;
  if p_max_uses is null or p_max_uses < 1 or p_max_uses > 100 then
    raise exception 'bad_uses' using errcode = '22023';
  end if;
  for attempt in 1..5 loop
    v_code := private.new_promo_code();
    begin
      insert into private.promo_codes (code, note, days, max_uses, created_by)
      values (v_code, v_note, p_days, p_max_uses, me)
      returning id into v_id;
      exit;
    exception when unique_violation then
      v_id := null;
    end;
  end loop;
  if v_id is null then
    raise exception 'try_again' using errcode = 'P0001';
  end if;
  insert into private.admin_log (admin_id, action, target_name, detail)
  values (me, 'promo_create', v_note,
          coalesce(p_days::text || ' дн.', 'навсегда') || ', до ' || p_max_uses || ' чел.');
  return jsonb_build_object('id', v_id, 'code', v_code);
end;
$$;

create function public.admin_promo_disable(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.require_admin();
  v_note text;
begin
  update private.promo_codes set active = false where id = p_id and active returning note into v_note;
  if found then
    insert into private.admin_log (admin_id, action, target_name, detail)
    values (me, 'promo_disable', v_note, 'промокод отключён');
  end if;
end;
$$;

-- ---------- Права на вызов ----------
revoke all on function private.premium_until(uuid), private.premium_info(uuid), private.new_promo_code()
  from public, anon, authenticated;
revoke execute on function public.premium_status(), public.premium_pack(text), public.redeem_promo(text),
  public.polar_apply(text, text, jsonb), public.admin_promo_list(), public.admin_promo_create(text, integer, integer),
  public.admin_promo_disable(bigint)
  from public, anon, authenticated, service_role;
grant execute on function public.premium_status(), public.premium_pack(text), public.redeem_promo(text),
  public.admin_promo_list(), public.admin_promo_create(text, integer, integer), public.admin_promo_disable(bigint)
  to authenticated;
grant execute on function public.polar_apply(text, text, jsonb) to service_role;

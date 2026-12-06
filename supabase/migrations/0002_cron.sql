-- =====================================================================
--  NeoDeo 2.0 — ежечасный запуск рассылки напоминаний
--  Перед применением сохраните в Vault два секрета (SQL Editor):
--    select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
--    select vault.create_secret('<длинная случайная строка>', 'cron_secret');
--  Ту же строку cron_secret задайте функции: supabase secrets set CRON_SECRET=...
--  (Секретный ключ проекта в запрос не передаётся — только отдельный cron_secret.)
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('neodeo-send-reminders')
where exists (select 1 from cron.job where jobname = 'neodeo-send-reminders');

select cron.schedule(
  'neodeo-send-reminders',
  '2 * * * *', -- каждый час, на 2-й минуте
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);

-- Чистка служебной истории: старые записи опыта по дням (старше 400 дней) не нужны для рейтинга
select cron.unschedule('neodeo-cleanup')
where exists (select 1 from cron.job where jobname = 'neodeo-cleanup');

select cron.schedule(
  'neodeo-cleanup',
  '17 3 * * *',
  $$ delete from public.xp_daily where day < current_date - 400; delete from public.challenge where day < current_date - 400; $$
);

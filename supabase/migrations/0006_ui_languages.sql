-- =====================================================================
-- NeoDeo: язык объяснений (русский, украинский, английский).
-- Платные уроки теперь хранятся отдельно для каждой пары
-- «изучаемый язык — язык объяснений»:
--   nl, en        — с русского (как было раньше, ключи не меняются)
--   nl-uk, en-uk  — с украинского
--   nl-en         — с английского
-- Функции premium_pack / premium_status уже работают с любым ключом,
-- меняется только проверка допустимых значений.
-- =====================================================================

alter table private.premium_packs drop constraint premium_packs_lang_check;
alter table private.premium_packs add constraint premium_packs_lang_check
  check (lang in ('nl', 'en', 'nl-uk', 'en-uk', 'nl-en'));

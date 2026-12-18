-- TAXIYA-APP: seven app languages (es, en, ru, fr, de, it, zh) for push notification devices.
alter table public.device_push_tokens drop constraint if exists device_push_tokens_language_check;
alter table public.device_push_tokens
  add constraint device_push_tokens_language_check check (language in ('es', 'en', 'ru', 'fr', 'de', 'it', 'zh'));

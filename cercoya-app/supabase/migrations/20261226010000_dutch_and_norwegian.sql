-- Two more app languages for push notification devices: Dutch (nl) and Norwegian (no).
alter table public.device_push_tokens drop constraint if exists device_push_tokens_language_check;
alter table public.device_push_tokens
  add constraint device_push_tokens_language_check check (language in ('es', 'en', 'ru', 'fr', 'de', 'it', 'zh', 'nl', 'no'));

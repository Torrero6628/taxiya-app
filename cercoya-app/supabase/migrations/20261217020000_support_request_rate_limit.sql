-- TAXIYA-APP: anti-spam for the "contact the administration" form.
-- At most 5 requests per hour and 15 per day per sender, and no identical message twice in 24 hours.

create or replace function public.taxiya_limit_support_requests()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  last_hour integer;
  last_day integer;
begin
  -- Serialise concurrent inserts from the same sender so the counts below stay correct.
  perform pg_advisory_xact_lock(hashtextextended('support:' || new.sender_id::text, 0));

  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*) filter (where created_at > now() - interval '1 day')
    into last_hour, last_day
    from public.support_requests
   where sender_id = new.sender_id
     and created_at > now() - interval '1 day';

  if last_hour >= 5 or last_day >= 15 then
    raise exception 'RATE_LIMITED: too many support requests, try again later'
      using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.support_requests s
     where s.sender_id = new.sender_id
       and s.created_at > now() - interval '1 day'
       and lower(trim(s.message)) = lower(trim(new.message))
  ) then
    raise exception 'DUPLICATE_REQUEST: this message was already sent'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.taxiya_limit_support_requests() from public, anon, authenticated;

drop trigger if exists taxiya_limit_support_requests on public.support_requests;
create trigger taxiya_limit_support_requests
before insert on public.support_requests
for each row execute function public.taxiya_limit_support_requests();

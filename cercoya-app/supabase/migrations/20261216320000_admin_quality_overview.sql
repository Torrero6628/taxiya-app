create or replace function public.get_admin_quality_overview()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
declare
  result jsonb;
begin
  if auth.uid() is null or not private.taxiya_is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'ratings_total', (select count(*) from public.trip_ratings),
    'ratings_average', (select round(avg(stars)::numeric, 2) from public.trip_ratings),
    'ratings_low_1_2', (select count(*) from public.trip_ratings where stars <= 2),
    'ratings_five_star', (select count(*) from public.trip_ratings where stars = 5),
    'safety_open', (select count(*) from public.trip_safety_reports where status in ('open','reviewing','escalated')),
    'safety_immediate_danger_open', (select count(*) from public.trip_safety_reports where immediate_danger is true and status in ('open','reviewing','escalated')),
    'support_open', (select count(*) from public.support_requests where status not in ('resolved','closed')),
    'generated_at', now()
  ) into result;

  return result;
end;
$function$;

revoke all on function public.get_admin_quality_overview() from public, anon;
grant execute on function public.get_admin_quality_overview() to authenticated;

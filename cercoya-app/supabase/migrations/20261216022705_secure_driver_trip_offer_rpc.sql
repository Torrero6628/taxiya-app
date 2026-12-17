-- Exported from the live Supabase project (applied directly, not previously in GitHub).
revoke all on function public.get_my_trip_offers() from public, anon;
grant execute on function public.get_my_trip_offers() to authenticated;

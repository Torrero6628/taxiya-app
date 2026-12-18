-- Exported from the live Supabase project (applied directly, not previously in GitHub).

alter table public.trip_ratings
  add constraint trip_ratings_stars_range
  check (stars between 1 and 5),
  add constraint trip_ratings_comment_length
  check (comment is null or char_length(comment) <= 1000);

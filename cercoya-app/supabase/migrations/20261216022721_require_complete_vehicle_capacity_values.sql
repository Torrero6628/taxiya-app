-- Exported from the live Supabase project (applied directly, not previously in GitHub).
create or replace function public.update_my_vehicle_capacity(
 p_vehicle_id uuid,
 p_passenger_capacity integer,
 p_suitcase_capacity integer,
 p_hand_luggage_capacity integer,
 p_extra_luggage_capacity integer,
 p_accepts_pets boolean,
 p_child_seat_types text[]
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare current_driver uuid := auth.uid();
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 if p_passenger_capacity is null or p_passenger_capacity not between 1 and 8
   or p_suitcase_capacity is null or p_suitcase_capacity not between 0 and 12
   or p_hand_luggage_capacity is null or p_hand_luggage_capacity not between 0 and 12
   or p_extra_luggage_capacity is null or p_extra_luggage_capacity not between 0 and 12
   or p_accepts_pets is null or p_child_seat_types is null
   or not (p_child_seat_types <@ array['infant','child','booster']::text[])
 then raise exception 'All vehicle capacity values and valid equipment must be provided'; end if;
 update public.vehicles
 set passenger_capacity=p_passenger_capacity,suitcase_capacity=p_suitcase_capacity,
     hand_luggage_capacity=p_hand_luggage_capacity,extra_luggage_capacity=p_extra_luggage_capacity,
     accepts_pets=p_accepts_pets,child_seat_types=p_child_seat_types,updated_at=now()
 where id=p_vehicle_id and driver_id=current_driver and is_online=false and is_available=false;
 if not found then raise exception 'Vehicle must belong to you and be offline before editing'; end if;
 return true;
end;
$$;
revoke all on function public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[]) from public, anon;
grant execute on function public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[]) to authenticated;

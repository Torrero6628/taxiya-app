alter table public.vehicles
 add column if not exists equipment_verification_status text not null default 'not_required',
 add column if not exists equipment_verified_at timestamptz,
 add column if not exists equipment_verified_by uuid references auth.users(id) on delete set null,
 add column if not exists equipment_verification_notes text;
alter table public.vehicles drop constraint if exists vehicles_equipment_verification_status_check;
alter table public.vehicles add constraint vehicles_equipment_verification_status_check check (equipment_verification_status in ('not_required','pending','verified','rejected'));
alter table public.vehicles drop constraint if exists vehicles_equipment_verification_notes_length_check;
alter table public.vehicles add constraint vehicles_equipment_verification_notes_length_check check (equipment_verification_notes is null or length(equipment_verification_notes)<=1000);

update public.vehicles set equipment_verification_status=case when wheelchair_accessible or wheelchair_ramp_or_lift or wheelchair_securement_space or foldable_wheelchair_storage or child_stroller_capacity>0 or bicycle_capacity>0 or sports_equipment_capacity>0 then 'pending' else 'not_required' end, equipment_verified_at=null,equipment_verified_by=null,equipment_verification_notes=null where equipment_verification_status='not_required' and (wheelchair_accessible or wheelchair_ramp_or_lift or wheelchair_securement_space or foldable_wheelchair_storage or child_stroller_capacity>0 or bicycle_capacity>0 or sports_equipment_capacity>0);

create or replace function private.vehicle_matches_trip(v public.vehicles,t public.trips)
returns boolean language sql immutable set search_path=''
as $function$
 select v.vehicle_category is not null and t.vehicle_category is not null and v.vehicle_category=t.vehicle_category
 and v.passenger_capacity is not null and v.passenger_capacity>=t.passenger_count
 and v.suitcase_capacity is not null and v.suitcase_capacity>=t.suitcase_count
 and v.hand_luggage_capacity is not null and v.hand_luggage_capacity>=t.hand_luggage_count
 and v.extra_luggage_capacity is not null and v.extra_luggage_capacity>=t.extra_luggage_count
 and (not t.has_pet or v.accepts_pets)
 and (t.child_seat_type='none' or t.child_seat_type=any(v.child_seat_types))
 and (not t.requires_wheelchair_access or (v.equipment_verification_status='verified' and v.wheelchair_accessible and v.wheelchair_ramp_or_lift and v.wheelchair_securement_space))
 and (not t.requires_foldable_wheelchair_storage or (v.equipment_verification_status='verified' and v.foldable_wheelchair_storage))
 and (not t.requires_child_stroller or (v.equipment_verification_status='verified' and v.child_stroller_capacity>=1))
 and (not t.requires_bicycle_transport or (v.equipment_verification_status='verified' and v.bicycle_capacity>=1))
 and (not t.requires_sports_equipment_transport or (v.equipment_verification_status='verified' and v.sports_equipment_capacity>=1));
$function$;

create or replace function public.update_my_vehicle_capacity(
 p_vehicle_id uuid,p_passenger_capacity integer,p_suitcase_capacity integer,p_hand_luggage_capacity integer,p_extra_luggage_capacity integer,
 p_accepts_pets boolean,p_child_seat_types text[],p_vehicle_category text,p_wheelchair_accessible boolean,p_wheelchair_ramp_or_lift boolean,
 p_wheelchair_securement_space boolean,p_foldable_wheelchair_storage boolean,p_child_stroller_capacity integer,p_bicycle_capacity integer,p_sports_equipment_capacity integer
) returns boolean language plpgsql security definer set search_path=''
as $function$
declare current_driver uuid:=auth.uid(); claims_equipment boolean; equipment_changed boolean;
begin
 if current_driver is null then raise exception 'Authentication required'; end if;
 if p_vehicle_category is null or p_vehicle_category not in ('standard','estate','minivan','premium','wheelchair_accessible')
 or p_passenger_capacity is null or p_passenger_capacity not between 1 and 8
 or p_suitcase_capacity is null or p_suitcase_capacity not between 0 and 12
 or p_hand_luggage_capacity is null or p_hand_luggage_capacity not between 0 and 12
 or p_extra_luggage_capacity is null or p_extra_luggage_capacity not between 0 and 12
 or p_accepts_pets is null or p_child_seat_types is null or not(p_child_seat_types<@array['infant','child','booster']::text[])
 or p_wheelchair_accessible is null or p_wheelchair_ramp_or_lift is null or p_wheelchair_securement_space is null or p_foldable_wheelchair_storage is null
 or p_child_stroller_capacity is null or p_child_stroller_capacity not between 0 and 4
 or p_bicycle_capacity is null or p_bicycle_capacity not between 0 and 6
 or p_sports_equipment_capacity is null or p_sports_equipment_capacity not between 0 and 8
 or (p_wheelchair_ramp_or_lift and not p_wheelchair_accessible)
 or (p_wheelchair_securement_space and not p_wheelchair_accessible)
 or (p_vehicle_category='wheelchair_accessible' and not(p_wheelchair_accessible and p_wheelchair_ramp_or_lift and p_wheelchair_securement_space))
 or (p_vehicle_category='minivan' and p_passenger_capacity<6)
 then raise exception 'Provide a valid vehicle category, capacity and equipment'; end if;
 claims_equipment:=p_wheelchair_accessible or p_wheelchair_ramp_or_lift or p_wheelchair_securement_space or p_foldable_wheelchair_storage
 or p_child_stroller_capacity>0 or p_bicycle_capacity>0 or p_sports_equipment_capacity>0;
 select (v.wheelchair_accessible,v.wheelchair_ramp_or_lift,v.wheelchair_securement_space,v.foldable_wheelchair_storage,v.child_stroller_capacity,v.bicycle_capacity,v.sports_equipment_capacity)
 is distinct from (p_wheelchair_accessible,p_wheelchair_ramp_or_lift,p_wheelchair_securement_space,p_foldable_wheelchair_storage,p_child_stroller_capacity,p_bicycle_capacity,p_sports_equipment_capacity)
 into equipment_changed from public.vehicles v where v.id=p_vehicle_id and v.driver_id=current_driver and v.is_online=false and v.is_available=false;
 if not found then raise exception 'Vehicle must belong to you and be offline before editing'; end if;
 update public.vehicles set vehicle_category=p_vehicle_category,passenger_capacity=p_passenger_capacity,suitcase_capacity=p_suitcase_capacity,
 hand_luggage_capacity=p_hand_luggage_capacity,extra_luggage_capacity=p_extra_luggage_capacity,accepts_pets=p_accepts_pets,child_seat_types=p_child_seat_types,
 wheelchair_accessible=p_wheelchair_accessible,wheelchair_ramp_or_lift=p_wheelchair_ramp_or_lift,wheelchair_securement_space=p_wheelchair_securement_space,
 foldable_wheelchair_storage=p_foldable_wheelchair_storage,child_stroller_capacity=p_child_stroller_capacity,bicycle_capacity=p_bicycle_capacity,
 sports_equipment_capacity=p_sports_equipment_capacity,
 equipment_verification_status=case when equipment_changed then case when claims_equipment then 'pending' else 'not_required' end else equipment_verification_status end,
 equipment_verified_at=case when equipment_changed then null else equipment_verified_at end,
 equipment_verified_by=case when equipment_changed then null else equipment_verified_by end,
 equipment_verification_notes=case when equipment_changed then null else equipment_verification_notes end,updated_at=now()
 where id=p_vehicle_id and driver_id=current_driver and is_online=false and is_available=false;
 if equipment_changed then
 update public.documents set review_status='pending',review_notes='Vehicle equipment declaration changed; evidence review required.',reviewed_at=null,reviewed_by=null
 where vehicle_id=p_vehicle_id and owner_id=current_driver and document_type in ('vehicle_equipment_photo','wheelchair_equipment_photo') and review_status='approved';
 end if;
 return true;
end;$function$;
revoke all on function public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[],text,boolean,boolean,boolean,boolean,integer,integer,integer) from public,anon;
grant execute on function public.update_my_vehicle_capacity(uuid,integer,integer,integer,integer,boolean,text[],text,boolean,boolean,boolean,boolean,integer,integer,integer) to authenticated;

-- TAXIYA-APP: executing an account deletion request (administrator action).
-- Step 1: account_deletion_plan() tells the server which external data to remove (files, Stripe, login).
-- Step 2: complete_account_deletion() anonymises the database. Trips, payments, ratings and safety
-- reports stay (accounting and safety law) but no longer point to a real person.

create or replace function public.account_deletion_plan(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  select jsonb_build_object(
    'is_admin', coalesce((select p.is_admin from public.profiles p where p.id = p_user_id), false),
    'active_trip', exists (
      select 1 from public.trips t
       where (t.passenger_id = p_user_id or t.assigned_driver_id = p_user_id)
         and t.status in ('requested', 'accepted', 'driver_arriving', 'in_progress')),
    'storage_paths', coalesce((select jsonb_agg(d.storage_path) from public.documents d
                                where d.owner_id = p_user_id and d.storage_path is not null), '[]'::jsonb),
    'stripe_customer_id', (select p.stripe_customer_id from public.profiles p where p.id = p_user_id),
    'stripe_account_id', (select p.stripe_account_id from public.profiles p where p.id = p_user_id)
  ) into result;
  return result;
end;
$$;

create or replace function public.complete_account_deletion(p_request_id uuid, p_admin_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  req public.account_deletion_requests%rowtype;
  plan jsonb;
begin
  select * into req from public.account_deletion_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if req.status <> 'pending' then raise exception 'REQUEST_NOT_PENDING'; end if;

  plan := public.account_deletion_plan(req.user_id);
  if (plan ->> 'is_admin')::boolean then raise exception 'ADMIN_ACCOUNT_PROTECTED'; end if;
  if (plan ->> 'active_trip')::boolean then raise exception 'ACTIVE_TRIP'; end if;

  update public.vehicles
     set is_online = false, is_available = false, is_active = false, plate_number = 'DELETED-' || left(id::text, 8),
         updated_at = now()
   where driver_id = req.user_id;

  delete from public.vehicle_locations where driver_id = req.user_id;
  delete from public.passenger_saved_places where passenger_id = req.user_id;
  delete from public.driver_document_alerts where owner_id = req.user_id;
  delete from public.documents where owner_id = req.user_id;
  delete from public.device_push_tokens where user_id = req.user_id;
  delete from public.push_outbox where user_id = req.user_id;

  update public.support_requests
     set message = '[deleted at the user''s request]', subject = '[deleted]'
   where sender_id = req.user_id;

  update public.profiles
     set full_name = 'Deleted user', phone = null, email = null, city = 'España', province = null,
         autonomous_community = null, postal_code = null, stripe_customer_id = null,
         stripe_payment_method_id = null, stripe_default_payment_method_id = null,
         stripe_card_setup_at = null, stripe_account_id = null, updated_at = now()
   where id = req.user_id;

  update public.account_deletion_requests
     set status = 'completed', processed_at = now(), processed_by = p_admin_id
   where id = p_request_id;
end;
$$;

revoke all on function public.account_deletion_plan(uuid) from public, anon, authenticated;
revoke all on function public.complete_account_deletion(uuid, uuid) from public, anon, authenticated;
grant execute on function public.account_deletion_plan(uuid) to service_role;
grant execute on function public.complete_account_deletion(uuid, uuid) to service_role;

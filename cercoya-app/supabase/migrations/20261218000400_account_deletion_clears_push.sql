-- TAXIYA-APP: account deletion also removes push tokens and queued messages.
-- Separate migration on purpose: it runs after the push tables exist and leaves earlier history untouched.
-- Messages are skipped by claim_push_messages for accounts with a pending or completed deletion request.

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

revoke all on function public.complete_account_deletion(uuid, uuid) from public, anon, authenticated;
grant execute on function public.complete_account_deletion(uuid, uuid) to service_role;

-- Keep the payment ledger's financial identity immutable even for trusted server-role writes.
-- Permit only monotonic payment/refund lifecycle transitions used by Stripe checkout and webhooks.

create or replace function private.guard_trip_payment_ledger_update()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.trip_id is distinct from old.trip_id
     or new.passenger_id is distinct from old.passenger_id
     or new.driver_id is distinct from old.driver_id
     or new.amount_cents is distinct from old.amount_cents
     or new.currency is distinct from old.currency
     or new.platform_fee_cents is distinct from old.platform_fee_cents
     or new.driver_payout_cents is distinct from old.driver_payout_cents
     or new.commission_bps is distinct from old.commission_bps
     or new.commission_percent is distinct from old.commission_percent then
    raise exception 'Trip payment financial identity and split are immutable';
  end if;

  if old.provider_payment_id is not null
     and new.provider_payment_id is distinct from old.provider_payment_id then
    raise exception 'Stripe payment intent reference is immutable once recorded';
  end if;

  if old.paid_at is not null and new.paid_at is distinct from old.paid_at then
    raise exception 'Payment confirmation timestamp is immutable';
  end if;

  if old.refunded_at is not null and new.refunded_at is distinct from old.refunded_at then
    raise exception 'Refund timestamp is immutable';
  end if;

  if new.refunded_amount_cents < old.refunded_amount_cents then
    raise exception 'Cumulative refunded amount cannot decrease';
  end if;

  if not (
    (old.payment_status = 'pending' and new.payment_status in ('pending','authorized','paid','failed'))
    or (old.payment_status = 'authorized' and new.payment_status in ('authorized','paid','failed','partially_refunded','refunded'))
    or (old.payment_status = 'failed' and new.payment_status in ('failed','pending','paid'))
    or (old.payment_status = 'paid' and new.payment_status in ('paid','partially_refunded','refunded'))
    or (old.payment_status = 'partially_refunded' and new.payment_status in ('partially_refunded','refunded'))
    or (old.payment_status = 'refunded' and new.payment_status = 'refunded')
  ) then
    raise exception 'Invalid trip payment status transition: % -> %', old.payment_status, new.payment_status;
  end if;

  return new;
end;
$function$;

drop trigger if exists guard_trip_payment_ledger_update on public.trip_payments;
create trigger guard_trip_payment_ledger_update
before update on public.trip_payments
for each row execute function private.guard_trip_payment_ledger_update();

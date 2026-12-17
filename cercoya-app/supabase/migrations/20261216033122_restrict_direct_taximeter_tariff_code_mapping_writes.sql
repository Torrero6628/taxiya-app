-- Exported from the live Supabase project (applied directly, not previously in GitHub).
-- Physical tariff-code assignments are changed only through the validating RPC.
revoke insert, update, delete, truncate on public.taximeter_device_tariff_codes from service_role;

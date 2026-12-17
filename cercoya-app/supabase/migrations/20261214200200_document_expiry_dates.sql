-- TAXIYA-APP: expiry dates for driver/vehicle compliance documents (DGT record, ITV, insurance, licence).
alter table public.documents
  add column if not exists expires_on date;

comment on column public.documents.expires_on is
  'Expiry date of the underlying document (ITV, insurance, DGT driver record, driving licence). Expired documents cannot support an approval.';

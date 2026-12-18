-- Exported from the live Supabase project (applied directly, not previously in GitHub).

create table if not exists public.taxi_meter_tariff_coverage (
  id uuid primary key default gen_random_uuid(),
  tariff_id uuid not null references public.taxi_meter_tariffs(id) on delete cascade,
  province text not null,
  municipality text not null,
  source_url text not null,
  created_at timestamptz not null default now(),
  unique(tariff_id,province,municipality)
);
alter table public.taxi_meter_tariff_coverage enable row level security;
alter table public.taxi_meter_tariff_coverage force row level security;
drop policy if exists "TAXIYA deny client taxi tariff coverage" on public.taxi_meter_tariff_coverage;
create policy "TAXIYA deny client taxi tariff coverage" on public.taxi_meter_tariff_coverage
  for all to anon,authenticated using (false) with check (false);
revoke all on public.taxi_meter_tariff_coverage from public,anon,authenticated;
grant all on public.taxi_meter_tariff_coverage to service_role;

insert into public.taxi_meter_tariff_coverage(tariff_id,province,municipality,source_url)
select t.id,'Barcelona',m.name,'https://www.amb.cat/web/area-metropolitana/municipis-metropolitans/'
from public.taxi_meter_tariffs t
cross join (values
('Badalona'),('Badia del Vallès'),('Barberà del Vallès'),('Barcelona'),('Begues'),
('Castellbisbal'),('Castelldefels'),('Cerdanyola del Vallès'),('Cervelló'),('Corbera de Llobregat'),
('Cornellà de Llobregat'),('El Papiol'),('El Prat de Llobregat'),('Esplugues de Llobregat'),('Gavà'),
('L''Hospitalet de Llobregat'),('La Palma de Cervelló'),('Molins de Rei'),('Montcada i Reixac'),('Montgat'),
('Pallejà'),('Ripollet'),('Sant Adrià de Besòs'),('Sant Andreu de la Barca'),('Sant Boi de Llobregat'),
('Sant Climent de Llobregat'),('Sant Cugat del Vallès'),('Sant Feliu de Llobregat'),('Sant Joan Despí'),
('Sant Just Desvern'),('Sant Vicenç dels Horts'),('Santa Coloma de Cervelló'),('Santa Coloma de Gramenet'),
('Tiana'),('Torrelles de Llobregat'),('Viladecans')
) as m(name)
where t.jurisdiction_code='AMB-BCN' and t.effective_from=date '2026-01-01'
on conflict(tariff_id,province,municipality) do nothing;

do $$
declare fn text;
begin
  fn := pg_get_functiondef('public.record_verified_taximeter_reading(text,text,text,uuid,integer,text,text,integer,timestamp with time zone,timestamp with time zone)'::regprocedure);
  fn := replace(fn,
    'or (x.jurisdiction_type=''municipality'' and lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_area,''''))))',
    'or (x.jurisdiction_type=''municipality'' and (lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_area,''''))) or exists (select 1 from public.taxi_meter_tariff_coverage c where c.tariff_id=x.id and lower(btrim(c.province))=lower(btrim(coalesce(vehicle_row.service_province,''''))) and lower(btrim(c.municipality))=lower(btrim(coalesce(vehicle_row.service_area,''''))))))'
  );
  execute fn;
  fn := pg_get_functiondef('public.require_taximeter_before_taxi_trip_start()'::regprocedure);
  fn := replace(fn,
    'or (x.jurisdiction_type=''municipality'' and lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_area,''''))))',
    'or (x.jurisdiction_type=''municipality'' and (lower(btrim(x.jurisdiction_name))=lower(btrim(coalesce(vehicle_row.service_area,''''))) or exists (select 1 from public.taxi_meter_tariff_coverage c where c.tariff_id=x.id and lower(btrim(c.province))=lower(btrim(coalesce(vehicle_row.service_province,''''))) and lower(btrim(c.municipality))=lower(btrim(coalesce(vehicle_row.service_area,''''))))))'
  );
  execute fn;
end $$;

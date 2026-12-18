-- Exported from the live Supabase project (applied directly, not previously in GitHub).

update public.taxi_meter_tariffs
set official_source_url='https://sede.madrid.es/portal/site/tramites/menuitem.b4c91589e7f6a5d829da39e5a8a409a0/?vgnextchannel=257865dd72ede410VgnVCM1000000b205a0aRCRD&vgnextfmt=default&vgnextoid=f040085bcfa32a10VgnVCM200000f921e388RCRD',
    official_source_title='BOAM 10271/4756 (11/12/2026), Resolución de 1/12/2026 tarifas taxi APC Madrid 2027; importes publicados por Ayuntamiento 18/11/2026',
    extras_cents = extras_cents || jsonb_build_object('published_resolution_url','https://sede.madrid.es/portal/site/tramites/menuitem.b4c91589e7f6a5d829da39e5a8a409a0/?vgnextchannel=257865dd72ede410VgnVCM1000000b205a0aRCRD&vgnextfmt=default&vgnextoid=f040085bcfa32a10VgnVCM200000f921e388RCRD','rate_values_reference_url','https://diario.madrid.es/blog/notas-de-prensa/el-ayuntamiento-y-las-tres-asociaciones-del-taxi-acuerdan-actualizar-las-tarifas-un-483-para-2027/'),
    updated_at=now()
where jurisdiction_code in ('APC-MADRID','28079') and effective_from=date '2027-01-01';

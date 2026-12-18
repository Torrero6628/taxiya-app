-- Exported from the live Supabase project (applied directly, not previously in GitHub).

insert into public.taxi_meter_tariff_coverage(tariff_id,province,municipality,source_url)
select t.id,'Madrid',m.name,'https://www.madrid.es/portales/munimadrid/es/Inicio/Movilidad-y-transportes/Taxi/?idCapitulo=7581613'
from public.taxi_meter_tariffs t
cross join (values
('Ajalvir'),('Alcobendas'),('Alcorcón'),('Algete'),('Arganda del Rey'),('Arroyomolinos'),('Boadilla del Monte'),
('Brunete'),('Campo Real'),('Chinchón'),('Ciempozuelos'),('Colmenar Viejo'),('Coslada'),('Fuenlabrada'),
('Getafe'),('Humanes'),('Las Rozas'),('Leganés'),('Loeches'),('Madrid'),('Majadahonda'),('Mejorada del Campo'),
('Moraleja de Enmedio'),('Morata de Tajuña'),('Móstoles'),('Navalcarnero'),('Parla'),('Paracuellos del Jarama'),
('Pinto'),('Pozuelo de Alarcón'),('Quijorna'),('Rivas Vaciamadrid'),('San Fernando de Henares'),
('San Martín de la Vega'),('San Sebastián de los Reyes'),('Serranillos del Valle'),('Titulcia'),
('Torrejón de la Calzada'),('Torres de la Alameda'),('Tres Cantos'),('Valdemoro'),('Velilla de San Antonio'),
('Villaconejos'),('Villalbilla'),('Villanueva del Pardillo'),('Villaviciosa de Odón'),('Aranjuez'),('Cobeña'),
('Perales de Tajuña'),('Sevilla la nueva'),('Torrejón de Velasco'),('Torrelodones'),('Valdelaguna'),
('Villanueva de Perales'),('Daganzo'),('Guadalix de la Sierra'),('Villanueva de la Cañada'),
('San Agustín de Guadalix'),('Miraflores de la Sierra'),('Moralzarzal'),('Fresno del Torote'),('El Molar'),
('Galapagar'),('Hoyo de Manzanares'),('Villamanta'),('Villamantilla'),('El Álamo'),('Fuente el Saz de Jarama'),
('Valdetorres de Jarama')
) as m(name)
where t.jurisdiction_code='APC-MADRID' and t.tariff_code in ('T1','T2')
on conflict(tariff_id,province,municipality) do nothing;

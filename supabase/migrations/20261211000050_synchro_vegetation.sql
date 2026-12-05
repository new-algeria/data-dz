-- Synchronisation de la végétation par wilaya et du Barrage vert (NASA MODIS MOD13C2 + pluie CHIRPS).
-- NDVI mensuel de la NASA (LAADS DAAC, jeton Earthdata gardé dans les secrets GitHub de l'API, jamais dans un dépôt),
-- sans restriction d'utilisation ; pluie CHIRPS 2.0 (domaine public). Données publiées sous CC BY 4.0.
-- Le robot (dépôt de l'API, scripts/vegetation/) publie deux données : `vegetation-wilayas` et `barrage-vert-algerie`.
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-4.0', 'Creative Commons Attribution 4.0 International', 'https://creativecommons.org/licenses/by/4.0/', true, true, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'nasa-modis',
  'NASA MODIS (indice de végétation)',
  'https://lpdaac.usgs.gov/products/mod13c2v061/',
  'synchronisee',
  'Indice de végétation NDVI mensuel du satellite Terra (instrument MODIS de la NASA), produit MOD13C2 collection 6.1, grille mondiale de 0,05° (≈ 5 km), depuis février 2000. Données de la NASA sans restriction d''utilisation ; citer Didan (2021), https://doi.org/10.5067/MODIS/MOD13C2.061.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'vegetation',
  'Végétation et Barrage vert — NASA MODIS',
  (select id from public.sources where slug = 'nasa-modis'),
  'interne',
  30,
  'Verdure (NDVI) de chacune des 69 wilayas et de la zone du Barrage vert (bande steppique entre 200 et 300 mm de pluie par an, CHIRPS 1991–2020), chaque mois depuis février 2000, avec la pluie de chaque année. Publie vegetation-wilayas et barrage-vert-algerie. Nécessite le secret GitHub EARTHDATA_TOKEN (le même que les lumières de la nuit), qui expire : le renouveler avant de relancer.'
)
on conflict (code) do nothing;

-- Vérification : la source et la synchronisation doivent être présentes.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'vegetation';

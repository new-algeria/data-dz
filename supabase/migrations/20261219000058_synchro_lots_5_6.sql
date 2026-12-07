-- Synchronisations des lots 5 et 6 (robots de l'API) : accès aux villes par commune (`acces-villes-communes`,
-- scripts/communes, Malaria Atlas Project), réseau routier (`routes-algerie`, scripts/routes, OpenStreetMap), relief
-- (`relief-wilayas`), surfaces brûlées (`surfaces-brulees-algerie`) et sols (`sols-wilayas`) (scripts/terre).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- Les sources openstreetmap, malaria-atlas-project (migration 55) et nasa-modis (migration 50) existent déjà ;
-- la licence ODbL-1.0 aussi.

insert into public.sources (slug, nom, url, type, description)
values
(
  'copernicus-dem',
  'Copernicus DEM (ESA, DLR, Airbus)',
  'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM',
  'synchronisee',
  'Modèle numérique de surface mondial à 90 m (GLO-90) issu de la mission radar TanDEM-X, fourni dans le cadre de Copernicus par l''Union européenne et l''ESA. Libre et gratuit, avec mention.'
),
(
  'soilgrids',
  'ISRIC — SoilGrids',
  'https://soilgrids.org/',
  'synchronisee',
  'Cartes mondiales des propriétés des sols (pH, carbone organique, texture…) prédites par apprentissage automatique par ISRIC — World Soil Information. CC BY 4.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'acces-villes',
  'Accès aux villes par commune — Malaria Atlas Project',
  (select id from public.sources where slug = 'malaria-atlas-project'),
  'interne',
  365,
  'Temps de trajet moyen jusqu''à la ville la plus proche (50 000 habitants ou plus) dans chaque commune, pondéré par la population (carte de 2015, WorldPop 2015). Publie acces-villes-communes.'
),
(
  'routes',
  'Réseau routier — OpenStreetMap',
  (select id from public.sources where slug = 'openstreetmap'),
  'interne',
  30,
  'Longueur des routes d''OpenStreetMap par type de voie (autoroutes → pistes), commune par commune et wilaya par wilaya, et tracé des grands axes. Publie routes-algerie.'
),
(
  'relief',
  'Relief — Copernicus DEM GLO-90',
  (select id from public.sources where slug = 'copernicus-dem'),
  'interne',
  365,
  'Altitude moyenne, médiane, minimale et maximale, pente et tranches d''altitude de chaque commune et de chaque wilaya, points culminants. Publie relief-wilayas.'
),
(
  'surfaces-brulees',
  'Surfaces brûlées — NASA MODIS MCD64A1',
  (select id from public.sources where slug = 'nasa-modis'),
  'interne',
  30,
  'Hectares brûlés par commune, par wilaya et par mois depuis 2001, d''après le produit satellite MODIS MCD64A1 (500 m). Publie surfaces-brulees-algerie.'
),
(
  'sols',
  'Sols — ISRIC SoilGrids',
  (select id from public.sources where slug = 'soilgrids'),
  'interne',
  365,
  'pH, carbone organique, argile, sable, limon, azote, densité apparente, CEC et texture de la couche 0–30 cm par commune et par wilaya. Publie sols-wilayas.'
)
on conflict (code) do nothing;

-- Vérification : cinq lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('acces-villes', 'routes', 'relief', 'surfaces-brulees', 'sols')
order by sync.code;

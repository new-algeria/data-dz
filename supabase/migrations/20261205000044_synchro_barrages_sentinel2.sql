-- Synchronisation de la surface en eau des grands barrages (Sentinel-2, programme européen Copernicus).
-- Le robot (dépôt de l'API, scripts/barrages/) mesure chaque mois depuis 2017 la surface en eau de 11 grands lacs de
-- barrage sur les images Sentinel-2 L2A (COG publics d'AWS, sans compte) et publie la donnée `barrages-surface-eau`.
-- Surface en eau seulement : jamais présentée comme un taux de remplissage (pas de courbe hauteur–volume publique).
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-4.0', 'Creative Commons Attribution 4.0 International', 'https://creativecommons.org/licenses/by/4.0/', true, true, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'copernicus-sentinel-2',
  'Copernicus Sentinel-2 (ESA, Union européenne)',
  'https://sentinels.copernicus.eu/web/sentinel/missions/sentinel-2',
  'synchronisee',
  'Images optiques des satellites Sentinel-2 du programme européen Copernicus (Agence spatiale européenne), à 10–20 m de résolution, tous les 5 jours environ. Accès libre et gratuit, tout usage permis avec la mention « Contient des données Copernicus Sentinel modifiées ». Les surfaces calculées par data-dz sont des estimations satellites.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'barrages',
  'Surface en eau des grands barrages — Sentinel-2',
  (select id from public.sources where slug = 'copernicus-sentinel-2'),
  'interne',
  30,
  'Surface en eau de 11 grands lacs de barrage, chaque mois depuis janvier 2017, mesurée sur les images Sentinel-2 L2A (médiane de 3 images sans nuage par mois). Toute la série est recalculée à chaque passage ; une version n''est publiée que si elle a changé.'
)
on conflict (code) do nothing;

-- Vérification : la source, la licence et la synchronisation doivent être présentes.
select
  sync.code,
  sync.nom,
  src.slug as source_slug,
  lic.code as licence_code,
  sync.mode,
  sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
left join public.licences as lic on lic.code = 'CC-BY-4.0'
where sync.code = 'barrages';

-- Synchronisations de deux robots de l'API : « Heures de prière et du Ramadan dans chaque wilaya »
-- (`horaires-priere-ramadan`, scripts/priere, calcul astronomique data-dz) et « Nappes et réserves d'eau vues par
-- satellite (GRACE) » (`reserves-eau-grace`, scripts/grace, NASA JPL).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- La licence CC-BY-4.0 et les catégories culture-tourisme et environnement existent déjà : les données sont créées en
-- brouillon par les robots.

insert into public.sources (slug, nom, url, type, description)
values
(
  'calcul-data-dz',
  'Calcul data-dz',
  'https://github.com/new-algeria/api-dz-backend',
  'synchronisee',
  'Données calculées par data-dz à partir de formules publiques (par exemple la position du soleil pour les heures de prière), code ouvert dans le dépôt de l''API. CC BY 4.0.'
),
(
  'nasa-grace',
  'NASA JPL GRACE et GRACE-FO (mascons)',
  'https://grace.jpl.nasa.gov/',
  'synchronisee',
  'Variations mensuelles de l''eau stockée (nappes, sols, lacs, neige) mesurées par les satellites GRACE (2002–2017) et GRACE-FO (depuis 2018), solution mascons RL06.3 du Jet Propulsion Laboratory, distribuée par PO.DAAC. Données de la NASA sans restriction d''usage.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'priere',
  'Heures de prière et du Ramadan — calcul astronomique',
  (select id from public.sources where slug = 'calcul-data-dz'),
  'interne',
  30,
  'Fajr, lever du soleil, Dhuhr, Asr, Maghrib et Isha au chef-lieu des 69 wilayas (Fajr 18°, Isha 17°, Asr malékite, UTC+1), pour l''année en cours et la suivante, et calendrier du Ramadan à venir (Umm al-Qura, à confirmer par l''observation du croissant). Publie horaires-priere-ramadan.'
),
(
  'grace',
  'Nappes et réserves d''eau — NASA GRACE',
  (select id from public.sources where slug = 'nasa-grace'),
  'interne',
  30,
  'Écart de l''eau stockée à la moyenne 2004–2009 dans les 69 wilayas, chaque mois depuis avril 2002 (mascons JPL RL06.3, résolution ≈ 300 km). Nécessite le secret GitHub EARTHDATA_TOKEN (le même que la neige et la végétation), qui expire : le renouveler avant de relancer. Publie reserves-eau-grace.'
)
on conflict (code) do nothing;

-- Vérification : deux lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('priere', 'grace')
order by sync.code;

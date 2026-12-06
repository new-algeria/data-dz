-- Synchronisations du lot « par commune » (robot scripts/communes/ de l'API) :
-- population et code postal de chaque commune (`population-communes`, WorldPop + GeoAlgeria) et temps de trajet jusqu'à
-- l'hôpital ou la clinique le plus proche (`acces-soins-communes`, Malaria Atlas Project).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- La source `worldpop` vient de la migration 20261114000022 (à appliquer avant).

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-3.0', 'Creative Commons Attribution 3.0 Unported', 'https://creativecommons.org/licenses/by/3.0/', true, true, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'malaria-atlas-project',
  'Malaria Atlas Project',
  'https://data.malariaatlas.org/',
  'synchronisee',
  'Cartes mondiales du temps de trajet jusqu''à l''hôpital ou la clinique le plus proche, en voiture et à pied (≈ 1 km, établissements relevés en 2019). Weiss et al., Nature Medicine 2020. CC BY 3.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'population-communes',
  'Population et code postal de chaque commune — WorldPop',
  (select id from public.sources where slug = 'worldpop'),
  'interne',
  365,
  'Population des 1 541 communes de 2015 à 2030 (grilles WorldPop de 100 m additionnées dans les contours GeoAlgeria), surface, densité, daïra et code postal. Publie population-communes.'
),
(
  'acces-soins',
  'Accès aux soins par commune — Malaria Atlas Project',
  (select id from public.sources where slug = 'malaria-atlas-project'),
  'interne',
  365,
  'Temps de trajet moyen des habitants de chaque commune jusqu''à l''hôpital ou la clinique le plus proche, en voiture et à pied (cartes 2019 du Malaria Atlas Project pondérées par la population WorldPop 2020). Publie acces-soins-communes.'
)
on conflict (code) do nothing;

-- Vérification : deux lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('population-communes', 'acces-soins')
order by sync.code;

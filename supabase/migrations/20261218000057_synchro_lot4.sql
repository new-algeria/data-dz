-- Synchronisations du lot 4 (robots scripts/mines/, scripts/batiments/ et scripts/climat-futur/ de l'API) :
-- production minière (`production-miniere-algerie`, USGS Minerals Yearbook), bâtiments par commune
-- (`batiments-communes`, Google Open Buildings v3) et climat de demain (`climat-futur-wilayas`, NASA NEX-GDDP-CMIP6).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- Les licences PDM-1.0 (migration 52), CC-BY-SA-4.0 (migration 56) et ODbL-1.0 existent déjà ; elles sont
-- reprises ici sans effet si elles sont présentes.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values
  ('PDM-1.0', 'Domaine public (Public Domain Mark 1.0)', 'https://creativecommons.org/publicdomain/mark/1.0/', true, false, false),
  ('CC-BY-SA-4.0', 'Creative Commons Attribution - Partage dans les mêmes conditions 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', true, true, true)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values
(
  'usgs-minerals',
  'USGS — National Minerals Information Center',
  'https://www.usgs.gov/centers/national-minerals-information-center/africa-and-middle-east',
  'synchronisee',
  'Service géologique des États-Unis : annuaire des minéraux (Minerals Yearbook), production minière et métallurgique pays par pays. Domaine public.'
),
(
  'nasa-nex-gddp',
  'NASA NEX-GDDP-CMIP6',
  'https://www.nccs.nasa.gov/services/data-collections/land-based-products/nex-gddp-cmip6',
  'synchronisee',
  'Projections climatiques quotidiennes des modèles CMIP6 ramenées à 0,25° par la NASA (scénarios SSP), jusqu''en 2100. CC BY-SA 4.0.'
),
(
  'google-open-buildings',
  'Google Open Buildings',
  'https://sites.research.google/gr/open-buildings/',
  'synchronisee',
  'Empreintes de bâtiments détectées automatiquement sur des images satellite par Google Research (version 3). CC BY 4.0 ou ODbL au choix.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'mines',
  'Production minière — USGS (Minerals Yearbook)',
  (select id from public.sources where slug = 'usgs-minerals'),
  'interne',
  30,
  'Production minière et métallurgique de l''Algérie (phosphate, fer, acier, ciment, or, hélium…) assemblée édition par édition à partir des tableaux de l''USGS. Publie production-miniere-algerie.'
),
(
  'batiments',
  'Bâtiments par commune — Google Open Buildings',
  (select id from public.sources where slug = 'google-open-buildings'),
  'interne',
  365,
  'Bâtiments détectés par satellite (Google Open Buildings v3, confiance ≥ 0,75) comptés par commune et par wilaya, avec leur emprise et leur taille. Publie batiments-communes.'
),
(
  'climat-futur',
  'Climat de demain — NASA NEX-GDDP-CMIP6',
  (select id from public.sources where slug = 'nasa-nex-gddp'),
  'interne',
  365,
  'Températures maximales, jours au-dessus de 35 et 40 °C et pluie par wilaya vers 2050 et 2090, scénarios intermédiaire (SSP2-4.5) et fort (SSP5-8.5), médiane de 6 modèles CMIP6. Publie climat-futur-wilayas.'
)
on conflict (code) do nothing;

-- Vérification : trois lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('mines', 'batiments', 'climat-futur')
order by sync.code;

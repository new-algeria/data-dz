-- Synchronisations du lot 3 (robots scripts/torcheres/, scripts/emissions/ et scripts/antennes/ de l'API) :
-- torchères de gaz (`torcheres-gaz-algerie`, Banque mondiale GFMR), émissions de gaz à effet de serre
-- (`emissions-gaz-effet-de-serre-algerie`, Climate TRACE) et antennes mobiles (`antennes-mobiles-algerie`, OpenCelliD).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- La source `banque-mondiale` existe déjà.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-SA-4.0', 'Creative Commons Attribution - Partage dans les mêmes conditions 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', true, true, true)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values
(
  'climate-trace',
  'Climate TRACE',
  'https://climatetrace.org/',
  'synchronisee',
  'Coalition indépendante qui estime les émissions de gaz à effet de serre de chaque pays et de chaque grand site émetteur à partir de satellites et de modèles. CC BY 4.0.'
),
(
  'opencellid',
  'OpenCelliD',
  'https://opencellid.org/',
  'synchronisee',
  'Base collaborative des antennes de téléphonie mobile du monde (cellules 2G à 5G et leur position estimée), alimentée par des applications de mesure. CC BY-SA 4.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'torcheres',
  'Torchères de gaz — Banque mondiale (GFMR)',
  (select id from public.sources where slug = 'banque-mondiale'),
  'interne',
  30,
  'Gaz brûlé à la torche en Algérie depuis 2012, torchère par torchère (estimations satellite VIIRS de la Banque mondiale et de la Colorado School of Mines), rattaché aux wilayas. Publie torcheres-gaz-algerie.'
),
(
  'emissions',
  'Émissions de gaz à effet de serre — Climate TRACE',
  (select id from public.sources where slug = 'climate-trace'),
  'interne',
  30,
  'Émissions annuelles et mensuelles de l''Algérie par secteur depuis 2015 et grands sites émetteurs depuis 2021 (API publique de Climate TRACE). Publie emissions-gaz-effet-de-serre-algerie.'
),
(
  'antennes',
  'Antennes mobiles — OpenCelliD',
  (select id from public.sources where slug = 'opencellid'),
  'interne',
  30,
  'Cellules mobiles 2G à 5G de Mobilis, Djezzy et Ooredoo recensées par OpenCelliD, comptées par wilaya et par opérateur (secret OPENCELLID_TOKEN de l''API). Publie antennes-mobiles-algerie.'
)
on conflict (code) do nothing;

-- Vérification : trois lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('torcheres', 'emissions', 'antennes')
order by sync.code;

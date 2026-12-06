-- Synchronisations de nouvelles données : population par âge et par sexe (ONU, World Population Prospects)
-- et température de la mer au large des wilayas côtières (NOAA OISST).
-- Robots dans le dépôt de l'API : scripts/population-ages/ (donnée `population-ages-algerie`)
-- et scripts/mer/ (donnée `temperature-mer-algerie`).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values
  ('CC-BY-3.0-IGO', 'Creative Commons Attribution 3.0 IGO', 'https://creativecommons.org/licenses/by/3.0/igo/', true, true, false),
  ('PDM-1.0', 'Domaine public (Public Domain Mark 1.0)', 'https://creativecommons.org/publicdomain/mark/1.0/', true, false, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values
  (
    'onu-population',
    'Nations unies — World Population Prospects',
    'https://population.un.org/wpp/',
    'synchronisee',
    'Estimations et projections démographiques de la Division de la population des Nations unies (DESA) pour tous les pays, de 1950 à 2100, révisées tous les deux ans. Licence CC BY 3.0 IGO.'
  ),
  (
    'noaa-oisst',
    'NOAA OISST (température de la mer)',
    'https://www.ncei.noaa.gov/products/optimum-interpolation-sst',
    'synchronisee',
    'Température quotidienne de surface de la mer de la NOAA (Daily Optimum Interpolation SST v2.1, grille de 0,25°) depuis septembre 1981, à partir de satellites, de navires et de bouées. Domaine public ; citer Huang et al. (2021), https://doi.org/10.1175/JCLI-D-20-0166.1.'
  )
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
  (
    'population-ages',
    'Population par âge et par sexe — ONU',
    (select id from public.sources where slug = 'onu-population'),
    'interne',
    365,
    'Pyramide des âges et 14 indicateurs démographiques de l''Algérie de 1950 à 2100 (World Population Prospects, variante moyenne). La révision la plus récente de l''ONU est reprise automatiquement ; une version n''est publiée que si les chiffres ont changé.'
  ),
  (
    'temperature-mer',
    'Température de la mer — NOAA OISST',
    (select id from public.sources where slug = 'noaa-oisst'),
    'interne',
    30,
    'Température de surface de la mer devant les 14 wilayas côtières depuis 1982 : moyenne, été, écart à la normale 1991–2020 et vagues de chaleur marines. Une version n''est publiée que si les chiffres ont changé.'
  )
on conflict (code) do nothing;

-- Vérification : deux lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('population-ages', 'temperature-mer')
order by sync.code;

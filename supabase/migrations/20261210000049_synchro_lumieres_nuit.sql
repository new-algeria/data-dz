-- Synchronisation des lumières de la nuit par wilaya (NASA Black Marble VNP46A4, instrument VIIRS, depuis 2012).
-- Données de la NASA (LAADS DAAC, jeton Earthdata gardé dans les secrets GitHub de l'API, jamais dans un dépôt),
-- sans restriction d'utilisation ; masque de population GHS-POP 2020 (JRC, CC BY 4.0) : la donnée publiée est sous
-- CC BY 4.0.
-- Le robot (dépôt de l'API, scripts/lumieres-nuit/) calcule la lumière des 69 wilayas et publie la donnée
-- `lumieres-nuit-wilayas`.
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-4.0', 'Creative Commons Attribution 4.0 International', 'https://creativecommons.org/licenses/by/4.0/', true, true, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'nasa-black-marble',
  'NASA Black Marble (VIIRS, lumières de la nuit)',
  'https://blackmarble.gsfc.nasa.gov/',
  'synchronisee',
  'Produits de lumières nocturnes de la NASA tirés de l''instrument VIIRS (satellites Suomi NPP et NOAA-20), corrigés de la lune, des nuages, de la neige et de la lumière parasite ; composites annuels depuis 2012 (VNP46A4). Données de la NASA sans restriction d''utilisation ; citer Román et al. (2018). Indicateur indirect de l''urbanisation et de l''activité, pas une statistique officielle.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'lumieres-nuit',
  'Lumières de la nuit — NASA Black Marble',
  (select id from public.sources where slug = 'nasa-black-marble'),
  'interne',
  365,
  'Lumière nocturne de chacune des 69 wilayas, chaque année depuis 2012 (VNP46A4) : lumière des zones peuplées, évolution, part nationale, surface éclairée, lumière par habitant, et lumière des zones sans habitants (torchères, sites isolés) à part. Nécessite le secret GitHub EARTHDATA_TOKEN, qui expire : le renouveler avant de relancer.'
)
on conflict (code) do nothing;

-- Vérification : la source et la synchronisation doivent être présentes.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'lumieres-nuit';

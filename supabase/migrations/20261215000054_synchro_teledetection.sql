-- Synchronisations du lot « la Terre vue du ciel » (robot scripts/teledetection/ de l'API) :
-- forêts (`forets-wilayas`, Global Forest Change), occupation du sol (`occupation-sol-wilayas`, ESA WorldCover),
-- neige (`neige-algerie`, NASA MODIS MOD10CM) et poussières (`poussieres-wilayas`, NASA MODIS MOD08_M3).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- La source `nasa-modis` vient de la migration 20261211000050 (à appliquer avant) ; son nom devient général.

insert into public.sources (slug, nom, url, type, description)
values
(
  'global-forest-change',
  'Global Forest Change (université du Maryland)',
  'https://glad.earthengine.app/view/global-forest-change',
  'synchronisee',
  'Cartes mondiales du couvert arboré et de ses pertes annuelles depuis 2001, tirées des images Landsat (Hansen et al., Science 2013, mises à jour chaque année). CC BY 4.0.'
),
(
  'esa-worldcover',
  'ESA WorldCover (Agence spatiale européenne)',
  'https://esa-worldcover.org/',
  'synchronisee',
  'Carte mondiale de l''occupation du sol à 10 m, tirée des satellites Copernicus Sentinel-1 et Sentinel-2. CC BY 4.0, mention « Contient des données Copernicus Sentinel modifiées ».'
)
on conflict (slug) do nothing;

update public.sources
set nom = 'NASA MODIS (satellites Terra et Aqua)'
where slug = 'nasa-modis' and nom = 'NASA MODIS (indice de végétation)';

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'forets',
  'Forêts : couvert arboré perdu — Global Forest Change',
  (select id from public.sources where slug = 'global-forest-change'),
  'interne',
  365,
  'Couvert arboré de 2000 (≥ 30 %) et pertes par année depuis 2001 dans les 69 wilayas. La dernière version de Global Forest Change est trouvée seule (nouvelle version chaque printemps). Publie forets-wilayas.'
),
(
  'occupation-sol',
  'Occupation du sol — ESA WorldCover',
  (select id from public.sources where slug = 'esa-worldcover'),
  'interne',
  365,
  'Part des cultures, forêts, maquis, steppes, bâti, sol nu, eau et zones humides dans les 69 wilayas (carte 2021, lue à ≈ 90 m). Une nouvelle version de la carte est reprise automatiquement. Publie occupation-sol-wilayas.'
),
(
  'neige',
  'Neige sur les montagnes — NASA MODIS',
  (select id from public.sources where slug = 'nasa-modis'),
  'interne',
  30,
  'Surface enneigée de chaque wilaya, chaque mois depuis février 2000 (MOD10CM, NSIDC). Nécessite le secret GitHub EARTHDATA_TOKEN (le même que les lumières de la nuit), qui expire : le renouveler avant de relancer. Publie neige-algerie.'
),
(
  'poussieres',
  'Poussières du Sahara — NASA MODIS',
  (select id from public.sources where slug = 'nasa-modis'),
  'interne',
  30,
  'Épaisseur optique des aérosols au-dessus de chaque wilaya, chaque mois depuis février 2000 (MOD08_M3, OPeNDAP du LAADS, sans jeton). Premier passage ≈ 70 min, puis seulement les nouveaux mois. Publie poussieres-wilayas.'
)
on conflict (code) do nothing;

-- Vérification : quatre lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, src.nom as source_nom, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('forets', 'occupation-sol', 'neige', 'poussieres')
order by sync.code;

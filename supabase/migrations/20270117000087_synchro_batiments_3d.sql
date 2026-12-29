-- Synchronisation de « Alger, Oran et Constantine en 3D » (`batiments-3d`, scripts/batiments-3d de l'API : empreintes
-- Google Open Buildings v3, hauteurs Open Buildings 2.5D Temporal 2023).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de déployer l'API puis de lancer la GitHub Action.
-- Réexécutable sans doublons. La source google-open-buildings, la licence ODbL-1.0 et la catégorie administratif
-- existent déjà : la donnée est créée en brouillon par le robot.

-- Deux formats de fichier de plus : GeoParquet (un bâtiment par ligne) et archive 3D Tiles (modèle 3D d'une ville).
alter type public.format_fichier add value if not exists 'parquet';
alter type public.format_fichier add value if not exists '3tz';

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'batiments-3d',
  'Alger, Oran et Constantine en 3D — Google Open Buildings',
  (select id from public.sources where slug = 'google-open-buildings'),
  'interne',
  365,
  'Contour, surface et hauteur estimée (2023) de chaque bâtiment des trois agglomérations, et un modèle 3D par ville. Publie batiments-3d.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'batiments-3d';

-- Synchronisation de « La Casbah d'Alger en 3D » (`casbah-alger-3d`, scripts/casbah de l'API : contours OpenStreetMap par
-- Overture Maps, hauteurs Google Open Buildings 2.5D Temporal 2023, relief Copernicus DEM GLO-30).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de déployer l'API puis de lancer la GitHub Action.
-- Réexécutable sans doublons. La source openstreetmap, la licence ODbL-1.0, la catégorie culture-tourisme et les formats
-- 3tz et glb existent déjà : la donnée est créée en brouillon par le robot.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'casbah-3d',
  'La Casbah d''Alger en 3D — OpenStreetMap',
  (select id from public.sources where slug = 'openstreetmap'),
  'interne',
  365,
  'Bâtiments, patios et monuments de la Casbah posés sur leur relief : un modèle 3D pour le site et une maquette GLB. Publie casbah-alger-3d.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'casbah-3d';

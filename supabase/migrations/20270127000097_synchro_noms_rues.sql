-- Synchronisation des « Noms de rues de l'Algérie » (`noms-de-rues`, scripts/noms-rues de l'API) :
-- voies nommées d'OpenStreetMap (ODbL), écritures regroupées en français et en arabe, comptées par commune.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La source, la licence ODbL-1.0 et la catégorie culture-tourisme existent déjà : la donnée est créée en brouillon par le robot.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'noms-rues',
  'Noms de rues de l''Algérie — OpenStreetMap',
  (select id from public.sources where slug = 'openstreetmap'),
  'interne',
  30,
  'Les noms de rues relevés sur OpenStreetMap, avec leur commune, et ceux qui reviennent le plus. Publie noms-de-rues.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'noms-rues';

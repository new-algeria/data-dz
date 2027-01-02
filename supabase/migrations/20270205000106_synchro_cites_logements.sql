-- Synchronisation des « Cités de logements en Algérie » (`cites-de-logements`, scripts/cites-logements de l'API) :
-- cités nommées sur OpenStreetMap (ODbL), nombre de logements et programme lus dans leur nom.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La source, la licence ODbL-1.0 et la catégorie administratif existent déjà : la donnée est créée en brouillon par le robot.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'cites-logements',
  'Cités de logements en Algérie — OpenStreetMap',
  (select id from public.sources where slug = 'openstreetmap'),
  'interne',
  30,
  'Les cités de logements nommées sur OpenStreetMap, avec leur commune, leur nombre de logements et leur programme quand le nom les donne. Publie cites-de-logements.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'cites-logements';

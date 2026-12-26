-- Synchronisation de « Les animaux d'Algérie » (`animaux-algerie`, scripts/animaux de l'API).
-- Liste tenue à la main par data-dz, signalements relus dans la donnée `faune-algerie` (GBIF).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La licence CC-BY-4.0 et la catégorie environnement existent déjà : la donnée est créée en brouillon par le robot.

insert into public.sources (slug, nom, url, type, description)
values (
  'compilation-data-dz',
  'data-dz (compilation)',
  'https://data-dz.com/',
  'synchronisee',
  'Listes écrites et vérifiées par data-dz à partir de sources publiques citées sur chaque fiche. CC BY 4.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'animaux',
  'Les animaux d''Algérie — data-dz',
  (select id from public.sources where slug = 'compilation-data-dz'),
  'interne',
  365,
  'Animaux qui vivent ou ont vécu en Algérie : noms en trois langues, milieu, statut de protection, photo libre, et signalements relus dans faune-algerie (GBIF). Publie animaux-algerie.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'animaux';

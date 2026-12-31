-- Synchronisation de « Le cinéma algérien, film par film » (`cinema-algerien`, scripts/cinema de l'API).
-- Liste tenue à la main par data-dz d'après Wikidata (CC0) et Wikipédia en français.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La source compilation-data-dz, la licence CC-BY-4.0 et la catégorie culture-tourisme existent déjà :
-- la donnée est créée en brouillon par le robot.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'cinema',
  'Le cinéma algérien — data-dz',
  (select id from public.sources where slug = 'compilation-data-dz'),
  'interne',
  365,
  'Films produits ou coproduits par l''Algérie depuis 1962 : année, réalisation, genre, durée, prix, envois aux Oscars. Liste tenue à la main, Wikidata relu pour signaler les films nouveaux. Publie cinema-algerien.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'cinema';

-- Synchronisation du robot « Ce qu'on mange en Algérie » (`alimentation-algerie`, scripts/alimentation de l'API,
-- bilans alimentaires de la FAO, FAOSTAT).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La source fao, la licence CC-BY-4.0 et la catégorie agriculture existent déjà : la donnée est créée en brouillon par
-- le robot.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'alimentation',
  'Ce qu''on mange en Algérie — FAO',
  (select id from public.sources where slug = 'fao'),
  'interne',
  30,
  'Kilos disponibles par habitant pour 41 aliments depuis 2010, part produite en Algérie, comparaison avec la moyenne mondiale et origine des calories, d''après les bilans alimentaires de la FAO (FAOSTAT). Publie alimentation-algerie.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'alimentation';

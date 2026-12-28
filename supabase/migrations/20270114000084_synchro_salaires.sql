-- Synchronisation de « Les salaires en Algérie, par secteur et par niveau » (`salaires-algerie`, scripts/salaires de
-- l'API, enquête annuelle de l'ONS auprès des entreprises, relevé tenu à la main).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La source ons, la licence non-precisee et la catégorie emploi existent déjà : la donnée est créée en brouillon par le robot.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'salaires',
  'Les salaires en Algérie — ONS',
  (select id from public.sources where slug = 'ons'),
  'interne',
  365,
  'Salaire net moyen dans 11 secteurs, par niveau et par type d''employeur, depuis 2011, d''après l''enquête annuelle de l''ONS auprès des entreprises. Publie salaires-algerie.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'salaires';

-- Synchronisation de « Les satellites algériens en direct » (`satellites-algeriens`, scripts/satellites de l'API).
-- Liste tenue à la main par data-dz ; altitude, vitesse et durée d'un tour calculées d'après les orbites publiques.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La source compilation-data-dz, la licence CC-BY-SA-4.0 et la catégorie telecom existent déjà : la donnée est créée en
-- brouillon par le robot. Les positions du globe ne sont pas en base : elles viennent de GET /v1/satellites.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'satellites',
  'Satellites algériens — orbites publiques',
  (select id from public.sources where slug = 'compilation-data-dz'),
  'interne',
  30,
  'Les satellites lancés par l''Algérie : fiche de chacun, altitude et vitesse d''après son orbite publique (SatNOGS). Publie satellites-algeriens.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'satellites';

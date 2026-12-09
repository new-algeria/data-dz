-- Synchronisation des moyennes minimales d'orientation du BAC (robot scripts/bac/ de l'API).
-- La donnée existe déjà (`moyennes-min-orientation-bac-2026`, née d'une proposition) : le robot y publie une
-- nouvelle version, BAC 2023 à aujourd'hui, lue dans les PDF officiels du MESRS. Source `mesrs` existante.
-- Réexécutable sans doublons.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'moyennes-bac',
  'Moyennes minimales d''orientation du BAC — MESRS',
  (select id from public.sources where slug = 'mesrs'),
  'interne',
  365,
  'Moyennes minimales d''accès aux filières de l''enseignement supérieur, BAC 2023 à aujourd''hui, lues dans les PDF officiels du ministère (repris par l''ESI et l''UMMTO). Nouvelle édition à ajouter chaque été dans le robot ; une version n''est publiée que si les chiffres ont changé.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'moyennes-bac';

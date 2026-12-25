-- Synchronisations de « Les diplômés en Algérie : quels domaines d'études ? » (`diplomes-superieur-algerie`,
-- scripts/diplomes de l'API, UNESCO) et de « L'emploi en Algérie, par secteur et par métier » (`emploi-secteurs-algerie`,
-- scripts/emploi de l'API, OIT).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- Les sources unesco et mesrs, les licences CC-BY-SA-3.0-IGO, CC-BY-4.0 et non-precisee, et les catégories education et
-- emploi existent déjà : les données sont créées en brouillon par les robots.

insert into public.sources (slug, nom, url, type, description)
values (
  'oit-ilostat',
  'OIT (ILOSTAT)',
  'https://ilostat.ilo.org/',
  'synchronisee',
  'Statistiques du travail de l''Organisation internationale du travail : emploi par secteur et par métier, chômage, activité. Enquêtes nationales et estimations modélisées. CC BY 4.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'diplomes',
  'Les diplômés en Algérie — UNESCO',
  (select id from public.sources where slug = 'unesco'),
  'interne',
  30,
  'Part de 10 grands domaines d''études parmi les diplômés du supérieur depuis 2007, femmes et hommes, d''après l''Institut de statistique de l''UNESCO, et effectifs publiés par le ministère de l''Enseignement supérieur. Publie diplomes-superieur-algerie.'
),
(
  'emploi-secteurs',
  'L''emploi en Algérie — OIT',
  (select id from public.sources where slug = 'oit-ilostat'),
  'interne',
  30,
  'Personnes en emploi dans 21 secteurs et 8 groupes de métiers depuis 1991, part des femmes, chômage et activité, d''après les estimations de l''Organisation internationale du travail (ILOSTAT). Publie emploi-secteurs-algerie.'
)
on conflict (code) do nothing;

-- Vérification : deux lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('diplomes', 'emploi-secteurs');

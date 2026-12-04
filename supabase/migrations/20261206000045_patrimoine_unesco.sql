-- Patrimoine de l'Algérie à l'UNESCO : biens du patrimoine mondial et éléments du patrimoine culturel immatériel.
-- Le robot (dépôt de l'API, scripts/patrimoine-unesco/) publie la donnée `patrimoine-unesco-algerie` à partir d'une
-- liste tenue à la main et vérifiée sur les pages officielles de l'UNESCO (coordonnées Wikidata, CC0).
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-4.0', 'Creative Commons Attribution 4.0 International', 'https://creativecommons.org/licenses/by/4.0/', true, true, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'unesco',
  'UNESCO',
  'https://whc.unesco.org/fr/etatsparties/dz',
  'synchronisee',
  'Organisation des Nations unies pour l''éducation, la science et la culture : Liste du patrimoine mondial et listes du patrimoine culturel immatériel de l''humanité. data-dz compile les inscriptions de l''Algérie à partir des pages officielles.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'patrimoine-unesco',
  'Patrimoine de l''Algérie à l''UNESCO',
  (select id from public.sources where slug = 'unesco'),
  'interne',
  365,
  'Inscriptions de l''Algérie au patrimoine mondial et au patrimoine culturel immatériel de l''UNESCO. Liste tenue à la main dans le dépôt de l''API, à compléter après chaque session du Comité (décembre) ; une version n''est publiée que si les fichiers ont changé.'
)
on conflict (code) do nothing;

-- Vérification : la source et la synchronisation doivent être présentes.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'patrimoine-unesco';

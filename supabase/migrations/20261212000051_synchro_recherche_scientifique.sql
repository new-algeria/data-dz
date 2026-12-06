-- Synchronisation mensuelle de la recherche scientifique algérienne d'après OpenAlex.
-- Source : API d'OpenAlex (sans clé), données CC0. Nouvelle source `openalex`.
-- Le robot (dépôt de l'API, scripts/recherche-scientifique/) publie la donnée `recherche-scientifique-algerie`.
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC0-1.0', 'Creative Commons Zero v1.0 Universal', 'https://creativecommons.org/publicdomain/zero/1.0/', true, false, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'openalex',
  'OpenAlex',
  'https://openalex.org',
  'synchronisee',
  'Index ouvert de la recherche scientifique mondiale (publications, auteurs, établissements, revues), tenu par l''association à but non lucratif OurResearch. Données CC0 ; citer Priem, Piwowar et Orr (2022), « OpenAlex: A fully-open index of scholarly works, authors, venues, institutions, and concepts », https://arxiv.org/abs/2205.01833.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'recherche-scientifique',
  'Recherche scientifique algérienne — OpenAlex',
  (select id from public.sources where slug = 'openalex'),
  'interne',
  30,
  'Publications scientifiques des établissements algériens depuis 2000 d''après OpenAlex : par année (accès ouvert, copublications internationales), par domaine, par pays partenaire, et carte des établissements avec leur wilaya. Une version n''est publiée que si les chiffres ont changé.'
)
on conflict (code) do nothing;

-- Vérification : la source, la licence et la synchronisation doivent être présentes.
select
  sync.code,
  sync.nom,
  src.slug as source_slug,
  lic.code as licence_code,
  sync.mode,
  sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
left join public.licences as lic on lic.code = 'CC0-1.0'
where sync.code = 'recherche-scientifique';

-- Synchronisation « L'Algérie et ses partenaires, pays par pays ».
-- Sources : commerce de biens par pays (donnée data-dz `commerce-exterieur-algerie`, CEPII BACI, Etalab 2.0),
-- aide publique au développement reçue par pays donneur (OCDE, CAD tableau 2a, CC BY 4.0), étudiants algériens
-- partis étudier à l'étranger par pays d'accueil (Institut de statistique de l'UNESCO, CC BY-SA 3.0 IGO),
-- contours des pays (Natural Earth, domaine public), identifiant Wikidata et drapeau (Wikidata, CC0).
-- Le robot (dépôt de l'API, scripts/partenaires/) publie la donnée `partenaires-algerie`.
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values
  ('CC-BY-4.0', 'Creative Commons Attribution 4.0', 'https://creativecommons.org/licenses/by/4.0/', true, true, false),
  ('CC-BY-SA-4.0', 'Creative Commons Attribution - Partage dans les mêmes conditions 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', true, true, true),
  ('CC-BY-SA-3.0-IGO', 'Creative Commons Attribution - Partage dans les mêmes conditions 3.0 IGO', 'https://creativecommons.org/licenses/by-sa/3.0/igo/', true, true, true)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'ocde',
  'OCDE — Comité d''aide au développement (CAD)',
  'https://www.oecd.org/fr/topics/sub-issues/oda-standards/',
  'synchronisee',
  'Statistiques de l''aide publique au développement de l''OCDE : versements de chaque pays donneur et de chaque organisation multilatérale vers chaque pays bénéficiaire depuis 1960 (tableau CAD 2a), en dollars courants et constants. Données de l''OCDE sous licence CC BY 4.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'partenaires',
  'L''Algérie et ses partenaires — commerce, aide, étudiants',
  (select id from public.sources where slug = 'cepii-baci'),
  'interne',
  30,
  'Pour chaque pays : échanges de biens avec l''Algérie (BACI, repris de la donnée commerce-exterieur-algerie), aide publique au développement versée à l''Algérie (OCDE) et étudiants algériens accueillis (UNESCO-UIS), avec contour, identifiant Wikidata et drapeau.'
)
on conflict (code) do nothing;

-- Vérification : la source, les licences et la synchronisation doivent être présentes.
select
  sync.code,
  sync.nom,
  src.slug as source_slug,
  (select count(*) from public.licences where code in ('CC-BY-4.0', 'CC-BY-SA-4.0', 'CC-BY-SA-3.0-IGO')) as nb_licences,
  (select slug from public.sources where slug = 'ocde') as source_ocde,
  sync.mode,
  sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'partenaires';

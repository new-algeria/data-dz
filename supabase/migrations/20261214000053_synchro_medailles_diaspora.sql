-- Synchronisations de deux nouvelles données : médailles de l'Algérie aux Jeux olympiques et paralympiques
-- (robot scripts/medailles/ de l'API, donnée `medailles-olympiques-algerie`, liste tenue à la main)
-- et « Les Algériens dans le monde » (robot scripts/diaspora/, donnée `diaspora-algerienne`, ONU International Migrant Stock).
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- La source `onu-population` et la licence CC-BY-3.0-IGO viennent de la migration 20261213000052 (à appliquer avant).

insert into public.sources (slug, nom, url, type, description)
values (
  'cio-ipc',
  'CIO et IPC (résultats olympiques et paralympiques)',
  'https://www.olympics.com/fr/olympic-games/olympic-results',
  'synchronisee',
  'Résultats officiels du Comité international olympique (olympics.com) et du Comité international paralympique (paralympic.org). Liste des médailles de l''Algérie tenue à la main par data-dz et vérifiée avec Wikidata.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'medailles',
  'Médailles olympiques et paralympiques',
  (select id from public.sources where slug = 'cio-ipc'),
  'interne',
  365,
  'Médailles de l''Algérie aux Jeux olympiques (une par une, depuis 1984) et paralympiques (par édition et par sport, depuis 1992). Liste tenue à la main dans le robot, à compléter après chaque olympiade ; une version n''est publiée que si les chiffres ont changé.'
),
(
  'diaspora',
  'Les Algériens dans le monde — ONU',
  (select id from public.sources where slug = 'onu-population'),
  'interne',
  365,
  'Émigrés algériens par pays de résidence et immigrés en Algérie par pays d''origine, de 1990 à 2024 (International Migrant Stock de l''ONU). Extrait gardé dans le robot, refait à chaque révision de l''ONU ; une version n''est publiée que si les chiffres ont changé.'
)
on conflict (code) do nothing;

-- Vérification : deux lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('medailles', 'diaspora')
order by sync.code;

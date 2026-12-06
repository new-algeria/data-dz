-- Synchronisation des médailles de l'Algérie aux Jeux olympiques et paralympiques.
-- Robot dans le dépôt de l'API : scripts/medailles/ (donnée `medailles-olympiques-algerie`, liste tenue à la main).
-- À appliquer dans Supabase SQL Editor AVANT de lancer la GitHub Action. Réexécutable sans doublons.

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
values (
  'medailles',
  'Médailles olympiques et paralympiques',
  (select id from public.sources where slug = 'cio-ipc'),
  'interne',
  365,
  'Médailles de l''Algérie aux Jeux olympiques (une par une, depuis 1984) et paralympiques (par édition et par sport, depuis 1992). Liste tenue à la main dans le robot, à compléter après chaque olympiade ; une version n''est publiée que si les chiffres ont changé.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'medailles';

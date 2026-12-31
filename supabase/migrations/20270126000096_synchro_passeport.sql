-- Synchronisation de « Où aller avec un passeport algérien ? » (`passeport-algerien`, scripts/passeport de l'API).
-- Page Wikipédia relevée à la main et corrigée par data-dz ; un robot signale chaque mois ce qui a changé sur la page.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.
-- La licence CC-BY-SA-4.0 et la catégorie culture-tourisme existent déjà : la donnée est créée en brouillon par le robot.

insert into public.sources (slug, nom, url, type, description)
values (
  'wikipedia',
  'Wikipédia',
  'https://www.wikipedia.org/',
  'synchronisee',
  'Encyclopédie libre écrite par ses contributeurs. Textes sous licence CC BY-SA 4.0.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'passeport',
  'Où aller avec un passeport algérien — Wikipédia',
  (select id from public.sources where slug = 'wikipedia'),
  'interne',
  30,
  'Ce que chaque pays demande à un passeport algérien : relevé de Wikipédia relu par data-dz. Publie passeport-algerien et signale les pays à relire.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'passeport';

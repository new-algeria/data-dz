-- Synchronisation de « Les ports algériens : navires et marchandises, mois par mois » (`activite-ports-algerie`,
-- scripts/ports de l'API). Données PortWatch (FMI et université d'Oxford), additionnées par mois par data-dz.
-- Le robot part d'un extrait gardé dans le dépôt de l'API : aucun téléchargement automatique (conditions du FMI).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer la GitHub Action. Réexécutable sans doublons.

-- Licence déjà présente en production (prévisions du FMI), créée alors sans migration.
insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values (
  'fmi-conditions',
  'Conditions du FMI (réutilisation libre, sauf usage commercial)',
  'https://www.imf.org/en/About/copyright-and-terms',
  false,
  true,
  false
)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values (
  'fmi-portwatch',
  'PortWatch (FMI et université d''Oxford)',
  'https://portwatch.imf.org/',
  'synchronisee',
  'Suivi des ports du monde d''après les signaux des navires (AIS) : escales et tonnes estimées. Sources : UN Global Platform ; IMF PortWatch.'
)
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values (
  'ports',
  'Les ports algériens — PortWatch (FMI)',
  (select id from public.sources where slug = 'fmi-portwatch'),
  'interne',
  365,
  'Escales de navires et tonnes estimées dans neuf ports algériens, par mois depuis 2019. Extrait gardé dans le robot et refait à la main ; publie activite-ports-algerie, une version seulement si les chiffres ont changé.'
)
on conflict (code) do nothing;

-- Vérification : une ligne, avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code = 'ports';

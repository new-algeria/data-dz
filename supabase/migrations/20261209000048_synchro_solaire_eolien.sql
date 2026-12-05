-- Synchronisations du potentiel solaire et du potentiel éolien par wilaya (deux données distinctes).
-- Sources : Global Solar Atlas 2.0 (Solargis, pour la Banque mondiale / ESMAP, moyennes 1994–2018) et Global Wind
-- Atlas 4.0 (Université technique du Danemark, en partenariat avec la Banque mondiale, données Vortex), toutes deux
-- sous licence CC BY 4.0, téléchargement sans compte.
-- Le robot (dépôt de l'API, scripts/energies-renouvelables/) calcule les moyennes des 69 wilayas et publie les données
-- `potentiel-solaire-wilayas` et `potentiel-eolien-wilayas`.
-- À appliquer dans Supabase SQL Editor AVANT de lancer les GitHub Actions. Réexécutable sans doublons.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values ('CC-BY-4.0', 'Creative Commons Attribution 4.0 International', 'https://creativecommons.org/licenses/by/4.0/', true, true, false)
on conflict (code) do nothing;

insert into public.sources (slug, nom, url, type, description)
values
  (
    'global-solar-atlas',
    'Global Solar Atlas (Banque mondiale, Solargis)',
    'https://globalsolaratlas.info/',
    'synchronisee',
    'Atlas mondial du gisement solaire, développé et exploité par Solargis pour le compte de la Banque mondiale, avec un financement de l''ESMAP : rayonnement solaire, production photovoltaïque attendue, température et inclinaison optimale, moyennes de long terme 1994–2018. Données © 2019 Solargis, licence CC BY 4.0. Valeurs modélisées à partir d''images satellites et de données météorologiques.'
  ),
  (
    'global-wind-atlas',
    'Global Wind Atlas (DTU, Banque mondiale)',
    'https://globalwindatlas.info/',
    'synchronisee',
    'Atlas mondial du gisement éolien, développé, détenu et exploité par l''Université technique du Danemark (DTU), publié en partenariat avec la Banque mondiale, avec des données de Vortex et un financement de l''ESMAP : vitesse du vent à plusieurs hauteurs, densité de puissance, facteur de capacité des éoliennes. Licence CC BY 4.0. Valeurs modélisées à environ 250 m de résolution.'
  )
on conflict (slug) do nothing;

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
  (
    'solaire',
    'Potentiel solaire par wilaya — Global Solar Atlas',
    (select id from public.sources where slug = 'global-solar-atlas'),
    'interne',
    365,
    'Production photovoltaïque attendue, rayonnements global, direct, diffus et incliné, température et inclinaison optimale de chacune des 69 wilayas, et production de chaque mois (Global Solar Atlas 2.0). L''atlas change rarement : une version n''est publiée que si les chiffres ont changé.'
  ),
  (
    'eolien',
    'Potentiel éolien par wilaya — Global Wind Atlas',
    (select id from public.sources where slug = 'global-wind-atlas'),
    'interne',
    365,
    'Vitesse du vent à 50, 100 et 150 m, densité de puissance, facteurs de capacité des éoliennes (classes IEC I à III) et surface au-dessus de 7 m/s de chacune des 69 wilayas (Global Wind Atlas 4.0). Une version n''est publiée que si les chiffres ont changé.'
  )
on conflict (code) do nothing;

-- Vérification : les deux sources et les deux synchronisations doivent être présentes.
select
  sync.code,
  sync.nom,
  src.slug as source_slug,
  sync.mode,
  sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('solaire', 'eolien')
order by sync.code;

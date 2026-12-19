-- Synchronisations de deux robots de l'API : « Métro, tramways et téléphériques de l'Algérie »
-- (`transports-urbains-algerie`, scripts/transports-urbains, OpenStreetMap) et « L'école en Algérie en chiffres »
-- (`education-algerie`, scripts/education, Institut de statistique de l'UNESCO).
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de lancer les GitHub Actions. Réexécutable sans doublons.
-- Les sources openstreetmap et unesco, les licences ODbL-1.0 et CC-BY-SA-3.0-IGO (migration 47) et les catégories
-- transport et education existent déjà : les données sont créées en brouillon par les robots.

insert into public.synchronisations (code, nom, source_id, mode, intervalle_jours, description)
values
(
  'transports-urbains',
  'Métro, tramways et téléphériques — OpenStreetMap',
  (select id from public.sources where slug = 'openstreetmap'),
  'interne',
  30,
  'Tracé, stations et longueur des lignes de métro, de tramway et de téléphérique d''OpenStreetMap, ligne par ligne et wilaya par wilaya. Publie transports-urbains-algerie.'
),
(
  'education',
  'L''école en chiffres — UNESCO (UIS)',
  (select id from public.sources where slug = 'unesco'),
  'interne',
  30,
  'Indicateurs de l''éducation en Algérie depuis 1971 (scolarisation, filles et garçons, élèves par enseignant, effectifs, achèvement, alphabétisation, dépenses) d''après l''API de l''Institut de statistique de l''UNESCO. Publie education-algerie.'
)
on conflict (code) do nothing;

-- Vérification : deux lignes, chacune avec sa source.
select sync.code, sync.nom, src.slug as source_slug, sync.mode, sync.intervalle_jours
from public.synchronisations as sync
left join public.sources as src on src.id = sync.source_id
where sync.code in ('transports-urbains', 'education')
order by sync.code;

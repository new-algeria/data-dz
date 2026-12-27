-- =====================================================================
-- Fiche « darija-algerienne » : licence CC BY-NC 4.0
-- =====================================================================
-- Demande des auteurs (décembre 2026) : le jeu DarijaDZ_Instruct (conversations) est réservé à un usage non
-- commercial, et la fiche data-dz réunit les quatre jeux du projet. Toute la fiche passe donc en CC BY-NC 4.0.
-- Les trois autres jeux restent en CC BY 4.0 sur leur page Hugging Face : le readme le dit.
-- Relançable sans erreur.

insert into public.licences (code, nom, url, usage_commercial, attribution_requise, partage_identique)
values (
  'CC-BY-NC-4.0',
  'Creative Commons Attribution - Pas d''utilisation commerciale 4.0',
  'https://creativecommons.org/licenses/by-nc/4.0/',
  false,
  true,
  false
)
on conflict (code) do nothing;

-- Pas de « Mis à jour aujourd'hui » trompeur : les fichiers ne changent pas.
alter table public.datasets disable trigger maj_horodatage_datasets;

update public.datasets d
set licence_code = 'CC-BY-NC-4.0',
    readme = replace(
      d.readme,
      'Rabah Arslene Djellouli, 2026, sous licence CC BY 4.0.',
      'Rabah Arslene Djellouli, 2026. Cette fiche est sous licence **CC BY-NC 4.0**, à la demande des auteurs : usage non commercial seulement, en les citant. Les commentaires, les sentiments et l''arabizi sont aussi proposés en CC BY 4.0 sur leur page d''origine :'
    )
where d.slug = 'darija-algerienne'
  and d.licence_code = 'CC-BY-4.0';

-- Un fichier qui porterait sa propre licence suit la fiche (sinon : null, celle de la donnée).
update public.fichiers f
set licence_code = 'CC-BY-NC-4.0'
from public.versions v, public.datasets d
where v.id = f.version_id
  and d.id = v.dataset_id
  and d.slug = 'darija-algerienne'
  and d.licence_code = 'CC-BY-NC-4.0'
  and f.licence_code = 'CC-BY-4.0';

alter table public.datasets enable trigger maj_horodatage_datasets;

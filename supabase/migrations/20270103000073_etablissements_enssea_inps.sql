-- =====================================================================
-- ENSSEA et INPS dans la liste des établissements
-- =====================================================================
-- Tapées par des membres dans « Autre établissement » (/admin/schools, « Écoles tapées par les membres »).
-- Logos : déposés ensuite par un admin dans /admin/schools (choix du responsable), aucun ici.
-- Codes MESRS et domaines d'email : laissés vides (non vérifiés), à compléter dans /admin/schools.
-- Les membres qui avaient tapé ces écoles ne sont pas rattachés : ils choisissent l'école eux-mêmes.
-- Relançable sans erreur ; ne remplace rien de ce qui a été saisi dans /admin/schools.

insert into public.etablissements (nom, sigle, ville, famille) values
  ('École nationale supérieure de statistique et d''économie appliquée', 'ENSSEA', 'Koléa', 'commerce'),
  ('Institut national de la planification et de la statistique', 'INPS', 'Alger', 'commerce')
on conflict (nom) do update
  set famille = coalesce(public.etablissements.famille, excluded.famille);

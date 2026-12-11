-- =====================================================================
-- USTO-MB dans la liste des établissements
-- =====================================================================
-- « usto » était tapé par des membres dans « Autre établissement » (/admin/schools).
-- Logo choisi par le responsable (public/etablissements/usto-mb.webp du site).
-- Code MESRS U02 = « U.S.T.O. (ORAN) » dans les listes d'orientation du BAC (moyennes-min-orientation-bac-2026).
-- Les membres qui avaient tapé « usto » ne sont pas rattachés : ils choisissent l'école eux-mêmes.
-- Relançable sans erreur ; ne remplace rien de ce qui a été saisi dans /admin/schools.

insert into public.etablissements (nom, sigle, ville, famille, codes_mesrs, domaines, logo_url) values
  ('Université des sciences et de la technologie d''Oran Mohamed-Boudiaf', 'USTO-MB', 'Oran', 'universite',
   array['U02'], array['univ-usto.dz'], 'https://www.data-dz.com/etablissements/usto-mb.webp')
on conflict (nom) do update
  set famille     = coalesce(public.etablissements.famille, excluded.famille),
      codes_mesrs = case when cardinality(public.etablissements.codes_mesrs) = 0 then excluded.codes_mesrs
                         else public.etablissements.codes_mesrs end,
      domaines    = case when cardinality(public.etablissements.domaines) = 0 then excluded.domaines
                         else public.etablissements.domaines end,
      logo_url    = coalesce(public.etablissements.logo_url, excluded.logo_url);

-- =====================================================================
-- Gares routières : données de la SOGRAL, diffusées par GeoAlgeria seulement à titre de référence.
-- Même traitement que `poste` et `protection-civile` (migration 20261031000011) : la fiche reste, mais l'API ne
-- sert plus aucun fichier ni aperçu ; le site propose « Obtenir via npm » (@geoalgeria/gares-routieres, déjà
-- dans infos_source.paquet). Relançable sans erreur ; aucun déploiement nécessaire.
-- =====================================================================

update public.datasets
set diffusion_restreinte = true,
    licence_manuelle = true
where slug = 'gares-routieres';

-- Vérification : 1 ligne attendue, diffusion_restreinte = true, paquet @geoalgeria/gares-routieres.
select slug, diffusion_restreinte, licence_manuelle, infos_source ->> 'paquet' as paquet
from public.datasets
where slug = 'gares-routieres';

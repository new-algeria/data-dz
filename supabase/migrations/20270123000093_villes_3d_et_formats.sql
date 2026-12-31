-- Deux formats de fichier de plus pour les maquettes 3D : OBJ (3ds Max, Maya, Rhino…) et STL (impression 3D), à côté du
-- GLB, dans `batiments-3d` et `casbah-alger-3d`. Et le nouveau nom de la synchronisation des villes, qui ne les liste
-- plus une par une : Béjaïa rejoint Alger, Oran et Constantine.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de déployer l'API puis de lancer les GitHub Actions
-- « Synchro bâtiments 3D » et « Synchro Casbah 3D ». Réexécutable sans effet.
alter type public.format_fichier add value if not exists 'obj';
alter type public.format_fichier add value if not exists 'stl';

update public.synchronisations
set nom = 'Les villes d''Algérie en 3D — Google Open Buildings',
    description = 'Contour, surface et hauteur estimée (2023) de chaque bâtiment de grandes agglomérations (Alger, Oran, Constantine, Béjaïa) : un modèle 3D et une maquette du centre par ville. Publie batiments-3d.'
where code = 'batiments-3d';

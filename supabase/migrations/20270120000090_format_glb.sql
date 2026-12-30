-- Un format de fichier de plus : GLB (glTF binaire), pour la maquette du centre d'Alger, d'Oran et de Constantine que
-- `batiments-3d` propose à côté de ses modèles 3D Tiles. Blender et SketchUp l'ouvrent directement.
-- Appliquée à la fusion de la PR (workflow des migrations), AVANT de déployer l'API puis de lancer la GitHub Action
-- « Synchro bâtiments 3D ». Réexécutable sans effet.
alter type public.format_fichier add value if not exists 'glb';

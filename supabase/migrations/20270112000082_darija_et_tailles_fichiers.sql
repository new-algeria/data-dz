-- =====================================================================
-- Fiche « darija-algerienne » et taille des fichiers JSON / GeoJSON
-- =====================================================================
-- 1. La donnée `darija-algerienne` vient de la proposition de @nasrellahkharroubi, mais ses fichiers ont été
--    ajoutés depuis « Gestion des données » : la proposition restait « acceptée », donc la fiche n'affichait pas
--    son auteur. On la marque publiée, comme le fait `marquer_soumission_publiee` : les triggers préviennent
--    l'auteur et lui donnent sa réputation. Rien ne change si elle est déjà rattachée à la donnée.
-- 2. Sa source devient « DarijaDZ » (elle était rangée dans « Communauté data-dz »).
-- 3. 189 fichiers JSON et GeoJSON étaient enregistrés à 0 octet (l'API lisait mal la taille des fichiers que
--    R2 compresse). Tailles mesurées sur les fichiers en ligne le 27 décembre 2026 ; seules les valeurs à 0 de la
--    même version sont corrigées.
-- Relançable sans erreur.

-- ---------------------------------------------------------------------
-- 1. Auteur de la proposition
-- ---------------------------------------------------------------------
update public.soumissions s
set statut = 'publiee', dataset_publie_id = d.id
from public.datasets d, public.profils p
where s.id = '6904c52c-d588-47a7-8072-7e2553d7a257'
  and s.type = 'nouvelle_donnee'
  and d.slug = 'darija-algerienne'
  and d.statut = 'publie'
  and d.infos_source ->> 'soumission_id' = s.id::text
  and p.id = s.soumis_par
  and p.pseudo = 'nasrellahkharroubi'
  and (s.statut = 'acceptee' or (s.statut = 'publiee' and s.dataset_publie_id is distinct from d.id));

-- ---------------------------------------------------------------------
-- 2. Source, nombre de textes et espaces insécables
-- ---------------------------------------------------------------------
insert into public.sources (slug, nom, url, type, description)
values (
  'darijadz',
  'DarijaDZ',
  'https://huggingface.co/nasrellahkharroubi',
  'communautaire',
  'Projet de Kharroubi Nasrellah, Nour Tliba et Rabah Arslene Djellouli : textes en darija algérienne pour l''intelligence artificielle (conversations, commentaires, sentiments, arabizi).'
)
on conflict (slug) do nothing;

-- Pas de « Mis à jour aujourd'hui » trompeur : seules les informations de la fiche changent.
alter table public.datasets disable trigger maj_horodatage_datasets;

update public.datasets d
set source_id = (select id from public.sources where slug = 'darijadz')
where d.slug = 'darija-algerienne'
  and d.source_id = (select id from public.sources where slug = 'communaute');

-- 12 086 + 200 000 + 47 368 + 31 246 : la fiche compte tous les textes, pas seulement ceux du premier fichier.
-- Un nombre comme « 47 368 » ne doit pas être coupé en fin de ligne.
update public.datasets d
set infos_source = coalesce(d.infos_source, '{}'::jsonb) || '{"nb_enregistrements": 290700}'::jsonb,
    description = (
      select jsonb_object_agg(e.cle, to_jsonb(regexp_replace(e.valeur, '([0-9]) ([0-9]{3})', '\1' || chr(160) || '\2', 'g')))
      from jsonb_each_text(d.description) as e (cle, valeur)
    )
where d.slug = 'darija-algerienne'
  and jsonb_typeof(d.description) = 'object';

alter table public.datasets enable trigger maj_horodatage_datasets;

-- ---------------------------------------------------------------------
-- 3. Taille des fichiers
-- ---------------------------------------------------------------------
update public.fichiers f
set taille_octets = t.taille
from (values
  ('acces-soins-communes', '1.0.0', 'acces-soins-communes', 'geojson', 4277063),
  ('acces-soins-communes', '1.0.0', 'acces-soins-communes-tableau', 'json', 658366),
  ('acces-soins-communes', '1.0.0', 'acces-soins-nationale', 'json', 742),
  ('acces-soins-communes', '1.0.0', 'acces-soins-wilayas', 'json', 20802),
  ('acces-villes-communes', '1.0.0', 'acces-villes-communes', 'geojson', 4412897),
  ('acces-villes-communes', '1.0.0', 'acces-villes-communes-tableau', 'json', 529669),
  ('acces-villes-communes', '1.0.0', 'acces-villes-nationale', 'json', 407),
  ('acces-villes-communes', '1.0.0', 'acces-villes-wilayas', 'json', 15088),
  ('alimentation-algerie', '1.0.0', 'aliments', 'json', 16831),
  ('alimentation-algerie', '1.0.0', 'calories', 'json', 24507),
  ('alimentation-algerie', '1.0.0', 'comparaison-monde', 'json', 3351),
  ('alimentation-algerie', '1.0.0', 'consommation-par-aliment', 'json', 98552),
  ('alimentation-algerie', '1.0.0', 'part-produite-en-algerie', 'json', 68552),
  ('animaux-algerie', '1.0.0', 'animaux', 'json', 59116),
  ('antennes-mobiles-algerie', '1.0.0', 'antennes-par-operateur', 'json', 1500),
  ('antennes-mobiles-algerie', '1.0.0', 'antennes-wilayas', 'json', 20036),
  ('barrage-vert-algerie', '1.0.0', 'barrage-vert-annuel', 'json', 9204),
  ('barrage-vert-algerie', '1.0.0', 'barrage-vert-mensuel', 'json', 11523),
  ('barrage-vert-algerie', '1.0.0', 'barrage-vert-wilayas', 'json', 5268),
  ('barrage-vert-algerie', '1.0.0', 'zone-barrage-vert', 'geojson', 7718),
  ('barrages-surface-eau', '1.0.0', 'barrages', 'geojson', 6748),
  ('barrages-surface-eau', '1.0.0', 'mesures-detaillees', 'json', 385553),
  ('barrages-surface-eau', '1.0.0', 'surface-eau-barrages', 'json', 192064),
  ('batiments-communes', '1.0.0', 'batiments-communes', 'geojson', 4283041),
  ('batiments-communes', '1.0.0', 'batiments-communes-tableau', 'json', 884923),
  ('batiments-communes', '1.0.0', 'batiments-par-taille', 'json', 550),
  ('batiments-communes', '1.0.0', 'batiments-wilayas', 'json', 31437),
  ('bibliotheques', '1.3.0', 'libraries', 'geojson', 256445),
  ('bureaux-de-poste', '1.1.0', 'post_offices', 'geojson', 5019828),
  ('climat-futur-wilayas', '1.0.0', 'climat-futur-mensuel', 'json', 4220),
  ('climat-futur-wilayas', '1.0.0', 'climat-futur-modeles', 'json', 9996),
  ('climat-futur-wilayas', '1.0.0', 'climat-futur-national', 'json', 6685),
  ('climat-futur-wilayas', '1.0.0', 'climat-futur-wilayas', 'json', 150071),
  ('commerce-exterieur-algerie', '1.0.0', 'echanges-annuels', 'json', 20325),
  ('commerce-exterieur-algerie', '1.0.0', 'echanges-par-section', 'json', 168077),
  ('commerce-exterieur-algerie', '1.0.0', 'partenaires', 'json', 1436756),
  ('commerce-exterieur-algerie', '1.0.0', 'produits-principaux', 'json', 1103868),
  ('courthouses', '1.2.0', 'courthouses', 'geojson', 142167),
  ('dams', '1.2.0', 'waterway_dam', 'geojson', 92101),
  ('darija-algerienne', '1.0.0', '5-conversations-format-entrainement', 'json', 10325604),
  ('darija-algerienne', '1.0.0', '6-contenu', 'json', 284),
  ('desalination-plants', '1.0.0', 'stations-dessalement', 'geojson', 4356),
  ('diaspora-algerienne', '1.0.0', 'emigres-par-annee', 'json', 7681),
  ('diaspora-algerienne', '1.0.0', 'emigres-par-pays', 'json', 83371),
  ('diaspora-algerienne', '1.0.0', 'immigres-en-algerie', 'json', 34325),
  ('diaspora-algerienne', '1.0.0', 'pays-de-residence', 'json', 11321),
  ('diplomes-superieur-algerie', '1.0.1', 'diplomes-femmes-hommes', 'json', 30580),
  ('diplomes-superieur-algerie', '1.0.1', 'diplomes-par-domaine', 'json', 23452),
  ('diplomes-superieur-algerie', '1.0.1', 'effectifs-diplomes-ministere', 'json', 1245),
  ('diplomes-superieur-algerie', '1.0.1', 'indicateurs-diplomes', 'json', 18737),
  ('electricite-algerie', '1.1.0', 'electricite-algerie', 'json', 38083),
  ('electricite-algerie', '1.1.0', 'electricite-algerie-details', 'json', 214569),
  ('electricite-algerie', '1.1.0', 'electricite-algerie-indicateurs', 'json', 6029),
  ('emissions-gaz-effet-de-serre-algerie', '1.0.0', 'emissions-annuelles', 'json', 15967),
  ('emissions-gaz-effet-de-serre-algerie', '1.0.0', 'emissions-mensuelles', 'json', 174878),
  ('emissions-gaz-effet-de-serre-algerie', '1.0.0', 'emissions-par-sous-secteur', 'json', 110590),
  ('emissions-gaz-effet-de-serre-algerie', '1.0.0', 'sites-emetteurs', 'geojson', 219590),
  ('emissions-gaz-effet-de-serre-algerie', '1.0.0', 'sites-emetteurs-par-annee', 'json', 340245),
  ('emploi-secteurs-algerie', '1.0.0', 'chomage-et-activite', 'json', 52985),
  ('emploi-secteurs-algerie', '1.0.0', 'emploi-femmes-hommes', 'json', 202744),
  ('emploi-secteurs-algerie', '1.0.0', 'emploi-par-metier', 'json', 56484),
  ('emploi-secteurs-algerie', '1.0.0', 'emploi-par-secteur', 'json', 130646),
  ('emploi-secteurs-algerie', '1.0.0', 'enquetes-emploi', 'json', 3139),
  ('equipe-algerie-foot-m', '1.1.0', 'bilan-adversaires', 'json', 24757),
  ('equipe-algerie-foot-m', '1.1.0', 'bilan-annuel', 'json', 9679),
  ('equipe-algerie-foot-m', '1.1.0', 'bilan-competitions', 'json', 4292),
  ('equipe-algerie-foot-m', '1.1.0', 'buteurs', 'json', 44939),
  ('equipe-algerie-foot-m', '1.1.0', 'matchs', 'json', 207153),
  ('equipe-algerie-foot-m', '1.1.0', 'tirs-au-but', 'json', 2953),
  ('faune-algerie', '1.1.0', 'faune-algerie-conservation', 'json', 782),
  ('faune-algerie', '1.1.0', 'faune-algerie-especes', 'json', 6677763),
  ('faune-algerie', '1.1.0', 'faune-algerie-historique', 'json', 79444),
  ('faune-algerie', '1.1.0', 'faune-algerie-indicateurs', 'json', 911),
  ('faune-algerie', '1.1.0', 'faune-algerie-qualite', 'json', 322),
  ('faune-algerie', '1.1.0', 'faune-algerie-regions', 'json', 10650),
  ('faune-algerie', '1.1.0', 'faune-algerie-sources', 'json', 24758),
  ('forets-wilayas', '1.0.0', 'forets-bilan-wilayas', 'json', 20678),
  ('forets-wilayas', '1.0.0', 'forets-nationale', 'json', 7173),
  ('forets-wilayas', '1.0.0', 'forets-wilayas', 'json', 370726),
  ('gas-stations', '1.3.0', 'gas_station', 'geojson', 1017914),
  ('government-offices', '1.2.0', 'government_offices', 'geojson', 1883522),
  ('horaires-priere-ramadan', '1.0.0', 'ramadan-par-jour', 'json', 573784),
  ('horaires-priere-ramadan', '1.0.0', 'ramadan-wilayas', 'json', 30502),
  ('indicateurs-developpement-algerie', '1.0.0', 'bilan-annuel', 'json', 54200),
  ('indicateurs-developpement-algerie', '1.0.0', 'dictionnaire', 'json', 6969),
  ('indicateurs-developpement-algerie', '1.0.0', 'indicateurs-annuels', 'json', 176790),
  ('kindergartens', '1.2.0', 'kindergartens', 'geojson', 91687),
  ('lumieres-nuit-wilayas', '1.0.0', 'lumieres-nuit-nationales', 'json', 7292),
  ('lumieres-nuit-wilayas', '1.0.0', 'lumieres-nuit-wilayas', 'json', 339615),
  ('markets-supermarkets', '1.2.0', 'marketplaces', 'geojson', 263443),
  ('markets-supermarkets', '1.2.0', 'supermarkets', 'geojson', 344876),
  ('medailles-olympiques-algerie', '1.0.0', 'bilan-par-edition', 'json', 2939),
  ('medailles-olympiques-algerie', '1.0.0', 'bilan-par-sport', 'json', 710),
  ('medailles-olympiques-algerie', '1.0.0', 'medailles-olympiques', 'json', 2830),
  ('medailles-olympiques-algerie', '1.0.0', 'medailles-par-annee', 'json', 4549),
  ('medical-practices', '1.2.0', 'dentists', 'geojson', 218031),
  ('medical-practices', '1.2.0', 'doctors', 'geojson', 1022639),
  ('medical-practices', '1.2.0', 'laboratories', 'geojson', 45734),
  ('moyennes-min-orientation-bac-2026', '1.3.0', 'series-phares', 'json', 28527),
  ('occupation-sol-wilayas', '1.0.0', 'occupation-sol-detail', 'json', 72927),
  ('occupation-sol-wilayas', '1.0.0', 'occupation-sol-nationale', 'json', 1095),
  ('occupation-sol-wilayas', '1.0.0', 'occupation-sol-wilayas', 'json', 23555),
  ('parks', '1.2.0', 'parks', 'geojson', 401271),
  ('partenaires-algerie', '1.0.2', 'aide-au-developpement', 'json', 298714),
  ('partenaires-algerie', '1.0.2', 'etudiants-a-l-etranger', 'json', 164199),
  ('partenaires-algerie', '1.0.2', 'partenaires', 'geojson', 1655909),
  ('partenaires-algerie', '1.0.2', 'pays-par-annee', 'json', 1718138),
  ('patrimoine-unesco-algerie', '1.1.0', 'inscriptions-unesco', 'json', 13549),
  ('patrimoine-unesco-algerie', '1.1.0', 'lieux-unesco', 'geojson', 6476),
  ('peche-aquaculture-algerie', '1.0.0', 'especes-principales', 'json', 8031),
  ('peche-aquaculture-algerie', '1.0.0', 'production-annuelle', 'json', 49986),
  ('peche-aquaculture-algerie', '1.0.0', 'production-par-espece', 'json', 1052290),
  ('petrole-gaz-algerie', '1.0.0', 'bilan-annuel', 'json', 15549),
  ('petrole-gaz-algerie', '1.0.0', 'series-annuelles', 'json', 52577),
  ('plages', '1.3.0', 'beaches', 'geojson', 200647),
  ('police-stations', '1.2.0', 'police_stations', 'geojson', 1231820),
  ('pollution-atmospherique-algerie', '1.0.0', 'pollution-atmospherique-algerie', 'json', 185736),
  ('pollution-atmospherique-algerie', '1.0.0', 'pollution-atmospherique-indicateurs', 'json', 19798),
  ('population-ages-algerie', '1.0.0', 'indicateurs-demographiques', 'json', 269047),
  ('population-ages-algerie', '1.0.0', 'pyramide-des-ages', 'json', 496393),
  ('population-communes', '1.0.0', 'population-communes', 'geojson', 4122849),
  ('population-communes', '1.0.0', 'population-communes-annuelle', 'json', 4176785),
  ('population-communes', '1.0.0', 'population-communes-nationale', 'json', 6177),
  ('population-communes', '1.0.0', 'population-communes-tableau', 'json', 590689),
  ('population-wilayas', '1.0.0', 'population-wilayas', 'json', 153633),
  ('ports-marinas', '1.2.0', 'ports', 'geojson', 31390),
  ('potentiel-eolien-wilayas', '1.0.0', 'potentiel-eolien-wilayas', 'json', 29022),
  ('potentiel-eolien-wilayas', '1.0.0', 'repartition-vitesse-vent', 'json', 527),
  ('potentiel-solaire-wilayas', '1.0.0', 'potentiel-solaire-wilayas', 'json', 27993),
  ('potentiel-solaire-wilayas', '1.0.0', 'production-solaire-mensuelle', 'json', 1668),
  ('potentiel-solaire-wilayas', '1.0.0', 'production-solaire-mensuelle-wilayas', 'json', 26735),
  ('poussieres-wilayas', '1.0.0', 'poussieres-mensuelle-wilayas', 'json', 1746270),
  ('poussieres-wilayas', '1.0.0', 'poussieres-nationale', 'json', 8508),
  ('poussieres-wilayas', '1.0.0', 'poussieres-saisons', 'json', 846),
  ('poussieres-wilayas', '1.0.0', 'poussieres-wilayas', 'json', 392752),
  ('power-plants', '1.2.0', 'power_plants', 'geojson', 80729),
  ('prix-alimentaires-wilayas', '1.0.0', 'prix-alimentaires-wilayas', 'json', 18043),
  ('production-agricole-algerie', '1.0.0', 'classement-produits', 'json', 8377),
  ('production-agricole-algerie', '1.0.0', 'principales-productions', 'json', 182926),
  ('production-agricole-algerie', '1.0.0', 'production-detaillee', 'json', 3601420),
  ('production-miniere-algerie', '1.0.0', 'production-miniere', 'json', 46491),
  ('production-miniere-algerie', '1.0.0', 'production-miniere-detail', 'json', 255070),
  ('production-miniere-algerie', '1.0.0', 'production-miniere-tableau', 'json', 8947),
  ('recherche-scientifique-algerie', '1.0.0', 'etablissements', 'geojson', 109063),
  ('recherche-scientifique-algerie', '1.0.0', 'pays-de-copublication', 'json', 126635),
  ('recherche-scientifique-algerie', '1.0.0', 'publications-annuelles', 'json', 14601),
  ('recherche-scientifique-algerie', '1.0.0', 'publications-par-domaine', 'json', 66847),
  ('relief-wilayas', '1.0.0', 'points-culminants', 'geojson', 24145),
  ('relief-wilayas', '1.0.0', 'relief-communes', 'json', 726537),
  ('relief-wilayas', '1.0.0', 'relief-national', 'json', 771),
  ('relief-wilayas', '1.0.0', 'relief-wilayas', 'json', 25406),
  ('secheresse', '1.0.0', 'secheresse-historique', 'json', 16633643),
  ('secheresse', '1.0.0', 'secheresse-wilayas', 'json', 1814006),
  ('seismes-algerie', '1.0.1', 'seismes-algerie', 'geojson', 852747),
  ('seismes-algerie', '1.0.1', 'seismes-algerie', 'json', 585634),
  ('seismes-algerie', '1.0.1', 'seismes-annuels', 'json', 4885),
  ('seismes-algerie', '1.0.1', 'seismes-usgs', 'json', 512514),
  ('seismes-algerie', '1.0.1', 'seismes-wilayas', 'json', 656115),
  ('sols-wilayas', '1.0.0', 'sols-communes', 'json', 741297),
  ('sols-wilayas', '1.0.0', 'sols-national', 'json', 499),
  ('sols-wilayas', '1.0.0', 'sols-wilayas', 'json', 28305),
  ('surface-batie-wilayas', '1.0.0', 'surface-batie-nationale', 'json', 3142),
  ('surface-batie-wilayas', '1.0.0', 'surface-batie-wilayas', 'json', 187605),
  ('temperature-mer-algerie', '1.0.0', 'temperature-mer-mensuelle', 'json', 937225),
  ('temperature-mer-algerie', '1.0.0', 'temperature-mer-nationale', 'json', 25415),
  ('temperature-mer-algerie', '1.0.0', 'temperature-mer-wilayas', 'json', 172437),
  ('temperature-mer-algerie', '1.0.0', 'vagues-de-chaleur-marines', 'json', 11165),
  ('temperatures-wilayas', '1.2.0', 'points-de-mesure', 'json', 10543),
  ('temperatures-wilayas', '1.2.0', 'synthese-nationale', 'json', 7831),
  ('temperatures-wilayas', '1.2.0', 'temperatures-annuelles', 'json', 572271),
  ('temperatures-wilayas', '1.2.0', 'temperatures-mensuelles', 'json', 6444574),
  ('terrains-de-football', '1.3.0', 'football_fields', 'geojson', 929101),
  ('torcheres-gaz-algerie', '1.0.0', 'champs-torcheres', 'json', 27798),
  ('torcheres-gaz-algerie', '1.0.0', 'torcheres', 'geojson', 340524),
  ('torcheres-gaz-algerie', '1.0.0', 'torcheres-par-annee', 'json', 13752),
  ('torcheres-gaz-algerie', '1.0.0', 'torcheres-par-site', 'json', 1345713),
  ('torcheres-gaz-algerie', '1.0.0', 'torcheres-wilayas', 'json', 36444),
  ('town-halls', '1.1.0', 'town_halls', 'geojson', 522367),
  ('transports-urbains-algerie', '1.0.0', 'lignes', 'geojson', 51905),
  ('transports-urbains-algerie', '1.0.0', 'lignes-tableau', 'json', 14591),
  ('transports-urbains-algerie', '1.0.0', 'stations', 'geojson', 77613),
  ('transports-urbains-algerie', '1.0.0', 'transports-wilayas', 'json', 2812),
  ('vegetation-wilayas', '1.1.0', 'vegetation-mensuelle-wilayas', 'json', 1762868),
  ('vegetation-wilayas', '1.1.0', 'vegetation-nationale', 'json', 9217),
  ('vegetation-wilayas', '1.1.0', 'vegetation-wilayas', 'json', 524947),
  ('water-towers', '1.2.0', 'water_towers', 'geojson', 811939),
  ('wildfires', '1.1.1', 'wildfires', 'geojson', 1589585),
  ('wildfires', '1.1.1', 'wildfires-enriched', 'json', 1512955),
  ('wildfires', '1.1.1', 'wildfires-raw', 'json', 915659)
) as t (slug, numero, nom, format, taille)
join public.datasets d on d.slug = t.slug
join public.versions v on v.id = d.version_courante_id and v.numero = t.numero
where f.version_id = v.id
  and f.nom = t.nom
  and f.format::text = t.format
  and f.taille_octets = 0;

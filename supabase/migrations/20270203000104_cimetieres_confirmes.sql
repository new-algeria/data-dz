-- =====================================================================
-- Cimetières d'Algérie : seulement les cimetières confirmés
-- =====================================================================
-- Les 575 lieux « à vérifier » ont été recoupés un par un : 2 ajoutés à la carte, 3 déjà présents sous un autre nom,
-- 570 écartés faute de preuve. Le fichier à part disparaît, les textes suivent. Le statut ne change pas.
-- La donnée aussi est corrigée si la proposition a été mise en ligne entre-temps. Relançable sans erreur.

with textes as (
  select jsonb_build_object(
      'fr', E'2 778 cimetières placés sur la carte, avec leur commune, leur wilaya et, pour la plupart, leur surface. Cimetières musulmans, carrés de martyrs, cimetières chrétiens, juifs et militaires.\n\nDeux fichiers : les cimetières (carte) et un tableau par wilaya.\n\nÀ savoir :\n- Ce n''est pas une liste complète : des cimetières ont été trouvés dans 987 communes sur 1 541, et aucun à Tindouf. Une commune absente a sans doute le sien, pas encore dessiné sur OpenStreetMap.\n- Le type est inconnu pour près de la moitié des cimetières, et un cimetière sur deux n''a pas de nom. Rien n''a été deviné.\n- Seuls les cimetières confirmés sont gardés : 570 lieux d''une autre base (GeoNames), sans aucune preuve ailleurs, ont été écartés.\n- Aucun nom de personne enterrée.\n\nSources : © contributeurs OpenStreetMap (ODbL), et Wikidata (CC0) pour deux cimetières.',
      'en', E'2,778 cemeteries placed on the map, with their municipality, their wilaya and, for most of them, their area. Muslim cemeteries, martyrs'' cemeteries, and Christian, Jewish and military cemeteries.\n\nTwo files: the cemeteries (map) and a table by wilaya.\n\nGood to know:\n- This is not a complete list: cemeteries were found in 987 of the 1,541 municipalities, and none in Tindouf. A missing municipality most likely has one that is not yet drawn on OpenStreetMap.\n- The type is unknown for almost half of the cemeteries, and one in two has no name. Nothing was guessed.\n- Only confirmed cemeteries are kept: 570 places from another database (GeoNames), with no evidence anywhere else, were left out.\n- No names of people buried there.\n\nSources: © OpenStreetMap contributors (ODbL), and Wikidata (CC0) for two cemeteries.',
      'ar', E'2778 مقبرة على الخريطة، مع بلديتها وولايتها ومساحة معظمها: مقابر إسلامية ومقابر شهداء ومقابر مسيحية ويهودية وعسكرية.\n\nملفان: المقابر (خريطة) وجدول حسب الولاية.\n\nللعلم:\n- هذه ليست قائمة كاملة: وُجدت مقابر في 987 بلدية من أصل 1541، ولم توجد أي مقبرة في تندوف. والبلدية الغائبة لها على الأرجح مقبرتها، لكنها لم تُرسم بعد على OpenStreetMap.\n- النوع غير معروف لنحو نصف المقابر، ونصف المقابر تقريبًا بلا اسم. لم نخمّن شيئًا.\n- احتفظنا بالمقابر المؤكدة فقط: استُبعد 570 موقعًا من قاعدة أخرى (GeoNames) لا يوجد ما يثبتها في أي مصدر آخر.\n- لا توجد أي أسماء للمدفونين.\n\nالمصادر: © المساهمون في OpenStreetMap (ODbL)، وWikidata (CC0) لمقبرتين.'
    ) as description
), proposition as (
  update public.soumissions s
  set description = textes.description
  from textes
  where s.titre ->> 'fr' = 'Cimetières d''Algérie'
    and s.type = 'nouvelle_donnee'
    and s.statut in ('en_attente', 'modifications_demandees', 'acceptee')
  returning s.id
)
update public.datasets d
set description = textes.description
from textes
where d.slug = 'cimetieres-d-algerie'
  and d.description ->> 'fr' like '%575 lieux à vérifier%';

-- Vérification : la proposition avec son nouveau texte.
select id, statut, left(description ->> 'fr', 60) as debut from public.soumissions where titre ->> 'fr' = 'Cimetières d''Algérie';

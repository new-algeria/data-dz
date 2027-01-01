-- =====================================================================
-- Cimetières d'Algérie, ambassades et consulats : textes des deux propositions
-- =====================================================================
-- Propositions « Cimetières d'Algérie » et « Les ambassades d'Algérie des les diverses pays » du 31 décembre 2026,
-- envoyées chacune avec un fichier JSON. Les fichiers nettoyés (GeoJSON et CSV) les remplacent dans les propositions.
-- Textes en trois langues, tant que les propositions ne sont pas publiées. Leur statut ne change pas : accepter et
-- mettre en ligne restent des décisions de l'équipe. Relançable sans erreur.

-- 1. Cimetières ---------------------------------------------------------
update public.soumissions
set titre = '{"fr": "Cimetières d''Algérie", "en": "Cemeteries in Algeria", "ar": "المقابر في الجزائر"}'::jsonb,
    description = jsonb_build_object(
      'fr', E'2 776 cimetières placés sur la carte, avec leur commune, leur wilaya et, pour la plupart, leur surface. Cimetières musulmans, carrés de martyrs, cimetières chrétiens, juifs et militaires.\n\nTrois fichiers : les cimetières (carte), 575 lieux à vérifier sur place, et un tableau par wilaya.\n\nÀ savoir :\n- Ce n''est pas une liste complète : des cimetières ont été trouvés dans 987 communes sur 1 541, et aucun à Tindouf. Une commune absente a sans doute le sien, pas encore dessiné sur OpenStreetMap.\n- Le type est inconnu pour près de la moitié des cimetières, et un cimetière sur deux n''a pas de nom. Rien n''a été deviné.\n- Les 575 lieux à vérifier viennent surtout de GeoNames : position approximative, non retrouvée sur OpenStreetMap. Ils ne sont pas sur la carte.\n- Aucun nom de personne enterrée.\n\nSources : © contributeurs OpenStreetMap (ODbL). Lieux à vérifier : GeoNames (CC BY 4.0) et Wikidata (CC0).',
      'en', E'2,776 cemeteries placed on the map, with their municipality, their wilaya and, for most of them, their area. Muslim cemeteries, martyrs'' cemeteries, and Christian, Jewish and military cemeteries.\n\nThree files: the cemeteries (map), 575 places to check on site, and a table by wilaya.\n\nGood to know:\n- This is not a complete list: cemeteries were found in 987 of the 1,541 municipalities, and none in Tindouf. A missing municipality most likely has one that is not yet drawn on OpenStreetMap.\n- The type is unknown for almost half of the cemeteries, and one in two has no name. Nothing was guessed.\n- The 575 places to check come mostly from GeoNames: approximate position, not found on OpenStreetMap. They are not on the map.\n- No names of people buried there.\n\nSources: © OpenStreetMap contributors (ODbL). Places to check: GeoNames (CC BY 4.0) and Wikidata (CC0).',
      'ar', E'2776 مقبرة على الخريطة، مع بلديتها وولايتها ومساحة معظمها: مقابر إسلامية ومقابر شهداء ومقابر مسيحية ويهودية وعسكرية.\n\nثلاثة ملفات: المقابر (خريطة)، و575 موقعًا يحتاج إلى التحقق في الميدان، وجدول حسب الولاية.\n\nللعلم:\n- هذه ليست قائمة كاملة: وُجدت مقابر في 987 بلدية من أصل 1541، ولم توجد أي مقبرة في تندوف. والبلدية الغائبة لها على الأرجح مقبرتها، لكنها لم تُرسم بعد على OpenStreetMap.\n- النوع غير معروف لنحو نصف المقابر، ونصف المقابر تقريبًا بلا اسم. لم نخمّن شيئًا.\n- المواقع الـ575 التي تحتاج إلى التحقق مصدرها GeoNames أساسًا: موقع تقريبي لم نجده على OpenStreetMap. وهي غير ظاهرة على الخريطة.\n- لا توجد أي أسماء للمدفونين.\n\nالمصادر: © المساهمون في OpenStreetMap (ODbL). المواقع التي تحتاج إلى التحقق: GeoNames (CC BY 4.0) وWikidata (CC0).'
    ),
    categorie_slug = 'administratif',
    licence_code = 'ODbL-1.0',
    source_nom = 'OpenStreetMap',
    source_url = 'https://www.openstreetmap.org/copyright',
    mots_cles = array['cimetière', 'cimetières', 'cemetery', 'مقبرة', 'مقابر', 'martyrs', 'chouhada', 'شهداء', 'cimetière chrétien', 'cimetière juif', 'patrimoine', 'communes'],
    periode_debut = '2026-12-01',
    periode_fin = '2026-12-31'
where titre ->> 'fr' like 'Cimetières d_Algérie%'
  and type = 'nouvelle_donnee'
  and statut in ('en_attente', 'modifications_demandees', 'acceptee');

-- 2. Ambassades et consulats ---------------------------------------------
update public.soumissions
set titre = '{"fr": "Ambassades et consulats d''Algérie dans le monde", "en": "Embassies and consulates of Algeria worldwide", "ar": "سفارات الجزائر وقنصلياتها في العالم"}'::jsonb,
    description = jsonb_build_object(
      'fr', E'Les 145 ambassades, consulats et missions d''Algérie dans 102 pays : adresse, téléphone, email, site officiel et position sur la carte.\n\nTrois fichiers : tous les postes (carte), le consulat compétent pour chaque département français, et les postes fermés ou pas encore ouverts.\n\nÀ savoir :\n- Liste non officielle, relevée en décembre 2026. Appelle ou écris avant de te déplacer, surtout pour un rendez-vous consulaire.\n- La colonne « a_confirmer » signale 21 postes dont une information est incertaine. Une case vide veut dire « non trouvé ».\n- 131 postes sur 145 sont placés sur la carte, avec une précision qui va du bâtiment au quartier.\n- Les noms des ambassadeurs et des consuls n''y sont pas : ils changent trop souvent.\n\nSources : sites des ambassades, ministère des Affaires étrangères et annuaires (le lien est donné pour chaque poste). Positions : © contributeurs OpenStreetMap (ODbL), Base Adresse Nationale et sites officiels.',
      'en', E'The 145 embassies, consulates and missions of Algeria in 102 countries: address, phone, email, official website and position on the map.\n\nThree files: every post (map), the consulate in charge of each French department, and the posts that are closed or not open yet.\n\nGood to know:\n- Unofficial list, compiled in December 2026. Call or write before you travel, especially for a consular appointment.\n- The “a_confirmer” column flags 21 posts with an uncertain detail. An empty cell means “not found”.\n- 131 of the 145 posts are on the map, with a precision that goes from the building to the district.\n- The names of ambassadors and consuls are not included: they change too often.\n\nSources: embassy websites, Ministry of Foreign Affairs and directories (the link is given for each post). Positions: © OpenStreetMap contributors (ODbL), Base Adresse Nationale and official websites.',
      'ar', E'145 سفارة وقنصلية وبعثة للجزائر في 102 دولة: العنوان والهاتف والبريد الإلكتروني والموقع الرسمي والموقع على الخريطة.\n\nثلاثة ملفات: كل المراكز (خريطة)، والقنصلية المختصة لكل مقاطعة فرنسية، والمراكز المغلقة أو التي لم تُفتح بعد.\n\nللعلم:\n- قائمة غير رسمية أُعدّت في ديسمبر 2026. اتصل أو راسل قبل التنقل، خاصة لموعد قنصلي.\n- يشير العمود « a_confirmer » إلى 21 مركزًا فيها معلومة غير مؤكدة. والخانة الفارغة تعني « غير موجود ».\n- 131 مركزًا من أصل 145 موجودة على الخريطة، بدقة تتراوح بين المبنى والحي.\n- أسماء السفراء والقناصل غير مذكورة لأنها تتغير كثيرًا.\n\nالمصادر: مواقع السفارات ووزارة الشؤون الخارجية والأدلة (الرابط مذكور لكل مركز). المواقع على الخريطة: © المساهمون في OpenStreetMap (ODbL) وBase Adresse Nationale والمواقع الرسمية.'
    ),
    categorie_slug = 'administratif',
    licence_code = 'ODbL-1.0',
    source_nom = 'data-dz (compilation)',
    source_url = 'https://data-dz.com/',
    mots_cles = array['ambassade', 'ambassades', 'consulat', 'consulats', 'embassy', 'consulate', 'سفارة', 'قنصلية', 'diaspora', 'étranger', 'passeport', 'France', 'diplomatie'],
    periode_debut = '2026-12-01',
    periode_fin = '2026-12-31'
where titre ->> 'fr' like 'Les ambassades d_Algérie%'
  and type = 'nouvelle_donnee'
  and statut in ('en_attente', 'modifications_demandees', 'acceptee');

-- Vérification : les deux propositions avec leurs nouveaux textes.
select id, statut, titre ->> 'fr' as titre, categorie_slug, licence_code, source_nom
from public.soumissions
where titre ->> 'fr' in ('Cimetières d''Algérie', 'Ambassades et consulats d''Algérie dans le monde');

-- =====================================================================
-- Arrêts et lignes de transport d'Oran : textes de la proposition
-- =====================================================================
-- Proposition « Réseau de transport urbain et interurbain d'Oran » du 24 octobre 2026, envoyée avec un seul PDF.
-- Les fichiers ont été construits à partir de sources ouvertes (OpenStreetMap, Wikipédia, presse), sans données de la SETRAM.
-- Textes en trois langues, tant que la proposition n'est pas publiée. Son statut ne change pas : accepter et mettre
-- en ligne restent des décisions de l'équipe. Relançable sans erreur (une fois renommée, elle n'est plus retrouvée).

update public.soumissions
set titre = '{"fr": "Arrêts et lignes de transport d''Oran", "en": "Public transport stops and routes in Oran", "ar": "محطات وخطوط النقل في وهران"}'::jsonb,
    description = jsonb_build_object(
      'fr', E'Bus, tramway, télécabine et trains d''Oran et de sa région : 212 arrêts et stations placés sur la carte, et 66 lignes, dont 62 de bus.\n\nTrois fichiers : les arrêts (carte), les trajets arrêt par arrêt, et la liste des lignes avec leurs terminus.\n\nÀ savoir :\n- Liste non officielle et incomplète : une ligne a pu changer. À vérifier avant de se déplacer.\n- Les 32 stations du tramway sont toutes là. Pour le bus, les trajets donnent les quartiers et repères traversés, pas chaque arrêt.\n- La position est connue pour environ 7 passages de bus sur 10 : un arrêt relevé, un repère du même nom ou le centre du quartier, c''est précisé. Sinon, la case reste vide.\n- Très peu d''horaires : le tramway (septembre 2023) et le bus de l''aéroport.\n\nSources : positions © contributeurs OpenStreetMap (ODbL) ; lignes d''après Wikipédia (CC BY-SA 4.0) et la presse ; horaires du tramway d''après Algérie360.',
      'en', E'Buses, tram, cable car and trains in and around Oran: 212 stops and stations placed on the map, and 66 routes, 62 of them bus routes.\n\nThree files: the stops (map), the routes stop by stop, and the list of routes with their terminuses.\n\nGood to know:\n- Unofficial and incomplete list: a route may have changed. Check before you travel.\n- All 32 tram stations are included. For buses, the routes give the districts and landmarks along the way, not every stop.\n- The position is known for about 7 bus calls in 10: a mapped stop, a landmark with the same name or the centre of the district, as stated. Otherwise it is left empty.\n- Very few timetables: the tram (September 2023) and the airport bus.\n\nSources: positions © OpenStreetMap contributors (ODbL); routes from Wikipedia (CC BY-SA 4.0) and the press; tram hours from Algérie360.',
      'ar', E'الحافلات والترامواي والتلفريك والقطارات في وهران وضواحيها: 212 موقفًا ومحطة على الخريطة، و66 خطًا، منها 62 خط حافلات.\n\nثلاثة ملفات: المواقف (خريطة)، والمسارات محطةً بمحطة، وقائمة الخطوط مع نهاياتها.\n\nللعلم:\n- قائمة غير رسمية وغير كاملة: قد يكون خط ما قد تغيّر. يُرجى التحقق قبل التنقل.\n- محطات الترامواي الـ32 كلها موجودة. أما الحافلات، فالمسارات تذكر الأحياء والمعالم التي تمرّ بها، لا كل موقف.\n- الموقع معروف لنحو 7 من كل 10 مرّات توقف للحافلات: موقف مسجَّل، أو معلم يحمل الاسم نفسه، أو وسط الحي، وهذا مبيَّن. وإلا تبقى الخانة فارغة.\n- المواقيت قليلة جدًا: الترامواي (سبتمبر 2023) وحافلة المطار.\n\nالمصادر: المواقع © المساهمون في OpenStreetMap (ODbL)؛ الخطوط من ويكيبيديا (CC BY-SA 4.0) والصحافة؛ مواقيت الترامواي من Algérie360.'
    ),
    categorie_slug = 'transport',
    licence_code = 'ODbL-1.0',
    source_nom = 'OpenStreetMap',
    source_url = 'https://www.openstreetmap.org/copyright',
    mots_cles = array['transport', 'bus', 'tramway', 'téléphérique', 'train', 'Oran', 'وهران', 'حافلات', 'ETO', 'SETRAM', 'transport en commun', 'arrêts de bus', 'lignes de bus'],
    periode_debut = '2023-09-01',
    periode_fin = '2026-12-31'
where titre ->> 'fr' like 'Réseau de transport urbain et interurbain d_Oran%'
  and type = 'nouvelle_donnee'
  and statut in ('en_attente', 'modifications_demandees', 'acceptee');

-- Vérification : la proposition avec son nouveau titre.
select id, statut, titre ->> 'fr' as titre, licence_code from public.soumissions where titre ->> 'fr' = 'Arrêts et lignes de transport d''Oran';

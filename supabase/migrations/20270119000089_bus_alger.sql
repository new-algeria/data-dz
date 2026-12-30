-- =====================================================================
-- Arrêts et lignes de bus d'Alger : textes de la proposition
-- =====================================================================
-- Proposition « Arret de Bus » du 30 décembre 2026. Les fichiers ont été refaits : noms corrigés, positions
-- contrôlées avec les arrêts voisins, lignes en double retirées. Les 356 lignes entre villes ne sont pas reprises :
-- elles viennent du site de la SOGRAL, sans licence ouverte (même choix que `gares-routieres`, migration 20261204000043).
-- Textes en trois langues, tant que la proposition n'est pas publiée. Son statut ne change pas : accepter et mettre
-- en ligne restent des décisions de l'équipe. Relançable sans erreur.

update public.soumissions
set titre = '{"fr": "Arrêts et lignes de bus d''Alger", "en": "Bus stops and routes in Algiers", "ar": "محطات وخطوط الحافلات في الجزائر العاصمة"}'::jsonb,
    description = jsonb_build_object(
      'fr', E'214 lignes de bus d''Alger et de ses environs, et 374 arrêts placés sur la carte. Pour chaque arrêt : les lignes qui y passent et le métro, le tramway ou le train à moins de 250 m.\n\nTrois fichiers : les arrêts (carte), les trajets arrêt par arrêt, et la liste des lignes avec leurs terminus et leurs horaires.\n\nÀ savoir :\n- Liste non officielle et incomplète : les arrêts sont connus pour 122 lignes sur 214, et la position d''environ un passage sur deux.\n- Beaucoup de trajets et d''horaires datent de 2017 à 2020 : l''année est indiquée pour chaque ligne quand elle est connue. À vérifier avant de se déplacer.\n- Certaines positions sont celles d''un arrêt ou d''une gare du même nom : c''est précisé.\n\nSources : positions © contributeurs OpenStreetMap (ODbL) ; lignes et horaires d''après l''ETUSA, Wikipédia (CC BY-SA 4.0), la Radio Algérienne et Algérie360.',
      'en', E'214 bus routes in and around Algiers, and 374 stops placed on the map. For each stop: the routes that serve it and any metro, tram or train within 250 m.\n\nThree files: the stops (map), the routes stop by stop, and the list of routes with their terminuses and timetables.\n\nGood to know:\n- Unofficial and incomplete list: stops are known for 122 of the 214 routes, and the position of about one call in two.\n- Many routes and timetables date from 2017 to 2020: the year is given for each route when known. Check before you travel.\n- Some positions are those of a stop or station with the same name: this is stated.\n\nSources: positions © OpenStreetMap contributors (ODbL); routes and timetables from ETUSA, Wikipedia (CC BY-SA 4.0), Radio Algérienne and Algérie360.',
      'ar', E'214 خط حافلات في الجزائر العاصمة وضواحيها، و374 محطة موضوعة على الخريطة. لكل محطة: الخطوط التي تمرّ بها، والمترو أو الترامواي أو القطار على بعد أقل من 250 مترًا.\n\nثلاثة ملفات: المحطات (خريطة)، والمسارات محطةً بمحطة، وقائمة الخطوط مع نهاياتها ومواقيتها.\n\nللعلم:\n- قائمة غير رسمية وغير كاملة: المحطات معروفة لـ122 خطًا من أصل 214، والموقع معروف لنحو نصف مرّات التوقف.\n- كثير من المسارات والمواقيت يعود إلى الفترة 2017-2020: السنة مذكورة لكل خط عندما تكون معروفة. يُرجى التحقق قبل التنقل.\n- بعض المواقع هي مواقع محطة تحمل الاسم نفسه: وهذا مبيَّن.\n\nالمصادر: المواقع © المساهمون في OpenStreetMap (ODbL)؛ الخطوط والمواقيت من ETUSA وويكيبيديا (CC BY-SA 4.0) والإذاعة الجزائرية وAlgérie360.'
    ),
    categorie_slug = 'transport',
    licence_code = 'ODbL-1.0',
    source_nom = 'OpenStreetMap',
    source_url = 'https://www.openstreetmap.org/copyright',
    mots_cles = array['bus', 'arrêts de bus', 'bus stops', 'حافلات', 'ETUSA', 'Alger', 'Algiers', 'transport en commun', 'lignes de bus', 'horaires'],
    periode_debut = '2017-01-01',
    periode_fin = '2026-12-30'
where id = '9fd5c3d6-0c0b-4156-87fd-b1838239879d'
  and type = 'nouvelle_donnee'
  and statut in ('en_attente', 'modifications_demandees', 'acceptee');

-- Vérification : la proposition avec son nouveau titre.
select id, statut, titre ->> 'fr' as titre, licence_code from public.soumissions where id = '9fd5c3d6-0c0b-4156-87fd-b1838239879d';

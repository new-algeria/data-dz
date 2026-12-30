-- =====================================================================
-- Médicaments d'Algérie : source officielle et textes de la proposition
-- =====================================================================
-- Proposition « Algerian Medicines Catalog… » du 30 décembre 2026. Le fichier a été refait à partir de la
-- nomenclature officielle du ministère de l'Industrie pharmaceutique (30 juin 2026) ; les prix publics, calculés ou
-- impossibles à vérifier, sont retirés, seuls restent les tarifs de référence.
-- 1. La source « Ministère de l'Industrie pharmaceutique », à choisir au moment de la mise en ligne.
-- 2. Les textes de la proposition, en trois langues, tant qu'elle n'est pas publiée. Son statut ne change pas :
--    accepter et mettre en ligne restent des décisions de l'équipe.
-- Relançable sans erreur.

insert into public.sources (slug, nom, url, type, description)
values (
  'miph',
  'Ministère de l''Industrie pharmaceutique',
  'https://www.miph.gov.dz/fr/nomenclature-nationale-des-produits-pharmaceutiques/',
  'officielle',
  'Nomenclature nationale des produits pharmaceutiques à usage de la médecine humaine : produits enregistrés, non renouvelés et retirés.'
)
on conflict (slug) do nothing;

update public.soumissions
set titre = '{"fr": "Médicaments d''Algérie", "en": "Medicines in Algeria", "ar": "الأدوية في الجزائر"}'::jsonb,
    description = jsonb_build_object(
      'fr', E'Les 9 511 médicaments de la nomenclature officielle algérienne : nom, molécule, dosage, forme, laboratoire, pays et statut. 5 380 sont enregistrés, les autres sont retirés du marché ou non renouvelés.\n\nPour les médicaments enregistrés, le fichier indique aussi, quand l''information existe, s''ils sont remboursables et leur tarif de référence.\n\nÀ savoir :\n- La liste vient de la nomenclature du ministère de l''Industrie pharmaceutique au 30 juin 2026.\n- Le tarif de référence sert de base au remboursement par la sécurité sociale : ce n''est pas le prix payé en pharmacie.\n- Les tarifs et le remboursement ont été relevés en décembre 2026, puis contrôlés avec les Journaux officiels n° 17 de 2023, n° 6 et n° 62 de 2024. La colonne origine_tarif dit d''où vient chaque tarif. Une case vide veut dire « non connu ».\n- Un médicament enregistré n''est pas forcément disponible en pharmacie.\n- Ce fichier ne remplace pas l''avis d''un médecin ou d''un pharmacien.',
      'en', E'The 9,511 medicines in Algeria''s official nomenclature: name, active ingredient, strength, form, laboratory, country and status. 5,380 are registered; the others have been withdrawn or not renewed.\n\nFor registered medicines, the file also says, when known, whether they are reimbursable and gives their reference tariff.\n\nGood to know:\n- The list comes from the Ministry of Pharmaceutical Industry''s nomenclature as of 30 June 2026.\n- The reference tariff is the basis for social security reimbursement: it is not the price paid at the pharmacy.\n- Tariffs and reimbursement status were collected in December 2026, then checked against Official Journals no. 17 of 2023, no. 6 and no. 62 of 2024. The origine_tarif column says where each tariff comes from. An empty cell means "not known".\n- A registered medicine is not necessarily available in pharmacies.\n- This file does not replace advice from a doctor or pharmacist.',
      'ar', E'9511 دواءً من المدوّنة الرسمية الجزائرية: الاسم والمادة الفعّالة والتركيز والشكل والمخبر والبلد والوضعية. منها 5380 دواءً مسجّلًا، والبقية سُحبت من السوق أو لم يُجدَّد تسجيلها.\n\nبالنسبة للأدوية المسجّلة، يبيّن الملف أيضًا، عند توفّر المعلومة، هل يُعوَّض الدواء وتعريفته المرجعية.\n\nللعلم:\n- القائمة مأخوذة من مدوّنة وزارة الصناعة الصيدلانية إلى غاية 30 جوان 2026.\n- التعريفة المرجعية هي أساس التعويض من الضمان الاجتماعي، وليست السعر المدفوع في الصيدلية.\n- جُمعت التعريفات ومعلومات التعويض في ديسمبر 2026، ثم رُوجعت بالجرائد الرسمية رقم 17 لسنة 2023 ورقم 6 ورقم 62 لسنة 2024. يبيّن العمود origine_tarif مصدر كل تعريفة. الخانة الفارغة تعني «غير معروف».\n- الدواء المسجّل ليس متوفرًا بالضرورة في الصيدليات.\n- هذا الملف لا يعوّض رأي الطبيب أو الصيدلي.'
    ),
    categorie_slug = 'sante',
    licence_code = 'donnees-publiques',
    source_nom = 'Ministère de l''Industrie pharmaceutique',
    source_url = 'https://www.miph.gov.dz/fr/nomenclature-nationale-des-produits-pharmaceutiques/',
    mots_cles = array['médicaments', 'medicines', 'أدوية', 'nomenclature', 'DCI', 'génériques', 'laboratoires', 'remboursement', 'CNAS', 'Chifa', 'tarif de référence', 'pharmacie'],
    periode_debut = null,
    periode_fin = '2026-06-30'
where id = '50bd1c19-9500-4be5-b521-8de938a9053e'
  and type = 'nouvelle_donnee'
  and statut in ('en_attente', 'modifications_demandees', 'acceptee');

-- Vérification : la source, puis la proposition avec son nouveau titre.
select slug, nom, type from public.sources where slug = 'miph';
select id, statut, titre ->> 'fr' as titre, licence_code from public.soumissions where id = '50bd1c19-9500-4be5-b521-8de938a9053e';

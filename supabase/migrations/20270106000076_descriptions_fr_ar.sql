-- =====================================================================
-- Descriptions en français et en arabe des données GeoAlgeria
-- =====================================================================
-- 27 données (synchronisées chaque semaine depuis GeoAlgeria, plus `bureaux-de-poste`) n'avaient qu'une
-- description en anglais, très technique (« … JSON, CSV, GeoJSON, TypeScript. ») : la fiche française ou arabe
-- affichait ce texte anglais. On ajoute un résumé simple dans les deux langues (et en anglais pour
-- `bureaux-de-poste`, qui n'en avait aucun), sans toucher à une traduction déjà présente.
--
-- La synchro GeoAlgeria réécrit `description` avec l'anglais seul : le trigger `garder_traductions_description`
-- garde une langue que la nouvelle valeur n'apporte pas (absente ou vide). Une traduction se remplace donc en
-- l'écrivant, mais ne s'efface plus en la laissant vide ; elle peut vieillir si l'anglais change (à relire alors).
-- Relançable sans erreur.

-- Pas de « Mis à jour il y a quelques minutes » trompeur : seules les descriptions changent.
alter table public.datasets disable trigger maj_horodatage_datasets;

update public.datasets d
set description = coalesce(d.description, '{}'::jsonb)
  || case when coalesce(btrim(d.description ->> 'fr'), '') = '' then jsonb_build_object('fr', v.fr) else '{}'::jsonb end
  || case when coalesce(btrim(d.description ->> 'ar'), '') = '' then jsonb_build_object('ar', v.ar) else '{}'::jsonb end
  || case when v.en is not null and coalesce(btrim(d.description ->> 'en'), '') = '' then jsonb_build_object('en', v.en) else '{}'::jsonb end
from (values
  ('aviation',
   'Les aéroports civils d''Algérie avec leur nom officiel, leurs codes OACI et IATA, leur adresse, leur téléphone et leur position sur la carte. Données de l''ANAC et d''OurAirports, rattachées à chaque wilaya.',
   'المطارات المدنية في الجزائر مع اسمها الرسمي ورمزيها OACI وIATA وعنوانها وهاتفها وموقعها على الخريطة. بيانات الوكالة الوطنية للطيران المدني وموقع OurAirports، مرتبطة بكل ولاية.',
   null),
  ('emploi',
   'Les agences de l''ANEM dans tout le pays : agences de wilaya (AWEM) et agences locales (ALEM), avec leur adresse, leur téléphone, les communes desservies et leur position sur la carte. Pratique pour trouver l''agence la plus proche.',
   'وكالات الوكالة الوطنية للتشغيل في كامل التراب الوطني: الوكالات الولائية (AWEM) والوكالات المحلية (ALEM)، مع العنوان والهاتف والبلديات التي تغطيها والموقع على الخريطة. مفيدة لإيجاد أقرب وكالة.',
   null),
  ('banques',
   'Les banques et établissements financiers agréés par la Banque d''Algérie, avec leur code banque (RIB), leur code SWIFT, leur siège et leur actionnariat, ainsi que leurs agences sur la carte. Noms en français et en arabe.',
   'البنوك والمؤسسات المالية المعتمدة من بنك الجزائر، مع رمز البنك (RIB) ورمز SWIFT والمقر والمساهمين، إضافة إلى وكالاتها على الخريطة. الأسماء بالفرنسية والعربية.',
   null),
  ('djezzy',
   'Les boutiques Djezzy en Algérie, avec leur type, leur adresse, leurs horaires d''ouverture et leur position sur la carte. Données du site de l''opérateur, rattachées à chaque commune et wilaya.',
   'متاجر جيزي في الجزائر، مع نوعها وعنوانها وأوقات عملها وموقعها على الخريطة. بيانات من موقع المتعامل، مرتبطة بكل بلدية وولاية.',
   null),
  ('ooredoo',
   'Les boutiques Ooredoo en Algérie (Espaces Ooredoo, City Shops et Espaces Services), avec leur position sur la carte, leur commune et leur wilaya. Données de l''outil de recherche public de l''opérateur.',
   'متاجر أوريدو في الجزائر (فضاءات أوريدو ومتاجر المدينة وفضاءات الخدمات)، مع موقعها على الخريطة وبلديتها وولايتها. بيانات من أداة البحث العمومية للمتعامل.',
   null),
  ('bureaux-de-poste',
   'Les bureaux de poste d''Algérie relevés sur OpenStreetMap, avec leur position sur la carte. Chiffres estimés : un bureau absent d''OpenStreetMap n''y figure pas.',
   'مكاتب البريد في الجزائر كما تظهر في OpenStreetMap، مع موقعها على الخريطة. أرقام تقديرية: المكتب غير المسجل في OpenStreetMap لا يظهر هنا.',
   'Algeria''s post offices mapped on OpenStreetMap, with their location on the map. Estimated figures: an office missing from OpenStreetMap is not included.'),
  ('poste',
   'Les bureaux de poste et les distributeurs automatiques (GAB) d''Algérie Poste, avec leur code postal, leur nom en français et en arabe et leur position. Données d''Algérie Poste (Baridimap).',
   'مكاتب البريد والصرافات الآلية لبريد الجزائر، مع الرمز البريدي والاسم بالفرنسية والعربية والموقع. بيانات بريد الجزائر (Baridimap).',
   null),
  ('cliniques',
   'Les polycliniques, salles de soins, centres de santé, maternités et cliniques privées relevés sur OpenStreetMap, classés par type. Avec leur nom en français et en arabe, leur secteur (public ou privé), leur commune et leur wilaya.',
   'العيادات متعددة الخدمات وقاعات العلاج والمراكز الصحية ومصالح الولادة والعيادات الخاصة المسجلة في OpenStreetMap، مصنفة حسب النوع. مع الاسم بالفرنسية والعربية والقطاع (عام أو خاص) والبلدية والولاية.',
   null),
  ('divisions-administratives',
   'Les 69 wilayas, les daïras et les 1 541 communes d''Algérie, avec leur nom en français et en arabe, leur code postal, leurs contours et leur position. La base de toutes les cartes par wilaya et par commune du site.',
   'الولايات الـ69 والدوائر والبلديات الـ1541 في الجزائر، مع الاسم بالفرنسية والعربية والرمز البريدي والحدود والموقع. أساس كل خرائط الموقع حسب الولاية والبلدية.',
   null),
  ('ecoles',
   'Les écoles d''Algérie relevées sur OpenStreetMap, classées par cycle : préscolaire, primaire, moyen et secondaire. Avec leur nom en français et en arabe, leur commune, leur wilaya et leur position sur la carte.',
   'مدارس الجزائر المسجلة في OpenStreetMap، مصنفة حسب الطور: التحضيري والابتدائي والمتوسط والثانوي. مع الاسم بالفرنسية والعربية والبلدية والولاية والموقع على الخريطة.',
   null),
  ('enseignement-superieur',
   'Les universités, grandes écoles, écoles normales supérieures, centres universitaires et établissements privés agréés, d''après le ministère de l''Enseignement supérieur. Avec leur type, leur tutelle, leur wilaya et leur position sur la carte.',
   'الجامعات والمدارس العليا والمدارس العليا للأساتذة والمراكز الجامعية والمؤسسات الخاصة المعتمدة، حسب وزارة التعليم العالي والبحث العلمي. مع النوع والوزارة الوصية والولاية والموقع على الخريطة.',
   null),
  ('formation-professionnelle',
   'Les établissements de formation professionnelle des 69 wilayas : CFPA, INSFP, IFEP et centres privés agréés, avec leur type, leur capacité, l''internat, leurs contacts et leur position. Données du ministère de la Formation professionnelle (takwin.dz).',
   'مؤسسات التكوين المهني في الولايات الـ69: مراكز التكوين المهني والمعاهد الوطنية المتخصصة ومعاهد التكوين والتعليم المهنيين والمراكز الخاصة المعتمدة، مع النوع وطاقة الاستيعاب والإيواء ووسائل الاتصال والموقع. بيانات وزارة التكوين والتعليم المهنيين (takwin.dz).',
   null),
  ('jeunesse',
   'Les maisons de jeunes, complexes sportifs de proximité, auberges de jeunes et centres culturels ou scientifiques pour les jeunes, avec leur adresse, leur capacité, leur état de fonctionnement et l''accès aux personnes à mobilité réduite. Rattachés à chaque commune et wilaya, avec leur position sur la carte.',
   'دور الشباب والمركبات الرياضية الجوارية وبيوت الشباب والمراكز الثقافية والعلمية للشباب، مع العنوان وطاقة الاستيعاب وحالة التشغيل وإمكانية وصول ذوي الحركة المحدودة. مرتبطة بكل بلدية وولاية، مع موقعها على الخريطة.',
   null),
  ('sante',
   'Les établissements de santé publique d''Algérie : CHU, hôpitaux spécialisés (EHS), hôpitaux (EPH) et établissements de santé de proximité (EPSP), d''après le ministère de la Santé. Noms en français et en arabe, avec leur position sur la carte, leur commune et leur wilaya.',
   'المؤسسات الصحية العمومية في الجزائر: المراكز الاستشفائية الجامعية والمؤسسات الاستشفائية المتخصصة والمؤسسات العمومية الاستشفائية والمؤسسات العمومية للصحة الجوارية، حسب وزارة الصحة. الأسماء بالفرنسية والعربية، مع الموقع على الخريطة والبلدية والولاية.',
   null),
  ('ferroviaire',
   'Les gares et arrêts de train, de tramway, de métro et de téléphérique d''Algérie, avec leur exploitant (SNTF, SETRAM, SEMA…), leur ligne, leur commune et leur wilaya. Noms en français et en arabe, d''après Wikidata et OpenStreetMap.',
   'محطات ومواقف القطار والترامواي والميترو والمصاعد الهوائية في الجزائر، مع المستغل (SNTF وSETRAM وSEMA…) والخط والبلدية والولاية. الأسماء بالفرنسية والعربية، حسب Wikidata وOpenStreetMap.',
   null),
  ('gares-routieres',
   'Les gares routières de la SOGRAL, avec leur nom officiel, leur adresse, leur surface et leur position, rattachées à chaque commune et wilaya. Données de la SOGRAL.',
   'المحطات البرية التابعة لشركة سوقرال، مع الاسم الرسمي والعنوان والمساحة والموقع، مرتبطة بكل بلدية وولاية. بيانات سوقرال.',
   null),
  ('industrie-pharmaceutique',
   'Les fabricants agréés de médicaments et de dispositifs médicaux, d''après le registre du ministère de l''Industrie pharmaceutique. Classés par nature, avec leur nom en français et en arabe, leur commune et leur position sur la carte.',
   'المصنعون المعتمدون للأدوية والمستلزمات الطبية، حسب سجل وزارة الصناعة الصيدلانية. مصنفون حسب طبيعة النشاط، مع الاسم بالفرنسية والعربية والبلدية والموقع على الخريطة.',
   null),
  ('sports',
   'Les stades, piscines, terrains, pistes, salles et autres infrastructures sportives d''Algérie, avec leur type, leur capacité et leur état de fonctionnement. Données du SIG du ministère de la Jeunesse et des Sports, avec la position de chaque infrastructure.',
   'الملاعب والمسابح والميادين والمضامير والقاعات وغيرها من المنشآت الرياضية في الجزائر، مع النوع وطاقة الاستيعاب وحالة التشغيل. بيانات نظام المعلومات الجغرافية لوزارة الشباب والرياضة، مع موقع كل منشأة.',
   null),
  ('agriculture',
   'Les institutions du secteur agricole : directions des services agricoles (DSA), conservations des forêts, instituts techniques et de recherche, centres de formation, chambres d''agriculture et offices publics. D''après le ministère de l''Agriculture, avec leur position sur la carte.',
   'مؤسسات القطاع الفلاحي: مديريات المصالح الفلاحية ومحافظات الغابات والمعاهد التقنية والبحثية ومراكز التكوين وغرف الفلاحة والدواوين العمومية. حسب وزارة الفلاحة، مع موقعها على الخريطة.',
   null),
  ('mosquees',
   'Les mosquées d''Algérie d''après Wikidata et OpenStreetMap, avec leur nom en français et en arabe, leur commune, leur wilaya et leur position sur la carte. Chiffres estimés : une mosquée absente de ces bases n''y figure pas.',
   'مساجد الجزائر حسب Wikidata وOpenStreetMap، مع الاسم بالفرنسية والعربية والبلدية والولاية والموقع على الخريطة. أرقام تقديرية: المسجد غير المسجل في هاتين القاعدتين لا يظهر هنا.',
   null),
  ('culture',
   'Les sites du patrimoine protégé, musées, théâtres, bibliothèques, maisons et palais de la culture, cinémas et écoles d''art, d''après le portail du patrimoine culturel du ministère de la Culture. Noms en français et en arabe, avec leur position sur la carte.',
   'المواقع التراثية المحمية والمتاحف والمسارح والمكتبات ودور وقصور الثقافة وقاعات السينما ومدارس الفنون، حسب بوابة التراث الثقافي لوزارة الثقافة. الأسماء بالفرنسية والعربية، مع موقعها على الخريطة.',
   null),
  ('pharmacies',
   'Les pharmacies d''Algérie relevées sur OpenStreetMap, avec leur position sur la carte, leur commune et leur wilaya. Quand ils sont renseignés : nom en français et en arabe, téléphone et horaires d''ouverture.',
   'صيدليات الجزائر المسجلة في OpenStreetMap، مع موقعها على الخريطة وبلديتها وولايتها. وعند توفرها: الاسم بالفرنسية والعربية والهاتف وأوقات العمل.',
   null),
  ('telecom',
   'Les points de couverture 5G relevés sur les cartes des opérateurs Djezzy, Mobilis et Ooredoo, avec leur position. Pour voir où la 5G est annoncée en Algérie.',
   'نقاط تغطية الجيل الخامس كما تظهر في خرائط المتعاملين جيزي وموبيليس وأوريدو، مع موقعها. لمعرفة أين يُعلن عن تغطية الجيل الخامس في الجزائر.',
   null),
  ('mobilis',
   'Le réseau commercial de Mobilis : ses agences, avec leur nom en français et en arabe et leur position sur la carte, et ses points de vente agréés, commune par commune. Données du site de l''opérateur.',
   'الشبكة التجارية لموبيليس: وكالاتها مع اسمها بالفرنسية والعربية وموقعها على الخريطة، ونقاط البيع المعتمدة بلدية ببلدية. بيانات من موقع المتعامل.',
   null),
  ('livraison',
   'Les points relais (stop desk) des sociétés de livraison du e-commerce en Algérie (Yalidine, Guepex, Noest, Maystro…), avec leur position sur la carte. Ainsi que la liste des transporteurs et les wilayas desservies par chacun.',
   'نقاط الاستلام (stop desk) لشركات توصيل التجارة الإلكترونية في الجزائر (Yalidine وGuepex وNoest وMaystro…)، مع موقعها على الخريطة. إضافة إلى قائمة شركات التوصيل والولايات التي يغطيها كل منها.',
   null),
  ('tourisme',
   'Hôtels, sites touristiques, sites historiques, sources thermales et aires protégées dans les 69 wilayas, avec leur position sur la carte. De quoi préparer une sortie ou étudier l''offre touristique d''une wilaya.',
   'الفنادق والمواقع السياحية والمواقع التاريخية والحمامات المعدنية والمناطق المحمية في الولايات الـ69، مع موقعها على الخريطة. لتحضير رحلة أو دراسة العرض السياحي في ولاية ما.',
   null),
  ('protection-civile',
   'Les unités de la Protection civile (secours et lutte contre les incendies) dans tout le pays, d''après les données de la DGPC : nom en arabe, adresse, téléphone, type d''unité et position. Rattachées aux 69 wilayas.',
   'وحدات الحماية المدنية (الإسعاف ومكافحة الحرائق) في كامل التراب الوطني، حسب بيانات المديرية العامة للحماية المدنية: الاسم بالعربية والعنوان والهاتف ونوع الوحدة والموقع. مرتبطة بالولايات الـ69.',
   null)
) as v (slug, fr, ar, en)
where d.slug = v.slug
  and (coalesce(btrim(d.description ->> 'fr'), '') = '' or coalesce(btrim(d.description ->> 'ar'), '') = ''
       or (v.en is not null and coalesce(btrim(d.description ->> 'en'), '') = ''));

alter table public.datasets enable trigger maj_horodatage_datasets;

create or replace function public.garder_traductions_description()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if jsonb_typeof(new.description) = 'object' and jsonb_typeof(old.description) = 'object' then
    new.description :=
      coalesce((select jsonb_object_agg(e.cle, e.valeur) from jsonb_each(old.description) as e (cle, valeur)
                where jsonb_typeof(e.valeur) = 'string' and btrim(e.valeur #>> '{}') <> ''), '{}'::jsonb)
      || coalesce((select jsonb_object_agg(e.cle, e.valeur) from jsonb_each(new.description) as e (cle, valeur)
                   where jsonb_typeof(e.valeur) = 'string' and btrim(e.valeur #>> '{}') <> ''), '{}'::jsonb);
  end if;
  return new;
end;
$$;

drop trigger if exists garder_traductions_description on public.datasets;
create trigger garder_traductions_description
  before update of description on public.datasets
  for each row execute function public.garder_traductions_description();

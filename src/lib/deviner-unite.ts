/**
 * Unité du grand chiffre (cartes du catalogue, en-tête de la fiche) : « 586 plages », « 2 170 stations ».
 * 1. Table par identifiant pour les données connues (fr / en / ar), écrite à la main d'après le contenu réel.
 * 2. Sinon, unité devinée à partir du titre dans la langue affichée. Repli : « éléments » / « elements » / « عناصر ».
 *
 * Fichier identique dans data-dz et data-dz-api (image d'aperçu des fiches) : les deux changent ensemble.
 */

export type LangueUnite = "fr" | "en" | "ar";

type Unites = Record<LangueUnite, string>;

const REPLI: Unites = { fr: "éléments", en: "elements", ar: "عناصر" };

/** Ce que compte chaque ligne des données du catalogue (identifiant → unité). */
export const UNITES_PAR_SLUG: Record<string, Unites> = {
  mosquees: { fr: "mosquées", en: "mosques", ar: "مساجد" },
  "terrains-de-football": { fr: "terrains", en: "pitches", ar: "ملاعب" },
  dams: { fr: "barrages", en: "dams", ar: "سدود" },
  "gas-stations": { fr: "stations", en: "stations", ar: "محطات" },
  plages: { fr: "plages", en: "beaches", ar: "شواطئ" },
  // Données OpenStreetMap créées par la synchronisation (scripts/osm de l'API).
  "town-halls": { fr: "mairies", en: "town halls", ar: "بلديات" },
  "police-stations": { fr: "commissariats", en: "stations", ar: "مراكز" },
  courthouses: { fr: "tribunaux", en: "courthouses", ar: "محاكم" },
  "government-offices": { fr: "administrations", en: "offices", ar: "إدارات" },
  "medical-practices": { fr: "cabinets", en: "practices", ar: "عيادات" },
  kindergartens: { fr: "crèches", en: "kindergartens", ar: "حضانات" },
  "markets-supermarkets": { fr: "marchés", en: "markets", ar: "أسواق" },
  parks: { fr: "parcs", en: "parks", ar: "حدائق" },
  "water-towers": { fr: "châteaux d'eau", en: "water towers", ar: "خزانات" },
  "power-plants": { fr: "centrales", en: "power plants", ar: "محطات" },
  "ports-marinas": { fr: "ports", en: "ports", ar: "موانئ" },
  bibliotheques: { fr: "bibliothèques", en: "libraries", ar: "مكتبات" },
  "desalination-plants": { fr: "stations", en: "plants", ar: "محطات" },
  buses: { fr: "lignes", en: "lines", ar: "خطوط" },
  tourisme: { fr: "lieux", en: "places", ar: "مواقع" },
  sante: { fr: "établissements", en: "facilities", ar: "مؤسسات" },
  poste: { fr: "bureaux et GAB", en: "offices and ATMs", ar: "مكاتب وصرافات" },
  pharmacies: { fr: "pharmacies", en: "pharmacies", ar: "صيدليات" },
  ooredoo: { fr: "boutiques", en: "stores", ar: "متاجر" },
  "formation-professionnelle": { fr: "établissements", en: "institutions", ar: "مؤسسات" },
  ferroviaire: { fr: "gares", en: "stations", ar: "محطات" },
  "enseignement-superieur": { fr: "établissements", en: "institutions", ar: "مؤسسات" },
  ecoles: { fr: "écoles", en: "schools", ar: "مدارس" },
  culture: { fr: "sites", en: "sites", ar: "مواقع" },
  cliniques: { fr: "structures de soins", en: "care facilities", ar: "مرافق صحية" },
  banques: { fr: "établissements", en: "institutions", ar: "مؤسسات" },
  aviation: { fr: "aéroports", en: "airports", ar: "مطارات" },
  // 1 541 lignes : les communes (avec leur daïra et leur wilaya).
  "divisions-administratives": { fr: "communes", en: "municipalities", ar: "بلديات" },
  telecom: { fr: "points", en: "points", ar: "نقاط" },
  sports: { fr: "installations", en: "facilities", ar: "منشآت" },
  "protection-civile": { fr: "unités", en: "units", ar: "وحدات" },
  mobilis: { fr: "points de vente", en: "outlets", ar: "نقاط بيع" },
  livraison: { fr: "points relais", en: "stop-desks", ar: "نقاط استلام" },
  jeunesse: { fr: "établissements", en: "institutions", ar: "مؤسسات" },
  "medicaments-d-algerie": { fr: "médicaments", en: "medicines", ar: "دواء" },
  "arrets-et-lignes-de-bus-d-alger": { fr: "arrêts de bus", en: "bus stops", ar: "محطة حافلات" },
  "arrets-et-lignes-de-transport-d-oran": { fr: "arrêts et stations", en: "stops and stations", ar: "محطة وموقفًا" },
  "industrie-pharmaceutique": { fr: "fabricants", en: "manufacturers", ar: "مصانع" },
  "gares-routieres": { fr: "gares routières", en: "bus stations", ar: "محطات" },
  emploi: { fr: "agences", en: "agencies", ar: "وكالات" },
  djezzy: { fr: "boutiques", en: "stores", ar: "متاجر" },
  agriculture: { fr: "institutions", en: "institutions", ar: "مؤسسات" },
  "seismes-algerie": { fr: "séismes", en: "earthquakes", ar: "زلازل" },
  "electricite-algerie": { fr: "observations", en: "observations", ar: "رصدات" },
  "temperatures-wilayas": { fr: "synthèses annuelles", en: "yearly summaries", ar: "ملخصات سنوية" },
  "petrole-gaz-algerie": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "peche-aquaculture-algerie": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "indicateurs-developpement-algerie": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "production-agricole-algerie": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "commerce-exterieur-algerie": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "surface-batie-wilayas": { fr: "mesures par wilaya", en: "wilaya measurements", ar: "قياسات حسب الولاية" },
  "barrages-surface-eau": { fr: "barrages suivis", en: "dams tracked", ar: "سدود متابَعة" },
  "patrimoine-unesco-algerie": { fr: "inscriptions à l'UNESCO", en: "UNESCO inscriptions", ar: "عناصر مسجَّلة لدى اليونسكو" },
  "partenaires-algerie": { fr: "pays partenaires", en: "partner countries", ar: "بلدًا شريكًا" },
  "potentiel-solaire-wilayas": { fr: "wilayas couvertes", en: "wilayas covered", ar: "ولاية مغطاة" },
  "potentiel-eolien-wilayas": { fr: "wilayas couvertes", en: "wilayas covered", ar: "ولاية مغطاة" },
  "lumieres-nuit-wilayas": { fr: "mesures par wilaya", en: "wilaya measurements", ar: "قياسات حسب الولاية" },
  "vegetation-wilayas": { fr: "mesures par wilaya", en: "wilaya measurements", ar: "قياسات حسب الولاية" },
  "barrage-vert-algerie": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "recherche-scientifique-algerie": { fr: "publications scientifiques", en: "scientific publications", ar: "منشورًا علميًا" },
  "population-ages-algerie": { fr: "indicateurs", en: "indicators", ar: "مؤشرات" },
  "temperature-mer-algerie": { fr: "mesures par wilaya", en: "wilaya measurements", ar: "قياسات حسب الولاية" },
  "diaspora-algerienne": { fr: "émigrés algériens", en: "Algerian emigrants", ar: "مهاجر جزائري" },
  "medailles-olympiques-algerie": { fr: "médailles olympiques et paralympiques", en: "Olympic and Paralympic medals", ar: "ميدالية أولمبية وبارالمبية" },
  "forets-wilayas": { fr: "hectares de couvert arboré perdus depuis 2001", en: "hectares of tree cover lost since 2001", ar: "هكتار من الغطاء الشجري فُقد منذ 2001" },
  "occupation-sol-wilayas": { fr: "wilayas couvertes", en: "wilayas covered", ar: "ولاية مشمولة" },
  "neige-algerie": { fr: "hivers suivis", en: "winters tracked", ar: "شتاء مرصود" },
  "poussieres-wilayas": { fr: "wilayas couvertes", en: "wilayas covered", ar: "ولاية مشمولة" },
  "population-communes": { fr: "communes", en: "municipalities", ar: "بلدية" },
  "acces-soins-communes": { fr: "communes", en: "municipalities", ar: "بلدية" },
  "torcheres-gaz-algerie": { fr: "torchères détectées", en: "gas flares detected", ar: "شعلة مرصودة" },
  "emissions-gaz-effet-de-serre-algerie": { fr: "indicateurs", en: "indicators", ar: "مؤشرات" },
  "antennes-mobiles-algerie": { fr: "cellules mobiles", en: "mobile cells", ar: "خلية هاتف نقال" },
  "production-miniere-algerie": { fr: "indicateurs", en: "indicators", ar: "مؤشرات" },
  "casbah-alger-3d": { fr: "bâtiments de la Casbah", en: "buildings in the Casbah", ar: "مبنى في القصبة" },
  "batiments-3d": { fr: "bâtiments en 3D", en: "buildings in 3D", ar: "مبنى بالأبعاد الثلاثية" },
  "batiments-communes": { fr: "bâtiments", en: "buildings", ar: "مبنى" },
  "climat-futur-wilayas": { fr: "indicateurs", en: "indicators", ar: "مؤشرات" },
  "acces-villes-communes": { fr: "communes", en: "municipalities", ar: "بلدية" },
  "routes-algerie": { fr: "km de routes estimés", en: "km of roads (estimated)", ar: "كم من الطرق (تقديري)" },
  "relief-wilayas": { fr: "communes", en: "municipalities", ar: "بلدية" },
  "surfaces-brulees-algerie": { fr: "hectares brûlés depuis 2001", en: "hectares burned since 2001", ar: "هكتار محروق منذ 2001" },
  "sols-wilayas": { fr: "communes", en: "municipalities", ar: "بلدية" },
  "biodiversite-algerie": { fr: "observations", en: "observations", ar: "رصدات" },
  "transports-urbains-algerie": { fr: "lignes de métro, tram et téléphérique", en: "metro, tram and cable car lines", ar: "خط مترو وترامواي وتلفريك" },
  "alimentation-algerie": { fr: "aliments", en: "foods", ar: "مادة غذائية" },
  "education-algerie": { fr: "indicateurs", en: "indicators", ar: "مؤشرات" },
  "diplomes-superieur-algerie": { fr: "domaines d'études", en: "fields of study", ar: "مجالات دراسية" },
  "emploi-secteurs-algerie": { fr: "secteurs d'activité", en: "economic sectors", ar: "قطاع نشاط" },
  "salaires-algerie": { fr: "secteurs d'activité", en: "economic sectors", ar: "قطاع نشاط" },
  "horaires-priere-ramadan": { fr: "wilayas couvertes", en: "wilayas covered", ar: "ولاية مشمولة" },
  "reserves-eau-grace": { fr: "wilayas couvertes", en: "wilayas covered", ar: "ولاية مشمولة" },
  "satellites-algeriens": { fr: "satellites", en: "satellites", ar: "قمرًا صناعيًا" },
  "passeport-algerien": { fr: "destinations", en: "destinations", ar: "وجهة" },
  "activite-ports-algerie": { fr: "ports suivis", en: "ports tracked", ar: "موانئ متابَعة" },
  "cinema-algerien": { fr: "films", en: "films", ar: "فيلمًا" },
  "cimetieres-d-algerie": { fr: "cimetières", en: "cemeteries", ar: "مقبرة" },
  "ambassades-et-consulats-d-algerie-dans-le-monde": { fr: "ambassades et consulats", en: "embassies and consulates", ar: "سفارة وقنصلية" },
  "cites-de-logements": { fr: "cités de logements", en: "housing estates", ar: "حي سكني" },
  "noms-de-rues": { fr: "noms de rues", en: "street names", ar: "اسم شارع" },
  "animaux-algerie": { fr: "animaux", en: "animals", ar: "حيوانًا" },
  "darija-algerienne": { fr: "textes", en: "texts", ar: "نص" },
  "faune-algerie": { fr: "espèces", en: "species", ar: "أنواع" },
  "pollution-atmospherique-algerie": { fr: "mesures", en: "measurements", ar: "قياسات" },
  "activites-eligibles-au-statut-d-auto-entrepreneur-anae-2026-1-564-activites": { fr: "activités", en: "activities", ar: "نشاطًا" },
  "nomenclature-cnrc-2026-2-136-codes-d-activite-economique-en-algerie": { fr: "codes d'activité", en: "activity codes", ar: "رمز نشاط" },
  "index-du-journal-officiel-algerien-5-288-numeros-1962-a-2026": { fr: "numéros", en: "issues", ar: "عددًا" },
  "inventaire-des-referentiels-nationaux-de-donnees-en-algerie": { fr: "référentiels", en: "registries", ar: "مرجعية" },
  "prix-alimentaires-wilayas": { fr: "prix relevés", en: "prices recorded", ar: "سعرًا مسجّلًا" },
  "population-wilayas": { fr: "estimations par wilaya", en: "estimates by wilaya", ar: "تقديرًا حسب الولاية" },
  "algerie-fmi-previsions": { fr: "valeurs annuelles", en: "yearly values", ar: "قيم سنوية" },
  "equipe-algerie-foot-m": { fr: "matchs", en: "matches", ar: "مباراة" },
};

const ARABE = /[؀-ۿ]/;

/** Coupe le titre avant « : », « ( », « , », un tiret entre espaces ou « et » / « and » / « & ». */
const SEPARATEURS = /\s*[:(,،–—]|\s-\s|\s(?:et|and|&)\s/i;

/** Mentions du pays, retirées avant de deviner (« Mosquées d'Algérie », « Algeria mosques », « Algerian … »). */
const PAYS = /\s+(?:d['’]Algérie|de l['’]Algérie|en Algérie|algérien(?:ne)?s?)\b|\b(?:Algeria|Algerian|Algeria's)\s+|\s+(?:in|of) Algeria\b/gi;

/** Articles du début, retirés (« Les plages » → « plages »). */
const ARTICLES = /^(?:les|des|the)\s+/i;

/** Mots trop vagues pour servir d'unité : « 69 divisions » ou « 1 200 données » ne disent rien de ce qu'on compte. */
const MOTS_VAGUES = new Set([
  "divisions",
  "données",
  "donnees",
  "data",
  "statistiques",
  "statistics",
  "chiffres",
  "figures",
  "indicateurs",
  "indicators",
  "informations",
  "résultats",
  "results",
  "listes",
  "lists",
  "limites",
  "contours",
  "boundaries",
  "economy",
  "économie",
]);

/** Partie du titre avant le premier séparateur (« Mairies (APC) » → « Mairies »). */
export function titreCourt(titre: string): string {
  return titre.split(SEPARATEURS)[0].replace(/\s+/g, " ").trim();
}

const pluriel = (mot: string) => /[sx]$/.test(mot) && !MOTS_VAGUES.has(mot);

export function devinerUnite(titre: string, langue: LangueUnite, slug?: string): string {
  const connue = slug ? UNITES_PAR_SLUG[slug] : undefined;
  if (connue) return connue[langue];

  const court = titreCourt(titre.replace(PAYS, " "));
  // Arabe : premier mot du titre court, sans l'article « ال » (« المكتبات » → « مكتبات »).
  if (langue === "ar" || ARABE.test(court)) {
    const mot = court.split(" ")[0] ?? "";
    return (mot.length > 4 ? mot.replace(/^ال/, "") : mot) || REPLI.ar;
  }

  const mots = court.replace(ARTICLES, "").toLocaleLowerCase(langue).split(" ").filter(Boolean);
  if (mots.length === 0) return REPLI[langue];
  // Mot composé : son premier élément (« stations-service » → « stations »).
  mots[0] = mots[0].split("-")[0];

  if (langue === "en") {
    // En anglais, le nom compté est à la fin (« fuel stations », « football pitches »).
    if (mots.length <= 3) return pluriel(mots[mots.length - 1]) ? mots.join(" ") : REPLI.en;
    return pluriel(mots[mots.length - 1]) ? mots[mots.length - 1] : REPLI.en;
  }
  // En français, il est au début (« écoles primaires », « établissements de formation professionnelle »).
  if (!pluriel(mots[0])) return REPLI[langue];
  return mots.length <= 3 ? mots.join(" ") : mots[0];
}

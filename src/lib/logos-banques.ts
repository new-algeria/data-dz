// Logos des banques sur la carte de `banques` : chaque agence porte le logo de sa banque, pour la reconnaître.
// Une agence sans banque reconnue garde un simple point : jamais un logo deviné au hasard.

import type { FeatureCollection, GeoJsonObject } from "geojson";

export interface Banque {
  /** Nom court affiché dans la popup (le fichier n'y met que le nom de l'agence). */
  nom: string;
  nomAr: string;
  /** Fichier de `public/logos/banques/`, ou null tant que le logo officiel n'est pas ajouté. */
  logo: string | null;
  wikidata?: string;
  /** Nom de la banque dans OpenStreetMap, sans accents ni majuscules. */
  motif?: RegExp;
}

/** Clés : `bank_id` du fichier GeoAlgeria, plus la Banque d'Algérie et Algérie Poste (OpenStreetMap). */
export const BANQUES: Record<string, Banque> = {
  badr: { nom: "BADR", nomAr: "بنك الفلاحة والتنمية الريفية", logo: "badr.png", wikidata: "Q2883031", motif: /\bbadr\b|agriculture et du dev|الفلاحة|بنك بدر/ },
  bna: { nom: "BNA", nomAr: "البنك الوطني الجزائري", logo: "bna.png", wikidata: "Q2883410", motif: /\bbna\b|banque nationale d.?algerie|البنك الوطني/ },
  cnep: { nom: "CNEP-Banque", nomAr: "الصندوق الوطني للتوفير والاحتياط", logo: "cnep.png", wikidata: "Q2931752", motif: /\bcnep\b|caisse nationale d.?epargne|التوفير/ },
  cpa: { nom: "CPA", nomAr: "القرض الشعبي الجزائري", logo: "cpa.png", wikidata: "Q3006243", motif: /\bcpa\b|credit populaire|القر[ضص] الشعبي/ },
  bea: { nom: "BEA", nomAr: "بنك الجزائر الخارجي", logo: "bea.png", wikidata: "Q86660761", motif: /\bbea\b|banque exterieure|(بنك|البنك).*الخارجي/ },
  bdl: { nom: "BDL", nomAr: "بنك التنمية المحلية", logo: "bdl.png", wikidata: "Q64410371", motif: /\bbdl\b|developpement local|التنمية المحلية/ },
  bnh: { nom: "BNH", nomAr: "البنك الوطني للإسكان", logo: null },
  agb: { nom: "AGB", nomAr: "بنك الخليج الجزائر", logo: "agb.png", motif: /\bagb\b|gulf bank|بنك الخليج/ },
  albaraka: { nom: "Al Baraka", nomAr: "بنك البركة", logo: "albaraka.png", motif: /al ?-?baraka bank|banque (al|el) ?baraka|^el baraka$|بنك البركة|^البركة$/ },
  alsalam: { nom: "Al Salam Bank", nomAr: "مصرف السلام", logo: "alsalam.png", motif: /al ?-?salam bank|(بنك|مصرف) السلام/ },
  trustbank: { nom: "Trust Bank Algeria", nomAr: "ترست بنك الجزائر", logo: "trustbank.png", motif: /trust bank/ },
  abc: { nom: "Bank ABC", nomAr: "بنك ABC", logo: "abc.png", motif: /\babc ban|bank abc|arab banking corp/ },
  arabbank: { nom: "Arab Bank", nomAr: "البنك العربي", logo: "arabbank.png", motif: /^arab bank/ },
  bnpparibas: { nom: "BNP Paribas El Djazaïr", nomAr: "بي إن بي باريبا الجزائر", logo: "bnpparibas.png", wikidata: "Q499707", motif: /\bbnp\b|باريبا/ },
  sga: { nom: "Société Générale Algérie", nomAr: "سوسيتيه جنرال الجزائر", logo: "sga.png", wikidata: "Q270363", motif: /societe generale|\bsga\b|سوسيتيه جنرال/ },
  natixis: { nom: "Natixis Algérie", nomAr: "ناتيكسيس الجزائر", logo: "natixis.png", motif: /natixis/ },
  fransabank: { nom: "Fransabank El Djazaïr", nomAr: "فرنسبنك الجزائر", logo: "fransabank.png", wikidata: "Q30645204", motif: /fransabank/ },
  hbtf: { nom: "Housing Bank Algeria", nomAr: "بنك الإسكان الجزائر", logo: "hbtf.png", motif: /housing bank/ },
  banquealgerie: { nom: "Banque d'Algérie", nomAr: "بنك الجزائر", logo: "banquealgerie.png", wikidata: "Q1774622", motif: /^banque d.?algerie\b|^بنك الجزائر$/ },
  poste: { nom: "Algérie Poste", nomAr: "بريد الجزائر", logo: "poste.png", wikidata: "Q2836029", motif: /algeri(e|a|an) post|\bccp\b|poste\.dz|بريد الجزائر/ },
};

// Accents latins et voyelles arabes retirés ; les lettres arabes comme « ئ » restent entières.
const normaliser = (texte: string) => texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").replace(/[\u064b-\u0652\u200b-\u200f]/g, "").toLowerCase().replace(/[’´`]/g, "'").trim();
const CHAMPS_WIKIDATA = ["brand:wikidata", "operator:wikidata"];
const CHAMPS_NOM = ["brand", "operator", "nom_affiche", "name", "name:fr", "name:ar"];

/** Banque d'un point de la carte (clé de `BANQUES`), ou null : autre lieu, ou banque non reconnue. */
export function banqueDe(proprietes: Record<string, unknown>): string | null {
  const id = proprietes.bank_id;
  if (typeof id === "string") return Object.keys(BANQUES).includes(id) ? id : null;
  // OpenStreetMap : seulement les agences et les distributeurs.
  if (proprietes.amenity !== "bank" && proprietes.amenity !== "atm") return null;
  const banques = Object.entries(BANQUES);
  for (const champ of CHAMPS_WIKIDATA) {
    const trouvee = proprietes[champ] && banques.find(([, banque]) => banque.wikidata === proprietes[champ]);
    if (trouvee) return trouvee[0];
  }
  for (const champ of CHAMPS_NOM) {
    const valeur = proprietes[champ];
    if (typeof valeur !== "string") continue;
    const texte = normaliser(valeur);
    const trouvee = banques.find(([, banque]) => banque.motif?.test(texte));
    if (trouvee) return trouvee[0];
  }
  return null;
}

export const nomBanque = (cle: string, langue: string) => (langue === "ar" ? BANQUES[cle].nomAr : BANQUES[cle].nom);

export const urlLogoBanque = (cle: string) => (BANQUES[cle]?.logo ? `/logos/banques/${BANQUES[cle].logo}` : null);

/** Propriété ajoutée aux points, seulement pour l'affichage (`@` : jamais montrée telle quelle dans la popup). */
export const PROPRIETE_BANQUE = "@banque";
/** Priorité d'affichage quand deux logos se chevauchent, tirée de la place dans le fichier mais bien mélangée : le
 * fichier étant rangé par banque, les premières de l'alphabet cacheraient sinon toutes les autres. */
export const PROPRIETE_PRIORITE = "@priorite";

const preparees = new WeakMap<object, { donnees: GeoJsonObject; banques: string[] }>();

/** Ajoute à chaque agence reconnue la clé de sa banque ; `banques` : celles présentes qui ont un logo. */
export function avecLogosBanques(donnees: GeoJsonObject): { donnees: GeoJsonObject; banques: string[] } {
  if (donnees.type !== "FeatureCollection") return { donnees, banques: [] };
  const connue = preparees.get(donnees);
  if (connue) return connue;
  const presentes = new Set<string>();
  const entites = (donnees as FeatureCollection).features.map((entite, indice) => {
    const banque = entite.geometry?.type === "Point" && entite.properties ? banqueDe(entite.properties) : null;
    if (!banque) return entite;
    presentes.add(banque);
    return { ...entite, properties: { ...entite.properties, [PROPRIETE_BANQUE]: banque, [PROPRIETE_PRIORITE]: (indice * 0.6180339887) % 1 } };
  });
  const resultat = presentes.size > 0
    ? { donnees: { ...donnees, features: entites } as FeatureCollection, banques: [...presentes].filter((banque) => urlLogoBanque(banque)) }
    : { donnees, banques: [] };
  preparees.set(donnees, resultat);
  return resultat;
}

/** Banques présentes et leur nombre d'agences, la plus grande d'abord (filtre au-dessus de la carte). */
export function compterBanques(liste: GeoJsonObject[]): { cle: string; nombre: number }[] {
  const comptes = new Map<string, number>();
  for (const donnees of liste) {
    const marquees = avecLogosBanques(donnees).donnees;
    if (marquees.type !== "FeatureCollection") continue;
    for (const { properties } of (marquees as FeatureCollection).features) {
      const cle = properties?.[PROPRIETE_BANQUE];
      if (cle) comptes.set(cle, (comptes.get(cle) ?? 0) + 1);
    }
  }
  return [...comptes].map(([cle, nombre]) => ({ cle, nombre })).sort((a, b) => b.nombre - a.nombre || a.cle.localeCompare(b.cle));
}

/** Seulement les agences d'une banque. */
export function agencesDe(donnees: GeoJsonObject, cle: string): FeatureCollection {
  const marquees = avecLogosBanques(donnees).donnees as FeatureCollection;
  return { type: "FeatureCollection", features: (marquees.features ?? []).filter(({ properties }) => properties?.[PROPRIETE_BANQUE] === cle) };
}

/** Côté de la pastille, en pixels de l'image (affichée deux fois plus petite : nette sur les écrans fins). */
const COTE = 64;
const pastilles = new Map<string, Promise<ImageData | null>>();

/** Logo sur un rond blanc cerclé, prêt pour la carte ; null si l'image ne se charge pas (le point reste). */
export function chargerPastilleBanque(cle: string): Promise<ImageData | null> {
  const connue = pastilles.get(cle);
  if (connue) return connue;
  const promesse = new Promise<ImageData | null>((resoudre) => {
    const url = urlLogoBanque(cle);
    if (!url) return resoudre(null);
    const image = new Image();
    image.onerror = () => {
      pastilles.delete(cle);
      resoudre(null);
    };
    image.onload = () => {
      const toile = document.createElement("canvas");
      toile.width = toile.height = COTE;
      const dessin = toile.getContext("2d");
      if (!dessin) return resoudre(null);
      dessin.beginPath();
      dessin.arc(COTE / 2, COTE / 2, COTE / 2 - 2, 0, 2 * Math.PI);
      dessin.fillStyle = "#ffffff";
      dessin.fill();
      dessin.lineWidth = 2.5;
      dessin.strokeStyle = "#9ca3af";
      dessin.stroke();
      // Le logo tient entier dans le rond, sans jamais être déformé ni rogné.
      const { width: l, height: h } = image;
      const echelle = (COTE - 12) / Math.hypot(l, h);
      dessin.imageSmoothingQuality = "high";
      dessin.drawImage(image, (COTE - l * echelle) / 2, (COTE - h * echelle) / 2, l * echelle, h * echelle);
      resoudre(dessin.getImageData(0, 0, COTE, COTE));
    };
    image.src = url;
  });
  pastilles.set(cle, promesse);
  return promesse;
}

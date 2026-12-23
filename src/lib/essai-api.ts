/**
 * Essai en direct de la page /api : cinq questions, chacune un vrai appel à l'API publique, et la lecture de la
 * réponse pour la dessiner. Fonctions pures, testées ; aucune valeur écrite en dur, tout vient de la réponse.
 */
import { lireNombre, estProjection, type Ligne } from "./detecterVisuel";
import { normaliser } from "./recherche-rapide";

export type IdQuestion = "pharmacies" | "soleil" | "chaleur" | "vie" | "foot";

export interface QuestionApi {
  id: IdQuestion;
  /** Donnée du catalogue interrogée. */
  slug: string;
  /** Wilaya proposée au départ ; absente si la question porte sur tout le pays. */
  wilaya?: string;
}

export const QUESTIONS_API: QuestionApi[] = [
  { id: "pharmacies", slug: "pharmacies", wilaya: "31" },
  { id: "soleil", slug: "potentiel-solaire-wilayas" },
  { id: "chaleur", slug: "temperatures-wilayas", wilaya: "11" },
  { id: "vie", slug: "population-ages-algerie" },
  { id: "foot", slug: "equipe-algerie-foot-m" },
];

/** Paramètres de `/data` pour chaque question. Le nom de la wilaya part sans accents : l'adresse reste lisible. */
function parametres(id: IdQuestion, wilaya: { code: string; nom: string } | null): [string, string][] {
  switch (id) {
    case "pharmacies":
      return [["wilaya", wilaya?.code ?? ""], ["fields", "name,commune,lat,lng"], ["limit", "1000"]];
    case "soleil":
      return [["fields", "code_wilaya,wilaya,production_pv_kwh_kwc_an"], ["limit", "100"]];
    case "chaleur":
      return [["q", normaliser(wilaya?.nom ?? "")], ["fields", "code_wilaya,wilaya,annee,ecart_normale"], ["limit", "1000"]];
    case "vie":
      return [["q", "esperance de vie a la naissance"], ["limit", "1000"]];
    case "foot":
      return [["fields", "annee,matchs,victoires,buts_marques"], ["limit", "1000"]];
  }
}

/** Partie de l'adresse après la racine de l'API (`/v1/datasets/…/data?…`), virgules et espaces lisibles. */
export function cheminQuestion(question: QuestionApi, wilaya: { code: string; nom: string } | null = null): string {
  const requete = parametres(question.id, wilaya)
    .map(([cle, valeur]) => `${cle}=${encodeURIComponent(valeur).replace(/%2C/g, ",").replace(/%20/g, "+")}`)
    .join("&");
  return `/v1/datasets/${question.slug}/data?${requete}`;
}

export const LANGAGES_API = ["curl", "javascript", "python"] as const;
export type LangageApi = (typeof LANGAGES_API)[number];

/** Le même appel, prêt à copier. */
export function codeAppel(url: string, langage: LangageApi): string {
  if (langage === "curl") return `curl "${url}"`;
  if (langage === "javascript") return `const reponse = await fetch(\n  "${url}"\n);\nconst { data } = await reponse.json();\nconsole.log(data);`;
  return `import requests\n\nreponse = requests.get(\n    "${url}"\n)\nprint(reponse.json()["data"])`;
}

// ---------------------------------------------------------------- Lecture des réponses

export interface PointCarte {
  nom: string;
  commune: string;
  lon: number;
  lat: number;
}

export function lirePoints(lignes: Ligne[]): PointCarte[] {
  return lignes.flatMap((ligne) => {
    const lat = lireNombre(ligne.lat);
    const lon = lireNombre(ligne.lng);
    if (lat === null || lon === null) return [];
    return [{ lat, lon, nom: typeof ligne.name === "string" ? ligne.name : "", commune: typeof ligne.commune === "string" ? ligne.commune : "" }];
  });
}

export interface PointAnnee {
  annee: number;
  valeur: number;
  /** Projection (après la dernière année estimée) : tracée en pointillés. */
  projection?: boolean;
}

/** Série annuelle triée ; les lignes sans valeur sont ignorées, jamais mises à zéro. */
export function lireAnnees(lignes: Ligne[], colonne: string): PointAnnee[] {
  return lignes
    .flatMap((ligne) => {
      const annee = lireNombre(ligne.annee);
      const valeur = lireNombre(ligne[colonne]);
      if (annee === null || valeur === null) return [];
      return [{ annee, valeur, ...(estProjection(ligne.type) ? { projection: true } : {}) }];
    })
    .sort((a, b) => a.annee - b.annee);
}

export interface ValeurWilaya {
  code: string;
  valeur: number;
}

export function lireWilayas(lignes: Ligne[], colonne: string): ValeurWilaya[] {
  return lignes.flatMap((ligne) => {
    const valeur = lireNombre(ligne[colonne]);
    const code = String(ligne.code_wilaya ?? "").padStart(2, "0");
    return valeur === null || !/^\d\d$/.test(code) || code === "00" ? [] : [{ code, valeur }];
  });
}

/** Position de 0 à 1 dans l'intervalle (0,5 si toutes les valeurs sont égales). */
export function position(valeur: number, min: number, max: number): number {
  return max > min ? Math.min(1, Math.max(0, (valeur - min) / (max - min))) : 0.5;
}

/** Couleur interpolée entre des paliers hexadécimaux. */
export function couleurEchelle(part: number, paliers: string[]): string {
  const place = Math.min(1, Math.max(0, part)) * (paliers.length - 1);
  const indice = Math.min(Math.floor(place), paliers.length - 2);
  const reste = place - indice;
  const composantes = (hex: string) => [1, 3, 5].map((debut) => parseInt(hex.slice(debut, debut + 2), 16));
  const [a, b] = [composantes(paliers[indice]), composantes(paliers[indice + 1])];
  return `rgb(${a.map((valeur, i) => Math.round(valeur + (b[i] - valeur) * reste)).join(",")})`;
}

// ---------------------------------------------------------------- Projection de la carte d'une wilaya

type Anneaux = number[][][];
export interface FormeGeo {
  geometry: { type: string; coordinates: unknown };
}

const polygones = (forme: FormeGeo): Anneaux[] =>
  forme.geometry.type === "Polygon"
    ? [forme.geometry.coordinates as Anneaux]
    : forme.geometry.type === "MultiPolygon"
      ? (forme.geometry.coordinates as Anneaux[])
      : [];

/** Tracés SVG des communes et projection des points, cadrés ensemble dans `largeur` × `hauteur`. */
export function cadrerWilaya(formes: FormeGeo[], largeur: number, hauteur: number, marge = 12) {
  let [ouest, est, sud, nord] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const forme of formes)
    for (const [contour = []] of polygones(forme))
      for (const [x, y] of contour) {
        ouest = Math.min(ouest, x);
        est = Math.max(est, x);
        sud = Math.min(sud, y);
        nord = Math.max(nord, y);
      }
  if (!Number.isFinite(ouest) || est <= ouest || nord <= sud) return null;
  const cos = Math.cos((((sud + nord) / 2) * Math.PI) / 180);
  const echelle = Math.min((largeur - 2 * marge) / ((est - ouest) * cos), (hauteur - 2 * marge) / (nord - sud));
  const decalageX = (largeur - (est - ouest) * cos * echelle) / 2;
  const decalageY = (hauteur - (nord - sud) * echelle) / 2;
  const projeter = (lon: number, lat: number): [number, number] => [decalageX + (lon - ouest) * cos * echelle, decalageY + (nord - lat) * echelle];
  const chemins = formes.map((forme) =>
    polygones(forme)
      .flatMap((anneaux) => anneaux.map((anneau) => `M${anneau.map(([x, y]) => projeter(x, y).map((v) => v.toFixed(1)).join(",")).join("L")}Z`))
      .join("")
  );
  return { chemins, projeter };
}

// ---------------------------------------------------------------- Extrait JSON coloré

/** Début de la réponse, mis en forme : les premières lignes de `data` seulement. */
export function extraitJson(corps: { fichier?: unknown; data?: unknown[]; pagination?: unknown }, nombre = 3): string {
  return JSON.stringify({ fichier: corps.fichier, data: (corps.data ?? []).slice(0, nombre), pagination: corps.pagination }, null, 2);
}

export interface JetonJson {
  texte: string;
  genre: "cle" | "texte" | "nombre" | "mot" | "autre";
}

/** Découpe un JSON mis en forme en morceaux à colorer (clés, textes, nombres, `true` / `null`). */
export function jetonsJson(json: string): JetonJson[] {
  const jetons: JetonJson[] = [];
  const motif = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|(true|false|null)/g;
  let fin = 0;
  for (const trouve of json.matchAll(motif)) {
    const debut = trouve.index ?? 0;
    if (debut > fin) jetons.push({ texte: json.slice(fin, debut), genre: "autre" });
    if (trouve[1]) {
      jetons.push({ texte: trouve[1], genre: trouve[2] ? "cle" : "texte" });
      if (trouve[2]) jetons.push({ texte: trouve[2], genre: "autre" });
    } else jetons.push({ texte: trouve[0], genre: trouve[3] ? "nombre" : "mot" });
    fin = debut + trouve[0].length;
  }
  if (fin < json.length) jetons.push({ texte: json.slice(fin), genre: "autre" });
  return jetons;
}

import { estGalerieAnimaux } from "./galerie-animaux";
import { genreRecherche, type GenreRecherche } from "./genre-recherche";
import { estReleveDePrix } from "./liste-prix";
import { estPasseport } from "./passeport";
import { estSatellites } from "./satellites";
import { devinerUnite, type LangueUnite } from "./deviner-unite";
import { normaliserCle } from "./detecterVisuel";
import { ajouteeDepuis, type AvecDates } from "./recents";
import type { Colonne, Licence, ResumeDonnee } from "./types";

/**
 * Ce qu'affiche une carte du catalogue (fonctions pures, testées dans carte-catalogue.test.ts) :
 * badge « Nouveau », grand chiffre et son unité, bouton « Voir la carte » ou « Graphique », ligne discrète.
 */

/** Badge « Nouveau » : donnée ajoutée depuis moins de 14 jours, après l'import initial (la place en tête reste à 4 jours). */
export const JOURS_NOUVEAU = 14;
const JOUR = 24 * 60 * 60 * 1000;

/** `seuil` : fin de l'import initial (`seuilNouveautes()`), les données importées d'un bloc ne sont pas « Nouveau ». */
export function estNouvelle(donnee: AvecDates, seuil: number | null, maintenant = Date.now()): boolean {
  return ajouteeDepuis(donnee, JOURS_NOUVEAU * JOUR, seuil, maintenant);
}

const noms = (colonnes: Colonne[] | null | undefined) => new Set((colonnes ?? []).map((colonne) => normaliserCle(colonne.nom)));

/** Série temporelle : une colonne d'année et une colonne de valeur (« annee » + « valeur »). */
export function estSerieTemporelle(colonnes: Colonne[] | null | undefined): boolean {
  const cles = noms(colonnes);
  return ["annee", "year"].some((cle) => cles.has(cle)) && ["valeur", "value"].some((cle) => cles.has(cle));
}

/** Points sur une carte : un fichier GeoJSON, ou des colonnes latitude + longitude. */
export function aDesCoordonnees(donnee: Pick<ResumeDonnee, "ressources" | "versions">): boolean {
  const geojson = (donnee.ressources ?? []).some((ressource) => ressource.fichiers.some((fichier) => fichier.format === "geojson"));
  const cles = noms(donnee.versions?.colonnes);
  return geojson || (["lat", "latitude"].some((cle) => cles.has(cle)) && ["lon", "lng", "long", "longitude"].some((cle) => cles.has(cle)));
}

/** Carte choroplèthe à partir d'un tableau mensuel comportant wilaya + code + une mesure numérique. */
export function aDesWilayas(donnee: Pick<ResumeDonnee, "versions">): boolean {
  const colonnes = donnee.versions?.colonnes ?? [];
  const cles = new Set(colonnes.map((colonne) => normaliserCle(colonne.nom)));
  const aCode = ["code_wilaya", "wilaya_code", "code_w"].some((cle) => cles.has(cle));
  const aNom = ["wilaya", "nom_wilaya", "wilaya_nom", "wilaya_name"].some((cle) => cles.has(cle));
  const aTemps = ["date", "mois", "month", "annee", "year"].some((cle) => cles.has(cle));
  const aMesure = colonnes.some((colonne) => ["int", "float", "number", "numeric", "decimal", "double"].includes((colonne.type ?? "").toLowerCase()));
  return aCode && aNom && aTemps && aMesure;
}

/** Bouton d'action de la carte, à côté de « Télécharger ». */
/** Fichiers non redistribuables par data-dz (`diffusion_restreinte`) : ni téléchargement, ni API, ni visuel. */
/**
 * Vues et téléchargements ne s'affichent qu'à partir de 10 (`SEUIL_COMPTEURS`) : « 0 téléchargement » sur une
 * donnée toute neuve laisse croire que personne ne s'en sert. Le badge « Nouveau » dit déjà qu'elle vient d'arriver.
 */
export const SEUIL_COMPTEURS = 10;
export const compteurVisible = (nombre: number | null | undefined): nombre is number => (nombre ?? 0) >= SEUIL_COMPTEURS;

export const estRestreinte = (donnee: { diffusion_restreinte?: boolean }) => donnee.diffusion_restreinte === true;

/** Ce que montre le haut de la fiche. */
export type ActionVisuelle = "carte" | "graphique" | "calendrier" | "prix" | "animaux" | "passeport" | "satellites" | "3d" | GenreRecherche;

export function actionVisuelle(donnee: Pick<ResumeDonnee, "ressources" | "versions" | "diffusion_restreinte">): ActionVisuelle | null {
  // Rien à montrer sans les fichiers.
  if (estRestreinte(donnee)) return null;
  if ((donnee.ressources ?? []).some((ressource) => ressource.fichiers.some((fichier) => fichier.format.toLowerCase() === "3tz"))) return "3d";
  if ((donnee.ressources ?? []).some((ressource) => ressource.fichiers.some((fichier) =>
    ["ics", "text/calendar", "application/ics", "application/icalendar+xml"].includes(fichier.format.toLowerCase().split(";")[0].trim()) ||
    ["text/calendar", "application/ics", "application/icalendar+xml"].includes(fichier.type_mime?.toLowerCase().split(";")[0].trim() ?? "")
  ))) return "calendrier";
  if (aDesCoordonnees(donnee)) return "carte";
  const noms = (donnee.versions?.colonnes ?? []).map((colonne) => colonne.nom);
  if (estReleveDePrix(noms)) return "prix";
  if (estGalerieAnimaux(noms)) return "animaux";
  if (estPasseport(noms)) return "passeport";
  if (estSatellites(noms)) return "satellites";
  const recherche = genreRecherche(noms);
  if (recherche) return recherche;
  if (aDesWilayas(donnee)) return "carte";
  if (estSerieTemporelle(donnee.versions?.colonnes)) return "graphique";
  return null;
}

/**
 * Aperçu au survol d'une carte du catalogue : la vignette de l'API (petite carte ou petit graphique) remplace
 * l'illustration. Seulement pour les données qui ont un visuel (pas un calendrier, pas une donnée restreinte).
 */
export function apercuSurvol(donnee: Pick<ResumeDonnee, "ressources" | "versions" | "diffusion_restreinte">): "carte" | "graphique" | null {
  const action = actionVisuelle(donnee);
  return action === "carte" || action === "graphique" ? action : null;
}

/**
 * Délai avant d'afficher l'aperçu au survol : assez court pour le voir vite, assez long pour qu'un simple passage
 * de la souris sur la grille ne fasse pas clignoter les cartes. La vignette, elle, est demandée dès l'entrée.
 */
export const DELAI_APERCU_MS = 150;

const entier = (valeur: unknown): number | null => {
  const nombre = typeof valeur === "string" ? Number(valeur) : valeur;
  return typeof nombre === "number" && Number.isFinite(nombre) ? Math.round(nombre) : null;
};

export type Chiffre =
  | { genre: "compte"; nombre: number; unite: string }
  | { genre: "serie"; nombre: number; debut: number | null; fin: number | null };

/**
 * Grand chiffre de la carte. Série temporelle : nombre d'indicateurs et années (`infos_source`, écrit par la
 * synchronisation) ; sinon nombre de lignes et unité devinée du titre (« 586 plages »).
 */
export function chiffreCarte(
  donnee: Pick<ResumeDonnee, "slug" | "versions" | "infos_source">,
  titre: string,
  langue: LangueUnite
): Chiffre | null {
  const infos = donnee.infos_source ?? {};
  if (aDesWilayas(donnee)) {
    const nombre = entier(infos.nb_indicateurs);
    if (nombre !== null) {
      return {
        genre: "serie",
        nombre,
        debut: entier(infos.premiere_annee_observee),
        fin: entier(infos.derniere_annee_observee),
      };
    }
  }
  if (estSerieTemporelle(donnee.versions?.colonnes)) {
    const nombre = entier(infos.nb_indicateurs) ?? entier(infos.nb_series);
    if (nombre !== null) {
      return {
        genre: "serie",
        nombre,
        debut: entier(infos.premiere_annee_observee),
        fin: entier(infos.derniere_annee_projetee) ?? entier(infos.derniere_annee_observee),
      };
    }
  }
  // `infos_source.nb_enregistrements` (écrit par une synchro) l'emporte sur les lignes du fichier principal : la donnée
  // equipe-algerie-foot-m a une ligne par année dans son fichier principal, mais on compte ses matchs.
  const lignes = entier(infos.nb_enregistrements) ?? donnee.versions?.nb_lignes;
  return lignes === null || lignes === undefined ? null : { genre: "compte", nombre: lignes, unite: devinerUnite(titre, langue, donnee.slug) };
}

/** Source mise en avant sur les cartes quand une donnée GeoAlgeria porte aussi des fichiers OpenStreetMap. */
const SOURCE_CARTE_PREFEREE: Record<string, string> = { geoalgeria: "openstreetmap" };

/**
 * Source affichée sur la carte du catalogue (et le cartel de la balade). Donnée GeoAlgeria qui contient aussi des
 * fichiers OpenStreetMap : on affiche OpenStreetMap, pour ne pas donner toute la visibilité à GeoAlgeria. La fiche,
 * elle, garde la source de la donnée et ses mentions obligatoires.
 */
export function sourceCarte(donnee: Pick<ResumeDonnee, "sources" | "ressources">): { slug?: string; nom: string } | null {
  const preferee = SOURCE_CARTE_PREFEREE[donnee.sources?.slug ?? ""];
  const autre = preferee ? (donnee.ressources ?? []).find((ressource) => ressource.source?.slug === preferee)?.source : null;
  return autre ?? donnee.sources ?? null;
}

/** Nom de la source, court : avant une parenthèse ou un tiret, 28 caractères au plus. */
export function sourceCourte(nom: string): string {
  const court = nom.split(/\s*\(|\s[-–—]\s/)[0].trim();
  return court.length > 28 ? `${court.slice(0, 27).trimEnd()}…` : court;
}

/** « Libre d'utilisation » : la licence autorise la réutilisation, y compris commerciale. */
export const estLibre = (licence: Pick<Licence, "usage_commercial"> | null | undefined) => licence?.usage_commercial === true;

/** « il y a 2 jours », « aujourd'hui », « il y a 3 mois » dans la langue affichée. */
export function ilYA(date: string, langue: string, maintenant = Date.now()): string | null {
  const instant = Date.parse(date);
  if (Number.isNaN(instant)) return null;
  const age = Math.max(0, maintenant - instant);
  const format = new Intl.RelativeTimeFormat(langue, { numeric: "auto" });
  if (age < 60 * 60_000) return format.format(-Math.max(1, Math.floor(age / 60_000)), "minute");
  if (age < 24 * 60 * 60_000) return format.format(-Math.floor(age / 3_600_000), "hour");
  const jours = Math.floor(age / JOUR);
  if (jours < 30) return format.format(-jours, "day");
  if (jours < 365) return format.format(-Math.floor(jours / 30), "month");
  return format.format(-Math.floor(jours / 365), "year");
}


import { aDesCoordonnees } from "./carte-catalogue";
import { normaliserCle } from "./detecterVisuel";
import type { Donnee, Ressource } from "./types";

/** En-tête de la fiche (fonctions pures, testées dans fiche.test.ts). */

/** Les deux premières phrases d'un texte (résumé de l'en-tête). */
export function deuxPhrases(texte: string): string {
  const phrases = texte.replace(/\s+/g, " ").trim().match(/[^.!?؟]+[.!?؟]+(?=\s|$)|[^.!?؟]+$/g) ?? [];
  return phrases.slice(0, 2).map((phrase) => phrase.trim()).join(" ");
}

/**
 * Nombre de wilayas couvertes, seulement si la donnée a une colonne wilaya ou des coordonnées :
 * `infos_source.nb_wilayas_couvertes` (écrit par la synchronisation), sinon la liste `wilayas` de la donnée.
 */
export function wilayasCouvertes(donnee: Pick<Donnee, "versions" | "ressources" | "infos_source" | "wilayas">): number | null {
  const colonneWilaya = (donnee.versions?.colonnes ?? []).some((colonne) => normaliserCle(colonne.nom).includes("wilaya"));
  if (!colonneWilaya && !aDesCoordonnees(donnee)) return null;
  const nombre = Number(donnee.infos_source?.nb_wilayas_couvertes);
  if (Number.isFinite(nombre) && nombre > 0) return Math.round(nombre);
  return donnee.wilayas && donnee.wilayas.length > 0 ? donnee.wilayas.length : null;
}

export interface OptionTelechargement {
  format: string;
  natif: boolean;
  url: string;
}

export interface FormatsBouton {
  /** Format du bouton principal (Excel s'il existe, sinon CSV ou le fichier natif). */
  principal: OptionTelechargement;
  /** Autres formats convertibles ou fichiers natifs réellement disponibles. */
  autres: OptionTelechargement[];
}

const ORDRE_MENU = ["csv", "json", "geojson"];
const FORMATS_SOURCE_CONVERTIBLES = new Set(["csv", "json", "geojson"]);
const FORMATS_SORTIE = new Set(["csv", "xlsx", "json", "geojson", "parquet"]);

export const aSourceConvertible = (ressource: Ressource): boolean =>
  ressource.fichiers.some((fichier) => FORMATS_SOURCE_CONVERTIBLES.has(fichier.format.toLowerCase()));

/** Le fichier natif est servi en téléchargement joint, et non en affichage inline. */
function urlEnTelechargement(url: string): string {
  const separateur = url.indexOf("?");
  if (separateur < 0) return url;
  const chemin = url.slice(0, separateur);
  const parametres = new URLSearchParams(url.slice(separateur + 1));
  parametres.delete("inline");
  const query = parametres.toString();
  return query ? `${chemin}?${query}` : chemin;
}

/**
 * Ne montre les conversions que si une source tabulaire permet de les produire.
 * Pour les autres formats, ne garde que les fichiers d'origine.
 */
export function telechargementsRessource(ressource: Ressource): OptionTelechargement[] {
  if (!aSourceConvertible(ressource)) {
    return ressource.fichiers.map((fichier) => ({
      format: fichier.format.toLowerCase(),
      natif: true,
      url: urlEnTelechargement(fichier.url),
    }));
  }

  const formatsConvertis = ressource.telechargements.map((element) => ({ ...element }));
  const fichiersNatifsNonConvertibles = ressource.fichiers
    .filter((fichier) => !FORMATS_SORTIE.has(fichier.format.toLowerCase()))
    .map((fichier) => ({ format: fichier.format.toLowerCase(), natif: true, url: urlEnTelechargement(fichier.url) }));
  return [...formatsConvertis, ...fichiersNatifsNonConvertibles];
}

/** Bouton « Télécharger (Excel) ▾ » : Excel en principal, les conversions disponibles et les autres fichiers natifs dans le menu. */
export function formatsBouton(ressource: Ressource | undefined): FormatsBouton | null {
  if (!ressource) return null;
  const telechargements = telechargementsRessource(ressource);
  if (telechargements.length === 0) return null;
  const parFormat = new Map(telechargements.map((element) => [element.format, element]));
  const principal = parFormat.get("xlsx") ?? parFormat.get("csv") ?? telechargements[0];
  const sourceConvertible = aSourceConvertible(ressource);
  const geojsonDOrigine = ressource.fichiers.some((fichier) => fichier.format.toLowerCase() === "geojson");
  const autresOrdonnes = ORDRE_MENU
    .filter((format) => format !== principal.format && (format !== "geojson" || geojsonDOrigine))
    .map((format) => parFormat.get(format))
    .filter((element): element is OptionTelechargement => Boolean(element));
  const autresSupplementaires = telechargements.filter((element) => element.format !== principal.format && !ORDRE_MENU.includes(element.format));
  const autres = sourceConvertible ? [...autresOrdonnes, ...autresSupplementaires] : telechargements.filter((element) => element.format !== principal.format);
  return { principal, autres };
}

/** Ressource du bouton de l'en-tête : le fichier principal, sinon le premier. */
export const ressourcePrincipale = (ressources: Ressource[]) => ressources.find((ressource) => ressource.principal) ?? ressources[0];

/**
 * Fichier choisi à l'ouverture du téléchargement : le principal, sauf si c'est un modèle 3D Tiles, fait pour le web,
 * et qu'une maquette GLB existe : c'est elle que Blender et SketchUp savent ouvrir.
 */
export function ressourceATelecharger(ressources: Ressource[]): Ressource | undefined {
  const a = (ressource: Ressource | undefined, format: string) => Boolean(ressource?.fichiers.some((fichier) => fichier.format.toLowerCase() === format));
  const principale = ressourcePrincipale(ressources);
  return (a(principale, "3tz") && ressources.find((ressource) => a(ressource, "glb"))) || principale;
}

/** Fraîcheur du chiffre clé, en mots courts : « Aujourd'hui », « Hier », « 3 jours », « 2 mois », « 1 an ». */
export type Fraicheur = { cle: "aujourdhui" | "hier" | "jours" | "mois" | "ans"; nombre: number };

/** Jours calendaires (heure locale) entre la date et maintenant ; null si la date est illisible. */
export function fraicheurCourte(date: string | null | undefined, maintenant = Date.now()): Fraicheur | null {
  const instant = date ? Date.parse(date) : Number.NaN;
  if (Number.isNaN(instant)) return null;
  const debutJour = (t: number) => {
    const d = new Date(t);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  };
  const jours = Math.max(0, Math.round((debutJour(maintenant) - debutJour(instant)) / 86_400_000));
  if (jours === 0) return { cle: "aujourdhui", nombre: 0 };
  if (jours === 1) return { cle: "hier", nombre: 1 };
  if (jours < 30) return { cle: "jours", nombre: jours };
  if (jours < 365) return { cle: "mois", nombre: Math.floor(jours / 30) };
  return { cle: "ans", nombre: Math.floor(jours / 365) };
}

/** Ancre de « Demande à cette donnée » (retour de connexion compris). */
export const ANCRE_QUESTIONS = "ask";

/** Vrai si le bouton « Télécharger » de l'en-tête existe : un fichier principal, dans au moins un format. */
export function estTelechargeable(ressources: Ressource[]): boolean {
  const principale = ressourcePrincipale(ressources);
  return Boolean(principale && telechargementsRessource(principale).length > 0);
}

/** Hauteur de l'en-tête du site (`h-16`), qui couvre le haut de la page. */
export const HAUTEUR_ENTETE_SITE = 64;

/** Un élément est « dépassé » quand son bas (par rapport à l'écran) est passé sous l'en-tête du site. */
export const estDepasse = (bas: number): boolean => bas <= HAUTEUR_ENTETE_SITE;

/** Une entrée de la barre de sections collante de la fiche. `id` = ancre de la section. */
export type SectionFiche = { id: string; cle: "carte" | "graphique" | "calendrier" | "prix" | "animaux" | "3d" | "apercu" | "colonnes" | "documentation" | "fichiers" | "commentaires" };

/** Sections présentes sur la fiche, dans l'ordre de la page (mêmes conditions que `FicheDonnee`). */
export function sectionsFiche(options: {
  visuel: "carte" | "graphique" | "calendrier" | "prix" | "animaux" | "3d" | null;
  restreinte: boolean;
  /** Calendrier ou modèles 3D : ni aperçu ni colonnes, la documentation a sa propre section. */
  sansTableau: boolean;
  documentation: boolean;
  nbFichiers: number;
}): SectionFiche[] {
  const sections: SectionFiche[] = [];
  if (options.visuel && !options.restreinte) sections.push({ id: "visuel", cle: options.visuel });
  if (!options.sansTableau) sections.push({ id: "preview", cle: options.restreinte ? "colonnes" : "apercu" });
  else if (options.documentation) sections.push({ id: "documentation", cle: "documentation" });
  if (!options.restreinte && options.nbFichiers > 0) sections.push({ id: "files", cle: "fichiers" });
  sections.push({ id: "comments", cle: "commentaires" });
  return sections;
}

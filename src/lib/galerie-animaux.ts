/**
 * « Les animaux d'Algérie » (`animaux-algerie`) en galerie de photos : textes dans la langue de la page, filtres,
 * recherche. Fonctions pures. Photos hébergées par le site (`public/animaux/<id>.webp`), sinon lues sur Commons.
 */

type Ligne = Record<string, unknown>;
type Langue = "fr" | "en" | "ar";

/** Colonnes propres à la galerie : une donnée qui les porte s'affiche en photos au lieu d'un graphique. */
export const estGalerieAnimaux = (colonnes: string[]) =>
  ["nom_scientifique", "milieu", "situation", "statut_uicn", "wikimedia_commons"].every((nom) => colonnes.includes(nom));

export const FILTRES_ANIMAUX = ["tous", "sahara", "foret", "eau", "mer", "maison", "menace", "disparu"] as const;
export type FiltreAnimaux = (typeof FILTRES_ANIMAUX)[number];
type Milieu = "sahara" | "foret" | "eau" | "mer" | "maison";
/** Pastille sur la photo : disparition d'abord, puis statut mondial. Rien pour un animal non menacé. */
export type EtatAnimal = "disparu" | "disparuNord" | "NT" | "VU" | "EN" | "CR" | null;

const MILIEUX: Record<string, Milieu> = {
  Sahara: "sahara",
  "Forêts et campagnes": "foret",
  "Lacs et oueds": "eau",
  Mer: "mer",
  "Auprès de l'homme": "maison",
};

export interface AnimalGalerie {
  id: string;
  nom: string;
  /** Second nom : l'arabe sur les pages en français et en anglais, le français sur la page arabe. */
  autreNom: string;
  autreLangue: "ar" | "fr";
  scientifique: string;
  milieu: Milieu | null;
  etat: EtatAnimal;
  /** « LC » : évalué et non menacé dans le monde. */
  nonMenace: boolean;
  zone: string;
  texte: string;
  signalements: number | null;
  derniereAnnee: number | null;
  photo: string | null;
  /** Commons, si la photo n'est pas (encore) hébergée par le site. */
  photoSecours: string | null;
  fichier: string | null;
  auteur: string | null;
  licence: string | null;
  /** Tous les noms et zones, sans accents, pour la recherche. */
  cherche: string;
}

const texte = (valeur: unknown) => (typeof valeur === "string" && valeur.trim() ? valeur.trim() : "");
const nombre = (valeur: unknown) => (typeof valeur === "number" && Number.isFinite(valeur) && valeur > 0 ? valeur : null);

/** Minuscules, sans accents ; signes et formes de l'alif et du ta marbouta unifiés en arabe. */
export const simplifier = (valeur: string) =>
  valeur
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .normalize("NFD")
    .replace(/[\u0300-\u036f\u064b-\u0652\u0640]/g, "")
    .replace(/œ/g, "oe")
    .replace(/[’']/g, " ");

function etat(ligne: Ligne): EtatAnimal {
  const situation = texte(ligne.situation);
  if (situation === "Disparu du Nord") return "disparuNord";
  if (situation.startsWith("Disparu")) return "disparu";
  const statut = texte(ligne.statut_uicn);
  return situation === "Présent" && (statut === "NT" || statut === "VU" || statut === "EN" || statut === "CR") ? statut : null;
}

export function animauxDesLignes(lignes: Ligne[], langue: Langue): AnimalGalerie[] {
  const dans = (ligne: Ligne, champ: string) => (langue === "fr" ? "" : texte(ligne[`${champ}_${langue}`])) || texte(ligne[champ]);
  return lignes
    .filter((ligne) => /^[a-z0-9-]+$/.test(texte(ligne.id)) && texte(ligne.nom))
    .map((ligne) => {
      const id = texte(ligne.id);
      const fichier = texte(ligne.wikimedia_commons).replace(/^File:/, "") || null;
      return {
        id,
        nom: dans(ligne, "nom"),
        autreNom: langue === "ar" ? texte(ligne.nom) : texte(ligne.nom_ar),
        autreLangue: langue === "ar" ? "fr" : "ar",
        scientifique: texte(ligne.nom_scientifique),
        milieu: MILIEUX[texte(ligne.milieu)] ?? null,
        etat: etat(ligne),
        nonMenace: texte(ligne.situation) === "Présent" && texte(ligne.statut_uicn) === "LC",
        zone: dans(ligne, "zone"),
        texte: dans(ligne, "description"),
        signalements: nombre(ligne.nb_signalements),
        derniereAnnee: nombre(ligne.derniere_annee_signalement),
        photo: fichier ? `/animaux/${id}.webp` : null,
        photoSecours: fichier ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fichier)}?width=500` : null,
        fichier,
        auteur: texte(ligne.photo_auteur) || null,
        licence: texte(ligne.photo_licence) || null,
        cherche: simplifier(["nom", "nom_en", "nom_ar", "nom_scientifique", "zone", "zone_en", "zone_ar", "groupe"].map((c) => texte(ligne[c])).join(" ")),
      };
    });
}

export const estDisparu = (animal: Pick<AnimalGalerie, "etat">) => animal.etat === "disparu" || animal.etat === "disparuNord";

/** Un milieu ne montre que les animaux qui y vivent encore : les disparus ont leur propre filtre. */
export function correspondAuFiltre(animal: AnimalGalerie, filtre: FiltreAnimaux): boolean {
  if (filtre === "tous") return true;
  if (filtre === "disparu") return estDisparu(animal);
  if (estDisparu(animal)) return false;
  if (filtre === "menace") return animal.etat === "VU" || animal.etat === "EN" || animal.etat === "CR";
  return animal.milieu === filtre;
}

export function filtrerAnimaux(animaux: AnimalGalerie[], filtre: FiltreAnimaux, recherche: string): AnimalGalerie[] {
  const mots = simplifier(recherche).split(/\s+/).filter(Boolean);
  return animaux.filter((animal) => correspondAuFiltre(animal, filtre) && mots.every((mot) => animal.cherche.includes(mot)));
}

/** Filtres qui ont au moins un animal, avec leur nombre. */
export const compterFiltres = (animaux: AnimalGalerie[]) =>
  FILTRES_ANIMAUX.map((filtre) => ({ filtre, nombre: animaux.filter((animal) => correspondAuFiltre(animal, filtre)).length })).filter((f) => f.nombre > 0);

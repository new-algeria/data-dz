/**
 * « Le cinéma algérien » (`cinema-algerien`) en galerie à chercher : textes dans la langue de la page, filtres et images.
 * Fonctions pures. L'ordre du fichier est gardé : le robot met d'abord les films qui ont une affiche ou une photo.
 */
import type { Ligne } from "./detecterVisuel";
import { nomPays } from "./medicaments";
import { motsCherchables, type Cherchable } from "./recherche-fiche";

type Langue = "fr" | "en" | "ar";

export const FILTRES_FILMS = ["tous", "primes", "guerre", "comedie", "policier", "documentaire", "realisatrices"] as const;
export type FiltreFilms = (typeof FILTRES_FILMS)[number];

export interface ImageFilm {
  /** Copie hébergée par le site. */
  adresse: string;
  /** Même image sur Wikimedia Commons, si la copie manque. */
  secours: string;
  fichier: string;
  auteur: string | null;
  licence: string | null;
}

export interface Film extends Cherchable {
  id: string;
  titre: string;
  /** Même film en arabe (en français sur la page arabe). */
  autreTitre: string;
  autreLangue: "ar" | "fr";
  annee: number;
  realisation: string;
  type: string;
  genres: string[];
  duree: number | null;
  pays: string[];
  prix: string[];
  realisatrice: boolean;
  affiche: (ImageFilm & { genre: "affiche" | "photo" }) | null;
  /** Sans image du film : portrait de la personne qui l'a réalisé, toujours présenté comme tel. */
  portrait: (ImageFilm & { nom: string }) | null;
  article: string | null;
}

const texte = (valeur: unknown): string => (valeur === null || valeur === undefined ? "" : String(valeur).trim());
const liste = (valeur: unknown, separateur: string) => texte(valeur).split(separateur).map((element) => element.trim()).filter(Boolean);
const entier = (valeur: unknown) => (texte(valeur) && Number.isFinite(Number(valeur)) ? Number(valeur) : null);

function image(ligne: Ligne, champ: string, prefixe: string, dossier: string, id: string): ImageFilm | null {
  const fichier = texte(ligne[champ]).replace(/^File:/, "");
  if (!fichier || !id) return null;
  return {
    adresse: `/cinema/${dossier}/${id}.webp`,
    secours: `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(fichier)}?width=500`,
    fichier,
    auteur: texte(ligne[`${prefixe}_auteur`]) || null,
    licence: texte(ligne[`${prefixe}_licence`]) || null,
  };
}

export function filmsDesLignes(lignes: Ligne[], langue: Langue): Film[] {
  return lignes
    .filter((ligne) => /^Q\d+$/.test(texte(ligne.wikidata)) && texte(ligne.titre))
    .map((ligne) => {
      const id = texte(ligne.wikidata);
      const [fr, en, ar] = [texte(ligne.titre), texte(ligne.titre_en), texte(ligne.titre_ar)];
      const titre = (langue === "ar" ? ar : langue === "en" ? en : fr) || fr;
      const autre = langue === "ar" ? fr : ar;
      const affiche = image(ligne, "wikimedia_commons", "image", "films", id);
      const portrait = affiche ? null : image(ligne, "portrait_commons", "portrait", "portraits", texte(ligne.portrait_wikidata));
      const article = texte(ligne.article);
      return {
        id,
        titre,
        autreTitre: autre === titre ? "" : autre,
        autreLangue: langue === "ar" ? "fr" : "ar",
        annee: Number(ligne.annee),
        realisation: texte(ligne.realisation),
        type: texte(ligne.type),
        genres: liste(ligne.genres, ","),
        duree: entier(ligne.duree_minutes),
        pays: liste(ligne.pays, ",").map((pays) => nomPays(pays, langue)),
        prix: liste(ligne.prix, " ; "),
        realisatrice: texte(ligne.realisatrice) === "oui",
        affiche: affiche && { ...affiche, genre: texte(ligne.image_genre) === "photo" ? "photo" : "affiche" },
        portrait: portrait && { ...portrait, nom: texte(ligne.portrait_nom) },
        article: /^https:\/\/fr\.wikipedia\.org\//.test(article) ? article : null,
        mots: motsCherchables([fr, en, ar].filter(Boolean).join(" "), [texte(ligne.realisation), texte(ligne.annee), texte(ligne.genres), texte(ligne.type)]),
      } satisfies Film;
    });
}

export function correspondAuFiltre(film: Film, filtre: FiltreFilms): boolean {
  switch (filtre) {
    case "tous":
      return true;
    case "primes":
      return film.prix.length > 0;
    case "guerre":
      return film.genres.includes("Guerre");
    case "comedie":
      return film.genres.some((genre) => genre.startsWith("Comédie"));
    case "policier":
      return film.genres.includes("Policier et thriller");
    case "documentaire":
      return film.type === "Documentaire";
    case "realisatrices":
      return film.realisatrice;
  }
}

/** Filtres qui ont au moins un film, avec leur nombre. */
export const compterFiltres = (films: Film[]) =>
  FILTRES_FILMS.map((filtre) => ({ filtre, nombre: films.filter((film) => correspondAuFiltre(film, filtre)).length })).filter(({ nombre }) => nombre > 0);

/** Clé de traduction d'un genre (« Policier et thriller » → « policier-et-thriller »). */
export const cleGenre = (genre: string) =>
  genre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-");

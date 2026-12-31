import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { actionVisuelle } from "./carte-catalogue";
import { cleGenre, compterFiltres, filmsDesLignes } from "./cinema";
import { genreRecherche } from "./genre-recherche";
import { chercher } from "./recherche-fiche";

const VIDE = { titre_ar: null, titre_en: null, type: "Fiction", format: "Long métrage", duree_minutes: null, genres: null, pays: "Algérie", realisatrice: "non", prix: null, origine_algerienne_selon: "Wikidata", imdb: null, article: null, wikimedia_commons: null, image_genre: null, image_auteur: null, image_licence: null, portrait_nom: null, portrait_wikidata: null, portrait_commons: null, portrait_auteur: null, portrait_licence: null };
const LIGNES = [
  { ...VIDE, titre: "La Bataille d'Alger", titre_ar: "معركة الجزائر", titre_en: "The Battle of Algiers", annee: 1966, realisation: "Gillo Pontecorvo", genres: "Guerre, Historique", pays: "Algérie, Italie", prix: "Lion d'or (Mostra de Venise 1966) ; Prix FIPRESCI (Mostra de Venise 1966)", duree_minutes: 121, wikidata: "Q784812", article: "https://fr.wikipedia.org/wiki/La_Bataille_d%27Alger", wikimedia_commons: "File:La bataille d'Alger film.jpg", image_genre: "affiche", image_licence: "Domaine public" },
  { ...VIDE, titre: "Papicha", titre_ar: "بابيشا", annee: 2019, realisation: "Mounia Meddour", realisatrice: "oui", genres: "Drame", wikidata: "Q63759286", portrait_nom: "Mounia Meddour", portrait_wikidata: "Q63759287", portrait_commons: "File:MOUNIA MEDDOUR CESAR 2020.jpg", portrait_auteur: "Georges Biard", portrait_licence: "CC BY-SA 3.0" },
  { ...VIDE, titre: "Omar Gatlato", annee: 1976, realisation: "Merzak Allouache", genres: "Comédie dramatique", wikidata: "Q3351860", article: "javascript:alert(1)" },
];

describe("galerie des films", () => {
  const films = filmsDesLignes(LIGNES, "fr");
  const ids = (terme: string) => chercher(films, terme).trouves.map(({ titre }) => titre);

  it("est reconnue à ses colonnes", () => {
    const noms = Object.keys(LIGNES[0]);
    expect(genreRecherche(noms)).toBe("films");
    expect(actionVisuelle({ ressources: [], versions: { numero: "1", nb_lignes: 234, publie_le: null, colonnes: noms.map((nom) => ({ nom, type: "texte" })) } })).toBe("films");
  });

  it("choisit l'affiche, sinon le portrait, sinon rien, et garde l'ordre du fichier", () => {
    expect(films.map((film) => film.id)).toEqual(["Q784812", "Q63759286", "Q3351860"]);
    expect(films[0].affiche).toMatchObject({ genre: "affiche", adresse: "/cinema/films/Q784812.webp", auteur: null, licence: "Domaine public" });
    expect(films[1]).toMatchObject({ affiche: null, portrait: { nom: "Mounia Meddour", adresse: "/cinema/portraits/Q63759287.webp" } });
    expect(films[2]).toMatchObject({ affiche: null, portrait: null, article: null });
  });

  it("montre chaque langue et coupe les listes", () => {
    expect(filmsDesLignes(LIGNES, "ar")[0]).toMatchObject({ titre: "معركة الجزائر", autreTitre: "La Bataille d'Alger" });
    expect(filmsDesLignes(LIGNES, "ar")[2]).toMatchObject({ titre: "Omar Gatlato", autreTitre: "" });
    expect(filmsDesLignes(LIGNES, "en")[0]).toMatchObject({ titre: "The Battle of Algiers", pays: ["Algeria", "Italy"] });
    expect(films[0].prix).toHaveLength(2);
  });

  it("se cherche par titre, dans toute langue, par réalisation et par année", () => {
    expect(ids("bataille")).toEqual(["La Bataille d'Alger"]);
    expect(ids("battle of algiers")).toEqual(["La Bataille d'Alger"]);
    expect(ids("معركة")).toEqual(["La Bataille d'Alger"]);
    expect(ids("allouache")).toEqual(["Omar Gatlato"]);
    expect(ids("alouache")).toEqual(["Omar Gatlato"]);
    expect(ids("2019")).toEqual(["Papicha"]);
    expect(ids("zzzzzz")).toEqual([]);
  });

  it("compte les filtres et traduit chaque genre", () => {
    expect(compterFiltres(films)).toEqual([
      { filtre: "tous", nombre: 3 },
      { filtre: "primes", nombre: 1 },
      { filtre: "guerre", nombre: 1 },
      { filtre: "comedie", nombre: 1 },
      { filtre: "realisatrices", nombre: 1 },
    ]);
    const genres = ["Guerre", "Historique", "Biographique", "Action", "Aventure", "Musical", "Western", "Romance", "Drame", "Comédie", "Comédie dramatique", "Policier et thriller", "Fantastique et horreur"];
    for (const langue of [fr, en, ar]) for (const genre of genres) expect(langue.visuel.films.genres).toHaveProperty(cleGenre(genre));
  });

  it("a des copies hébergées par le site", () => {
    expect(existsSync("public/cinema/films/Q784812.webp")).toBe(true);
  });
});

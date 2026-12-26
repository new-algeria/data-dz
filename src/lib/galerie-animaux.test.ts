import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { actionVisuelle } from "./carte-catalogue";
import { detecterDepuisLignes } from "./detecterVisuel";
import { animauxDesLignes, compterFiltres, estGalerieAnimaux, filtrerAnimaux, FILTRES_ANIMAUX, simplifier } from "./galerie-animaux";

const ligne = (champs: Record<string, unknown>) => ({
  id: "fennec",
  nom: "Fennec",
  nom_en: "Fennec fox",
  nom_ar: "الفنك",
  nom_scientifique: "Vulpes zerda",
  groupe: "Mammifère",
  milieu: "Sahara",
  situation: "Présent",
  zone: "Sahara",
  zone_en: "Sahara",
  zone_ar: "الصحراء",
  statut_uicn: "LC",
  description: "Le plus petit renard du monde.",
  description_en: "The smallest fox in the world.",
  description_ar: "أصغر ثعلب في العالم.",
  nb_signalements: 54,
  derniere_annee_signalement: 1977,
  wikimedia_commons: "File:Fennec Fox (9163009503).jpg",
  photo_auteur: "Daniel Ramirez",
  photo_licence: "CC BY 2.0",
  ...champs,
});
const LIGNES = [
  ligne({}),
  ligne({ id: "phoque-moine", nom: "Phoque moine", nom_ar: "فقمة الراهب", milieu: "Mer", statut_uicn: "VU" }),
  ligne({ id: "lion-de-l-atlas", nom: "Lion de l'Atlas", nom_ar: "أسد الأطلس", milieu: "Forêts et campagnes", situation: "Disparu d'Algérie", statut_uicn: "VU" }),
  ligne({ id: "leopard", nom: "Léopard", nom_ar: "النمر", milieu: "Forêts et campagnes", situation: "Disparu du Nord", statut_uicn: "VU" }),
  ligne({ id: "mouton", nom: "Mouton Ouled Djellal", nom_ar: "غنم أولاد جلال", milieu: "Auprès de l'homme", situation: "Domestique", statut_uicn: null, wikimedia_commons: null, nb_signalements: null }),
];
const ids = (animaux: { id: string }[]) => animaux.map((a) => a.id);

describe("galerie des animaux", () => {
  const animaux = animauxDesLignes(LIGNES, "fr");

  it("est reconnue à ses colonnes, avant tout graphique", () => {
    expect(estGalerieAnimaux(Object.keys(LIGNES[0]))).toBe(true);
    expect(estGalerieAnimaux(["nom_scientifique", "nb_occurrences_total", "statuts_iucn_source"])).toBe(false);
    expect(detecterDepuisLignes(LIGNES, "f1")).toEqual({ carte: null, graphique: { genre: "animaux", fichierId: "f1" } });
    const colonnes = Object.keys(LIGNES[0]).map((nom) => ({ nom, type: "string" }));
    expect(actionVisuelle({ ressources: [], versions: { numero: "1", nb_lignes: 74, publie_le: null, colonnes } })).toBe("animaux");
  });

  it("donne les textes dans la langue de la page, et le second nom", () => {
    expect(animaux[0]).toMatchObject({ nom: "Fennec", autreNom: "الفنك", autreLangue: "ar", photo: "/animaux/fennec.webp", signalements: 54, derniereAnnee: 1977 });
    expect(animauxDesLignes(LIGNES, "ar")[0]).toMatchObject({ nom: "الفنك", autreNom: "Fennec", autreLangue: "fr", texte: "أصغر ثعلب في العالم." });
    expect(animauxDesLignes(LIGNES, "en")[0]).toMatchObject({ nom: "Fennec fox", texte: "The smallest fox in the world." });
    expect(animaux[4]).toMatchObject({ photo: null, photoSecours: null, signalements: null, etat: null });
  });

  it("un disparu n'est montré ni dans son milieu, ni parmi les menacés", () => {
    expect(ids(filtrerAnimaux(animaux, "foret", ""))).toEqual([]);
    expect(ids(filtrerAnimaux(animaux, "menace", ""))).toEqual(["phoque-moine"]);
    expect(ids(filtrerAnimaux(animaux, "disparu", ""))).toEqual(["lion-de-l-atlas", "leopard"]);
    expect(animaux.map((a) => a.etat)).toEqual([null, "VU", "disparu", "disparuNord", null]);
    expect(compterFiltres(animaux)).toEqual([
      { filtre: "tous", nombre: 5 },
      { filtre: "sahara", nombre: 1 },
      { filtre: "mer", nombre: 1 },
      { filtre: "maison", nombre: 1 },
      { filtre: "menace", nombre: 1 },
      { filtre: "disparu", nombre: 2 },
    ]);
  });

  it("cherche dans les trois langues, sans accents ni hamza", () => {
    expect(ids(filtrerAnimaux(animaux, "tous", "leopard"))).toEqual(["leopard"]);
    expect(ids(filtrerAnimaux(animaux, "tous", "اسد"))).toEqual(["lion-de-l-atlas"]);
    expect(ids(filtrerAnimaux(animaux, "tous", "lion atlas"))).toEqual(["lion-de-l-atlas"]);
    expect(ids(filtrerAnimaux(animaux, "tous", "dragon"))).toEqual([]);
    expect(simplifier("Hérisson d'Algérie")).toBe("herisson d algerie");
  });

  it("chaque filtre et chaque état a son texte dans les trois langues", () => {
    for (const langue of [fr, en, ar]) {
      expect(Object.keys(langue.visuel.animaux.filtres).sort()).toEqual([...FILTRES_ANIMAUX].sort());
      for (const etat of ["LC", "NT", "VU", "EN", "CR", "disparu", "disparuNord"] as const) expect(langue.visuel.animaux.etats[etat]).toBeTruthy();
    }
  });

  it("les photos sont hébergées avec le site", () => {
    for (const id of ["fennec", "phoque-moine", "lion-de-l-atlas", "leopard", "chardonneret"]) expect(existsSync(`public/animaux/${id}.webp`), id).toBe(true);
  });
});

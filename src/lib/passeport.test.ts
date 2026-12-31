import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { detecterDepuisLignes } from "./detecterVisuel";
import { urlDrapeau } from "./drapeaux";
import { ACCES, compterAcces, COULEURS_ACCES, destinationsDesLignes, estPasseport, filtrerDestinations, type CarteMonde } from "./passeport";

const ligne = (code_iso2: string, pays: string, pays_en: string, pays_ar: string, acces: string, duree_jours: number | null = null, a_savoir: string | null = null) => ({
  code_iso2, pays, pays_en, pays_ar, acces, duree_jours, a_savoir, a_savoir_en: a_savoir && "In English", a_savoir_ar: null, a_confirmer: false,
});
const LIGNES = [
  ligne("FR", "France", "France", "فرنسا", "Visa avant le départ"),
  ligne("AE", "Émirats arabes unis", "United Arab Emirates", "الإمارات العربية المتحدة", "Visa avant le départ"),
  ligne("TN", "Tunisie", "Tunisia", "تونس", "Sans visa", 90),
  ligne("PS", "Palestine", "Palestine", "فلسطين", "Sans visa", null, "En pratique, on n'y entre pas librement."),
  ligne("MA", "Maroc", "Morocco", "المغرب", "Entrée restreinte"),
  ligne("JO", "Jordanie", "Jordan", "الأردن", "Visa à l'arrivée", 30),
];
const carte = JSON.parse(readFileSync("public/cartes/passeport.json", "utf8")) as CarteMonde;

describe("passeport algérien", () => {
  it("la donnée est reconnue à ses colonnes", () => {
    expect(estPasseport(Object.keys(LIGNES[0]))).toBe(true);
    expect(estPasseport(["pays", "acces"])).toBe(false);
    expect(detecterDepuisLignes(LIGNES, "destinations")).toEqual({ carte: null, graphique: { genre: "passeport", fichierId: "destinations" } });
  });

  it("range du plus simple au plus compliqué, dans la langue de la page", () => {
    expect(destinationsDesLignes(LIGNES, "fr").map((d) => d.code)).toEqual(["PS", "TN", "JO", "AE", "FR", "MA"]);
    const tunisie = destinationsDesLignes(LIGNES, "ar").find((d) => d.code === "TN");
    expect(tunisie).toMatchObject({ nom: "تونس", acces: "libre", jours: 90 });
    expect(destinationsDesLignes(LIGNES, "en").find((d) => d.code === "PS")?.note).toBe("In English");
    // Un libellé inconnu n'est jamais montré comme « sans visa ».
    expect(destinationsDesLignes([{ ...LIGNES[0], acces: "Autre" }], "fr")[0].acces).toBe("inconnu");
  });

  it("cherche dans les trois langues et par ville connue", () => {
    const destinations = destinationsDesLignes(LIGNES, "fr");
    const chercher = (terme: string) => filtrerDestinations(destinations, null, terme).map((d) => d.code);
    expect(chercher("emirats")).toEqual(["AE"]);
    expect(chercher("Dubaï")).toEqual(["AE"]);
    expect(chercher("morocco")).toEqual(["MA"]);
    expect(chercher("مغرب")).toEqual(["MA"]);
    expect(chercher("xyz")).toEqual([]);
    expect(filtrerDestinations(destinations, "libre", "")).toHaveLength(2);
    expect(compterAcces(destinations).map(({ acces, nombre }) => [acces, nombre])).toEqual([["libre", 2], ["arrivee", 1], ["visa", 2], ["restreint", 1]]);
    expect(new Set(ACCES.map((a) => COULEURS_ACCES[a])).size).toBe(ACCES.length);
  });

  it("carte : la Palestine et le Sahara occidental y sont, Israël jamais, et chaque pays a son drapeau", () => {
    const codes = carte.pays.map((p) => p.code);
    expect(codes).toHaveLength(201);
    expect(new Set(codes).size).toBe(201);
    for (const code of ["DZ", "PS", "EH", "SY"]) expect(codes).toContain(code);
    expect(codes).not.toContain("IL");
    expect(existsSync(`public${urlDrapeau("IL")}`)).toBe(false);
    for (const code of codes) expect(existsSync(`public${urlDrapeau(code)}`), code).toBe(true);
    for (const { code, centre } of carte.pays) expect(centre[0] >= 0 && centre[0] <= carte.largeur && centre[1] >= 0 && centre[1] <= carte.hauteur, code).toBe(true);
  });
});

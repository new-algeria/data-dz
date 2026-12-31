import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { adresseVoisine, azimutSoleil, conditionsCouleur, conditionsMaquette, etagesEstimes, FONDS_3D, GENRES_MAQUETTE, MAQUETTES, modele3DWilaya, modeles3D, PLATRES, rangerParType, SEUILS_HAUTEUR, TEINTE_INCONNUE, TEINTES_HAUTEUR, villeDuFichier, VILLES_PAR_WILAYA, suiviAvancement, VUES_VILLES } from "./batiments-3d";
import { actionVisuelle } from "./carte-catalogue";
import { ressourceATelecharger, telechargementsRessource } from "./fiche";
import { PRIX_AILLEURS, prixAilleurs } from "./prix-ailleurs";
import type { Fichier, Ressource } from "./types";

const fichier = (nom: string, format: string, tileset?: string): Fichier => ({
  id: `${nom}.${format}`, nom, format, principal: false, taille_octets: 10, url: "https://exemple.dz/a", url_telechargement: "https://exemple.dz/b", tileset,
});

describe("modèles 3D", () => {
  it("ne garde que les villes connues dont l'API donne le tileset, Alger d'abord", () => {
    const modeles = modeles3D([
      fichier("modele-3d-oran", "3tz", "https://exemple.dz/oran"),
      fichier("modele-3d-alger", "3tz", "https://exemple.dz/alger"),
      fichier("modele-3d-constantine", "3tz"),
      fichier("modele-3d-atlantide", "3tz", "https://exemple.dz/atlantide"),
      fichier("batiments-alger", "parquet"),
    ]);
    expect(modeles.map((m) => m.ville)).toEqual(["alger", "oran"]);
    expect(modeles[0].url).toBe("https://exemple.dz/alger");
    expect(modeles3D([])).toEqual([]);
  });

  it("page d'une wilaya : le modèle de sa ville, rien pour les autres ni sans adresse de lecture", () => {
    const ressource = (nom: string, tileset?: string) => ({ nom, fichiers: [{ format: "3tz", taille_octets: 10, url: "https://exemple.dz/a", tileset }] }) as unknown as Ressource;
    const ressources = [ressource("modele-3d-alger", "https://exemple.dz/alger"), ressource("modele-3d-oran", "https://exemple.dz/oran"), ressource("modele-3d-constantine")];
    expect(modele3DWilaya("31", ressources)).toMatchObject({ ville: "oran", url: "https://exemple.dz/oran" });
    expect(modele3DWilaya("25", ressources)).toBeNull();
    expect(modele3DWilaya("09", ressources)).toBeNull();
    expect(modele3DWilaya("16", undefined)).toBeNull();
    expect(Object.values(VILLES_PAR_WILAYA).sort()).toEqual(Object.keys(VUES_VILLES).filter((ville) => !MAQUETTES.has(ville)).sort());
  });

  it("donnée non publiée : la session est jointe à chaque modèle", () => {
    const jeton = async () => "jeton";
    const fichiers = [fichier("modele-3d-alger", "3tz", "https://exemple.dz/alger")];
    expect(modeles3D(fichiers, jeton)[0].jeton).toBe(jeton);
    expect(modeles3D(fichiers)[0].jeton).toBeUndefined();
  });

  it("chaque mode a son nom et sa mention ; le mode réaliste dit ce qui est illustratif et cite ses sources", () => {
    expect(FONDS_3D[0]).toBe("carte");
    for (const textes of [fr, en, ar]) {
      for (const fond of FONDS_3D) expect(textes.modele3d.fonds[fond] && textes.modele3d.credits[fond]).toBeTruthy();
      expect(textes.modele3d.credits.realiste).toMatch(/Copernicus Sentinel.*OpenStreetMap/s);
      expect(textes.modele3d.realiste.legende && textes.modele3d.realiste.note).toBeTruthy();
    }
    expect(fr.modele3d.realiste.legende).toContain("illustratives");
  });

  it("mode réaliste : le soleil éclaire la vue de départ et reste au sud", () => {
    for (const { cap } of Object.values(VUES_VILLES)) {
      const azimut = azimutSoleil(cap);
      expect(azimut).toBeGreaterThanOrEqual(100);
      expect(azimut).toBeLessThanOrEqual(260);
      // Jamais à contre-jour : le soleil n'est pas dans le quart de ciel que l'on regarde.
      expect(Math.cos(((azimut - cap) * Math.PI) / 180)).toBeLessThan(0);
    }
  });

  it("les fichiers du sol sont à la même adresse que le modèle", () => {
    expect(adresseVoisine("https://exemple.dz/3d/modele-3d-oran/0123456789abcdef/tileset.json", "sol.json")).toBe("https://exemple.dz/3d/modele-3d-oran/0123456789abcdef/sol.json");
  });

  it("chaque ville a sa vue, son nom dans les trois langues et ses deux images d'attente", () => {
    for (const ville of Object.keys(VUES_VILLES)) {
      for (const textes of [fr, en, ar]) expect(textes.modele3d.villes[ville as "alger"]).toBeTruthy();
      for (const theme of ["clair", "sombre"]) expect(existsSync(`public/modeles-3d/${ville}-${theme}.webp`), `${ville}-${theme}`).toBe(true);
    }
  });

  it("colore du plus bas au plus haut, une hauteur inconnue à part", () => {
    for (const [teintes, inconnue] of [[TEINTES_HAUTEUR.light, TEINTE_INCONNUE.light], [TEINTES_HAUTEUR.dark, TEINTE_INCONNUE.dark], [PLATRES, "#FFFFFF"]] as const) {
      const conditions = conditionsCouleur(teintes, inconnue);
      expect(teintes).toHaveLength(SEUILS_HAUTEUR.length + 1);
      expect(conditions[0][0]).toBe("${hauteur} === undefined");
      expect(conditions[conditions.length - 1][0]).toBe("true");
      expect(new Set(conditions.map(([, couleur]) => couleur)).size).toBe(conditions.length);
    }
  });

  it("maquette : une couleur par genre, et ses textes dans les trois langues", () => {
    for (const theme of ["light", "dark"] as const) {
      const conditions = conditionsMaquette(theme);
      expect(conditions.map(([condition]) => condition)).toEqual(["${genre} === 1", "${genre} === 2", "${genre} === 3", "${genre} === 4", "true"]);
      expect(new Set(conditions.map(([, couleur]) => couleur)).size).toBe(GENRES_MAQUETTE.length);
    }
    for (const ville of MAQUETTES) expect(VUES_VILLES[ville].altitude).toBeGreaterThan(0);
    for (const { modele3d } of [fr, en, ar]) {
      expect(Object.values(modele3d.maquette).every(Boolean)).toBe(true);
      expect(modele3d.maquette.credit).toContain("OpenStreetMap");
    }
  });

  it("donne un nombre d'étages prudent", () => {
    expect([2, 4, 7, 13.4, 31].map(etagesEstimes)).toEqual([1, 1, 2, 4, 10]);
  });
});

describe("fiche d'une donnée 3D", () => {
  const ressource = (nom: string, formats: string[]): Ressource => ({
    nom, principal: false,
    fichiers: formats.map((format) => ({ format, taille_octets: 10, url: `https://exemple.dz/${nom}?format=${format}&inline=1` })),
    telechargements: [{ format: "csv", natif: false, url: "https://exemple.dz/csv" }],
  });

  it("« Voir en 3D » passe avant la carte des contours", () => {
    const ressources = [ressource("contours", ["geojson"]), ressource("modele-3d-alger", ["3tz"])];
    expect(actionVisuelle({ ressources: ressources.slice(1), versions: null })).toBe("3d");
    expect(actionVisuelle({ ressources, versions: null })).toBe("3d");
    expect(actionVisuelle({ ressources: ressources.slice(0, 1), versions: null })).toBe("carte");
    expect(actionVisuelle({ ressources, versions: null, diffusion_restreinte: true })).toBeNull();
  });

  it("un fichier binaire se télécharge tel quel, sans fausse conversion", () => {
    expect(telechargementsRessource(ressource("modele-3d-alger", ["3tz"]))).toEqual([{ format: "3tz", natif: true, url: "https://exemple.dz/modele-3d-alger?format=3tz" }]);
    expect(telechargementsRessource(ressource("batiments-alger", ["parquet"])).map((t) => t.format)).toEqual(["parquet"]);
  });

  it("« Télécharger » s'ouvre sur la maquette GLB, que Blender et SketchUp lisent, jamais sur le modèle fait pour le web", () => {
    const modele = { ...ressource("modele-3d-alger", ["3tz"]), principal: true };
    const maquette = ressource("centre-alger", ["glb", "obj", "stl"]);
    expect(ressourceATelecharger([modele, maquette])?.nom).toBe("centre-alger");
    expect(ressourceATelecharger([modele])?.nom).toBe("modele-3d-alger");
    const tableau = { ...ressource("pharmacies", ["json"]), principal: true };
    expect(ressourceATelecharger([maquette, tableau])?.nom).toBe("pharmacies");
    expect(telechargementsRessource(maquette).map((t) => t.format)).toEqual(["glb", "obj", "stl"]);
  });

  it("range les fichiers par type, puis par ville, et laisse les autres données tranquilles", () => {
    const lire = (r: Ressource) => ({ nom: r.nom, formats: r.fichiers.map((f) => f.format) });
    const melange = [ressource("modele-3d-alger", ["3tz"]), ressource("centre-alger", ["glb"]), ressource("centre-bejaia", ["glb", "stl"]), ressource("centre-oran", ["glb"]), ressource("modele-3d-bejaia", ["3tz"]), ressource("notes", ["pdf"])];
    expect(rangerParType(melange, lire)?.map(({ type, elements }) => [type, ...elements.map((r) => r.nom)])).toEqual([
      ["maquettes", "centre-alger", "centre-oran", "centre-bejaia"],
      ["web", "modele-3d-alger", "modele-3d-bejaia"],
      ["autres", "notes"],
    ]);
    expect(rangerParType([ressource("pharmacies", ["json", "geojson"])], lire)).toBeNull();
    expect(["modele-3d-oran", "centre-bejaia", "casbah-maquette", "communes"].map(villeDuFichier)).toEqual(["oran", "bejaia", "casbah", null]);
  });

  it("prix ailleurs : seulement avec la maquette comparable, toujours daté, et écrit dans les trois langues", () => {
    expect(prixAilleurs("batiments-3d", [ressource("modele-3d-alger", ["3tz"])])).toBeNull();
    expect(prixAilleurs("batiments-3d", [ressource("centre-alger", ["glb"])])).toMatchObject({ min: 29, max: 399 });
    expect(prixAilleurs("pharmacies", [ressource("x", ["glb"])])).toBeNull();
    for (const [slug, prix] of Object.entries(PRIX_AILLEURS)) {
      expect(prix.releve).toMatch(/^20\d\d-(0[1-9]|1[0-2])$/);
      expect(prix.min).toBeLessThan(prix.max);
      for (const { fiche } of [fr, en, ar]) {
        expect((fiche.gratuit as Record<string, string>)[slug]).toMatch(/\{\{min\}\}.*\{\{max\}\}/);
        expect(fiche.gratuit.releve).toContain("{{date}}");
      }
    }
  });

  it("la progression n'avance que vers la fin, même si la file grandit", () => {
    const avancer = suiviAvancement();
    expect([avancer(0), avancer(10), avancer(5), avancer(20), avancer(2), avancer(0)]).toEqual([0, 0, 0.5, 0.5, 0.9, 0.97]);
  });
});

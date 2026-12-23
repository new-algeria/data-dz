import { describe, expect, it } from "vitest";
import {
  cadrerWilaya, cheminQuestion, codeAppel, couleurEchelle, extraitJson, jetonsJson, lireAnnees, lirePoints, lireWilayas, position, QUESTIONS_API,
} from "./essai-api";
import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";

const question = (id: string) => QUESTIONS_API.find((element) => element.id === id)!;

describe("cheminQuestion", () => {
  it("garde une adresse lisible", () => {
    expect(cheminQuestion(question("pharmacies"), { code: "31", nom: "Oran" })).toBe("/v1/datasets/pharmacies/data?wilaya=31&fields=name,commune,lat,lng&limit=1000");
    expect(cheminQuestion(question("vie"))).toBe("/v1/datasets/population-ages-algerie/data?q=esperance+de+vie+a+la+naissance&limit=1000");
  });
  it("retire les accents et encode le nom de la wilaya", () => {
    expect(cheminQuestion(question("chaleur"), { code: "34", nom: "Bordj Bou Arréridj" })).toContain("q=bordj+bou+arreridj&");
  });
});

it("codeAppel reprend l'adresse exacte dans les trois langages", () => {
  for (const langage of ["curl", "javascript", "python"] as const) expect(codeAppel("https://x.dz/a?b=1", langage)).toContain('"https://x.dz/a?b=1"');
});

describe("lecture des réponses", () => {
  it("ignore les points sans coordonnées", () => {
    expect(lirePoints([{ name: null, commune: "Oran", lat: 35.7, lng: -0.6 }, { name: "A", lat: null, lng: 1 }])).toEqual([{ nom: "", commune: "Oran", lat: 35.7, lon: -0.6 }]);
  });
  it("trie les années, garde les zéros, ignore les absences et marque les projections", () => {
    expect(
      lireAnnees([{ annee: 2025, valeur: 76.7, type: "projection" }, { annee: 1950, valeur: 0, type: "estimation" }, { annee: 1951, valeur: null }], "valeur")
    ).toEqual([{ annee: 1950, valeur: 0 }, { annee: 2025, valeur: 76.7, projection: true }]);
  });
  it("lit les codes de wilaya sur deux chiffres", () => {
    expect(lireWilayas([{ code_wilaya: 1, v: 10 }, { code_wilaya: "31", v: 5 }, { v: 3 }], "v")).toEqual([{ code: "01", valeur: 10 }, { code: "31", valeur: 5 }]);
  });
});

it("position et couleurEchelle restent dans les bornes", () => {
  expect(position(5, 5, 5)).toBe(0.5);
  expect(position(12, 0, 10)).toBe(1);
  expect(couleurEchelle(0, ["#000000", "#ffffff"])).toBe("rgb(0,0,0)");
  expect(couleurEchelle(0.5, ["#000000", "#ffffff"])).toBe("rgb(128,128,128)");
  expect(couleurEchelle(2, ["#000000", "#808080", "#ffffff"])).toBe("rgb(255,255,255)");
});

describe("cadrerWilaya", () => {
  const carre = { geometry: { type: "Polygon", coordinates: [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 0]]] } };
  it("centre la forme et garde le nord en haut", () => {
    const cadre = cadrerWilaya([carre], 400, 200, 10)!;
    const [x, nord] = cadre.projeter(1, 2);
    const [, sud] = cadre.projeter(1, 0);
    expect(x).toBeCloseTo(200);
    expect(nord).toBeCloseTo(10);
    expect(sud).toBeCloseTo(190);
    expect(cadre.chemins).toHaveLength(1);
  });
  it("ne dessine rien sans contour", () => expect(cadrerWilaya([], 400, 200)).toBeNull());
});

describe("JSON", () => {
  it("coupe la liste sans toucher à la pagination", () => {
    expect(JSON.parse(extraitJson({ fichier: "f", data: [1, 2, 3, 4], pagination: { total: 4 } }, 2))).toEqual({ fichier: "f", data: [1, 2], pagination: { total: 4 } });
  });
  it("colore sans rien perdre du texte", () => {
    const json = JSON.stringify({ a: "x: \"1\"", b: -1.5, c: null }, null, 2);
    const jetons = jetonsJson(json);
    expect(jetons.map((jeton) => jeton.texte).join("")).toBe(json);
    expect(jetons.filter((jeton) => jeton.genre === "cle")).toHaveLength(3);
    expect(jetons.filter((jeton) => jeton.genre === "nombre").map((jeton) => jeton.texte)).toEqual(["-1.5"]);
  });
});

it("chaque question a ses textes dans les trois langues", () => {
  for (const locale of [fr, en, ar])
    for (const { id } of QUESTIONS_API) {
      const textes = (locale.pageApi.essai.questions as Record<string, { question?: string; reponse?: string }>)[id];
      expect(textes?.question).toBeTruthy();
      expect(textes?.reponse).toBeTruthy();
    }
});

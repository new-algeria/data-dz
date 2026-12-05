import { afterEach, describe, expect, it, vi } from "vitest";
import { aColonneImage, champImage, chargerImagesObjets, cleReference, fichierCommons, lireP18, qidValide, referenceImage, valeursRepetees } from "./images-objets";

describe("qidValide", () => {
  it("accepte un identifiant seul", () => {
    expect(qidValide("Q500367")).toBe("Q500367");
    expect(qidValide(" Q42 ")).toBe("Q42");
  });
  it("refuse le reste", () => {
    for (const v of ["Q0", "q42", "Q1;Q2", "P18", "", null, 42]) expect(qidValide(v)).toBeNull();
  });
});

describe("fichierCommons", () => {
  it("lit les trois écritures", () => {
    expect(fichierCommons("File:Gare d'Oran.jpg")).toBe("Gare d'Oran.jpg");
    expect(fichierCommons("https://commons.wikimedia.org/wiki/File:Gare_d%27Oran.jpg")).toBe("Gare d'Oran.jpg");
    expect(fichierCommons("https://upload.wikimedia.org/wikipedia/commons/a/ab/Stade_5_Juillet.JPG")).toBe("Stade 5 Juillet.JPG");
    expect(fichierCommons("https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Stade.png/320px-Stade.png")).toBe("Stade.png");
  });
  it("ignore catégories, autres sites et fichiers qui ne sont pas des images", () => {
    expect(fichierCommons("Category:BADR")).toBeNull();
    expect(fichierCommons("https://exemple.dz/photo.jpg")).toBeNull();
    expect(fichierCommons("File:Plan.pdf")).toBeNull();
    // Drapeaux des pays (donnée partenaires-algerie) : SVG, que Commons rend en PNG pour les vignettes.
    expect(fichierCommons("File:Flag of South Korea.svg")).toBe("Flag of South Korea.svg");
    expect(fichierCommons("pas une url")).toBeNull();
  });
});

describe("referenceImage", () => {
  it("préfère le fichier Commons, sinon Wikidata", () => {
    expect(referenceImage({ wikidata: "Q1", wikimedia_commons: "File:A.jpg" })).toEqual({ fichier: "A.jpg" });
    expect(referenceImage({ wikidata: "Q1", wikimedia_commons: "Category:A" })).toEqual({ wikidata: "Q1" });
  });
  it("ignore marque, exploitant et valeurs répétées", () => {
    expect(referenceImage({ "brand:wikidata": "Q1", "operator:wikidata": "Q2" })).toBeNull();
    expect(referenceImage({ wikidata: "Q12218510" }, new Set(["Q12218510"]))).toBeNull();
    expect(referenceImage(null)).toBeNull();
  });
  it("lit refs.wikidata (GeoAlgeria)", () => {
    expect(referenceImage({ name: "Boukadir", refs: { osm: "node/4273180789", wikidata: "Q118134311" } })).toEqual({ wikidata: "Q118134311" });
  });
});

describe("valeursRepetees", () => {
  it("repère une valeur portée par trop d'objets", () => {
    const lignes = [{ wikidata: "Q9" }, { wikidata: "Q9" }, { wikidata: "Q9" }, { wikidata: "Q1" }, { wikidata: "Q1" }];
    expect([...valeursRepetees(lignes)]).toEqual(["Q9"]);
    expect([...valeursRepetees(lignes, 2)].sort()).toEqual(["Q1", "Q9"]);
  });
  it("compte un objet sur plusieurs lieux une seule fois", () => {
    const lignes = ["Timimoun", "Adrar", "In Salah"].map((lieu) => ({ nom: "Foggaras", lieu, wikidata: "Q5" }));
    expect(valeursRepetees(lignes).size).toBe(0);
  });
  it("lit aussi refs.wikidata", () => {
    expect([...valeursRepetees([1, 2, 3].map((i) => ({ name: `Gare ${i}`, refs: { wikidata: "Q7" } })))]).toEqual(["Q7"]);
  });
});

describe("aColonneImage", () => {
  it("ne compte que les colonnes exactes, à la racine ou dans refs", () => {
    expect(aColonneImage([{ nom: "A", wikidata: "Q1" }])).toBe(true);
    expect(aColonneImage([{ nom: "A", refs: { osm: "node/1", wikidata: "Q1" } }])).toBe(true);
    expect(aColonneImage([{ "brand:wikidata": "Q1", "operator:wikidata": "Q2" }])).toBe(false);
  });
});

describe("champImage", () => {
  it("lit refs en objet ou en texte JSON (propriétés MapLibre)", () => {
    expect(champImage({ refs: { osm: "node/1", wikidata: "Q118134311" } }, "wikidata")).toBe("Q118134311");
    expect(champImage({ refs: '{"osm":"node/1","wikidata":"Q118134311"}' }, "wikidata")).toBe("Q118134311");
    expect(champImage({ refs: "{abîmé" }, "wikidata")).toBeNull();
    expect(champImage({ wikidata: "Q1", refs: { wikidata: "Q2" } }, "wikidata")).toBe("Q1");
  });
});

describe("lireP18", () => {
  it("prend le rang préféré et jamais un rang déprécié", () => {
    const p18 = (fichier: string, rank = "normal") => ({ rank, mainsnak: { datavalue: { value: fichier } } });
    const resultat = lireP18({
      entities: {
        Q1: { claims: { P18: [p18("A.jpg"), p18("B.jpg", "preferred")] } },
        Q2: { claims: { P18: [p18("C.jpg", "deprecated")] } },
        Q3: { claims: {} },
      },
    });
    expect([...resultat]).toEqual([["Q1", "B.jpg"]]);
  });
});

describe("chargerImagesObjets", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("relie Wikidata, Commons et les crédits", async () => {
    const fetchSimule = vi.fn(async (url: string) => {
      if (url.includes("wikidata.org")) {
        return new Response(JSON.stringify({ entities: { Q1: { claims: { P18: [{ mainsnak: { datavalue: { value: "Gare.jpg" } } }] } }, Q2: { claims: {} } } }));
      }
      return new Response(
        JSON.stringify({
          query: {
            pages: [
              {
                title: "File:Gare.jpg",
                imageinfo: [{ thumburl: "https://upload.wikimedia.org/g.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:Gare.jpg", extmetadata: { Artist: { value: "<a>Amine</a>" }, LicenseShortName: { value: "CC BY-SA 4.0" } } }],
              },
            ],
          },
        })
      );
    });
    vi.stubGlobal("fetch", fetchSimule);
    const photos = await chargerImagesObjets([{ wikidata: "Q1" }, { wikidata: "Q2" }]);
    expect(photos.size).toBe(1);
    const photo = photos.get(cleReference({ wikidata: "Q1" }));
    expect(photo).toMatchObject({ vignette: "https://upload.wikimedia.org/g.jpg", auteur: "Amine", licence: "CC BY-SA 4.0" });
  });

  it("sans Wikidata, aucune photo et aucune erreur ; sans Commons, la photo reste avec son lien", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 429 })));
    expect((await chargerImagesObjets([{ wikidata: "Q1" }])).size).toBe(0);
    const photo = (await chargerImagesObjets([{ fichier: "A b.jpg" }], 96)).get("F:A b.jpg");
    expect(photo?.vignette).toBe("https://commons.wikimedia.org/wiki/Special:FilePath/A_b.jpg?width=96");
    expect(photo?.page).toContain("File:A_b.jpg");
  });
});

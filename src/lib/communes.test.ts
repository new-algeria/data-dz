import { describe, expect, it } from "vitest";
import lignes from "./communes.json";
import { chercherCommunes, communeDeLAdresse, depuisListe, slugCommune, zoneCommune } from "./communes";
import { WILAYAS_CONNUES } from "./wilayas";

const communes = depuisListe(lignes as (string | number)[][]);
const chercher = (terme: string, approche = false) => chercherCommunes(communes, terme, { approche }).map((c) => `${c.code} ${c.nom.fr}`);

describe("liste des communes", () => {
  it("contient les 1 541 communes, réparties dans les 69 wilayas", () => {
    expect(communes).toHaveLength(1541);
    expect(new Set(communes.map((c) => c.code))).toEqual(new Set(WILAYAS_CONNUES.map((w) => w.code)));
  });
  it("donne à chaque commune une adresse unique dans sa wilaya", () => {
    expect(new Set(communes.map(zoneCommune)).size).toBe(1541);
  });
});

describe("chercherCommunes", () => {
  it("trouve une commune sans accents, en arabe ou par un mot du nom", () => {
    expect(chercher("nedroma")).toEqual(["13 Nédroma"]);
    expect(chercher("ندرومة")).toEqual(["13 Nédroma"]);
    expect(chercher("ezzouar")).toEqual(["16 Bab Ezzouar"]);
  });
  it("propose les homonymes, la plus peuplée d'abord", () => {
    expect(chercher("el eulma")).toEqual(["19 El Eulma", "23 El Eulma"]);
    expect(chercher("eulma")[0]).toBe("19 El Eulma");
  });
  it("ne répète pas le nom de la wilaya", () => {
    expect(chercher("tlemcen")).toEqual([]);
    expect(chercher("oran")).toEqual([]);
  });
  it("ignore une recherche trop courte, un numéro et une question sur des données", () => {
    for (const terme of ["", "ne", "16", "160", "pharmacies nedroma", "santé", "écoles"]) expect(chercher(terme), terme).toEqual([]);
  });
  it("tolère une autre écriture seulement si on le demande", () => {
    expect(chercher("babezzouar")).toEqual([]);
    expect(chercher("babezzouar", true)).toEqual(["16 Bab Ezzouar"]);
    expect(chercher("nadroma", true)).toEqual(["13 Nédroma"]);
    expect(chercher("electricite", true)).toEqual([]);
  });
});

describe("communeDeLAdresse", () => {
  it("n'accepte qu'une commune de la wilaya affichée", () => {
    expect(communeDeLAdresse(communes, "13", "nedroma")?.nom.fr).toBe("Nédroma");
    expect(communeDeLAdresse(communes, "31", "nedroma")).toBeNull();
    expect(communeDeLAdresse(communes, "13", "tlemcen")).toBeNull();
    expect(communeDeLAdresse(communes, "13", null)).toBeNull();
    expect(slugCommune({ nom: { fr: "Bab Ezzouar", ar: "" } })).toBe("bab-ezzouar");
  });
});

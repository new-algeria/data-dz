import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FeatureCollection } from "geojson";
import { agencesDe, avecLogosBanques, BANQUES, banqueDe, compterBanques, nomBanque, PROPRIETE_BANQUE, urlLogoBanque } from "@/lib/logos-banques";
import { champsLisibles } from "@/lib/carte";

const osm = (proprietes: Record<string, unknown>) => banqueDe({ amenity: "bank", ...proprietes });

describe("banqueDe", () => {
  it("lit l'identifiant de la banque dans le fichier GeoAlgeria", () => {
    expect(banqueDe({ bank_id: "badr", name: "Ksar Chellala" })).toBe("badr");
    expect(banqueDe({ bank_id: "inconnue" })).toBeNull();
    expect(banqueDe({ bank_id: "toString" })).toBeNull();
  });
  it("reconnaît les écritures d'OpenStreetMap, en français et en arabe", () => {
    expect(osm({ "brand:wikidata": "Q2883410" })).toBe("bna");
    expect(osm({ name: "Banque de l’Agriculture et du Développement Rural" })).toBe("badr");
    expect(osm({ name: "القرض الشعبي الجزائري" })).toBe("cpa");
    expect(osm({ name: "Banque Extèrieure d'Algérie" })).toBe("bea");
    expect(banqueDe({ amenity: "atm", operator: "Algérie Poste" })).toBe("poste");
  });
  it("ne confond pas la Banque d'Algérie avec les autres", () => {
    expect(osm({ name: "Banque d'Algérie" })).toBe("banquealgerie");
    expect(osm({ name: "بنك الجزائر" })).toBe("banquealgerie");
    expect(osm({ name: "بنك الجزائر الخارجي" })).toBe("bea");
    expect(osm({ name: "بنك الخليج الجزائر" })).toBe("agb");
  });
  it("ne devine jamais : ni un autre lieu, ni une banque inconnue", () => {
    expect(osm({ name: "HBK carrières p1" })).toBeNull();
    expect(osm({})).toBeNull();
    expect(banqueDe({ amenity: "pharmacy", name: "Pharmacie CPA" })).toBeNull();
    expect(banqueDe({ name: "BNA" })).toBeNull();
  });
});

describe("logos", () => {
  it("chaque logo annoncé existe", () => {
    for (const cle of Object.keys(BANQUES)) {
      const url = urlLogoBanque(cle);
      if (url) expect(existsSync(`public${url}`), url).toBe(true);
    }
  });
  it("marque les agences reconnues sans toucher aux données d'origine", () => {
    const point = (properties: Record<string, unknown>) => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [3, 36] }, properties });
    const donnees: FeatureCollection = { type: "FeatureCollection", features: [point({ bank_id: "cpa", name: "Agence Constantine" }), point({ name: "Autre" })] };
    const resultat = avecLogosBanques(donnees);
    const [agence, autre] = (resultat.donnees as FeatureCollection).features;
    expect(agence.properties?.[PROPRIETE_BANQUE]).toBe("cpa");
    expect(resultat.banques).toEqual(["cpa"]);
    expect(autre).toBe(donnees.features[1]);
    expect(donnees.features[0].properties).not.toHaveProperty(PROPRIETE_BANQUE);
    // La clé technique n'apparaît jamais comme un champ de la popup.
    expect(champsLisibles(agence.properties ?? {}, "fr")).toEqual([["name", "Agence Constantine"]]);
  });
  it("laisse les autres cartes telles quelles", () => {
    const donnees: FeatureCollection = { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: [3, 36] }, properties: { name: "École" } }] };
    expect(avecLogosBanques(donnees)).toEqual({ donnees, banques: [] });
  });
  it("donne le nom dans la langue de la page", () => {
    expect(nomBanque("cpa", "fr")).toBe("CPA");
    expect(nomBanque("cpa", "ar")).toBe("القرض الشعبي الجزائري");
  });
  it("compte les agences par banque et n'en garde qu'une", () => {
    const agence = (bank_id: string) => ({ type: "Feature" as const, geometry: { type: "Point" as const, coordinates: [3, 36] }, properties: { bank_id } });
    const donnees: FeatureCollection = { type: "FeatureCollection", features: [agence("agb"), agence("bna"), agence("bna"), agence("inconnue")] };
    expect(compterBanques([donnees])).toEqual([{ cle: "bna", nombre: 2 }, { cle: "agb", nombre: 1 }]);
    expect(agencesDe(donnees, "bna").features).toHaveLength(2);
    expect(agencesDe(donnees, "cpa").features).toEqual([]);
  });
});

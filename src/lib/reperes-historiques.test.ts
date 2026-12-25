import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { anneesCourbe, ecarterPastilles, graduationsAnnees, IDS_REPERES, placerEtiquettes, reperesCourbe, REPERES_MAX } from "./reperes-historiques";

const ids = (...args: Parameters<typeof reperesCourbe>) => reperesCourbe(...args).map((repere) => repere.id);

describe("reperesCourbe", () => {
  it("choisit les repères selon le thème, dans l'ordre du temps", () => {
    expect(ids("population-ages-algerie", "administratif", 1950, 2100)).toEqual(["guerreLiberation", "independance", "decennieNoire", "covid"]);
    expect(ids("petrole-gaz-algerie", "energie", 1973, 2025)).toEqual(["petrole1986", "decennieNoire", "petrole2014", "covid"]);
    expect(ids("equipe-algerie-foot-m", "sport-jeunesse", 1963, 2026)).toEqual(["mondial1982", "can1990", "decennieNoire", "mondial2014", "can2019", "covid"]);
    expect(ids("seismes-algerie", "environnement", 1973, 2026)).toEqual(["seismeElAsnam", "seismeBoumerdes"]);
  });

  it("n'en propose pas hors sujet ni sur une courbe de moins de 15 ans", () => {
    expect(ids("vegetation-wilayas", "environnement", 2001, 2025)).toEqual([]);
    expect(ids("x", null, 1950, 2025)).toEqual([]);
    expect(ids("alimentation-algerie", "agriculture", 2010, 2024)).toEqual([]);
    expect(ids("x", "agriculture", 2010, 2025)).toEqual(["covid"]);
  });

  it("garde 6 repères au plus, les plus importants", () => {
    const tous = ids("x", "economie", 1950, 2025);
    expect(tous).toHaveLength(REPERES_MAX);
    expect(tous).not.toContain("petrole2014");
  });

  it("retire une période à peine visible et une date au bord", () => {
    expect(ids("x", "economie", 1961, 2025)).not.toContain("guerreLiberation");
    expect(ids("x", "administratif", 1962, 2025)).toEqual(["decennieNoire", "covid"]);
    expect(ids("x", "administratif", 1997, 2020)).toEqual(["decennieNoire"]);
    expect(ids("x", "administratif", 1998, 2020)).toEqual([]);
  });

  it("a un nom et une date dans les trois langues", () => {
    for (const langue of [fr, en, ar]) {
      expect(Object.keys(langue.visuel.reperes.liste).sort()).toEqual([...IDS_REPERES].sort());
      for (const repere of Object.values(langue.visuel.reperes.liste)) expect(repere.nom && repere.date).toBeTruthy();
    }
  });
});

describe("axe des années", () => {
  it("ne reconnaît que les courbes annuelles", () => {
    expect(anneesCourbe([{ temps: "1960", tri: 1960 }, { temps: "2025", tri: 2025 }])).toEqual([1960, 2025]);
    expect(anneesCourbe([{ temps: "2020-01", tri: 1 }, { temps: "2020-02", tri: 2 }])).toBeNull();
    expect(anneesCourbe([{ temps: "1960", tri: 1960 }])).toBeNull();
  });

  it("donne des graduations rondes", () => {
    expect(graduationsAnnees(1961, 2025, 14)).toEqual([1965, 1970, 1975, 1980, 1985, 1990, 1995, 2000, 2005, 2010, 2015, 2020, 2025]);
    expect(graduationsAnnees(1950, 2100, 14)).toEqual([1960, 1980, 2000, 2020, 2040, 2060, 2080, 2100]);
    expect(graduationsAnnees(1961, 2025, 4)).toEqual([1980, 2000, 2020]);
  });
});

describe("placement des noms", () => {
  const chevauche = (etiquettes: { largeur: number }[], places: { gauche: number; rang: number }[]) =>
    places.some((a, i) => places.some((b, j) => i < j && a.rang === b.rang && a.gauche < b.gauche + etiquettes[j].largeur && b.gauche < a.gauche + etiquettes[i].largeur));

  it("tient sur un rang quand il y a la place", () => {
    const etiquettes = [100, 400, 700].map((centre) => ({ centre, largeur: 120 }));
    expect(placerEtiquettes(etiquettes, 800)).toEqual([40, 340, 640].map((gauche) => ({ gauche, rang: 0 })));
  });

  it("ne chevauche jamais et reste dans le cadre, même serré", () => {
    const etiquettes = [60, 75, 130, 260, 300, 590].map((centre) => ({ centre, largeur: 150 }));
    const places = placerEtiquettes(etiquettes, 600);
    expect(places).toHaveLength(6);
    expect(chevauche(etiquettes, places)).toBe(false);
    expect(places.every(({ gauche }) => gauche >= 0 && gauche + 150 <= 600)).toBe(true);
  });

  it("écarte les pastilles sans sortir du cadre", () => {
    expect(ecarterPastilles([10, 12, 100], 22, 0, 110)).toEqual([10, 32, 100]);
    expect(ecarterPastilles([80, 95, 100], 22, 0, 100)).toEqual([56, 78, 100]);
  });
});

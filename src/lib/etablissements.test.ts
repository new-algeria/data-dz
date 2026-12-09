import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import {
  cheminLogo,
  ecolesDesSeries,
  FAMILLES_ETABLISSEMENT,
  initialesEtablissement,
  lireCodesMesrs,
  problemeLogo,
  regrouperParFamille,
  serieSuivante,
  type EtablissementAvecCodes,
} from "./etablissements";

const ecole = (id: string, sigle: string, famille: EtablissementAvecCodes["famille"], codes: string[]): EtablissementAvecCodes => ({
  id,
  nom: `École ${sigle}`,
  sigle,
  famille,
  codes_mesrs: codes,
});

describe("initialesEtablissement", () => {
  it("prend le sigle, sans le suffixe de ville", () => {
    expect(initialesEtablissement({ nom: "École supérieure en informatique de Sidi Bel Abbès", sigle: "ESI-SBA" })).toBe("ESI");
    expect(initialesEtablissement({ nom: "x", sigle: "usthb" })).toBe("USTHB");
  });
  it("sans sigle, les initiales des mots utiles", () => {
    expect(initialesEtablissement({ nom: "Université des sciences et de la technologie", sigle: null })).toBe("UST");
    expect(initialesEtablissement({ nom: "X", sigle: "" })).toBe("X");
  });
});

describe("lireCodesMesrs", () => {
  it("met en majuscules, écarte les codes invalides et les doublons", () => {
    expect(lireCodesMesrs("p04, P42 ; w93 P04 trop-long ?")).toEqual(["P04", "P42", "W93"]);
    expect(lireCodesMesrs("")).toEqual([]);
  });
});

describe("problemeLogo", () => {
  it("refuse le SVG et les fichiers de plus de 512 Ko", () => {
    expect(problemeLogo({ type: "image/svg+xml", size: 100 })).toBe("format");
    expect(problemeLogo({ type: "image/png", size: 600 * 1024 })).toBe("taille");
    expect(problemeLogo({ type: "image/webp", size: 80 * 1024 })).toBeNull();
  });
});

describe("cheminLogo", () => {
  it("ne garde que les URL du bucket des logos", () => {
    expect(cheminLogo("https://x.supabase.co/storage/v1/object/public/logos-etablissements/abc/logo-1.png")).toBe("abc/logo-1.png");
    expect(cheminLogo("https://x.supabase.co/storage/v1/object/public/reutilisations/abc/p.webp")).toBeNull();
    expect(cheminLogo(null)).toBeNull();
  });
});

describe("regrouperParFamille", () => {
  it("suit l'ordre des familles, puis le sigle ; sans famille à la fin", () => {
    const groupes = regrouperParFamille([
      ecole("1", "ENPO", "polytechnique", []),
      ecole("2", "ESI-SBA", "informatique", []),
      ecole("3", "XYZ", null, []),
      ecole("4", "ENSIA", "informatique", []),
      ecole("5", "ENP", "polytechnique", []),
    ]);
    expect(groupes.map((g) => [g.famille, g.etablissements.map((e) => e.sigle)])).toEqual([
      ["informatique", ["ENSIA", "ESI-SBA"]],
      ["polytechnique", ["ENP", "ENPO"]],
      [null, ["XYZ"]],
    ]);
  });
});

describe("ecolesDesSeries", () => {
  const lignes = [
    { annee: 2023, indicateur: "ENSTA : informatique", code_etablissement: "P05" },
    { annee: 2024, indicateur: "ENSTA : informatique", code_etablissement: "P05" },
    { annee: 2023, indicateur: "ENSTA : sciences et technologies", code_etablissement: "P05" },
    { annee: 2023, indicateur: "ESI Alger", code_etablissement: "P04" },
    { annee: 2023, indicateur: "Médecine", code_etablissement: "C99" },
  ];
  it("relie chaque école à ses séries grâce aux codes MESRS", () => {
    const resultat = ecolesDesSeries(lignes, [ecole("a", "ENSTA", "ingenierie", ["P05"]), ecole("b", "ESI", "informatique", ["p04"]), ecole("c", "ENP", "polytechnique", ["C05"])]);
    expect(resultat.map((r) => [r.etablissement.sigle, r.series])).toEqual([
      ["ENSTA", ["ENSTA : informatique", "ENSTA : sciences et technologies"]],
      ["ESI", ["ESI Alger"]],
    ]);
  });
  it("rien sans colonne code_etablissement ni code", () => {
    expect(ecolesDesSeries([{ annee: 2023, indicateur: "A" }], [ecole("a", "ESI", null, ["P04"])])).toEqual([]);
    expect(ecolesDesSeries(lignes, [ecole("a", "ESI", null, [])])).toEqual([]);
  });
});

describe("serieSuivante", () => {
  it("passe à la série suivante, en boucle", () => {
    expect(serieSuivante(["a", "b"], null)).toBe("a");
    expect(serieSuivante(["a", "b"], "a")).toBe("b");
    expect(serieSuivante(["a", "b"], "b")).toBe("a");
    expect(serieSuivante(["a"], "z")).toBe("a");
  });
});

describe("textes", () => {
  it("chaque famille a son nom dans les trois langues", () => {
    for (const langue of [fr, en, ar]) for (const famille of FAMILLES_ETABLISSEMENT) expect(langue.etablissements.familles[famille]).toBeTruthy();
  });
});

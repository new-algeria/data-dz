import { describe, expect, it, vi } from "vitest";
vi.mock("./supabase", () => ({ supabase: {} }));
import { aUneEcole, autreValide, filtrerEcoles, pageAccueillePourEcole, regrouperEcolesAutres } from "./ecole-membre";

describe("aUneEcole", () => {
  it("renseignée avec un établissement ou un nom", () => {
    expect(aUneEcole({ statut: "renseignee", etablissement_id: "e1", etablissement_autre: null, publique: true })).toBe(true);
    expect(aUneEcole({ statut: "renseignee", etablissement_id: null, etablissement_autre: "Université de Béjaïa", publique: false })).toBe(true);
  });
  it("ignorée, vide ou absente", () => {
    expect(aUneEcole({ statut: "ignoree", etablissement_id: null, etablissement_autre: null, publique: true })).toBe(false);
    expect(aUneEcole({ statut: "renseignee", etablissement_id: null, etablissement_autre: null, publique: true })).toBe(false);
    expect(aUneEcole(null)).toBe(false);
  });
});

describe("autreValide", () => {
  it("nettoie les espaces", () => expect(autreValide("  Université   de Béjaïa ")).toBe("Université de Béjaïa"));
  it("refuse trop court ou trop long", () => {
    expect(autreValide("x")).toBeNull();
    expect(autreValide("a".repeat(121))).toBeNull();
  });
});

describe("pageAccueillePourEcole", () => {
  it("page neutre", () => expect(pageAccueillePourEcole("/", "", false)).toBe(true));
  it("jamais pendant la connexion, un téléchargement, DjazAI ou une proposition", () => {
    expect(pageAccueillePourEcole("/login", "", false)).toBe(false);
    expect(pageAccueillePourEcole("/datasets/ecoles", "?download=ecoles.csv", false)).toBe(false);
    expect(pageAccueillePourEcole("/djazai", "", false)).toBe(false);
    expect(pageAccueillePourEcole("/submit", "", false)).toBe(false);
  });
  it("après l'accueil d'un nouveau compte", () => expect(pageAccueillePourEcole("/", "", true)).toBe(false));
});

describe("saisie", () => {
  it("valeursEcole", async () => {
    const { valeursEcole, ECOLE_AUTRE } = await import("./ecole-membre");
    expect(valeursEcole({ choix: "e1", autre: "x", publique: true })).toEqual({ etablissementId: "e1", autre: null });
    expect(valeursEcole({ choix: ECOLE_AUTRE, autre: " Université de Béjaïa ", publique: true })).toEqual({ etablissementId: null, autre: "Université de Béjaïa" });
    expect(valeursEcole({ choix: ECOLE_AUTRE, autre: "x", publique: true })).toBeNull();
    expect(valeursEcole({ choix: "", autre: "", publique: true })).toBeNull();
  });
  it("saisieDepuis", async () => {
    const { saisieDepuis, ECOLE_AUTRE } = await import("./ecole-membre");
    expect(saisieDepuis(null)).toEqual({ choix: "", autre: "", publique: true });
    expect(saisieDepuis({ statut: "renseignee", etablissement_id: null, etablissement_autre: "USDB", publique: false })).toEqual({ choix: ECOLE_AUTRE, autre: "USDB", publique: false });
  });
});

describe("regrouperEcolesAutres", () => {
  it("regroupe sans casse ni accents, garde l'écriture la plus fréquente", () => {
    expect(regrouperEcolesAutres(["Université de Béjaïa", "universite de bejaia ", "Université  de Béjaïa", "ENS Kouba", " "])).toEqual([
      { nom: "Université de Béjaïa", membres: 3 },
      { nom: "ENS Kouba", membres: 1 },
    ]);
  });
});

describe("rappel de la cloche", () => {
  it("retire seulement le paramètre qui rouvre la fenêtre", async () => {
    const { rechercheSansDeclarer } = await import("./ecole-membre");
    expect(rechercheSansDeclarer("?declare-school=1")).toBe("");
    expect(rechercheSansDeclarer("?declare-school=1&lng=ar")).toBe("?lng=ar");
    expect(rechercheSansDeclarer("?lng=en")).toBe("?lng=en");
  });

  it("le lien de la notification (migration 20261229000068) est celui de routes.declarerEcole", async () => {
    const { routes } = await import("./routes");
    const { PARAMETRE_DECLARER_ECOLE } = await import("./ecole-membre");
    expect(routes.declarerEcole).toBe(`/profile?${PARAMETRE_DECLARER_ECOLE}=1`);
  });
});

describe("filtrerEcoles", () => {
  const ecoles = [
    { nom: "École nationale supérieure d'informatique", sigle: "ESI", ville: "Alger" },
    { nom: "École supérieure en informatique", sigle: "ESI-SBA", ville: "Sidi Bel Abbès" },
    { nom: "École nationale polytechnique", sigle: "ENP", ville: "Alger" },
  ];
  const sigles = (terme: string) => filtrerEcoles(ecoles, terme).map((e) => e.sigle);
  it("sigle, nom ou ville, sans casse ni accents, chaque mot compte", () => {
    expect(sigles("")).toEqual(["ESI", "ESI-SBA", "ENP"]);
    expect(sigles("esi")).toEqual(["ESI", "ESI-SBA"]);
    expect(sigles("ecole ABBES")).toEqual(["ESI-SBA"]);
    expect(sigles("poly alger")).toEqual(["ENP"]);
    expect(sigles("technique")).toEqual([]);
  });
});

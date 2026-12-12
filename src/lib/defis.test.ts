import { describe, expect, it } from "vitest";
import {
  dateDefi,
  defiMisEnAvant,
  defisAbsents,
  defisOuverts,
  etatDefi,
  jourAlger,
  joursRestants,
  lignesRegles,
  prixTries,
  validerDefi,
  valeursDefi,
  versLigneDefi,
  type Defi,
  type ValeursDefi,
} from "./defis";

const t = (iso: string) => Date.parse(iso);
const defi = (id: string, debut: string, fin: string, publie = true): Defi => ({
  id,
  slug: id,
  titre: { fr: id },
  description: {},
  regles: {},
  debut: `${debut}T00:00:00+01:00`,
  fin: `${fin}T23:59:59+01:00`,
  resultats_le: null,
  donnees: [],
  publie,
});

describe("etatDefi", () => {
  const d = defi("a", "2027-01-10", "2027-03-31");
  it("suit la période puis le jury", () => {
    expect(etatDefi(d, 0, t("2027-01-09T23:00:00+01:00"))).toBe("a_venir");
    expect(etatDefi(d, 0, t("2027-01-10T00:00:00+01:00"))).toBe("en_cours");
    expect(etatDefi(d, 0, t("2027-03-31T23:59:00+01:00"))).toBe("en_cours");
    expect(etatDefi(d, 0, t("2027-04-01T00:00:00+01:00"))).toBe("jury");
    expect(etatDefi(d, 2, t("2027-04-01T00:00:00+01:00"))).toBe("termine");
  });
});

describe("joursRestants", () => {
  const d = defi("a", "2027-01-10", "2027-03-31");
  it("compte le jour même et s'arrête à zéro", () => {
    expect(joursRestants(d, t("2027-03-31T12:00:00+01:00"))).toBe(1);
    expect(joursRestants(d, t("2027-03-29T23:59:59+01:00"))).toBe(2);
    expect(joursRestants(d, t("2027-04-02T00:00:00+01:00"))).toBe(0);
  });
});

describe("defisOuverts et defiMisEnAvant", () => {
  const maintenant = t("2027-02-01T12:00:00+01:00");
  const long = defi("long", "2027-01-01", "2027-06-30");
  const court = defi("court", "2027-01-15", "2027-02-15");
  const brouillon = defi("brouillon", "2027-01-01", "2027-03-01", false);
  const futur = defi("futur", "2027-05-01", "2027-06-01");
  const passe = defi("passe", "2026-01-01", "2026-03-01");

  it("ne garde que les défis publiés en cours, clôture la plus proche d'abord", () => {
    expect(defisOuverts([long, brouillon, court, futur, passe], maintenant).map((d) => d.id)).toEqual(["court", "long"]);
  });

  it("met en avant le défi en cours, sinon le prochain, sinon le dernier clos", () => {
    expect(defiMisEnAvant([futur, long, court, passe], maintenant)?.id).toBe("court");
    expect(defiMisEnAvant([passe, futur], maintenant)?.id).toBe("futur");
    expect(defiMisEnAvant([passe, defi("ancien", "2025-01-01", "2025-02-01")], maintenant)?.id).toBe("passe");
    expect(defiMisEnAvant([], maintenant)).toBeNull();
  });
});

describe("lignesRegles et prixTries", () => {
  it("découpe les règles et retire les puces", () => {
    expect(lignesRegles("- Une\n\n• Deux\r\n  * Trois  ")).toEqual(["Une", "Deux", "Trois"]);
  });

  it("range les lauréats avant les mentions, dans l'ordre du jury", () => {
    const prix = [
      { prix: "mention" as const, ordre: 1, id: "m1" },
      { prix: "laureat" as const, ordre: 2, id: "l2" },
      { prix: "laureat" as const, ordre: 1, id: "l1" },
    ];
    expect(prixTries(prix).map((p) => p.id)).toEqual(["l1", "l2", "m1"]);
  });
});

describe("formulaire de l'admin", () => {
  const valeurs = (v: Partial<ValeursDefi> = {}): ValeursDefi => ({
    ...valeursDefi(),
    slug: "defi-1",
    titre: { fr: "Défi n°1" },
    debut: "2027-01-10",
    fin: "2027-03-31",
    ...v,
  });

  it("accepte un défi complet", () => {
    expect(validerDefi(valeurs())).toEqual([]);
  });

  it("signale identifiant, titre, dates et données", () => {
    expect(validerDefi(valeurs({ slug: "Défi 1" }))).toEqual(["slug"]);
    expect(validerDefi(valeurs({ slug: "-ab" }))).toEqual(["slug"]);
    expect(validerDefi(valeurs({ titre: { en: "Only English" } }))).toEqual(["titre"]);
    expect(validerDefi(valeurs({ fin: "2027-01-01" }))).toEqual(["dates"]);
    expect(validerDefi(valeurs({ debut: "" }))).toEqual(["dates"]);
    expect(validerDefi(valeurs({ donnees: Array.from({ length: 13 }, (_, i) => `d${i}`) }))).toEqual(["donnees"]);
  });

  it("transforme les jours en horodatages d'Alger et nettoie les textes", () => {
    const ligne = versLigneDefi(valeurs({ description: { fr: "  Texte ", en: "  " }, resultats: "" }));
    expect(ligne.debut).toBe("2027-01-10T00:00:00+01:00");
    expect(ligne.fin).toBe("2027-03-31T23:59:59+01:00");
    expect(ligne.description).toEqual({ fr: "Texte" });
    expect(ligne.resultats_le).toBeNull();
  });

  it("relit un défi enregistré au jour d'Alger", () => {
    expect(jourAlger("2027-03-31T22:59:59+00:00")).toBe("2027-03-31");
    expect(jourAlger("2027-01-09T23:00:00+00:00")).toBe("2027-01-10");
    const v = valeursDefi(defi("x", "2027-01-10", "2027-03-31"));
    expect([v.debut, v.fin]).toEqual(["2027-01-10", "2027-03-31"]);
  });
});

describe("divers", () => {
  it("reconnaît l'absence des tables", () => {
    expect(defisAbsents({ code: "42P01" })).toBe(true);
    expect(defisAbsents({ code: "PGRST205" })).toBe(true);
    expect(defisAbsents({ message: "relation \"public.defis\" does not exist" })).toBe(true);
    expect(defisAbsents({ code: "23505" })).toBe(false);
  });

  it("écrit une date du jour sans décalage", () => {
    expect(dateDefi("2027-04-15", "fr")).toBe("15 avril 2027");
    expect(dateDefi("2027-03-31T23:59:59+01:00", "fr")).toBe("31 mars 2027");
  });
});

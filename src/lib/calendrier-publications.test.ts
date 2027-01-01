import { describe, expect, it } from "vitest";
import { aVenir, casesDuMois, heureAlger, joursAvant, moisVoisin, publicationsParJour, sansDate } from "./calendrier-publications";

const donnee = (slug: string, statut: "publie" | "brouillon" | "en_revue" | "archive", publication_prevue: string | null = null, publie_le: string | null = null) => ({ slug, statut, publication_prevue, publie_le });
const slugs = (liste: { slug: string }[] | undefined) => liste?.map((d) => d.slug);

describe("calendrier des publications", () => {
  it("des semaines entières, du dimanche au samedi, week-end en fin de ligne", () => {
    const cases = casesDuMois("2027-01");
    expect(cases).toHaveLength(42);
    expect(cases[0]).toEqual({ jour: "2026-12-27", dansMois: false, weekend: false });
    // Le 1er janvier 2027 est un vendredi.
    expect(cases[5]).toEqual({ jour: "2027-01-01", dansMois: true, weekend: true });
    expect(cases.filter((c) => c.dansMois)).toHaveLength(31);
    expect(casesDuMois("2026-02")).toHaveLength(28);
  });

  it("change de mois et d'année", () => {
    expect(moisVoisin("2027-01", -1)).toBe("2026-12");
    expect(moisVoisin("2026-12", 1)).toBe("2027-01");
  });

  it("range chaque donnée à son jour d'Alger, par heure", () => {
    const jours = publicationsParJour([
      donnee("soir", "brouillon", "2027-01-05T19:30:00Z"),
      donnee("matin", "brouillon", "2027-01-05T08:10:00Z"),
      // 23 h 30 UTC : déjà le lendemain à Alger.
      donnee("minuit", "en_revue", "2027-01-05T23:30:00Z"),
      donnee("en-ligne", "publie", null, "2027-01-05T10:00:00Z"),
      donnee("masquee", "archive", null, "2027-01-05T10:00:00Z"),
      donnee("sans-date", "brouillon"),
    ]);
    expect(slugs(jours.get("2027-01-05")?.prevues)).toEqual(["matin", "soir"]);
    expect(slugs(jours.get("2027-01-05")?.publiees)).toEqual(["en-ligne"]);
    expect(slugs(jours.get("2027-01-06")?.prevues)).toEqual(["minuit"]);
    expect(heureAlger("2027-01-05T08:10:00Z")).toBe("09:10");
  });

  it("dit la prochaine et ce qui reste à planifier", () => {
    const maintenant = Date.parse("2027-01-01T22:30:00Z");
    const donnees = [donnee("b", "brouillon", "2027-01-09T08:00:00Z"), donnee("a", "brouillon", "2027-01-02T08:00:00Z"), donnee("retard", "brouillon", "2026-12-30T08:00:00Z"), donnee("libre", "en_revue"), donnee("archive", "archive")];
    expect(slugs(aVenir(donnees, maintenant))).toEqual(["a", "b"]);
    expect(slugs(sansDate(donnees))).toEqual(["libre"]);
    expect(joursAvant("2027-01-02T08:00:00Z", maintenant)).toBe(1);
    // 23 h 30 à Alger le 1er, puis minuit passé.
    expect(joursAvant("2027-01-02T08:00:00Z", maintenant + 3_600_000)).toBe(0);
  });
});

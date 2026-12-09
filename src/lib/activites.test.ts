import { describe, expect, it, vi } from "vitest";
vi.mock("./supabase", () => ({ supabase: {} }));
import { ACTIVITES_PAR_PAGE, curseurSuivant, debutPeriode, grouperParJour, jourAlger, lienActivite, type Activite } from "./activites";

const activite = (p: Partial<Activite>): Activite => ({
  type: "commentaire", cree_le: "2026-12-09T10:00:00Z", objet_id: null, membre_id: null, membre_pseudo: null, membre_nom: null,
  membre_avatar: null, membre_role: null, membre_role_code: null, membre_cree_le: null, dataset_slug: null, dataset_titre: null,
  titre: null, texte: null, details: {}, ...p,
});

describe("debutPeriode", () => {
  const maintenant = new Date("2026-12-09T12:00:00Z");
  it("recule de la durée choisie", () => {
    expect(debutPeriode("24h", maintenant)).toBe("2026-12-08T12:00:00.000Z");
    expect(debutPeriode("7j", maintenant)).toBe("2026-12-02T12:00:00.000Z");
    expect(debutPeriode("30j", maintenant)).toBe("2026-11-09T12:00:00.000Z");
  });
  it("depuis le début : null", () => expect(debutPeriode("tout", maintenant)).toBeNull());
});

describe("jourAlger et grouperParJour", () => {
  it("passe au jour suivant après 23 h UTC (heure d'Alger)", () => {
    expect(jourAlger("2026-12-08T22:59:00Z")).toBe("2026-12-08");
    expect(jourAlger("2026-12-08T23:10:00Z")).toBe("2026-12-09");
  });
  it("regroupe dans l'ordre reçu", () => {
    const groupes = grouperParJour([
      activite({ cree_le: "2026-12-09T10:00:00Z" }),
      activite({ cree_le: "2026-12-08T23:30:00Z" }),
      activite({ cree_le: "2026-12-08T20:00:00Z" }),
    ]);
    expect(groupes.map((g) => [g.jour, g.activites.length])).toEqual([["2026-12-09", 2], ["2026-12-08", 1]]);
  });
});

describe("curseurSuivant", () => {
  it("rien si la page n'est pas pleine", () => expect(curseurSuivant([activite({})])).toBeNull());
  it("date du dernier élément sinon", () => {
    const page = Array.from({ length: ACTIVITES_PAR_PAGE }, (_, i) => activite({ cree_le: `2026-12-0${(i % 9) + 1}T00:00:00Z` }));
    expect(curseurSuivant(page)).toBe(page[page.length - 1].cree_le);
  });
});

describe("lienActivite", () => {
  it("commentaire → ancre sur la fiche", () => {
    expect(lienActivite(activite({ objet_id: "c1", dataset_slug: "pharmacies" }))).toBe("/datasets/pharmacies#comment-c1");
  });
  it("proposition → revue", () => {
    expect(lienActivite(activite({ type: "proposition", objet_id: "s1" }))).toBe("/moderation/submissions/s1");
  });
  it("projet publié → /reuses, sinon la file", () => {
    expect(lienActivite(activite({ type: "projet", details: { statut: "publiee" } }))).toBe("/reuses");
    expect(lienActivite(activite({ type: "projet", details: { statut: "en_attente" } }))).toBe("/moderation/reuses?status=en_attente");
  });
  it("téléchargement sans donnée unique → rien", () => {
    expect(lienActivite(activite({ type: "telechargement" }))).toBeNull();
    expect(lienActivite(activite({ type: "favori", dataset_slug: "ecoles" }))).toBe("/datasets/ecoles");
  });
  it("équipe", () => {
    expect(lienActivite(activite({ type: "equipe", titre: "proposition_decision", objet_id: "s2" }))).toBe("/moderation/submissions/s2");
    expect(lienActivite(activite({ type: "equipe", titre: "commentaire_masque", objet_id: "c2", dataset_slug: "sante" }))).toBe("/datasets/sante#comment-c2");
    expect(lienActivite(activite({ type: "equipe", titre: "role" }))).toBeNull();
  });
});

describe("nouveautés", () => {
  it("compte seulement commentaires, propositions, projets et inscriptions", async () => {
    const { compterNouveautes } = await import("./activites");
    expect(compterNouveautes({ commentaire: 2, proposition: 1, projet: 1, inscription: 3, telechargement: 40, vote: 9, equipe: 2 })).toBe(7);
    expect(compterNouveautes({})).toBe(0);
  });
  it("dernière visite : 24 h par défaut, puis la date notée", async () => {
    const { lireDerniereVisite, noterVisite } = await import("./activites");
    const memoire = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => memoire.get(k) ?? null, setItem: (k: string, v: string) => void memoire.set(k, v) });
    const maintenant = new Date("2026-12-09T12:00:00Z");
    expect(lireDerniereVisite("u1", maintenant)).toBe("2026-12-08T12:00:00.000Z");
    noterVisite("u1", maintenant);
    expect(lireDerniereVisite("u1")).toBe("2026-12-09T12:00:00.000Z");
    vi.unstubAllGlobals();
  });
  it("estNouvelle", async () => {
    const { estNouvelle } = await import("./activites");
    expect(estNouvelle(activite({ cree_le: "2026-12-09T10:00:00Z" }), "2026-12-09T09:00:00Z")).toBe(true);
    expect(estNouvelle(activite({ type: "vote", cree_le: "2026-12-09T10:00:00Z" }), "2026-12-09T09:00:00Z")).toBe(false);
    expect(estNouvelle(activite({ cree_le: "2026-12-09T08:00:00Z" }), "2026-12-09T09:00:00Z")).toBe(false);
    expect(estNouvelle(activite({}), null)).toBe(false);
  });
});

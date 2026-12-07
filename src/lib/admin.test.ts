import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));
const { bornesCompteurs, bornesInscription, lireBlocage, relationBlocage } = await import("./admin");

describe("bornesInscription", () => {
  const maintenant = new Date("2026-11-30T12:00:00Z");

  it("sans filtre, aucune borne", () => {
    expect(bornesInscription("tout", "2026-01-01", "", maintenant)).toEqual({ depuis: null, avant: null });
  });

  it("période glissante : les N derniers jours", () => {
    expect(bornesInscription("7j", "", "", maintenant)).toEqual({ depuis: "2026-11-23T12:00:00.000Z", avant: null });
    expect(bornesInscription("30j", "", "", maintenant).depuis).toBe("2026-10-31T12:00:00.000Z");
  });

  it("dates choisies : jours entiers, fin incluse", () => {
    const { depuis, avant } = bornesInscription("perso", "2026-11-01", "2026-11-15", maintenant);
    expect(new Date(depuis!).getTime()).toBe(new Date("2026-11-01T00:00:00").getTime());
    expect(new Date(avant!).getTime()).toBe(new Date("2026-11-16T00:00:00").getTime());
  });

  it("un seul côté, dates invalides ou inversées", () => {
    expect(bornesInscription("perso", "", "2026-11-15", maintenant).depuis).toBeNull();
    expect(bornesInscription("perso", "n'importe quoi", "", maintenant)).toEqual({ depuis: null, avant: null });
    const inversees = bornesInscription("perso", "2026-11-15", "2026-11-01", maintenant);
    expect(new Date(inversees.depuis!).getTime()).toBe(new Date("2026-11-01T00:00:00").getTime());
  });
});

describe("lireBlocage", () => {
  it("accepte l'objet, le tableau ou rien", () => {
    const blocage = { motif: "Abus", bloque_le: "2026-11-30T10:00:00Z" };
    expect(lireBlocage(blocage)).toEqual(blocage);
    expect(lireBlocage([blocage])).toEqual(blocage);
    expect(lireBlocage([])).toBeNull();
    expect(lireBlocage(null)).toBeNull();
  });
});

describe("relationBlocage", () => {
  it("nomme la clé du membre bloqué (deux clés vers profils : sinon PGRST201)", () => {
    expect(relationBlocage(false)).toBe("membres_bloques!membres_bloques_utilisateur_id_fkey(motif, bloque_le)");
    expect(relationBlocage(true)).toBe("membres_bloques!membres_bloques_utilisateur_id_fkey!inner(motif, bloque_le)");
  });
});

describe("bornesCompteurs", () => {
  it("le jour commence à minuit, heure d'Alger", () => {
    expect(bornesCompteurs(new Date("2026-11-30T12:00:00Z")).jour).toBe("2026-11-29T23:00:00.000Z");
    // 23 h 30 UTC = 0 h 30 à Alger le lendemain.
    expect(bornesCompteurs(new Date("2026-11-30T23:30:00Z")).jour).toBe("2026-11-30T23:00:00.000Z");
  });

  it("7 et 30 derniers jours", () => {
    const bornes = bornesCompteurs(new Date("2026-11-30T12:00:00Z"));
    expect(bornes.semaine).toBe("2026-11-23T12:00:00.000Z");
    expect(bornes.mois).toBe("2026-10-31T12:00:00.000Z");
  });
});

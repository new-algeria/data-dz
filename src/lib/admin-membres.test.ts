import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import { etatActivite, lireLigneMembre, triSuivant } from "./admin-membres";

const maintenant = new Date("2026-12-09T12:00:00Z");
const ilYa = (jours: number) => new Date(maintenant.getTime() - jours * 86_400_000).toISOString();

describe("etatActivite", () => {
  it("actif : connexion ou téléchargement depuis 7 jours", () => {
    expect(etatActivite({ cree_le: ilYa(400), derniere_connexion: ilYa(2), dernier_telechargement: null }, maintenant)).toBe("actif");
    expect(etatActivite({ cree_le: ilYa(400), derniere_connexion: ilYa(200), dernier_telechargement: ilYa(6) }, maintenant)).toBe("actif");
  });
  it("dormant : ni connexion ni téléchargement depuis 90 jours", () => {
    expect(etatActivite({ cree_le: ilYa(400), derniere_connexion: ilYa(120), dernier_telechargement: ilYa(100) }, maintenant)).toBe("dormant");
    // Jamais connecté : l'inscription compte comme dernière connexion.
    expect(etatActivite({ cree_le: ilYa(95), derniere_connexion: null, dernier_telechargement: null }, maintenant)).toBe("dormant");
    expect(etatActivite({ cree_le: ilYa(30), derniere_connexion: null, dernier_telechargement: null }, maintenant)).toBeNull();
  });
  it("entre les deux : pas de pastille", () => {
    expect(etatActivite({ cree_le: ilYa(400), derniere_connexion: ilYa(30), dernier_telechargement: null }, maintenant)).toBeNull();
    expect(etatActivite({ cree_le: ilYa(400), derniere_connexion: ilYa(120), dernier_telechargement: ilYa(60) }, maintenant)).toBeNull();
  });
});

describe("triSuivant", () => {
  it("nouvelle colonne : décroissant, puis bascule", () => {
    const premier = triSuivant({ tri: "inscription", croissant: false }, "telechargements");
    expect(premier).toEqual({ tri: "telechargements", croissant: false });
    expect(triSuivant(premier, "telechargements")).toEqual({ tri: "telechargements", croissant: true });
    expect(triSuivant({ tri: "telechargements", croissant: true }, "telechargements")).toEqual({ tri: "telechargements", croissant: false });
  });
});

describe("lireLigneMembre", () => {
  it("convertit les bigint en nombres et le blocage en objet", () => {
    const membre = lireLigneMembre({
      id: "a", pseudo: "amel", nom_affiche: null, avatar_url: null, role: "membre", role_code: "membre", reputation: 3,
      cree_le: ilYa(10), email: "a@ensia.edu.dz", fournisseurs: null, derniere_connexion: null,
      nb_telechargements: "12", dernier_telechargement: null, telechargements_jour: "2", etablissement_id: "e1",
      bloque_motif: "abus", bloque_le: ilYa(1), total: "40",
    });
    expect(membre.nb_telechargements).toBe(12);
    expect(membre.telechargements_jour).toBe(2);
    expect(membre.fournisseurs).toEqual([]);
    expect(membre.blocage).toEqual({ motif: "abus", bloque_le: ilYa(1) });
    expect(lireLigneMembre({ id: "b", bloque_le: null, fournisseurs: ["google"] } as never).blocage).toBeNull();
  });

  it("garde la source de l'école, « email » par défaut avant la migration 20261228000067", () => {
    const ligne = { id: "c", bloque_le: null, fournisseurs: [], etablissement_id: "e1" };
    expect(lireLigneMembre({ ...ligne, ecole_source: "declaree" } as never).ecole_source).toBe("declaree");
    expect(lireLigneMembre(ligne as never).ecole_source).toBe("email");
    expect(lireLigneMembre({ ...ligne, etablissement_id: null } as never).ecole_source).toBeNull();
  });
});

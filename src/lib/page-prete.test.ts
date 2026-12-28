import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { affichageImmediat, donneesEnAttente, estPreparee } from "./page-prete";

describe("page préparée", () => {
  it("ne lit jamais ce qui montre une personne pendant la build", () => {
    for (const cle of ["accueil-communaute", "proposeur", "commentaires", "commentaires-membre", "reutilisations", "donnees-proposees", "profil", "recherche-membres", "admin"]) {
      expect(estPreparee([cle, "x"]), cle).toBe(false);
    }
    expect(estPreparee(["fiche", "pharmacies"])).toBe(true);
  });

  it("attend les données de la page, pas les autres", async () => {
    const client = new QueryClient();
    const cache = client.getQueryCache();
    expect(donneesEnAttente(cache)).toBe(false);
    void client.fetchQuery({ queryKey: ["commentaires", "1"], queryFn: () => new Promise(() => {}) }).catch(() => {});
    expect(donneesEnAttente(cache)).toBe(false);
    let finir = (_: string) => {};
    const fiche = client.fetchQuery({ queryKey: ["fiche", "x"], queryFn: () => new Promise<string>((ok) => (finir = ok)) });
    expect(donneesEnAttente(cache)).toBe(true);
    finir("données");
    await fiche;
    expect(donneesEnAttente(cache)).toBe(false);
    client.clear();
  });

  it("sans navigateur (build), tout s'affiche dans son état final", () => {
    expect(affichageImmediat()).toBe(true);
  });
});

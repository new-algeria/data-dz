import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { ErreurApi } from "./api";
import { ESSAIS_MAX, nouvelEssai } from "./nouvel-essai";

describe("nouvel essai", () => {
  it("réessaie une panne passagère, jamais un refus", () => {
    for (const erreur of [new TypeError("Failed to fetch"), new ErreurApi(503, "x", "x"), new ErreurApi(429, "x", "x")]) {
      expect(nouvelEssai(0, erreur)).toBe(true);
      expect(nouvelEssai(ESSAIS_MAX, erreur)).toBe(false);
    }
    for (const statut of [400, 403, 404]) expect(nouvelEssai(0, new ErreurApi(statut, "x", "x"))).toBe(false);
  });

  // Ce qui remplaçait la fiche par une erreur : après un rafraîchissement raté, `isError` est vrai mais la donnée est là.
  it("un rafraîchissement raté garde la donnée : une page ne montre l'erreur que sans donnée", async () => {
    const client = new QueryClient();
    let panne = false;
    const observateur = new QueryObserver(client, { queryKey: ["fiche"], queryFn: async () => { if (panne) throw new Error("réseau"); return "fiche"; }, retry: false });
    const arreter = observateur.subscribe(() => {});
    await observateur.refetch();
    panne = true;
    const { isError, data } = await observateur.refetch();
    arreter();
    expect([isError, data]).toEqual([true, "fiche"]);
  });
});

import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { ErreurApi } from "./api";
import { historiquePourApi } from "./conversations-djazai";
import { cheminInterne, cleErreurDjazAI, contenuReponse, montantDollars } from "./djazai";

describe("DjazAI", () => {
  it("annonce la limite financière du mois, et pas une simple indisponibilité", () => {
    expect(cleErreurDjazAI(new ErreurApi(503, "assistant_budget_reached", "x"))).toBe("ia.budgetAtteint");
    expect(cleErreurDjazAI(new ErreurApi(503, "assistant_capacity", "x"))).toBe("ia.erreurLimite");
    expect(cleErreurDjazAI(new ErreurApi(403, "assistant_closed", "x"))).toBe("ia.travaux.court");
    expect(fr.ia.budgetAtteint).toContain("limite financière");
    for (const textes of [fr, en, ar]) {
      expect(textes.ia.budgetAtteint).toBeTruthy();
      expect(Object.keys(textes.ia.mode).sort()).toEqual(["directe", "memoire", "modele"]);
    }
  });

  it("garde les liens de data-dz dans le site", () => {
    expect(cheminInterne("https://data-dz.com/datasets/pharmacies?zone=31")).toBe("/datasets/pharmacies?zone=31");
    expect(cheminInterne("https://www.data-dz.com/#catalog")).toBe("/#catalog");
    expect(cheminInterne("https://data-dz.com.pirate.test/x")).toBeNull();
    expect(cheminInterne("https://geoalgeria.com")).toBeNull();
    expect(cheminInterne("pas une adresse")).toBeNull();
    expect(cheminInterne(undefined)).toBeNull();
  });

  it("lit une réponse avec ou sans images (ancienne API)", () => {
    const quota = { is_admin: false, daily_limit: 5, remaining: 4, resets_at: null };
    expect(contenuReponse({ answer_markdown: "a", sources: [], quota })).toMatchObject({ contenu: "a", images: [], zone: null, cout: null });
    const image = { id: "pharmacies", titre: "Pharmacies", illustration_url: null };
    expect(contenuReponse({ answer_markdown: "a", sources: [], images: [image], zone: "31", mode: "directe", cout_usd: 0, quota })).toMatchObject({ images: [image], zone: "31", cout: 0 });
  });

  it("écrit un montant dans la langue", () => {
    expect(montantDollars(0.00123, "fr", 4)).toBe("0,0012 $");
    expect(montantDollars(1.5, "en")).toBe("1.50 $");
  });

  it("coupe les longs messages de l'historique", () => {
    expect(historiquePourApi([{ id: "1", role: "assistant", contenu: "x".repeat(5000) }])[0].content).toHaveLength(1200);
  });
});

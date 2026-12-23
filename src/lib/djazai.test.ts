import { describe, expect, it } from "vitest";
import ar from "@/locales/ar/translation.json";
import en from "@/locales/en/translation.json";
import fr from "@/locales/fr/translation.json";
import { ErreurApi } from "./api";
import { historiquePourApi } from "./conversations-djazai";
import { cheminInterne, cleErreurDjazAI, contenuReponse, demandeConnexion, montantDollars, peutEtreDirecte, urlImagePartage } from "./djazai";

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
    expect(contenuReponse({ answer_markdown: "a", sources: [], quota }, "q")).toMatchObject({ partage: null, contenu: "a", images: [], zone: null, cout: null });
    const image = { id: "pharmacies", titre: "Pharmacies", illustration_url: null };
    expect(contenuReponse({ answer_markdown: "a", sources: [], images: [image], zone: "31", mode: "directe", cout_usd: 0, quota }, "q")).toMatchObject({ images: [image], zone: "31", cout: 0 });
  });

  it("écrit un montant dans la langue", () => {
    expect(montantDollars(0.00123, "fr", 4)).toBe("0,0012 $");
    expect(montantDollars(1.5, "en")).toBe("1.50 $");
  });

  it("coupe les longs messages de l'historique", () => {
    expect(historiquePourApi([{ id: "1", role: "assistant", contenu: "x".repeat(5000) }])[0].content).toHaveLength(1200);
  });

  it("invite un visiteur à se connecter quand sa question demande l'IA, jamais un membre", () => {
    const refus = new ErreurApi(401, "assistant_login_required", "x");
    expect(demandeConnexion(refus, false)).toBe(true);
    // API pas encore à jour : elle demande un compte pour tout.
    expect(demandeConnexion(new ErreurApi(401, "authentication_required", "x"), false)).toBe(true);
    expect(demandeConnexion(new ErreurApi(429, "rate_limited", "x"), false)).toBe(false);
    expect(demandeConnexion(refus, true)).toBe(false);
    expect(cleErreurDjazAI(refus)).toBe("ia.sessionExpiree");
  });

  it("propose aux visiteurs des exemples sans compte dans les trois langues, sans prétendre qu'une réponse est prête", () => {
    for (const textes of [fr, en, ar]) expect(textes.pageDjazai.suggestionsLibres).toHaveLength(3);
    expect(fr.pageDjazai.verrou.titre).not.toContain("prête");
  });

  it("garde la question avec la signature, pour pouvoir partager la réponse", () => {
    const partage = { langue: "fr" as const, ia: false, signature: "abc" };
    expect(contenuReponse({ answer_markdown: "a", sources: [], quota: null, partage }, "Combien ?").partage).toEqual({ ...partage, question: "Combien ?" });
    // Depuis une fiche, l'API complète la question (et la signe) : c'est la sienne qui part.
    expect(contenuReponse({ answer_markdown: "a", sources: [], quota: null, partage: { ...partage, question: "Pharmacies · Combien ?" } }, "Combien ?").partage?.question).toBe("Pharmacies · Combien ?");
    expect(urlImagePartage("abcdefgh2345", "post")).toMatch(/\/v1\/assistant\/shared\/abcdefgh2345\/preview\.png\?format=post$/);
  });

  it("n'interroge l'API pendant une recherche que pour une question simple", () => {
    for (const terme of ["pharmacies oran", "combien d'écoles à Sétif", "population de Béjaïa", "how many schools in Oran", "كم عدد الصيدليات في وهران", "quelle wilaya a le plus de mosquées"]) {
      expect(peutEtreDirecte(terme), terme).toBe(true);
    }
    for (const terme of ["oran", "pharmacies", "prix du blé", "combien", "", "ecoles oran ali@exemple.dz", "pharmacie oran 0550 12 34 56"]) {
      expect(peutEtreDirecte(terme), terme).toBe(false);
    }
  });
});

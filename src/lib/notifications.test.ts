import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import { lienInterne, texteNotification, type Notification } from "./notifications";

const notification = (type: string, donnees: Notification["donnees"] = {}): Notification => ({
  id: "1",
  type,
  donnees,
  lien: null,
  lue: false,
  cree_le: "2026-12-08T10:00:00Z",
});

describe("texteNotification", () => {
  it("invite à montrer son projet avec le titre traduit", () => {
    const n = notification("invitation_reutilisation", { slug: "pharmacies", titre: { fr: "Pharmacies", en: "Pharmacies (en)" } });
    expect(texteNotification(n, "en")).toEqual({ cle: "notifications.types.invitation_reutilisation", valeurs: { titre: "Pharmacies (en)" } });
  });

  it("retombe sur le slug sans titre", () => {
    expect(texteNotification(notification("invitation_reutilisation", { slug: "ecoles" }), "fr").valeurs.titre).toBe("ecoles");
  });

  it("rappelle d'ajouter son école, avec le nombre de questions DjazAI", () => {
    expect(texteNotification(notification("invitation_ecole"), "fr")).toEqual({ cle: "notifications.types.invitation_ecole", valeurs: { questions: "10" } });
    for (const langue of [fr, en, ar]) expect(langue.notifications.types.invitation_ecole).toContain("{{questions}}");
  });

  it("a son texte dans les trois langues", () => {
    for (const langue of [fr, en, ar]) {
      expect(langue.notifications.types.invitation_reutilisation).toContain("{{titre}}");
    }
  });
});

describe("lienInterne", () => {
  it("accepte le lien de l'invitation et refuse un lien externe", () => {
    expect(lienInterne("/reuses/submit?dataset=pharmacies")).toBe("/reuses/submit?dataset=pharmacies");
    expect(lienInterne("//exemple.com")).toBeNull();
  });
});

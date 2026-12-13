import { describe, expect, it } from "vitest";
import fr from "@/locales/fr/translation.json";
import en from "@/locales/en/translation.json";
import ar from "@/locales/ar/translation.json";
import { DELAI_MESSAGES_MS, INTERVALLE_MESSAGES_MS, NB_MESSAGES, DUREE_CYCLE_MS, messageAttente, retardPoint } from "./chargement";
import { CHEFS_LIEUX, CONTOUR_ALGERIE, HAUTEUR_TRACE, LARGEUR_TRACE } from "@/components/chargement/trace-algerie";

describe("messageAttente", () => {
  it("montre le message fixe, puis les messages d'attente après 2 s", () => {
    expect(messageAttente(0)).toBeNull();
    expect(messageAttente(500, { fixe: "Vérification…" })).toEqual({ type: "fixe", texte: "Vérification…" });
    expect(messageAttente(DELAI_MESSAGES_MS, { fixe: "Vérification…" })).toEqual({ type: "attente", index: 0 });
    expect(messageAttente(DELAI_MESSAGES_MS + INTERVALLE_MESSAGES_MS)).toEqual({ type: "attente", index: 1 });
    expect(messageAttente(DELAI_MESSAGES_MS + NB_MESSAGES * INTERVALLE_MESSAGES_MS)).toEqual({ type: "attente", index: 0 });
  });

  it("garde le message fixe d'un bloc, sans messages tournants", () => {
    expect(messageAttente(60_000, { fixe: "Chargement de la carte…", tournants: false })).toEqual({ type: "fixe", texte: "Chargement de la carte…" });
    expect(messageAttente(60_000, { tournants: false })).toBeNull();
  });

  it("a ses messages dans les trois langues", () => {
    for (const langue of [fr, en, ar]) {
      for (let i = 0; i < NB_MESSAGES; i++) {
        expect((langue.chargement.messages as Record<string, string>)[String(i)]).toBeTruthy();
      }
      expect(langue.chargement.aria).toBeTruthy();
    }
  });
});

describe("retardPoint et tracé", () => {
  it("étale la vague sur 40 % du cycle", () => {
    expect(retardPoint(0, 69)).toBe(0);
    expect(retardPoint(68, 69)).toBe(Math.round(DUREE_CYCLE_MS * 0.4));
    expect(retardPoint(0, 1)).toBe(0);
  });

  it("a les 69 chefs-lieux dans le cadre du contour", () => {
    expect(CHEFS_LIEUX).toHaveLength(69);
    expect(CONTOUR_ALGERIE.startsWith("M") && CONTOUR_ALGERIE.endsWith("Z")).toBe(true);
    for (const [x, y] of CHEFS_LIEUX) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(LARGEUR_TRACE);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(HAUTEUR_TRACE);
    }
  });
});

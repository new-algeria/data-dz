import { describe, expect, it } from "vitest";
import { analyserReponseApercu, analyserCsv } from "./apercu";

describe("aperçu des fichiers", () => {
  it("analyse les lignes d'un CSV depuis une réponse déjà téléchargée", async () => {
    const reponse = new Response("nom;wilaya\nAlger;16\nOran;31\n", { status: 200 });
    await expect(analyserReponseApercu(reponse, "csv")).resolves.toEqual({
      colonnes: ["nom", "wilaya"],
      lignes: [["Alger", "16"], ["Oran", "31"]],
      tronque: false,
    });
  });

  it("analyse les enregistrements JSON", async () => {
    const reponse = new Response(JSON.stringify([{ nom: "Alger", code: 16 }]), { status: 200 });
    await expect(analyserReponseApercu(reponse, "json")).resolves.toEqual({
      colonnes: ["nom", "code"],
      lignes: [["Alger", 16]],
      tronque: false,
    });
  });

  it("interprète un CSV avec séparateur tabulation", () => {
    expect(analyserCsv("nom\tcode\nAlger\t16", 5)).toEqual([["nom", "code"], ["Alger", "16"]]);
  });

  it("signale les réponses HTTP en erreur", async () => {
    await expect(analyserReponseApercu(new Response("not found", { status: 404 }), "json")).rejects.toThrow("HTTP 404");
  });
});

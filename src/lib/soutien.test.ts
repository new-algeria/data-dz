import { describe, expect, it } from "vitest";
import { etatApresTelechargement, rappelSoutienDu } from "./soutien";

describe("rappel de soutien après un téléchargement", () => {
  const maintenant = new Date("2026-12-01T12:00:00Z");

  it("jamais au tout premier téléchargement, puis au suivant", () => {
    expect(rappelSoutienDu(null, maintenant)).toBe(false);
    expect(etatApresTelechargement(null, false, maintenant)).toBe("premier");
    expect(rappelSoutienDu("premier", maintenant)).toBe(true);
  });

  it("une fois tous les 30 jours au plus", () => {
    const etat = etatApresTelechargement("premier", true, maintenant);
    expect(etat).toBe("2026-12-01T12:00:00.000Z");
    expect(rappelSoutienDu(etat, new Date("2026-12-20T12:00:00Z"))).toBe(false);
    expect(rappelSoutienDu(etat, new Date("2026-12-31T12:00:00Z"))).toBe(true);
    // Sans rappel, la date du dernier rappel est gardée.
    expect(etatApresTelechargement(etat, false, maintenant)).toBe(etat);
  });

  it("une valeur abîmée relance le rappel", () => {
    expect(rappelSoutienDu("n'importe quoi", maintenant)).toBe(true);
  });
});

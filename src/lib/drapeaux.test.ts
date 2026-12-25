import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { urlDrapeau } from "./drapeaux";
import { AEROPORTS_AJOUTES } from "./liaisons";

describe("drapeaux", () => {
  it("a une image pour l'Algérie et chaque pays d'un aéroport ajouté", () => {
    for (const pays of ["DZ", ...Object.values(AEROPORTS_AJOUTES).map((aeroport) => aeroport.pays)]) expect(existsSync(`public${urlDrapeau(pays)}`), pays).toBe(true);
  });
});

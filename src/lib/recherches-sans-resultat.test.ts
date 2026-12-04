import { describe, expect, it } from "vitest";
import { termeANoter } from "./recherches-sans-resultat";

describe("termeANoter", () => {
  it("nettoie : minuscules, espaces réduits", () => {
    expect(termeANoter("  Hôpitaux   ORAN ")).toBe("hôpitaux oran");
  });
  it("ignore les termes trop courts ou trop longs", () => {
    expect(termeANoter("a")).toBeNull();
    expect(termeANoter("x".repeat(81))).toBeNull();
  });
  it("n'enregistre jamais un email ni un numéro de téléphone", () => {
    expect(termeANoter("ali@exemple.dz")).toBeNull();
    expect(termeANoter("0555 12 34 56")).toBeNull();
    expect(termeANoter("population 2024")).toBe("population 2024");
  });
});

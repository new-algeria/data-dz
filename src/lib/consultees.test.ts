import { describe, expect, it } from "vitest";
import { ajouterConsultee, analyserConsultees, MAX_CONSULTEES } from "./consultees";

describe("consultées", () => {
  it("met la dernière en tête, sans doublon, et limite la liste", () => {
    expect(ajouterConsultee(["a", "b", "c"], "b")).toEqual(["b", "a", "c"]);
    const longue = Array.from({ length: MAX_CONSULTEES }, (_, i) => `d${i}`);
    expect(ajouterConsultee(longue, "nouvelle")).toHaveLength(MAX_CONSULTEES);
    expect(ajouterConsultee(longue, "nouvelle")[0]).toBe("nouvelle");
    expect(ajouterConsultee(["a"], "")).toEqual(["a"]);
  });
  it("lit le stockage avec tolérance", () => {
    expect(analyserConsultees(null)).toEqual([]);
    expect(analyserConsultees("pas du json")).toEqual([]);
    expect(analyserConsultees('{"a":1}')).toEqual([]);
    expect(analyserConsultees('["pharmacies", 3, "", "ecoles"]')).toEqual(["pharmacies", "ecoles"]);
  });
});

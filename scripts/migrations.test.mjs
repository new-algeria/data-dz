import { describe, expect, it } from "vitest";
import { compterMigrations, messageErreur, problemesNoms, versionsJusqua } from "./migrations.mjs";

describe("migrations", () => {
  it("repère les noms invalides et les versions en double", () => {
    expect(problemesNoms(["20261101000012_a.sql", "20261101000013_b.sql"])).toEqual([]);
    expect(problemesNoms(["20261101000012_a.sql", "20261101000012_b.sql"])).toHaveLength(1);
    expect(problemesNoms(["2026_a.sql", "20261101000014_Majuscule.sql"])).toHaveLength(2);
  });

  it("liste les versions jusqu'à une limite incluse", () => {
    const fichiers = ["20261219000058_c.sql", "20261019000004_a.sql", "20261214000053_b.sql"];
    expect(versionsJusqua(fichiers, "20261214000053")).toEqual(["20261019000004", "20261214000053"]);
    expect(() => versionsJusqua(fichiers, "53")).toThrow();
  });

  it("compte les migrations citées par db push --dry-run", () => {
    const sortie = "Would push these migrations:\n • 20261215000054_synchro_teledetection.sql\n • 20261216000055_synchro_communes.sql\n";
    expect(compterMigrations(sortie)).toBe(2);
    expect(compterMigrations("Remote database is up to date.")).toBe(0);
  });

  it("lit le message d'erreur de la CLI", () => {
    const json = '{"_tag":"Error","error":{"code":"DbConfigIpv6Error","message":"IPv6 is not supported","suggestion":"Use the pooler"}}';
    expect(messageErreur(`Target: project x\n${json}\n`)).toBe("DbConfigIpv6Error — IPv6 is not supported — Use the pooler");
    expect(messageErreur("WARN: x\nfailed SASL auth\n")).toBe("failed SASL auth");
    expect(messageErreur("Target: project x\nDRY RUN: y\n")).toMatch(/diagnostic/);
  });
});

import { describe, expect, it } from "vitest";
import { estNouvelle } from "./carte-catalogue";
import { NOUVEAUTE_NETTOYAGE } from "./carte-twiza";
import { dernieresNouveautes, estRecente, recentsEnPremier, seuilNouveautes } from "./recents";

const maintenant = Date.parse("2026-10-29T12:00:00Z");
const jours = (n: number) => new Date(maintenant - n * 24 * 60 * 60 * 1000).toISOString();
// Catalogue importé il y a longtemps : le seuil est passé, seule la durée compte.
const ancien = seuilNouveautes([{ publie_le: jours(400) }]);

describe("seuil des nouveautés (import initial)", () => {
  it("vaut la date d'ajout médiane + 3 jours", () => {
    const liste = [{ publie_le: jours(10) }, { publie_le: jours(10.1) }, { publie_le: jours(9.9) }, { publie_le: jours(200) }, { publie_le: null, cree_le: jours(1) }];
    expect(seuilNouveautes(liste)).toBe(Date.parse(jours(10)) + 3 * 24 * 60 * 60 * 1000);
    expect(seuilNouveautes([])).toBeNull();
    expect(seuilNouveautes([{}])).toBeNull();
  });

  it("un catalogue importé d'un bloc n'a aucune donnée récente ; un ajout ultérieur l'est", () => {
    const importe = Array.from({ length: 30 }, (_, i) => ({ slug: `import-${i}`, publie_le: jours(10 + i / 100) }));
    const seuil = seuilNouveautes(importe);
    expect(importe.some((donnee) => estRecente(donnee, seuil, maintenant))).toBe(false);
    const ajout = { slug: "ajout", publie_le: jours(0.5) };
    const seuilAvecAjout = seuilNouveautes([...importe, ajout]);
    expect(estRecente(ajout, seuilAvecAjout, maintenant)).toBe(true);
    expect(recentsEnPremier([...importe, ajout], seuilAvecAjout, maintenant)[0].slug).toBe("ajout");
  });

  it("sans seuil (catalogue pas chargé), rien n'est récent", () => {
    expect(estRecente({ publie_le: jours(0.5) }, null, maintenant)).toBe(false);
  });
});

describe("données récentes", () => {
  it("est récente pendant 4 jours après sa première publication", () => {
    expect(estRecente({ publie_le: jours(0.5), cree_le: jours(30) }, ancien, maintenant)).toBe(true);
    expect(estRecente({ publie_le: jours(3.9) }, ancien, maintenant)).toBe(true);
    expect(estRecente({ publie_le: jours(4.1) }, ancien, maintenant)).toBe(false);
    // Sans date de publication : date de création.
    expect(estRecente({ publie_le: null, cree_le: jours(1) }, ancien, maintenant)).toBe(true);
    expect(estRecente({}, ancien, maintenant)).toBe(false);
  });

  it("met les récentes en tête, la plus récente d'abord, sans changer l'ordre des autres", () => {
    const liste = [
      { slug: "b", publie_le: jours(40) },
      { slug: "recente-2", publie_le: jours(2) },
      { slug: "a", publie_le: jours(10) },
      { slug: "recente-1", publie_le: jours(1) },
      { slug: "c", publie_le: null },
    ];
    expect(recentsEnPremier(liste, ancien, maintenant).map((d) => d.slug)).toEqual(["recente-1", "recente-2", "b", "a", "c"]);
    const sansRecente = liste.filter((d) => !d.slug.startsWith("recente"));
    expect(recentsEnPremier(sansRecente, ancien, maintenant)).toBe(sansRecente);
  });
});

describe("dernieresNouveautes", () => {
  const d = (slug: string, publie_le: string | null) => ({ slug, publie_le, cree_le: undefined });
  const seuil = Date.parse("2026-11-01T00:00:00Z");
  it("garde les ajouts après le seuil, du plus récent au plus ancien", () => {
    const liste = [d("ancien", "2026-10-01T00:00:00Z"), d("a", "2026-11-05T00:00:00Z"), d("b", "2026-12-01T00:00:00Z"), d("sans", null)];
    expect(dernieresNouveautes(liste, seuil).map((x) => x.slug)).toEqual(["b", "a"]);
    expect(dernieresNouveautes(liste, seuil, 1).map((x) => x.slug)).toEqual(["b"]);
  });
  it("range la carte « Où nettoyer en premier ? » à sa date, puis la laisse sortir", () => {
    const avant = d("avant", "2026-12-30T17:42:57Z");
    const apres = d("apres", "2027-01-01T16:51:04Z");
    const slugs = (liste: ReturnType<typeof d>[], nombre?: number) => dernieresNouveautes([...liste, NOUVEAUTE_NETTOYAGE], seuil, nombre).map((x) => x.slug);
    expect(slugs([avant, apres])).toEqual(["apres", "cleanup", "avant"]);
    expect(slugs([avant, apres], 1)).toEqual(["apres"]);
  });
  it("rien tant que le seuil est inconnu", () => {
    expect(dernieresNouveautes([d("a", "2026-12-01T00:00:00Z")], null)).toEqual([]);
  });
});

describe("données sans mise en avant", () => {
  it("ni en tête, ni dans « Nouveau sur data-dz », ni badge, mais toujours dans la liste", () => {
    const discrete = { slug: "discrete", publie_le: jours(0.1), mise_en_avant: false };
    const liste = [{ slug: "a", publie_le: jours(40) }, discrete, { slug: "recente", publie_le: jours(1) }];
    expect(recentsEnPremier(liste, ancien, maintenant).map((d) => d.slug)).toEqual(["recente", "a", "discrete"]);
    expect(dernieresNouveautes(liste, Date.parse(jours(30))).map((d) => d.slug)).toEqual(["recente"]);
    expect(estNouvelle(discrete, ancien, maintenant)).toBe(false);
  });
});

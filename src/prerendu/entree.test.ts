import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { supabase } from "@/lib/supabase";
import { changerLangue, chargerCommunaute, chargerLangues, clientRequetes, pagesAPreparer, rendre } from "./entree";
import type { ResumeDonnee } from "@/lib/types";

/**
 * Chaque page publique doit pouvoir s'écrire sans navigateur : un `window` ou un `document` lu pendant l'affichage
 * (hors effet) la ferait disparaître des pages préparées sans que rien ne casse à l'écran.
 */
const donnee = {
  id: "1",
  slug: "pharmacies",
  titre: { fr: "Pharmacies d'Algérie", en: "Algeria pharmacies", ar: "صيدليات الجزائر" },
  description: { fr: "Les pharmacies.", en: "Pharmacies.", ar: "الصيدليات." },
  categorie_slug: "sante",
  mots_cles: [],
  mis_a_jour_le: "2026-12-01T00:00:00Z",
  licence_code: "ODbL-1.0",
  sources: { slug: "geoalgeria", nom: "GeoAlgeria", url: "https://geoalgeria.com" },
  versions: { numero: "1.0.0", nb_lignes: 3807, publie_le: "2026-12-01T00:00:00Z", colonnes: [{ nom: "lat", type: "number" }, { nom: "lon", type: "number" }], apercu: [{ lat: 36, lon: 3 }], fichiers: [] },
  ressources: [],
  readme: "# Documentation lisible",
} as unknown as ResumeDonnee;
const categorie = { slug: "sante", nom: { fr: "Santé", en: "Health", ar: "الصحة" }, icone: "heart-pulse", ordre: 1 };

beforeAll(async () => {
  await chargerLangues();
  clientRequetes.setQueryData(["catalogue", "", null], [donnee]);
  clientRequetes.setQueryData(["categories"], [categorie]);
  clientRequetes.setQueryData(["fiche", "pharmacies"], { ...donnee, categories: categorie, licences: null });
});
afterAll(() => clientRequetes.clear());

// Une page de chaque sorte : les 69 wilayas partagent le même composant.
const parModule = new Map(pagesAPreparer([donnee]).map((page) => [page.module ?? page.chemin, page.chemin]));

describe.each(["fr", "en", "ar"] as const)("rendu sans navigateur (%s)", (langue) => {
  it.each([...parModule.values()])("%s", async (chemin) => {
    await changerLangue(langue);
    const { html, helmet, erreurs } = await rendre(chemin, langue);
    expect(erreurs).toEqual([]);
    expect(html).toContain("<h1");
    expect(helmet.title.toString()).toMatch(/<title[^>]*>[^<]{8,}/);
    if (!/noindex/.test(helmet.meta.toString())) expect(helmet.link.toString()).toContain(`${chemin}?lng=${langue}`);
    // Un contenu en opacité nulle serait invisible sans JavaScript.
    expect(html.match(/style="[^"]*opacity:0[;"]/g) ?? []).toEqual([]);
  });
});

it("la fiche contient ses textes et sa documentation", async () => {
  await changerLangue("fr");
  const { html } = await rendre("/datasets/pharmacies", "fr");
  expect(html).toContain("Pharmacies d&#x27;Algérie");
  expect(html).toContain("Documentation lisible");
});

it("la page d'Alger contient sa ville en 3D (titre, image, lien) dans les trois langues, jamais la scène ; rien sans la donnée", async () => {
  const chiffres = { complet: true, donnees: [], wilayas: [] };
  const villes = {
    ...donnee,
    slug: "batiments-3d",
    ressources: [{ nom: "modele-3d-alger", fichiers: [{ format: "3tz", taille_octets: 1, url: "https://api.test/a", tileset: "https://api.test/tileset.json" }] }],
  } as unknown as ResumeDonnee;
  clientRequetes.setQueryData(["chiffres-wilayas"], chiffres);
  clientRequetes.setQueryData(["catalogue", "", null], [donnee, villes]);
  for (const langue of ["fr", "en", "ar"] as const) {
    await changerLangue(langue);
    const { html, erreurs } = await rendre("/wilayas/16-alger", langue);
    expect(erreurs).toEqual([]);
    expect(html.indexOf('id="titre-3d"')).toBeGreaterThan(0);
    expect(html.indexOf('id="titre-3d"')).toBeLessThan(html.indexOf('id="titre-climat"'));
    expect(html).toContain("/modeles-3d/alger-clair.webp");
    expect(html).toContain("/datasets/batiments-3d");
    expect(html).not.toContain("tileset.json");
    expect((await rendre("/wilayas/09-blida", langue)).html).not.toContain('id="titre-3d"');
  }
  clientRequetes.setQueryData(["catalogue", "", null], [donnee]);
  expect((await rendre("/wilayas/16-alger", "ar")).html).not.toContain('id="titre-3d"');
  clientRequetes.removeQueries({ queryKey: ["chiffres-wilayas"] });
});

it("aucun caractère nul ni lettre coupée, même quand un accent tombe au bord du tampon de React", async () => {
  await changerLangue("ar");
  // Un décalage d'un octet à chaque essai : l'un d'eux tombe forcément au milieu d'une lettre.
  for (let decalage = 0; decalage < 12; decalage++) {
    clientRequetes.setQueryData(["fiche", "essai"], { ...donnee, slug: "essai", titre: { ar: `${"x".repeat(decalage)}${"صيدليات 📈 ".repeat(400)}` }, categories: null, licences: null });
    const { html } = await rendre("/datasets/essai", "ar");
    expect(html).not.toMatch(/[\0\uFFFD]/);
    expect(html).toContain("صيدليات 📈 ".repeat(400).trim());
  }
});

it("l'accueil arrive avec le globe et la ligne des membres, sans la photo de personne", async () => {
  await changerLangue("fr");
  const sansReponse = await rendre("/", "fr");
  expect(sansReponse.html).toContain('id="globe-ocean"');

  const reponse = { nb_membres: 771, visages: ["1", "2", "3"].map((n) => `https://photos.test/${n}.webp`), ecoles: [{ sigle: "ESI", nom: "École supérieure d'informatique", logo_url: "https://logos.test/esi.webp" }] };
  vi.spyOn(supabase, "rpc").mockResolvedValue({ data: reponse, error: null } as never);
  await chargerCommunaute();
  const { html } = await rendre("/", "fr");
  expect(html).toContain(">771</strong>");
  expect(html).toContain("https://logos.test/esi.webp");
  expect(html).toContain("data-communaute=");
  expect(html).not.toContain("photos.test");
});

import { describe, expect, it } from "vitest";
import { filtrerGalerie } from "./galerie-api";
import type { ResumeDonnee } from "./types";

const donnee = (slug: string, categorie_slug: string, nb_telechargements: number, fr: string) =>
  ({ slug, categorie_slug, nb_telechargements, nb_vues: 0, titre: { fr }, mots_cles: [], sources: null }) as unknown as ResumeDonnee;
const liste = [donnee("pharmacies", "sante", 5, "Pharmacies d'Algérie"), donnee("ecoles", "education", 9, "Écoles d'Algérie"), donnee("cliniques", "sante", 7, "Cliniques")];
const slugs = (terme: string, theme: string | null = null) => filtrerGalerie(liste, { terme, theme, langue: "fr" }).map(({ slug }) => slug);

describe("filtrerGalerie", () => {
  it("met les plus téléchargées d'abord", () => expect(slugs("")).toEqual(["ecoles", "cliniques", "pharmacies"]));
  it("filtre par thème et par recherche, sans accents", () => {
    expect(slugs("", "sante")).toEqual(["cliniques", "pharmacies"]);
    expect(slugs("ecole")).toEqual(["ecoles"]);
    expect(slugs("ecole", "sante")).toEqual([]);
  });
  it("garde tout pour une wilaya seule", () => expect(slugs("oran")).toHaveLength(3));
});

import { describe, expect, it } from "vitest";
import { bornerVue, cadreVisible, centrerSur, estVisible, placerReperes, VUE_ENTIERE, ZOOM_MAX, zoomAvant, zoomerAutour } from "./zoom-carte";

const carte = { largeur: 600, hauteur: 600 };
const cadre = cadreVisible({ largeur: 300, hauteur: 300 }, carte);

describe("zoom des cartes de wilayas", () => {
  it("calcule la partie visible, marges comprises", () => {
    expect(cadre).toEqual({ x: 0, y: 0, largeur: 600, hauteur: 600 });
    expect(cadreVisible({ largeur: 600, hauteur: 300 }, carte)).toEqual({ x: -300, y: 0, largeur: 1200, hauteur: 600 });
    expect(cadreVisible({ largeur: 0, hauteur: 0 }, carte)).toEqual({ x: 0, y: 0, ...carte });
  });

  it("ne laisse jamais de vide et ne dépasse pas les limites", () => {
    expect(bornerVue({ echelle: 2, x: 500, y: -5000 }, cadre, carte)).toEqual({ echelle: 2, x: 0, y: -600 });
    expect(bornerVue({ echelle: 99, x: 0, y: 0 }, cadre, carte).echelle).toBe(ZOOM_MAX);
    expect(bornerVue({ echelle: 0.4, x: 80, y: 80 }, cadre, carte)).toEqual(VUE_ENTIERE);
  });

  it("garde le point visé en place", () => {
    const vue = zoomerAutour(VUE_ENTIERE, 3, [300, 150], cadre, carte);
    expect((300 - vue.x) / vue.echelle).toBeCloseTo(300);
    expect((150 - vue.y) / vue.echelle).toBeCloseTo(150);
    expect(zoomerAutour(vue, 1 / 10, [10, 10], cadre, carte)).toEqual(VUE_ENTIERE);
  });

  it("le premier « + » va à la wilaya choisie, sinon au nord", () => {
    const alger = { centre: [330, 20] as [number, number], taille: 14 };
    const surAlger = zoomAvant(VUE_ENTIERE, alger, cadre, carte);
    expect(surAlger.echelle).toBe(8);
    expect(estVisible(alger.centre, surAlger, { ...cadre, y: -100, hauteur: 800 })).toBe(true);
    const nord = zoomAvant(VUE_ENTIERE, null, cadre, carte);
    expect(nord.echelle).toBeGreaterThan(1);
    expect(nord.y).toBe(0);
    // Tout le nord (de 31 à 84 % de la largeur) reste à l'écran.
    expect(0.31 * 600 * nord.echelle + nord.x).toBeGreaterThan(0);
    expect(0.84 * 600 * nord.echelle + nord.x).toBeLessThan(600);
    expect(zoomAvant(nord, alger, cadre, carte).echelle).toBeGreaterThan(nord.echelle);
  });

  it("sait si une wilaya est sortie du cadre", () => {
    const vue = centrerSur([500, 500], 4, cadre, carte);
    expect(estVisible([500, 500], vue, cadre)).toBe(true);
    expect(estVisible([50, 50], vue, cadre)).toBe(false);
  });

  it("écrit le nom s'il tient, sinon le numéro, sans chevauchement", () => {
    const wilayas = [
      { code: "16", centre: [100, 10] as [number, number], taille: 14 },
      { code: "09", centre: [104, 12] as [number, number], taille: 12 },
      { code: "30", centre: [100, 200] as [number, number], taille: 90 },
    ];
    const nom = (code: string) => ({ "16": "Alger", "09": "Blida", "30": "Ouargla" })[code]!;
    const textes = (pixels: number, choisie?: string) => placerReperes(wilayas, pixels, nom, choisie).map((r) => r.texte);
    expect(textes(1)).toEqual(["Ouargla"]);
    // Alger et Blida se touchent : une seule des deux, la wilaya choisie d'abord.
    expect(textes(2)).toEqual(["Ouargla", "16"]);
    expect(textes(2, "09")).toEqual(["09", "Ouargla"]);
    expect(textes(12)).toEqual(["Ouargla", "Alger", "Blida"]);
  });
});

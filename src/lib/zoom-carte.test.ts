import { describe, expect, it } from "vitest";
import { bornerVue, cadreVisible, centrerSur, estVisible, nomsLisibles, VUE_ENTIERE, ZOOM_MAX, zoomAvant, zoomerAutour } from "./zoom-carte";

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

  it("n'écrit un nom que s'il tient dans la wilaya et à l'écran", () => {
    const wilayas = [
      { code: "16", texte: { x: 330, y: 20, largeur: 12, hauteur: 6 } },
      { code: "30", texte: { x: 400, y: 250, largeur: 120, hauteur: 60 } },
    ];
    const nom = (code: string) => (code === "16" ? "Alger" : "Ouargla");
    const codes = (vue: typeof VUE_ENTIERE) => nomsLisibles(wilayas, vue, cadre, 1, nom).map((w) => w.code);
    expect(codes(VUE_ENTIERE)).toEqual([]);
    expect(codes(centrerSur([400, 250], 2, cadre, carte))).toEqual(["30"]);
    expect(codes(centrerSur([330, 20], 6, cadre, carte))).toEqual(["16"]);
    // Rien sous les boutons de zoom.
    const vue = centrerSur([400, 250], 2, cadre, carte);
    expect(nomsLisibles(wilayas, vue, cadre, 1, nom, { x: 280, y: 280, largeur: 40, hauteur: 40 })).toEqual([]);
  });
});

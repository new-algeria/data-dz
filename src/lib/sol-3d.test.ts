import { describe, expect, it, vi } from "vitest";
import { coteTuile, dessinerSol, morceauDuSol, solAutour, STYLES_LIGNES, STYLES_SURFACES, type DescriptionSol, type TracesSol } from "./sol-3d";

const sol: DescriptionSol = {
  version: 1, grille: 4096, bord_image: 1, large: 12, fin: 14, cadre: [2102, 1596, 2103, 1597], fines: ["8410_6386"], annee_images: 2026,
  surfaces: ["parc", "bois", "place", "terrain", "sable", "eau"],
  lignes: ["autoroute", "nationale", "principale", "secondaire", "tertiaire", "rue", "service", "pieton", "escalier", "rail"],
};

function toile() {
  const appels: [string, ...unknown[]][] = [];
  const noter = (nom: string) => (...valeurs: unknown[]) => void appels.push([nom, ...valeurs]);
  const ctx = {
    drawImage: noter("drawImage"), fillRect: noter("fillRect"), setTransform: noter("setTransform"), beginPath: vi.fn(), closePath: vi.fn(),
    moveTo: noter("moveTo"), lineTo: noter("lineTo"), arc: noter("arc"),
    fill(regle?: string) { appels.push(["fill", this.fillStyle, regle]); },
    stroke() { appels.push(["stroke", this.strokeStyle, this.lineWidth]); },
    fillStyle: "", strokeStyle: "", lineWidth: 1, globalAlpha: 1,
  };
  return { ctx: ctx as unknown as CanvasRenderingContext2D, appels, traits: () => appels.filter(([nom]) => nom === "stroke") as [string, string, number][] };
}
const image = { width: 258 } as unknown as CanvasImageSource & { width: number };

describe("sol des villes en 3D", () => {
  it("chaque genre écrit par le robot a son style", () => {
    expect(Object.keys(STYLES_SURFACES).sort()).toEqual([...sol.surfaces].sort());
    expect(Object.keys(STYLES_LIGNES).sort()).toEqual([...sol.lignes].sort());
  });

  it("prend le détail près des bâtiments, sinon la vue d'ensemble, rien hors du modèle", () => {
    expect(morceauDuSol(sol, 8410, 6386, 14)).toEqual({ cle: "sol_14_8410_6386", part: 1, x: 0, y: 0 });
    expect(morceauDuSol(sol, 8410 * 4 + 3, 6386 * 4 + 1, 16)).toEqual({ cle: "sol_14_8410_6386", part: 0.25, x: 0.75, y: 0.25 });
    expect(morceauDuSol(sol, 8411, 6386, 14)).toEqual({ cle: "sol_12_2102_1596", part: 0.25, x: 0.75, y: 0.5 });
    expect(morceauDuSol(sol, 2102, 1596, 12)?.cle).toBe("sol_12_2102_1596");
    expect(morceauDuSol(sol, 2104, 1596, 12)).toBeNull();
    expect(morceauDuSol(sol, 1051, 798, 11)).toBeNull();
  });

  it("mesure une tuile à sa latitude", () => {
    expect(coteTuile(0, 0)).toBeCloseTo(40_075_016.686, 0);
    // Béjaïa (36,75° N) : 2 446 m × cos(36,75°).
    expect(coteTuile(6391, 14)).toBeGreaterThan(1950);
    expect(coteTuile(6391, 14)).toBeLessThan(1970);
  });

  it("une rue a la même largeur en mètres à tous les niveaux, et l'image déborde d'un pixel", () => {
    const traces: TracesSol = { s: [[5, [0, 0, 100, 0, 0, 100]]], l: [[5, [0, 0, 4096, 4096]]] };
    const metres = coteTuile(6386, 14);
    const largeur = (part: number, cote: number) => {
      const { ctx, appels, traits } = toile();
      dessinerSol(ctx, 512, cote, sol, { cle: "", part, x: 0, y: 0 }, image, traces);
      const pixel = 512 / (256 * part);
      expect(appels[0]).toEqual(["drawImage", image, -pixel, -pixel, 258 * pixel, 258 * pixel]);
      const [, , unites] = traits().find(([, couleur]) => couleur === STYLES_LIGNES.rue.couleur)!;
      return (unites / 4096) * metres;
    };
    expect(largeur(1 / 4, metres / 4)).toBeCloseTo(STYLES_LIGNES.rue.largeur, 5);
    expect(largeur(1 / 16, metres / 16)).toBeCloseTo(STYLES_LIGNES.rue.largeur, 5);
  });

  it("dessine l'eau par-dessus les parcs, les trottoirs avant toutes les chaussées, et ignore un genre inconnu", () => {
    const { ctx, appels, traits } = toile();
    dessinerSol(ctx, 512, 500, sol, { cle: "", part: 1 / 4, x: 0, y: 0 }, image, { s: [[99, [0, 0, 1, 0, 0, 1]]], l: [[99, [7, 7, 1, 1]]] });
    expect(appels.filter(([nom]) => nom === "moveTo")).toEqual([]);
    const surfaces = appels.filter(([nom]) => nom === "fill").map(([, couleur]) => couleur);
    expect(surfaces[surfaces.length - 1]).toBe(STYLES_SURFACES.eau[0]);
    const couleurs = traits().map(([, couleur]) => couleur);
    expect(couleurs.lastIndexOf("#bfb5a5")).toBeLessThan(couleurs.indexOf(STYLES_LIGNES.escalier.couleur));
  });

  it("décode les écarts et dessine les arbres seulement de près", () => {
    const traces: TracesSol = { s: [], l: [[5, [10, 20, 5, -5, 1, 1]]], a: [100, 200] };
    const pres = toile();
    dessinerSol(pres.ctx, 512, 250, sol, { cle: "", part: 1 / 8, x: 0, y: 0 }, image, traces);
    expect(pres.appels.filter(([nom]) => nom === "lineTo").slice(0, 2)).toEqual([["lineTo", 15, 15], ["lineTo", 16, 16]]);
    expect(pres.appels.some(([nom]) => nom === "arc")).toBe(true);
    const loin = toile();
    dessinerSol(loin.ctx, 512, 8000, sol, { cle: "", part: 1, x: 0, y: 0 }, image, traces);
    expect(loin.appels.some(([nom]) => nom === "arc")).toBe(false);
  });

  it("précharge le sol autour de la vue, le plus proche d'abord et sans doublon", () => {
    // Centre de la tuile fine 14/8410/6386 ; autour, seule la vue d'ensemble existe.
    const lon = ((8410.5 / 2 ** 14) * 360) - 180;
    const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * 6386.5) / 2 ** 14))) * 180) / Math.PI;
    expect(solAutour(sol, lon, lat)).toEqual(["sol_14_8410_6386", "sol_12_2102_1596"]);
    expect(solAutour({ ...sol, fines: ["8410_6386", "8411_6386", "8409_6385"] }, lon, lat)).toEqual(["sol_14_8410_6386", "sol_12_2102_1596", "sol_14_8411_6386", "sol_14_8409_6385"]);
    expect(solAutour(sol, 0, 0)).toEqual([]);
  });
});

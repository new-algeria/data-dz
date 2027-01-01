import { describe, expect, it, vi } from "vitest";
import { dessinZellige, VUE_ZELLIGE } from "./dessin-zellige";
import { dessinEquipe } from "./dessin-equipe";
import { creerLecteurGroupe, niveauAFeter, niveauAtteint, NIVEAUX, prochainNiveau, roleEquipe } from "./ornements";

describe("niveaux de l'ornement", () => {
  it("donne le niveau atteint aux seuils 1, 3, 5 et 10", () => {
    const codes = [0, 1, 2, 3, 4, 5, 9, 10, 40].map((n) => niveauAtteint(n)?.code ?? null);
    expect(codes).toEqual([null, "premierCarreau", "premierCarreau", "motif", "motif", "rosace", "rosace", "grandeMosaique", "grandeMosaique"]);
  });

  it("dit ce qui manque pour le prochain", () => {
    expect(prochainNiveau(0)).toMatchObject({ code: "premierCarreau", manquants: 1 });
    expect(prochainNiveau(3)).toMatchObject({ code: "rosace", manquants: 2 });
    expect(prochainNiveau(10)).toBeNull();
  });

  it("ne fête un niveau qu'une fois, même perdu puis regagné", () => {
    expect(niveauAFeter({ carreaux: 5, niveau_vu: 2 })?.code).toBe("rosace");
    expect(niveauAFeter({ carreaux: 5, niveau_vu: 3 })).toBeNull();
    expect(niveauAFeter({ carreaux: 3, niveau_vu: 3 })).toBeNull();
    expect(niveauAFeter({ carreaux: 0, niveau_vu: 0 })).toBeNull();
    expect(niveauAFeter(null)).toBeNull();
  });
});

describe("lecture groupée des carreaux", () => {
  it("fait un seul appel, sans doublon, et rend 0 à qui n'a rien", async () => {
    const lire = vi.fn(async () => new Map([["amina", 5]]));
    const charger = creerLecteurGroupe(lire, 0, 1);
    expect(await Promise.all([charger("amina"), charger("karim"), charger("amina")])).toEqual([5, 0, 5]);
    expect(lire.mock.calls).toEqual([[["amina", "karim"]]]);
    expect(await charger("amina")).toBe(5);
    expect(lire).toHaveBeenCalledTimes(2);
  });

  it("coupe en lots de 100 et transmet une erreur", async () => {
    const lire = vi.fn(async (p: string[]) => new Map(p.map((x) => [x, 1])));
    const charger = creerLecteurGroupe(lire, 0, 1);
    await Promise.all(Array.from({ length: 150 }, (_, i) => charger(`m${i}`)));
    expect(lire.mock.calls.map(([p]) => p.length)).toEqual([100, 50]);
    await expect(creerLecteurGroupe(() => Promise.reject(new Error("non")), 0, 1)("amina")).rejects.toThrow("non");
  });
});

describe("dessin du zellige", () => {
  it("reste dans son cadre, sauf l'étoile du haut de la grande mosaïque qui peut un peu dépasser", () => {
    const { debut, taille } = VUE_ZELLIGE;
    for (const { niveau } of NIVEAUX)
      for (const simple of [false, true]) {
        const nombres = dessinZellige(niveau, simple).flatMap((f) =>
          "points" in f ? f.points.split(/[ ,]/).map(Number) : "epaisseur" in f && "rayon" in f ? [100 - f.rayon - f.epaisseur / 2, 100 + f.rayon + f.epaisseur / 2] : []
        );
        expect(nombres.every((n) => n >= debut - (niveau === 4 ? 10 : 1) && n <= debut + taille + 1)).toBe(true);
      }
  });
});

describe("ornements de l'équipe", () => {
  it("ne les donne qu'à la modération et à l'administration", () => {
    expect(["admin", "moderateur", "contributeur", "membre", null, undefined].map(roleEquipe)).toEqual(["admin", "moderateur", null, null, null, null]);
  });

  it("restent dans le même cadre que ceux des membres, sans laisser de valeur impossible", () => {
    const { debut, taille } = VUE_ZELLIGE;
    for (const role of ["moderateur", "admin"] as const)
      for (const simple of [false, true]) {
        const formes = dessinEquipe(role, simple);
        expect(JSON.stringify(formes)).not.toMatch(/NaN|null/);
        const nombres = formes.flatMap((f) => ("points" in f ? f.points.split(/[ ,]/).map(Number) : "ligne" in f ? f.ligne.split(/[ ,]/).map(Number) : []));
        expect(Math.min(...nombres)).toBeGreaterThanOrEqual(debut - 11);
        expect(Math.max(...nombres)).toBeLessThanOrEqual(debut + taille + 1);
      }
  });
});

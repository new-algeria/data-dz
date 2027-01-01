import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import { communauteEnJson, communautePreparee, debutRotation, listeEcoles, nettoyerCommunaute, nombreCompact, rotationSuivante, sansPhotos, visagesAffiches } from "./accueil-communaute";

const logo = (sigle: string) => ({ sigle, nom: `École ${sigle}`, logo_url: `https://www.data-dz.com/etablissements/${sigle}.webp` });

describe("nettoyerCommunaute", () => {
  it("garde le nombre, les photos et les écoles valides", () => {
    const c = nettoyerCommunaute({
      nb_membres: 610,
      visages: ["https://a.test/1.webp", "https://a.test/2.webp"],
      ecoles: [logo("ENP"), logo("ESI")],
    });
    expect(c).toEqual({
      nbMembres: 610,
      visages: ["https://a.test/1.webp", "https://a.test/2.webp"],
      ecoles: [logo("ENP"), logo("ESI")],
      organismes: [],
    });
  });

  it("écarte les adresses non https, les écoles sans logo et coupe à 5", () => {
    const c = nettoyerCommunaute({
      nb_membres: 12,
      visages: ["http://a.test/1.png", "javascript:alert(1)", null, ...Array.from({ length: 7 }, (_, i) => `https://a.test/${i}.png`)],
      ecoles: [{ sigle: "X", nom: "X", logo_url: null }, { nom: "", logo_url: "https://a.test/l.png" }, ...["A", "B", "C", "D", "E", "F"].map(logo)],
    });
    expect(c?.visages).toHaveLength(5);
    expect(c?.visages.every((v) => v.startsWith("https://"))).toBe(true);
    expect(c?.ecoles.map((e) => e.sigle)).toEqual(["A", "B", "C", "D", "E"]);
  });

  it("sigle vide → null ; rien sans membre ou réponse illisible", () => {
    expect(nettoyerCommunaute({ nb_membres: 3, ecoles: [{ sigle: " ", nom: "Lycée", logo_url: "https://a.test/l.png" }] })?.ecoles[0].sigle).toBeNull();
    expect(nettoyerCommunaute({ nb_membres: 0 })).toBeNull();
    expect(nettoyerCommunaute(null)).toBeNull();
    expect(nettoyerCommunaute("610")).toBeNull();
  });
});

describe("organismes", () => {
  it("mêmes contrôles que les écoles, 8 au plus", () => {
    const c = nettoyerCommunaute({ nb_membres: 9, organismes: [{ nom: "X", logo_url: "http://a.test/x.png" }, ...Array.from({ length: 10 }, (_, i) => logo(`O${i}`))] });
    expect(c?.ecoles).toEqual([]);
    expect(c?.organismes.map((o) => o.sigle)).toEqual(["O0", "O1", "O2", "O3", "O4", "O5", "O6", "O7"]);
  });
});

describe("rotation des logos", () => {
  const derouler = (nb: number, pas: number, lisible?: (rang: number) => boolean) => {
    const etapes = [debutRotation(nb)];
    for (let i = 0; i < pas; i++) etapes.push(rotationSuivante(etapes[i], nb, lisible));
    return etapes.map((e) => e.cases);
  };
  it("montre d'abord les 4 écoles, puis les organismes prennent les cases l'une après l'autre", () => {
    expect(derouler(6, 3)).toEqual([[0, 1, 2, 3], [4, 1, 2, 3], [4, 5, 2, 3], [4, 5, 0, 3]]);
  });
  it("ne montre jamais deux fois le même logo et les montre tous", () => {
    for (const nb of [5, 6, 9, 13]) {
      const etapes = derouler(nb, nb * 4);
      for (const cases of etapes) expect(new Set(cases).size).toBe(4);
      expect(new Set(etapes.flat()).size).toBe(nb);
    }
  });
  it("rien de plus à montrer : rien ne bouge", () => {
    for (const nb of [0, 2, 4]) {
      const debut = debutRotation(nb);
      expect(rotationSuivante(debut, nb)).toBe(debut);
    }
  });
  it("saute un logo illisible", () => {
    expect(derouler(6, 12, (rang) => rang !== 4).flat()).not.toContain(4);
    const debut = debutRotation(5);
    expect(rotationSuivante(debut, 5, (rang) => rang !== 4)).toBe(debut);
  });
});

describe("visagesAffiches", () => {
  it("aucune photo sous 3", () => {
    expect(visagesAffiches({ nbMembres: 5, visages: ["https://a/1", "https://a/2"], ecoles: [], organismes: [] })).toEqual([]);
    expect(visagesAffiches({ nbMembres: 5, visages: ["https://a/1", "https://a/2", "https://a/3"], ecoles: [], organismes: [] })).toHaveLength(3);
  });
  it("photos pas encore connues : cinq places gardées", () => {
    expect(visagesAffiches({ nbMembres: 5, visages: null, ecoles: [], organismes: [] })).toEqual([null, null, null, null, null]);
  });
});

describe("ligne de la page préparée", () => {
  const complete = { nbMembres: 771, visages: ["https://a.test/membre.webp"], ecoles: [logo("ENP"), logo("ESI")], organismes: [logo("Yassir")] };
  const avecPage = (json?: string) => vi.stubGlobal("document", { querySelector: () => (json === undefined ? null : { dataset: { communaute: json } }) });
  afterEach(() => vi.unstubAllGlobals());

  it("ne contient jamais la photo d'un membre", () => {
    expect(sansPhotos(complete).visages).toBeNull();
    expect(communauteEnJson(complete)).not.toContain("membre.webp");
  });
  it("est relue telle quelle, places des photos comprises", () => {
    avecPage(communauteEnJson(complete));
    expect(communautePreparee()).toEqual({ ...complete, visages: null });
  });
  it("absente ou abîmée : rien", () => {
    expect(communautePreparee()).toBeNull();
    for (const json of [undefined, "", "{", "null"]) {
      avecPage(json);
      expect(communautePreparee()).toBeNull();
    }
  });
});

describe("nombreCompact", () => {
  it("écrit les milliers avec un k", () => {
    expect(nombreCompact(610, "fr")).toBe("610");
    expect(nombreCompact(5605, "fr").replace(/\s/g, " ")).toBe("5,6 k");
    expect(nombreCompact(5605, "en")).toBe("5.6K");
    expect(nombreCompact(1000, "en")).toBe("1K");
  });
});

describe("listeEcoles", () => {
  it("relie les sigles comme une phrase", () => {
    expect(listeEcoles([logo("ENP"), logo("ESI"), logo("USTHB")], "fr")).toBe("ENP, ESI et USTHB");
    expect(listeEcoles([{ sigle: null, nom: "Université de Béjaïa", logo_url: "https://a/l" }], "fr")).toBe("Université de Béjaïa");
    expect(listeEcoles([], "fr")).toBe("");
  });
});

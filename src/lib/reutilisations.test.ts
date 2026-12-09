import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import {
  cheminImage,
  chiffresReutilisations,
  ETABLISSEMENT_AUTRE,
  etablissementsPresents,
  filtrerReutilisations,
  hebergeurCode,
  nomEtablissement,
  problemeImage,
  urlValide,
  validerReutilisation,
  valeursDepuis,
  valeursVides,
  versColonnes,
  type Reutilisation,
} from "./reutilisations";

const projet = (sur: Partial<Reutilisation>): Reutilisation => ({
  id: "r1",
  auteur_id: "u1",
  titre: "Carte des pharmacies",
  description: "Une carte interactive des pharmacies par wilaya.",
  type: "carte",
  url_code: "https://github.com/a/b",
  url_demo: null,
  etablissement_id: null,
  etablissement_autre: null,
  auteurs: null,
  image_url: null,
  statut: "publiee",
  commentaire_moderation: null,
  revue_le: null,
  publie_le: "2026-12-08T10:00:00Z",
  cree_le: "2026-12-08T09:00:00Z",
  mis_a_jour_le: "2026-12-08T10:00:00Z",
  etablissements: null,
  profils: { pseudo: "amina", nom_affiche: "Amina", avatar_url: null },
  donnees: [{ dataset_id: "d1" }],
  ...sur,
});

const valeursOk = () => ({
  ...valeursVides(),
  titre: "Carte des pharmacies",
  description: "Une carte interactive des pharmacies par wilaya.",
  urlCode: "https://github.com/a/b",
  donnees: ["d1"],
});

describe("urlValide", () => {
  it("n'accepte que le https", () => {
    expect(urlValide("https://github.com/a/b")).toBe(true);
    expect(urlValide("  https://gitlab.com/a  ")).toBe(true);
    expect(urlValide("http://github.com/a")).toBe(false);
    expect(urlValide("https://localhost")).toBe(false);
    expect(urlValide("https://a b.com")).toBe(false);
    expect(urlValide("github.com/a")).toBe(false);
    expect(urlValide(`https://a.com/${"x".repeat(500)}`)).toBe(false);
  });
});

describe("hebergeurCode", () => {
  it("reconnaît les hébergeurs courants", () => {
    expect(hebergeurCode("https://github.com/a/b")).toBe("GitHub");
    expect(hebergeurCode("https://www.kaggle.com/code/x")).toBe("Kaggle");
    expect(hebergeurCode("https://colab.research.google.com/drive/1")).toBe("Google Colab");
    expect(hebergeurCode("https://exemple.dz/projet")).toBeNull();
    expect(hebergeurCode("pas une url")).toBeNull();
  });
});

describe("validerReutilisation", () => {
  it("accepte un projet complet", () => {
    expect(validerReutilisation(valeursOk())).toEqual({});
  });
  it("signale chaque champ invalide", () => {
    const erreurs = validerReutilisation({
      ...valeursVides(),
      titre: "abc",
      description: "court",
      urlCode: "http://x.com",
      urlDemo: "ftp://x",
      etablissement: ETABLISSEMENT_AUTRE,
      etablissementAutre: " ",
      auteurs: "x".repeat(301),
    });
    expect(erreurs).toEqual({
      titre: "titre",
      description: "description",
      urlCode: "url",
      urlDemo: "url",
      etablissementAutre: "etablissement",
      auteurs: "auteurs",
      donnees: "donnees",
    });
  });
  it("limite à 10 données", () => {
    expect(validerReutilisation({ ...valeursOk(), donnees: Array.from({ length: 11 }, (_, i) => `d${i}`) }).donnees).toBe("donnees");
  });
});

describe("versColonnes et valeursDepuis", () => {
  it("nettoie et choisit entre établissement de la liste et « Autre »", () => {
    expect(versColonnes({ ...valeursOk(), etablissement: "e1", etablissementAutre: "ignoré", urlDemo: " " }, null)).toMatchObject({
      etablissement_id: "e1",
      etablissement_autre: null,
      url_demo: null,
      auteurs: null,
    });
    expect(versColonnes({ ...valeursOk(), etablissement: ETABLISSEMENT_AUTRE, etablissementAutre: " Univ. de Béjaïa " }, "https://x.co/i.webp")).toMatchObject({
      etablissement_id: null,
      etablissement_autre: "Univ. de Béjaïa",
      image_url: "https://x.co/i.webp",
    });
  });
  it("retrouve les valeurs d'un projet existant", () => {
    expect(valeursDepuis(projet({ etablissement_autre: "Univ. de Béjaïa" }))).toMatchObject({
      etablissement: ETABLISSEMENT_AUTRE,
      etablissementAutre: "Univ. de Béjaïa",
      donnees: ["d1"],
    });
    expect(valeursDepuis(projet({ etablissement_id: "e1" })).etablissement).toBe("e1");
  });
});

describe("établissements", () => {
  const ensia = { id: "e1", nom: "École nationale supérieure d'intelligence artificielle", sigle: "ENSIA" };
  it("affiche le sigle, le nom complet en infobulle, et le logo s'il y en a un", () => {
    expect(nomEtablissement(projet({ etablissement_id: "e1", etablissements: ensia }))).toEqual({ court: "ENSIA", complet: ensia.nom, sigle: "ENSIA", logo: null });
    expect(nomEtablissement(projet({ etablissement_id: "e1", etablissements: { ...ensia, logo_url: "https://x/l.png" } }))?.logo).toBe("https://x/l.png");
    expect(nomEtablissement(projet({ etablissement_autre: "Univ. de Béjaïa" }))?.court).toBe("Univ. de Béjaïa");
    expect(nomEtablissement(projet({}))).toBeNull();
  });
  it("filtre par type, établissement et donnée", () => {
    const liste = [
      projet({ id: "a", type: "carte", etablissement_id: "e1", etablissements: ensia }),
      projet({ id: "b", type: "analyse", etablissement_autre: "Univ. de Béjaïa", donnees: [{ dataset_id: "d2" }] }),
      projet({ id: "c", type: "carte" }),
    ];
    const ids = (f: Parameters<typeof filtrerReutilisations>[1]) => filtrerReutilisations(liste, f).map((r) => r.id);
    expect(ids({ type: "carte", etablissement: null, donnee: null })).toEqual(["a", "c"]);
    expect(ids({ type: null, etablissement: "e1", donnee: null })).toEqual(["a"]);
    expect(ids({ type: null, etablissement: "Univ. de Béjaïa", donnee: null })).toEqual(["b"]);
    expect(ids({ type: null, etablissement: null, donnee: "d2" })).toEqual(["b"]);
    expect(etablissementsPresents(liste).map((e) => e.nom)).toEqual(["ENSIA", "Univ. de Béjaïa"]);
    expect(chiffresReutilisations(liste)).toEqual({ projets: 3, etablissements: 2, donnees: 2 });
  });
});

describe("images", () => {
  it("vérifie le format et une taille raisonnable avant recadrage", () => {
    expect(problemeImage({ type: "image/png", size: 1000 })).toBeNull();
    expect(problemeImage({ type: "image/gif", size: 1000 })).toBe("format");
    expect(problemeImage({ type: "image/jpeg", size: 20 * 1024 * 1024 })).toBe("taille");
  });
  it("retrouve le chemin de stockage d'une URL publique", () => {
    expect(cheminImage("https://x.supabase.co/storage/v1/object/public/reutilisations/u1/projet-1.webp")).toBe("u1/projet-1.webp");
    expect(cheminImage("https://autre.site/image.png")).toBeNull();
    expect(cheminImage(null)).toBeNull();
  });
});

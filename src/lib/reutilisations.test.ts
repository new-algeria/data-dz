import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import {
  apercuReutilisation,
  cheminImage,
  chiffresReutilisations,
  ETABLISSEMENT_AUTRE,
  etablissementsPresents,
  filtrerReutilisations,
  nomEtablissement,
  plateformeCode,
  plateformeDemo,
  problemeImage,
  projetsAGerer,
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

describe("plateformes", () => {
  it("reconnaît les hébergeurs de code", () => {
    expect(plateformeCode("https://github.com/a/b")).toEqual({ id: "github", nom: "GitHub" });
    expect(plateformeCode(" https://www.kaggle.com/code/x ")?.nom).toBe("Kaggle");
    expect(plateformeCode("https://huggingface.co/a/b")?.id).toBe("hugging-face");
    expect(plateformeCode("https://colab.research.google.com/drive/1")?.nom).toBe("Google Colab");
    expect(plateformeCode("https://exemple.dz/projet")).toBeNull();
    expect(plateformeCode("https://fauxgithub.com/a")).toBeNull();
    expect(plateformeCode("pas une url")).toBeNull();
  });

  it("reconnaît les sites de démo, qui ne sont pas du code", () => {
    expect(plateformeDemo("https://youtu.be/x")?.id).toBe("youtube");
    expect(plateformeDemo("https://a-b.hf.space")?.nom).toBe("Hugging Face");
    expect(plateformeDemo("https://moi.github.io/carte")?.nom).toBe("GitHub Pages");
    expect(plateformeDemo("https://github.com/a/b")?.id).toBe("github");
    expect(plateformeCode("https://youtu.be/x")).toBeNull();
  });

  it("a un logo pour chaque plateforme", () => {
    const adresses = ["github.com", "gitlab.com", "kaggle.com", "huggingface.co", "colab.research.google.com", "observablehq.com", "codeberg.org", "bitbucket.org", "youtube.com", "a.hf.space", "a.streamlit.app", "a.github.io", "a.vercel.app", "a.netlify.app"];
    for (const adresse of adresses) {
      const plateforme = plateformeDemo(`https://${adresse}/x`);
      expect(plateforme && existsSync(`public/logos/plateformes/${plateforme.id}.svg`), adresse).toBe(true);
    }
  });
});

describe("apercuReutilisation", () => {
  const options = {
    profil: { pseudo: "amine", nom_affiche: "Amine", avatar_url: null },
    etablissements: [{ id: "e1", nom: "École nationale", sigle: "ENP", ville: null, actif: true }],
    image: null,
    textes: { titre: "Ton projet ici", description: "Une analyse…" },
  };

  it("montre des textes d'attente et l'auteur tant que rien n'est saisi", () => {
    const r = apercuReutilisation(valeursVides(), options);
    expect(r).toMatchObject({ titre: "Ton projet ici", description: "Une analyse…", url_demo: null, image_url: null, donnees: [] });
    expect(r.profils?.nom_affiche).toBe("Amine");
    expect(nomEtablissement(r)).toBeNull();
  });

  it("reprend la saisie, et la démo seulement si son adresse est complète", () => {
    const v = { ...valeursVides(), titre: " Ma carte ", etablissement: "e1", donnees: ["d1"], urlDemo: "https://you" };
    const r = apercuReutilisation(v, { ...options, image: "blob:x" });
    expect(r).toMatchObject({ titre: "Ma carte", url_demo: null, image_url: "blob:x", donnees: [{ dataset_id: "d1" }] });
    expect(nomEtablissement(r)?.court).toBe("ENP");
    expect(apercuReutilisation({ ...v, urlDemo: "https://youtu.be/x" }, options).url_demo).toBe("https://youtu.be/x");
    expect(nomEtablissement(apercuReutilisation({ ...v, etablissement: ETABLISSEMENT_AUTRE, etablissementAutre: "USTO" }, options))?.court).toBe("USTO");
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

describe("projetsAGerer", () => {
  const liste = [
    projet({ id: "publie", cree_le: "2026-12-20T09:00:00Z" }),
    projet({ id: "attente", titre: "Écoles de Béjaïa", statut: "en_attente", cree_le: "2026-12-01T09:00:00Z", profils: { pseudo: "sofiane", nom_affiche: null, avatar_url: null } }),
    projet({ id: "refuse", statut: "refusee", cree_le: "2026-12-25T09:00:00Z", etablissement_autre: "Université de Béjaïa" }),
  ];
  const ids = (statut: Reutilisation["statut"] | null, terme = "") => projetsAGerer(liste, statut, terme).map((r) => r.id);

  it("montre tout, les projets à relire d'abord puis les plus récents", () => expect(ids(null)).toEqual(["attente", "refuse", "publie"]));
  it("filtre par statut, publié et refusé compris", () => {
    expect(ids("publiee")).toEqual(["publie"]);
    expect(ids("refusee")).toEqual(["refuse"]);
  });
  it("cherche sans accents dans le titre, l'auteur et l'école", () => {
    expect(ids(null, "bejaia")).toEqual(["attente", "refuse"]);
    expect(ids(null, "SOFIANE ecoles")).toEqual(["attente"]);
    expect(ids("publiee", "bejaia")).toEqual([]);
  });
});

import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({ supabase: {} }));

import { domaineEmail, estDomaineAcademique, etablissementDuDomaine, fournisseurAffiche, genreDomaine, lireDomaines } from "./comptes";

const ecoles = [
  { sigle: "ENSIA", domaines: ["ensia.edu.dz"] },
  { sigle: "ENP", domaines: ["enp.edu.dz"] },
  { sigle: "UMMTO", domaines: ["ummto.dz"] },
  { sigle: "FGEI", domaines: ["fgei.ummto.dz"] },
  { sigle: "Sans", domaines: [] },
];

describe("fournisseurAffiche", () => {
  it("préfère Google, puis GitHub, puis Facebook ; rien pour email seul", () => {
    expect(fournisseurAffiche(["email", "google"])).toBe("google");
    expect(fournisseurAffiche(["github", "facebook"])).toBe("github");
    expect(fournisseurAffiche(["email"])).toBeNull();
    expect(fournisseurAffiche([])).toBeNull();
  });
});

describe("domaineEmail", () => {
  it("met en minuscules et écarte les emails invalides", () => {
    expect(domaineEmail(" Amina@ENSIA.edu.dz ")).toBe("ensia.edu.dz");
    expect(domaineEmail("sans-arobase")).toBeNull();
    expect(domaineEmail(null)).toBeNull();
  });
});

describe("etablissementDuDomaine", () => {
  it("reconnaît le domaine exact et les sous-domaines, le plus précis d'abord", () => {
    expect(etablissementDuDomaine("ensia.edu.dz", ecoles)?.sigle).toBe("ENSIA");
    expect(etablissementDuDomaine("g.enp.edu.dz", ecoles)?.sigle).toBe("ENP");
    expect(etablissementDuDomaine("fgei.ummto.dz", ecoles)?.sigle).toBe("FGEI");
    expect(etablissementDuDomaine("lsi.ummto.dz", ecoles)?.sigle).toBe("UMMTO");
  });
  it("ne confond pas un domaine qui finit pareil", () => {
    expect(etablissementDuDomaine("xenp.edu.dz", ecoles)).toBeNull();
    expect(etablissementDuDomaine(null, ecoles)).toBeNull();
  });
});

describe("genreDomaine", () => {
  it("classe les domaines de l'exemple", () => {
    expect(genreDomaine("ensia.edu.dz", true)).toBe("etablissement");
    expect(genreDomaine("univ-batna2.dz", false)).toBe("academique");
    expect(genreDomaine("univ-oeb.dz", false)).toBe("academique");
    expect(genreDomaine("univ-skikda.dz", false)).toBe("academique");
    expect(genreDomaine("craag.dz", false)).toBe("organisme");
    expect(genreDomaine("ade.dz", false)).toBe("organisme");
    expect(genreDomaine("gmail.com", false)).toBe("personnel");
    expect(genreDomaine("yahoo.fr", false)).toBe("personnel");
    expect(genreDomaine(null, false)).toBe("personnel");
  });
  it("repère les domaines académiques", () => {
    expect(estDomaineAcademique("ensta.edu.dz")).toBe(true);
    expect(estDomaineAcademique("ox.ac.uk")).toBe(true);
    expect(estDomaineAcademique("agire.dz")).toBe(false);
  });
});

describe("lireDomaines", () => {
  it("retire @, met en minuscules, écarte les doublons et les valeurs invalides", () => {
    expect(lireDomaines("@ENSIA.edu.dz, ensia.edu.dz ; esi.dz pas-un-domaine")).toEqual(["ensia.edu.dz", "esi.dz"]);
  });
});

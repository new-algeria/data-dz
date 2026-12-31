import { describe, expect, it } from "vitest";
import { actionVisuelle, apercuSurvol } from "./carte-catalogue";
import { genreRecherche } from "./genre-recherche";
import { autresMarques, bilanMedicaments, lireDosage, medicamentsDesLignes, nomPays } from "./medicaments";
import { activitesDesLignes, adresseLegere, chercher, domainesActivites, lireLignes } from "./recherche-fiche";
import fr from "@/locales/fr/translation.json";

const base = {
  numero_enregistrement: "1", dci: "PARACETAMOL", code_dci: "03 B 081", dosage: "1000MG", forme: "Comprimé", forme_officielle: "COMPRIME", conditionnement: "B/08",
  domaine: "Douleur et fièvre", laboratoire: "LABO A", pays_laboratoire: "Algérie", origine: "Fabriqué en Algérie", type: "Générique", liste: "", delivrance: "Hôpital et pharmacie",
  statut: "Enregistré", date_enregistrement: "2021-06-22", date_derniere_decision: "2024-08-07", date_retrait: "", motif_retrait: "", remboursable: "Oui", tarif_reference_boite_da: "40.0",
};
const LIGNES = [
  { ...base, nom_commercial: "DOLIPRANE", statut: "Retiré", date_retrait: "2011-05-08", motif_retrait: "RETRAIT", remboursable: "", tarif_reference_boite_da: "" },
  { ...base, nom_commercial: "DOLIPRANE" },
  { ...base, nom_commercial: "PARALGAN", laboratoire: "SAIDAL", dosage: "1000 MG", forme_officielle: "COMPRIME PELLICULE" },
  { ...base, nom_commercial: "PARALGAN LP", laboratoire: "SAIDAL" },
  { ...base, nom_commercial: "PARAEFF", forme_officielle: "COMPRIME EFFERVESSANT" },
  { ...base, nom_commercial: "PARACETAMOL X", laboratoire: "LABO B", origine: "Importé", pays_laboratoire: "France", remboursable: "Non", tarif_reference_boite_da: "", date_derniere_decision: "2026-06-28" },
  { ...base, nom_commercial: "BIO", type: "Biologique" },
];
const colonnes = (ligne: object) => Object.keys(ligne).map((nom) => ({ nom, type: "texte" as const }));

describe("recherche de médicaments", () => {
  const medicaments = medicamentsDesLignes(LIGNES);
  const noms = (terme: string) => chercher(medicaments, terme).trouves.map(({ nom, statut }) => `${nom}:${statut}`);

  it("remplace la courbe des tarifs, qui n'avait pas de sens, sur la fiche et au survol", () => {
    const donnee = { ressources: [], versions: { numero: "1", nb_lignes: 7, publie_le: null, colonnes: colonnes(LIGNES[0]) } } as unknown as Parameters<typeof actionVisuelle>[0];
    expect(actionVisuelle(donnee)).toBe("medicaments");
    expect(apercuSurvol(donnee)).toBeNull();
  });

  it("montre d'abord les médicaments encore enregistrés, sans tarif pour les autres", () => {
    expect(noms("doliprane")).toEqual(["DOLIPRANE:enregistre", "DOLIPRANE:retire"]);
    expect(noms("Doliprane 1000 mg")).toHaveLength(2);
    expect(noms("saidal")).toHaveLength(2);
    expect(noms("paracétamol")[0]).toBe("PARACETAMOL X:enregistre");
    expect(medicaments.find(({ statut }) => statut === "retire")).toMatchObject({ dateRetrait: "2011-05-08", tarifBoite: null, remboursable: null });
  });

  it("dit quand un nom est seulement proche", () => {
    expect(chercher(medicaments, "dolyprane")).toMatchObject({ approche: true });
    expect(chercher(medicaments, "doliprane").approche).toBe(false);
    expect(chercher(medicaments, "zzzzzz")).toEqual({ trouves: [], approche: false });
    // Un dosage ne se devine pas.
    expect(chercher(medicaments, "doliprane 1500").trouves).toEqual([]);
  });

  it("ne compare ni libération prolongée, ni effervescent, ni médicament biologique ou retiré", () => {
    const un = (nom: string, statut = "enregistre") => medicaments.find((m) => m.nom === nom && m.statut === statut)!;
    expect(autresMarques(medicaments, un("DOLIPRANE")).map(({ nom }) => nom)).toEqual(["PARACETAMOL X", "PARALGAN"]);
    for (const nom of ["PARALGAN LP", "PARAEFF", "BIO"]) expect(autresMarques(medicaments, un(nom))).toEqual([]);
    expect(autresMarques(medicaments, un("DOLIPRANE", "retire"))).toEqual([]);
  });

  it("compte sur les médicaments enregistrés seulement", () => {
    expect(bilanMedicaments(medicaments)).toEqual({ enregistres: 6, partAlgerie: 83, remboursables: 5, derniereDecision: "2026-06-28" });
  });

  it("écrit les dosages lisiblement sans changer de valeur", () => {
    expect(lireDosage("1000MG")).toBe("1000 mg");
    expect(lireDosage("120MG/5ML (2,4G/100ML)")).toBe("120 mg/5 mL (2,4 g/100 mL)");
    expect(lireDosage("50µG/DOSE")).toBe("50µG/DOSE");
    expect(lireDosage("10MUI/0,1G")).toBe("10MUI/0,1 g");
  });

  it("traduit formes, domaines et pays", () => {
    expect(fr.visuel.medicaments.formes).toHaveProperty(medicaments[0].forme);
    expect(fr.visuel.medicaments.domaines).toHaveProperty(medicaments[0].domaine);
    expect(nomPays("Algérie", "en")).toBe("Algeria");
    expect(nomPays("Pays inconnu", "en")).toBe("Pays inconnu");
  });
});

describe("activités d'auto-entrepreneur", () => {
  const csv = `code,label_fr,label_en,label_ar,domain_code,domain_fr,domain_en,domain_ar\n030903,Coiffeur(se) à domicile,Home hairdresser,حلاق في المنزل,030000,Services à la personne,Personal services,خدمات\n020203,"Designer web",Web designer,مصمم ويب,020000,Services numériques,Digital services,رقمية\n021902,Livreur à vélo,Bike courier,عامل توصيل,020000,Services numériques,Digital services,رقمية`;
  const lignes = lireLignes(csv);
  const activites = activitesDesLignes(lignes, "fr");
  const codes = (terme: string) => chercher(activites, terme).trouves.map(({ code }) => code);

  it("est reconnue à ses colonnes, pas la nomenclature du registre du commerce", () => {
    expect(genreRecherche(Object.keys(lignes[0]))).toBe("activites");
    expect(genreRecherche(["code", "label_fr", "label_en", "label_ar", "sector_code"])).toBeNull();
  });

  it("se cherche en français, en anglais, en arabe et par code", () => {
    expect(codes("coiffeur")).toEqual(["030903"]);
    expect(codes("coiffeuse")).toEqual(["030903"]);
    expect(codes("coifeuse")).toEqual(["030903"]);
    // Deux lettres d'écart : un autre métier.
    expect(codes("desinateur")).toEqual([]);
    expect(codes("web designer")).toEqual(["020203"]);
    expect(codes("توصيل")).toEqual(["021902"]);
    expect(chercher(activitesDesLignes([{ ...lignes[1], code: "1", label_fr: "Designer web mobile" }, lignes[1]], "fr"), "designer web").trouves[0].nom).toBe("Designer web");
    expect(codes("0209")).toEqual([]);
    expect(codes("021902")).toEqual(["021902"]);
  });

  it("garde le zéro du code et range les domaines", () => {
    expect(activitesDesLignes([{ ...lignes[0], code: 30903 }], "ar")[0]).toMatchObject({ code: "030903", nom: "حلاق في المنزل", autreNom: "Coiffeur(se) à domicile" });
    expect(domainesActivites(activites).map(({ code, nombre }) => [code, nombre])).toEqual([["020000", 2], ["030000", 1]]);
  });

  it("demande le JSON compressé de l'API, jamais pour un lien signé", () => {
    expect(adresseLegere("https://api.data-dz.com/v1/datasets/x/download?format=csv&file=y&inline=1")).toContain("format=json&file=y");
    expect(adresseLegere("https://r2.example/y.csv?X-Amz=1")).toBe("https://r2.example/y.csv?X-Amz=1");
  });
});

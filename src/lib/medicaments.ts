import { lireNombre, normaliserCle, type Ligne } from "./detecterVisuel";
import { normaliserTexte } from "./moteur-recherche";
import { motsCherchables, type Cherchable } from "./recherche-fiche";

// « Cherche ton médicament » : nomenclature officielle du ministère de l'Industrie pharmaceutique.
// Une information, jamais un conseil : rien n'est complété ni deviné, une case vide reste « non connu ».

export type StatutMedicament = "enregistre" | "nonRenouvele" | "retire";

export interface Medicament extends Cherchable {
  id: string;
  nom: string;
  substance: string;
  dosage: string;
  /** Clé de `visuel.medicaments.formes`. */
  forme: string;
  formeOfficielle: string;
  boite: string;
  /** Clé de `visuel.medicaments.domaines`. */
  domaine: string;
  laboratoire: string;
  pays: string;
  algerien: boolean;
  hopital: boolean;
  liste: string;
  statut: StatutMedicament;
  numero: string;
  dateRetrait: string | null;
  motifRetrait: string;
  derniereDecision: string;
  /** null : non connu. */
  remboursable: boolean | null;
  tarifBoite: number | null;
  /** Même substance, même dosage, même forme ; null quand la comparaison n'est pas sûre. */
  groupe: string | null;
}

const texte = (valeur: unknown): string => (valeur === null || valeur === undefined ? "" : String(valeur).trim());
const date = (valeur: unknown): string | null => /^\d{4}-\d{2}-\d{2}/.exec(texte(valeur))?.[0] ?? null;

/** « PARACETAMOL » → « Paracetamol ». */
const enPhrase = (valeur: string) => valeur.charAt(0) + valeur.slice(1).toLowerCase();

/** « 1000MG » → « 1000 mg » : seules la casse et l'espace changent, jamais la valeur. */
export const lireDosage = (valeur: string): string =>
  valeur.replace(/(\d)\s*(MG|ML|G|MCG)(?![A-Za-zµ])/g, (_, chiffre: string, unite: string) => `${chiffre} ${unite === "ML" ? "mL" : unite.toLowerCase()}`).replace(/\/ML(?![A-Za-z])/g, "/mL");

/** Façon dont le médicament se libère : un comprimé à libération prolongée ne se compare jamais à un comprimé simple. */
function liberation(forme: string, nom: string): string {
  const t = ` ${normaliserTexte(`${forme} ${nom}`).replace(/[^a-z0-9]+/g, " ")} `;
  const marques: [RegExp, string][] = [
    [/ prol\w*| lp | l p | xr | sr | er | retard/, "prolongee"],
    [/ modif\w*| lm | mr /, "modifiee"],
    [/ gastro ?res/, "gastro"],
    [/ orodisp/, "orodispersible"],
    [/ efferv/, "effervescent"],
    [/ (dispers|croquer|sucer|sublingual)/, "autre"],
  ];
  return marques.filter(([motif]) => motif.test(t)).map(([, marque]) => marque).join("+");
}

/**
 * Médicaments comparables : le code officiel du ministère (substance, forme, dosage), confirmé par le dosage, la forme
 * et la libération. Jamais pour un médicament biologique (insuline…), ni pour un code absent.
 */
function groupe(ligne: Ligne): string | null {
  const code = texte(ligne.code_dci);
  if (!code || texte(ligne.type) === "Biologique" || !texte(ligne.dosage)) return null;
  const dosage = normaliserTexte(texte(ligne.dosage)).replace(/\s/g, "");
  return [code, dosage, texte(ligne.forme), liberation(texte(ligne.forme_officielle), texte(ligne.nom_commercial))].join("|");
}

const RANGS: Record<StatutMedicament, number> = { enregistre: 0, nonRenouvele: 1, retire: 2 };

/** Médicaments de la nomenclature, ceux encore enregistrés d'abord, puis par nom et par dosage. */
export function medicamentsDesLignes(lignes: Ligne[]): Medicament[] {
  return lignes
    .filter((ligne) => texte(ligne.nom_commercial))
    .map((ligne, rang) => {
      const statut: StatutMedicament = texte(ligne.statut) === "Enregistré" ? "enregistre" : texte(ligne.statut) === "Retiré" ? "retire" : "nonRenouvele";
      const nom = texte(ligne.nom_commercial);
      const remboursable = texte(ligne.remboursable);
      return {
        id: `${rang}`,
        nom,
        // Le ministère marque certaines substances de deux astérisques, sans légende dans le fichier.
        substance: enPhrase(texte(ligne.dci).replace(/\*+/g, "")),
        dosage: lireDosage(texte(ligne.dosage)),
        forme: normaliserCle(texte(ligne.forme)),
        formeOfficielle: texte(ligne.forme_officielle),
        boite: texte(ligne.conditionnement),
        domaine: normaliserCle(texte(ligne.domaine)),
        laboratoire: texte(ligne.laboratoire),
        pays: texte(ligne.pays_laboratoire),
        algerien: texte(ligne.origine) === "Fabriqué en Algérie",
        hopital: texte(ligne.delivrance) === "Hôpital seulement",
        liste: texte(ligne.liste),
        statut,
        numero: texte(ligne.numero_enregistrement),
        dateRetrait: date(ligne.date_retrait),
        motifRetrait: enPhrase(texte(ligne.motif_retrait)),
        derniereDecision: date(ligne.date_derniere_decision) ?? date(ligne.date_enregistrement) ?? "",
        remboursable: remboursable === "Oui" ? true : remboursable === "Non" ? false : null,
        tarifBoite: lireNombre(ligne.tarif_reference_boite_da),
        groupe: statut === "enregistre" ? groupe(ligne) : null,
        mots: motsCherchables(nom, [texte(ligne.dci), texte(ligne.dosage), texte(ligne.laboratoire)]),
      };
    })
    .sort((a, b) => RANGS[a.statut] - RANGS[b.statut] || a.nom.localeCompare(b.nom) || a.dosage.localeCompare(b.dosage, undefined, { numeric: true }));
}

/** Chiffres du haut : encore enregistrés, part fabriquée en Algérie, remboursables, et date de la liste. */
export function bilanMedicaments(medicaments: Medicament[]) {
  const enregistres = medicaments.filter(({ statut }) => statut === "enregistre");
  const algeriens = enregistres.filter(({ algerien }) => algerien).length;
  return {
    enregistres: enregistres.length,
    partAlgerie: enregistres.length ? Math.round((algeriens / enregistres.length) * 100) : 0,
    remboursables: enregistres.filter(({ remboursable }) => remboursable === true).length,
    derniereDecision: medicaments.reduce((plusRecente, { derniereDecision }) => (derniereDecision > plusRecente ? derniereDecision : plusRecente), ""),
  };
}

/** Autres marques encore enregistrées, une par nom et par laboratoire. */
export function autresMarques(medicaments: Medicament[], choisi: Medicament): Medicament[] {
  if (!choisi.groupe) return [];
  const vus = new Set([`${choisi.nom}|${choisi.laboratoire}`]);
  return medicaments.filter((medicament) => {
    const cle = `${medicament.nom}|${medicament.laboratoire}`;
    if (medicament.groupe !== choisi.groupe || vus.has(cle)) return false;
    vus.add(cle);
    return true;
  });
}

let codesPays: Map<string, string> | null = null;
/** Nom d'un pays (en français dans le fichier) dans la langue de la page ; tel quel s'il n'est pas reconnu. */
export function nomPays(pays: string, langue: string): string {
  if (langue === "fr" || typeof Intl.DisplayNames !== "function") return pays;
  if (!codesPays) {
    codesPays = new Map();
    const francais = new Intl.DisplayNames("fr", { type: "region", fallback: "none" });
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const nom = francais.of(code);
        if (nom && !codesPays.has(nom.toLowerCase())) codesPays.set(nom.toLowerCase(), code);
      }
    codesPays.set("palestine", "PS");
  }
  if (pays === "Palestine") return langue === "ar" ? "فلسطين" : "Palestine";
  const code = codesPays.get(pays.toLowerCase());
  return (code && new Intl.DisplayNames(langue, { type: "region" }).of(code)) || pays;
}

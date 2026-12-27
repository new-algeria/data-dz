/**
 * « Branche-la dans tes outils » (page /api) : la même donnée, la production de dattes, dans chaque outil.
 * Adresses et exemples de code sont ceux que le visiteur copie : les garder exécutables tels quels.
 */
import { URL_API } from "./api";
import { lireAnnees, type PointAnnee } from "./essai-api";
import type { Ligne } from "./detecterVisuel";

export type IdOutil = "excel" | "sheets" | "powerbi" | "python" | "r";

export interface OutilApi {
  id: IdOutil;
  nom: string;
  /** Couleur du dessin dans la fenêtre. */
  couleur: string;
  /** Ce que donne le bouton « Copier ». */
  copie: "adresse" | "formule" | "code";
}

export const OUTILS_API: OutilApi[] = [
  { id: "excel", nom: "Excel", couleur: "#107C41", copie: "adresse" },
  { id: "sheets", nom: "Google Sheets", couleur: "#188038", copie: "formule" },
  { id: "powerbi", nom: "Power BI", couleur: "#E3A700", copie: "adresse" },
  { id: "python", nom: "Python", couleur: "#3776AB", copie: "code" },
  { id: "r", nom: "R", couleur: "#276DC3", copie: "code" },
];

export const SLUG_OUTILS = "production-agricole-algerie";
const ADRESSE = `${URL_API}/v1/datasets/${SLUG_OUTILS}`;
export const URL_DATTES = `${ADRESSE}/data?q=dattes`;

/** Adresse à donner à l'outil : classeur Excel (nombres lus partout pareil), CSV pour Sheets, JSON pour le code. */
export function adresseOutil(id: IdOutil): string {
  if (id === "excel" || id === "powerbi") return `${ADRESSE}/download?format=xlsx`;
  if (id === "sheets") return `${ADRESSE}/download?format=csv`;
  return URL_DATTES;
}

/** Points-virgules et « en_US » : la formule marche aussi dans un Sheets en français, où la virgule est décimale. */
export const formuleSheets = () => `=IMPORTDATA("${adresseOutil("sheets")}"; ","; "en_US")`;

/** Exemple prêt à coller ; `note` : le commentaire « chiffres officiels », dans la langue du site. */
export const codeOutil = (id: "python" | "r", note: string): string =>
  id === "python"
    ? `import requests, pandas as pd

url = "${URL_DATTES}"
df = pd.DataFrame(requests.get(url).json()["data"])
df = df[df.code_statut == "A"]  # ${note}

df.plot(x="annee", y="valeur")`
    : `library(jsonlite)

url <- "${URL_DATTES}"
dattes <- fromJSON(url)$data
dattes <- subset(dattes, code_statut == "A")  # ${note}

plot(dattes$annee, dattes$valeur, type = "l")`;

export function texteACopier(id: IdOutil, note: string): string {
  if (id === "sheets") return formuleSheets();
  return id === "python" || id === "r" ? codeOutil(id, note) : adresseOutil(id);
}

/** Années aux chiffres officiels seulement (statut « A ») : les suivantes sont des estimations de la FAO. */
export const dattesOfficielles = (lignes: Ligne[]): PointAnnee[] => lireAnnees(lignes.filter((ligne) => ligne.code_statut === "A"), "valeur");

export interface JetonCode {
  texte: string;
  genre: "texte" | "mot" | "commentaire" | "autre";
}

/** Découpe un exemple de code en morceaux à colorer. */
export function jetonsCode(code: string): JetonCode[] {
  const jetons: JetonCode[] = [];
  let fin = 0;
  for (const trouve of code.matchAll(/("[^"\n]*")|(#[^\n]*)|\b(import|as|library|subset|fromJSON|plot|get|json|DataFrame)\b/g)) {
    const debut = trouve.index ?? 0;
    if (debut > fin) jetons.push({ texte: code.slice(fin, debut), genre: "autre" });
    jetons.push({ texte: trouve[0], genre: trouve[1] ? "texte" : trouve[2] ? "commentaire" : "mot" });
    fin = debut + trouve[0].length;
  }
  if (fin < code.length) jetons.push({ texte: code.slice(fin), genre: "autre" });
  return jetons;
}

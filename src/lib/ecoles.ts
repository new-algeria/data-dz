import { slugTexte } from "./wilayas";
import type { Etablissement, Reutilisation } from "./reutilisations";

// Pages des écoles (/schools, /schools/:ecole) : les projets publiés que leurs étudiants ont déclarés dans le formulaire
// des réutilisations (champ public « établissement »). Jamais les emails ni le nombre de membres (loi 18-07).

type EcoleNommee = Pick<Etablissement, "id" | "nom" | "sigle" | "ville">;

/** Identifiants d'adresse des écoles : sigle (sinon nom) en minuscules ; doublon départagé par la ville, puis un numéro. */
export function identifiantsEcoles(ecoles: EcoleNommee[]): Map<string, string> {
  const base = (e: EcoleNommee) => slugTexte(e.sigle || e.nom) || e.id;
  const compte = new Map<string, number>();
  for (const e of ecoles) compte.set(base(e), (compte.get(base(e)) ?? 0) + 1);
  const pris = new Set<string>();
  const resultat = new Map<string, string>();
  // Ordre stable (par identifiant de base puis id) pour qu'une adresse ne change pas d'un chargement à l'autre.
  for (const e of [...ecoles].sort((a, b) => base(a).localeCompare(base(b)) || a.id.localeCompare(b.id))) {
    let identifiant = base(e);
    if ((compte.get(identifiant) ?? 0) > 1 && e.ville) identifiant = `${identifiant}-${slugTexte(e.ville)}`;
    let candidat = identifiant;
    for (let n = 2; pris.has(candidat); n++) candidat = `${identifiant}-${n}`;
    pris.add(candidat);
    resultat.set(e.id, candidat);
  }
  return resultat;
}

/** École d'une adresse (identifiant, ou ancien lien par id), sinon null. */
export function ecoleDeIdentifiant<T extends EcoleNommee>(identifiant: string, ecoles: T[]): T | null {
  const ids = identifiantsEcoles(ecoles);
  const cherche = identifiant.toLowerCase();
  return ecoles.find((e) => ids.get(e.id) === cherche || e.id === identifiant) ?? null;
}

/** Projets publiés d'une école, les plus récents d'abord. */
export function projetsDeLEcole(projets: Reutilisation[], ecoleId: string): Reutilisation[] {
  const date = (r: Reutilisation) => r.publie_le ?? r.cree_le;
  return projets.filter((r) => r.etablissement_id === ecoleId).sort((a, b) => date(b).localeCompare(date(a)));
}

/** Données utilisées par des projets, de la plus citée à la moins citée. */
export function donneesDesProjets(projets: Pick<Reutilisation, "donnees">[]): { dataset_id: string; nombre: number }[] {
  const compte = new Map<string, number>();
  for (const r of projets) for (const id of new Set(r.donnees.map((d) => d.dataset_id))) compte.set(id, (compte.get(id) ?? 0) + 1);
  return [...compte].map(([dataset_id, nombre]) => ({ dataset_id, nombre })).sort((a, b) => b.nombre - a.nombre);
}

/** Écoles qui ont au moins un projet publié, avec leur nombre de projets (le plus grand d'abord, puis par nom). */
export function ecolesAvecProjets<T extends EcoleNommee>(ecoles: T[], projets: Pick<Reutilisation, "etablissement_id">[]): { ecole: T; projets: number }[] {
  const compte = new Map<string, number>();
  for (const r of projets) if (r.etablissement_id) compte.set(r.etablissement_id, (compte.get(r.etablissement_id) ?? 0) + 1);
  return ecoles
    .filter((e) => compte.has(e.id))
    .map((ecole) => ({ ecole, projets: compte.get(ecole.id)! }))
    .sort((a, b) => b.projets - a.projets || (a.ecole.sigle || a.ecole.nom).localeCompare(b.ecole.sigle || b.ecole.nom, "fr"));
}

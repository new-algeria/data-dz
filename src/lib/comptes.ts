import { supabase } from "./supabase";
import type { FournisseurSocial } from "./auth";

/**
 * /admin/users : mode d'inscription et école des membres d'après leur email (migration 20261224000063).
 * L'email n'est lu que par `rpc("comptes_membres")`, réservée aux admins et à `membres.gerer`.
 */

export interface CompteMembre {
  id: string;
  email: string | null;
  /** Fournisseurs de connexion de Supabase Auth : google, github, facebook, email… */
  fournisseurs: string[];
}

/** Ordre de préférence quand un compte en a plusieurs (Google puis email = inscrit avec Google). */
const ORDRE_FOURNISSEURS: FournisseurSocial[] = ["google", "github", "facebook"];

/** Fournisseur social à afficher, ou null pour un compte email + mot de passe. */
export function fournisseurAffiche(fournisseurs: string[]): FournisseurSocial | null {
  return ORDRE_FOURNISSEURS.find((f) => fournisseurs.includes(f)) ?? null;
}

/** Domaine d'un email, en minuscules ; null s'il est absent ou invalide. */
export function domaineEmail(email: string | null | undefined): string | null {
  const domaine = email?.trim().toLowerCase().split("@")[1];
  return domaine && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domaine) ? domaine : null;
}

/**
 * Messageries grand public et fournisseurs d'accès : leur domaine ne dit rien de l'école ni de l'organisme.
 * Même motif dans classement_email() (migration 20270122000092, un test le vérifie) : le changer demande une migration.
 */
export const MESSAGERIES = /^((gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|aol|proton|protonmail|gmx|yandex|zoho|tutanota|tuta|yopmail|mailinator)\.([a-z]{2,4}|(co|com)\.[a-z]{2})|(me|mac|mail|email|duck|fastmail|hey|qq|163|126|naver|rediffmail|caramail)\.com|(mail|list|bk|inbox|rambler)\.ru|(free|orange|wanadoo|laposte|sfr|neuf|bbox|numericable|aliceadsl|club-internet|cegetel|voila|noos|9online)\.(fr|net)|pm\.me|privaterelay\.appleid\.com|(web|t-online|freenet)\.de|(libero|virgilio|tiscali)\.it|(skynet|telenet)\.be|(videotron|sympatico)\.ca|bluewin\.ch|(btinternet|sky)\.com|djaweb\.dz)$/;
export const estMessagerieGrandPublic = (domaine: string) => MESSAGERIES.test(domaine);

/** Domaine d'université ou d'école (.edu.dz, univ-…, ac.…) sans établissement connu. */
export const ACADEMIQUE = /(^|\.)(edu|ac)(\.|$)|(^|[.-])univ(ersi|[.-]|$)/;
export const estDomaineAcademique = (domaine: string) => ACADEMIQUE.test(domaine);

/** Lit « ensia.edu.dz, @esi.dz » (champ de l'admin) en domaines valides, sans doublon. */
export function lireDomaines(texte: string): string[] {
  const domaines = texte
    .toLowerCase()
    .split(/[\s,;]+/)
    .map((d) => d.replace(/^@/, ""))
    .filter((d) => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d));
  return [...new Set(domaines)].slice(0, 10);
}

/** Établissement d'un domaine d'email : domaine exact ou sous-domaine (fgei.ummto.dz → ummto.dz), le plus précis gagne. */
export function etablissementDuDomaine<T extends { domaines?: string[] | null }>(domaine: string | null, etablissements: T[]): T | null {
  if (!domaine) return null;
  let meilleur: T | null = null;
  let longueur = 0;
  for (const e of etablissements)
    for (const d of e.domaines ?? [])
      if ((domaine === d || domaine.endsWith(`.${d}`)) && d.length > longueur) {
        meilleur = e;
        longueur = d.length;
      }
  return meilleur;
}

export type GenreDomaine = "etablissement" | "academique" | "organisme" | "personnel";

/** Ce que dit le domaine d'un email : école connue, autre établissement, organisme, ou messagerie personnelle. */
export function genreDomaine(domaine: string | null, connu: boolean): GenreDomaine {
  if (!domaine || estMessagerieGrandPublic(domaine)) return "personnel";
  if (connu) return "etablissement";
  return estDomaineAcademique(domaine) ? "academique" : "organisme";
}

/** Erreur quand la fonction n'existe pas encore (migration non appliquée). */
const fonctionAbsente = (erreur: { code?: string; message?: string }) =>
  erreur.code === "PGRST202" || erreur.code === "42883" || /comptes_membres/.test(erreur.message ?? "");

/** Comptes des membres affichés (100 au plus) ; vide si la migration manque ou si l'on n'a pas le droit. */
export async function chargerComptesMembres(ids: string[]): Promise<Map<string, CompteMembre>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await supabase.rpc("comptes_membres", { p_ids: ids.slice(0, 100) });
  if (error) {
    if (fonctionAbsente(error) || error.code === "42501") return new Map();
    throw error;
  }
  return new Map(((data ?? []) as CompteMembre[]).map((c) => [c.id, { ...c, fournisseurs: c.fournisseurs ?? [] }]));
}

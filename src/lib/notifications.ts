import { supabase } from "./supabase";
import { QUESTIONS_DJAZAI_ECOLE } from "./ecole-membre";
import { texteTraduit } from "./traduction";
import type { TexteMultilingue } from "./types";

// Notifications (table notifications — migration 20261019000005), créées uniquement par les triggers de la base.
// Le lien est un chemin du site, déjà en anglais (migration 20261022000006).

export const TYPES_NOTIFICATION = ["nouvelle_soumission", "revue", "publiee", "reponse", "nouvelle_version", "role_attribue", "nouvelle_reutilisation", "reutilisation", "invitation_reutilisation", "invitation_ecole", "defi_prix"] as const;
export type TypeNotification = (typeof TYPES_NOTIFICATION)[number];

export interface Notification {
  id: string;
  type: string;
  donnees: {
    /** Texte multilingue, sauf pour les réutilisations (titre saisi par l'auteur, en texte simple). */
    titre?: TexteMultilingue | string;
    decision?: string;
    commentaire?: string | null;
    version?: string | null;
    dataset_slug?: string;
    slug?: string | null;
    type?: string;
    role?: TexteMultilingue;
    /** Prix d'un défi : titre du défi et prix (« laureat » ou « mention »). */
    defi?: TexteMultilingue;
    prix?: string;
  };
  lien: string | null;
  lue: boolean;
  cree_le: string;
}

export const NB_NOTIFICATIONS_AFFICHEES = 20;

export interface BoiteNotifications {
  liste: Notification[];
  nonLues: number;
}

/** Notifications de la boîte à idées de New Algeria (migration 20261113000021) : leur lien mène à New Algeria, pas ici. */
export const PREFIXE_IDEES = "idee_";

/** Les 20 dernières notifications et le nombre total de non lues (la RLS ne montre que les siennes), sans celles de New Algeria. */
export async function chargerNotifications(): Promise<BoiteNotifications> {
  const [liste, compte] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, type, donnees, lien, lue, cree_le")
      .not("type", "like", `${PREFIXE_IDEES}%`)
      .order("cree_le", { ascending: false })
      .limit(NB_NOTIFICATIONS_AFFICHEES),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("lue", false).not("type", "like", `${PREFIXE_IDEES}%`),
  ]);
  if (liste.error) throw liste.error;
  if (compte.error) throw compte.error;
  return { liste: (liste.data ?? []) as Notification[], nonLues: compte.count ?? 0 };
}

export async function marquerLue(id: string): Promise<void> {
  const { error } = await supabase.from("notifications").update({ lue: true }).eq("id", id);
  if (error) throw error;
}

export async function toutMarquerLu(): Promise<void> {
  const { error } = await supabase.from("notifications").update({ lue: true }).eq("lue", false).not("type", "like", `${PREFIXE_IDEES}%`);
  if (error) throw error;
}

/** Mémorise, pour la visite, que l'invitation à montrer un projet a déjà été demandée pour ce compte. */
export const CLE_INVITATION = "data-dz:invitation-reutilisation:v1";

/**
 * Demande à la base de créer, si c'est le moment, l'invitation « Montre ton projet » liée à un téléchargement récent
 * (migration 20261221000060 : 3 à 30 jours après, une par donnée, une par semaine au plus). Une fois par visite ;
 * sans la migration ou en cas d'erreur, rien ne se passe. Renvoie le nombre d'invitations créées.
 */
export async function inviterAMontrerProjets(utilisateurId: string): Promise<number> {
  const cle = `${CLE_INVITATION}:${utilisateurId}`;
  try {
    if (sessionStorage.getItem(cle)) return 0;
    sessionStorage.setItem(cle, "1");
  } catch {
    // Stockage bloqué : on demande quand même, la base limite à une invitation par semaine.
  }
  const { data, error } = await supabase.rpc("inviter_a_montrer_projets");
  if (error) return 0;
  return typeof data === "number" ? data : 0;
}

/** Mémorise, pour la visite, que le rappel « Ajoute ton école » a déjà été demandé pour ce compte. */
export const CLE_INVITATION_ECOLE = "data-dz:invitation-ecole:v1";

/**
 * Demande à la base de créer, si c'est le moment, le rappel « Ajoute ton école » (migration 20261229000068 : une seule
 * fois, 3 jours après la fenêtre fermée sans réponse). Une fois par visite ; sans la migration, rien ne se passe.
 */
export async function inviterARenseignerEcole(utilisateurId: string): Promise<number> {
  const cle = `${CLE_INVITATION_ECOLE}:${utilisateurId}`;
  try {
    if (sessionStorage.getItem(cle)) return 0;
    sessionStorage.setItem(cle, "1");
  } catch {
    // Stockage bloqué : on demande quand même, la base n'en crée qu'un seul.
  }
  const { data, error } = await supabase.rpc("inviter_a_renseigner_ecole");
  if (error) return 0;
  return typeof data === "number" ? data : 0;
}

/** N'ouvre que des chemins internes (« /datasets/… ») : jamais d'URL externe venue de la base. */
export const lienInterne = (lien: string | null): string | null =>
  lien && lien.startsWith("/") && !lien.startsWith("//") && !lien.includes("\\") ? lien : null;

/** Clé i18n et paramètres du texte d'une notification. */
export function texteNotification(n: Notification, langue: string): { cle: string; valeurs: Record<string, string> } {
  const titreBrut = n.donnees.titre;
  const titre = (typeof titreBrut === "string" ? titreBrut : texteTraduit(titreBrut, langue)) || n.donnees.dataset_slug || n.donnees.slug || "";
  switch (n.type) {
    case "nouvelle_soumission":
      return { cle: "notifications.types.nouvelle_soumission", valeurs: { titre } };
    case "revue": {
      const decision = ["commentaire", "modifications_demandees", "acceptee", "refusee", "modification"].includes(n.donnees.decision ?? "")
        ? n.donnees.decision
        : "commentaire";
      return { cle: `notifications.types.revue.${decision}`, valeurs: { titre } };
    }
    case "publiee":
      return { cle: "notifications.types.publiee", valeurs: { titre } };
    case "reponse":
      return { cle: "notifications.types.reponse", valeurs: { titre: n.donnees.dataset_slug ?? "" } };
    case "nouvelle_version":
      return { cle: "notifications.types.nouvelle_version", valeurs: { titre, version: n.donnees.version ?? "" } };
    case "role_attribue":
      return { cle: "notifications.types.role_attribue", valeurs: { role: texteTraduit(n.donnees.role, langue) } };
    case "nouvelle_reutilisation":
      return { cle: "notifications.types.nouvelle_reutilisation", valeurs: { titre } };
    case "reutilisation": {
      const decision = ["publiee", "modifications_demandees", "refusee", "modification"].includes(n.donnees.decision ?? "") ? n.donnees.decision : "refusee";
      return { cle: `notifications.types.reutilisation.${decision}`, valeurs: { titre } };
    }
    case "invitation_reutilisation":
      return { cle: "notifications.types.invitation_reutilisation", valeurs: { titre } };
    case "defi_prix": {
      const prix = n.donnees.prix === "mention" ? "mention" : "laureat";
      return { cle: `notifications.types.defi_prix.${prix}`, valeurs: { titre, defi: texteTraduit(n.donnees.defi, langue) } };
    }
    case "invitation_ecole":
      return { cle: "notifications.types.invitation_ecole", valeurs: { questions: String(QUESTIONS_DJAZAI_ECOLE) } };
    default:
      return { cle: "notifications.types.autre", valeurs: {} };
  }
}

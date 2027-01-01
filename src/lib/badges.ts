import { supabase } from "./supabase";

/**
 * Badges de contribution d'un membre (page publique et « Mon profil »). Calculés dans le navigateur à partir de ce
 * qui est déjà public : données proposées et publiées, projets publiés, commentaires visibles, ancienneté.
 * Pas de classement entre membres : un badge se gagne seul, il n'est jamais comparé.
 */
export type CodeBadge =
  | "premiereDonnee"
  | "cinqDonnees"
  | "premierProjet"
  | "participantDefi"
  | "laureatDefi"
  | "premierCommentaire"
  | "dixCommentaires"
  | "unAn";

export const CODES_BADGES: CodeBadge[] = [
  "premiereDonnee",
  "cinqDonnees",
  "premierProjet",
  "participantDefi",
  "laureatDefi",
  "premierCommentaire",
  "dixCommentaires",
  "unAn",
];

/** Médaille dessinée pour data-dz (symbole algérien : théière, palmier, poterie…). */
export const imageBadge = (code: CodeBadge) => `/badges/${code}.svg`;

export type Badge = { code: CodeBadge; obtenu: boolean };

export type ActiviteMembre = {
  donnees: number;
  projets: number;
  commentaires: number;
  inscription: string;
  /** Projets publiés rattachés à un défi, et prix du jury (lauréat ou mention) : 0 sans la migration des défis. */
  projetsDefi?: number;
  prixDefi?: number;
};

const UN_AN = 365 * 86_400_000;

/** Tous les badges, dans un ordre fixe, avec leur état. */
export function badgesMembre(activite: ActiviteMembre, maintenant = Date.now()): Badge[] {
  const inscription = Date.parse(activite.inscription);
  const conditions: Record<CodeBadge, boolean> = {
    premiereDonnee: activite.donnees >= 1,
    cinqDonnees: activite.donnees >= 5,
    premierProjet: activite.projets >= 1,
    participantDefi: (activite.projetsDefi ?? 0) >= 1,
    laureatDefi: (activite.prixDefi ?? 0) >= 1,
    premierCommentaire: activite.commentaires >= 1,
    dixCommentaires: activite.commentaires >= 10,
    unAn: !Number.isNaN(inscription) && maintenant - inscription >= UN_AN,
  };
  return (Object.keys(conditions) as CodeBadge[]).map((code) => ({ code, obtenu: conditions[code] }));
}

/**
 * Badges à montrer : sur la page publique, seulement ceux qui sont obtenus ; sur son propre profil, aussi les
 * prochains à gagner, après les badges obtenus (un par famille : le palier suivant seulement).
 */
export function badgesAffiches(badges: Badge[], soi: boolean): Badge[] {
  if (!soi) return badges.filter((b) => b.obtenu);
  const etat = new Map(badges.map((b) => [b.code, b.obtenu]));
  // Obtenus d'abord, puis ceux à gagner (l'ordre fixe est gardé dans chaque groupe).
  const tries = [...badges.filter((b) => b.obtenu), ...badges.filter((b) => !b.obtenu)];
  return tries.filter((b) => {
    if (b.obtenu) return true;
    if (b.code === "cinqDonnees") return etat.get("premiereDonnee") === true;
    if (b.code === "dixCommentaires") return etat.get("premierCommentaire") === true;
    // Le prix du jury ne s'affiche à gagner qu'après une participation.
    if (b.code === "laureatDefi") return etat.get("participantDefi") === true;
    return true;
  });
}

/** Badge qu'un membre a choisi de poser sur sa photo, ou null. Lève une erreur sans la migration 20270201000102. */
export async function chargerBadgeEpingle(id: string): Promise<CodeBadge | null> {
  const { data, error } = await supabase.from("membres_badges").select("badge").eq("membre_id", id).maybeSingle();
  if (error) throw error;
  return CODES_BADGES.find((code) => code === data?.badge) ?? null;
}

/** Épingle un badge sur sa photo ; null le retire. */
export async function epinglerBadge(badge: CodeBadge | null): Promise<void> {
  const { error } = await supabase.rpc("epingler_badge", { p_badge: badge });
  if (error) throw error;
}

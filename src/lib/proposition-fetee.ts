import type { Donnee } from "./types";
import { chargerFicheDonnee } from "./catalogue";
import { supabase } from "./supabase";

/**
 * Remerciement d'un membre dont une proposition vient d'être mise en ligne : la notification « publiee » encore non lue
 * (créée par la base, voir marquer_soumission_publiee) sert de mémoire. Une fois la fenêtre ouverte, elle est marquée
 * lue : le remerciement ne revient jamais, sur aucun appareil.
 */

/** Au-delà, la mise en ligne n'est plus une nouveauté. */
export const JOURS_PROPOSITION_FETEE = 30;
/** Données montrées au plus dans la fenêtre. */
export const NB_PROPOSITIONS_FETEES = 3;

export interface PropositionFetee {
  idNotification: string;
  donnee: Pick<Donnee, "slug" | "titre" | "illustration_url">;
}

/** Identifiant de la donnée d'un lien de notification (`/datasets/<slug>`), ou null. */
export function slugDuLien(lien: string | null): string | null {
  const trouve = /^\/datasets\/([^/?#]+)$/.exec(lien ?? "");
  if (!trouve) return null;
  try {
    return decodeURIComponent(trouve[1]);
  } catch {
    return null;
  }
}

/** Début de la période fêtée, au format de la base. */
export const debutPropositionsFetees = (maintenant = Date.now()) =>
  new Date(maintenant - JOURS_PROPOSITION_FETEE * 24 * 60 * 60 * 1000).toISOString();

/** Propositions du membre connecté mises en ligne récemment et pas encore fêtées, la plus récente d'abord (la RLS ne montre que les siennes). */
export async function chargerPropositionsAFeter(): Promise<PropositionFetee[]> {
  const { data, error } = await supabase
    .from("notifications")
    .select("id, lien")
    .eq("type", "publiee")
    .eq("lue", false)
    .gte("cree_le", debutPropositionsFetees())
    .order("cree_le", { ascending: false })
    .limit(NB_PROPOSITIONS_FETEES);
  if (error) throw error;
  const fiches = await Promise.all(
    (data ?? []).map(async (n: { id: string; lien: string | null }): Promise<PropositionFetee | null> => {
      const slug = slugDuLien(n.lien);
      // Donnée masquée ou supprimée depuis : rien à montrer.
      const donnee = slug ? await chargerFicheDonnee(slug) : null;
      return donnee ? { idNotification: n.id, donnee } : null;
    })
  );
  const vues = new Set<string>();
  return fiches.filter((f): f is PropositionFetee => {
    if (!f || vues.has(f.donnee.slug)) return false;
    vues.add(f.donnee.slug);
    return true;
  });
}

/** Marque lues les notifications des données montrées. */
export async function noterPropositionsFetees(propositions: PropositionFetee[]): Promise<void> {
  const { error } = await supabase
    .from("notifications")
    .update({ lue: true })
    .in("id", propositions.map((p) => p.idNotification));
  if (error) throw error;
}

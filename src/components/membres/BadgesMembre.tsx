import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Award, CalendarHeart, Database, Flag, FolderGit2, Lock, MessageCircle, MessagesSquare, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { badgesAffiches, badgesMembre, type CodeBadge } from "@/lib/badges";
import { compterCommentairesMembre } from "@/lib/commentaires";
import { chargerDonneesProposees } from "@/lib/contributions";
import { chargerReutilisationsMembre } from "@/lib/reutilisations";
import { compterPrixMembre } from "@/lib/defis";
import type { Profil } from "@/lib/profils";
import { cn } from "@/lib/utils";

const ICONES: Record<CodeBadge, LucideIcon> = {
  premiereDonnee: Database,
  cinqDonnees: Sparkles,
  premierProjet: FolderGit2,
  participantDefi: Flag,
  laureatDefi: Trophy,
  premierCommentaire: MessageCircle,
  dixCommentaires: MessagesSquare,
  unAn: CalendarHeart,
};

/**
 * Badges de contribution (logique dans `src/lib/badges.ts`). Page publique : seulement les badges obtenus, rien
 * s'il n'y en a aucun. Son propre profil (`soi`) : aussi les prochains à gagner, grisés, avec ce qu'il faut faire.
 * Jamais de classement entre membres.
 */
export const BadgesMembre = ({ membre, soi = false }: { membre: Pick<Profil, "id" | "pseudo" | "cree_le">; soi?: boolean }) => {
  const { t } = useTranslation();
  // Mêmes clés que « Données proposées » et « Projets » de la page : une seule requête chacune.
  const donnees = useQuery({ queryKey: ["donnees-proposees", membre.pseudo], queryFn: () => chargerDonneesProposees(membre.pseudo) });
  const projets = useQuery({
    queryKey: ["reutilisations", "membre", membre.id],
    queryFn: () => chargerReutilisationsMembre(membre.id).catch(() => []),
  });
  // Prix du jury des défis : 0 si la migration des défis manque (ou en cas d'erreur), sans retarder les autres badges.
  const prix = useQuery({
    queryKey: ["defis", "prix-membre", membre.id],
    queryFn: () => compterPrixMembre(membre.id).catch(() => 0),
    staleTime: 5 * 60 * 1000,
  });
  const commentaires = useQuery({ queryKey: ["commentaires-membre", membre.id], queryFn: () => compterCommentairesMembre(membre.id), staleTime: 5 * 60 * 1000 });
  // Tout doit être lu (ou en erreur) avant d'afficher : sinon des badges apparaîtraient un à un.
  if (donnees.isPending || projets.isPending || commentaires.isPending || prix.isPending) return null;

  const badges = badgesAffiches(
    badgesMembre({
      donnees: donnees.data?.length ?? 0,
      projets: projets.data?.length ?? 0,
      commentaires: commentaires.data ?? 0,
      inscription: membre.cree_le,
      projetsDefi: projets.data?.filter((r) => r.defi_id).length ?? 0,
      prixDefi: prix.data ?? 0,
    }),
    soi
  );
  if (!badges.some((b) => b.obtenu) && !soi) return null;

  return (
    <section aria-labelledby="titre-badges" className="rounded-2xl border border-gray-200/80 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-gray-800">
      <h2 id="titre-badges" className="flex items-center gap-2 text-lg font-semibold">
        <Award className="h-5 w-5 text-amber-500" aria-hidden />
        {t("membre.badges.titre")}
      </h2>
      {soi && <p className="mt-1 text-sm text-muted-foreground">{t("membre.badges.texteSoi")}</p>}
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {badges.map(({ code, obtenu }) => {
          const Icone = ICONES[code];
          return (
            <li
              key={code}
              className={cn(
                "flex items-center gap-3 rounded-xl border p-3",
                obtenu
                  ? "border-amber-200 bg-amber-50/70 dark:border-amber-400/20 dark:bg-amber-400/10"
                  : "border-dashed border-gray-200 dark:border-white/10"
              )}
            >
              <span
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                  obtenu ? "bg-amber-400 text-white shadow-sm shadow-amber-500/30" : "bg-muted text-muted-foreground"
                )}
              >
                {obtenu ? <Icone className="h-5 w-5" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-sm font-semibold", !obtenu && "text-muted-foreground")}>{t(`membre.badges.liste.${code}.nom`)}</span>
                <span className="block text-xs text-muted-foreground">
                  {obtenu ? t(`membre.badges.liste.${code}.texte`) : t(`membre.badges.liste.${code}.objectif`)}
                </span>
              </span>
              <span className="sr-only">{obtenu ? t("membre.badges.obtenu") : t("membre.badges.aGagner")}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CalendarHeart, Database, Flag, FolderGit2, MessageCircle, MessagesSquare, Sparkles, Trophy, type LucideIcon } from "lucide-react";
import { badgesAffiches, badgesMembre, type CodeBadge } from "@/lib/badges";
import { compterCommentairesMembre } from "@/lib/commentaires";
import { chargerDonneesProposees } from "@/lib/contributions";
import { chargerReutilisationsMembre } from "@/lib/reutilisations";
import { compterPrixMembre } from "@/lib/defis";
import type { Profil } from "@/lib/profils";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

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
 * Badges de contribution en une ligne de médailles ; un clic explique chacune (logique dans `src/lib/badges.ts`). Page publique : seulement les badges obtenus, rien
 * s'il n'y en a aucun. Son propre profil (`soi`) : aussi les prochains à gagner, grisés, avec ce qu'il faut faire.
 * Jamais de classement entre membres.
 */
export const BadgesMembre = ({ membre, soi = false, className }: { membre: Pick<Profil, "id" | "pseudo" | "cree_le">; soi?: boolean; className?: string }) => {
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
    <section aria-labelledby="titre-badges" className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="titre-badges" className="text-[15px] font-semibold">
          {t("membre.badges.titre")}
        </h2>
        {soi && <p className="text-sm text-muted-foreground">{t("membre.badges.compte", { obtenus: badges.filter((b) => b.obtenu).length, total: badges.length })}</p>}
      </div>
      {/* Toujours une seule ligne : les médailles rétrécissent sur un petit écran. */}
      <ul className="mt-2.5 flex gap-1.5 sm:gap-2.5">
        {badges.map(({ code, obtenu }) => {
          const Icone = ICONES[code];
          const nom = t(`membre.badges.liste.${code}.nom`);
          return (
            <li key={code} className="min-w-0 max-w-[44px] flex-1">
              <Popover>
                <PopoverTrigger
                  title={nom}
                  aria-label={`${nom} (${t(obtenu ? "membre.badges.obtenu" : "membre.badges.aGagner")})`}
                  className={cn(
                    "flex aspect-square w-full items-center justify-center rounded-full transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 motion-reduce:transform-none dark:focus-visible:ring-offset-gray-900",
                    obtenu
                      ? "bg-amber-500 text-white shadow-sm shadow-amber-500/30"
                      : "border border-dashed border-gray-300 bg-gray-100 text-gray-400 dark:border-white/20 dark:bg-white/5 dark:text-gray-500"
                  )}
                >
                  <Icone className="h-1/2 w-1/2 max-w-5" aria-hidden />
                </PopoverTrigger>
                <PopoverContent className="w-64 p-3.5 text-sm" collisionPadding={12}>
                  <p className="text-xs font-medium text-muted-foreground">{t(obtenu ? "membre.badges.obtenu" : "membre.badges.aGagner")}</p>
                  <p className="mt-0.5 font-semibold">{nom}</p>
                  <p className="mt-1 text-muted-foreground">{t(`membre.badges.liste.${code}.${obtenu ? "texte" : "objectif"}`)}</p>
                </PopoverContent>
              </Popover>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

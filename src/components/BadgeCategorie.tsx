import { apparenceCategorie } from "@/lib/apparence";
import { nomCategorieCourt } from "@/lib/nom-categorie";
import { texteTraduit } from "@/lib/traduction";
import { useLangue } from "@/hooks/use-langue";
import { cn } from "@/lib/utils";
import type { TexteMultilingue } from "@/lib/types";

interface BadgeCategorieProps {
  nom: TexteMultilingue;
  icone: string | null | undefined;
  taille?: "sm" | "md";
  /** Un seul mot sur téléphone et dans une carte étroite : « Culture » au lieu de « Culture & tourisme ».
   *  Le parent qui donne la largeur porte `[container-type:inline-size]`. */
  court?: boolean;
  className?: string;
}

export const BadgeCategorie = ({ nom, icone, taille = "sm", court = false, className }: BadgeCategorieProps) => {
  const langue = useLangue();
  const { icone: Icone, couleurs } = apparenceCategorie(icone);
  const complet = texteTraduit(nom, langue);
  const abrege = court ? nomCategorieCourt(complet, langue) : complet;

  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full font-semibold",
        taille === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm",
        court && "min-w-0 whitespace-nowrap",
        couleurs,
        className
      )}
    >
      <Icone className={taille === "sm" ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"} aria-hidden />
      {abrege === complet ? (
        complet
      ) : (
        <>
          <span className="truncate sm:[@container(min-width:20rem)]:hidden" aria-hidden>
            {abrege}
          </span>
          {/* Le nom entier reste lu par les lecteurs d'écran. */}
          <span className="sr-only sm:[@container(min-width:20rem)]:not-sr-only">{complet}</span>
        </>
      )}
    </span>
  );
};

/** Icône seule, dans la couleur de la catégorie (menus, listes). */
export const IconeCategorie = ({ icone }: { icone: string | null | undefined }) => {
  const { icone: Icone, couleurs } = apparenceCategorie(icone);
  return (
    <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md", couleurs)} aria-hidden>
      <Icone className="h-3.5 w-3.5" />
    </span>
  );
};

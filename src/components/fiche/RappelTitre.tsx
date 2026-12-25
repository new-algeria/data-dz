import { useTranslation } from "react-i18next";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { texteTraduit } from "@/lib/traduction";
import { useLangue } from "@/hooks/use-langue";
import type { Donnee } from "@/lib/types";
import { cn } from "@/lib/utils";

export type DonneeRappelee = Pick<Donnee, "slug" | "titre" | "illustration_url" | "categories">;

/** Miniature et titre de la donnée, une fois l'en-tête de la fiche passé. Un clic remonte en haut de la fiche. */
export const RappelTitre = ({ donnee, className, classeTitre }: { donnee: DonneeRappelee; className?: string; classeTitre?: string }) => {
  const { t } = useTranslation();
  const titre = texteTraduit(donnee.titre, useLangue());
  const remonter = () => {
    const reduire = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduire ? "auto" : "smooth" });
  };
  return (
    <button
      type="button"
      onClick={remonter}
      title={titre}
      aria-label={t("fiche.navigation.remonter", { titre })}
      className={cn(
        "flex min-w-0 items-center gap-2.5 rounded-lg text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
        className
      )}
    >
      <MiniatureDonnee key={donnee.slug} donnee={donnee} icone={donnee.categories?.icone} className="h-8 w-[52px]" />
      <span dir="auto" className={cn("min-w-0 font-semibold text-gray-900 dark:text-white", classeTitre)}>
        {titre}
      </span>
    </button>
  );
};

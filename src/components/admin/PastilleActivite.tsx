import { useTranslation } from "react-i18next";
import type { EtatActivite } from "@/lib/admin-membres";
import { cn } from "@/lib/utils";

/** « Actif cette semaine » (vert) ou « Inactif depuis 90 j » (gris) ; rien entre les deux. */
export const PastilleActivite = ({ etat, className }: { etat: EtatActivite; className?: string }) => {
  const { t } = useTranslation();
  if (!etat) return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        etat === "actif"
          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "bg-gray-100 text-gray-600 dark:bg-white/10 dark:text-gray-300",
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", etat === "actif" ? "bg-emerald-500" : "bg-gray-400")} aria-hidden />
      {t(`admin.membres.activite.${etat}`)}
    </span>
  );
};

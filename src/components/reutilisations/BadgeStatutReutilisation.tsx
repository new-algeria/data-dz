import { Clock3, PencilLine, Rocket, XCircle, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import type { StatutReutilisation } from "@/lib/reutilisations";

const apparences: Record<StatutReutilisation, { icone: LucideIcon; couleurs: string }> = {
  en_attente: { icone: Clock3, couleurs: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300" },
  modifications_demandees: { icone: PencilLine, couleurs: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300" },
  publiee: { icone: Rocket, couleurs: "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300" },
  refusee: { icone: XCircle, couleurs: "bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-300" },
};

export const BadgeStatutReutilisation = ({ statut, className }: { statut: StatutReutilisation; className?: string }) => {
  const { t } = useTranslation();
  const { icone: Icone, couleurs } = apparences[statut];
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold", couleurs, className)}>
      <Icone className="h-3.5 w-3.5" aria-hidden />
      {t(`reutilisations.statuts.${statut}`)}
    </span>
  );
};

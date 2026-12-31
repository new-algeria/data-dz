import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CarteChargement } from "@/components/chargement/ChargementDataDz";
import type { Avancement } from "@/lib/batiments-3d";
import { cn } from "@/lib/utils";

/** Après ce délai, on dit que c'est normal. */
const DELAI_PATIENCE_MS = 7_000;

/** Attente de la vue 3D : la carte de l'Algérie qui s'allume, ce qui se prépare, et où l'on en est. */
export const Chargement3D = ({ avancement: { etape, part }, ville }: { avancement: Avancement; ville: string }) => {
  const { t } = useTranslation();
  const [long, setLong] = useState(false);
  useEffect(() => {
    const delai = window.setTimeout(() => setLong(true), DELAI_PATIENCE_MS);
    return () => window.clearTimeout(delai);
  }, []);
  const pourcentage = part === null ? null : Math.round(part * 100);

  return (
    // Laisse passer les gestes : les boutons de la scène restent utilisables. Pas de flou sur téléphone : il coûterait à chaque image.
    <div className="cdz-apparait pointer-events-none absolute inset-0 flex items-center justify-center bg-white/45 p-4 md:backdrop-blur-[3px] dark:bg-gray-950/50">
      <div className="flex w-44 flex-col items-center gap-2 rounded-2xl bg-white/95 px-4 py-3 sm:w-60 sm:gap-3 sm:px-5 sm:py-4 text-center text-gray-900 shadow-xl dark:bg-gray-900/95 dark:text-white">
        <CarteChargement className="w-14 sm:w-20" />
        <p role="status" className="text-sm font-semibold">{t(`modele3d.etapes.${etape}`, { ville })}</p>
        <div
          role="progressbar"
          aria-label={t("modele3d.progression")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pourcentage ?? undefined}
          className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200 dark:bg-white/15"
        >
          <div
            className={cn("h-full rounded-full bg-emerald-600 transition-[width] duration-300 dark:bg-emerald-400", pourcentage === null && "motion-safe:animate-pulse")}
            style={{ width: `${Math.max(pourcentage ?? 0, 6)}%` }}
          />
        </div>
        {long && <p className="cdz-apparait text-xs text-muted-foreground">{t("modele3d.patience")}</p>}
      </div>
    </div>
  );
};

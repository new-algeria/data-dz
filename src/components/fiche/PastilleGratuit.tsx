import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useLangue } from "@/hooks/use-langue";
import { formaterNombre } from "@/lib/fichiers";
import { prixAilleurs } from "@/lib/prix-ailleurs";
import type { Ressource } from "@/lib/types";

/** « 🎁 Gratuit · Ailleurs, un modèle 3D d'Alger se vend de 29 à 399 $ » ; date du relevé au survol ou au toucher. */
export const PastilleGratuit = ({ slug, ressources }: { slug: string; ressources: Ressource[] }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [ouvert, setOuvert] = useState(false);
  const prix = prixAilleurs(slug, ressources);
  if (!prix) return null;
  const date = new Intl.DateTimeFormat(langue === "ar" ? "ar-DZ" : langue, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${prix.releve}-15`));
  const releve = t("fiche.gratuit.releve", { date });

  return (
    <TooltipProvider delayDuration={100}>
      <Tooltip open={ouvert} onOpenChange={setOuvert}>
        <TooltipTrigger asChild>
          <button
            type="button"
            // Radix ferme l'infobulle au clic : sur un écran tactile, c'est le toucher qui l'ouvre.
            onPointerDown={(evenement) => evenement.preventDefault()}
            onClick={(evenement) => {
              evenement.preventDefault();
              setOuvert(true);
            }}
            className="mt-3 inline-flex max-w-full items-center gap-2 rounded-2xl bg-emerald-100/80 px-3 py-1.5 text-start text-sm text-emerald-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:bg-emerald-400/10 dark:text-emerald-100"
          >
            <span aria-hidden>🎁</span>
            <span>
              <strong className="font-bold">{t("fiche.gratuit.titre")}</strong> · {t(`fiche.gratuit.${slug}`, { min: formaterNombre(prix.min, langue), max: formaterNombre(prix.max, langue) })}
            </span>
          </button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{releve}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

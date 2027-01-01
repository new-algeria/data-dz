import { useTranslation } from "react-i18next";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useCarreaux } from "@/hooks/use-ornement";
import { niveauAtteint } from "@/lib/ornements";

/** « Rosace » à côté du nom d'un membre ; un clic explique ce que veut dire son ornement. */
export const TitreOrnement = ({ pseudo }: { pseudo: string }) => {
  const { t } = useTranslation();
  const carreaux = useCarreaux(pseudo) ?? 0;
  const niveau = niveauAtteint(carreaux);
  if (!niveau) return null;
  const nom = t(`ornements.niveaux.${niveau.code}`);
  return (
    <Popover>
      <PopoverTrigger className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 transition-colors hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:bg-amber-400/15 dark:text-amber-200 dark:hover:bg-amber-400/25">
        {nom}
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3.5 text-sm" collisionPadding={12}>
        <p className="font-semibold">{nom}</p>
        <p className="mt-1 text-muted-foreground">{carreaux === 1 ? t("ornements.expliqueUn") : t("ornements.explique", { n: carreaux })}</p>
      </PopoverContent>
    </Popover>
  );
};

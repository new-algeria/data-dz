import { useTranslation } from "react-i18next";
import { TEINTES_COMMUNES, type MesureCommune } from "@/lib/couleurs-communes";

/** Légende sous la carte : un segment par palier, les bornes entre eux. */
export const LegendeCommunes = ({ mesure, formater }: { mesure: MesureCommune; formater: (valeur: number) => string }) => {
  const { t } = useTranslation();
  const couleurs = TEINTES_COMMUNES[mesure.teinte];
  return (
    <div className="mt-3 max-w-lg text-xs">
      <p className="font-medium">
        {t(`carteCommunes.mesures.${mesure.cle}.nom`)} <span className="font-normal text-muted-foreground">({t(`carteCommunes.mesures.${mesure.cle}.unite`)})</span>
      </p>
      <div className="mt-1.5" dir="ltr">
        <div className="flex gap-0.5" aria-hidden>
          {couleurs.map((couleur) => (
            <span key={couleur} className="h-3 flex-1 border border-black/10 first:rounded-s-full last:rounded-e-full dark:border-white/20" style={{ backgroundColor: couleur }} />
          ))}
        </div>
        <div className="relative mt-1 h-4 tabular-nums text-muted-foreground">
          {mesure.seuils.map((seuil, i) => (
            <span key={seuil} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${((i + 1) / couleurs.length) * 100}%` }}>
              {formater(seuil)}
            </span>
          ))}
        </div>
      </div>
      <p className="text-[11px] leading-4 text-muted-foreground">{t("carteCommunes.note")}</p>
    </div>
  );
};

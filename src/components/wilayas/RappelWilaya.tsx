import { useTranslation } from "react-i18next";
import { VignetteWilaya } from "@/components/wilayas/VignetteWilaya";
import { couvertureWilaya } from "@/lib/specialites-wilayas";
import { cn } from "@/lib/utils";

export interface WilayaRappelee {
  code: string;
  nom: string;
}

/** À côté du logo, une fois le titre de la page passé : photo d'en-tête et nom de la wilaya. Un clic remonte en haut. */
export const RappelWilaya = ({ code, nom, className }: WilayaRappelee & { className?: string }) => {
  const { t } = useTranslation();
  const couverture = couvertureWilaya(code);
  const remonter = () => {
    const reduire = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduire ? "auto" : "smooth" });
  };
  return (
    <button
      type="button"
      onClick={remonter}
      title={nom}
      aria-label={t("fiche.navigation.remonter", { titre: nom })}
      className={cn("flex min-w-0 items-center gap-2 rounded-lg text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500", className)}
    >
      <span className="text-xl font-light text-gray-400 dark:text-gray-500" aria-hidden>
        –
      </span>
      {couverture ? (
        <img src={couverture.image} alt="" className="h-8 w-11 shrink-0 rounded-lg object-cover" style={{ objectPosition: couverture.cadrage }} />
      ) : (
        <VignetteWilaya code={code} className="h-8 w-8" />
      )}
      <span dir="auto" className="min-w-0 truncate text-base font-bold tracking-tight text-gray-900 dark:text-white sm:text-lg">
        {nom}
      </span>
    </button>
  );
};

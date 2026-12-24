import { useTranslation } from "react-i18next";
import { Lock, Plus } from "lucide-react";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { Skeleton } from "@/components/ui/skeleton";
import { useEcoleAffichee } from "@/hooks/use-ecole-membre";
import { cn } from "@/lib/utils";

const ROND = "relative inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-white dark:bg-gray-800 sm:h-16 sm:w-16";
const COIN = "absolute -bottom-0.5 -end-1 inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border-2 border-white text-white dark:border-gray-900";

/**
 * École à côté de la photo : son logo dans un rond (🎓 pour une école hors liste). Sur son propre profil (`onOuvrir`),
 * un bouton qui ouvre la fenêtre « Ton école » ; sans école, un rond en pointillé avec 🎓, jamais montré aux visiteurs.
 */
export const PastilleEcole = ({ idMembre, onOuvrir }: { idMembre: string; onOuvrir?: () => void }) => {
  const { t } = useTranslation();
  const { chargement, disponible, ecole } = useEcoleAffichee(idMembre);
  if (chargement) return onOuvrir ? <Skeleton className="h-14 w-14 shrink-0 rounded-full sm:h-16 sm:w-16" /> : null;
  if (!disponible || (!ecole && !onOuvrir)) return null;

  const contenu = ecole?.etablissement ? (
    <LogoEtablissement etablissement={ecole.etablissement} taille="lg" className="h-full w-full rounded-full border-0 p-2" />
  ) : (
    <span className="text-2xl leading-none sm:text-[28px]" aria-hidden>
      🎓
    </span>
  );
  const bordure = ecole ? "border-2 border-gray-200 dark:border-white/15" : "border-2 border-dashed border-emerald-600/70 dark:border-emerald-400/70";

  if (!onOuvrir) {
    return (
      <span className={cn(ROND, bordure)} title={ecole?.nom}>
        {contenu}
      </span>
    );
  }
  const libelle = ecole ? `${t("ecoleMembre.modifier")} : ${ecole.nom}${ecole.privee ? ` (${t("ecoleMembre.privee")})` : ""}` : t("ecoleMembre.invitation.ajouter");
  return (
    <button
      type="button"
      onClick={onOuvrir}
      aria-label={libelle}
      title={libelle}
      className={cn(ROND, bordure, "transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 motion-reduce:transform-none")}
    >
      {contenu}
      {!ecole && (
        <span className={cn(COIN, "bg-emerald-700")} aria-hidden>
          <Plus className="h-3 w-3" strokeWidth={3} />
        </span>
      )}
      {ecole?.privee && (
        <span className={cn(COIN, "bg-gray-600")} aria-hidden>
          <Lock className="h-2.5 w-2.5" strokeWidth={2.5} />
        </span>
      )}
    </button>
  );
};

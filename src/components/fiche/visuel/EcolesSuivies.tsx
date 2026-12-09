import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { useLangue } from "@/hooks/use-langue";
import { ecolesDesSeries, regrouperParFamille, serieSuivante } from "@/lib/etablissements";
import type { Ligne } from "@/lib/detecterVisuel";
import { cn } from "@/lib/utils";

interface EcolesSuiviesProps {
  lignes: Ligne[];
  /** Colonne qui porte le nom des séries (format long). */
  colonneSerie: string;
  serie: string | null;
  onChoisir: (serie: string) => void;
}

/**
 * Sous la courbe : les écoles suivies (logo + sigle), rangées par famille. Un clic choisit la série de l'école, un
 * second clic passe à sa série suivante (ENSTA : informatique, puis sciences et technologies). Rien si aucune école
 * de la table `etablissements` n'a de code MESRS présent dans le fichier.
 */
export const EcolesSuivies = ({ lignes, colonneSerie, serie, onChoisir }: EcolesSuiviesProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const etablissements = useEtablissements(true);
  const ecoles = useMemo(() => ecolesDesSeries(lignes, etablissements.data ?? [], colonneSerie), [lignes, etablissements.data, colonneSerie]);
  const groupes = useMemo(
    () =>
      regrouperParFamille(
        ecoles.map((ecole) => ({ ...ecole.etablissement, series: ecole.series })),
        langue
      ),
    [ecoles, langue]
  );
  if (ecoles.length === 0) return null;
  const avecLogo = ecoles.some((ecole) => ecole.etablissement.logo_url);

  return (
    <section aria-labelledby="ecoles-suivies" className="space-y-2 border-t pt-3">
      <h4 id="ecoles-suivies" className="text-sm font-semibold">
        {t("etablissements.suivies")}
      </h4>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {groupes.map((groupe) => (
          <div key={groupe.famille ?? "aucune"} className="flex flex-wrap items-center gap-1.5">
            {groupe.famille && <span className="me-1 text-xs text-muted-foreground">{t(`etablissements.familles.${groupe.famille}`)}</span>}
            {groupe.etablissements.map((e) => {
              const actif = serie !== null && e.series.includes(serie);
              return (
                <button
                  key={e.id}
                  type="button"
                  title={e.series.length > 1 ? `${e.nom} — ${t("etablissements.plusieursSeries", { nombre: e.series.length })}` : e.nom}
                  aria-pressed={actif}
                  onClick={() => onChoisir(serieSuivante(e.series, actif ? serie : null))}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border py-0.5 pe-2.5 text-xs font-medium transition-colors",
                    e.logo_url ? "ps-0.5" : "ps-2.5",
                    actif
                      ? "border-emerald-600 bg-emerald-50 text-emerald-900 dark:border-emerald-400 dark:bg-emerald-950 dark:text-emerald-100"
                      : "border-gray-200 bg-white hover:border-gray-400 dark:border-white/10 dark:bg-gray-800 dark:hover:border-white/30"
                  )}
                >
                  {e.logo_url && <LogoEtablissement etablissement={e} taille="xs" className="rounded-full" />}
                  <span dir="auto">{e.sigle || e.nom}</span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {avecLogo && <p className="text-[11px] text-muted-foreground">{t("etablissements.mentionLogos")}</p>}
    </section>
  );
};

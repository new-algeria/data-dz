import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { GraduationCap } from "lucide-react";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { useLangue } from "@/hooks/use-langue";
import { chargerMembresParEcole } from "@/lib/admin-membres";
import { formaterNombre } from "@/lib/fichiers";
import type { Etablissement } from "@/lib/reutilisations";
import { cn } from "@/lib/utils";

/**
 * En tête de /admin/users : membres par école (domaine de l'email, sinon école déclarée par le membre ;
 * rpc admin_membres_par_ecole), logo, nombre et
 * nouveaux des 30 derniers jours. Un clic filtre la liste sur l'école, un second clic retire le filtre.
 * Rien si aucune école n'a de membre (ou si la migration manque).
 */
export const BandeauEcoles = ({
  etablissements,
  ecoleChoisie,
  onChoisir,
}: {
  etablissements: Etablissement[];
  ecoleChoisie: string | null;
  onChoisir: (id: string | null) => void;
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data = [] } = useQuery({
    queryKey: ["admin", "membres", "par-ecole"],
    queryFn: chargerMembresParEcole,
    staleTime: 5 * 60 * 1000,
  });
  const parId = new Map(etablissements.map((e) => [e.id, e]));
  const ecoles = data.flatMap((ligne) => {
    const etablissement = parId.get(ligne.etablissement_id);
    return etablissement ? [{ ...ligne, etablissement }] : [];
  });
  if (ecoles.length === 0) return null;

  return (
    <section aria-labelledby="titre-ecoles" className="mb-6 rounded-2xl border bg-white p-4 dark:bg-gray-900 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titre-ecoles" className="flex items-center gap-2 font-semibold">
          <GraduationCap className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
          {t("admin.membres.ecoles.titre")}
        </h2>
        <p className="text-xs text-muted-foreground">{t("admin.membres.ecoles.texte")}</p>
      </div>
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ecoles.map(({ etablissement, membres, nouveaux_30j, declares }) => {
          const actif = ecoleChoisie === etablissement.id;
          return (
            <li key={etablissement.id} className="shrink-0">
              <button
                type="button"
                onClick={() => onChoisir(actif ? null : etablissement.id)}
                aria-pressed={actif}
                title={etablissement.nom}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-start transition-colors",
                  actif
                    ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 dark:bg-emerald-500/10"
                    : "border-gray-200 hover:border-emerald-300 hover:bg-emerald-50/50 dark:border-white/10 dark:hover:bg-white/5"
                )}
              >
                <LogoEtablissement etablissement={etablissement} taille="sm" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold leading-tight">{etablissement.sigle || etablissement.nom}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {t("admin.membres.ecoles.membres", { count: membres })}
                    {nouveaux_30j > 0 && (
                      <span className="ms-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        {t("admin.membres.ecoles.nouveaux", { nombre: formaterNombre(nouveaux_30j, langue) })}
                      </span>
                    )}
                  </span>
                  {declares > 0 && (
                    <span className="block text-[11px] leading-tight text-muted-foreground">
                      {t("admin.membres.ecoles.declares", { count: declares })}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

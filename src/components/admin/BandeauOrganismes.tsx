import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Building2, Pencil } from "lucide-react";
import { DialogueDomaine } from "@/components/admin/DialogueDomaine";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { useLangue } from "@/hooks/use-langue";
import { identiteDomaine, rangerDomaines, type DomaineEmail } from "@/lib/domaines-email";
import { formaterNombre } from "@/lib/fichiers";
import { cn } from "@/lib/utils";

/**
 * Sous les écoles dans /admin/users : entreprises et organismes reconnus d'après le domaine de l'email, avec leur logo
 * (annuaire de départ, puis ceux que l'équipe nomme). Un clic filtre la liste, le crayon change nom et logo.
 * Un employeur probable, jamais certain : en public, seulement un logo parmi ceux de l'accueil (réglable ici).
 * Rien sans organisme reconnu.
 */
export const BandeauOrganismes = ({
  domaines,
  domaineChoisi,
  onChoisir,
}: {
  domaines: DomaineEmail[];
  domaineChoisi: string | null;
  onChoisir: (domaine: string | null) => void;
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [aModifier, setAModifier] = useState<DomaineEmail | null>(null);
  const { organismes } = rangerDomaines(domaines);
  if (organismes.length === 0) return null;

  return (
    <section aria-labelledby="titre-organismes" className="mb-6 rounded-2xl border bg-white p-4 dark:bg-gray-900 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titre-organismes" className="flex items-center gap-2 font-semibold">
          <Building2 className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
          {t("admin.membres.organismes.titre")}
        </h2>
        <p className="text-xs text-muted-foreground">{t("admin.membres.organismes.texte")}</p>
      </div>
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {organismes.map((d) => {
          const actif = domaineChoisi === d.domaine;
          return (
            <li
              key={d.domaine}
              className={cn(
                "flex shrink-0 items-stretch overflow-hidden rounded-xl border transition-colors",
                actif ? "border-emerald-600 bg-emerald-50 ring-1 ring-inset ring-emerald-600 dark:bg-emerald-500/10" : "border-gray-200 dark:border-white/10"
              )}
            >
              <button
                type="button"
                onClick={() => onChoisir(actif ? null : d.domaine)}
                aria-pressed={actif}
                title={`${d.nom || d.domaine} · ${d.domaine}`}
                className="flex items-center gap-2.5 py-2 pe-2 ps-3 text-start transition-colors hover:bg-emerald-50/50 dark:hover:bg-white/5"
              >
                <LogoEtablissement etablissement={identiteDomaine(d)} taille="md" />
                <span className="min-w-0">
                  <span className="block max-w-48 truncate text-sm font-semibold leading-tight">
                    <bdi>{d.nom || d.domaine}</bdi>
                  </span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {t("admin.membres.ecoles.membres", { count: d.membres })}
                    {d.nouveaux_30j > 0 && (
                      <span className="ms-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
                        {t("admin.membres.ecoles.nouveaux", { nombre: formaterNombre(d.nouveaux_30j, langue) })}
                      </span>
                    )}
                  </span>
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAModifier(d)}
                title={t("admin.membres.organismes.modifier")}
                aria-label={t("admin.membres.organismes.modifierNom", { nom: d.nom || d.domaine })}
                className="flex w-10 shrink-0 items-center justify-center border-s border-inherit text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <DialogueDomaine key={aModifier?.domaine ?? "ferme"} domaine={aModifier} onFermer={() => setAModifier(null)} />
    </section>
  );
};

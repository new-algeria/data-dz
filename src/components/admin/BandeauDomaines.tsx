import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Building2, GraduationCap, Loader2, MailX, Search, Tag } from "lucide-react";
import { DialogueDomaine } from "@/components/admin/DialogueDomaine";
import { useIsMobile } from "@/hooks/use-mobile";
import { useLangue } from "@/hooks/use-langue";
import { DOMAINES_VISIBLES, DOMAINES_VISIBLES_TELEPHONE, classerDomaine, rangerDomaines, type DomaineEmail } from "@/lib/domaines-email";
import { cleErreur } from "@/lib/erreurs";
import { formaterNombre } from "@/lib/fichiers";
import { cn } from "@/lib/utils";

const LIEN = "font-medium text-emerald-700 hover:underline dark:text-emerald-400";

/**
 * Sous les écoles dans /admin/users : domaines d'email qui ne sont ni une école connue ni une messagerie personnelle
 * (rpc admin_domaines_email), sauf les organismes déjà reconnus (BandeauOrganismes). Un clic filtre la liste ;
 * l'étiquette nomme le domaine ou en fait une école, l'enveloppe barrée l'ignore tout de suite.
 * Rien sans domaine à montrer.
 */
export const BandeauDomaines = ({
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
  const limite = useIsMobile() ? DOMAINES_VISIBLES_TELEPHONE : DOMAINES_VISIBLES;
  const [tout, setTout] = useState(false);
  const [voirIgnores, setVoirIgnores] = useState(false);
  const [aClasser, setAClasser] = useState<DomaineEmail | null>(null);
  const client = useQueryClient();
  const [enCours, setEnCours] = useState<string | null>(null);
  const { aDecouvrir: visibles, ignores, aClasser: nbAClasser } = rangerDomaines(domaines);
  const ignorer = async (d: DomaineEmail) => {
    setEnCours(d.domaine);
    try {
      await classerDomaine(d.domaine, "personnel", null);
      await client.invalidateQueries({ queryKey: ["admin", "membres"] });
      toast.success(t("admin.membres.domaines.ignore", { domaine: d.domaine }));
    } catch (e) {
      toast.error(t(cleErreur(e)));
    } finally {
      setEnCours(null);
    }
  };
  if (visibles.length === 0 && ignores.length === 0) return null;
  // Le domaine choisi reste visible même s'il est au-delà des premiers.
  const montres = tout ? visibles : visibles.filter((d, i) => i < limite || d.domaine === domaineChoisi);

  return (
    <section aria-labelledby="titre-domaines" className="mb-6 rounded-2xl border bg-white p-4 dark:bg-gray-900 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="titre-domaines" className="flex items-center gap-2 font-semibold">
          <Search className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
          {t("admin.membres.domaines.titre")}
          {nbAClasser > 0 && (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
              {t("admin.membres.domaines.aClasser", { nombre: formaterNombre(nbAClasser, langue) })}
            </span>
          )}
        </h2>
        <p className="text-xs text-muted-foreground">{t("admin.membres.domaines.texte")}</p>
      </div>
      <ul className="flex flex-wrap gap-2">
        {montres.map((d) => {
          const actif = domaineChoisi === d.domaine;
          const Icone = d.genre === "academique" ? GraduationCap : Building2;
          return (
            <li
              key={d.domaine}
              className={cn(
                "flex max-w-full items-stretch overflow-hidden rounded-xl border transition-colors",
                actif ? "border-emerald-600 bg-emerald-50 ring-1 ring-emerald-600 dark:bg-emerald-500/10" : "border-gray-200 dark:border-white/10",
                !d.classe && !actif && "border-dashed border-gray-300 dark:border-white/20"
              )}
            >
              <button
                type="button"
                onClick={() => onChoisir(actif ? null : d.domaine)}
                aria-pressed={actif}
                title={`${t(`admin.comptes.genres.${d.genre}`)} · ${d.domaine}`}
                className="flex min-w-0 items-center gap-2.5 py-2 pe-2 ps-3 text-start transition-colors hover:bg-emerald-50/50 dark:hover:bg-white/5"
              >
                <Icone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold leading-tight">{d.nom ? <bdi>{d.nom}</bdi> : <bdi dir="ltr">{d.domaine}</bdi>}</span>
                  <span className="block truncate text-xs text-muted-foreground tabular-nums">
                    {d.nom && (
                      <>
                        <bdi dir="ltr">{d.domaine}</bdi> ·{" "}
                      </>
                    )}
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
                onClick={() => setAClasser(d)}
                title={t("admin.membres.domaines.classer")}
                aria-label={t("admin.membres.domaines.classerDomaine", { domaine: d.domaine })}
                className="flex w-10 shrink-0 items-center justify-center border-s border-inherit text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <Tag className="h-3.5 w-3.5" aria-hidden />
              </button>
              <button
                type="button"
                disabled={enCours !== null}
                onClick={() => void ignorer(d)}
                title={t("admin.membres.domaines.ignorer")}
                aria-label={t("admin.membres.domaines.ignorerDomaine", { domaine: d.domaine })}
                className="flex w-10 shrink-0 items-center justify-center border-s border-inherit text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
              >
                {enCours === d.domaine ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <MailX className="h-3.5 w-3.5" aria-hidden />}
              </button>
            </li>
          );
        })}
      </ul>
      {visibles.length === 0 && <p className="text-sm text-muted-foreground">{t("admin.membres.domaines.aucun")}</p>}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm empty:hidden">
        {visibles.length > limite && (
          <button type="button" className={LIEN} aria-expanded={tout} onClick={() => setTout(!tout)}>
            {tout ? t("admin.membres.domaines.reduire") : t("admin.membres.domaines.voirTout", { nombre: formaterNombre(visibles.length, langue) })}
          </button>
        )}
        {ignores.length > 0 && (
          <button type="button" className="text-muted-foreground hover:underline" aria-expanded={voirIgnores} onClick={() => setVoirIgnores(!voirIgnores)}>
            {t("admin.membres.domaines.ignores", { nombre: formaterNombre(ignores.length, langue) })}
          </button>
        )}
      </div>
      {voirIgnores && ignores.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {ignores.map((d) => (
            <li key={d.domaine}>
              <button
                type="button"
                onClick={() => setAClasser(d)}
                aria-label={t("admin.membres.domaines.classerDomaine", { domaine: d.domaine })}
                className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1 text-xs text-muted-foreground hover:bg-muted dark:border-white/10"
              >
                <MailX className="h-3 w-3" aria-hidden />
                <bdi dir="ltr">{d.domaine}</bdi>
              </button>
            </li>
          ))}
        </ul>
      )}
      <DialogueDomaine key={aClasser?.domaine ?? "ferme"} domaine={aClasser} onFermer={() => setAClasser(null)} />
    </section>
  );
};

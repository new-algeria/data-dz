import { useDeferredValue, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { BoutonCopier } from "@/components/api/BoutonCopier";
import { EtatErreur } from "@/components/EtatErreur";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { useLignesFiche } from "@/hooks/use-lignes-fiche";
import { localeNombres } from "@/lib/fichiers";
import { activitesDesLignes, chercher, domainesActivites } from "@/lib/recherche-fiche";
import type { Fichier } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChampRechercheFiche } from "./ChampRechercheFiche";

const PAS = 12;

/** « Ton activité est-elle dans la liste ? » : activités ouvertes à l'auto-entrepreneur, par mot, code ou domaine. */
const RechercheActivites = ({ fichier }: { fichier: Fichier }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data: lignes, isError } = useLignesFiche(fichier);
  const activites = useMemo(() => activitesDesLignes(lignes ?? [], langue), [lignes, langue]);
  const [terme, setTerme] = useState("");
  const [domaine, setDomaine] = useState<string | null>(null);
  const [montrees, setMontrees] = useState(PAS);
  const termeDiffere = useDeferredValue(terme.trim());
  const { trouves, approche } = useMemo(() => (termeDiffere ? chercher(activites, termeDiffere) : { trouves: activites, approche: false }), [activites, termeDiffere]);
  // Les domaines comptent les activités trouvées : « livreur » montre où elles se rangent.
  const domaines = useMemo(() => domainesActivites(trouves), [trouves]);
  const actif = domaines.some(({ code }) => code === domaine) ? domaine : null;
  const visibles = actif ? trouves.filter((activite) => activite.domaine === actif) : trouves;
  const pret = activites.length > 0;
  const nombre = (valeur: number) => valeur.toLocaleString(localeNombres(langue));

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold md:text-2xl">{t("visuel.activites.titre")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("visuel.activites.aide")}</p>
      </div>
      <ChampRechercheFiche
        valeur={terme}
        onChange={(valeur) => {
          setTerme(valeur);
          setMontrees(PAS);
        }}
        indication={t("visuel.activites.chercher")}
        libelle={t("visuel.activites.chercherLabel")}
        attente={Boolean(terme) && !pret && !isError}
      />

      {isError ? (
        <EtatErreur message={t("visuel.erreur")} />
      ) : (
        // La place de la liste est gardée pendant le chargement : rien ne saute.
        <div className={cn("space-y-4", !pret && "min-h-[44rem] sm:min-h-[28rem]")}>
          {domaines.length > 1 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label={t("visuel.activites.domaines")}>
              {[{ code: null, nom: t("visuel.activites.tous"), nombre: trouves.length }, ...domaines].map((element) => (
                <button
                  key={element.code ?? ""}
                  type="button"
                  aria-pressed={element.code === actif}
                  onClick={() => {
                    setDomaine(element.code);
                    setMontrees(PAS);
                  }}
                  className={cn(
                    "flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                    element.code === actif ? "border-emerald-700 bg-emerald-700 text-white" : "border-border bg-card text-foreground hover:border-emerald-600"
                  )}
                >
                  {element.nom}
                  <span className="font-normal tabular-nums opacity-75">{nombre(element.nombre)}</span>
                </button>
              ))}
            </div>
          )}
          {pret && (
            <p role="status" className={cn("text-sm", approche ? "rounded-xl bg-amber-50 p-3 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "text-muted-foreground")}>
              {visibles.length === 0 ? t("visuel.activites.aucun") : approche ? t("visuel.activites.approche") : t("visuel.activites.resultats", { count: visibles.length, nombre: nombre(visibles.length) })}
            </p>
          )}
          <ul className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {visibles.slice(0, montrees).map((activite) => (
              <li key={activite.code} className="flex items-center gap-3 border-b border-border/60 py-3">
                <span className="min-w-0 flex-1 leading-snug">
                  <span className="block font-semibold">{activite.nom}</span>
                  <span className="block text-sm text-muted-foreground">
                    <bdi lang={activite.autreLangue}>{activite.autreNom}</bdi>
                  </span>
                  {!actif && <span className="mt-0.5 block text-xs text-muted-foreground">{activite.nomDomaine}</span>}
                </span>
                <BoutonCopier
                  texte={activite.code}
                  libelle={t("visuel.activites.copier", { code: activite.code })}
                  className="h-10 text-emerald-800 hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-300 dark:hover:bg-emerald-500/20 dark:hover:text-emerald-100"
                >
                  <span className="font-mono text-sm tabular-nums">{activite.code}</span>
                </BoutonCopier>
              </li>
            ))}
          </ul>
          {visibles.length > montrees && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setMontrees((total) => total + PAS)}>
                {t("visuel.activites.plus")}
              </Button>
            </div>
          )}
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.activites.note")}</p>
    </div>
  );
};

export default RechercheActivites;

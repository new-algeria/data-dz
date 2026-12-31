import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ArrowLeft, HandHeart, X } from "lucide-react";
import { ImageDonneeUtilisee } from "@/components/nettoyage/DonneeUtilisee";
import { LogoTwiza } from "@/components/nettoyage/LogoTwiza";
import { useLangue } from "@/hooks/use-langue";
import { COULEURS_PRIORITE, lieuDepot, nomLieu, type CarteNettoyage, type DepotTwiza, type DonneeUtilisee, type PrioriteDepot } from "@/lib/carte-twiza";
import { localeNombres } from "@/lib/fichiers";
import { cn } from "@/lib/utils";

const TEINTES: Record<PrioriteDepot, string> = {
  haute: "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200",
  moyenne: "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100",
  normale: "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200",
};

export const PastillePriorite = ({ priorite }: { priorite: PrioriteDepot }) => {
  const { t } = useTranslation();
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", TEINTES[priorite])}>
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COULEURS_PRIORITE[priorite] }} aria-hidden />
      {t(`nettoyage.priorite.${priorite}`)}
    </span>
  );
};

const useLieu = () => {
  const langue = useLangue();
  return (depot: DepotTwiza) => lieuDepot(depot, langue);
};

/** Les premiers dépôts de la liste (déjà rangée par priorité), quand aucun n'est choisi sur la carte. */
export const ListePriorites = ({ depots, onChoisir, parPage = 10 }: { depots: DepotTwiza[]; onChoisir: (depot: DepotTwiza) => void; parPage?: number }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const lieu = useLieu();
  const [nombre, setNombre] = useState(parPage);
  // Nouveaux filtres ou nouvelle zone : on repart du début de la liste.
  useEffect(() => setNombre(parPage), [depots, parPage]);
  if (depots.length === 0) return <p className="p-5 text-sm text-muted-foreground">{t("nettoyage.aucun")}</p>;
  return (
    <div className="p-4 md:p-5">
      <h2 className="font-bold">{t("nettoyage.listeTitre")}</h2>
      <p className="mt-0.5 text-sm text-muted-foreground">
        <span className="hidden lg:inline">{t("nettoyage.listeTexte")}</span>
        <span className="lg:hidden">{t("nettoyage.listeTexteCourt")}</span>
      </p>
      <ol className="mt-3 divide-y">
        {depots.slice(0, nombre).map((depot) => (
          <li key={`${depot.lon}:${depot.lat}`}>
            <button type="button" onClick={() => onChoisir(depot)} className="flex w-full items-center gap-3 rounded-lg px-1.5 py-2.5 text-start transition-colors hover:bg-gray-100 dark:hover:bg-white/5">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: COULEURS_PRIORITE[depot.priorite] }} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{lieu(depot)}</span>
                {depot.ecole && (
                  <span className="block text-sm text-muted-foreground">
                    {t("nettoyage.raisons.ecole", { distance: depot.ecole.distance_m, nom: nomLieu(depot.ecole, langue) ?? t("nettoyage.raisons.ecoleSansNom") })}
                  </span>
                )}
              </span>
              <span className="shrink-0 text-sm font-bold tabular-nums">{depot.score}</span>
            </button>
          </li>
        ))}
      </ol>
      {depots.length > nombre && (
        <button type="button" onClick={() => setNombre((n) => n + parPage)} className="mt-3 h-11 w-full rounded-full border text-sm font-semibold transition-colors hover:bg-gray-100 dark:hover:bg-white/5">
          {t("nettoyage.afficherPlus")}
        </button>
      )}
    </div>
  );
};

/** Une information ajoutée par data-dz, avec l'image de la donnée d'où elle vient (lien vers sa fiche). */
const Raison = ({ utilisee, children, detail }: { utilisee: DonneeUtilisee; children: ReactNode; detail?: ReactNode }) => (
  <li className="flex items-start gap-3">
    <ImageDonneeUtilisee utilisee={utilisee} />
    <span className="min-w-0">
      <span className="block">{children}</span>
      {detail && <span className="block text-muted-foreground">{detail}</span>}
    </span>
  </li>
);

/** Fiche d'un dépôt : ce que dit Twiza, puis ce que data-dz y ajoute. */
export const FicheDepot = ({ depot, carte, onFermer }: { depot: DepotTwiza; carte: CarteNettoyage; onFermer: () => void }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const lieu = useLieu();
  const [action, setAction] = useState(false);
  const nombre = (n: number) => new Intl.NumberFormat(localeNombres(langue)).format(n);
  const { ecole, sante, plage, feu, commune } = depot;
  const faits: [string, string][] = [
    ...(depot.signale_le
      ? [[t("nettoyage.twiza.signale"), new Intl.DateTimeFormat(localeNombres(langue), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(depot.signale_le))] as [string, string]]
      : []),
    [t("nettoyage.twiza.signalements"), nombre(depot.signalements)],
    [t("nettoyage.twiza.confirmations"), depot.confirmations > 0 ? nombre(depot.confirmations) : t("nettoyage.twiza.aucune")],
  ];

  return (
    <article className="p-4 md:p-5" aria-label={lieu(depot)}>
      <button type="button" onClick={onFermer} className="-ms-1 mb-3 hidden min-h-9 items-center gap-1.5 rounded-lg px-1 text-sm font-medium text-muted-foreground hover:text-foreground lg:inline-flex">
        <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
        {t("nettoyage.retour")}
      </button>
      {/* Téléphone : la croix reste en haut quand la fiche défile. */}
      <div className="sticky top-0 z-10 -mx-4 -mt-4 flex items-center justify-between gap-3 bg-white px-4 pb-1 pt-3 lg:static lg:m-0 lg:p-0 dark:bg-gray-900">
        <PastillePriorite priorite={depot.priorite} />
        <button type="button" onClick={onFermer} aria-label={t("nettoyage.fermer")} className="-me-1.5 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-gray-100 lg:hidden dark:hover:bg-white/10">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <div className="mt-1 flex items-start justify-between gap-3 lg:mt-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{lieu(depot)}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">{t("nettoyage.score", { score: depot.score })}</p>
        </div>
        <button
          type="button"
          onClick={() => setAction((ouvert) => !ouvert)}
          aria-expanded={action}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
        >
          <HandHeart className="h-4 w-4" aria-hidden />
          {t("nettoyage.action")}
        </button>
      </div>
      {action && (
        <p role="status" className="mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-950 dark:bg-emerald-500/15 dark:text-emerald-50">
          {t(depot.action_prevue ? "nettoyage.actionPrevue" : "nettoyage.actionTexte")}
        </p>
      )}

      <h3 className="mt-5 flex items-center justify-between gap-3 text-sm font-semibold">
        {t("nettoyage.twiza.titre")}
        <LogoTwiza className="h-8 border" />
      </h3>
      <dl className="mt-2 grid grid-cols-[1.4fr_1fr_1fr] gap-x-3 gap-y-2 text-sm lg:grid-cols-2 lg:gap-x-4">
        {faits.map(([nom, valeur]) => (
          <div key={nom}>
            <dt className="text-muted-foreground">{nom}</dt>
            <dd className="font-medium first-letter:uppercase">{valeur}</dd>
          </div>
        ))}
      </dl>

      <h3 className="mt-5 text-sm font-semibold">{t("nettoyage.raisons.titre")}</h3>
      <ul className="mt-2 space-y-3 text-sm">
        {ecole && (
          <Raison utilisee="ecole" detail={ecole.nombre_500m > 1 ? t("nettoyage.raisons.ecoles", { nombre: ecole.nombre_500m }) : undefined}>
            {t("nettoyage.raisons.ecole", { distance: ecole.distance_m, nom: nomLieu(ecole, langue) ?? t("nettoyage.raisons.ecoleSansNom") })}
          </Raison>
        )}
        {sante && <Raison utilisee="sante">{t("nettoyage.raisons.lieu", { distance: sante.distance_m, nom: nomLieu(sante, langue) ?? t("nettoyage.raisons.santeSansNom") })}</Raison>}
        {plage && <Raison utilisee="plage">{t("nettoyage.raisons.lieu", { distance: plage.distance_m, nom: plage.nom ?? t("nettoyage.raisons.plageSansNom") })}</Raison>}
        {feu && (
          <Raison utilisee="feu" detail={feu.ha_par_an > 0 ? t("nettoyage.raisons.feuDetail", { ha: nombre(feu.ha_par_an), ...carte.periode_feux }) : undefined}>
            {t(`nettoyage.raisons.feu.${feu.niveau}`)}
          </Raison>
        )}
        {depot.point_chaud && <Raison utilisee="pointChaud">{t("nettoyage.raisons.pointChaud")}</Raison>}
        {commune?.population && <Raison utilisee="population">{t("nettoyage.raisons.population", { nombre: nombre(commune.population) })}</Raison>}
      </ul>
    </article>
  );
};

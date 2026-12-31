import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { DrapeauAlgerie } from "@/components/DrapeauAlgerie";
import { EtatErreur } from "@/components/EtatErreur";
import { Fenetre } from "@/components/profil/Fenetre";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { useLignesFiche } from "@/hooks/use-lignes-fiche";
import { localeNombres } from "@/lib/fichiers";
import { autresMarques, bilanMedicaments, medicamentsDesLignes, nomPays, type Medicament, type StatutMedicament } from "@/lib/medicaments";
import { chercher } from "@/lib/recherche-fiche";
import type { Fichier } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChampRechercheFiche } from "./ChampRechercheFiche";

const PAS = 12;
/** Un nom de marque, une substance, une substance courante et un laboratoire algérien. */
const EXEMPLES = ["Doliprane", "Amoxicilline", "Insuline", "Saidal"];

const TONS: Record<StatutMedicament, string> = {
  enregistre: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  nonRenouvele: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  retire: "bg-stone-200 text-stone-800 dark:bg-stone-700 dark:text-stone-100",
};

const BadgeStatut = ({ statut }: { statut: StatutMedicament }) => {
  const { t } = useTranslation();
  return <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold leading-none", TONS[statut])}>{t(`visuel.medicaments.${statut}`)}</span>;
};

function useTextes() {
  const { t } = useTranslation();
  const langue = useLangue();
  const locale = localeNombres(langue);
  return {
    t,
    langue,
    nombre: (valeur: number) => valeur.toLocaleString(locale),
    date: (iso: string, options: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale, options),
    dinars: (valeur: number) => t("visuel.prix.da", { nombre: valeur.toLocaleString(locale, { maximumFractionDigits: 2 }) }),
    forme: (medicament: Medicament) => t(`visuel.medicaments.formes.${medicament.forme}`, { defaultValue: medicament.formeOfficielle }),
    remboursement: (medicament: Medicament) =>
      medicament.hopital
        ? t("visuel.medicaments.hopital")
        : medicament.remboursable === null
          ? t("visuel.medicaments.nonConnu")
          : t(medicament.remboursable ? "visuel.medicaments.remboursable" : "visuel.medicaments.nonRemboursable"),
  };
}

const CarteMedicament = ({ medicament, onOuvrir }: { medicament: Medicament; onOuvrir: () => void }) => {
  const { t, dinars, forme, remboursement } = useTextes();
  const actif = medicament.statut === "enregistre";
  return (
    <button
      type="button"
      onClick={onOuvrir}
      className={cn(
        "flex h-full w-full min-w-0 flex-col gap-2 rounded-2xl border border-border bg-card p-4 text-start transition-colors hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
        !actif && "bg-muted/50"
      )}
    >
      <span className="flex w-full items-start justify-between gap-2">
        <bdi className="min-w-0 break-words text-base font-bold leading-tight">{medicament.nom}</bdi>
        <BadgeStatut statut={medicament.statut} />
      </span>
      <span className="text-sm">
        <span className="line-clamp-2 text-muted-foreground">
          <bdi lang="fr">{medicament.substance}</bdi>
        </span>
        <span className="mt-0.5 line-clamp-2 font-medium">
          <bdi>{medicament.dosage}</bdi>
          {medicament.dosage && " · "}
          {forme(medicament)}
        </span>
      </span>
      <span className="mt-auto space-y-1 border-t border-border/70 pt-2 text-sm">
        <span className="flex items-center gap-1.5">
          {medicament.algerien && <DrapeauAlgerie className="h-3 w-auto shrink-0 rounded-[2px]" />}
          {t(medicament.algerien ? "visuel.medicaments.algerie" : "visuel.medicaments.importe")}
        </span>
        <span className="block truncate text-muted-foreground">
          <bdi>{medicament.laboratoire}</bdi>
        </span>
        {actif && (
          <span className="block text-muted-foreground">
            {remboursement(medicament)}
            {medicament.tarifBoite !== null && (
              <>
                {" · "}
                {t("visuel.medicaments.champs.tarif")} <bdi className="font-medium text-foreground">{dinars(medicament.tarifBoite)}</bdi>
              </>
            )}
          </span>
        )}
      </span>
    </button>
  );
};

const DetailMedicament = ({ medicament, autres, onChoisir }: { medicament: Medicament; autres: Medicament[]; onChoisir: (id: string) => void }) => {
  const { t, langue, date, dinars, forme, remboursement } = useTextes();
  const actif = medicament.statut === "enregistre";
  const champs: [string, ReactNode][] = [
    ["substance", <span lang="fr">{medicament.substance}</span>],
    ["dosage", medicament.dosage],
    ["forme", forme(medicament)],
    ["boite", medicament.boite],
    ["domaine", t(`visuel.medicaments.domaines.${medicament.domaine}`, { defaultValue: "" })],
    ["laboratoire", [medicament.laboratoire, medicament.pays && nomPays(medicament.pays, langue)].filter(Boolean).join(" · ")],
    ["origine", t(medicament.algerien ? "visuel.medicaments.algerie" : "visuel.medicaments.importe")],
    ["liste", medicament.liste],
    ["remboursement", actif ? remboursement(medicament) : ""],
    ["tarif", actif && medicament.tarifBoite !== null ? t("visuel.medicaments.tarif", { prix: dinars(medicament.tarifBoite) }) : ""],
    ["numero", medicament.numero],
  ];
  return (
    <div className="space-y-4 text-start">
      <div>
        <BadgeStatut statut={medicament.statut} />
        {!actif && (
          <p className="mt-2 text-sm">
            {medicament.statut === "nonRenouvele"
              ? t("visuel.medicaments.nonRenouveleTexte")
              : medicament.dateRetrait
                ? t("visuel.medicaments.retireLe", { date: date(medicament.dateRetrait, { day: "numeric", month: "long", year: "numeric" }) })
                : t("visuel.medicaments.retireSansDate")}
            {medicament.motifRetrait && <span className="mt-1 block text-muted-foreground">{t("visuel.medicaments.motif", { motif: medicament.motifRetrait })}</span>}
          </p>
        )}
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        {champs
          .filter(([, valeur]) => valeur)
          .map(([cle, valeur]) => (
            <div key={cle} className="contents">
              <dt className="text-muted-foreground">{t(`visuel.medicaments.champs.${cle}`)}</dt>
              <dd className="break-words font-medium">
                <bdi>{valeur}</bdi>
              </dd>
            </div>
          ))}
      </dl>
      {actif && medicament.tarifBoite !== null && <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.medicaments.noteTarif")}</p>}
      {autres.length > 0 && (
        <div className="space-y-2 rounded-2xl bg-muted/60 p-4">
          <h4 className="font-semibold">{t("visuel.medicaments.autres")}</h4>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("visuel.medicaments.autresTexte")}</p>
          <ul className="flex flex-wrap gap-2">
            {autres.map((autre) => (
              <li key={autre.id} className="min-w-0">
                <button
                  type="button"
                  title={autre.laboratoire}
                  onClick={() => onChoisir(autre.id)}
                  className="flex min-h-10 max-w-full items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-start text-sm font-medium hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                >
                  {autre.algerien && <DrapeauAlgerie className="h-2.5 w-auto shrink-0 rounded-[2px]" />}
                  <bdi className="break-words">{autre.nom}</bdi>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs leading-relaxed text-muted-foreground">{t("visuel.medicaments.note")}</p>
    </div>
  );
};

/** « Cherche ton médicament » : dosage, laboratoire, statut, remboursement, et autres marques comparables. */
const RechercheMedicaments = ({ fichier }: { fichier: Fichier }) => {
  const { t, nombre, date } = useTextes();
  const { data: lignes, isError } = useLignesFiche(fichier);
  const medicaments = useMemo(() => medicamentsDesLignes(lignes ?? []), [lignes]);
  const bilan = useMemo(() => bilanMedicaments(medicaments), [medicaments]);
  const [terme, setTerme] = useState("");
  const [montres, setMontres] = useState(PAS);
  const [choisi, setChoisi] = useState<string | null>(null);
  const termeDiffere = useDeferredValue(terme.trim());
  const { trouves, approche } = useMemo(() => chercher(medicaments, termeDiffere), [medicaments, termeDiffere]);
  const medicament = medicaments.find(({ id }) => id === choisi) ?? null;
  const autres = useMemo(() => (medicament ? autresMarques(medicaments, medicament) : []), [medicaments, medicament]);
  const pret = medicaments.length > 0;

  const changer = (valeur: string) => {
    setTerme(valeur);
    setMontres(PAS);
  };

  const chiffres = [
    { cle: "enregistres", valeur: nombre(bilan.enregistres) },
    { cle: "partAlgerie", valeur: `${nombre(bilan.partAlgerie)} %` },
    { cle: "remboursables", valeur: nombre(bilan.remboursables) },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold md:text-2xl">{t("visuel.medicaments.titre")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("visuel.medicaments.aide")}</p>
      </div>
      <ChampRechercheFiche valeur={terme} onChange={changer} indication={t("visuel.medicaments.chercher")} libelle={t("visuel.medicaments.chercherLabel")} attente={Boolean(terme) && !pret && !isError} />

      {isError ? (
        <EtatErreur message={t("visuel.erreur")} />
      ) : !termeDiffere || !pret ? (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">{t("visuel.medicaments.exemples")}</span>
            {EXEMPLES.map((exemple) => (
              <button
                key={exemple}
                type="button"
                onClick={() => changer(exemple)}
                className="h-10 rounded-full border border-border bg-card px-4 font-medium transition-colors hover:border-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                <bdi>{exemple}</bdi>
              </button>
            ))}
          </div>
          {/* Les chiffres gardent leur place pendant le chargement : rien ne saute. */}
          <dl className={cn("grid grid-cols-3 gap-2 border-t border-border/70 pt-4 md:gap-6", !pret && "invisible")}>
            {chiffres.map(({ cle, valeur }) => (
              <div key={cle} className="flex flex-col-reverse justify-end">
                <dt className="text-xs leading-snug text-muted-foreground sm:text-sm">{t(`visuel.medicaments.${cle}`)}</dt>
                <dd className="text-2xl font-extrabold tabular-nums text-emerald-700 md:text-3xl dark:text-emerald-400">{valeur}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <>
          <p role="status" className={cn("text-sm", approche ? "rounded-xl bg-amber-50 p-3 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200" : "text-muted-foreground")}>
            {trouves.length === 0 ? t("visuel.medicaments.aucun") : approche ? t("visuel.medicaments.approche") : t("visuel.medicaments.resultats", { count: trouves.length, nombre: nombre(trouves.length) })}
          </p>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trouves.slice(0, montres).map((element) => (
              <li key={element.id} className="min-w-0">
                <CarteMedicament medicament={element} onOuvrir={() => setChoisi(element.id)} />
              </li>
            ))}
          </ul>
          {trouves.length > montres && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setMontres((total) => total + PAS)}>
                {t("visuel.medicaments.plus")}
              </Button>
            </div>
          )}
        </>
      )}

      <p className="text-xs leading-relaxed text-muted-foreground">
        {bilan.derniereDecision && `${t("visuel.medicaments.liste", { date: date(bilan.derniereDecision, { month: "long", year: "numeric" }) })} `}
        {t("visuel.medicaments.note")}
      </p>

      <Fenetre ouverte={medicament !== null} onFermer={() => setChoisi(null)} titre={<bdi>{medicament?.nom}</bdi>}>
        {medicament && <DetailMedicament medicament={medicament} autres={autres} onChoisir={setChoisi} />}
      </Fenetre>
    </div>
  );
};

export default RechercheMedicaments;

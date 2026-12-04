import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ban, FileDown, Flag, Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AvatarMembre } from "@/components/AvatarMembre";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLangue } from "@/hooks/use-langue";
import {
  ajouterRepere,
  bilanMembres,
  grilleHeures,
  intensite,
  jourAlger,
  libellePeriode,
  messageErreurAnalytics,
  LIMITE_JOUR,
  LONGUEUR_MAX_REPERE,
  MigrationAvanceeAbsente,
  supprimerRepere,
  telechargerCsv,
  versCsv,
  type CaseHeure,
  type CompteDuJour,
  type DonneeTop,
  type RechercheSansResultat,
  type Repere,
  type SemaineMembres,
  type Tendance,
} from "@/lib/analytics";
import { bloquerMembre } from "@/lib/admin";
import { formaterNombre, localeNombres } from "@/lib/fichiers";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";


export const Carte = ({ titre, aide, actions, children, className }: { titre: string; aide?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={cn("min-w-0 rounded-2xl border border-gray-200 bg-white p-4 sm:p-5 dark:border-white/10 dark:bg-gray-950", className)}>
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-base font-semibold">{titre}</h2>
        {aide && <p className="mt-1 text-sm text-muted-foreground">{aide}</p>}
      </div>
      {actions}
    </div>
    {children}
  </section>
);

export const Vide = ({ texte }: { texte?: string }) => {
  const { t } = useTranslation();
  return <p className="py-6 text-center text-sm text-muted-foreground">{texte ?? t("analytics.vide")}</p>;
};


/** Erreur d'une section : message discret, la page reste utilisable. */
export const ErreurSection = ({ erreur }: { erreur: unknown }) => {
  const { t } = useTranslation();
  return <p className={cn("text-sm", erreur instanceof MigrationAvanceeAbsente ? "text-amber-700 dark:text-amber-400" : "text-red-600")}>{messageErreurAnalytics(erreur, t)}</p>;
};

/** Bouton « CSV » : le fichier est fabriqué dans le navigateur, rien n'est envoyé. */
export const BoutonCsv = ({ nom, entetes, lignes, desactive }: { nom: string; entetes: string[]; lignes: () => unknown[][]; desactive?: boolean }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      disabled={desactive}
      onClick={() => telechargerCsv(`data-dz-${nom}-${jourAlger(new Date())}.csv`, versCsv(entetes, lignes()))}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-gray-50 hover:text-foreground disabled:opacity-40 dark:border-white/10 dark:hover:bg-white/5"
    >
      <FileDown className="h-3.5 w-3.5" aria-hidden />
      {t("analytics.csv")}
    </button>
  );
};

const LienDonnee = ({ donnee }: { donnee: { slug: string; titre: Record<string, string> | null } }) => {
  const langue = useLangue();
  return (
    <Link to={routes.donnee(donnee.slug)} className="block truncate hover:underline">
      {texteTraduit(donnee.titre, langue) || donnee.slug}
    </Link>
  );
};

/** Trois listes côte à côte : en hausse, vues sans téléchargement, sans aucune activité. */
export const CarteDonneesAnalyse = ({
  tendances,
  comparable,
  interet,
  dormantes,
  totalCatalogue,
  chargement,
  erreur,
}: {
  tendances: Tendance[] | undefined;
  comparable: boolean;
  interet: (DonneeTop & { taux: number })[] | undefined;
  dormantes: { slug: string; titre: Record<string, string> | null }[] | undefined;
  totalCatalogue: number;
  chargement: boolean;
  erreur: unknown;
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const nombre = (n: number) => formaterNombre(n, langue);
  const titre = (d: { slug: string; titre: Record<string, string> | null }) => texteTraduit(d.titre, langue) || d.slug;
  const colonne = (entete: string, aide: string, contenu: React.ReactNode, actions?: React.ReactNode) => (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">{entete}</h3>
        {actions}
      </div>
      <p className="mb-3 text-xs text-muted-foreground">{aide}</p>
      {contenu}
    </div>
  );
  if (erreur) {
    return (
      <Carte titre={t("analytics.analyseDonnees")}>
        <ErreurSection erreur={erreur} />
      </Carte>
    );
  }
  return (
    <Carte titre={t("analytics.analyseDonnees")}>
      {chargement ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          {colonne(
            t("analytics.enHausse"),
            t("analytics.enHausseAide"),
            !comparable ? (
              <Vide texte={t("analytics.pasAssezHistorique")} />
            ) : !tendances?.length ? (
              <Vide />
            ) : (
              <ul className="grid gap-2 text-sm">
                {tendances.map((d) => (
                  <li key={d.slug} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 flex-1">
                      <LienDonnee donnee={d} />
                    </span>
                    <span className="shrink-0 tabular-nums font-semibold text-emerald-600 dark:text-emerald-400" title={t("analytics.avantApres", { avant: nombre(d.avant), apres: nombre(d.telechargements) })}>
                      {d.evolution === null ? t("analytics.nouveau") : `+${nombre(d.evolution)} %`}
                    </span>
                  </li>
                ))}
              </ul>
            ),
          )}
          {colonne(
            t("analytics.interetSansTelechargement"),
            t("analytics.interetAide"),
            !interet?.length ? (
              <Vide />
            ) : (
              <ul className="grid gap-2 text-sm">
                {interet.map((d) => (
                  <li key={d.slug} className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 flex-1">
                      <LienDonnee donnee={d} />
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      {t("analytics.vuesTaux", { vues: nombre(d.vues), taux: d.taux })}
                    </span>
                  </li>
                ))}
              </ul>
            ),
          )}
          {colonne(
            t("analytics.dormantes", { nombre: nombre(dormantes?.length ?? 0), total: nombre(totalCatalogue) }),
            t("analytics.dormantesAide"),
            !dormantes?.length ? (
              <Vide />
            ) : (
              <ul className="grid max-h-56 gap-1.5 overflow-y-auto pe-1 text-sm">
                {dormantes.map((d) => (
                  <li key={d.slug} className="min-w-0 text-muted-foreground">
                    <LienDonnee donnee={d} />
                  </li>
                ))}
              </ul>
            ),
            <BoutonCsv
              nom="donnees-dormantes"
              desactive={!dormantes?.length}
              entetes={["slug", "titre"]}
              lignes={() => (dormantes ?? []).map((d) => [d.slug, titre(d)])}
            />,
          )}
        </div>
      )}
    </Carte>
  );
};

const TEINTES = ["bg-gray-100 dark:bg-white/5", "bg-emerald-100 dark:bg-emerald-950", "bg-emerald-300 dark:bg-emerald-800", "bg-emerald-500 dark:bg-emerald-600", "bg-emerald-700 dark:bg-emerald-400"];

/** Carte de chaleur : jours de la semaine × heures (heure d'Alger). */
export const CarteHeures = ({ cases, chargement, erreur }: { cases: CaseHeure[] | undefined; chargement: boolean; erreur: unknown }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const locale = localeNombres(langue);
  const { grille, maximum } = grilleHeures(cases ?? []);
  // 2 novembre 2026 = un lundi : sert à nommer les jours dans la langue affichée.
  const jours = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 10, 2 + i))));
  const nombre = (n: number) => formaterNombre(n, langue);
  return (
    <Carte
      titre={t("analytics.heures")}
      aide={t("analytics.heuresAide")}
      actions={
        <BoutonCsv
          nom="activite-heures"
          desactive={!cases?.length}
          entetes={["jour_iso", "heure", "vues", "telechargements"]}
          lignes={() => (cases ?? []).slice().sort((a, b) => a.jour - b.jour || a.heure - b.heure).map((c) => [c.jour, c.heure, c.vues, c.telechargements])}
        />
      }
    >
      {erreur ? (
        <ErreurSection erreur={erreur} />
      ) : chargement ? (
        <Skeleton className="h-48 w-full" />
      ) : maximum === 0 ? (
        <Vide />
      ) : (
        <div className="overflow-x-auto" dir="ltr">
          <div className="grid min-w-[420px] gap-[3px]" style={{ gridTemplateColumns: "2.5rem repeat(24, minmax(0, 1fr))" }}>
            <span />
            {Array.from({ length: 24 }, (_, h) => (
              <span key={h} className="text-center text-[10px] tabular-nums text-muted-foreground">
                {h % 3 === 0 ? h : ""}
              </span>
            ))}
            {grille.map((ligne, j) => (
              <div key={j} className="contents">
                <span className="truncate pe-1 text-xs text-muted-foreground" dir="auto">
                  {jours[j]}
                </span>
                {ligne.map((valeur, h) => (
                  <span
                    key={h}
                    className={cn("aspect-square rounded-[3px]", TEINTES[intensite(valeur, maximum)])}
                    title={t("analytics.caseHeure", { jour: jours[j], heure: h, nombre: nombre(valeur) })}
                  />
                ))}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-end gap-1 text-[10px] text-muted-foreground">
            {t("analytics.moins")}
            {TEINTES.map((teinte) => (
              <span key={teinte} className={cn("h-3 w-3 rounded-[3px]", teinte)} />
            ))}
            {t("analytics.plus")}
          </div>
        </div>
      )}
    </Carte>
  );
};

/** Membres par semaine : inscrits, membres qui téléchargent, membres qui reviennent. */
export const CarteMembres = ({ semaines, chargement, erreur }: { semaines: SemaineMembres[] | undefined; chargement: boolean; erreur: unknown }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const locale = localeNombres(langue);
  const nombre = (n: number) => formaterNombre(n, langue);
  const bilan = bilanMembres(semaines ?? []);
  const points = (semaines ?? []).map((s) => ({ ...s, libelle: libellePeriode(s.semaine, "week", locale) }));
  return (
    <Carte
      titre={t("analytics.membres")}
      aide={t("analytics.membresAide")}
      actions={
        <BoutonCsv
          nom="membres-par-semaine"
          desactive={!semaines?.length}
          entetes={["semaine", "inscrits", "inscrits_qui_ont_telecharge", "membres_actifs", "membres_revenants"]}
          lignes={() => (semaines ?? []).map((s) => [jourAlger(new Date(s.semaine)), s.inscrits, s.inscrits_actifs, s.actifs, s.revenants])}
        />
      }
    >
      {erreur ? (
        <ErreurSection erreur={erreur} />
      ) : chargement ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <dl className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[
              { libelle: t("analytics.nouveauxInscrits"), valeur: nombre(bilan.inscrits) },
              { libelle: t("analytics.inscritsActifs"), valeur: nombre(bilan.inscritsActifs) },
              { libelle: t("analytics.activation"), valeur: `${bilan.activation} %` },
            ].map((bloc) => (
              <div key={bloc.libelle} className="rounded-xl bg-gray-50 p-3 dark:bg-white/5">
                <dt className="text-xs text-muted-foreground">{bloc.libelle}</dt>
                <dd className="text-xl font-bold tabular-nums">{bloc.valeur}</dd>
              </div>
            ))}
          </dl>
          <div className="h-56 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={points} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-gray-200 dark:text-white/10" vertical={false} />
                <XAxis dataKey="libelle" tick={{ fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={12} reversed={langue === "ar"} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} tickLine={false} axisLine={false} width={40} orientation={langue === "ar" ? "right" : "left"} />
                <Tooltip
                  formatter={(valeur: number, nom: string) => [nombre(valeur), nom]}
                  contentStyle={{ borderRadius: 12, fontSize: 13, background: "hsl(var(--popover))", color: "hsl(var(--popover-foreground))", border: "1px solid hsl(var(--border))" }}
                  cursor={{ fill: "currentColor", opacity: 0.05 }}
                />
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Bar dataKey="inscrits" name={t("analytics.inscrits")} fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="actifs" name={t("analytics.actifs")} fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="revenants" name={t("analytics.revenants")} fill="#2f80ed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Carte>
  );
};

/** Comptes qui approchent la limite de 50 téléchargements aujourd'hui, avec blocage. */
export const CarteSurveillance = ({ comptes, chargement, erreur }: { comptes: CompteDuJour[] | undefined; chargement: boolean; erreur: unknown }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const nombre = (n: number) => formaterNombre(n, langue);
  const heures = new Intl.DateTimeFormat(localeNombres(langue), { timeStyle: "short", timeZone: "Africa/Algiers" });
  const [cible, setCible] = useState<CompteDuJour | null>(null);
  const [motif, setMotif] = useState("");
  const nom = (c: CompteDuJour) => c.nom_affiche || (c.pseudo ? `@${c.pseudo}` : t("analytics.compteSupprime"));
  const blocage = useMutation({
    mutationFn: (c: CompteDuJour) => bloquerMembre(c.utilisateur_id, !c.bloque, motif),
    onSuccess: (_, c) => {
      toast.success(t(c.bloque ? "analytics.debloque" : "analytics.bloque", { nom: nom(c) }));
      void client.invalidateQueries({ queryKey: ["admin"] });
    },
    onError: () => toast.error(t("analytics.erreurBlocage")),
    onSettled: () => {
      setCible(null);
      setMotif("");
    },
  });
  return (
    <Carte titre={t("analytics.surveillance")} aide={t("analytics.surveillanceAide", { limite: LIMITE_JOUR })}>
      {erreur ? (
        <ErreurSection erreur={erreur} />
      ) : chargement ? (
        <Skeleton className="h-24 w-full" />
      ) : !comptes?.length ? (
        <p className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden />
          {t("analytics.rienASurveiller")}
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 dark:divide-white/10">
          {comptes.map((c) => (
            <li key={c.utilisateur_id} className="flex flex-wrap items-center gap-3 py-2.5">
              <AvatarMembre profil={{ pseudo: c.pseudo ?? "?", nom_affiche: c.nom_affiche, avatar_url: c.avatar_url }} className="h-8 w-8" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {c.pseudo ? (
                    <Link to={routes.membre(c.pseudo)} className="hover:underline">
                      {nom(c)}
                    </Link>
                  ) : (
                    nom(c)
                  )}
                  {c.bloque && <span className="ms-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">{t("admin.bloque")}</span>}
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-gray-100 dark:bg-white/10">
                    <div className={cn("h-full rounded-full", c.telechargements >= LIMITE_JOUR ? "bg-red-500" : "bg-amber-500")} style={{ width: `${Math.min(100, (c.telechargements / LIMITE_JOUR) * 100)}%` }} />
                  </div>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {t("analytics.compteJour", { nombre: nombre(c.telechargements), limite: LIMITE_JOUR, donnees: nombre(c.donnees), heure: heures.format(new Date(c.dernier)) })}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCible(c)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium",
                  c.bloque ? "border border-gray-200 hover:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5" : "bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950 dark:text-red-300",
                )}
              >
                <Ban className="h-3.5 w-3.5" aria-hidden />
                {t(c.bloque ? "admin.confirmerDeblocage" : "admin.confirmerBlocage")}
              </button>
            </li>
          ))}
        </ul>
      )}
      <AlertDialog open={cible !== null} onOpenChange={(ouvert) => !ouvert && !blocage.isPending && setCible(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{cible && t(cible.bloque ? "admin.debloquerTitre" : "admin.bloquerTitre", { nom: nom(cible) })}</AlertDialogTitle>
            <AlertDialogDescription>{cible && t(cible.bloque ? "admin.debloquerTexte" : "admin.bloquerTexte", { nom: nom(cible) })}</AlertDialogDescription>
          </AlertDialogHeader>
          {cible && !cible.bloque && (
            <label className="grid gap-1.5 text-sm font-medium">
              {t("admin.motif")}
              <Textarea value={motif} onChange={(e) => setMotif(e.target.value.slice(0, 300))} placeholder={t("admin.motifExemple")} rows={2} className="text-base sm:text-sm" />
            </label>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={blocage.isPending}>{t("propositions.detail.annuler")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                if (cible) blocage.mutate(cible);
              }}
              disabled={blocage.isPending}
              className={cible?.bloque ? "bg-emerald-700 text-white hover:bg-emerald-800" : "bg-red-600 text-white hover:bg-red-700"}
            >
              {blocage.isPending && <Loader2 className="me-2 h-4 w-4 animate-spin" aria-hidden />}
              {t(cible?.bloque ? "admin.confirmerDeblocage" : "admin.confirmerBlocage")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Carte>
  );
};

/** Termes cherchés sans aucun résultat : des données à ajouter, ou des mots-clés à compléter. */
export const CarteRecherches = ({ recherches, chargement, erreur }: { recherches: RechercheSansResultat[] | undefined; chargement: boolean; erreur: unknown }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const nombre = (n: number) => formaterNombre(n, langue);
  const dates = new Intl.DateTimeFormat(localeNombres(langue), { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <Carte
      titre={t("analytics.recherches")}
      aide={t("analytics.recherchesAide")}
      actions={
        <BoutonCsv
          nom="recherches-sans-resultat"
          desactive={!recherches?.length}
          entetes={["terme", "recherches", "jours", "derniere"]}
          lignes={() => (recherches ?? []).map((r) => [r.terme, r.nombre, r.jours, r.dernier])}
        />
      }
    >
      {erreur ? (
        <ErreurSection erreur={erreur} />
      ) : chargement ? (
        <Skeleton className="h-40 w-full" />
      ) : !recherches?.length ? (
        <Vide texte={t("analytics.aucuneRecherche")} />
      ) : (
        <ul className="flex flex-wrap gap-2">
          {recherches.map((r) => (
            <li
              key={r.terme}
              className="inline-flex items-center gap-2 rounded-full border border-gray-200 px-3 py-1 text-sm dark:border-white/10"
              title={t("analytics.rechercheDetail", { jours: nombre(r.jours), date: dates.format(new Date(`${r.dernier}T00:00:00Z`)) })}
            >
              <span dir="auto">{r.terme}</span>
              <span className="rounded-full bg-gray-100 px-1.5 text-xs font-semibold tabular-nums text-muted-foreground dark:bg-white/10">{nombre(r.nombre)}</span>
            </li>
          ))}
        </ul>
      )}
    </Carte>
  );
};

/** Liste et ajout des repères (posts, articles…) affichés sur la courbe. */
export const GestionReperes = ({ reperes, erreur }: { reperes: Repere[] | undefined; erreur: unknown }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const client = useQueryClient();
  const [jour, setJour] = useState(() => jourAlger(new Date()));
  const [libelle, setLibelle] = useState("");
  const dates = new Intl.DateTimeFormat(localeNombres(langue), { day: "numeric", month: "short", timeZone: "UTC" });
  const rafraichir = () => client.invalidateQueries({ queryKey: ["admin", "analytics"] });
  const ajout = useMutation({
    mutationFn: () => ajouterRepere(jour, libelle),
    onSuccess: () => {
      setLibelle("");
      void rafraichir();
    },
    onError: () => toast.error(t("analytics.erreurRepere")),
  });
  const suppression = useMutation({ mutationFn: supprimerRepere, onSuccess: () => void rafraichir(), onError: () => toast.error(t("analytics.erreurRepere")) });
  if (erreur) return <div className="mt-3"><ErreurSection erreur={erreur} /></div>;
  return (
    <div className="mt-4 border-t border-gray-100 pt-4 dark:border-white/10">
      <h3 className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
        <Flag className="h-4 w-4 text-amber-500" aria-hidden />
        {t("analytics.reperes")}
      </h3>
      {!!reperes?.length && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {reperes.map((r) => (
            <li key={r.id} className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 py-1 pe-1 ps-3 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              <span className="tabular-nums">{dates.format(new Date(`${r.jour}T00:00:00Z`))}</span>·<span dir="auto">{r.libelle}</span>
              <button
                type="button"
                onClick={() => suppression.mutate(r.id)}
                aria-label={t("analytics.supprimerRepere", { libelle: r.libelle })}
                className="rounded-full p-1 hover:bg-amber-100 dark:hover:bg-amber-900"
              >
                <Trash2 className="h-3 w-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (libelle.trim() && jour) ajout.mutate();
        }}
      >
        <input
          type="date"
          value={jour}
          max={jourAlger(new Date())}
          onChange={(e) => setJour(e.target.value)}
          aria-label={t("analytics.jourRepere")}
          className="!m-0 h-9 rounded-lg !border !border-gray-200 !bg-transparent px-2 text-base sm:text-sm dark:!border-white/10"
        />
        <input
          type="text"
          value={libelle}
          maxLength={LONGUEUR_MAX_REPERE}
          onChange={(e) => setLibelle(e.target.value)}
          placeholder={t("analytics.exempleRepere")}
          aria-label={t("analytics.libelleRepere")}
          className="!m-0 order-first h-9 min-w-0 basis-full rounded-lg sm:order-none sm:basis-0 sm:flex-1 !border !border-gray-200 !bg-transparent px-3 text-base sm:text-sm dark:!border-white/10"
        />
        <button
          type="submit"
          disabled={!libelle.trim() || ajout.isPending}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-gray-900 px-3 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-40 dark:bg-white dark:text-gray-900"
        >
          {ajout.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
          {t("analytics.ajouterRepere")}
        </button>
      </form>
    </div>
  );
};

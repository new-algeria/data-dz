import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Ban, Download, ExternalLink, Lock, Mail, MessageSquare, Lightbulb, Star, FolderGit2 } from "lucide-react";
import { AvatarMembre } from "@/components/AvatarMembre";
import { LogoFournisseur } from "@/components/auth/LogoFournisseur";
import { LogoEtablissement } from "@/components/etablissements/LogoEtablissement";
import { BadgesMembre } from "@/components/membres/BadgesMembre";
import { RetraitAccueil } from "@/components/admin/RetraitAccueil";
import { PastilleActivite } from "@/components/admin/PastilleActivite";
import { useEcoleMembre } from "@/hooks/use-ecole-membre";
import { aUneEcole } from "@/lib/ecole-membre";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useLangue } from "@/hooks/use-langue";
import { chargerDetailMembre, etatActivite, type MembreEtendu } from "@/lib/admin-membres";
import { LIMITE_JOUR } from "@/lib/analytics";
import { NOMS_FOURNISSEURS } from "@/lib/auth";
import { fournisseurAffiche } from "@/lib/comptes";
import { identiteDomaine, type DomaineEmail } from "@/lib/domaines-email";
import { formaterNombre, localeNombres } from "@/lib/fichiers";
import type { Etablissement } from "@/lib/reutilisations";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";

const Ligne = ({ libelle, children }: { libelle: string; children: ReactNode }) => (
  <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
    <dt className="shrink-0 text-muted-foreground">{libelle}</dt>
    <dd className="min-w-0 text-end">{children}</dd>
  </div>
);

const Bloc = ({ titre, children }: { titre: string; children: ReactNode }) => (
  <section className="rounded-xl border border-gray-200/80 p-4 dark:border-white/10">
    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titre}</h3>
    {children}
  </section>
);

/**
 * Fiche d'un membre dans /admin/users (panneau latéral, rpc admin_membre_detail) : compte (inscription, mode, email,
 * école, dernière connexion), téléchargements (total, aujourd'hui face à la limite, données préférées), contributions,
 * badges, puis les actions (rôle, blocage) fournies par la page. Réservée aux admins et à membres.gerer.
 */
export const FicheMembreAdmin = ({
  membre,
  onFermer,
  etablissements,
  organisme,
  actions,
}: {
  membre: MembreEtendu | null;
  onFermer: () => void;
  etablissements: Etablissement[];
  /** Organisme reconnu d'après l'email, pour son logo. */
  organisme?: DomaineEmail;
  actions?: ReactNode;
}) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const detail = useQuery({
    queryKey: ["admin", "membres", "detail", membre?.id],
    queryFn: () => chargerDetailMembre(membre!.id),
    enabled: Boolean(membre),
  });
  const ecoleDeclaree = useEcoleMembre(membre?.id);
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium" });
  const formatDateHeure = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium", timeStyle: "short" });
  const nombre = (valeur: number) => formaterNombre(valeur, langue);
  const d = detail.data;
  const fournisseur = d ? fournisseurAffiche(d.fournisseurs) : null;
  const ecole = d?.etablissement_id ? etablissements.find((e) => e.id === d.etablissement_id) : undefined;
  const activite = membre
    ? etatActivite({ cree_le: membre.cree_le, derniere_connexion: d?.derniere_connexion ?? membre.derniere_connexion, dernier_telechargement: d?.telechargements.dernier ?? membre.dernier_telechargement })
    : null;

  return (
    <Sheet open={membre !== null} onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <SheetContent side={langue === "ar" ? "left" : "right"} className="w-full overflow-y-auto sm:max-w-md" libelleFermer={t("admin.membres.fiche.fermer")}>
        {membre && (
          <>
            <SheetHeader className="text-start">
              <div className="flex items-center gap-3 pe-6">
                <AvatarMembre profil={membre} className="h-14 w-14 text-base" />
                <div className="min-w-0">
                  <SheetTitle className="truncate text-start" dir="auto">
                    {membre.nom_affiche || membre.pseudo}
                  </SheetTitle>
                  <SheetDescription className="truncate text-start" dir="ltr">
                    @{membre.pseudo}
                  </SheetDescription>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {activite && <PastilleActivite etat={activite} />}
                    <Link to={routes.membre(membre.pseudo)} className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400">
                      {t("admin.membres.fiche.pagePublique")}
                      <ExternalLink className="h-3 w-3" aria-hidden />
                    </Link>
                  </div>
                </div>
              </div>
            </SheetHeader>

            {/* grid-cols-1 : sans elle, un titre de donnée long élargit la colonne au-delà du panneau. */}
            <div className="mt-5 grid grid-cols-1 gap-3">
              {detail.isPending ? (
                <>
                  <Skeleton className="h-40 rounded-xl" />
                  <Skeleton className="h-32 rounded-xl" />
                </>
              ) : detail.isError || !d ? (
                <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{t("admin.membres.fiche.erreur")}</p>
              ) : (
                <>
                  <Bloc titre={t("admin.membres.fiche.compte")}>
                    <dl className="divide-y divide-gray-100 dark:divide-white/5">
                      <Ligne libelle={t("admin.membres.fiche.inscription")}>
                        <time dateTime={membre.cree_le}>{formatDate.format(new Date(membre.cree_le))}</time>
                      </Ligne>
                      <Ligne libelle={t("admin.membres.fiche.mode")}>
                        <span className="inline-flex items-center gap-1.5">
                          {fournisseur ? <LogoFournisseur fournisseur={fournisseur} /> : <Mail className="h-4 w-4" aria-hidden />}
                          {fournisseur ? NOMS_FOURNISSEURS[fournisseur] : t("admin.membres.filtres.modes.email")}
                        </span>
                      </Ligne>
                      <Ligne libelle={t("admin.membres.fiche.email")}>
                        <span className="block break-all" dir="ltr">
                          {d.email ?? "—"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {t(d.email_confirme ? "admin.membres.fiche.emailConfirme" : "admin.membres.fiche.emailNonConfirme")}
                        </span>
                      </Ligne>
                      {membre.domaine && (membre.domaine_genre === "organisme" || membre.domaine_genre === "academique") && (
                        <Ligne libelle={t("admin.membres.fiche.domaine")}>
                          {membre.domaine_nom && (
                            <span className="flex items-center justify-end gap-2">
                              {organisme?.logo_url && <LogoEtablissement etablissement={identiteDomaine(organisme)} taille="xs" />}
                              <span className="min-w-0 [overflow-wrap:anywhere]" dir="auto">{membre.domaine_nom}</span>
                            </span>
                          )}
                          <span className={membre.domaine_nom ? "break-all text-xs text-muted-foreground" : "break-all"} dir="ltr">
                            {membre.domaine}
                          </span>
                        </Ligne>
                      )}
                      <Ligne libelle={t("admin.membres.fiche.ecole")}>
                        {ecole ? (
                          <span className="inline-flex items-center gap-2">
                            <LogoEtablissement etablissement={ecole} taille="xs" />
                            {ecole.sigle || ecole.nom}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">{t("admin.membres.fiche.aucuneEcole")}</span>
                        )}
                      </Ligne>
                      {aUneEcole(ecoleDeclaree.data) && (
                        <Ligne libelle={t("admin.membres.fiche.ecoleDeclaree")}>
                          {(() => {
                            const e = ecoleDeclaree.data.etablissement_id ? etablissements.find((x) => x.id === ecoleDeclaree.data!.etablissement_id) : undefined;
                            return (
                              <span className="inline-flex items-center gap-2">
                                {e && <LogoEtablissement etablissement={e} taille="xs" />}
                                <span className="min-w-0 [overflow-wrap:anywhere]" dir="auto">{e ? e.sigle || e.nom : ecoleDeclaree.data.etablissement_autre}</span>
                                {!ecoleDeclaree.data.publique && <Lock className="h-3 w-3 shrink-0 text-muted-foreground" aria-label={t("ecoleMembre.privee")} />}
                              </span>
                            );
                          })()}
                        </Ligne>
                      )}
                      <Ligne libelle={t("admin.membres.fiche.derniereConnexion")}>
                        {d.derniere_connexion ? formatDateHeure.format(new Date(d.derniere_connexion)) : t("admin.membres.jamaisConnecte")}
                      </Ligne>
                    </dl>
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Lock className="h-3 w-3 shrink-0" aria-hidden />
                      {t("admin.membres.fiche.confidentiel")}
                    </p>
                  </Bloc>

                  <Bloc titre={t("admin.membres.fiche.telechargements")}>
                    <div className="grid grid-cols-3 gap-2 text-center">
                      {[
                        { cle: "total", valeur: nombre(d.telechargements.total) },
                        { cle: "jour", valeur: nombre(d.telechargements.jour), suite: t("admin.membres.fiche.limite", { limite: LIMITE_JOUR }) },
                        { cle: "trenteJours", valeur: nombre(d.telechargements.trente_jours) },
                      ].map(({ cle, valeur, suite }) => (
                        <div key={cle} className="rounded-lg bg-muted/60 px-2 py-2">
                          <p className="text-xl font-bold tabular-nums">
                            {valeur}
                            {suite && <span className="ms-1 text-xs font-normal text-muted-foreground">{suite}</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{t(`admin.membres.fiche.${cle}`)}</p>
                        </div>
                      ))}
                    </div>
                    {d.telechargements.total === 0 ? (
                      <p className="mt-3 text-sm text-muted-foreground">{t("admin.membres.fiche.aucunTelechargement")}</p>
                    ) : (
                      <>
                        {d.telechargements.dernier && (
                          <p className="mt-3 text-xs text-muted-foreground">
                            {t("admin.membres.fiche.dernier")} : {formatDateHeure.format(new Date(d.telechargements.dernier))}
                          </p>
                        )}
                        <p className="mt-3 text-xs font-semibold text-muted-foreground">{t("admin.membres.fiche.donneesPreferees")}</p>
                        <ul className="mt-1.5 grid grid-cols-1 gap-1">
                          {d.telechargements.donnees.map((donnee) => (
                            <li key={donnee.slug} className="flex items-center justify-between gap-3 text-sm">
                              <Link to={routes.donnee(donnee.slug)} className="min-w-0 truncate hover:underline" dir="auto">
                                {texteTraduit(donnee.titre, langue) || donnee.slug}
                              </Link>
                              <span className="inline-flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground">
                                <Download className="h-3 w-3" aria-hidden />
                                {nombre(donnee.nombre)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                  </Bloc>

                  <Bloc titre={t("admin.membres.fiche.contributions")}>
                    <ul className="grid grid-cols-2 gap-2">
                      {[
                        { cle: "propositions", Icone: Lightbulb, valeur: d.contributions.propositions, publiees: d.contributions.propositions_publiees },
                        { cle: "projets", Icone: FolderGit2, valeur: d.contributions.projets, publiees: d.contributions.projets_publies },
                        { cle: "commentaires", Icone: MessageSquare, valeur: d.contributions.commentaires },
                        { cle: "favoris", Icone: Star, valeur: d.contributions.favoris },
                      ].map(({ cle, Icone, valeur, publiees }) => (
                        <li key={cle} className="flex items-center gap-2.5 rounded-lg bg-muted/60 px-3 py-2">
                          <Icone className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                          <span className="min-w-0">
                            <span className="block text-sm font-semibold tabular-nums">
                              {nombre(valeur)} <span className="font-normal text-muted-foreground">{t(`admin.membres.fiche.${cle}`, { count: valeur })}</span>
                            </span>
                            {publiees !== undefined && valeur > 0 && (
                              <span className="block text-xs text-muted-foreground">{t("admin.membres.fiche.dontPubliees", { count: publiees, nombre: nombre(publiees) })}</span>
                            )}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Bloc>

                  <BadgesMembre membre={membre} className="rounded-xl border border-gray-200/80 p-4 dark:border-white/10" />

                  {membre.avatar_url && <RetraitAccueil idMembre={membre.id} />}

                  {(actions || d.blocage) && (
                    <Bloc titre={t("admin.membres.fiche.actions")}>
                      {d.blocage && (
                        <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">
                          <span className="flex items-center gap-1.5 font-semibold">
                            <Ban className="h-4 w-4" aria-hidden />
                            {d.blocage.bloque_par
                              ? t("admin.membres.fiche.bloquePar", { date: formatDate.format(new Date(d.blocage.bloque_le)), pseudo: d.blocage.bloque_par })
                              : t("admin.membres.fiche.bloqueLe", { date: formatDate.format(new Date(d.blocage.bloque_le)) })}
                          </span>
                          {d.blocage.motif && <span className="mt-1 block [overflow-wrap:anywhere]">« {d.blocage.motif} »</span>}
                        </p>
                      )}
                      {actions}
                    </Bloc>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};

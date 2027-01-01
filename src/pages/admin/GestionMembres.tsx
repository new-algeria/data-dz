import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ArrowUpDown, Ban, CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, KeyRound, Loader2, Lock, Search, ShieldCheck, UsersRound, X } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { AvatarMembre } from "@/components/AvatarMembre";
import { IndicesCompte } from "@/components/admin/IndicesCompte";
import { BandeauDomaines } from "@/components/admin/BandeauDomaines";
import { BandeauOrganismes } from "@/components/admin/BandeauOrganismes";
import { BandeauEcoles } from "@/components/admin/BandeauEcoles";
import { FicheMembreAdmin } from "@/components/admin/FicheMembreAdmin";
import { PastilleActivite } from "@/components/admin/PastilleActivite";
import { EtatErreur } from "@/components/EtatErreur";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
import { useAuth } from "@/contexte/ContexteAuth";
import { useLangue } from "@/hooks/use-langue";
import { usePermissions, useRoles } from "@/hooks/use-roles";
import { useValeurDifferee } from "@/hooks/use-valeur-differee";
import {
  blocageDisponible,
  bloquerMembre,
  bornesInscription,
  changerRole,
  compterMembres,
  MEMBRES_PAR_PAGE,
  PERIODES_INSCRIPTION,
  type MembreAdmin,
  type PeriodeInscription,
  type StatutMembres,
} from "@/lib/admin";
import {
  ACTIVITES_FILTRE,
  chargerMembresAvances,
  etatActivite,
  FOURNISSEURS_FILTRE,
  SANS_ECOLE,
  PARAMETRE_ECOLE,
  TOUTES_ECOLES,
  triSuivant,
  type ActiviteFiltre,
  type FournisseurFiltre,
  type MembreEtendu,
  type TriMembres,
} from "@/lib/admin-membres";
import { chargerComptesMembres, type CompteMembre, type GenreDomaine } from "@/lib/comptes";
import { chargerDomainesEmail, GENRES_FILTRE } from "@/lib/domaines-email";
import { useEtablissements } from "@/hooks/use-reutilisations";
import { cleErreur } from "@/lib/erreurs";
import { formaterNombre, localeNombres } from "@/lib/fichiers";
import { CLASSES_COULEUR, codeRole, descriptionRole, nomRole, trouverRole, type Role } from "@/lib/roles";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const TOUS = "tous";

/** En haut de la page : nombre de membres en grand, puis les nouveaux inscrits du jour, de la semaine et du mois. */
const CompteurMembres = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data, isError } = useQuery({
    queryKey: ["admin", "membres", "compteurs"],
    queryFn: () => compterMembres(),
    refetchInterval: 60_000,
  });
  if (isError) return null;
  const nombre = (valeur: number) => formaterNombre(valeur, langue);
  const tuiles = [
    { cle: "aujourdhui", valeur: data?.jour },
    { cle: "semaine", valeur: data?.semaine },
    { cle: "mois", valeur: data?.mois },
  ];
  return (
    <section
      aria-label={t("admin.compteurs.titre")}
      className="mb-6 flex flex-col gap-4 rounded-2xl border bg-white p-5 dark:bg-gray-900 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div className="flex items-center gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
          <UsersRound className="h-6 w-6" aria-hidden />
        </span>
        <div>
          {data ? (
            <p className="text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl">{nombre(data.total)}</p>
          ) : (
            <Skeleton className="h-10 w-28 sm:h-12" />
          )}
          <p className="mt-1 text-sm text-muted-foreground">{t("admin.compteurs.membresInscrits", { count: data?.total ?? 0 })}</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {tuiles.map(({ cle, valeur }) => (
          <div key={cle} className="min-w-0 rounded-xl bg-muted/60 px-3 py-2.5 text-center sm:min-w-[7.5rem] sm:px-4">
            {valeur === undefined ? (
              <Skeleton className="mx-auto h-7 w-10" />
            ) : (
              <p className={cn("text-2xl font-bold tabular-nums", valeur > 0 && "text-emerald-700 dark:text-emerald-400")}>
                {valeur > 0 ? `+${nombre(valeur)}` : nombre(valeur)}
              </p>
            )}
            <p className="truncate text-xs text-muted-foreground">{t(`admin.compteurs.${cle}`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

interface ChangementRole {
  membre: MembreAdmin;
  nouveau: string;
}

const LONGUEUR_MAX_MOTIF = 300;

/**
 * /admin/users : liste des membres et changement de rôle (sauf pour les administrateurs).
 * Rôles système et personnalisés (table `roles`) ; un gestionnaire non admin ne donne que des rôles sans permission.
 * Filtres par date d'inscription et statut ; blocage des téléchargements (rpc bloquer_membre, migration 20261202000041).
 */
const GestionMembres = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const clientRequetes = useQueryClient();
  const { admin } = usePermissions();
  const { utilisateur } = useAuth();
  const { data: roles = [] } = useRoles();
  const [parametres] = useSearchParams();
  // ?q= : recherche initiale (lien « Voir dans les membres » de /admin/activity).
  const [saisie, setSaisie] = useState(() => parametres.get("q") ?? "");
  const terme = useValeurDifferee(saisie.trim(), 300);
  const [filtreRole, setFiltreRole] = useState<string>(TOUS);
  const [page, setPage] = useState(0);
  const [changement, setChangement] = useState<ChangementRole | null>(null);
  const [enCours, setEnCours] = useState<string | null>(null);
  const [periode, setPeriode] = useState<PeriodeInscription>("tout");
  const [du, setDu] = useState("");
  const [au, setAu] = useState("");
  const [statut, setStatut] = useState<StatutMembres>("tous");
  const [blocage, setBlocage] = useState<MembreAdmin | null>(null);
  const [motif, setMotif] = useState("");
  const [fournisseur, setFournisseur] = useState<string>(TOUS);
  // ?school=<id> : filtre école préchoisi (lien « Voir les membres » de /admin/schools).
  const [ecole, setEcole] = useState<string>(() => parametres.get(PARAMETRE_ECOLE) || TOUS);
  const [activite, setActivite] = useState<string>(TOUS);
  // Type d'email et domaine : l'un ou l'autre (un domaine a déjà son type).
  const [genreEmail, setGenreEmail] = useState<string>(TOUS);
  const [domaine, setDomaine] = useState<string | null>(null);
  const [tri, setTri] = useState<{ tri: TriMembres; croissant: boolean }>({ tri: "inscription", croissant: false });
  const [fiche, setFiche] = useState<MembreEtendu | null>(null);
  // Bornes recalculées seulement quand le filtre change (pas à chaque rendu : « maintenant » bougerait la clé de cache).
  const { depuis, avant } = useMemo(() => bornesInscription(periode, du, au), [periode, du, au]);

  useEffect(() => setPage(0), [terme, filtreRole, depuis, avant, statut, fournisseur, ecole, activite, genreEmail, domaine, tri]);

  const requete = useQuery({
    queryKey: ["admin", "membres", terme, filtreRole, page, statut, depuis, avant, fournisseur, ecole, activite, genreEmail, domaine, tri.tri, tri.croissant],
    queryFn: () =>
      chargerMembresAvances({
        terme,
        role: filtreRole === TOUS ? null : filtreRole,
        page,
        statut,
        depuis,
        avant,
        fournisseur: fournisseur === TOUS ? null : (fournisseur as FournisseurFiltre),
        ecole: ecole === TOUS ? null : ecole,
        activite: activite === TOUS ? null : (activite as ActiviteFiltre),
        genreEmail: genreEmail === TOUS ? null : (genreEmail as GenreDomaine),
        domaine,
        tri: tri.tri,
        croissant: tri.croissant,
      }),
    placeholderData: keepPreviousData,
  });
  // Filtres avancés, tri, colonnes et fiche : seulement avec la migration 20261225000064 (rpc admin_membres).
  const avance = requete.data?.avance ?? false;
  // Sans elle, email et mode d'inscription viennent de la rpc comptes_membres (migration 20261224000063).
  const ids = avance ? [] : (requete.data?.membres ?? []).map((m) => m.id);
  const comptes = useQuery({
    queryKey: ["admin", "membres", "comptes", ids],
    queryFn: () => chargerComptesMembres(ids),
    enabled: ids.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  const etablissements = useEtablissements(true);
  // Domaines à découvrir (migration 20270122000092) : null sans elle, bandeau et filtre masqués.
  const { data: domaines } = useQuery({
    queryKey: ["admin", "membres", "domaines"],
    queryFn: chargerDomainesEmail,
    enabled: avance,
    staleTime: 5 * 60 * 1000,
  });
  const choisirDomaine = (choisi: string | null) => {
    setDomaine(choisi);
    setGenreEmail(TOUS);
  };
  // Domaine choisi puis ignoré, renommé en école ou regroupé : le filtre n'aurait plus de sens.
  useEffect(() => {
    if (domaine && domaines && !domaines.some((d) => d.domaine === domaine && d.genre !== "personnel")) setDomaine(null);
  }, [domaine, domaines]);
  // La fiche suit la ligne rechargée (après un changement de rôle ou un blocage).
  const ficheActuelle = fiche ? (requete.data?.membres.find((m) => m.id === fiche.id) ?? fiche) : null;
  const compteDe = (m: MembreEtendu): CompteMembre | undefined =>
    avance ? { id: m.id, email: m.email ?? null, fournisseurs: m.fournisseurs ?? [] } : comptes.data?.get(m.id);
  const filtresActifs =
    saisie.trim() !== "" || fournisseur !== TOUS || ecole !== TOUS || activite !== TOUS || genreEmail !== TOUS || domaine !== null || statut !== "tous" || filtreRole !== TOUS || periode !== "tout";
  const effacerFiltres = () => {
    setSaisie("");
    setDu("");
    setAu("");
    setFournisseur(TOUS);
    setEcole(TOUS);
    setActivite(TOUS);
    setGenreEmail(TOUS);
    setDomaine(null);
    setStatut("tous");
    setFiltreRole(TOUS);
    setPeriode("tout");
  };
  const formatDateHeure = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "short", timeStyle: "short" });
  // Toutes les écoles : un membre peut avoir déclaré une école sans domaine email connu.
  const ecolesFiltre = [...(etablissements.data ?? [])].sort((a, b) => (a.sigle || a.nom).localeCompare(b.sigle || b.nom, localeNombres(langue)));

  /** En-tête de colonne cliquable : trie la liste côté base (décroissant puis croissant). */
  const enTeteTri = (colonne: TriMembres, libelle: string, className: string) => {
    const actif = tri.tri === colonne;
    const Icone = !actif ? ArrowUpDown : tri.croissant ? ArrowUp : ArrowDown;
    return (
      <th scope="col" className={className} aria-sort={actif ? (tri.croissant ? "ascending" : "descending") : "none"}>
        {avance ? (
          <button
            type="button"
            onClick={() => setTri((actuel) => triSuivant(actuel, colonne))}
            className={cn("inline-flex items-center gap-1 uppercase hover:text-foreground", actif && "text-foreground")}
            title={t("admin.membres.tri.trierPar", { colonne: libelle })}
          >
            {libelle}
            <Icone className={cn("h-3.5 w-3.5", !actif && "opacity-50")} aria-hidden />
          </button>
        ) : (
          libelle
        )}
      </th>
    );
  };
  const total = requete.data?.total ?? 0;
  const nbPages = Math.max(1, Math.ceil(total / MEMBRES_PAR_PAGE));
  const formatDate = new Intl.DateTimeFormat(localeNombres(langue), { dateStyle: "medium" });
  const nom = (m: MembreAdmin) => m.nom_affiche || m.pseudo;
  const libelle = (code: string) => nomRole(trouverRole(roles, code), code, langue, t);
  const couleur = (code: string) => CLASSES_COULEUR[trouverRole(roles, code)?.couleur ?? "gris"];
  // Rôles qu'on peut donner : jamais « admin » ; sans être admin, seulement les rôles sans permission.
  const attribuables = (roles as Role[]).filter((role) => role.role_base !== "admin" && (admin || role.permissions.length === 0));
  const modifiable = (membre: MembreAdmin) =>
    membre.role !== "admin" && (admin || (trouverRole(roles, codeRole(membre))?.permissions.length ?? 0) === 0);
  // Mêmes règles que la base : ni un admin, ni soi-même ; sans être admin, pas un membre qui a des permissions.
  const bloquable = (membre: MembreAdmin) => blocageDisponible() && membre.id !== utilisateur?.id && modifiable(membre);

  const boutonBlocage = (membre: MembreAdmin, compact = false) =>
    bloquable(membre) && (
      <Button
        variant="outline"
        size={compact ? "icon" : "sm"}
        onClick={() => ouvrirBlocage(membre)}
        disabled={enCours !== null}
        aria-label={t(membre.blocage ? "admin.debloquerNom" : "admin.bloquerNom", { nom: nom(membre) })}
        className={cn(
          compact ? "h-8 w-8 shrink-0 rounded-full" : "gap-1.5",
          membre.blocage
            ? "text-emerald-700 hover:text-emerald-800 dark:text-emerald-400"
            : "text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-400 dark:hover:bg-red-500/10"
        )}
      >
        {membre.blocage ? <ShieldCheck className="h-4 w-4" aria-hidden /> : <Ban className="h-4 w-4" aria-hidden />}
        {!compact && t(membre.blocage ? "admin.debloquer" : "admin.bloquer")}
      </Button>
    );

  const selecteurRole = (membre: MembreAdmin) => {
    const code = codeRole(membre);
    return !modifiable(membre) ? (
                            <span
                              className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", couleur(code))}
                              title={membre.role === "admin" ? t("admin.adminProtege") : t("roles.reserveAdmin")}
                            >
                              <Lock className="h-3.5 w-3.5" aria-hidden />
                              {libelle(code)}
                              <span className="sr-only">({membre.role === "admin" ? t("admin.adminProtege") : t("roles.reserveAdmin")})</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-2">
                              <Select
                                value={code}
                                onValueChange={(valeur) => valeur !== code && setChangement({ membre, nouveau: valeur })}
                                disabled={enCours !== null}
                              >
                                <SelectTrigger
                                  className={cn("h-8 w-[7.5rem] rounded-full border-0 text-xs font-semibold sm:w-44", couleur(code))}
                                  aria-label={t("admin.changerRole", { nom: nom(membre) })}
                                >
                                  <SelectValue>{libelle(code)}</SelectValue>
                                </SelectTrigger>
                                <SelectContent>
                                  {attribuables.map((role) => (
                                    <SelectItem key={role.code} value={role.code}>
                                      {libelle(role.code)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {enCours === membre.id && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden />}
                            </div>
                          );
  };

  const ouvrirBlocage = (membre: MembreAdmin) => {
    setMotif("");
    setBlocage(membre);
  };

  const confirmerBlocage = async () => {
    if (!blocage) return;
    const membre = blocage;
    const bloquer = !membre.blocage;
    setBlocage(null);
    setEnCours(membre.id);
    try {
      await bloquerMembre(membre.id, bloquer, motif);
      await clientRequetes.invalidateQueries({ queryKey: ["admin", "membres"] });
      toast.success(t(bloquer ? "admin.bloqueOk" : "admin.debloqueOk", { nom: nom(membre) }));
    } catch (e) {
      toast.error(t("admin.erreurBlocage"), { description: t(cleErreur(e)) });
    } finally {
      setEnCours(null);
    }
  };

  const confirmer = async () => {
    if (!changement) return;
    const { membre, nouveau } = changement;
    setChangement(null);
    setEnCours(membre.id);
    try {
      await changerRole(membre.id, nouveau);
      await clientRequetes.invalidateQueries({ queryKey: ["admin", "membres"] });
      // Le rôle change aussi l'affichage de sa page publique et ses droits de modération.
      clientRequetes.invalidateQueries({ queryKey: ["membre"] });
      clientRequetes.invalidateQueries({ queryKey: ["role-equipe"] });
      toast.success(t("admin.roleChange", { nom: nom(membre), role: libelle(nouveau) }));
    } catch (e) {
      toast.error(t("admin.erreurRole"), { description: t(cleErreur(e)) });
    } finally {
      setEnCours(null);
    }
  };

  return (
    <MiseEnPage titre={t("admin.titre")} sousTitre={t("admin.sousTitre")} chemin={routes.adminMembres} largeur="large">
      <CompteurMembres />
      {avance && (
        <BandeauEcoles etablissements={etablissements.data ?? []} ecoleChoisie={ecole === TOUS ? null : ecole} onChoisir={(id) => setEcole(id ?? TOUS)} />
      )}
      {avance && domaines && (
        <>
          <BandeauOrganismes domaines={domaines} domaineChoisi={domaine} onChoisir={choisirDomaine} />
          <BandeauDomaines domaines={domaines} domaineChoisi={domaine} onChoisir={choisirDomaine} />
        </>
      )}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            placeholder={t("admin.rechercher")}
            aria-label={t("admin.rechercher")}
            className="ps-9 bg-white dark:bg-gray-900"
          />
        </div>
        <Select value={periode} onValueChange={(valeur) => setPeriode(valeur as PeriodeInscription)}>
          <SelectTrigger className="w-full bg-white dark:bg-gray-900 sm:w-60" aria-label={t("admin.filtrerInscription")}>
            {/* Un div, pas un span : le déclencheur coupe ses span enfants sur une ligne (line-clamp), ce qui casserait l'alignement. */}
            <div className="flex min-w-0 items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              <SelectValue />
            </div>
          </SelectTrigger>
          <SelectContent>
            {PERIODES_INSCRIPTION.map((valeur) => (
              <SelectItem key={valeur} value={valeur}>
                {t(`admin.periodes.${valeur}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filtreRole} onValueChange={setFiltreRole}>
          <SelectTrigger className="w-[calc(50%-0.375rem)] bg-white dark:bg-gray-900 sm:w-52" aria-label={t("admin.filtrerRole")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={TOUS}>{t("admin.tousRoles")}</SelectItem>
            {roles.map((role) => (
              <SelectItem key={role.code} value={role.code}>
                {libelle(role.code)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {blocageDisponible() && (
          <Select value={statut} onValueChange={(valeur) => setStatut(valeur as StatutMembres)}>
            <SelectTrigger className="w-[calc(50%-0.375rem)] bg-white dark:bg-gray-900 sm:w-48" aria-label={t("admin.filtrerStatut")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="tous">{t("admin.statuts.tous")}</SelectItem>
              <SelectItem value="bloques">{t("admin.statuts.bloques")}</SelectItem>
            </SelectContent>
          </Select>
        )}
        {filtresActifs && (
          <Button variant="ghost" onClick={effacerFiltres} className="gap-1.5 text-muted-foreground">
            <X className="h-4 w-4" aria-hidden />
            {t("admin.membres.filtres.effacer")}
          </Button>
        )}
        {admin && (
          <Button asChild variant="outline" className="gap-2">
            <Link to={routes.adminRoles}>
              <KeyRound className="h-4 w-4" aria-hidden />
              {t("roles.gerer")}
            </Link>
          </Button>
        )}
      </div>

      {avance && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select value={fournisseur} onValueChange={setFournisseur}>
            <SelectTrigger className="w-[calc(50%-0.375rem)] bg-white dark:bg-gray-900 sm:w-48" aria-label={t("admin.membres.filtres.mode")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOUS}>{t("admin.membres.filtres.tousModes")}</SelectItem>
              {FOURNISSEURS_FILTRE.map((valeur) => (
                <SelectItem key={valeur} value={valeur}>
                  {t(`admin.membres.filtres.modes.${valeur}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={ecole} onValueChange={setEcole}>
            <SelectTrigger className="w-[calc(50%-0.375rem)] bg-white dark:bg-gray-900 sm:w-56" aria-label={t("admin.membres.filtres.ecole")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOUS}>{t("admin.membres.filtres.toutesEcolesFiltre")}</SelectItem>
              <SelectItem value={TOUTES_ECOLES}>{t("admin.membres.filtres.ecolesConnues")}</SelectItem>
              <SelectItem value={SANS_ECOLE}>{t("admin.membres.filtres.sansEcole")}</SelectItem>
              {ecolesFiltre.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.sigle ? `${e.sigle} · ${e.nom}` : e.nom}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {domaines && (
            <Select
              value={genreEmail}
              onValueChange={(valeur) => {
                setGenreEmail(valeur);
                setDomaine(null);
              }}
            >
              <SelectTrigger className="w-[calc(50%-0.375rem)] bg-white dark:bg-gray-900 sm:w-56" aria-label={t("admin.membres.filtres.typeEmail")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={TOUS}>{t("admin.membres.filtres.tousTypesEmail")}</SelectItem>
                {GENRES_FILTRE.map((valeur) => (
                  <SelectItem key={valeur} value={valeur}>
                    {t(`admin.membres.filtres.typesEmail.${valeur}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={activite} onValueChange={setActivite}>
            <SelectTrigger className="w-[calc(50%-0.375rem)] bg-white dark:bg-gray-900 sm:w-52" aria-label={t("admin.membres.filtres.activite")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TOUS}>{t("admin.membres.filtres.touteActivite")}</SelectItem>
              {ACTIVITES_FILTRE.map((valeur) => (
                <SelectItem key={valeur} value={valeur}>
                  {t(`admin.membres.filtres.activites.${valeur}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {periode === "perso" && (
        <div className="mb-4 grid grid-cols-2 gap-3 sm:flex sm:items-end">
          <label className="grid gap-1 text-sm text-muted-foreground">
            {t("admin.du")}
            <Input type="date" value={du} max={au || undefined} onChange={(e) => setDu(e.target.value)} className="bg-white text-base dark:bg-gray-900 sm:w-44 sm:text-sm" />
          </label>
          <label className="grid gap-1 text-sm text-muted-foreground">
            {t("admin.au")}
            <Input type="date" value={au} min={du || undefined} onChange={(e) => setAu(e.target.value)} className="bg-white text-base dark:bg-gray-900 sm:w-44 sm:text-sm" />
          </label>
        </div>
      )}

      <p className="mb-4 rounded-xl bg-violet-50 p-3 text-sm text-violet-900 dark:bg-violet-500/10 dark:text-violet-100">{t("admin.aide")}</p>

      {requete.isPending ? (
        <Skeleton className="h-96 rounded-2xl" />
      ) : requete.isError ? (
        <EtatErreur message={t(cleErreur(requete.error))} onReessayer={() => requete.refetch()} />
      ) : (
        <>
          <div
            className={cn(
              "relative overflow-x-auto rounded-2xl border border-gray-200/80 bg-white shadow-sm transition-opacity dark:border-white/10 dark:bg-gray-800",
              requete.isPlaceholderData && "opacity-60"
            )}
          >
            <table className="w-full text-sm">
              <thead className="border-b bg-gray-50 text-xs uppercase tracking-wide text-muted-foreground dark:bg-white/5">
                <tr>
                  <th scope="col" className="px-3 py-3 text-start font-semibold sm:px-4">{t("admin.colonnes.membre")}</th>
                  {enTeteTri("reputation", t("admin.colonnes.reputation"), "hidden px-4 py-3 text-end font-semibold sm:table-cell")}
                  {avance && enTeteTri("telechargements", t("admin.membres.colonnesPlus.telechargements"), "hidden px-4 py-3 text-end font-semibold lg:table-cell")}
                  {avance && enTeteTri("connexion", t("admin.membres.colonnesPlus.connexion"), "hidden px-4 py-3 text-start font-semibold xl:table-cell")}
                  {enTeteTri("inscription", t("admin.colonnes.inscription"), "hidden px-4 py-3 text-start font-semibold md:table-cell")}
                  <th scope="col" className="px-3 py-3 text-start font-semibold sm:px-4">{t("admin.colonnes.role")}</th>
                  <th scope="col" className="hidden px-4 py-3 text-end font-semibold sm:table-cell">{t("admin.colonnes.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {requete.data.membres.length === 0 ? (
                  <tr>
                    <td colSpan={avance ? 7 : 5} className="px-4 py-12 text-center text-muted-foreground">
                      <UsersRound className="mx-auto mb-2 h-8 w-8 opacity-50" aria-hidden />
                      {t("admin.aucun")}
                    </td>
                  </tr>
                ) : (
                  requete.data.membres.map((membre) => {
                    const contenuNom = (
                      <>
                            <AvatarMembre profil={membre} className="h-9 w-9 text-xs" />
                            <span className="min-w-0">
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span className="truncate font-medium" dir="auto">
                                  {nom(membre)}
                                </span>
                                <IndicesCompte
                                  compte={compteDe(membre)}
                                  etablissements={etablissements.data ?? []}
                                  ecoleDeclaree={membre.ecole_source === "declaree" ? membre.etablissement_id : null}
                                  genreEmail={membre.domaine_genre}
                                  nomDomaine={membre.domaine_nom}
                                  organisme={domaines?.find((d) => d.domaine === membre.domaine)}
                                />
                              </span>
                              <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                                @{membre.pseudo}
                              </span>
                              {/* Sur téléphone, la colonne « Inscription » est masquée : la date passe sous le pseudo. */}
                              <span className="block text-xs text-muted-foreground md:hidden">
                                <time dateTime={membre.cree_le}>{t("admin.inscritLe", { date: formatDate.format(new Date(membre.cree_le)) })}</time>
                              </span>
                            </span>
                      </>
                    );
                    const etat = avance ? etatActivite(membre) : null;
                    return (
                      <tr key={membre.id} className="align-middle">
                        <td className="px-3 py-3 sm:px-4">
                          {avance ? (
                            <button
                              type="button"
                              onClick={() => setFiche(membre)}
                              className="flex min-w-0 items-center gap-3 text-start hover:underline"
                              aria-label={t("admin.membres.fiche.ouvrir", { nom: nom(membre) })}
                            >
                              {contenuNom}
                            </button>
                          ) : (
                            <Link to={routes.membre(membre.pseudo)} className="flex min-w-0 items-center gap-3 hover:underline">
                              {contenuNom}
                            </Link>
                          )}
                          {etat && <PastilleActivite etat={etat} className="mt-1.5 me-1.5" />}
                          {membre.blocage && (
                            <span
                              className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-500/15 dark:text-red-300"
                              title={membre.blocage.motif ?? undefined}
                            >
                              <Ban className="h-3 w-3" aria-hidden />
                              {t("admin.bloqueDepuis", { date: formatDate.format(new Date(membre.blocage.bloque_le)) })}
                            </span>
                          )}
                        </td>
                        <td className="hidden px-4 py-3 text-end tabular-nums sm:table-cell">{formaterNombre(membre.reputation ?? 0, langue)}</td>
                        {avance && (
                          <td className="hidden px-4 py-3 text-end tabular-nums lg:table-cell">
                            {formaterNombre(membre.nb_telechargements ?? 0, langue)}
                            {(membre.telechargements_jour ?? 0) > 0 && (
                              <span className="block text-xs text-emerald-700 dark:text-emerald-400">
                                {t("admin.membres.aujourdhuiSur", { nombre: formaterNombre(membre.telechargements_jour ?? 0, langue) })}
                              </span>
                            )}
                          </td>
                        )}
                        {avance && (
                          <td className="hidden px-4 py-3 text-muted-foreground xl:table-cell">
                            {membre.derniere_connexion ? (
                              <time dateTime={membre.derniere_connexion} title={formatDateHeure.format(new Date(membre.derniere_connexion))}>
                                {formatDate.format(new Date(membre.derniere_connexion))}
                              </time>
                            ) : (
                              t("admin.membres.jamaisConnecte")
                            )}
                          </td>
                        )}
                        <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                          <time dateTime={membre.cree_le}>{formatDate.format(new Date(membre.cree_le))}</time>
                        </td>
                        <td className="px-3 py-3 sm:px-4">
                          <div className="flex items-center gap-2">
                          {selecteurRole(membre)}
                          {/* Sur téléphone, pas de colonne « Actions » : le bouton suit le rôle. */}
                          <span className="sm:hidden">{boutonBlocage(membre, true)}</span>
                          </div>
                        </td>
                        <td className="hidden px-4 py-3 text-end sm:table-cell">
                          {boutonBlocage(membre, avance)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <span>{t("admin.compteur", { count: total, nombre: formaterNombre(total, langue) })}</span>
            {nbPages > 1 && (
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(0)} disabled={page === 0} aria-label={t("admin.premiere")} title={t("admin.premiere")}>
                  <ChevronsLeft className="h-4 w-4 rtl:rotate-180" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p - 1)} disabled={page === 0} aria-label={t("admin.precedente")}>
                  <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
                </Button>
                <span className="tabular-nums">{t("admin.page", { page: page + 1, total: nbPages })}</span>
                <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)} disabled={page + 1 >= nbPages} aria-label={t("admin.suivante")}>
                  <ChevronRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
                <Button variant="outline" size="sm" onClick={() => setPage(nbPages - 1)} disabled={page + 1 >= nbPages} aria-label={t("admin.derniere")} title={t("admin.derniere")}>
                  <ChevronsRight className="h-4 w-4 rtl:rotate-180" />
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      <AlertDialog open={changement !== null} onOpenChange={(ouvert) => !ouvert && setChangement(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("admin.confirmerTitre")}</AlertDialogTitle>
            <AlertDialogDescription>
              {changement &&
                t("admin.confirmerTexte", {
                  nom: nom(changement.membre),
                  ancien: libelle(codeRole(changement.membre)),
                  nouveau: libelle(changement.nouveau),
                })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {changement && (
            <p className="text-sm text-muted-foreground">{descriptionRole(trouverRole(roles, changement.nouveau), changement.nouveau, langue, t)}</p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{t("propositions.detail.annuler")}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmer} className="bg-emerald-700 text-white hover:bg-emerald-800">
              {t("admin.confirmer")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={blocage !== null} onOpenChange={(ouvert) => !ouvert && setBlocage(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {blocage && t(blocage.blocage ? "admin.debloquerTitre" : "admin.bloquerTitre", { nom: nom(blocage) })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {blocage && t(blocage.blocage ? "admin.debloquerTexte" : "admin.bloquerTexte", { nom: nom(blocage) })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {blocage && !blocage.blocage && (
            <label className="grid gap-1.5 text-sm font-medium">
              {t("admin.motif")}
              <Textarea
                value={motif}
                onChange={(e) => setMotif(e.target.value.slice(0, LONGUEUR_MAX_MOTIF))}
                placeholder={t("admin.motifExemple")}
                rows={2}
                className="text-base sm:text-sm"
              />
            </label>
          )}
          {blocage?.blocage?.motif && <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground [overflow-wrap:anywhere]">« {blocage.blocage.motif} »</p>}
          <AlertDialogFooter>
            <AlertDialogCancel>{t("propositions.detail.annuler")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmerBlocage}
              className={blocage?.blocage ? "bg-emerald-700 text-white hover:bg-emerald-800" : "bg-red-600 text-white hover:bg-red-700"}
            >
              {t(blocage?.blocage ? "admin.confirmerDeblocage" : "admin.confirmerBlocage")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <FicheMembreAdmin
        membre={ficheActuelle}
        organisme={domaines?.find((d) => d.domaine === ficheActuelle?.domaine)}
        onFermer={() => setFiche(null)}
        etablissements={etablissements.data ?? []}
        actions={
          ficheActuelle && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted-foreground">{t("admin.membres.fiche.role")}</span>
              {selecteurRole(ficheActuelle)}
              {boutonBlocage(ficheActuelle)}
            </div>
          )
        }
      />
    </MiseEnPage>
  );
};

export default GestionMembres;

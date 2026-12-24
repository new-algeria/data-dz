import { useEffect, useId, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Activity, Braces, BrainCircuit, ChartColumn, ChevronDown, Database, FilePlus2, Flag, FolderGit2, Footprints, GraduationCap, Heart, Inbox, KeyRound, LogIn, LogOut, MapPin, Menu, Moon, RefreshCw, ShieldCheck, Star, Sun, UsersRound, type LucideIcon } from "lucide-react";
import logoDataDz from "@/assets/img/data_dz_logo_icon.png";
import logoDjazAI from "@/assets/img/data-dz-logo-djazai-bleu.png";
import { AvatarMembre } from "@/components/AvatarMembre";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexte/ContexteAuth";
import { useNouveautesActivites } from "@/hooks/use-nouveautes-activites";
import { useLangue } from "@/hooks/use-langue";
import { useEstModerateur, useNbEnAttente } from "@/hooks/use-moderateur";
import { usePermissions } from "@/hooks/use-roles";
import { deconnecter } from "@/lib/auth";
import { LANGUES } from "@/lib/langues";
import { avecSuite, routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const Lien = ({ vers, icone: Icone, children, fin, className }: { vers: string; icone: LucideIcon; children: ReactNode; fin?: ReactNode; className?: string }) => (
  <Link
    to={vers}
    className={cn(
      "flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 text-[15px] font-medium leading-tight text-gray-800 transition-colors hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-white/10",
      className
    )}
  >
    <Icone className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
    <span className="min-w-0 flex-1">{children}</span>
    {fin}
  </Link>
);

const Titre = ({ children }: { children: ReactNode }) => (
  <p className="px-2 pb-1.5 pt-4 text-[13px] font-semibold text-muted-foreground">{children}</p>
);

/** Grande tuile du haut du menu : une des quatre pages les plus parlantes du site. */
const Tuile = ({ vers, visuel, titre, texte, className }: { vers: string; visuel: ReactNode; titre: ReactNode; texte: string; className: string }) => (
  <Link to={vers} className={cn("flex flex-col rounded-2xl p-3.5 transition-transform active:scale-[0.98] motion-reduce:transition-none", className)}>
    <span className="flex h-8 items-center" aria-hidden>
      {visuel}
    </span>
    <span className="mt-2 text-base font-bold leading-tight text-gray-900 dark:text-white">{titre}</span>
    <span className="mt-0.5 text-[13px] leading-snug text-gray-600 dark:text-gray-300">{texte}</span>
  </Link>
);

/** Petite case de « Mon espace » : icône au-dessus d'un mot. */
const Case = ({ vers, icone: Icone, children }: { vers: string; icone: LucideIcon; children: ReactNode }) => (
  <Link
    to={vers}
    className="flex min-w-0 flex-col items-center gap-1.5 rounded-xl bg-gray-100/80 px-1 py-2.5 text-center text-[13px] font-medium leading-tight text-gray-800 transition-colors hover:bg-gray-200/70 dark:bg-white/5 dark:text-gray-100 dark:hover:bg-white/10 max-[359px]:text-xs"
  >
    <Icone className="h-5 w-5 text-emerald-700 dark:text-emerald-400" aria-hidden />
    {children}
  </Link>
);

const Pastille = ({ nombre, className, title }: { nombre: number; className: string; title?: string }) => (
  <span className={cn("rounded-full px-2 text-xs font-bold leading-5 text-white tabular-nums", className)} title={title}>
    {nombre > 99 ? "99+" : nombre}
  </span>
);

/** Sélecteur segmenté du pied de menu (langue, thème). */
const Segments = ({ libelle, className, children }: { libelle: string; className?: string; children: ReactNode }) => (
  <div role="group" aria-label={libelle} className={cn("flex gap-1 rounded-xl bg-gray-200/70 p-1 dark:bg-white/10", className)}>
    {children}
  </div>
);

const Segment = ({ actif, onClick, lang, libelle, children }: { actif: boolean; onClick: () => void; lang?: string; libelle: string; children: ReactNode }) => (
  <button
    type="button"
    lang={lang}
    onClick={onClick}
    aria-label={libelle}
    aria-pressed={actif}
    className={cn(
      "flex h-9 flex-1 items-center justify-center rounded-lg text-sm font-semibold transition-colors",
      actif
        ? "bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-600/30 dark:bg-gray-900 dark:text-emerald-300 dark:ring-emerald-400/30"
        : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
    )}
  >
    {children}
  </button>
);

/** Menu des petits écrans : quatre grandes tuiles, compte, autres pages, administration repliée, langue et thème. */
export const MenuMobile = ({ theme, basculerTheme }: { theme: "light" | "dark"; basculerTheme: () => void }) => {
  const { t, i18n } = useTranslation();
  const langue = useLangue();
  const naviguer = useNavigate();
  const emplacement = useLocation();
  const { session, profil } = useAuth();
  const { data: moderateur } = useEstModerateur();
  const { data: enAttente = 0 } = useNbEnAttente(Boolean(moderateur));
  const { admin, a, gestion } = usePermissions();
  const { data: nouveautes = 0 } = useNouveautesActivites(admin);
  const [ouvert, setOuvert] = useState(false);
  const [adminOuverte, setAdminOuverte] = useState(false);
  const idAdmin = useId();

  // Le panneau se referme dès qu'on change de page (ou d'ancre).
  useEffect(() => setOuvert(false), [emplacement.pathname, emplacement.search, emplacement.hash]);
  // Et l'administration est de nouveau repliée à la prochaine ouverture.
  useEffect(() => {
    if (!ouvert) setAdminOuverte(false);
  }, [ouvert]);

  const suite = `${emplacement.pathname}${emplacement.search}`;
  const quitter = async () => {
    setOuvert(false);
    try {
      await deconnecter();
    } finally {
      naviguer(routes.accueil);
    }
  };

  return (
    <Sheet open={ouvert} onOpenChange={setOuvert}>
      <SheetTrigger asChild>
        {/* Membre connecté : son avatar ouvre le menu (comme une appli) ; visiteur : le hamburger. */}
        {session && profil ? (
          <button
            type="button"
            className="relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:hidden"
            aria-label={t("navbar.ouvrirMenu")}
          >
            <AvatarMembre profil={profil} className="h-9 w-9" />
            {moderateur && enAttente > 0 && <span className="absolute -end-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-amber-500 ring-2 ring-white dark:ring-gray-950" aria-hidden />}
          </button>
        ) : (
          <Button variant="ghost" size="icon" className="relative md:hidden" aria-label={t("navbar.ouvrirMenu")}>
            <Menu className="h-6 w-6" />
            {moderateur && enAttente > 0 && <span className="absolute end-1.5 top-1.5 h-2 w-2 rounded-full bg-amber-500" aria-hidden />}
          </Button>
        )}
      </SheetTrigger>
      <SheetContent
        side={i18n.dir() === "rtl" ? "left" : "right"}
        libelleFermer={t("navbar.fermerMenu")}
        className="flex w-full flex-col gap-0 p-0 sm:max-w-sm [&>button]:end-2.5 [&>button]:top-4 [&>button]:rounded-full [&>button]:p-3 [&>button_svg]:h-5 [&>button_svg]:w-5"
      >
        <SheetTitle className="sr-only">{t("navbar.menu")}</SheetTitle>
        <SheetDescription className="sr-only">{t("navbar.menuDescription")}</SheetDescription>

        {/* Hauteur fixe : la croix du panneau est centrée sur cette ligne. */}
        <div className="flex h-[76px] shrink-0 items-center pe-16 ps-5">
          {session && profil ? (
            <Link to={routes.profil} className="flex min-w-0 items-center gap-3">
              <AvatarMembre profil={profil} className="h-11 w-11" />
              <span className="min-w-0">
                <span className="block truncate font-semibold" dir="auto">
                  {profil.nom_affiche || profil.pseudo}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">{t("navbar.voirProfil")}</span>
              </span>
            </Link>
          ) : (
            <Link to={routes.accueil} className="flex items-center gap-2.5" dir="ltr" aria-label="data-dz">
              <img src={logoDataDz} alt="" className="h-9 w-9" />
              <span className="text-xl font-bold tracking-tight">
                data<span className="text-emerald-600 dark:text-emerald-400">-dz</span>
              </span>
            </Link>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4" aria-label={t("navbar.menu")}>
          {!session && (
            // Visiteur : « Se connecter » est l'action principale du menu (bouton vert), avec ce qu'un compte apporte.
            <div className="mb-3 rounded-2xl border border-emerald-600/25 bg-emerald-50/80 p-3.5 dark:border-emerald-400/20 dark:bg-emerald-500/10">
              <p className="text-sm leading-snug text-emerald-950 dark:text-emerald-100">{t("navbar.avantagesCompte")}</p>
              <Button asChild className="mt-3 h-12 w-full gap-2 bg-emerald-700 text-base font-semibold text-white shadow-md shadow-emerald-700/20 hover:bg-emerald-800">
                <Link to={avecSuite(routes.connexion, suite)}>
                  <LogIn className="h-5 w-5 rtl:-scale-x-100" />
                  {t("auth.seConnecter")}
                </Link>
              </Button>
              <p className="mt-2.5 text-center text-sm text-muted-foreground">
                {t("auth.pasDeCompte")}{" "}
                <Link to={avecSuite(routes.inscription, suite)} className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400">
                  {t("auth.creerCompte")}
                </Link>
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <Tuile
              vers={routes.catalogue}
              visuel={<Database className="h-7 w-7 text-emerald-700 dark:text-emerald-400" />}
              titre={t("navbar.tuiles.catalogue")}
              texte={t("navbar.tuiles.catalogueTexte")}
              className="bg-emerald-50 dark:bg-emerald-500/10"
            />
            <Tuile
              vers={routes.djazai}
              visuel={<img src={logoDjazAI} alt="" className="h-8 w-8" />}
              titre={
                <span dir="ltr">
                  Djaz<span className="text-blue-600 dark:text-blue-400">AI</span>
                </span>
              }
              texte={t("navbar.tuiles.djazaiTexte")}
              className="bg-blue-50 dark:bg-blue-500/10"
            />
            <Tuile
              vers={routes.wilayas}
              visuel={<MapPin className="h-7 w-7 text-amber-700 dark:text-amber-400" />}
              titre={t("wilayas.menu")}
              texte={t("navbar.tuiles.wilayaTexte")}
              className="bg-amber-50 dark:bg-amber-500/10"
            />
            <Tuile
              vers={routes.balade}
              visuel={<Footprints className="h-7 w-7 text-rose-700 dark:text-rose-400" />}
              titre={t("balade.menu")}
              texte={t("navbar.tuiles.baladeTexte")}
              className="bg-rose-50 dark:bg-rose-500/10"
            />
          </div>

          {session && (
            <>
              <Titre>{t("navbar.monEspace")}</Titre>
              <div className="grid grid-cols-3 gap-2">
                <Case vers={routes.favoris} icone={Star}>
                  {t("navbar.court.favoris")}
                </Case>
                <Case vers={routes.mesPropositions} icone={Inbox}>
                  {t("navbar.court.propositions")}
                </Case>
                <Case vers={routes.mesReutilisations} icone={FolderGit2}>
                  {t("navbar.court.mesProjets")}
                </Case>
              </div>
            </>
          )}

          <Titre>{t("navbar.decouvrir")}</Titre>
          <div className="grid grid-cols-2">
            <Lien vers={routes.reutilisations} icone={FolderGit2}>
              {t("navbar.court.projets")}
            </Lien>
            <Lien vers={routes.defis} icone={Flag}>
              {t("defis.menu")}
            </Lien>
            <Lien vers={routes.donneesIA} icone={BrainCircuit}>
              {t("navbar.court.donneesIA")}
            </Lien>
            <Lien vers={routes.api} icone={Braces}>
              {t("navbar.api")}
            </Lien>
          </div>

          <div className="mt-2 border-t pt-2">
            <Lien
              vers={routes.soutien}
              icone={Heart}
              className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 [&>svg]:fill-current [&>svg]:text-red-600 dark:[&>svg]:text-red-400"
            >
              {t("soutien.menu")}
            </Lien>
            <Lien vers={routes.proposer} icone={FilePlus2}>
              {t("navbar.proposer")}
            </Lien>

            {(moderateur || gestion) && (
              <>
                <button
                  type="button"
                  onClick={() => setAdminOuverte((o) => !o)}
                  aria-expanded={adminOuverte}
                  aria-controls={idAdmin}
                  className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-start text-[15px] font-medium text-gray-800 transition-colors hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-white/10"
                >
                  <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
                  <span className="flex-1">{t("navbar.administration")}</span>
                  {/* Repliée, la ligne montre ce qui attend ; dépliée, chaque lien porte sa pastille. */}
                  {!adminOuverte && moderateur && enAttente > 0 && <Pastille nombre={enAttente} className="bg-amber-500" title={t("navbar.moderationEnAttente", { count: enAttente })} />}
                  {!adminOuverte && nouveautes > 0 && <Pastille nombre={nouveautes} className="bg-emerald-600" title={t("activites.nouveautes", { count: nouveautes })} />}
                  <ChevronDown className={cn("h-5 w-5 text-gray-500 transition-transform motion-reduce:transition-none dark:text-gray-400", adminOuverte && "rotate-180")} aria-hidden />
                </button>
                {adminOuverte && (
                  <div id={idAdmin} className="ms-4 border-s ps-2">
                    {moderateur && (
                      <Lien
                        vers={routes.moderation}
                        icone={ShieldCheck}
                        fin={enAttente > 0 && <Pastille nombre={enAttente} className="bg-amber-500" />}
                      >
                        {t("navbar.moderation")}
                      </Lien>
                    )}
                    {a("membres.gerer") && (
                      <Lien vers={routes.adminMembres} icone={UsersRound}>
                        {t("admin.titre")}
                      </Lien>
                    )}
                    {admin && (
                      <Lien vers={routes.adminRoles} icone={KeyRound}>
                        {t("roles.titre")}
                      </Lien>
                    )}
                    {admin && (
                      <Lien vers={routes.adminEtablissements} icone={GraduationCap}>
                        {t("reutilisations.etablissements.titre")}
                      </Lien>
                    )}
                    {admin && (
                      <Lien vers={routes.adminDefis} icone={Flag}>
                        {t("defis.admin.titre")}
                      </Lien>
                    )}
                    {a("donnees.gerer") && (
                      <Lien vers={routes.adminDonnees} icone={Database}>
                        {t("adminDonnees.titre")}
                      </Lien>
                    )}
                    {a("synchro.gerer") && (
                      <Lien vers={routes.adminSynchros} icone={RefreshCw}>
                        {t("synchros.titre")}
                      </Lien>
                    )}
                    {admin && (
                      <Lien vers={routes.adminAnalytics} icone={ChartColumn}>
                        {t("analytics.titre")}
                      </Lien>
                    )}
                    {admin && (
                      <Lien
                        vers={routes.adminActivites}
                        icone={Activity}
                        fin={nouveautes > 0 && <Pastille nombre={nouveautes} className="bg-emerald-600" title={t("activites.nouveautes", { count: nouveautes })} />}
                      >
                        {t("activites.titre")}
                      </Lien>
                    )}
                  </div>
                )}
              </>
            )}

            {session && (
              <button
                type="button"
                onClick={quitter}
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-start text-[15px] font-medium text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10"
              >
                <LogOut className="h-5 w-5 shrink-0 rtl:-scale-x-100" aria-hidden />
                {t("auth.deconnexion")}
              </button>
            )}
          </div>
        </nav>

        {/* Préférences toujours en bas du panneau, sur une seule ligne : langue et thème. */}
        <div className="flex gap-2.5 border-t bg-gray-50/80 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 dark:bg-white/[0.03]">
          <Segments libelle={t("navbar.langue")} className="flex-[3]">
            {LANGUES.map((l) => (
              <Segment key={l.code} actif={langue === l.code} onClick={() => i18n.changeLanguage(l.code)} lang={l.code} libelle={l.nom}>
                {l.court}
              </Segment>
            ))}
          </Segments>
          <Segments libelle={t("navbar.theme")} className="flex-[2]">
            <Segment actif={theme === "light"} onClick={() => theme !== "light" && basculerTheme()} libelle={t("theme.clair")}>
              <Sun className="h-5 w-5" aria-hidden />
            </Segment>
            <Segment actif={theme === "dark"} onClick={() => theme !== "dark" && basculerTheme()} libelle={t("theme.sombre")}>
              <Moon className="h-5 w-5" aria-hidden />
            </Segment>
          </Segments>
        </div>
      </SheetContent>
    </Sheet>
  );
};

import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Braces, BrainCircuit, Activity, ChartColumn, Database, FilePlus2, Flag, FolderGit2, Footprints, GraduationCap, Heart, Inbox, KeyRound, Languages, LayoutGrid, LogIn, LogOut, MapPin, Menu, Moon, RefreshCw, ShieldCheck, Sparkles, Star, Sun, SunMoon, UserRoundPen, UsersRound, type LucideIcon } from "lucide-react";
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

const Lien = ({ vers, icone: Icone, children, fin }: { vers: string; icone: LucideIcon; children: ReactNode; fin?: ReactNode }) => (
  <Link
    to={vers}
    className="flex items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium text-gray-800 transition-colors hover:bg-gray-100 dark:text-gray-100 dark:hover:bg-white/10"
  >
    <Icone className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden />
    <span className="flex-1">{children}</span>
    {fin}
  </Link>
);

const Titre = ({ children }: { children: ReactNode }) => (
  <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{children}</p>
);

/** Ligne de préférence : libellé avec icône à gauche, sélecteur segmenté à droite. */
const Preference = ({ icone: Icone, libelle, children }: { icone: LucideIcon; libelle: string; children: ReactNode }) => (
  <div role="group" aria-label={libelle} className="flex items-center gap-3">
    <p className="flex w-20 shrink-0 items-center gap-1.5 text-sm font-medium text-gray-700 dark:text-gray-200">
      <Icone className="h-4 w-4 text-emerald-700 dark:text-emerald-400" aria-hidden />
      {libelle}
    </p>
    <div className="flex flex-1 gap-1 rounded-xl bg-gray-200/70 p-1 dark:bg-white/10">{children}</div>
  </div>
);

const Segment = ({ actif, onClick, lang, children }: { actif: boolean; onClick: () => void; lang?: string; children: ReactNode }) => (
  <button
    type="button"
    lang={lang}
    onClick={onClick}
    aria-pressed={actif}
    className={cn(
      "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-1.5 py-1.5 text-sm font-medium transition-colors",
      actif
        ? "bg-white text-emerald-800 shadow-sm ring-1 ring-emerald-600/30 dark:bg-gray-900 dark:text-emerald-300 dark:ring-emerald-400/30"
        : "text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
    )}
  >
    {children}
  </button>
);

/** Menu hamburger des petits écrans : navigation, compte, langue et thème. */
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

  // Le panneau se referme dès qu'on change de page (ou d'ancre).
  useEffect(() => setOuvert(false), [emplacement.pathname, emplacement.search, emplacement.hash]);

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
        className="flex w-full flex-col gap-0 p-0 sm:max-w-sm"
      >
        <div className="border-b px-5 pb-4 pt-5">
          <SheetTitle className="text-base">{t("navbar.menu")}</SheetTitle>
          <SheetDescription className="sr-only">{t("navbar.menuDescription")}</SheetDescription>
          {session && profil ? (
            <Link to={routes.profil} className="mt-4 flex items-center gap-3 rounded-xl bg-gray-50 p-3 dark:bg-white/5">
              <AvatarMembre profil={profil} className="h-11 w-11" />
              <span className="min-w-0">
                <span className="block truncate font-semibold" dir="auto">
                  {profil.nom_affiche || profil.pseudo}
                </span>
                <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                  @{profil.pseudo}
                </span>
              </span>
            </Link>
          ) : (
            !session && (
              // Visiteur : « Se connecter » est l'action principale du menu (bouton vert), avec ce qu'un compte apporte.
              <div className="mt-4 rounded-2xl border border-emerald-600/25 bg-emerald-50/80 p-4 dark:border-emerald-400/20 dark:bg-emerald-500/10">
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
            )
          )}
          {/* Membre : « Proposer » reste l'action principale ; visiteur : bouton secondaire, sous la connexion. */}
          <Button
            asChild
            variant={session ? "default" : "outline"}
            className={session ? "mt-3 h-11 w-full gap-2 bg-emerald-700 text-base text-white hover:bg-emerald-800" : "mt-3 h-11 w-full gap-2 text-base dark:bg-transparent"}
          >
            <Link to={routes.proposer}>
              <FilePlus2 className="h-4 w-4" />
              {t("navbar.proposer")}
            </Link>
          </Button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label={t("navbar.menu")}>
          <Titre>{t("navbar.explorer")}</Titre>
          <Lien vers={routes.catalogue} icone={Database}>
            {t("navbar.catalogue")}
          </Lien>
          <Lien vers={routes.thematiques} icone={LayoutGrid}>
            {t("thematiques.titre")}
          </Lien>
          <Lien vers={routes.wilayas} icone={MapPin}>
            {t("wilayas.menu")}
          </Lien>
          <Lien vers={routes.balade} icone={Footprints}>
            {t("balade.menu")}
          </Lien>
          <Lien vers={routes.donneesIA} icone={BrainCircuit}>
            {t("ressourcesIA.titre")}
          </Lien>
          <Lien vers={routes.djazai} icone={Sparkles}>
            DjazAI
          </Lien>
          <Lien vers={routes.api} icone={Braces}>
            {t("navbar.apiLong")}
          </Lien>
          <Lien vers={routes.reutilisations} icone={FolderGit2}>
            {t("reutilisations.menu")}
          </Lien>
          <Lien vers={routes.defis} icone={Flag}>
            {t("defis.menu")}
          </Lien>
          <Lien vers={routes.soutien} icone={Heart}>
            {t("soutien.menu")}
          </Lien>

          {session && (
            <>
              <Titre>{t("navbar.monEspace")}</Titre>
              <Lien vers={routes.favoris} icone={Star}>
                {t("favoris.titre")}
              </Lien>
              <Lien vers={routes.mesPropositions} icone={Inbox}>
                {t("propositions.mesTitre")}
              </Lien>
              <Lien vers={routes.mesReutilisations} icone={FolderGit2}>
                {t("reutilisations.mesTitre")}
              </Lien>
              <Lien vers={routes.profil} icone={UserRoundPen}>
                {t("auth.monProfil")}
              </Lien>
              <button
                type="button"
                onClick={quitter}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-[15px] font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
              >
                <LogOut className="h-5 w-5 shrink-0" aria-hidden />
                {t("auth.deconnexion")}
              </button>
            </>
          )}

          {(moderateur || gestion) && (
            <>
              <Titre>{t("navbar.administration")}</Titre>
              {moderateur && (
                <Lien
                  vers={routes.moderation}
                  icone={ShieldCheck}
                  fin={
                    enAttente > 0 && (
                      <span className="rounded-full bg-amber-500 px-2 text-xs font-bold leading-5 text-white tabular-nums">
                        {enAttente > 99 ? "99+" : enAttente}
                      </span>
                    )
                  }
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
                  fin={
                    nouveautes > 0 && (
                      <span className="rounded-full bg-emerald-600 px-2 text-xs font-bold leading-5 text-white tabular-nums" title={t("activites.nouveautes", { count: nouveautes })}>
                        {nouveautes > 99 ? "99+" : nouveautes}
                      </span>
                    )
                  }
                >
                  {t("activites.titre")}
                </Lien>
              )}
            </>
          )}

        </nav>

        {/* Préférences toujours en bas du panneau : langue et thème en sélecteurs segmentés, lisibles d'un coup d'œil. */}
        <div className="space-y-2 border-t bg-gray-50/80 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 dark:bg-white/[0.03]">
          <Preference icone={Languages} libelle={t("navbar.langue")}>
            {LANGUES.map((l) => (
              <Segment key={l.code} actif={langue === l.code} onClick={() => i18n.changeLanguage(l.code)} lang={l.code}>
                {l.nom}
              </Segment>
            ))}
          </Preference>
          <Preference icone={SunMoon} libelle={t("navbar.theme")}>
            <Segment actif={theme === "light"} onClick={() => theme !== "light" && basculerTheme()}>
              <Sun className="h-4 w-4" aria-hidden />
              {t("theme.clair")}
            </Segment>
            <Segment actif={theme === "dark"} onClick={() => theme !== "dark" && basculerTheme()}>
              <Moon className="h-4 w-4" aria-hidden />
              {t("theme.sombre")}
            </Segment>
          </Preference>
        </div>
      </SheetContent>
    </Sheet>
  );
};

import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { FilePlus2, LogIn, Menu, Moon, Sun } from "lucide-react";
import logoDataDz from "@/assets/img/data_dz_logo_icon.png";
import { AvatarOrne } from "@/components/ornement/AvatarOrne";
import { BoutonDeconnexion, CasesMonEspace, Lien, LienSoutien, LiensDecouvrir, SectionAdministration, TuilesExplorer } from "@/components/menu/ElementsMenu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/contexte/ContexteAuth";
import { useLangue } from "@/hooks/use-langue";
import { useEstModerateur, useNbEnAttente } from "@/hooks/use-moderateur";
import { deconnecter } from "@/lib/auth";
import { LANGUES } from "@/lib/langues";
import { surClicLien } from "@/lib/menus";
import { avecSuite, routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const Titre = ({ children }: { children: ReactNode }) => (
  <p className="px-2 pb-1.5 pt-4 text-[13px] font-semibold text-muted-foreground">{children}</p>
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
            className="relative ms-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 md:hidden"
            aria-label={t("navbar.ouvrirMenu")}
          >
            <AvatarOrne profil={profil} className="h-8 w-8 text-xs" />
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
            <Link to={routes.profil} className="flex min-w-0 items-center gap-5 ps-2">
              <AvatarOrne profil={profil} className="h-11 w-11" />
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

        <nav className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4" aria-label={t("navbar.menu")} onClick={surClicLien(() => setOuvert(false))}>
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

          <TuilesExplorer />

          {session && (
            <>
              <Titre>{t("navbar.monEspace")}</Titre>
              <CasesMonEspace />
            </>
          )}

          <Titre>{t("navbar.decouvrir")}</Titre>
          <div className="grid grid-cols-2">
            <LiensDecouvrir />
          </div>

          <div className="mt-2 border-t pt-2">
            <LienSoutien />
            <Lien vers={routes.proposer} icone={FilePlus2}>
              {t("navbar.proposer")}
            </Lien>

            <SectionAdministration />

            {session && <BoutonDeconnexion onClick={quitter} />}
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

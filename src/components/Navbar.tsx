import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LogIn, Moon, Search, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useTheme } from "@/hooks/use-theme";
import { useAuth } from "@/contexte/ContexteAuth";
import { avecSuite, routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { LanguageSelector } from "./LanguageSelector";
import { MenuUtilisateur } from "./auth/MenuUtilisateur";
import { ClocheNotifications } from "./communaute/ClocheNotifications";
import { MenuMobile } from "./MenuMobile";
import { MenuExplorer } from "./menu/MenuExplorer";
import { RechercheNavbar } from "./RechercheNavbar";
import { useSection } from "@/hooks/use-section";
import { VERT_DATA_DZ, type Section } from "@/lib/sections";
import { useDepasse } from "@/hooks/use-depasse";
import { RappelTitre, type DonneeRappelee } from "./fiche/RappelTitre";
import { RappelWilaya, type WilayaRappelee } from "./wilayas/RappelWilaya";

/** Nom à côté du logo : « data-dz » (vert), « data-dz/api » (API, violet) ou « DjazAI » (bleu). */
const NomSection = ({ section }: { section: Section }) => {
  const classe = "whitespace-nowrap text-xl font-bold tracking-tight text-gray-900 dark:text-white";
  if (section.cle === "djazai") {
    return <span className={classe}>Djaz<span style={{ color: section.couleur }}>AI</span></span>;
  }
  if (section.cle === "api") {
    return (
      <span className={classe}>
        data<span style={{ color: VERT_DATA_DZ }}>-dz</span><span style={{ color: section.couleur }}>/api</span>
      </span>
    );
  }
  return (
    <span className={classe}>
      data<span className="text-emerald-600 dark:text-emerald-400">-dz</span>
    </span>
  );
};

/**
 * `donnee` : donnée de la fiche affichée. Sur téléphone, sa miniature et son titre prennent la place du logo
 * dès que le titre de la page est passé sous l'en-tête (à partir de `md`, c'est `NavigationFiche` qui les montre).
 * `wilaya` : wilaya de la page affichée. Sa photo et son nom viennent à côté du logo une fois le titre passé.
 */
export const Navbar = ({ donnee, wilaya }: { donnee?: DonneeRappelee; wilaya?: WilayaRappelee }) => {
  const { theme, toggleTheme } = useTheme();
  const { t } = useTranslation();
  const { session, chargement } = useAuth();
  const visiteur = !session && !chargement;
  const { pathname, search } = useLocation();
  const section = useSection();
  const [defile, setDefile] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const rappel = useDepasse("titre-fiche", Boolean(donnee)) && donnee ? donnee : null;
  const rappelWilaya = useDepasse("titre-wilaya", Boolean(wilaya)) && wilaya ? wilaya : null;
  // Titre rappelé dans l'en-tête : sur téléphone, le thème et « Se connecter » lui laissent la place.
  const compact = Boolean(rappel || rappelWilaya);

  useEffect(() => {
    const surDefilement = () => setDefile(window.scrollY > 8);
    surDefilement();
    window.addEventListener("scroll", surDefilement, { passive: true });
    return () => window.removeEventListener("scroll", surDefilement);
  }, []);

  return (
    <header
      className={cn(
        "fixed top-0 z-40 w-full transition-all duration-300",
        defile
          ? "border-b border-gray-200/70 bg-white/80 shadow-sm backdrop-blur-lg dark:border-white/10 dark:bg-gray-950/80"
          : "border-b border-transparent bg-white/40 backdrop-blur-sm dark:bg-gray-950/30"
      )}
    >
      <nav className="container mx-auto flex h-16 items-center justify-between gap-2 px-4" aria-label="data-dz">
        {rappel && (
          <RappelTitre
            donnee={rappel}
            className="flex-1 animate-in fade-in slide-in-from-bottom-3 duration-200 motion-reduce:animate-none md:hidden"
            classeTitre="line-clamp-2 text-[13px] leading-tight"
          />
        )}
        <div className={cn("flex min-w-0 items-center gap-2", rappel && "max-md:hidden", !rappelWilaya && "shrink-0")}>
          <Link to={routes.accueil} dir="ltr" className="group flex shrink-0 items-center gap-2.5" aria-label="data-dz">
            <img
              src={section.logo}
              alt=""
              className="h-9 w-9 transition-transform duration-500 group-hover:rotate-[20deg]"
            />
            {/* Téléphone : l'emblème seul, pour que le nom de la wilaya tienne. */}
            <span className={cn("flex", rappelWilaya && "max-sm:hidden")}>
              <NomSection section={section} />
            </span>
          </Link>
          {rappelWilaya && (
            <RappelWilaya {...rappelWilaya} className="max-w-[260px] animate-in fade-in slide-in-from-bottom-3 duration-200 motion-reduce:animate-none md:max-w-[210px] xl:max-w-[320px]" />
          )}
        </div>
        <div className="hidden shrink-0 md:block lg:ms-2">
          <MenuExplorer />
        </div>

        {/* Grands écrans : grande recherche (résultats en dessous) au centre. */}
        {(pathname !== routes.accueil || defile) && (
          <div className="mx-2 hidden max-w-xl flex-1 md:block lg:mx-6">
            <RechercheNavbar />
          </div>
        )}

        {/* À droite : langue (grand écran), thème, cloche, compte. Petits écrans : loupe, thème, cloche, avatar ou hamburger. */}
        <div className="ms-auto flex shrink-0 items-center gap-1 lg:gap-1.5">
          <Button variant="ghost" size="icon" className="md:hidden" onClick={() => setRechercheOuverte(true)} aria-label={t("navbar.rechercher")}>
            <Search className="h-5 w-5" />
          </Button>
          <div className="hidden md:block">
            <LanguageSelector />
          </div>
          {/* Visiteur sur téléphone : le thème passe dans le menu pour laisser la place à « Se connecter »,
              comme sur une fiche dont le titre est affiché. */}
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={t("theme.basculer")} className={visiteur || compact ? "max-md:hidden" : undefined}>
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </Button>
          {session && <ClocheNotifications />}
          <div className="ms-1 hidden md:block">
            <MenuUtilisateur />
          </div>
          {visiteur && (
            <Button
              asChild
              size="sm"
              className={cn(
                "h-9 gap-1.5 rounded-full bg-emerald-700 px-3.5 font-semibold text-white shadow-sm hover:bg-emerald-800 md:hidden max-[359px]:w-9 max-[359px]:px-0",
                // Titre rappelé : le bouton se réduit à son icône pour lui laisser la place.
                compact && "w-9 px-0"
              )}
            >
              <Link to={avecSuite(routes.connexion, `${pathname}${search}`)} aria-label={t("auth.seConnecter")}>
                <LogIn className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                <span className={cn("max-[359px]:sr-only", compact && "sr-only")}>{t("auth.seConnecter")}</span>
              </Link>
            </Button>
          )}
          <MenuMobile theme={theme} basculerTheme={toggleTheme} />
        </div>
      </nav>

      {/* Petits écrans : la loupe ouvre la recherche en haut de l'écran, résultats en dessous. */}
      <Dialog open={rechercheOuverte} onOpenChange={setRechercheOuverte}>
        <DialogContent className="top-3 max-w-[calc(100%-1.5rem)] translate-y-0 gap-0 rounded-2xl p-3 pr-12 data-[state=closed]:slide-out-to-top-2 data-[state=open]:slide-in-from-top-2">
          <DialogTitle className="sr-only">{t("navbar.rechercher")}</DialogTitle>
          <DialogDescription className="sr-only">{t("navbar.rechercheDescription")}</DialogDescription>
          <RechercheNavbar autoFocus onTermine={() => setRechercheOuverte(false)} />
        </DialogContent>
      </Dialog>
    </header>
  );
};

import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, FilePlus2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { BoutonDeconnexion, CasesMonEspace, Lien, LienSoutien, SectionAdministration } from "@/components/menu/ElementsMenu";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { AvatarOrne } from "@/components/ornement/AvatarOrne";
import { useCarreaux } from "@/hooks/use-ornement";
import { niveauAtteint } from "@/lib/ornements";
import { ProgressionCompacte } from "@/components/ornement/ProgressionOrnement";
import { useAuth } from "@/contexte/ContexteAuth";
import { useLangue } from "@/hooks/use-langue";
import { useRoles } from "@/hooks/use-roles";
import { codeRole, nomRole, trouverRole } from "@/lib/roles";
import { deconnecter } from "@/lib/auth";
import { surClicLien } from "@/lib/menus";
import { avecSuite, routes } from "@/lib/routes";

/** Visiteur : bouton vert « Se connecter ». Membre : avatar + nom ▾, panneau du compte (profil, rôle, mon espace, administration repliée, déconnexion). */
export const MenuUtilisateur = () => {
  const { t } = useTranslation();
  const { session, profil, chargement } = useAuth();
  const { data: roles } = useRoles();
  const langue = useLangue();
  const emplacement = useLocation();
  const naviguer = useNavigate();
  const niveau = niveauAtteint(useCarreaux(profil?.pseudo) ?? 0);
  const [ouvert, setOuvert] = useState(false);

  if (chargement) return <Skeleton className="h-9 w-28 rounded-full" />;

  if (!session) {
    const suite = `${emplacement.pathname}${emplacement.search}`;
    return (
      <Button asChild size="sm" className="h-9 rounded-full bg-emerald-700 px-4 text-white shadow-sm hover:bg-emerald-800">
        <Link to={avecSuite(routes.connexion, suite)}>{t("auth.seConnecter")}</Link>
      </Button>
    );
  }

  const quitter = async () => {
    setOuvert(false);
    try {
      await deconnecter();
    } finally {
      naviguer(routes.accueil);
    }
  };
  const nom = profil ? profil.nom_affiche || profil.pseudo : "";

  return (
    <Popover open={ouvert} onOpenChange={setOuvert}>
      <PopoverTrigger asChild>
        <button
          className="group flex items-center gap-3.5 rounded-full py-0.5 pe-2 ps-0.5 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 data-[state=open]:bg-gray-100 dark:hover:bg-white/10 dark:data-[state=open]:bg-white/10"
          aria-label={t("auth.menuCompte")}
        >
          {profil ? <AvatarOrne profil={profil} className="h-8 w-8" /> : <Skeleton className="h-8 w-8 rounded-full" />}
          <span className="hidden max-w-[9rem] truncate text-sm font-medium lg:inline" dir="auto">
            {nom}
          </span>
          <ChevronDown className="h-4 w-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={12}
        collisionPadding={16}
        aria-label={t("auth.menuCompte")}
        className="max-h-[var(--radix-popover-content-available-height)] w-[21rem] overflow-y-auto overscroll-contain rounded-3xl p-4 shadow-xl"
        onClick={surClicLien(() => setOuvert(false))}
      >
        {profil && (
          <Link to={routes.profil} className="mb-3 flex items-center gap-5 rounded-xl pb-2 ps-3 pt-3">
            <AvatarOrne profil={profil} className="h-11 w-11" />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold" dir="auto">
                {nom}
              </span>
              <span className="block truncate text-[13px] text-muted-foreground">{t("navbar.voirProfil")}</span>
            </span>
            <span className="max-w-[45%] shrink-0 truncate rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300">
              {/* « Membre » n'apprend rien : le titre gagné prend sa place, jamais celle d'un vrai rôle. */}
              {niveau && codeRole(profil) === "membre"
                ? t(`ornements.niveaux.${niveau.code}`)
                : nomRole(trouverRole(roles, codeRole(profil)), codeRole(profil), langue, (cle) => t(cle))}
            </span>
          </Link>
        )}
        {profil && <ProgressionCompacte pseudo={profil.pseudo} />}
        <nav aria-label={t("auth.menuCompte")}>
          <CasesMonEspace />
          <div className="mt-2">
            <LienSoutien />
            <Lien vers={routes.proposer} icone={FilePlus2}>
              {t("navbar.proposer")}
            </Lien>
            <SectionAdministration />
          </div>
        </nav>
        <div className="mt-2 border-t pt-2">
          <BoutonDeconnexion onClick={quitter} />
        </div>
      </PopoverContent>
    </Popover>
  );
};

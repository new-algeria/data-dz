import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Activity, Braces, BrainCircuit, ChartColumn, ChevronDown, Database, Flag, FolderGit2, Footprints, GraduationCap, Heart, Inbox, KeyRound, LogOut, MapPin, RefreshCw, ShieldCheck, Sprout, Star, UsersRound, type LucideIcon } from "lucide-react";
import logoDjazAI from "@/assets/img/data-dz-logo-djazai-bleu.png";
import { useNouveautesActivites } from "@/hooks/use-nouveautes-activites";
import { useEstModerateur, useNbEnAttente } from "@/hooks/use-moderateur";
import { usePermissions } from "@/hooks/use-roles";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

// Morceaux communs au menu du téléphone (`MenuMobile`) et aux deux panneaux de l'en-tête sur grand écran
// (`MenuExplorer`, `MenuUtilisateur`) : une page ajoutée ici apparaît partout.

export const Lien = ({ vers, icone: Icone, children, fin, className }: { vers: string; icone: LucideIcon; children: ReactNode; fin?: ReactNode; className?: string }) => (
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

/** Les quatre pages les plus parlantes, dans l'ordre choisi par le responsable. */
export const TuilesExplorer = ({ className }: { className?: string }) => {
  const { t } = useTranslation();
  return (
    <div className={cn("grid grid-cols-2 gap-2.5", className)}>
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
  );
};

/** Les autres pages à découvrir : projets, défis, dépôts à nettoyer, données pour l'IA, API. */
export const LiensDecouvrir = () => {
  const { t } = useTranslation();
  return (
    <>
      <Lien vers={routes.reutilisations} icone={FolderGit2}>
        {t("navbar.court.projets")}
      </Lien>
      <Lien vers={routes.defis} icone={Flag}>
        {t("defis.menu")}
      </Lien>
      <Lien vers={routes.nettoyage} icone={Sprout}>
        {t("nettoyage.menu")}
      </Lien>
      <Lien vers={routes.donneesIA} icone={BrainCircuit}>
        {t("navbar.court.donneesIA")}
      </Lien>
      <Lien vers={routes.api} icone={Braces}>
        {t("navbar.api")}
      </Lien>
    </>
  );
};

/** Pages du membre : favoris, propositions, projets. */
export const CasesMonEspace = () => {
  const { t } = useTranslation();
  return (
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
  );
};

/** « Soutenir data-dz », seule ligne rouge des menus. */
export const LienSoutien = () => {
  const { t } = useTranslation();
  return (
    <Lien
      vers={routes.soutien}
      icone={Heart}
      className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10 [&>svg]:fill-current [&>svg]:text-red-600 dark:[&>svg]:text-red-400"
    >
      {t("soutien.menu")}
    </Lien>
  );
};

/** Administration repliée sur une ligne ; rien pour un membre sans droit. Montée avec le menu : repliée à chaque ouverture. */
export const SectionAdministration = () => {
  const { t } = useTranslation();
  const { data: moderateur } = useEstModerateur();
  const { data: enAttente = 0 } = useNbEnAttente(Boolean(moderateur));
  const { admin, a, gestion } = usePermissions();
  const { data: nouveautes = 0 } = useNouveautesActivites(admin);
  const [adminOuverte, setAdminOuverte] = useState(false);
  const idAdmin = useId();
  if (!moderateur && !gestion) return null;

  return (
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
          {moderateur && (
            <Lien vers={routes.moderationReutilisations} icone={FolderGit2}>
              {t("reutilisations.moderation.titre")}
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
  );
};

export const BoutonDeconnexion = ({ onClick }: { onClick: () => void }) => {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-2 py-2 text-start text-[15px] font-medium text-gray-600 transition-colors hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/10"
    >
      <LogOut className="h-5 w-5 shrink-0 rtl:-scale-x-100" aria-hidden />
      {t("auth.deconnexion")}
    </button>
  );
};

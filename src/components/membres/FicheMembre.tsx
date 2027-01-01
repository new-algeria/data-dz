import { useState, type ReactNode } from "react";
import { PastilleEcole } from "@/components/ecole/PastilleEcole";
import { useTranslation } from "react-i18next";
import { motion } from "framer-motion";
import { Globe, ShieldCheck } from "lucide-react";
import { BadgeEpingle } from "@/components/membres/BadgesMembre";
import { AvatarOrne } from "@/components/ornement/AvatarOrne";
import { TitreOrnement } from "@/components/ornement/TitreOrnement";
import { useEcoleAffichee } from "@/hooks/use-ecole-membre";
import { useLangue } from "@/hooks/use-langue";
import { useRoles } from "@/hooks/use-roles";
import { bioLongue } from "@/lib/onglets-profil";
import { FORMAT_SITE_WEB, type Profil } from "@/lib/profils";
import { CLASSES_COULEUR, codeRole, nomRole, trouverRole } from "@/lib/roles";
import { localeNombres } from "@/lib/fichiers";
import { cn } from "@/lib/utils";

/** Badge public : modérateurs, administrateurs et rôles personnalisés (avec leur nom et leur couleur). */
const BadgeRole = ({ membre }: { membre: Pick<Profil, "role" | "role_code"> }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { data: roles } = useRoles();
  const code = codeRole(membre);
  const role = trouverRole(roles, code);
  const personnalise = role !== undefined && !role.systeme;
  if (!personnalise && membre.role !== "moderateur" && membre.role !== "admin") return null;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
        personnalise
          ? CLASSES_COULEUR[role.couleur]
          : membre.role === "admin"
            ? "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300"
            : "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300"
      )}
    >
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
      {personnalise ? nomRole(role, code, langue, (cle) => t(cle)) : t(`membre.roles.${membre.role}`)}
    </span>
  );
};

/** Nom de domaine affiché pour le site web (https://exemple.dz/page → exemple.dz/page). */
const siteLisible = (url: string) => url.replace(/^https?:\/\//i, "").replace(/\/$/, "");

interface EnTeteMembreProps {
  membre: Profil;
  /** Son propre profil : appareil photo sur la photo, ouverture des fenêtres école et bio, boutons à droite. */
  surPhoto?: ReactNode;
  onEcole?: () => void;
  onBio?: () => void;
  actions?: ReactNode;
  children?: ReactNode;
}

/** Bio, repliée si elle est longue. */
const Bio = ({ texte }: { texte: string }) => {
  const { t } = useTranslation();
  const [deplie, setDeplie] = useState(false);
  const longue = bioLongue(texte);
  return (
    <div className="mt-3 max-w-2xl text-[15px] leading-relaxed text-gray-700 dark:text-gray-200">
      <p className={cn("whitespace-pre-line break-words", longue && !deplie && "line-clamp-3")} dir="auto">
        {texte}
      </p>
      {longue && (
        <button type="button" onClick={() => setDeplie(!deplie)} aria-expanded={deplie} className="py-1 text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          {t(deplie ? "membre.voirMoins" : "membre.voirPlus")}
        </button>
      )}
    </div>
  );
};

/** En-tête d'un membre (photo, école, nom, rôle, bio, site), identique pour lui et pour les visiteurs. */
export const EnTeteMembre = ({ membre, surPhoto, onEcole, onBio, actions, children }: EnTeteMembreProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { ecole } = useEcoleAffichee(membre.id);
  const inscription = new Intl.DateTimeFormat(localeNombres(langue), { month: "long", year: "numeric" }).format(new Date(membre.cree_le));
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50 via-white to-gray-50 pt-16 dark:from-[#03140f] dark:via-gray-900 dark:to-gray-900">
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="absolute -top-24 end-[-6rem] h-80 w-80 rounded-full bg-emerald-300/30 blur-3xl animate-flotter dark:bg-emerald-600/15" />
      </div>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
        className="relative container mx-auto max-w-3xl px-4 pb-5 pt-6 sm:pt-10"
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="relative shrink-0">
            <AvatarOrne grand profil={membre} className="h-[84px] w-[84px] text-2xl shadow-lg ring-4 ring-white sm:h-28 sm:w-28 sm:text-3xl dark:ring-gray-800" />
            <BadgeEpingle membre={membre} />
            {surPhoto}
          </div>
          <PastilleEcole idMembre={membre.id} onOuvrir={onEcole} />
          {actions && <div className="ms-auto flex shrink-0 items-center gap-2">{actions}</div>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className="min-w-0 break-words text-2xl font-extrabold tracking-tight text-gray-900 sm:text-3xl dark:text-white" dir="auto">
            {membre.nom_affiche || membre.pseudo}
          </h1>
          <TitreOrnement pseudo={membre.pseudo} />
          <BadgeRole membre={membre} />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          <bdi dir="ltr">@{membre.pseudo}</bdi>
          {ecole && (
            <>
              {" · "}
              <bdi title={ecole.nom}>{ecole.sigle}</bdi>
            </>
          )}
          {" · "}
          {t("membre.inscritDepuis", { date: inscription })}
        </p>
        {membre.bio ? (
          <Bio texte={membre.bio} />
        ) : (
          onBio && (
            <button type="button" onClick={onBio} className="mt-1 min-h-[40px] text-[15px] font-medium text-emerald-700 hover:underline dark:text-emerald-400">
              + {t("profil.ajouterBio")}
            </button>
          )
        )}
        {membre.site_web && FORMAT_SITE_WEB.test(membre.site_web) && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Globe className="h-4 w-4 shrink-0" aria-hidden />
            {/* Lien saisi par le membre : pas de transmission de référent ni de crédit SEO. */}
            <a
              href={membre.site_web}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
              className="min-w-0 truncate font-medium text-emerald-700 hover:underline dark:text-emerald-400"
              dir="ltr"
            >
              {siteLisible(membre.site_web)}
            </a>
          </p>
        )}
        {children}
      </motion.div>
    </section>
  );
};

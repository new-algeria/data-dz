import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/contexte/ContexteAuth";
import { useLangue } from "@/hooks/use-langue";
import { usePageAffichee } from "@/hooks/use-page-affichee";
import {
  MAX_VISAGES,
  chargerCommunauteAccueil,
  communauteEnJson,
  communautePreparee,
  listeEcoles,
  nombreCompact,
  visagesAffiches,
} from "@/lib/accueil-communaute";
import { routes } from "@/lib/routes";

const CLASSES_VISAGE =
  "-ms-2.5 first:ms-0 group-hover:-ms-1 group-hover:first:ms-0 transition-[margin] duration-300 relative inline-grid place-items-center size-8 rounded-full overflow-hidden ring-[2.5px] ring-background bg-emerald-100 text-emerald-700/50 dark:bg-emerald-950 dark:text-emerald-400/50";
// Logos côte à côte, sans chevauchement : ils doivent rester lisibles.
const CLASSES_LOGO =
  "inline-grid place-items-center size-10 rounded-xl bg-white p-1 shadow-sm ring-1 ring-border transition-transform duration-300 group-hover:-translate-y-0.5";

// Arrivée en cascade, en CSS : elle joue dès que la page s'affiche, sans attendre React (`reprendreAnimations()`).
const RETARD_ROND_MS = 80;
const RETARD_PHOTO_MS = 130;
const ENTREE_ROND = "motion-safe:animate-entree-rond";
const ENTREE_TEXTE = "motion-safe:animate-entree-texte";
const retard = (ms: number) => ({ animationDelay: `${ms}ms` });

/**
 * Photo d'un membre. Une silhouette garde la place, puis la photo surgit dessus, l'une après l'autre, une fois la page
 * à l'écran ; illisible, le rond disparaît.
 */
const Visage = ({ src, rang, dejaLa }: { src: string | null; rang: number; dejaLa?: boolean }) => {
  const [etat, setEtat] = useState<"attente" | "chargee" | "illisible">("attente");
  const affichee = usePageAffichee();
  if (etat === "illisible") return null;
  return (
    <span className={`${CLASSES_VISAGE} ${dejaLa ? "" : ENTREE_ROND}`} style={retard(rang * RETARD_ROND_MS)}>
      <User className="size-4" />
      {src && (
        <img
          src={src}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setEtat("chargee")}
          onError={() => setEtat("illisible")}
          style={retard(rang * RETARD_PHOTO_MS)}
          className={`absolute inset-0 size-full rounded-full bg-emerald-100 object-cover dark:bg-emerald-950 ${etat === "chargee" && affichee ? "motion-safe:animate-pose-photo" : "opacity-0"}`}
        />
      )}
    </span>
  );
};

const Logo = ({ src, nom, attente }: { src: string; nom: string; attente: number }) => {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <span title={nom} className={`${CLASSES_LOGO} ${ENTREE_ROND}`} style={retard(attente)}>
      <img src={src} alt={nom} decoding="async" referrerPolicy="no-referrer" onError={() => setVisible(false)} className="size-full object-contain" />
    </span>
  );
};

const CLASSES_LIGNE =
  "group mt-5 inline-flex max-w-full flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-2 rounded-2xl px-2 py-1.5 text-sm sm:text-base text-gray-700 dark:text-gray-300 [@media(max-height:820px)]:mt-4";

/** Même place que la ligne remplie, pour que rien ne bouge quand elle arrive. */
const LigneEnAttente = () => (
  <div className={CLASSES_LIGNE} aria-hidden="true">
    <span className="flex">{Array.from({ length: MAX_VISAGES }, (_, i) => <Visage key={i} src={null} rang={i} />)}</span>
    <span className="h-4 w-36 rounded-full bg-gray-900/5 dark:bg-white/10" />
    <span className="flex flex-wrap gap-2">{Array.from({ length: 4 }, (_, i) => <span key={i} className={CLASSES_LOGO} />)}</span>
  </div>
);

/**
 * Sous les boutons du hero : « Rejoins 610 membres venus de [logos] » (visiteur, lien vers l'inscription)
 * ou « 610 membres venus de [logos] » (membre connecté). Photos sans nom ; rien sans la migration.
 * Le nombre et les logos sont dans la page préparée pendant la build : la ligne est là dès l'arrivée, seules les
 * photos des membres se posent ensuite, à la place des silhouettes. Tout arrive en cascade : ronds, texte, logos.
 */
export const LigneCommunaute = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { session } = useAuth();
  const [preparee] = useState(communautePreparee);
  const { data: recue, isPending } = useQuery({
    queryKey: ["accueil-communaute"],
    queryFn: chargerCommunauteAccueil,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  const data = recue === undefined ? preparee : recue;
  // Les silhouettes de `LigneEnAttente` étaient déjà à l'écran : elles ne refont pas leur entrée.
  const [enAttente] = useState(!data);
  if (!data) return isPending ? <LigneEnAttente /> : null;

  const visages = visagesAffiches(data);
  const ecoles = listeEcoles(data.ecoles, langue);
  const debutTexte = enAttente ? 0 : visages.length * RETARD_ROND_MS;
  const contenu: ReactNode = (
    <>
      {visages.length > 0 && (
        <span className="flex" aria-hidden="true">
          {visages.map((src, i) => <Visage key={i} src={src} rang={i} dejaLa={enAttente} />)}
        </span>
      )}
      <span className={ENTREE_TEXTE} style={retard(debutTexte)}>
        {session ? null : `${t("accueil.communaute.rejoins")} `}
        <strong className="font-extrabold tabular-nums text-foreground">{nombreCompact(data.nbMembres, langue)}</strong>{" "}
        {t("accueil.communaute.membres", { count: data.nbMembres })}
      </span>
      {data.ecoles.length > 0 && (
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <span className={ENTREE_TEXTE} style={retard(debutTexte + 120)}>{t("accueil.communaute.venusDe")}</span>
          <span className="flex flex-wrap gap-2" aria-hidden="true">
            {data.ecoles.map((e, i) => <Logo key={e.logo_url} src={e.logo_url} nom={e.sigle ?? e.nom} attente={debutTexte + 220 + i * RETARD_ROND_MS} />)}
          </span>
        </span>
      )}
    </>
  );
  const libelle = data.ecoles.length > 0
    ? t(session ? "accueil.communaute.libelleMembreEcoles" : "accueil.communaute.libelleEcoles", { nombre: data.nbMembres, ecoles })
    : t(session ? "accueil.communaute.libelleMembre" : "accueil.communaute.libelle", { nombre: data.nbMembres });

  return session ? (
    <p className={CLASSES_LIGNE} aria-label={libelle}>{contenu}</p>
  ) : (
    <Link to={routes.inscription} aria-label={libelle} data-communaute={typeof document === "undefined" ? communauteEnJson(data) : undefined} className={`${CLASSES_LIGNE} transition-colors hover:bg-white/70 dark:hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600`}>
      {contenu}
      <ArrowRight
        aria-hidden="true"
        style={retard(debutTexte + 220 + data.ecoles.length * RETARD_ROND_MS)}
        className={`${ENTREE_TEXTE} size-4 text-emerald-700 dark:text-emerald-400 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5`}
      />
    </Link>
  );
};

import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { NombreAnime } from "@/components/accueil/NombreAnime";
import { useAuth } from "@/contexte/ContexteAuth";
import { useLangue } from "@/hooks/use-langue";
import { chargerCommunauteAccueil, listeEcoles, nombreCompact, visagesAffiches } from "@/lib/accueil-communaute";
import { routes } from "@/lib/routes";

/** Rond qui arrive en glissant ; `retard` en secondes. Une image qui ne se charge pas disparaît. */
const Rond = ({ src, alt, retard, logo }: { src: string; alt: string; retard: number; logo?: boolean }) => {
  const [visible, setVisible] = useState(true);
  if (!visible) return null;
  return (
    <motion.span
      initial={{ opacity: 0, y: 8, scale: 0.8 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, delay: retard }}
      title={logo ? alt : undefined}
      className={
        logo
          ? // Logos côte à côte, sans chevauchement : ils doivent rester lisibles.
            "inline-grid place-items-center size-10 rounded-xl bg-white p-1 shadow-sm ring-1 ring-border transition-transform duration-300 group-hover:-translate-y-0.5"
          : "-ms-2.5 first:ms-0 group-hover:-ms-1 group-hover:first:ms-0 transition-[margin] duration-300 inline-grid place-items-center size-8 rounded-full overflow-hidden ring-[2.5px] ring-background bg-muted"
      }
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setVisible(false)}
        className={logo ? "size-full object-contain" : "size-full object-cover"}
      />
    </motion.span>
  );
};

/**
 * Sous les boutons du hero : « Rejoins 610 membres venus de [logos] » (visiteur, lien vers l'inscription)
 * ou « 610 membres venus de [logos] » (membre connecté). Photos sans nom ; rien sans la migration.
 */
export const LigneCommunaute = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { session } = useAuth();
  const mouvementReduit = useReducedMotion();
  const { data } = useQuery({
    queryKey: ["accueil-communaute"],
    queryFn: chargerCommunauteAccueil,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  if (!data) return null;

  const visages = visagesAffiches(data);
  const pas = mouvementReduit ? 0 : 0.09;
  const debutLogos = mouvementReduit ? 0 : visages.length * pas + 0.15;
  const ecoles = listeEcoles(data.ecoles, langue);
  const nombre = <strong className="font-extrabold text-foreground"><NombreAnime valeur={data.nbMembres} format={nombreCompact} /></strong>;
  const contenu = (
    <>
      {visages.length > 0 && (
        <span className="flex" aria-hidden="true">
          {visages.map((src, i) => <Rond key={src} src={src} alt="" retard={i * pas} />)}
        </span>
      )}
      <span>
        {session ? null : `${t("accueil.communaute.rejoins")} `}
        {nombre} {t("accueil.communaute.membres", { count: data.nbMembres })}
      </span>
      {data.ecoles.length > 0 && (
        <span className="inline-flex items-center gap-2 text-muted-foreground">
          <span>{t("accueil.communaute.venusDe")}</span>
          <span className="flex flex-wrap gap-2" aria-hidden="true">
            {data.ecoles.map((e, i) => <Rond key={e.logo_url} src={e.logo_url} alt={e.sigle ?? e.nom} retard={debutLogos + i * pas} logo />)}
          </span>
        </span>
      )}
    </>
  );
  const libelle = data.ecoles.length > 0
    ? t(session ? "accueil.communaute.libelleMembreEcoles" : "accueil.communaute.libelleEcoles", { nombre: data.nbMembres, ecoles })
    : t(session ? "accueil.communaute.libelleMembre" : "accueil.communaute.libelle", { nombre: data.nbMembres });
  const classes = "group mt-5 inline-flex max-w-full flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-2 rounded-2xl px-2 py-1.5 text-sm sm:text-base text-gray-700 dark:text-gray-300 [@media(max-height:820px)]:mt-4";

  return session ? (
    <p className={classes} aria-label={libelle}>{contenu}</p>
  ) : (
    <Link to={routes.inscription} aria-label={libelle} className={`${classes} transition-colors hover:bg-white/70 dark:hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-emerald-600`}>
      {contenu}
      <ArrowRight aria-hidden="true" className="size-4 text-emerald-700 dark:text-emerald-400 transition-transform group-hover:translate-x-0.5 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5" />
    </Link>
  );
};

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { MiniatureDonnee } from "@/components/MiniatureDonnee";
import { useLangue } from "@/hooks/use-langue";
import { DONNEES_UTILISEES, type DonneeUtilisee } from "@/lib/carte-twiza";
import { chargerCatalogue } from "@/lib/catalogue";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";

/** Donnée du catalogue d'où vient une information (catalogue déjà en cache sur le reste du site). */
const useDonneeUtilisee = (utilisee: DonneeUtilisee) => {
  const { data } = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const slug = DONNEES_UTILISEES[utilisee];
  return { slug, donnee: data?.find((donnee) => donnee.slug === slug) };
};

/** Image de la donnée, vers sa fiche ; sa place est gardée tant que le catalogue n'est pas là. */
export const ImageDonneeUtilisee = ({ utilisee }: { utilisee: DonneeUtilisee }) => {
  const langue = useLangue();
  const { slug, donnee } = useDonneeUtilisee(utilisee);
  if (!donnee) return <span className="h-9 w-[60px] shrink-0 rounded-md bg-muted" aria-hidden />;
  const titre = texteTraduit(donnee.titre, langue);
  return (
    <Link to={routes.donnee(slug)} title={titre} aria-label={titre} className="mt-0.5 flex shrink-0 rounded-md transition-opacity hover:opacity-80">
      <MiniatureDonnee donnee={donnee} />
    </Link>
  );
};

/** Une ligne du calcul : l'image de la donnée utilisée, ce qu'on regarde, son nom et les points. */
export const LigneBareme = ({ utilisee, points }: { utilisee: DonneeUtilisee; points: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const { slug, donnee } = useDonneeUtilisee(utilisee);
  return (
    <li>
      <Link
        to={routes.donnee(slug)}
        className="group flex h-full items-center gap-4 rounded-2xl border border-gray-200/80 bg-white p-3 shadow-sm transition-colors hover:border-emerald-600/50 dark:border-white/10 dark:bg-gray-800"
      >
        {donnee ? <MiniatureDonnee donnee={donnee} className="h-[4.5rem] w-[7.5rem] rounded-xl" /> : <span className="h-[4.5rem] w-[7.5rem] shrink-0 rounded-xl bg-muted" aria-hidden />}
        <span className="min-w-0 flex-1">
          <span className="block font-semibold leading-snug">{t(`nettoyage.bareme.${utilisee}`)}</span>
          <span className="block text-sm font-bold text-emerald-700 dark:text-emerald-400">{points}</span>
          <span className="mt-1 line-clamp-2 min-h-4 text-xs text-muted-foreground group-hover:underline">
            {donnee && texteTraduit(donnee.titre, langue)}
          </span>
          {utilisee === "feu" && <span className="block text-xs text-muted-foreground">{t("nettoyage.bareme.feuFichier")}</span>}
        </span>
      </Link>
    </li>
  );
};

import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronRight } from "lucide-react";
import { MiseEnPage } from "@/components/MiseEnPage";
import { EtatErreur } from "@/components/EtatErreur";
import { CarteDonnee, CarteDonneeSquelette } from "@/components/catalogue/CarteDonnee";
import { useThematiques } from "@/hooks/use-thematiques";
import { useLangue } from "@/hooks/use-langue";
import { apparenceCategorie } from "@/lib/apparence";
import { jsonLdFilAriane } from "@/lib/donnees-structurees";
import { routes } from "@/lib/routes";
import { donneesParPopularite } from "@/lib/thematiques";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";
import PageNonTrouvee from "./PageNonTrouvee";

/** /themes/:categorie : toutes les données d'une thématique (« Données de santé en Algérie »), les plus téléchargées d'abord. */
const PageThematique = () => {
  const { categorie: slug = "" } = useParams();
  const { t } = useTranslation();
  const langue = useLangue();
  const { thematiques, chargement, erreur, reessayer } = useThematiques(Infinity);
  const thematique = thematiques.find(({ categorie }) => categorie.slug === slug);

  if (!thematique && !chargement && !erreur) return <PageNonTrouvee />;

  const nom = thematique ? texteTraduit(thematique.categorie.nom, langue) : "";
  const donnees = donneesParPopularite(thematique?.exemples ?? []);
  const exemples = donnees.slice(0, 3).map((donnee) => texteTraduit(donnee.titre, langue));
  const titre = thematique ? t("thematiques.page.titre", { nom }) : t("thematiques.titre");
  const autres = thematiques.filter((autre) => autre !== thematique);

  return (
    <MiseEnPage
      titre={titre}
      titreMeta={thematique ? t("thematiques.page.metaTitre", { nom }) : undefined}
      sousTitre={thematique ? `${t("thematiques.nbDonnees", { count: thematique.nb })} · ${t("thematiques.page.sousTitre")}` : undefined}
      description={thematique ? t("thematiques.page.description", { nom, exemples: exemples.join(langue === "ar" ? "، " : ", ") }) : undefined}
      donneesStructurees={
        thematique
          ? jsonLdFilAriane([
              { nom: t("thematiques.titre"), chemin: routes.thematiques },
              { nom, chemin: routes.thematique(slug) },
            ])
          : undefined
      }
      chemin={routes.thematique(slug)}
      largeur="large"
      avant={
        <nav aria-label={t("thematiques.page.filAriane")} className="flex items-center gap-1 text-sm text-muted-foreground">
          <Link to={routes.thematiques} className="hover:text-foreground hover:underline">
            {t("thematiques.titre")}
          </Link>
          <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
          <span aria-current="page">{nom}</span>
        </nav>
      }
    >
      {erreur ? (
        <EtatErreur message={t("catalogue.erreur")} onReessayer={reessayer} />
      ) : (
        <div className={cn("grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3", chargement && "min-h-[100svh] content-start")} aria-busy={chargement}>
          {chargement
            ? Array.from({ length: 6 }, (_, indice) => <CarteDonneeSquelette key={indice} />)
            : donnees.map((donnee) => <CarteDonnee key={donnee.slug} donnee={donnee} categorie={thematique?.categorie} />)}
        </div>
      )}

      {thematique && autres.length > 0 && (
        <section aria-labelledby="autres-thematiques" className="mt-12">
          <h2 id="autres-thematiques" className="mb-4 text-lg font-semibold">
            {t("thematiques.page.autres")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {autres.map(({ categorie, nb }) => {
              const { icone: Icone } = apparenceCategorie(categorie.icone);
              return (
                <li key={categorie.slug}>
                  <Link
                    to={routes.thematique(categorie.slug)}
                    className="inline-flex items-center gap-2 rounded-full border border-gray-200/80 bg-white px-3.5 py-2 text-sm font-medium transition-colors hover:border-emerald-500/50 hover:text-emerald-700 dark:border-white/10 dark:bg-gray-800 dark:hover:text-emerald-400"
                  >
                    <Icone className="h-4 w-4 text-muted-foreground" aria-hidden />
                    {texteTraduit(categorie.nom, langue)}
                    <span className="text-muted-foreground">{nb}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </MiseEnPage>
  );
};

export default PageThematique;

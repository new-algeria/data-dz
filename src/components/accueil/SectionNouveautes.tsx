import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { CarteDonnee, CarteDonneeSquelette } from "@/components/catalogue/CarteDonnee";
import { CaseRangee, RangeeCatalogue } from "@/components/catalogue/RangeeCatalogue";
import { CarteNettoyageCatalogue } from "@/components/nettoyage/CarteNettoyageCatalogue";
import { CATEGORIE_NETTOYAGE, NOUVEAUTE_NETTOYAGE } from "@/lib/carte-twiza";
import { chargerCatalogue, chargerCategories } from "@/lib/catalogue";
import { dernieresNouveautes, seuilNouveautes } from "@/lib/recents";
import { noterPosition } from "@/lib/navigation-catalogue";
import { routes } from "@/lib/routes";

/**
 * « Nouveau sur data-dz », entre le hero et « Ma wilaya en chiffres » : les dernières données ajoutées au catalogue
 * (après l'import initial), en une rangée qui défile. Mêmes clés React Query que le catalogue : aucune requête en plus.
 */
export const SectionNouveautes = () => {
  const { t } = useTranslation();
  const catalogue = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const categories = useQuery({ queryKey: ["categories"], queryFn: chargerCategories, staleTime: 60 * 60 * 1000 });
  const nouveautes = useMemo(
    () => (catalogue.data ? dernieresNouveautes([...catalogue.data, NOUVEAUTE_NETTOYAGE], seuilNouveautes(catalogue.data)) : []),
    [catalogue.data]
  );
  const categoriesParSlug = useMemo(() => new Map((categories.data ?? []).map((cat) => [cat.slug, cat])), [categories.data]);

  if (catalogue.isError || (catalogue.isSuccess && nouveautes.length === 0)) return null;

  return (
    <section
      aria-labelledby="titre-nouveautes"
      className="px-4 pb-2 pt-14"
      // Retour d'une fiche ouverte ici : même défilement (la position est restaurée par le catalogue).
      onClickCapture={(evenement) => {
        if ((evenement.target as HTMLElement).closest("[data-carte-catalogue] a")) {
          noterPosition({ recherche: window.location.search, nbVisibles: 0, defilement: window.scrollY });
        }
      }}
    >
      <div className="mx-auto max-w-7xl">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <motion.div initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }}>
            <h2 id="titre-nouveautes" className="flex items-center gap-2 text-3xl font-bold">
              <Sparkles className="h-7 w-7 shrink-0 text-amber-500" aria-hidden />
              {t("accueil.nouveautes.titre")}
            </h2>
            <p className="mt-1 text-muted-foreground">{t("accueil.nouveautes.sousTitre")}</p>
          </motion.div>
          <Button asChild variant="outline" className="hidden gap-2 rounded-full sm:inline-flex dark:bg-transparent">
            <Link to={routes.catalogue}>
              {t("accueil.nouveautes.toutLeCatalogue")}
              <ArrowRight className="h-4 w-4 rtl:rotate-180" aria-hidden />
            </Link>
          </Button>
        </div>
        <RangeeCatalogue titre={<span className="sr-only">{t("accueil.nouveautes.titre")}</span>}>
          {catalogue.isPending
            ? Array.from({ length: 4 }, (_, indice) => (
                <CaseRangee key={indice}>
                  <CarteDonneeSquelette />
                </CaseRangee>
              ))
            : nouveautes.map((donnee) => (
                <CaseRangee key={donnee.slug}>
                  {!("titre" in donnee) ? (
                    <CarteNettoyageCatalogue categorie={categoriesParSlug.get(CATEGORIE_NETTOYAGE)} />
                  ) : (
                    <div data-carte-catalogue className="h-full">
                      <CarteDonnee donnee={donnee} categorie={donnee.categorie_slug ? categoriesParSlug.get(donnee.categorie_slug) : undefined} />
                    </div>
                  )}
                </CaseRangee>
              ))}
        </RangeeCatalogue>
      </div>
    </section>
  );
};

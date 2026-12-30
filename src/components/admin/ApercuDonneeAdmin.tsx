import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Info } from "lucide-react";
import { EtatErreur } from "@/components/EtatErreur";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ContexteApercu } from "@/contexte/ContexteApercu";
import { chargerFicheApercu, type StatutDonnee } from "@/lib/admin-donnees";
import { routes } from "@/lib/routes";
import { ContenuFiche, SqueletteFiche } from "@/pages/FicheDonnee";

/** Posée en bas de l'écran, au-dessus de « Télécharger » sur téléphone : la fiche garde sa mise en page exacte. */
const PastilleApercu = ({ statut }: { statut: StatutDonnee }) => {
  const { t } = useTranslation();
  return (
    <div
      role="status"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] start-4 max-sm:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex h-12 items-center rounded-full border border-amber-300 bg-amber-50 text-sm font-semibold text-amber-950 shadow-lg dark:border-amber-400/40 dark:bg-amber-950 dark:text-amber-100"
    >
      <Link
        to={routes.adminDonnees}
        title={t("adminDonnees.apercuPrive.retour")}
        aria-label={t("adminDonnees.apercuPrive.retour")}
        className="flex h-full items-center rounded-s-full pe-2 ps-4 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-amber-900"
      >
        <ArrowLeft className="h-5 w-5 rtl:rotate-180" aria-hidden />
      </Link>
      <span className="whitespace-nowrap">{t("adminDonnees.apercuPrive.pastille", { statut: t(`adminDonnees.statuts.${statut}`) })}</span>
      <Popover>
        <PopoverTrigger
          aria-label={t("adminDonnees.apercuPrive.enSavoirPlus")}
          className="flex h-full items-center rounded-e-full pe-4 ps-2 hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:hover:bg-amber-900"
        >
          <Info className="h-5 w-5" aria-hidden />
        </PopoverTrigger>
        <PopoverContent side="top" align="start" className="text-sm leading-relaxed">
          {t("adminDonnees.apercuPrive.indication")}
        </PopoverContent>
      </Popover>
    </div>
  );
};

/**
 * Aperçu d'une donnée non publiée : la fiche publique elle-même (`ContenuFiche`), lue par les routes de l'équipe.
 * Rien n'est imité ici : ce qui change sur la fiche change aussi dans l'aperçu.
 */
export const ApercuDonneeAdmin = () => {
  const { t } = useTranslation();
  const { slug = "" } = useParams();
  const requete = useQuery({
    queryKey: ["admin", "donnees", "apercu", slug],
    queryFn: () => chargerFicheApercu(slug),
    enabled: Boolean(slug),
    // Les adresses des fichiers valent une heure : relues avant, au retour sur l'onglet.
    staleTime: 50 * 60 * 1000,
    retry: false,
  });

  // Publiée entre-temps : sa vraie fiche vaut mieux qu'un aperçu.
  if (requete.data?.statut === "publie") return <Navigate to={routes.donnee(slug)} replace />;

  return (
    <ContexteApercu.Provider value>
      <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100 transition-colors">
        <Navbar donnee={requete.data?.donnee} />
        <main className="flex-grow">
          {requete.data ? (
            <ContenuFiche donnee={requete.data.donnee} />
          ) : (
            <>
              <CustomMetaTags title={t("adminDonnees.apercuPrive.titre")} description={t("adminDonnees.apercuPrive.indication")} path={null} indexable={false} />
              {requete.isError ? (
                <div className="container mx-auto space-y-6 px-4 pb-12 pt-28 text-center">
                  <EtatErreur message={t("adminDonnees.apercuPrive.erreur")} onReessayer={() => requete.refetch()} />
                  <Button variant="outline" asChild>
                    <Link to={routes.adminDonnees}>
                      <ArrowLeft className="rtl:rotate-180" aria-hidden />
                      {t("adminDonnees.apercuPrive.retour")}
                    </Link>
                  </Button>
                </div>
              ) : (
                <SqueletteFiche />
              )}
            </>
          )}
        </main>
        <Footer />
      </div>
      {requete.data && <PastilleApercu statut={requete.data.statut} />}
    </ContexteApercu.Provider>
  );
};

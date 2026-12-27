import { useTranslation } from "react-i18next";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { PageIntrouvable } from "@/components/PageIntrouvable";

/** Adresse inconnue : dit clairement que la page n'existe pas, au lieu de renvoyer à l'accueil (Google y verrait une fausse page). */
const PageNonTrouvee = () => {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags title={t("introuvable.metaTitre")} description={t("introuvable.texte")} path={null} indexable={false} />
      <Navbar />
      <main className="flex-1 pt-16">
        <PageIntrouvable titre={t("introuvable.titre")} texte={t("introuvable.texte")} />
      </main>
      <Footer />
    </div>
  );
};

export default PageNonTrouvee;

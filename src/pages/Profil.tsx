import { useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Pencil, Settings, Share2 } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import Footer from "@/components/Footer";
import { CustomMetaTags } from "@/components/MetaTags";
import { BadgesMembre } from "@/components/membres/BadgesMembre";
import { EnTeteMembre } from "@/components/membres/FicheMembre";
import { FenetreEcole } from "@/components/ecole/FenetreEcole";
import { ProgressionOrnement } from "@/components/ornement/ProgressionOrnement";
import { Fenetre } from "@/components/profil/Fenetre";
import { FenetreReglages } from "@/components/profil/FenetreReglages";
import { FormulaireProfil } from "@/components/profil/FormulaireProfil";
import { OngletsProfil } from "@/components/profil/OngletsProfil";
import { PhotoModifiable } from "@/components/profil/PhotoModifiable";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexte/ContexteAuth";
import { routes } from "@/lib/routes";

const ROND =
  "inline-flex h-11 w-11 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-700 shadow-sm transition-colors hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:border-white/10 dark:bg-gray-800 dark:text-gray-200 dark:hover:text-emerald-400";

/**
 * Mon profil : l'en-tête que voient les autres (même composant que la page publique), avec de quoi le modifier,
 * puis les badges et trois onglets. Tout ce qui se règle s'ouvre dans une fenêtre, jamais au milieu de la page.
 */
const Profil = () => {
  const { t } = useTranslation();
  const { profil, chargementProfil } = useAuth();
  const [fenetre, setFenetre] = useState<"profil" | "ecole" | "reglages" | null>(null);
  const fermer = () => setFenetre(null);

  const partager = async (pseudo: string) => {
    const url = `${window.location.origin}${routes.membre(pseudo)}`;
    try {
      if (navigator.share) await navigator.share({ title: `@${pseudo} - data-dz`, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success(t("profil.lienCopie"));
      }
    } catch {
      // Partage annulé ou presse-papiers refusé : rien à faire.
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gray-50 dark:bg-gray-900">
      <CustomMetaTags title={`${t("profil.titre")} - data-dz`} description={t("profil.titre")} path={routes.profil} />
      <Navbar />
      <main className="flex-1">
        {chargementProfil || !profil ? (
          <div className="container mx-auto max-w-3xl space-y-5 px-4 pb-16 pt-24" aria-busy="true">
            <Skeleton className="h-24 w-24 rounded-full" />
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-11 rounded-xl" />
            <Skeleton className="h-40 rounded-2xl" />
          </div>
        ) : (
          <>
            <EnTeteMembre
              membre={profil}
              surPhoto={<PhotoModifiable profil={profil} />}
              onEcole={() => setFenetre("ecole")}
              onBio={() => setFenetre("profil")}
              actions={
                <>
                  <Button type="button" variant="outline" onClick={() => setFenetre("profil")} className="hidden h-11 gap-2 rounded-full bg-white sm:inline-flex dark:bg-gray-800">
                    <Pencil className="h-4 w-4" aria-hidden />
                    {t("profil.modifier")}
                  </Button>
                  <button type="button" onClick={() => void partager(profil.pseudo)} className={ROND} aria-label={t("profil.partager")} title={t("profil.partager")}>
                    <Share2 className="h-5 w-5" aria-hidden />
                  </button>
                  <button type="button" onClick={() => setFenetre("reglages")} className={ROND} aria-label={t("profil.reglages")} title={t("profil.reglages")}>
                    <Settings className="h-5 w-5" aria-hidden />
                  </button>
                </>
              }
            >
              <Button type="button" variant="outline" onClick={() => setFenetre("profil")} className="mt-4 h-11 w-full gap-2 rounded-xl bg-white sm:hidden dark:bg-gray-800">
                <Pencil className="h-4 w-4" aria-hidden />
                {t("profil.modifier")}
              </Button>
            </EnTeteMembre>
            {/* Marge du bas : la place du fennec du pied de page. */}
            <div className="container mx-auto max-w-3xl space-y-5 px-4 pb-28 pt-1">
              <ProgressionOrnement profil={profil} />
              <BadgesMembre membre={profil} soi />
              <OngletsProfil profil={profil} />
            </div>
            <Fenetre ouverte={fenetre === "profil"} onFermer={fermer} titre={t("profil.modifier")}>
              <FormulaireProfil key={profil.id} profil={profil} onEnregistre={fermer} />
            </Fenetre>
            <FenetreEcole idMembre={profil.id} ouverte={fenetre === "ecole"} onFermer={fermer} />
            <FenetreReglages profil={profil} ouverte={fenetre === "reglages"} onFermer={fermer} />
          </>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default Profil;

import { Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { modele3DWilaya, SLUG_VILLES_3D } from "@/lib/batiments-3d";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { routes } from "@/lib/routes";
import type { ResumeDonnee } from "@/lib/types";

const Visionneuse3D = lazyAvecRechargement(() => import("@/components/fiche/visuel3d/Visionneuse3D"));

/**
 * « Alger en 3D » sur la page d'une wilaya : la visionneuse de la fiche, sur sa seule ville. Titre, texte, image et lien
 * sont dans la page préparée ; la scène n'est chargée qu'au clic. Rien tant que la donnée n'est pas publiée.
 */
export const VilleEn3D = ({ code, catalogue }: { code: string; catalogue: ResumeDonnee[] | undefined }) => {
  const { t } = useTranslation();
  const donnee = catalogue?.find(({ slug }) => slug === SLUG_VILLES_3D);
  const modele = donnee && modele3DWilaya(code, donnee.ressources);
  if (!modele) return null;
  const ville = t(`modele3d.villes.${modele.ville}`);

  return (
    <section className="mt-12" aria-labelledby="titre-3d">
      <h2 id="titre-3d" className="text-2xl font-bold tracking-tight md:text-3xl">
        {t("modele3d.titre", { ville })}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("wilayas.ville3d.texte")}{" "}
        <Link to={routes.donnee(SLUG_VILLES_3D)} className="font-semibold text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400">
          {t("wilayas.ville3d.lien")}
        </Link>
      </p>
      <div className="mt-5 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm md:p-5 dark:border-white/10 dark:bg-gray-800">
        <Suspense fallback={<div className="h-[520px] md:h-[640px]" />}>
          <Visionneuse3D key={modele.ville} modeles={[modele]} source={donnee.sources?.nom ?? null} sansTitre />
        </Suspense>
      </div>
    </section>
  );
};

import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { NombreAnime } from "@/components/accueil/NombreAnime";
import { chargerStatistiques } from "@/lib/catalogue";

/** Quatre grands chiffres ; données et lignes lues dans `/v1/stats`, masquées si l'API ne répond pas. */
export const ChiffresApi = () => {
  const { t } = useTranslation();
  const { data } = useQuery({ queryKey: ["statistiques"], queryFn: chargerStatistiques });
  const chiffres: { cle: string; valeur: ReactNode }[] = [
    ...(data ? [{ cle: "donnees", valeur: <NombreAnime valeur={data.nbDonnees} /> }, { cle: "lignes", valeur: <NombreAnime valeur={data.totalLignes} /> }] : []),
    { cle: "cle", valeur: 0 },
    { cle: "formats", valeur: 4 },
  ];
  return (
    <section aria-label={t("pageApi.chiffres.titre")} className="px-4 pb-6">
      <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 border-t border-white/10 pt-10 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none">
        {chiffres.map(({ cle, valeur }) => (
          <div key={cle} className="flex flex-col-reverse justify-end">
            <dt className="mt-1 text-sm text-violet-100/75">{t(`pageApi.chiffres.${cle}`)}</dt>
            <dd className="text-4xl font-semibold tracking-tight text-white sm:text-6xl [&>span]:[font-variant-numeric:normal]">{valeur}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

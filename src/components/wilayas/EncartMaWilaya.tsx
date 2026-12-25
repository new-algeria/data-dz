import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight } from "lucide-react";
import { routes } from "@/lib/routes";

/** Encart de l'accueil (sous les thématiques) : mène à « Ma wilaya en chiffres ». La carte est un petit fichier SVG du site (4 Ko), sans appel à l'API. */
export const EncartMaWilaya = () => {
  const { t } = useTranslation();
  return (
    <section className="px-4 pb-4 pt-10" aria-labelledby="titre-encart-wilaya">
      <div className="mx-auto max-w-7xl">
        <Link
          to={routes.wilayas}
          className="group grid grid-cols-1 items-center gap-x-6 gap-y-4 overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 to-emerald-800 p-6 text-white shadow-lg transition-transform hover:-translate-y-0.5 min-[480px]:grid-cols-[auto_minmax(0,1fr)] md:p-8 lg:grid-cols-[auto_minmax(0,1fr)_auto]"
        >
          <img
            src="/cartes/algerie-wilayas-blanc.svg"
            alt=""
            width={308}
            height={306}
            loading="lazy"
            decoding="async"
            className="h-28 w-auto -rotate-[10deg] drop-shadow-lg transition-transform duration-500 ease-out group-hover:-rotate-3 group-hover:scale-105 motion-reduce:transition-none min-[480px]:row-span-2 min-[480px]:h-36 lg:-my-4 lg:row-span-1"
          />
          <span className="min-w-0 min-[480px]:self-end lg:self-center">
            <span id="titre-encart-wilaya" className="block text-2xl font-bold md:text-3xl">
              {t("wilayas.encartTitre")}
            </span>
            <span className="mt-1 block text-emerald-50/90">{t("wilayas.encartTexte")}</span>
          </span>
          <span className="inline-flex items-center justify-self-start min-[480px]:self-start lg:self-center gap-2 rounded-full bg-white px-5 py-3 font-semibold text-emerald-800 shadow-sm transition-colors group-hover:bg-emerald-50">
            {t("wilayas.encartBouton")}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden />
          </span>
        </Link>
      </div>
    </section>
  );
};

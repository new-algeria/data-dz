import { ArrowRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { LogoTwiza } from "@/components/nettoyage/LogoTwiza";
import { COULEURS_PRIORITE, PRIORITES } from "@/lib/carte-twiza";
import { routes } from "@/lib/routes";

/** Encart de l'accueil : mène à la carte des dépôts à nettoyer. L'image est un simple fond de carte, sans aucun signalement (dépôt public, données de Twiza). */
export const EncartNettoyage = () => {
  const { t } = useTranslation();
  return (
    <section className="px-4 pb-4 pt-6" aria-labelledby="titre-encart-nettoyage">
      <div className="mx-auto max-w-7xl">
        <Link
          to={routes.nettoyage}
          className="group grid grid-cols-1 overflow-hidden rounded-3xl border border-gray-200/80 bg-white shadow-sm transition-transform hover:-translate-y-0.5 motion-reduce:transition-none md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] dark:border-white/10 dark:bg-gray-800"
        >
          <span className="flex min-w-0 flex-col p-6 md:p-8">
            <span id="titre-encart-nettoyage" className="text-2xl font-bold tracking-tight md:text-3xl">
              {t("nettoyage.titre")}
            </span>
            <span className="mt-2 text-muted-foreground">{t("nettoyage.encartTexte")}</span>
            <span className="mt-5 inline-flex items-center gap-2 self-start rounded-full bg-emerald-700 px-5 py-3 font-semibold text-white transition-colors group-hover:bg-emerald-800">
              {t("nettoyage.encartBouton")}
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" aria-hidden />
            </span>
            <span className="mt-6 flex items-center gap-2 text-sm text-muted-foreground md:mt-auto md:pt-6">
              {t("nettoyage.partenariat")}
              <LogoTwiza className="h-9 dark:h-10" />
            </span>
          </span>
          <span className="relative order-first block aspect-[16/9] md:order-none md:aspect-auto md:min-h-[17rem]">
            <img src="/cartes/nettoyage-apercu.webp" alt="" width={1200} height={600} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            <span className="absolute start-4 top-4 flex flex-col items-start gap-1.5">
              {PRIORITES.map((priorite) => (
                <span key={priorite} className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-gray-900 shadow">
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: COULEURS_PRIORITE[priorite] }} aria-hidden />
                  {t(`nettoyage.priorite.${priorite}`)}
                </span>
              ))}
            </span>
            <span className="absolute bottom-1.5 right-2 rounded bg-white/85 px-1.5 text-[11px] text-gray-700" dir="ltr">
              © OpenStreetMap
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
};

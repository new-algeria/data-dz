import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { useLangue } from "@/hooks/use-langue";
import { chargerRamadan, climatWilaya, couleurTemperature, moisExtremes, placeTemperature, ramadanAVenir } from "@/lib/climat-wilayas";
import { routes } from "@/lib/routes";

/**
 * « Le climat d'ici » : les douze mois (de la nuit à l'après-midi) et quelques repères, propres à chaque wilaya.
 * Moyennes fournies avec le site ; seule l'heure de l'iftar est lue dans l'API (69 lignes, une fois par visite).
 */
export const ClimatWilaya = ({ code, nom }: { code: string; nom: string }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const climat = climatWilaya(code);
  const { data: ramadans } = useQuery({ queryKey: ["ramadan-wilayas"], queryFn: chargerRamadan, staleTime: Infinity, retry: 1 });
  if (!climat) return null;

  const locale = langue === "ar" ? "ar-DZ" : langue;
  const nombre = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  const mois = (indice: number, style: "long" | "short" | "narrow") => new Intl.DateTimeFormat(locale, { month: style, timeZone: "UTC" }).format(Date.UTC(2026, indice, 15));
  const { chaud, froid } = moisExtremes(climat);
  const ramadan = ramadanAVenir(ramadans, code);
  const ecart = ramadan?.decalage_iftar_alger_minutes ?? 0;
  const detailIftar = () => {
    // À Alger, l'écart avec Alger n'a pas de sens : on donne la date prévue.
    if (Number(code) === 16 && ramadan) {
      return t("wilayas.climat.iftarDate", {
        date: new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(ramadan.premier_jour)),
      });
    }
    if (ecart === 0) return t("wilayas.climat.iftarMeme");
    return t(ecart > 0 ? "wilayas.climat.iftarApres" : "wilayas.climat.iftarAvant", { minutes: nombre.format(Math.abs(ecart)) });
  };

  return (
    <section className="mt-12" aria-labelledby="titre-climat">
      <h2 id="titre-climat" className="text-2xl font-bold tracking-tight md:text-3xl">
        {t("wilayas.climat.titre", { nom })}
      </h2>
      <div className="mt-5 grid grid-cols-1 overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm lg:grid-cols-[1.15fr_1fr] dark:border-white/10 dark:bg-gray-800">
        <figure className="p-5 md:p-6">
          <figcaption className="text-sm text-muted-foreground">{t("wilayas.climat.graphique")}</figcaption>
          <ol className="mt-4 grid grid-cols-12 gap-1 sm:gap-2">
            {climat.jour.map((jour, indice) => {
              const nuit = climat.nuit[indice];
              return (
                <li key={indice} className="flex flex-col items-center" aria-label={t("wilayas.climat.mois", { mois: mois(indice, "long"), nuit, jour })}>
                  <span className="relative block h-44 w-full" aria-hidden>
                    <span
                      className="absolute inset-x-0 mx-auto flex w-full max-w-[26px] flex-col items-center justify-between"
                      style={{ bottom: `${placeTemperature(nuit) * 0.86 + 5}%`, top: `${95 - placeTemperature(jour) * 0.86 - 5}%` }}
                    >
                      <span className="-mt-5 text-xs font-semibold tabular-nums text-gray-900 dark:text-white">{nombre.format(jour)}°</span>
                      <span className="my-0.5 w-full flex-1 rounded-full" style={{ backgroundColor: couleurTemperature(jour) }} />
                      <span className="-mb-5 text-[11px] tabular-nums text-muted-foreground">{nombre.format(nuit)}°</span>
                    </span>
                  </span>
                  <span className="mt-3 text-xs capitalize text-muted-foreground" aria-hidden>
                    <span className="sm:hidden">{mois(indice, "narrow")}</span>
                    <span className="hidden sm:inline">{mois(indice, "short").replace(".", "")}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </figure>
        <dl className="grid grid-cols-2 border-t border-gray-200/80 lg:border-s lg:border-t-0 dark:border-white/10">
          <Repere titre={t("wilayas.climat.chaud")} valeur={`${nombre.format(climat.jour[chaud])} °C`} lien={routes.donnee("temperatures-wilayas")}>
            {t("wilayas.climat.chaudDetail", { mois: mois(chaud, "long") })}
          </Repere>
          <Repere titre={t("wilayas.climat.froid")} valeur={`${nombre.format(climat.nuit[froid])} °C`} lien={routes.donnee("temperatures-wilayas")}>
            {t("wilayas.climat.froidDetail", { mois: mois(froid, "long") })}
          </Repere>
          {climat.mer !== null ? (
            <Repere titre={t("wilayas.climat.mer")} valeur={`${nombre.format(climat.mer)} °C`} lien={routes.donnee("temperature-mer-algerie")}>
              {t("wilayas.climat.merDetail")}
            </Repere>
          ) : (
            <Repere titre={t("wilayas.climat.soleil")} valeur={`${nombre.format(climat.soleil)} kWh`} lien={routes.donnee("potentiel-solaire-wilayas")}>
              {t("wilayas.climat.soleilDetail")}
            </Repere>
          )}
          <Repere titre={t("wilayas.climat.pluie")} valeur={`${nombre.format(climat.pluie)} mm`} lien={routes.donnee("vegetation-wilayas")}>
            {t("wilayas.climat.pluieDetail")}
          </Repere>
          <Repere titre={t("wilayas.climat.sommet")} valeur={`${nombre.format(climat.sommet.altitude)} m`} lien={routes.donnee("relief-wilayas")}>
            {t("wilayas.climat.sommetDetail", { commune: (langue === "ar" && climat.sommet.commune_ar) || climat.sommet.commune })}
          </Repere>
          {ramadan ? (
            <Repere
              titre={t("wilayas.climat.iftar", { annee: ramadan.premier_jour.slice(0, 4) })}
              valeur={ramadan.iftar_premier_jour}
              lien={routes.donnee("horaires-priere-ramadan")}
            >
              {detailIftar()}
            </Repere>
          ) : climat.mer !== null ? (
            <Repere titre={t("wilayas.climat.soleil")} valeur={`${nombre.format(climat.soleil)} kWh`} lien={routes.donnee("potentiel-solaire-wilayas")}>
              {t("wilayas.climat.soleilDetail")}
            </Repere>
          ) : null}
        </dl>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t("wilayas.climat.note")}</p>
    </section>
  );
};

const Repere = ({ titre, valeur, lien, children }: { titre: string; valeur: string; lien: string; children: ReactNode }) => (
  <div className="relative border-b border-gray-200/80 p-4 transition-colors odd:border-e last:border-b-0 hover:bg-gray-50 md:p-5 [&:nth-last-child(2):nth-child(odd)]:border-b-0 dark:border-white/10 dark:hover:bg-white/5">
    <dt className="text-sm text-muted-foreground">
      <Link to={lien} className="after:absolute after:inset-0">
        {titre}
      </Link>
    </dt>
    <dd className="mt-0.5">
      <span className="block text-2xl font-extrabold tabular-nums tracking-tight text-gray-900 dark:text-white">
        <bdi dir="ltr">{valeur}</bdi>
      </span>
      <span className="block text-sm text-muted-foreground">{children}</span>
    </dd>
  </div>
);

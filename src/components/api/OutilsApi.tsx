import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useInView, useReducedMotion } from "framer-motion";
import { ArrowRight, RefreshCw } from "lucide-react";
import { Trans, useTranslation } from "react-i18next";
import { CarteChargement } from "@/components/chargement/ChargementDataDz";
import { Button } from "@/components/ui/button";
import type { Ligne } from "@/lib/detecterVisuel";
import type { PointAnnee } from "@/lib/essai-api";
import { localeNombres } from "@/lib/fichiers";
import { useLangue } from "@/hooks/use-langue";
import { adresseOutil, codeOutil, dattesOfficielles, formuleSheets, jetonsCode, OUTILS_API, SLUG_OUTILS, texteACopier, URL_DATTES, type JetonCode, type OutilApi } from "@/lib/outils-api";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { BoutonCopier } from "./BoutonCopier";
import "./outils-api.css";

/** Temps passé sur chaque outil tant que le visiteur n'a rien choisi. */
const ROTATION_MS = 4500;

const Logo = ({ id, className }: { id: OutilApi["id"]; className?: string }) => <img src={`/logos/outils/${id}.svg`} alt="" className={className} draggable={false} />;

async function chargerDattes(): Promise<PointAnnee[]> {
  const reponse = await fetch(URL_DATTES, { headers: { Accept: "application/json" } });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  const serie = dattesOfficielles(((await reponse.json()) as { data: Ligne[] }).data);
  if (serie.length < 2) throw new Error("série vide");
  return serie;
}

/**
 * « Branche-la dans Excel » : un logo par outil, et la même donnée dans une fenêtre qui prend l'allure de l'outil,
 * avec la marche à suivre et de quoi copier. L'outil change seul tant que le visiteur n'en choisit pas un.
 */
export const OutilsApi = () => {
  const { t } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const approche = useInView(section, { once: true, margin: "300px" });
  const aLEcran = useInView(section, { amount: 0.4 });
  const reduire = useReducedMotion();
  const [rang, setRang] = useState(0);
  const [choisi, setChoisi] = useState(false);
  const [survol, setSurvol] = useState(false);
  const outil = OUTILS_API[rang];
  const { data: serie, isError, refetch } = useQuery({ queryKey: ["outils-api", URL_DATTES], queryFn: chargerDattes, enabled: approche, staleTime: Infinity, retry: false });

  useEffect(() => {
    if (choisi || survol || reduire || !aLEcran || !serie) return;
    const minuteur = window.setInterval(() => !document.hidden && setRang((ancien) => (ancien + 1) % OUTILS_API.length), ROTATION_MS);
    return () => window.clearInterval(minuteur);
  }, [choisi, survol, reduire, aLEcran, serie]);

  const choisir = (nouveau: number) => {
    setChoisi(true);
    setRang(nouveau);
  };
  const clavier = (evenement: KeyboardEvent<HTMLDivElement>) => {
    const sens = document.documentElement.dir === "rtl" ? -1 : 1;
    const pas = { ArrowRight: sens, ArrowLeft: -sens }[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    const nouveau = (rang + pas + OUTILS_API.length) % OUTILS_API.length;
    choisir(nouveau);
    boutons.current[nouveau]?.focus();
  };

  return (
    <section ref={section} id="outils" aria-labelledby="titre-outils" className="px-4 pb-16 pt-10 sm:pt-16">
      <div className="mx-auto max-w-5xl">
        <h2 id="titre-outils" className="text-center text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl sm:leading-tight">
          <span className="sr-only">{t("pageApi.outils.titreLecteur")}</span>
          <span aria-hidden className="flex items-center justify-center gap-3 max-sm:flex-col">
            {t("pageApi.outils.titre")}
            <span key={outil.id} className="inline-flex items-center gap-2.5 whitespace-nowrap sm:gap-3" dir="ltr">
              <span className="oa-logo grid h-10 w-10 place-items-center rounded-xl bg-white sm:h-14 sm:w-14 sm:rounded-2xl">
                <Logo id={outil.id} className="h-6 w-6 sm:h-9 sm:w-9" />
              </span>
              <span className="oa-nom">{outil.nom}</span>
            </span>
          </span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-balance text-center text-violet-100/75 sm:text-lg">{t("pageApi.outils.texte")}</p>

        <div role="tablist" aria-label={t("pageApi.outils.choix")} onKeyDown={clavier} className="mt-8 flex justify-center gap-3 sm:gap-4">
          {OUTILS_API.map((element, indice) => (
            <button
              key={element.id}
              ref={(bouton) => {
                boutons.current[indice] = bouton;
              }}
              type="button"
              role="tab"
              id={`outil-${element.id}`}
              aria-selected={indice === rang}
              aria-controls="fenetre-outil"
              aria-label={element.nom}
              title={element.nom}
              tabIndex={indice === rang ? 0 : -1}
              onClick={() => choisir(indice)}
              className={cn(
                "grid h-[52px] w-[52px] place-items-center rounded-2xl bg-white transition duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-4 focus-visible:ring-offset-[#120b24] motion-reduce:transition-none sm:h-16 sm:w-16",
                indice === rang ? "-translate-y-1 scale-110 ring-2 ring-violet-400 ring-offset-4 ring-offset-[#120b24]" : "hover:-translate-y-1"
              )}
            >
              <Logo id={element.id} className="h-7 w-7 sm:h-9 sm:w-9" />
            </button>
          ))}
        </div>

        <div
          id="fenetre-outil"
          role="tabpanel"
          aria-labelledby={`outil-${outil.id}`}
          onMouseEnter={() => setSurvol(true)}
          onMouseLeave={() => setSurvol(false)}
          onFocus={() => setSurvol(true)}
          onBlur={() => setSurvol(false)}
          className="mt-9 overflow-hidden rounded-2xl bg-white text-gray-900 shadow-[0_30px_100px_-10px_rgba(124,58,237,0.5)] ring-1 ring-white/20"
        >
          <div className="flex items-center gap-2.5 bg-[#1c1433] py-2 pe-2 ps-3" dir="ltr">
            <span className="shrink-0 rounded bg-violet-600 px-1.5 py-1 font-mono text-[10px] font-bold leading-none tracking-wider text-white">GET</span>
            <code className="min-w-0 flex-1 truncate font-mono text-xs text-violet-100/90" title={adresseOutil(outil.id)}>{adresseOutil(outil.id).replace(/^https?:\/\//, "")}</code>
            <BoutonCopier texte={texteACopier(outil.id, t("pageApi.outils.note"))} libelle={t(`pageApi.outils.copier.${outil.copie}`)} className="h-9 gap-2 rounded-lg bg-white px-3 font-semibold text-violet-950 hover:bg-violet-100 hover:text-violet-950 dark:hover:bg-violet-100">
              <span className="max-sm:sr-only">{t(`pageApi.outils.copier.${outil.copie}`)}</span>
            </BoutonCopier>
          </div>

          <div className="h-[27rem] overflow-hidden sm:h-[21rem]" aria-busy={!serie && !isError}>
            {isError ? (
              <div className="flex h-full flex-col items-center justify-center gap-4 px-4 text-center" role="alert">
                <p>{t("pageApi.essai.erreur")}</p>
                <Button type="button" onClick={() => void refetch()} className="gap-2 bg-violet-700 text-white hover:bg-violet-800">
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  {t("pageApi.essai.reessayer")}
                </Button>
              </div>
            ) : !serie ? (
              <div className="flex h-full items-center justify-center"><CarteChargement className="h-24 w-24" /></div>
            ) : (
              <div key={outil.id} className="oa-contenu h-full">
                {outil.id === "excel" || outil.id === "sheets" ? <Tableur outil={outil} serie={serie} /> : outil.id === "powerbi" ? <TableauDeBord outil={outil} serie={serie} /> : <Carnet outil={outil} serie={serie} />}
              </div>
            )}
          </div>

          <p className="border-t border-violet-100 bg-violet-50 flex items-center justify-center px-4 py-3 text-center text-sm font-medium text-violet-950 max-sm:min-h-[4.25rem]">
            <span>
            <Trans i18nKey={`pageApi.outils.recettes.${outil.id}`} components={{ b: <strong className="font-bold" /> }} />
            </span>
          </p>
        </div>

        <p className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-xs text-violet-100/75">
          <span>{serie ? t("pageApi.outils.source", { debut: serie[0].annee, fin: serie[serie.length - 1].annee }) : " "}</span>
          <Link to={routes.donnee(SLUG_OUTILS)} className="inline-flex items-center gap-1 font-medium text-white underline-offset-4 hover:underline">
            {t("pageApi.essai.voirFiche")}
            <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
          </Link>
        </p>
      </div>
    </section>
  );
};

// ---------------------------------------------------------------- La fenêtre, selon l'outil

type PropsFenetre = { outil: OutilApi; serie: PointAnnee[] };

const useNombres = () => {
  const langue = useLangue();
  return (valeur: number, options?: Intl.NumberFormatOptions) => valeur.toLocaleString(localeNombres(langue), { maximumFractionDigits: 0, ...options }).replace(/\u202f/g, "\u00a0"); // espace fine à peine visible dans cette police
};
const millions = { maximumFractionDigits: 2, minimumFractionDigits: 2 };

/** Excel et Google Sheets : barre de formule, dernières années, courbe à côté (grand écran). */
const Tableur = ({ outil, serie }: PropsFenetre) => {
  const { t } = useTranslation();
  const nombre = useNombres();
  const lignes = serie.slice(-12).reverse();
  const cellule = "h-8 border border-gray-200 px-2.5 text-start sm:h-7";
  return (
    <div className="flex h-full flex-col">
      <p className="flex items-center gap-2.5 overflow-hidden whitespace-nowrap border-b border-gray-200 px-3 py-2 font-mono text-xs" dir="ltr">
        <em className="text-gray-500">fx</em>
        {outil.id === "sheets" ? formuleSheets() : Math.round(lignes[0].valeur)}
      </p>
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] overflow-hidden sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="overflow-hidden">
          <table className="w-full border-collapse text-[13px] tabular-nums" dir="ltr">
            <thead>
              <tr className="bg-gray-100 text-[11px] text-gray-500">
                {["", "A", "B", "C"].map((lettre) => <th key={lettre} scope="col" className={cn(cellule, "text-center font-medium", !lettre && "w-9")}>{lettre}</th>)}
              </tr>
            </thead>
            <tbody>
              <tr className="font-semibold text-white">
                <th scope="row" className={cn(cellule, "bg-gray-100 text-center text-[11px] font-medium text-gray-500")}>1</th>
                {["annee", "indicateur", "valeur"].map((nom, indice) => <td key={nom} style={{ background: outil.couleur }} className={cn(cellule, indice === 2 && "text-end")}>{nom}</td>)}
              </tr>
              {lignes.map((ligne, indice) => (
                <tr key={ligne.annee}>
                  <th scope="row" className={cn(cellule, "bg-gray-100 text-center text-[11px] font-medium text-gray-500")}>{indice + 2}</th>
                  <td className={cellule}>{ligne.annee}</td>
                  <td className={cellule}>Dattes</td>
                  <td className={cn(cellule, "text-end")} style={indice === 0 ? { outline: `2px solid ${outil.couleur}`, outlineOffset: -2 } : undefined}>{nombre(ligne.valeur)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Figure titre={t("pageApi.outils.courbe")} className="border-t border-gray-200 p-4 max-sm:hidden">
          <Courbe serie={serie} couleur={outil.couleur} aire />
        </Figure>
      </div>
    </div>
  );
};

/** Power BI : deux chiffres et des barres. */
const TableauDeBord = ({ outil, serie }: PropsFenetre) => {
  const { t } = useTranslation();
  const nombre = useNombres();
  const premier = serie[0];
  const dernier = serie[serie.length - 1];
  const tuile = "flex flex-col justify-between gap-1 rounded-lg bg-white px-4 py-3 shadow-sm";
  return (
    <div className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-3 bg-gray-100 p-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:grid-rows-1 sm:p-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-1">
        <p className={tuile}>
          <span className="text-[13px] text-gray-600">{t("pageApi.outils.enAnnee", { annee: dernier.annee })}</span>
          <strong className="text-2xl font-bold tracking-tight sm:text-3xl">{t("pageApi.outils.millions", { valeur: nombre(dernier.valeur / 1e6, millions) })}</strong>
        </p>
        <p className={tuile}>
          <span className="text-[13px] text-gray-600">{t("pageApi.outils.depuis", { annee: premier.annee })}</span>
          <strong className="text-2xl font-bold tracking-tight sm:text-3xl"><bdi>× {nombre(dernier.valeur / premier.valeur, { maximumFractionDigits: 1 })}</bdi></strong>
        </p>
      </div>
      <Figure titre={t("pageApi.outils.barres")} className="rounded-lg bg-white p-4 shadow-sm">
        <Barres serie={serie.slice(-10)} couleur={outil.couleur} />
      </Figure>
    </div>
  );
};

const COULEURS_CODE: Record<JetonCode["genre"], string> = { texte: "text-emerald-700", mot: "text-violet-700", commentaire: "text-gray-500", autre: "" };

/** Python et R : le code à gauche, son résultat à droite. */
const Carnet = ({ outil, serie }: PropsFenetre) => {
  const { t } = useTranslation();
  return (
    <div className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] gap-3 p-3 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] sm:grid-rows-1 sm:gap-5 sm:p-5">
      <pre className="overflow-hidden whitespace-pre-wrap rounded-xl bg-gray-50 p-3.5 text-left font-mono text-[11px] leading-relaxed [overflow-wrap:anywhere] sm:p-4 sm:text-xs sm:leading-[1.75]" dir="ltr">
        <code>{jetonsCode(codeOutil(outil.id as "python" | "r", t("pageApi.outils.note"))).map((jeton, indice) => <span key={indice} className={COULEURS_CODE[jeton.genre]}>{jeton.texte}</span>)}</code>
      </pre>
      <Figure titre={t("pageApi.outils.courbe")}>
        <Courbe serie={serie} couleur={outil.couleur} />
      </Figure>
    </div>
  );
};

// ---------------------------------------------------------------- Dessins, à la taille réelle de leur cadre

const Figure = ({ titre, className, children }: { titre: string; className?: string; children: ReactNode }) => (
  <figure className={cn("flex min-h-0 min-w-0 flex-col", className)}>
    <figcaption className="mb-2 text-sm font-bold">{titre}</figcaption>
    <div className="min-h-0 flex-1">{children}</div>
  </figure>
);

/** Mesure le cadre pour que les textes ne soient jamais étirés ni rétrécis. */
function Dessin({ children }: { children: (largeur: number, hauteur: number) => ReactNode }) {
  const cadre = useRef<HTMLDivElement>(null);
  const [taille, setTaille] = useState<{ l: number; h: number } | null>(null);
  useEffect(() => {
    if (!cadre.current) return;
    const observateur = new ResizeObserver(([entree]) => setTaille({ l: Math.round(entree.contentRect.width), h: Math.round(entree.contentRect.height) }));
    observateur.observe(cadre.current);
    return () => observateur.disconnect();
  }, []);
  return (
    <div ref={cadre} className="relative h-full overflow-hidden" dir="ltr">
      {taille && taille.l > 0 && taille.h > 40 && (
        <svg width={taille.l} height={taille.h} className="absolute inset-0 fill-gray-600 text-[11px] tabular-nums" aria-hidden>
          {children(taille.l, taille.h)}
        </svg>
      )}
    </div>
  );
}

const Courbe = ({ serie, couleur, aire = false }: { serie: PointAnnee[]; couleur: string; aire?: boolean }) => {
  const { t } = useTranslation();
  const nombre = useNombres();
  return (
    <Dessin>
      {(l, h) => {
        const premier = serie[0];
        const dernier = serie[serie.length - 1];
        const maximum = Math.max(...serie.map(({ valeur }) => valeur));
        const x = (annee: number) => 46 + ((annee - premier.annee) / (dernier.annee - premier.annee)) * (l - 54);
        const y = (valeur: number) => h - 22 - (valeur / maximum) * (h - 34);
        const trace = serie.map(({ annee, valeur }, indice) => `${indice ? "L" : "M"}${x(annee).toFixed(1)},${y(valeur).toFixed(1)}`).join("");
        const reperes = [0, 0.5, 1].map((part) => part * 1e6).filter((valeur) => valeur <= maximum);
        const annees = [0, 1 / 3, 2 / 3, 1].map((part) => Math.round(premier.annee + part * (dernier.annee - premier.annee)));
        return (
          <>
            {reperes.map((valeur) => (
              <g key={valeur}>
                <path d={`M46,${y(valeur)}H${l - 8}`} className="stroke-gray-200" />
                <text x={40} y={y(valeur) + 4} textAnchor="end">{valeur ? t("pageApi.outils.millionsCourt", { valeur: nombre(valeur / 1e6, { maximumFractionDigits: 1 }) }) : "0"}</text>
              </g>
            ))}
            {annees.map((annee, indice) => <text key={annee} x={x(annee)} y={h - 5} textAnchor={indice === 0 ? "start" : indice === 3 ? "end" : "middle"}>{annee}</text>)}
            {aire && <path d={`${trace}L${x(dernier.annee)},${y(0)}L${x(premier.annee)},${y(0)}Z`} fill={couleur} opacity={0.13} />}
            <path d={trace} fill="none" stroke={couleur} strokeWidth={2.5} strokeLinejoin="round" />
            <circle cx={x(dernier.annee)} cy={y(dernier.valeur)} r={4.5} fill={couleur} />
          </>
        );
      }}
    </Dessin>
  );
};

const Barres = ({ serie, couleur }: { serie: PointAnnee[]; couleur: string }) => {
  const nombre = useNombres();
  return (
    <Dessin>
      {(l, h) => {
        const maximum = Math.max(...serie.map(({ valeur }) => valeur));
        const pas = l / serie.length;
        return serie.map(({ annee, valeur }, indice) => {
          const haut = (valeur / maximum) * (h - 44);
          return (
            <g key={annee}>
              <rect x={indice * pas + pas * 0.12} y={h - 22 - haut} width={pas * 0.76} height={haut} rx={2} fill={couleur} />
              <text x={(indice + 0.5) * pas} y={h - 6} textAnchor="middle">{annee}</text>
              <text x={(indice + 0.5) * pas} y={h - 28 - haut} textAnchor="middle" className="fill-gray-900 font-semibold">{nombre(valeur / 1e6, millions)}</text>
            </g>
          );
        });
      }}
    </Dessin>
  );
};

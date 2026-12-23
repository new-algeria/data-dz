import { useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useInView } from "framer-motion";
import { ArrowRight, Goal, HeartPulse, Pill, RefreshCw, Sun, ThermometerSun, type LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { CarteChargement } from "@/components/chargement/ChargementDataDz";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { ErreurApi, URL_API } from "@/lib/api";
import { sourceCourte } from "@/lib/carte-catalogue";
import { chargerCatalogue } from "@/lib/catalogue";
import type { Ligne } from "@/lib/detecterVisuel";
import { cheminQuestion, codeAppel, extraitJson, jetonsJson, LANGAGES_API, QUESTIONS_API, type IdQuestion, type JetonJson, type LangageApi } from "@/lib/essai-api";
import { formaterTaille } from "@/lib/fichiers";
import { chargerWilayas } from "@/lib/referentiels";
import { routes } from "@/lib/routes";
import { texteTraduit } from "@/lib/traduction";
import { cn } from "@/lib/utils";
import { BoutonCopier } from "./BoutonCopier";
import { VisuelEssai } from "./VisuelsEssai";
import "./essai-api.css";

const ICONES: Record<IdQuestion, LucideIcon> = { pharmacies: Pill, soleil: Sun, chaleur: ThermometerSun, vie: HeartPulse, foot: Goal };
const LIGNES_JSON = 3;

interface ReponseEssai {
  corps: { fichier?: string; data: Ligne[]; pagination?: { total?: number } };
  statut: number;
  ms: number;
  octets: number;
}

/** Appel réel à l'API, avec sa durée et son poids. */
async function appeler(url: string): Promise<ReponseEssai> {
  const depart = performance.now();
  const reponse = await fetch(url, { headers: { Accept: "application/json" } });
  const texte = await reponse.text();
  const ms = Math.round(performance.now() - depart);
  if (!reponse.ok) throw new ErreurApi(reponse.status, "http_error", `HTTP ${reponse.status}`);
  return { corps: JSON.parse(texte), statut: reponse.status, ms, octets: new Blob([texte]).size };
}

const COULEURS_JSON: Record<JetonJson["genre"], string> = {
  cle: "text-violet-300",
  texte: "text-emerald-300",
  nombre: "text-amber-300",
  mot: "text-sky-300",
  autre: "text-violet-100/60",
};

/** Petit sélecteur segmenté sur fond sombre. */
function Segments<T extends string>({ valeurs, choisi, onChoisir, texte, libelle }: { valeurs: readonly T[]; choisi: T; onChoisir: (valeur: T) => void; texte: (valeur: T) => string; libelle: string }) {
  return (
    <div role="group" aria-label={libelle} className="inline-flex shrink-0 rounded-full bg-white/10 p-0.5">
      {valeurs.map((valeur) => (
        <button
          key={valeur}
          type="button"
          aria-pressed={choisi === valeur}
          onClick={() => onChoisir(valeur)}
          className={cn(
            "rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300",
            choisi === valeur ? "bg-white text-violet-950" : "text-violet-100/80 hover:text-white"
          )}
        >
          {texte(valeur)}
        </button>
      ))}
    </div>
  );
}

/**
 * « Pose une question, l'API répond » : cinq questions, un vrai appel à l'API, la réponse dessinée ou en JSON,
 * et le même appel à copier en curl, JavaScript ou Python. Le premier appel attend que la section soit visible.
 */
export const EssaiApi = () => {
  const { t } = useTranslation();
  const langue = useLangue();
  const section = useRef<HTMLElement>(null);
  const visible = useInView(section, { once: true, margin: "200px" });
  const [id, setId] = useState<IdQuestion>("pharmacies");
  const [codes, setCodes] = useState<Partial<Record<IdQuestion, string>>>({});
  const [vue, setVue] = useState<"visuel" | "json">("visuel");
  const [langage, setLangage] = useState<LangageApi>("curl");

  const question = QUESTIONS_API.find((element) => element.id === id) ?? QUESTIONS_API[0];
  const { data: wilayas = [] } = useQuery({ queryKey: ["wilayas"], queryFn: chargerWilayas, staleTime: Infinity, enabled: visible });
  const nomWilaya = (code: string) => texteTraduit(wilayas.find((element) => element.code === code)?.nom ?? null, langue) || code;
  const code = question.wilaya ? codes[id] ?? question.wilaya : null;
  // L'API cherche dans les noms français ; l'adresse ne dépend pas de la langue du site.
  const nomFr = wilayas.find((element) => element.code === code)?.nom.fr;
  const prete = !code || Boolean(nomFr);
  const url = `${URL_API}${cheminQuestion(question, code ? { code, nom: nomFr ?? "" } : null)}`;

  const requete = useQuery({ queryKey: ["essai-api", url], queryFn: () => appeler(url), enabled: visible && prete, staleTime: Infinity, retry: false });
  const reponse = requete.data;
  const total = reponse?.corps.pagination?.total ?? reponse?.corps.data.length ?? 0;
  const jetons = useMemo(() => (reponse && vue === "json" ? jetonsJson(extraitJson(reponse.corps, LIGNES_JSON)) : []), [reponse, vue]);

  // Source de la donnée interrogée : même cache que la galerie du dessous.
  const { data: catalogue } = useQuery({ queryKey: ["catalogue", "", null], queryFn: () => chargerCatalogue({ terme: "", categorie: null }) });
  const source = catalogue?.find((donnee) => donnee.slug === question.slug)?.sources?.nom;
  const codeExemple = codeAppel(url, langage);

  return (
    <section ref={section} id="demarrer" aria-labelledby="titre-essai" className="scroll-mt-0 px-4 pb-14 pt-16 sm:pt-20">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <span className="relative flex h-2 w-2" aria-hidden>
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60 motion-reduce:hidden" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            {t("pageApi.essai.badge")}
          </span>
          <h2 id="titre-essai" className="mt-4 text-balance text-3xl font-semibold tracking-tight text-white sm:text-5xl">{t("pageApi.essai.titre")}</h2>
          <p className="mt-3 text-balance text-violet-100/75 sm:text-lg">{t("pageApi.essai.texte")}</p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 lg:grid-cols-[19rem_minmax(0,1fr)]">
          {/* Questions : rangée qui défile au doigt sur téléphone, colonne à partir de lg */}
          <div role="group" aria-label={t("pageApi.essai.choix")} className="-mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0">
            {QUESTIONS_API.map((element) => {
              const Icone = ICONES[element.id];
              const choisie = element.id === id;
              return (
                <button
                  key={element.id}
                  type="button"
                  aria-pressed={choisie}
                  onClick={() => setId(element.id)}
                  className={cn(
                    "flex w-60 shrink-0 snap-start items-center gap-3 rounded-2xl border p-3 text-start text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 lg:w-full",
                    choisie ? "border-violet-400/70 bg-violet-500/25 text-white" : "border-white/10 bg-white/[0.04] text-violet-100/80 hover:border-white/25 hover:text-white"
                  )}
                >
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-xl", choisie ? "bg-violet-500 text-white" : "bg-white/10 text-violet-200")}>
                    <Icone className="h-5 w-5" aria-hidden />
                  </span>
                  {t(`pageApi.essai.questions.${element.id}.question`)}
                </button>
              );
            })}
          </div>

          {/* La réponse */}
          <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-[#0d0818]/80 shadow-2xl shadow-violet-950/60 lg:row-span-2">
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2" dir="ltr">
              <span className="shrink-0 rounded bg-violet-600 px-1.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-white">GET</span>
              <code className="min-w-0 flex-1 truncate font-mono text-xs text-violet-100/80" title={url}>{url.replace(/^https?:\/\//, "")}</code>
              <BoutonCopier texte={url} libelle={t("pageApi.essai.copierUrl")} className="text-violet-200 hover:bg-white/10 hover:text-white dark:hover:bg-white/10" />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6">
              <Segments<"visuel" | "json"> valeurs={["visuel", "json"]} choisi={vue} onChoisir={setVue} texte={(valeur) => t(`pageApi.essai.${valeur}`)} libelle={t("pageApi.essai.affichage")} />
              {code && (
                <label className="flex items-center gap-2 text-xs text-violet-100/75">
                  {t("pageApi.essai.wilaya")}
                  <select
                    value={code}
                    onChange={(evenement) => setCodes((anciens) => ({ ...anciens, [id]: evenement.target.value }))}
                    className="max-w-[11rem] !rounded-full !border-white/15 !bg-[#1b1430] !py-1.5 !text-base !text-white focus:!border-violet-400 focus:!ring-violet-400 sm:!text-sm"
                  >
                    {(wilayas.length > 0 ? wilayas : [{ code, nom: {} }]).map((element) => (
                      <option key={element.code} value={element.code}>{`${element.code} · ${nomWilaya(element.code)}`}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            <div className="min-h-[29.5rem] px-4 py-5 sm:px-6" aria-busy={requete.isPending}>
              {requete.isError ? (
                <div className="flex min-h-[26rem] flex-col items-center justify-center gap-4 text-center text-violet-100/80" role="alert">
                  <p>{t(requete.error instanceof ErreurApi && requete.error.statut === 429 ? "pageApi.essai.limite" : "pageApi.essai.erreur")}</p>
                  <Button type="button" onClick={() => requete.refetch()} className="gap-2 bg-white text-violet-950 hover:bg-violet-100">
                    <RefreshCw className="h-4 w-4" aria-hidden />
                    {t("pageApi.essai.reessayer")}
                  </Button>
                </div>
              ) : !reponse ? (
                <div className="flex min-h-[26rem] items-center justify-center"><CarteChargement className="h-28 w-28" /></div>
              ) : vue === "visuel" ? (
                <VisuelEssai key={url} question={id} lignes={reponse.corps.data} wilaya={code ? { code, nom: nomWilaya(code) } : null} nomWilaya={nomWilaya} />
              ) : (
                <div className="max-h-[26.5rem] overflow-auto text-left" dir="ltr">
                  <pre className="font-mono text-xs leading-relaxed sm:text-[13px]">
                    <code>{jetons.map((jeton, indice) => <span key={indice} className={COULEURS_JSON[jeton.genre]}>{jeton.texte}</span>)}</code>
                  </pre>
                  {total > LIGNES_JSON && <p className="mt-3 text-xs text-violet-100/75" dir="auto">{t("pageApi.essai.reste", { count: total - LIGNES_JSON })}</p>}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-white/10 px-4 py-3 text-xs text-violet-100/75 sm:px-6">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                {reponse && (
                  <>
                    <span dir="ltr" className="inline-flex items-center gap-1.5 font-mono text-emerald-300"><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />{reponse.statut} OK</span>
                    <span dir="ltr">{t("pageApi.essai.duree", { ms: reponse.ms })}</span>
                    <span>{formaterTaille(reponse.octets, langue)}</span>
                    <span>{t("pageApi.essai.lignes", { count: total })}</span>
                  </>
                )}
              </p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {source && <span>{t("pageApi.essai.source", { nom: sourceCourte(source) })}</span>}
                <Link to={routes.donnee(question.slug)} className="inline-flex items-center gap-1 font-medium text-white underline-offset-4 hover:underline">
                  {t("pageApi.essai.voirFiche")}
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden />
                </Link>
              </p>
            </div>
          </div>

          {/* Le même appel, à copier */}
          <div className="min-w-0 self-start rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <h3 className="text-sm font-medium text-white">{t("pageApi.essai.appel")}</h3>
            <div className="mt-3"><Segments<LangageApi> valeurs={LANGAGES_API} choisi={langage} onChoisir={setLangage} texte={(valeur) => t(`pageApi.langages.${valeur}`)} libelle={t("pageApi.langage")} /></div>
            <div className="relative mt-3 text-left" dir="ltr">
              <pre className="whitespace-pre-wrap break-all rounded-xl bg-black/50 p-3 pe-10 font-mono text-xs leading-relaxed text-violet-100"><code>{codeExemple}</code></pre>
              <BoutonCopier texte={codeExemple} libelle={t("pageApi.copierCode")} className="absolute right-1 top-1 text-violet-200 hover:bg-white/10 hover:text-white dark:hover:bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

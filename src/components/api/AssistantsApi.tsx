import { useRef, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useInView } from "framer-motion";
import { ArrowUpRight, Database, RefreshCw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { Trans, useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { CarteChargement } from "@/components/chargement/ChargementDataDz";
import { Button } from "@/components/ui/button";
import { useLangue } from "@/hooks/use-langue";
import { ASSISTANTS_IA, NB_ETAPES, NB_QUESTIONS, URL_CONNECTEUR, type AssistantIA } from "@/lib/assistants-ia";
import { chargerReponseDirecte } from "@/lib/djazai";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { BoutonCopier } from "./BoutonCopier";
import "./outils-api.css";

const Logo = ({ id, className }: { id: AssistantIA["id"]; className?: string }) => <img src={`/logos/assistants/${id}.svg`} alt="" className={className} draggable={false} />;

/**
 * « Pose tes questions dans Claude » : un logo par assistant IA, la marche à suivre pour ajouter le connecteur data-dz,
 * (à partir de `md` seulement : trop haute sur téléphone et dans la fenêtre des lives)
 * et un exemple de conversation dont la réponse est calculée en direct par l'API (jamais un chiffre écrit en dur).
 */
export const AssistantsApi = () => {
  const { t } = useTranslation();
  const section = useRef<HTMLElement>(null);
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const approche = useInView(section, { once: true, margin: "300px" });
  const [rang, setRang] = useState(0);
  const assistant = ASSISTANTS_IA[rang];
  const ouvrir = t(assistant.installation ? "pageApi.assistants.ajouter" : "pageApi.assistants.ouvrir", { nom: assistant.nom });

  const clavier = (evenement: KeyboardEvent<HTMLDivElement>) => {
    const sens = document.documentElement.dir === "rtl" ? -1 : 1;
    const pas = { ArrowRight: sens, ArrowLeft: -sens }[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    const nouveau = (rang + pas + ASSISTANTS_IA.length) % ASSISTANTS_IA.length;
    setRang(nouveau);
    boutons.current[nouveau]?.focus();
  };

  return (
    <section ref={section} id="assistants" aria-labelledby="titre-assistants" className="px-4 pb-16 pt-6 sm:pt-10">
      <div className="mx-auto max-w-5xl">
        <h2 id="titre-assistants" className="text-center text-3xl font-semibold leading-tight tracking-tight text-white sm:text-5xl sm:leading-tight">
          <span className="sr-only">{t("pageApi.assistants.titreLecteur")}</span>
          <span aria-hidden className="flex items-center justify-center gap-3 max-sm:flex-col">
            {t("pageApi.assistants.titre")}
            <span key={assistant.id} className="inline-flex items-center gap-2.5 whitespace-nowrap sm:gap-3" dir="ltr">
              <span className="oa-logo grid h-10 w-10 place-items-center rounded-xl bg-white sm:h-14 sm:w-14 sm:rounded-2xl">
                <Logo id={assistant.id} className="h-6 w-6 sm:h-9 sm:w-9" />
              </span>
              <span className="oa-nom">{assistant.nom}</span>
            </span>
          </span>
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-balance text-center text-violet-100/75 sm:text-lg">{t("pageApi.assistants.texte")}</p>

        <div role="tablist" aria-label={t("pageApi.assistants.choix")} onKeyDown={clavier} className="mx-auto mt-8 flex max-w-[19rem] flex-wrap justify-center gap-3 sm:max-w-none sm:gap-4">
          {ASSISTANTS_IA.map((element, indice) => (
            <button
              key={element.id}
              ref={(bouton) => {
                boutons.current[indice] = bouton;
              }}
              type="button"
              role="tab"
              id={`assistant-${element.id}`}
              aria-selected={indice === rang}
              aria-controls="fenetre-assistant"
              aria-label={element.nom}
              title={element.nom}
              tabIndex={indice === rang ? 0 : -1}
              onClick={() => setRang(indice)}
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
          id="fenetre-assistant"
          role="tabpanel"
          aria-labelledby={`assistant-${assistant.id}`}
          className="mt-9 overflow-hidden rounded-2xl bg-white text-gray-900 shadow-[0_30px_100px_-10px_rgba(124,58,237,0.5)] ring-1 ring-white/20"
        >
          <div className="flex items-center gap-2.5 bg-[#1c1433] py-2 pe-2 ps-3" dir="ltr">
            <span className="shrink-0 rounded bg-violet-600 px-1.5 py-1 font-mono text-[10px] font-bold leading-none tracking-wider text-white">MCP</span>
            <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-violet-100/90 sm:text-xs" title={URL_CONNECTEUR}>{URL_CONNECTEUR.replace(/^https?:\/\//, "")}</code>
            <BoutonCopier texte={URL_CONNECTEUR} libelle={t("pageApi.assistants.copier")} className="h-9 gap-2 rounded-lg bg-white px-3 font-semibold text-violet-950 hover:bg-violet-100 hover:text-violet-950 dark:hover:bg-violet-100">
              <span className="max-[359px]:sr-only">{t("pageApi.assistants.copier")}</span>
            </BoutonCopier>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <div key={assistant.id} className="oa-contenu flex flex-col p-7 max-md:hidden md:min-h-[23rem]">
              <p className="self-start rounded-full bg-violet-100 px-3 py-1 text-[13px] font-medium text-violet-950">{t(`pageApi.assistants.offres.${assistant.offre}`)}</p>
              <ol className="mt-5 space-y-4">
                {Array.from({ length: NB_ETAPES }, (_, indice) => (
                  <li key={indice} className="flex gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-bold tabular-nums text-white" aria-hidden>{indice + 1}</span>
                    <span className="min-w-0 pt-0.5 leading-snug">
                      <Trans i18nKey={`pageApi.assistants.etapes.${assistant.id}.${indice}`} components={{ b: <strong className="font-semibold" /> }} />
                    </span>
                  </li>
                ))}
              </ol>
              <Button asChild className="mt-auto h-11 gap-2 self-start bg-violet-700 px-5 text-base text-white hover:bg-violet-800">
                <a href={assistant.lien} target="_blank" rel="noopener noreferrer">
                  {ouvrir}
                  <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                </a>
              </Button>
            </div>
            <Conversation assistant={assistant} active={approche} />
          </div>
        </div>
        <p className="mx-auto mt-4 max-w-2xl text-balance text-center text-xs leading-relaxed text-violet-100/75">
          <span className="block font-medium text-violet-100 md:hidden">{assistant.nom} · {t(`pageApi.assistants.offres.${assistant.offre}`)}</span>
          {t("pageApi.assistants.note")}
        </p>
      </div>
    </section>
  );
};

/** « Oran ? » : le point d'interrogation ne passe jamais seul à la ligne. */
const insecable = (texte: string) => texte.replace(/ \?/g, "\u00a0?");

/** Une question, sa réponse calculée par l'API et sa source, dans une fenêtre de discussion. */
const Conversation = ({ assistant, active }: { assistant: AssistantIA; active: boolean }) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [rang, setRang] = useState(0);
  const question = t(`pageApi.assistants.questions.${rang}`);
  const { data: reponse, isPending, refetch } = useQuery({
    queryKey: ["assistants-api", question, langue],
    queryFn: () => chargerReponseDirecte(question, langue),
    enabled: active,
    staleTime: Infinity,
    retry: false,
  });
  const source = reponse?.sources[0];

  return (
    <div className="flex min-w-0 flex-col border-violet-100 bg-violet-50/70 p-5 sm:p-7 md:border-s">
      <p key={question} className="oa-contenu ms-auto max-w-[85%] rounded-2xl rounded-ee-md bg-violet-700 px-4 py-2.5 text-white">{insecable(question)}</p>

      <div className="mt-4 flex min-h-[11.5rem] gap-3" aria-live="polite" aria-busy={isPending}>
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white shadow-sm ring-1 ring-violet-100">
          <Logo id={assistant.id} className="h-5 w-5" />
        </span>
        {isPending ? (
          <CarteChargement className="mt-6 h-20 w-20" />
        ) : reponse && source ? (
          <div key={question} className="oa-contenu min-w-0 flex-1">
            <p className="flex items-center gap-1.5 pt-2 text-[13px] text-gray-600">
              <Database className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden />
              {t("pageApi.assistants.lu")}
            </p>
            <div className="mt-2 space-y-2 leading-relaxed" dir="auto">
              <ReactMarkdown components={{ ul: ({ children }) => <ul className="list-disc space-y-1 ps-5">{children}</ul>, strong: ({ children }) => <strong className="font-semibold">{children}</strong> }}>{reponse.answer_markdown}</ReactMarkdown>
            </div>
            <p className="mt-3 text-[13px] text-gray-600">
              <Link to={routes.donnee(source.id, reponse.zone ?? undefined)} className="font-medium text-violet-800 underline underline-offset-4 hover:text-violet-950">{source.titre}</Link>
              {source.source_nom && <span className="ms-2">{t("pageApi.assistants.source", { source: source.source_nom })}</span>}
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-start gap-3 pt-1.5" role="alert">
            <p>{t("pageApi.essai.erreur")}</p>
            <Button type="button" size="sm" onClick={() => void refetch()} className="gap-2 bg-violet-700 text-white hover:bg-violet-800">
              <RefreshCw className="h-4 w-4" aria-hidden />
              {t("pageApi.essai.reessayer")}
            </Button>
          </div>
        )}
      </div>

      <div className="mt-auto pt-5">
        <p className="text-[13px] text-gray-600">{t("pageApi.assistants.autres")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {Array.from({ length: NB_QUESTIONS }, (_, indice) => indice).filter((indice) => indice !== rang).map((indice) => (
            <button key={indice} type="button" onClick={() => setRang(indice)} className="min-h-9 rounded-full border border-violet-200 bg-white px-3.5 py-1.5 text-start text-sm text-violet-950 transition-colors hover:border-violet-400 hover:bg-violet-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500">
              {insecable(t(`pageApi.assistants.questions.${indice}`))}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

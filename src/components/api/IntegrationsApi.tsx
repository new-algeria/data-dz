import { useRef, useState, type KeyboardEvent } from "react";
import { Bot, Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { AssistantsApi } from "./AssistantsApi";
import { OutilsApi } from "./OutilsApi";

/** Regroupe les deux façons d'exploiter l'API dans une seule section à onglets. */
export const IntegrationsApi = () => {
  const { t } = useTranslation();
  const [actif, setActif] = useState<"outils" | "assistants">("outils");
  const boutons = useRef<(HTMLButtonElement | null)[]>([]);
  const indiceActif = actif === "outils" ? 0 : 1;

  const gererClavier = (evenement: KeyboardEvent<HTMLDivElement>) => {
    const sens = document.documentElement.dir === "rtl" ? -1 : 1;
    let prochain = indiceActif;

    if (evenement.key === "ArrowRight") prochain = (indiceActif + sens + 2) % 2;
    else if (evenement.key === "ArrowLeft") prochain = (indiceActif - sens + 2) % 2;
    else if (evenement.key === "Home") prochain = 0;
    else if (evenement.key === "End") prochain = 1;
    else return;

    evenement.preventDefault();
    setActif(prochain === 0 ? "outils" : "assistants");
    boutons.current[prochain]?.focus();
  };

  const onglets = [
    { id: "outils" as const, label: t("pageApi.integrations.outils"), Icone: Wrench },
    { id: "assistants" as const, label: t("pageApi.integrations.assistants"), Icone: Bot }
  ];

  return (
    <section id="integrations" aria-labelledby="titre-integrations" className="pb-2 pt-10 sm:pt-14">
      <div className="mx-auto max-w-5xl px-4">
        <h2 id="titre-integrations" className="text-center text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
          {t("pageApi.integrations.titre")}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-balance text-center text-violet-100/75 sm:text-lg">
          {t("pageApi.integrations.description")}
        </p>

        <div
          role="tablist"
          aria-label={t("pageApi.integrations.choix")}
          onKeyDown={gererClavier}
          className="mx-auto mt-7 flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-full border border-white/10 bg-white/5 p-1.5"
        >
          {onglets.map(({ id, label, Icone }, indice) => (
            <button
              key={id}
              ref={(bouton) => {
                boutons.current[indice] = bouton;
              }}
              type="button"
              role="tab"
              id={`integration-tab-${id}`}
              aria-selected={actif === id}
              aria-controls="integrations-panel"
              tabIndex={actif === id ? 0 : -1}
              onClick={() => setActif(id)}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#120b24] sm:px-6 sm:text-base",
                actif === id
                  ? "bg-violet-600 text-white shadow-md shadow-violet-950/30"
                  : "text-violet-100/75 hover:bg-white/10 hover:text-white"
              )}
            >
              <Icone className="h-4 w-4 shrink-0" aria-hidden />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div
        id="integrations-panel"
        role="tabpanel"
        aria-labelledby={`integration-tab-${actif}`}
        tabIndex={0}
        className="min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-300"
      >
        {actif === "outils" ? <OutilsApi /> : <AssistantsApi />}
      </div>
    </section>
  );
};

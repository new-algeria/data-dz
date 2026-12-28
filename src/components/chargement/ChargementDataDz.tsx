import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { DELAI_APPARITION_MS, DELAI_MESSAGES_MS, INTERVALLE_MESSAGES_MS, messageAttente, retardPoint } from "@/lib/chargement";
import { CHEFS_LIEUX, CONTOUR_ALGERIE, HAUTEUR_TRACE, LARGEUR_TRACE } from "./trace-algerie";
import "./chargement-carte.css";

const VUE = `-4 -4 ${LARGEUR_TRACE + 8} ${HAUTEUR_TRACE + 8}`;

/** La carte animée seule (contour qui se dessine, chefs-lieux qui s'allument), décorative. */
export const CarteChargement = ({ className }: { className?: string }) => (
  <svg viewBox={VUE} className={cn("overflow-visible", className)} aria-hidden focusable="false">
    <path className="cdz-fond fill-emerald-600 dark:fill-emerald-400" d={CONTOUR_ALGERIE} />
    <path className="cdz-contour stroke-emerald-600 dark:stroke-emerald-400" pathLength={1000} d={CONTOUR_ALGERIE} />
    {CHEFS_LIEUX.map(([x, y], i) => (
      <circle
        key={i}
        className="cdz-point fill-emerald-500 dark:fill-emerald-300"
        cx={x}
        cy={y}
        r={2.6}
        style={{ animationDelay: `${retardPoint(i, CHEFS_LIEUX.length)}ms` }}
      />
    ))}
  </svg>
);

interface ChargementDataDzProps {
  /** `page` : plein écran (page, vérification de la session) ; `bloc` : dans un cadre (carte d'une fiche…). */
  taille?: "page" | "bloc";
  /** Message affiché dès l'apparition (« Vérification de la session… », « Chargement de la carte… »). */
  message?: string;
  /** Messages d'attente qui changent après 2 s (par défaut : oui pour une page, non pour un bloc). */
  messagesTournants?: boolean;
  /** Contenu ajouté sous le message (barre de progression…). */
  children?: ReactNode;
  className?: string;
}

/**
 * Indicateur de chargement de data-dz : le contour de l'Algérie se dessine et les 69 chefs-lieux s'allument.
 * Rien n'apparaît pendant les 300 premières ms ; « réduire les animations » montre la carte immobile.
 */
export const ChargementDataDz = ({ taille = "page", message, messagesTournants, children, className }: ChargementDataDzProps) => {
  const { t } = useTranslation();
  const tournants = messagesTournants ?? taille === "page";
  const [ecoule, setEcoule] = useState(0);

  useEffect(() => {
    const debut = Date.now();
    let intervalle: number | undefined;
    const maj = () => setEcoule(Date.now() - debut);
    const apparition = window.setTimeout(maj, DELAI_APPARITION_MS);
    // Après l'apparition, on ne se remet à jour que pour changer de message.
    const messages = tournants
      ? window.setTimeout(() => {
          maj();
          intervalle = window.setInterval(maj, INTERVALLE_MESSAGES_MS);
        }, DELAI_MESSAGES_MS)
      : undefined;
    return () => {
      window.clearTimeout(apparition);
      window.clearTimeout(messages);
      window.clearInterval(intervalle);
    };
  }, [tournants]);

  const visible = ecoule >= DELAI_APPARITION_MS;
  const texte = messageAttente(ecoule, { fixe: message, tournants });
  const libelle = texte?.type === "attente" ? t(`chargement.messages.${texte.index}`) : texte?.texte;

  return (
    <div
      role="status"
      // Page encore en route : la page préparée pendant la build reste à l'écran (src/lib/page-prete.ts).
      data-attente-page={taille === "page" ? "" : undefined}
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-4 text-center",
        taille === "page" ? "min-h-screen px-4" : "rounded-xl border bg-muted/40 p-6",
        className
      )}
    >
      <span className="sr-only">{message ?? t("chargement.aria")}</span>
      {visible && (
        <div className="cdz-apparait flex w-full flex-col items-center gap-4">
          <CarteChargement className={taille === "page" ? "w-32 sm:w-40" : "w-20"} />
          {libelle && (
            <p key={libelle} className="cdz-apparait text-sm text-muted-foreground" aria-hidden>
              {libelle}
            </p>
          )}
          {children}
        </div>
      )}
    </div>
  );
};

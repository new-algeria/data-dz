import { useTranslation } from "react-i18next";
import { ecarterPastilles, placerEtiquettes, type Repere, type TeinteRepere } from "@/lib/reperes-historiques";
import { cn } from "@/lib/utils";

/** Fond (frise), zone (période sur la courbe), trait en pointillés et texte de chaque teinte. */
const TEINTES: Record<TeinteRepere, { fond: string; zone: string; trait: string; texte: string }> = {
  ambre: { fond: "bg-amber-600", zone: "bg-amber-600/10", trait: "border-amber-600/60", texte: "text-amber-700 dark:text-amber-400" },
  vert: { fond: "bg-emerald-600", zone: "bg-emerald-600/10", trait: "border-emerald-600", texte: "text-emerald-700 dark:text-emerald-400" },
  bleu: { fond: "bg-sky-600", zone: "bg-sky-600/10", trait: "border-sky-600", texte: "text-sky-700 dark:text-sky-400" },
  ardoise: { fond: "bg-slate-500", zone: "bg-slate-500/10", trait: "border-slate-500/60", texte: "text-slate-600 dark:text-slate-300" },
  violet: { fond: "bg-violet-600", zone: "bg-violet-600/10", trait: "border-violet-600/60", texte: "text-violet-700 dark:text-violet-400" },
};

/** En dessous de cette largeur, la frise porte des numéros et une légende au lieu des noms. */
const LARGEUR_NOMS = 600;
const HAUTEUR_RANG = 38;
const PASTILLE = 20;

export interface CadreCourbe {
  /** Largeur du graphique entier, et bords de la zone tracée, en pixels. */
  largeur: number;
  gauche: number;
  droite: number;
  premiere: number;
  derniere: number;
  /** Axe des années inversé (arabe). */
  inverse: boolean;
}

const position = (annee: number, cadre: CadreCourbe) => {
  const part = (Math.min(Math.max(annee, cadre.premiere), cadre.derniere) - cadre.premiere) / (cadre.derniere - cadre.premiere);
  return cadre.gauche + (cadre.inverse ? 1 - part : part) * (cadre.droite - cadre.gauche);
};

/** Bords gauche et droit d'un repère (égaux pour une date), dans le sens de l'écran. */
const bords = (repere: Repere, cadre: CadreCourbe): [number, number] => {
  const [a, b] = [position(repere.debut, cadre), position(repere.fin ?? repere.debut, cadre)];
  return a <= b ? [a, b] : [b, a];
};

/** Zones et traits en pointillés derrière la courbe (`haut` et `bas` : marges de la zone tracée). */
export const FondReperes = ({ reperes, cadre, haut, bas }: { reperes: Repere[]; cadre: CadreCourbe; haut: number; bas: number }) => (
  <div className="pointer-events-none absolute inset-x-0" style={{ top: haut, bottom: bas }} aria-hidden>
    {reperes.map((repere) => {
      const [gauche, droite] = bords(repere, cadre);
      const teinte = TEINTES[repere.teinte];
      return (
        <div
          key={repere.id}
          className={cn("absolute inset-y-0 border-dashed", teinte.trait, repere.fin === undefined ? "border-l" : cn("border-x", teinte.zone))}
          style={{ left: gauche, width: droite - gauche }}
        />
      );
    })}
  </div>
);

/** Frise sous la courbe : noms et dates sur un écran large, numéros et légende sur téléphone. */
export const FriseReperes = ({ reperes, cadre }: { reperes: Repere[]; cadre: CadreCourbe }) => {
  const { t } = useTranslation();
  const elements = reperes.map((repere) => {
    const [gauche, droite] = bords(repere, cadre);
    return { ...repere, gauche, droite, centre: (gauche + droite) / 2, nom: t(`visuel.reperes.liste.${repere.id}.nom`), date: t(`visuel.reperes.liste.${repere.id}.date`) };
  });
  const avecNoms = cadre.largeur >= LARGEUR_NOMS;

  const largeurs = elements.map(({ nom, date }) => Math.ceil(Math.max(nom.length * 7, date.length * 6.4)) + 4);
  const places = avecNoms ? placerEtiquettes(elements.map(({ centre }, i) => ({ centre, largeur: largeurs[i] })), cadre.largeur) : [];
  const rangs = Math.max(0, ...places.map((place) => place.rang)) + 1;
  // De gauche à droite à l'écran : l'ordre des années est inversé en arabe.
  const ordre = elements.map((_, i) => i).sort((a, b) => elements[a].centre - elements[b].centre || (cadre.inverse ? b - a : a - b));
  const ecartees = ecarterPastilles(ordre.map((i) => elements[i].centre), PASTILLE + 2, cadre.gauche, cadre.droite);

  return (
    <div>
      <div className="relative" style={{ height: avecNoms ? 24 + rangs * HAUTEUR_RANG : 28 }} aria-hidden>
        <div className="absolute top-2 h-0.5 rounded bg-border" style={{ left: cadre.gauche, width: cadre.droite - cadre.gauche }} />
        {elements.map((element) =>
          element.fin === undefined ? (
            avecNoms && <span key={element.id} className={cn("absolute top-[3px] z-10 h-3 w-3 rounded-full border-2 border-card", TEINTES[element.teinte].fond)} style={{ left: element.centre - 6 }} />
          ) : (
            <span key={element.id} className={cn("absolute top-1 h-2.5 rounded-full", TEINTES[element.teinte].fond, !avecNoms && "opacity-40")} style={{ left: element.gauche, width: Math.max(element.droite - element.gauche, 8) }} />
          )
        )}
        {avecNoms
          ? elements.map((element, i) => (
              <div key={element.id}>
                {places[i].rang > 0 && (
                  <span className={cn("absolute w-px opacity-40", TEINTES[element.teinte].fond)} style={{ left: element.centre, top: 17, height: places[i].rang * HAUTEUR_RANG + 2 }} />
                )}
                <div className="absolute whitespace-nowrap text-center" style={{ left: places[i].gauche, width: largeurs[i], top: 20 + places[i].rang * HAUTEUR_RANG }} dir="auto">
                  <p className={cn("text-xs font-semibold leading-4", TEINTES[element.teinte].texte)}>{element.nom}</p>
                  <p className="text-[11px] leading-4 text-muted-foreground">{element.date}</p>
                </div>
              </div>
            ))
          : ordre.map((indice, rang) => (
              <span
                key={elements[indice].id}
                className={cn("absolute top-0 flex items-center justify-center rounded-full text-[11px] font-bold text-white ring-2 ring-card", TEINTES[elements[indice].teinte].fond)}
                style={{ left: ecartees[rang] - PASTILLE / 2, width: PASTILLE, height: PASTILLE }}
              >
                {indice + 1}
              </span>
            ))}
      </div>

      {/* Légende numérotée sur téléphone ; ailleurs, la même liste pour les lecteurs d'écran. */}
      <ol className={avecNoms ? "sr-only" : "mt-2 grid grid-cols-2 gap-x-3 gap-y-2"} aria-label={t("visuel.reperes.titre")}>
        {elements.map((element, i) => (
          <li key={element.id} className="flex min-w-0 items-start gap-1.5 text-xs leading-4">
            <span className={cn("mt-px flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white", TEINTES[element.teinte].fond)} aria-hidden>
              {i + 1}
            </span>
            <span className="min-w-0">
              {element.nom}
              <span className="block text-[11px] text-muted-foreground">{element.date}</span>
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[11px] leading-4 text-muted-foreground">{t("visuel.reperes.note")}</p>
    </div>
  );
};

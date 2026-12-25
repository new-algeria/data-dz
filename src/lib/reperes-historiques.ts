/**
 * Repères historiques des courbes : quelques grandes dates de l'Algérie, dessinées en pointillés sur le graphique
 * et nommées sur une frise en dessous. Ils situent la courbe dans le temps, ils n'expliquent jamais ses variations.
 * Noms et dates affichés : `visuel.reperes.liste.<id>` (fr, en, ar).
 */

export type TeinteRepere = "ambre" | "vert" | "bleu" | "ardoise" | "violet";

export interface Repere {
  id: string;
  /** Année du repère, ou première année de la période. */
  debut: number;
  /** Dernière année d'une période ; absente pour une date. */
  fin?: number;
  teinte: TeinteRepere;
}

const REPERES = {
  guerreLiberation: { debut: 1954, fin: 1962, teinte: "ambre" },
  independance: { debut: 1962, teinte: "vert" },
  hydrocarbures: { debut: 1971, teinte: "bleu" },
  seismeElAsnam: { debut: 1980, teinte: "ambre" },
  mondial1982: { debut: 1982, teinte: "vert" },
  petrole1986: { debut: 1986, teinte: "bleu" },
  can1990: { debut: 1990, teinte: "vert" },
  decennieNoire: { debut: 1992, fin: 2002, teinte: "ardoise" },
  seismeBoumerdes: { debut: 2003, teinte: "ambre" },
  petrole2014: { debut: 2014, teinte: "bleu" },
  mondial2014: { debut: 2014, teinte: "vert" },
  can2019: { debut: 2019, teinte: "vert" },
  covid: { debut: 2020, fin: 2022, teinte: "violet" },
} satisfies Record<string, Omit<Repere, "id">>;

export type IdRepere = keyof typeof REPERES;
export const IDS_REPERES = Object.keys(REPERES) as IdRepere[];

/** Repères de chaque thème, du plus important au moins important : au-delà de 6, les derniers sont retirés. */
const THEMES: Record<string, IdRepere[]> = {
  societe: ["independance", "decennieNoire", "covid", "guerreLiberation"],
  economie: ["independance", "decennieNoire", "covid", "petrole1986", "hydrocarbures", "guerreLiberation", "petrole2014"],
  football: ["can1990", "can2019", "mondial2014", "mondial1982", "decennieNoire", "covid"],
  seismes: ["seismeElAsnam", "seismeBoumerdes"],
};

/** Thème d'une catégorie du catalogue. Absente (environnement, culture…) : aucun repère, ils n'auraient pas de sens. */
const THEME_PAR_CATEGORIE: Record<string, string> = {
  administratif: "societe",
  sante: "societe",
  education: "societe",
  transport: "societe",
  telecom: "societe",
  services: "societe",
  agriculture: "societe",
  "sport-jeunesse": "societe",
  economie: "economie",
  emploi: "economie",
  energie: "economie",
};

/** Exceptions, donnée par donnée. */
const THEME_PAR_DONNEE: Record<string, string> = {
  "equipe-algerie-foot-m": "football",
  "seismes-algerie": "seismes",
  "surface-batie-wilayas": "societe",
};

/** Durée minimale d'une courbe pour que des repères l'éclairent. */
export const DUREE_MIN_REPERES = 15;
export const REPERES_MAX = 6;

/**
 * Repères d'une courbe annuelle, du plus ancien au plus récent ; vide si la courbe est trop courte.
 * Une date doit tomber après le début de la courbe, une période doit y être visible au moins à moitié.
 */
export function reperesCourbe(slug: string, categorie: string | null, premiere: number, derniere: number): Repere[] {
  const theme = THEME_PAR_DONNEE[slug] ?? THEME_PAR_CATEGORIE[categorie ?? ""];
  if (!theme || derniere - premiere < DUREE_MIN_REPERES) return [];
  return THEMES[theme]
    .map((id): Repere => ({ id, ...REPERES[id] }))
    .filter(({ debut, fin }) =>
      fin === undefined ? debut > premiere && debut <= derniere : Math.min(fin, derniere) - Math.max(debut, premiere) >= (fin - debut) / 2
    )
    .slice(0, REPERES_MAX)
    .sort((a, b) => a.debut - b.debut || (b.fin ?? b.debut) - (a.fin ?? a.debut));
}

/** Première et dernière année d'une courbe annuelle ; null si ses points sont des mois ou des jours. */
export function anneesCourbe(points: { temps: string; tri: number }[]): [number, number] | null {
  if (points.length < 2 || points.some((point) => !/^\d{4}$/.test(point.temps))) return null;
  return [points[0].tri, points[points.length - 1].tri];
}

/** Graduations rondes d'un axe des années (tous les 1, 2, 5, 10, 20 ou 50 ans), `maximum` au plus. */
export function graduationsAnnees(premiere: number, derniere: number, maximum: number): number[] {
  const pas = [1, 2, 5, 10, 20, 50].find((candidat) => (derniere - premiere) / candidat < maximum) ?? 100;
  const annees: number[] = [];
  for (let annee = Math.ceil(premiere / pas) * pas; annee <= derniere; annee += pas) annees.push(annee);
  return annees;
}

export interface EtiquetteAPlacer {
  /** Milieu du repère sur la frise, en pixels. */
  centre: number;
  largeur: number;
}

export interface EtiquettePlacee {
  gauche: number;
  rang: number;
}

const ESPACE_ETIQUETTES = 12;
const RANGS_MAX = 4;

/**
 * Place les noms sous la frise sans qu'ils se chevauchent, sur le moins de rangs possible. Chaque nom est centré sous son
 * repère, ou décalé d'un côté ; le trait qui le relie à la frise évite de traverser un autre nom.
 */
export function placerEtiquettes(etiquettes: EtiquetteAPlacer[], largeurTotale: number): EtiquettePlacee[] {
  let meilleur: EtiquettePlacee[] = etiquettes.map(({ centre, largeur }, rang) => ({ gauche: borner(centre - largeur / 2, largeurTotale - largeur), rang }));
  let meilleurCout = Infinity;

  const essayer = (places: EtiquettePlacee[], cout: number) => {
    if (cout >= meilleurCout) return;
    const indice = places.length;
    if (indice === etiquettes.length) {
      meilleur = places;
      meilleurCout = cout;
      return;
    }
    const { centre, largeur } = etiquettes[indice];
    const departs = [centre - largeur / 2, centre - 8, centre - largeur + 8];
    for (let rang = 0; rang < RANGS_MAX; rang++) {
      departs.forEach((depart, ancrage) => {
        const gauche = borner(depart, largeurTotale - largeur);
        const libre = places.every(
          (autre, i) => autre.rang !== rang || gauche + largeur + ESPACE_ETIQUETTES <= autre.gauche || autre.gauche + etiquettes[i].largeur + ESPACE_ETIQUETTES <= gauche
        );
        if (!libre) return;
        const traverses = places.filter((autre, i) => {
          const traverse = (x: number, debut: number, taille: number) => x > debut - 3 && x < debut + taille + 3;
          return autre.rang < rang ? traverse(centre, autre.gauche, etiquettes[i].largeur) : autre.rang > rang && traverse(etiquettes[i].centre, gauche, largeur);
        }).length;
        essayer([...places, { gauche, rang }], cout + rang * 10 + (ancrage > 0 ? 1 : 0) + traverses * 40);
      });
    }
  };
  essayer([], 0);
  return meilleur;
}

/** Écarte des pastilles trop proches (téléphone) en les gardant dans l'ordre et dans le cadre. */
export function ecarterPastilles(centres: number[], ecart: number, minimum: number, maximum: number): number[] {
  const positions = [...centres];
  positions.forEach((position, i) => (positions[i] = Math.max(position, i === 0 ? minimum : positions[i - 1] + ecart)));
  for (let i = positions.length - 1; i >= 0; i--) positions[i] = Math.min(positions[i], i === positions.length - 1 ? maximum : positions[i + 1] - ecart);
  return positions;
}

function borner(valeur: number, maximum: number): number {
  return Math.max(0, Math.min(valeur, Math.max(0, maximum)));
}

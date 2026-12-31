/**
 * Position du soleil dans le ciel d'une ville, pour le mode « Soleil » des villes en 3D. Formules de l'almanach
 * astronomique (à 0,02° près). L'Algérie est à UTC+1 toute l'année : pas d'heure d'été.
 */
export interface PositionSoleil {
  /** Degrés depuis le nord, dans le sens des aiguilles d'une montre. */
  azimut: number;
  /** Degrés au-dessus de l'horizon ; négatif la nuit. */
  hauteur: number;
}

/** Heures en minutes depuis minuit, à l'heure d'Algérie. */
export interface Journee {
  lever: number;
  /** Quand le soleil est au plus haut. */
  midi: number;
  coucher: number;
}

const RAD = Math.PI / 180;
const DECALAGE_MIN = 60;
/** Bord haut du soleil sur l'horizon, réfraction comprise. */
const HORIZON = -0.833;

/** Instant d'un jour (`AAAA-MM-JJ`) et d'une heure d'Algérie, en millisecondes. */
export const instant = (jour: string, minutes: number): number => Date.parse(`${jour}T00:00:00Z`) + (minutes - DECALAGE_MIN) * 60_000;

/** Jour et heure d'Algérie d'un instant. */
export function momentAlgerie(ms: number): { jour: string; minutes: number } {
  const date = new Date(ms + DECALAGE_MIN * 60_000);
  return { jour: date.toISOString().slice(0, 10), minutes: date.getUTCHours() * 60 + date.getUTCMinutes() };
}

export function positionSoleil(ms: number, lon: number, lat: number): PositionSoleil {
  const n = ms / 86_400_000 - 10_957.5; // jours depuis le 1er janvier 2000 à midi
  const anomalie = (357.528 + 0.9856003 * n) * RAD;
  const longitude = (280.46 + 0.9856474 * n + 1.915 * Math.sin(anomalie) + 0.02 * Math.sin(2 * anomalie)) * RAD;
  const obliquite = (23.439 - 4e-7 * n) * RAD;
  const ascension = Math.atan2(Math.cos(obliquite) * Math.sin(longitude), Math.cos(longitude));
  const declinaison = Math.asin(Math.sin(obliquite) * Math.sin(longitude));
  const angle = (280.46062 + 360.98564737 * n + lon) * RAD - ascension;
  const phi = lat * RAD;
  const hauteur = Math.asin(Math.sin(phi) * Math.sin(declinaison) + Math.cos(phi) * Math.cos(declinaison) * Math.cos(angle));
  const azimut = Math.atan2(-Math.sin(angle), Math.tan(declinaison) * Math.cos(phi) - Math.sin(phi) * Math.cos(angle));
  return { azimut: ((azimut / RAD) % 360 + 360) % 360, hauteur: hauteur / RAD };
}

/** Lever, midi solaire et coucher, à la minute. En Algérie, le soleil se lève et se couche tous les jours. */
export function journee(jour: string, lon: number, lat: number): Journee {
  const hauteurs = Array.from({ length: 1440 }, (_, minutes) => positionSoleil(instant(jour, minutes), lon, lat).hauteur);
  const visible = hauteurs.map((hauteur) => hauteur > HORIZON);
  return {
    lever: visible.indexOf(true),
    midi: hauteurs.indexOf(Math.max(...hauteurs)),
    coucher: visible.lastIndexOf(true),
  };
}

/** Heure montrée à l'ouverture : maintenant s'il fait jour, sinon le milieu de l'après-midi. */
export function minutesDepart(minutes: number, { lever, midi, coucher }: Journee): number {
  return minutes > lever + 30 && minutes < coucher - 30 ? minutes : Math.round((midi + coucher) / 2);
}

/** Longueur de l'ombre d'un objet sur un sol plat, en mètres ; `null` quand le soleil est trop bas pour la dire. */
export const longueurOmbre = (objet: number, hauteurSoleil: number): number | null => (hauteurSoleil < 3 ? null : objet / Math.tan(hauteurSoleil * RAD));

/** Direction parmi huit, dans l'ordre des textes `modele3d.soleil.directions` : nord, nord-est, est… */
export const directionCardinale = (azimut: number): number => Math.round(azimut / 45) % 8;

/** Jours qui disent tout d'une rue : le soleil le plus haut, le plus bas, et entre les deux. */
export const joursReperes = (annee: number) => ({ ete: `${annee}-06-21`, equinoxe: `${annee}-03-20`, hiver: `${annee}-12-21` });
export type JourRepere = keyof ReturnType<typeof joursReperes>;

/** Un pas de temps de la journée : au soleil ou à l'ombre. */
export interface Tranche {
  debut: number;
  fin: number;
  soleil: boolean;
}

/** Instants testés pour un point : un par pas, au milieu du pas. */
export function pasDuJour({ lever, coucher }: Journee, pas = 15): number[] {
  const nombre = Math.max(1, Math.round((coucher - lever) / pas));
  return Array.from({ length: nombre }, (_, i) => lever + ((i + 0.5) * (coucher - lever)) / nombre);
}

/** Pas de temps voisins réunis en tranches, et total au soleil arrondi au quart d'heure. */
export function ensoleillement(eclaires: boolean[], { lever, coucher }: Journee): { tranches: Tranche[]; total: number } {
  const pas = (coucher - lever) / eclaires.length;
  const tranches: Tranche[] = [];
  eclaires.forEach((soleil, i) => {
    const derniere = tranches[tranches.length - 1];
    if (derniere?.soleil === soleil) derniere.fin = lever + (i + 1) * pas;
    else tranches.push({ debut: lever + i * pas, fin: lever + (i + 1) * pas, soleil });
  });
  return { tranches, total: Math.round((eclaires.filter(Boolean).length * pas) / 15) * 15 };
}

/** `14:05`. */
export const heure = (minutes: number): string => {
  const total = Math.round(minutes);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

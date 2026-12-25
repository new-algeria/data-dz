import type { FeatureCollection, GeoJsonObject, LineString, Position } from "geojson";
import type { Emprise } from "./emprise";
import villes from "./villes-aeroports.json";
import verifies from "./vols-verifies.json";

/**
 * Liaisons aériennes (fichier `routes` de la donnée `aviation`) : une ligne par sens, réunies ici par paire
 * d'aéroports pour le globe des vols (`CarteLiaisons`). Le fichier ne contient que les vols internationaux d'Air Algérie.
 * Seuls les vols confirmés sont montrés : actifs ou saisonniers dans le fichier, ou vérifiés par nous dans
 * `vols-verifies.json` (date et au moins deux sources par vol, y compris des lignes que le fichier oublie).
 * Annoncés, suspendus et incertains sont écartés ; une ligne suspendue dans le fichier l'est aussi ici, même vérifiée.
 */
type Verification = { statut: "actif" | "saisonnier"; verifie_le: string; sources: string[] };
type Verifications = Record<string, Verification>;

export interface Liaison {
  /** « ALG-CDG » : départ côté Algérie s'il y en a un. */
  cle: string;
  a: string;
  b: string;
  km: number;
  saisonnier: boolean;
  /** Jours de vol connus (« mon »…), selon l'aéroport de départ. */
  jours: Record<string, string[]>;
  /** Tracé de `a` vers `b`. */
  trace: Position[];
}

export interface Aeroport {
  code: string;
  position: Position;
  /** Nom français du fichier, repli si la ville n'est pas connue. */
  nom: string;
  algerien: boolean;
  destinations: number;
}

export interface Reseau {
  liaisons: Liaison[];
  aeroports: Aeroport[];
}

const VERIFIES = verifies.vols as Verifications;
/** Aéroports des lignes ajoutées, absents du fichier. */
export const AEROPORTS_AJOUTES = verifies.aeroports as unknown as Record<string, { nom: string; position: Position; pays: string }>;
const VILLES: Record<string, string[]> = { ...villes.DZ, ...villes.monde };
export const JOURS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

const lignes = (donnees: GeoJsonObject) =>
  ((donnees as FeatureCollection).features ?? []).filter((feature) => feature.geometry?.type === "LineString");

/** Vrai pour un fichier de lignes qui relient deux aéroports (codes `from` et `to`). */
export function estLiaisons(donnees: GeoJsonObject): boolean {
  const premiere = lignes(donnees)[0]?.properties;
  return typeof premiere?.from === "string" && typeof premiere?.to === "string" && typeof premiere?.great_circle_km === "number";
}

/** Statut du fichier, complété par notre vérification. `null` : vol non confirmé, jamais affiché. */
function statutDe(sens: Record<string, unknown>[], verification?: Verification): "actif" | "saisonnier" | null {
  const statuts = sens.map((ligne) => ligne.status);
  if (statuts.includes("suspended") && !statuts.includes("active")) return null;
  if (verification) return verification.statut;
  return statuts.includes("active") ? "actif" : statuts.includes("seasonal") ? "saisonnier" : null;
}

const RAD = Math.PI / 180;

/** Plus court chemin sur le globe entre deux points, en `n` segments, et sa longueur en km. */
export function grandCercle(a: Position, b: Position, n = 48): { trace: Position[]; km: number } {
  const [u, v] = [a, b].map(([lon, lat]) => [Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD)]);
  const angle = Math.acos(Math.min(1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]));
  const trace = Array.from({ length: n + 1 }, (_, i): Position => {
    if (i === 0 || i === n || angle === 0) return i === n ? b : a;
    const [p, q] = [Math.sin((1 - i / n) * angle), Math.sin((i / n) * angle)].map((poids) => poids / Math.sin(angle));
    const [x, y, z] = [0, 1, 2].map((axe) => p * u[axe] + q * v[axe]);
    return [Math.atan2(y, x) / RAD, Math.asin(z) / RAD];
  });
  return { trace, km: Math.round(angle * 6371) };
}

/** Réunit l'aller et le retour des vols confirmés, et compte les destinations de chaque aéroport. `algeriens` : codes des aéroports du pays. */
export function construireReseau(donnees: GeoJsonObject, verifications: Verifications = VERIFIES, algeriens: Set<string> = new Set(Object.keys(villes.DZ))): Reseau {
  const paires = new Map<string, { a: string; b: string; trace: Position[]; sens: Record<string, unknown>[] }>();
  const aeroports = new Map<string, Aeroport>();
  for (const feature of lignes(donnees)) {
    const proprietes = feature.properties ?? {};
    const trace = (feature.geometry as LineString).coordinates;
    const de = String(proprietes.from);
    const vers = String(proprietes.to);
    if (trace.length < 2 || de === vers) continue;
    for (const [code, position, nom] of [[de, trace[0], proprietes.from_name], [vers, trace[trace.length - 1], proprietes.to_name]] as const) {
      if (!aeroports.has(code)) aeroports.set(code, { code, position, nom: String(nom ?? code), algerien: algeriens.has(code), destinations: 0 });
    }
    const inverser = algeriens.has(de) === algeriens.has(vers) ? de > vers : algeriens.has(vers);
    const [a, b] = inverser ? [vers, de] : [de, vers];
    const paire = paires.get(`${a}-${b}`) ?? { a, b, trace: inverser ? [...trace].reverse() : trace, sens: [] };
    paire.sens.push(proprietes);
    paires.set(`${a}-${b}`, paire);
  }
  for (const cle of Object.keys(verifications).filter((cle) => !paires.has(cle))) {
    const [a, b] = cle.split("-");
    for (const code of [a, b]) {
      const ajoute = AEROPORTS_AJOUTES[code];
      if (ajoute && !aeroports.has(code)) aeroports.set(code, { code, position: ajoute.position, nom: ajoute.nom, algerien: algeriens.has(code), destinations: 0 });
    }
    const [de, vers] = [aeroports.get(a), aeroports.get(b)];
    if (!de || !vers) continue;
    const { trace, km } = grandCercle(de.position, vers.position);
    paires.set(cle, { a, b, trace, sens: [{ great_circle_km: km }] });
  }
  const liaisons = [...paires].flatMap(([cle, { a, b, trace, sens }]): Liaison[] => {
    const statut = statutDe(sens, verifications[cle]);
    if (!statut) return [];
    aeroports.get(a)!.destinations += 1;
    aeroports.get(b)!.destinations += 1;
    return [{
      cle,
      a,
      b,
      trace,
      km: Number(sens[0].great_circle_km),
      saisonnier: statut === "saisonnier",
      jours: Object.fromEntries(sens.filter((ligne) => Array.isArray(ligne.days)).map((ligne) => [String(ligne.from), JOURS.filter((jour) => (ligne.days as string[]).includes(jour))])),
    }];
  });
  return {
    liaisons,
    aeroports: [...aeroports.values()].filter(({ destinations }) => destinations > 0).sort((x, y) => Number(y.algerien) - Number(x.algerien) || y.destinations - x.destinations || x.code.localeCompare(y.code)),
  };
}

/** Ville d'un aéroport dans la langue du site ; sinon le nom du fichier, sans « Aéroport international de ». */
export function villeAeroport({ code, nom }: Pick<Aeroport, "code" | "nom">, langue: string): string {
  const noms = VILLES[code];
  if (noms) return noms[langue === "ar" ? 2 : langue === "en" ? 1 : 0];
  return nom.replace(/^Aéroport (international )?(de la |de |du |d['’])?/i, "");
}

export const autreBout = (liaison: Liaison, code: string) => (liaison.a === code ? liaison.b : liaison.a);

/** Point du tracé à la fraction `t` (0 à 1) : avion qui avance le long de la ligne. */
export function pointSurTrace(trace: Position[], t: number): Position {
  const rang = Math.min(Math.max(t, 0), 1) * (trace.length - 1);
  const avant = Math.min(Math.floor(rang), trace.length - 2);
  const reste = rang - avant;
  return [0, 1].map((axe) => trace[avant][axe] + (trace[avant + 1][axe] - trace[avant][axe]) * reste);
}

/** Emprise des tracés donnés, ou null au-delà de 70° de longitude : mieux vaut alors montrer tout le globe. */
export function empriseLiaisons(liaisons: Liaison[]): Emprise | null {
  const points = liaisons.flatMap(({ trace }) => trace);
  if (points.length === 0) return null;
  const [x, y] = [0, 1].map((axe) => points.map((point) => point[axe]));
  const emprise: Emprise = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
  return emprise[2] - emprise[0] > 70 || emprise[3] - emprise[1] > 50 ? null : emprise;
}

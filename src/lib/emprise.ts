import type { GeoJsonObject, Geometry, Position } from "geojson";

export type Emprise = [number, number, number, number];

function parcourirPositions(geometrie: Geometry | null, visiter: (position: Position) => void) {
  if (!geometrie) return;
  switch (geometrie.type) {
    case "Point":
      visiter(geometrie.coordinates);
      break;
    case "MultiPoint":
    case "LineString":
      geometrie.coordinates.forEach(visiter);
      break;
    case "MultiLineString":
    case "Polygon":
      geometrie.coordinates.forEach((ligne) => ligne.forEach(visiter));
      break;
    case "MultiPolygon":
      geometrie.coordinates.forEach((polygone) => polygone.forEach((ligne) => ligne.forEach(visiter)));
      break;
    case "GeometryCollection":
      geometrie.geometries.forEach((sousGeometrie) => parcourirPositions(sousGeometrie, visiter));
      break;
  }
}

/** Emprise [ouest, sud, est, nord] d'un GeoJSON, ou `null` s'il ne contient aucune coordonnée. */
export function calculerEmprise(geojson: GeoJsonObject): Emprise | null {
  const emprise: Emprise = [Infinity, Infinity, -Infinity, -Infinity];
  const etendre = ([longitude, latitude]: Position) => {
    emprise[0] = Math.min(emprise[0], longitude);
    emprise[1] = Math.min(emprise[1], latitude);
    emprise[2] = Math.max(emprise[2], longitude);
    emprise[3] = Math.max(emprise[3], latitude);
  };

  if (geojson.type === "FeatureCollection") {
    (geojson as GeoJSON.FeatureCollection).features.forEach((entite) => parcourirPositions(entite.geometry, etendre));
  } else if (geojson.type === "Feature") {
    parcourirPositions((geojson as GeoJSON.Feature).geometry, etendre);
  } else {
    parcourirPositions(geojson as Geometry, etendre);
  }

  return Number.isFinite(emprise[0]) ? emprise : null;
}

/** Au-delà (en degrés, environ 300 km), la donnée n'est plus locale : la carte montre toute l'Algérie. */
const ETENDUE_LOCALE = 3;

/** Emprise de points, sans la part `ecart` la plus éloignée de chaque côté. */
function empriseCentrale(points: Position[], ecart: number): Emprise {
  const longitudes = points.map(([longitude]) => longitude).sort((a, b) => a - b);
  const latitudes = points.map(([, latitude]) => latitude).sort((a, b) => a - b);
  const debut = Math.floor(points.length * ecart);
  const fin = points.length - 1 - debut;
  return [longitudes[debut], latitudes[debut], longitudes[fin], latitudes[fin]];
}

const estLocale = ([ouest, sud, est, nord]: Emprise) => est - ouest <= ETENDUE_LOCALE && nord - sud <= ETENDUE_LOCALE;

/**
 * Cadrage d'une donnée qui ne couvre qu'une ville ou une région (arrêts de bus d'Alger), ou `null` si elle s'étend
 * sur le pays. Pour des points, quelques lieux isolés ne comptent pas : 1 % de chaque côté pour décider, 5 % pour cadrer
 * (la ligne Alger – Tizi Ouzou ne doit pas éloigner la carte d'Alger). Tracés et contours sont cadrés entiers.
 */
export function empriseLocale(collection: GeoJSON.FeatureCollection): Emprise | null {
  const geometries = collection.features.flatMap(({ geometry }) => (geometry ? [geometry] : []));
  const points = geometries.flatMap((geometrie) => (geometrie.type === "Point" ? [geometrie.coordinates] : []));
  if (points.length === 0 || points.length < geometries.length) {
    const emprise = calculerEmprise(collection);
    return emprise && estLocale(emprise) ? emprise : null;
  }
  return estLocale(empriseCentrale(points, 0.01)) ? empriseCentrale(points, 0.05) : null;
}

/** Cadre de l'Algérie : [ouest, sud, est, nord]. */
export const EMPRISE_ALGERIE: Emprise = [-8.7, 18.9, 12, 37.2];

/**
 * Vrai si la plupart des points sont à l'étranger (ambassades) : chercher une wilaya sur la carte n'a alors pas de sens.
 * La majorité décide, et non l'étendue : un seul point mal saisi ne doit pas retirer la recherche d'une donnée algérienne.
 */
export function surtoutHorsAlgerie(geojson: GeoJsonObject): boolean {
  if (geojson.type !== "FeatureCollection") return false;
  const points = (geojson as GeoJSON.FeatureCollection).features.flatMap(({ geometry }) => (geometry?.type === "Point" ? [geometry.coordinates] : []));
  const [ouest, sud, est, nord] = EMPRISE_ALGERIE;
  const dedans = points.filter(([longitude, latitude]) => longitude >= ouest && longitude <= est && latitude >= sud && latitude <= nord);
  return points.length > 0 && dedans.length * 2 < points.length;
}

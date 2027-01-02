import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "framer-motion";
import type { GeoJsonObject } from "geojson";
import type { ZoneAffichee } from "@/components/fiche/GlobeDonnees";
import { PARAMETRE_ZONE } from "@/components/fiche/ZoneCarte";
import { FilmDepots } from "@/components/nettoyage/FilmDepots";
import { COULEURS_PRIORITE, type DepotTwiza, type PrioriteDepot } from "@/lib/carte-twiza";
import { avecMoments, chronologie } from "@/lib/film-depots";

/** Fond OpenStreetMap un peu décoloré : ce sont les dépôts qui doivent ressortir. */
const STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm", paint: { "raster-saturation": -0.55, "raster-contrast": -0.08 } }],
};
/** Nord du pays, où se trouvent presque tous les signalements ; carte en hauteur : centrée plus au sud, pas sur la mer. */
const vueDepart = (cadre: HTMLElement): maplibregl.LngLatBoundsLike => [
  [-2.3, cadre.clientHeight > cadre.clientWidth ? 29.5 : 33.6],
  [8.7, 37.4],
];
const VIDE = { type: "FeatureCollection" as const, features: [] };
const PAR_PRIORITE = (haute: number | string, moyenne: number | string, normale: number | string) =>
  ["match", ["get", "priorite"], "haute", haute, "moyenne", moyenne, normale] as unknown as maplibregl.ExpressionSpecification;
/** Rayon d'un point selon le zoom, de la priorité haute à la normale : pour MapLibre et pour le film. */
const RAYONS: [zoom: number, rayons: [number, number, number]][] = [
  [5, [5, 4, 3]],
  [12, [10, 8, 6]],
  [16, [13, 11, 9]],
];
const rayonDepot = (zoom: number, priorite: PrioriteDepot) => {
  const rang = priorite === "haute" ? 0 : priorite === "moyenne" ? 1 : 2;
  const suivant = RAYONS.findIndex(([z]) => zoom < z);
  if (suivant === 0) return RAYONS[0][1][rang];
  if (suivant < 0) return RAYONS[RAYONS.length - 1][1][rang];
  const [[z1, r1], [z2, r2]] = [RAYONS[suivant - 1], RAYONS[suivant]];
  return r1[rang] + ((zoom - z1) / (z2 - z1)) * (r2[rang] - r1[rang]);
};

interface CarteDepotsProps {
  /** Tous les dépôts : un point de la carte est retrouvé par son rang dans cette liste. */
  tous: DepotTwiza[];
  /** Points affichés (`depotsEnGeoJSON()`), déjà limités à la zone choisie. */
  points: GeoJsonObject;
  choisi: DepotTwiza | null;
  onChoisir: (depot: DepotTwiza | null) => void;
  /** Wilaya ou commune cherchée : voile autour, contour, carte cadrée dessus (`useZoneCarte`). */
  zone: ZoneAffichee | null;
  /** Élément mis en plein écran : la carte avec sa recherche et la fiche du dépôt, pas la carte seule. */
  cadre: RefObject<HTMLElement>;
}

const CarteDepots = ({ tous, points, choisi, onChoisir, zone, cadre }: CarteDepotsProps) => {
  const { t } = useTranslation();
  const reduit = useReducedMotion();
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<maplibregl.Map | null>(null);
  const [prete, setPrete] = useState(false);
  const dernier = useRef({ tous, onChoisir });
  dernier.current = { tous, onChoisir };
  const chrono = useMemo(() => chronologie(tous), [tous]);
  const pointsDates = useMemo(() => chrono && avecMoments(points, chrono), [points, chrono]);
  // Lu à l'arrivée : une zone demandée dans l'adresse passe avant le film.
  const [zoneDemandee] = useState(() => new URLSearchParams(window.location.search).has(PARAMETRE_ZONE));

  useEffect(() => {
    if (!conteneur.current) return;
    const map = new maplibregl.Map({ container: conteneur.current, style: STYLE, bounds: vueDepart(conteneur.current), fitBoundsOptions: { padding: 12 }, minZoom: 3.5, maxZoom: 18, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
      locale: {
        "NavigationControl.ZoomIn": t("nettoyage.commandes.zoomer"),
        "NavigationControl.ZoomOut": t("nettoyage.commandes.dezoomer"),
        "FullscreenControl.Enter": t("nettoyage.commandes.pleinEcran"),
        "FullscreenControl.Exit": t("nettoyage.commandes.quitter"),
        "GeolocateControl.FindMyLocation": t("nettoyage.commandes.position"),
        "GeolocateControl.LocationNotAvailable": t("nettoyage.commandes.positionIndisponible"),
      },
    });
    carte.current = map;
    map.touchZoomRotate.disableRotation();
    // Molette activée au premier clic, coupée quand la souris sort : la page continue de défiler (comme sur les fiches).
    map.scrollZoom.disable();
    map.getCanvasContainer().addEventListener("mouseleave", () => map.scrollZoom.disable());
    // En bas à droite, sous le pouce. La position du visiteur reste dans son navigateur : elle n'est envoyée nulle part.
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-right");
    map.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, fitBoundsOptions: { maxZoom: 14 } }), "bottom-right");
    map.addControl(new maplibregl.FullscreenControl({ container: cadre.current ?? undefined }), "bottom-right");
    map.on("load", () => {
      map.addSource("zone-masque", { type: "geojson", data: VIDE });
      map.addSource("zone-trace", { type: "geojson", data: VIDE });
      map.addLayer({ id: "zone-masque", type: "fill", source: "zone-masque", paint: { "fill-color": "#0f172a", "fill-opacity": 0.38 } });
      map.addLayer({ id: "zone-halo", type: "line", source: "zone-trace", paint: { "line-color": "#fff", "line-width": 5, "line-opacity": 0.9 } });
      map.addLayer({ id: "zone-contour", type: "line", source: "zone-trace", paint: { "line-color": "#059669", "line-width": 2.5 } });
      map.addSource("lien", { type: "geojson", data: VIDE });
      map.addSource("depots", { type: "geojson", data: VIDE });
      map.addSource("choisi", { type: "geojson", data: VIDE });
      map.addLayer({ id: "lien", type: "line", source: "lien", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": "#1d4ed8", "line-width": 2.5, "line-dasharray": [2, 1.5] } });
      map.addLayer({ id: "ecole", type: "circle", source: "lien", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-radius": 7, "circle-color": "#1d4ed8", "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
      map.addLayer({
        id: "depots",
        type: "circle",
        source: "depots",
        paint: {
          "circle-color": PAR_PRIORITE(COULEURS_PRIORITE.haute, COULEURS_PRIORITE.moyenne, COULEURS_PRIORITE.normale),
          "circle-radius": ["interpolate", ["linear"], ["zoom"], ...RAYONS.flatMap(([zoom, rayons]) => [zoom, PAR_PRIORITE(...rayons)])] as unknown as maplibregl.ExpressionSpecification,
          "circle-stroke-color": "#fff",
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 12, 2],
        },
      });
      map.addLayer({ id: "choisi", type: "circle", source: "choisi", paint: { "circle-radius": 17, "circle-opacity": 0, "circle-stroke-color": "#111827", "circle-stroke-width": 3 } });
      setPrete(true);
    });
    // Le point le plus proche du doigt, dans une zone de 16 px (6 à la souris) : un point de 5 px serait difficile à viser.
    const doigt = window.matchMedia("(pointer: coarse)").matches ? 16 : 6;
    const sousLeDoigt = ({ point: { x, y } }: maplibregl.MapMouseEvent, marge: number) => {
      if (!map.getLayer("depots")) return undefined;
      const ecart = (f: maplibregl.MapGeoJSONFeature) => {
        const position = map.project((f.geometry as GeoJSON.Point).coordinates as [number, number]);
        return Math.hypot(position.x - x, position.y - y);
      };
      return map.queryRenderedFeatures([[x - marge, y - marge], [x + marge, y + marge]], { layers: ["depots"] }).sort((a, b) => ecart(a) - ecart(b))[0];
    };
    map.on("click", (evenement) => {
      map.scrollZoom.enable();
      const trouve = sousLeDoigt(evenement, doigt);
      dernier.current.onChoisir(trouve ? (dernier.current.tous[Number(trouve.properties.indice)] ?? null) : null);
    });
    map.on("mousemove", (evenement) => {
      map.getCanvas().style.cursor = sousLeDoigt(evenement, 3) ? "pointer" : "";
    });
    const observateur = new ResizeObserver(() => map.resize());
    observateur.observe(conteneur.current);
    return () => {
      observateur.disconnect();
      map.remove();
      carte.current = null;
    };
    // La carte se crée une fois : les textes de ses boutons sont ceux de la langue à l'arrivée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (prete) (carte.current?.getSource("depots") as maplibregl.GeoJSONSource | undefined)?.setData((pointsDates ?? points) as GeoJSON.GeoJSON);
  }, [prete, points, pointsDates]);

  const zonePrecedente = useRef<string | null>(null);
  useEffect(() => {
    const map = carte.current;
    if (!prete || !map) return;
    (map.getSource("zone-masque") as maplibregl.GeoJSONSource).setData(zone?.masque ?? VIDE);
    (map.getSource("zone-trace") as maplibregl.GeoJSONSource).setData(zone?.trace ?? VIDE);
    const cle = zone?.cle ?? null;
    if (cle === zonePrecedente.current) return;
    zonePrecedente.current = cle;
    const duration = reduit ? 0 : 900;
    if (zone) map.fitBounds(zone.boite, { padding: { top: zone.margeHaut, bottom: 32, left: 24, right: 56 }, maxZoom: 14, duration });
    else map.fitBounds(vueDepart(map.getContainer()), { padding: 12, duration });
  }, [prete, zone, reduit]);

  // Dépôt choisi : anneau, école la plus proche et trait entre les deux.
  useEffect(() => {
    const map = carte.current;
    if (!prete || !map) return;
    const point = choisi ? [choisi.lon, choisi.lat] : null;
    const ecole = choisi?.ecole ? [choisi.ecole.lon, choisi.ecole.lat] : null;
    const trace = (type: "Point" | "LineString", coordinates: number[] | number[][]) => ({ type: "Feature" as const, properties: {}, geometry: { type, coordinates } as GeoJSON.Geometry });
    (map.getSource("choisi") as maplibregl.GeoJSONSource).setData({ ...VIDE, features: point ? [trace("Point", point)] : [] });
    (map.getSource("lien") as maplibregl.GeoJSONSource).setData({ ...VIDE, features: point && ecole ? [trace("LineString", [point, ecole]), trace("Point", ecole)] : [] });
    if (point) {
      // Sur téléphone, la fiche couvre le bas de la carte : le point est remonté au-dessus.
      const cachee = window.matchMedia("(max-width: 1023px)").matches ? map.getContainer().clientHeight * 0.27 : 0;
      map.easeTo({ center: point as [number, number], zoom: Math.max(map.getZoom(), 15), offset: [0, -cachee], duration: reduit ? 0 : 900 });
    }
  }, [prete, choisi, reduit]);

  return (
    <div className="relative flex h-full flex-col">
      <div ref={conteneur} className="min-h-0 w-full flex-1" role="region" aria-label={t("nettoyage.carteLabel")} dir="ltr" />
      {/* Place de la frise gardée pendant le chargement : la carte ne change pas de taille. */}
      {chrono && pointsDates && (prete && carte.current ? <FilmDepots carte={carte.current} points={pointsDates} chrono={chrono} momentChoisi={choisi ? (chrono.moments[tous.indexOf(choisi)] ?? 0) : null} sansFilm={zoneDemandee || zone !== null} rayon={rayonDepot} /> : <div className="h-[4.5rem] shrink-0 border-t bg-white dark:bg-gray-900" />)}
    </div>
  );
};

export default CarteDepots;

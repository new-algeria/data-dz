import { useEffect, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "framer-motion";
import { COULEURS_PRIORITE, depotsEnGeoJSON, empriseDepots, type DepotTwiza } from "@/lib/carte-twiza";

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

interface CarteDepotsProps {
  /** Tous les dépôts : un point de la carte est retrouvé par son rang dans cette liste. */
  tous: DepotTwiza[];
  visibles: DepotTwiza[];
  choisi: DepotTwiza | null;
  onChoisir: (depot: DepotTwiza | null) => void;
  /** Change quand il faut recadrer la carte sur les dépôts visibles (wilaya choisie). */
  cadrage: string;
}

const CarteDepots = ({ tous, visibles, choisi, onChoisir, cadrage }: CarteDepotsProps) => {
  const { t } = useTranslation();
  const reduit = useReducedMotion();
  const conteneur = useRef<HTMLDivElement>(null);
  const carte = useRef<maplibregl.Map | null>(null);
  const [prete, setPrete] = useState(false);
  const dernier = useRef({ tous, onChoisir, visibles });
  dernier.current = { tous, onChoisir, visibles };

  useEffect(() => {
    if (!conteneur.current) return;
    const map = new maplibregl.Map({ container: conteneur.current, style: STYLE, bounds: vueDepart(conteneur.current), fitBoundsOptions: { padding: 12 }, minZoom: 3.5, maxZoom: 18, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
    carte.current = map;
    map.touchZoomRotate.disableRotation();
    // Molette activée au premier clic, coupée quand la souris sort : la page continue de défiler (comme sur les fiches).
    map.scrollZoom.disable();
    map.getCanvasContainer().addEventListener("mouseleave", () => map.scrollZoom.disable());
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
    map.on("load", () => {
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
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, PAR_PRIORITE(5, 4, 3), 12, PAR_PRIORITE(10, 8, 6), 16, PAR_PRIORITE(13, 11, 9)],
          "circle-stroke-color": "#fff",
          "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 5, 0.8, 12, 2],
        },
      });
      map.addLayer({ id: "choisi", type: "circle", source: "choisi", paint: { "circle-radius": 17, "circle-opacity": 0, "circle-stroke-color": "#111827", "circle-stroke-width": 3 } });
      setPrete(true);
    });
    // Une zone de 6 px autour du doigt : un point de 5 px serait difficile à viser.
    const sousLeDoigt = ({ point: { x, y } }: maplibregl.MapMouseEvent, marge: number) =>
      map.getLayer("depots") ? map.queryRenderedFeatures([[x - marge, y - marge], [x + marge, y + marge]], { layers: ["depots"] })[0] : undefined;
    map.on("click", (evenement) => {
      map.scrollZoom.enable();
      const trouve = sousLeDoigt(evenement, 6);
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
  }, []);

  useEffect(() => {
    if (prete) (carte.current?.getSource("depots") as maplibregl.GeoJSONSource | undefined)?.setData(depotsEnGeoJSON(visibles, tous));
  }, [prete, visibles, tous]);

  useEffect(() => {
    const emprise = cadrage ? empriseDepots(dernier.current.visibles) : null;
    if (!prete || !carte.current) return;
    carte.current.fitBounds(emprise ?? vueDepart(carte.current.getContainer()), { padding: emprise ? 60 : 12, maxZoom: 13, duration: reduit ? 0 : 900 });
  }, [prete, cadrage, reduit]);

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
      const cachee = window.matchMedia("(max-width: 1023px)").matches ? map.getContainer().clientHeight * 0.25 : 0;
      map.easeTo({ center: point as [number, number], zoom: Math.max(map.getZoom(), 15), offset: [0, -cachee], duration: reduit ? 0 : 900 });
    }
  }, [prete, choisi, reduit]);

  return <div ref={conteneur} className="h-full w-full" role="region" aria-label={t("nettoyage.carteLabel")} dir="ltr" />;
};

export default CarteDepots;

import { useEffect, useMemo, useRef, useState } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, ChevronRight, Search } from "lucide-react";
import type { FeatureCollection, GeoJsonObject } from "geojson";
import { useLangue } from "@/hooks/use-langue";
import { localeNombres } from "@/lib/fichiers";
import { urlDrapeau } from "@/lib/drapeaux";
import { AEROPORTS_AJOUTES, autreBout, construireReseau, empriseLiaisons, JOURS, pointSurTrace, villeAeroport, type Aeroport, type Liaison } from "@/lib/liaisons";
import type { Fichier } from "@/lib/types";
import { Drapeau } from "@/components/Drapeau";

/** Globe de nuit dessiné avec les seuls continents (Natural Earth, domaine public) : aucune tuile, aucun service externe. */
const STYLE_NUIT: maplibregl.StyleSpecification = {
  version: 8,
  projection: { type: "globe" },
  sky: { "sky-color": "#0b3b4a", "horizon-color": "#34d399", "fog-color": "#0b3b4a", "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.9, 4, 0.6, 7, 0] },
  sources: { monde: { type: "geojson", data: "/cartes/monde.geojson" } },
  layers: [
    { id: "ocean", type: "background", paint: { "background-color": "#071a2b" } },
    { id: "terre", type: "fill", source: "monde", filter: ["==", ["get", "genre"], "terre"], paint: { "fill-color": "#16384c", "fill-antialias": false } },
    { id: "cotes", type: "line", source: "monde", filter: ["==", ["get", "genre"], "terre"], paint: { "line-color": "#3a6a80", "line-width": 0.6 } },
    { id: "algerie", type: "fill", source: "monde", filter: ["==", ["get", "genre"], "algerie"], paint: { "fill-color": "#10b981", "fill-opacity": 0.45 } },
    { id: "algerie-contour", type: "line", source: "monde", filter: ["==", ["get", "genre"], "algerie"], paint: { "line-color": "#6ee7b7", "line-width": 1.2 } },
  ],
};
const VIDE: FeatureCollection = { type: "FeatureCollection", features: [] };
const CENTRE: [number, number] = [12, 30];
/** Images par seconde des points lumineux : fluide sans fatiguer un téléphone. */
const IMAGES_PAR_SECONDE = 24;

const codePays = (pays: Record<string, string>, code: string): string | undefined => pays[code] ?? AEROPORTS_AJOUTES[code]?.pays;

const DRAPEAUX = new Map<string, Promise<HTMLImageElement | null>>();
/** Drapeau prêt à dessiner, chargé une fois par pays ; `null` si l'image manque. */
function chargerDrapeau(pays: string): Promise<HTMLImageElement | null> {
  const connu = DRAPEAUX.get(pays);
  if (connu) return connu;
  const image = new Image();
  const attente = new Promise<HTMLImageElement | null>((resoudre) => {
    image.onload = () => resoudre(image);
    image.onerror = () => resoudre(null);
  });
  image.src = urlDrapeau(pays);
  DRAPEAUX.set(pays, attente);
  return attente;
}

/** Nom de ville dessiné sur un canvas, drapeau devant : toutes les langues (arabe compris) sans police externe. */
function imageNom(texte: string, algerien: boolean, drapeau: HTMLImageElement | null): ImageData | null {
  const echelle = 2;
  const canvas = document.createElement("canvas");
  const dessin = canvas.getContext("2d", { willReadFrequently: true });
  if (!dessin) return null;
  const police = `600 ${12 * echelle}px Inter, system-ui, sans-serif`;
  dessin.font = police;
  const [largeur, hauteur] = [15 * echelle, 11 * echelle];
  const decalage = drapeau ? largeur + 5 * echelle : 0;
  canvas.width = Math.ceil(dessin.measureText(texte).width) + 10 * echelle + decalage;
  canvas.height = 20 * echelle;
  dessin.font = police;
  dessin.textAlign = "center";
  dessin.textBaseline = "middle";
  dessin.lineJoin = "round";
  dessin.lineWidth = 4 * echelle;
  dessin.strokeStyle = "rgba(4, 16, 28, 0.85)";
  dessin.strokeText(texte, (canvas.width + decalage) / 2, canvas.height / 2);
  dessin.fillStyle = algerien ? "#a7f3d0" : "#e2f2fb";
  dessin.fillText(texte, (canvas.width + decalage) / 2, canvas.height / 2);
  if (drapeau) {
    const [x, y] = [4 * echelle, (canvas.height - hauteur) / 2];
    dessin.fillStyle = "rgba(4, 16, 28, 0.85)";
    dessin.fillRect(x - echelle, y - echelle, largeur + 2 * echelle, hauteur + 2 * echelle);
    dessin.drawImage(drapeau, x, y, largeur, hauteur);
  }
  return dessin.getImageData(0, 0, canvas.width, canvas.height);
}

/** Pays de chaque aéroport, lus dans le fichier `route-endpoints` de la même donnée. */
function usePays(fichiers: Fichier[]) {
  const url = fichiers.find((fichier) => fichier.format === "json" && fichier.nom?.startsWith("route-endpoints"))?.url;
  return useQuery({
    queryKey: ["pays-aeroports", url],
    enabled: Boolean(url),
    staleTime: Infinity,
    queryFn: async () => {
      const reponse = await fetch(url!);
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      const lignes = (await reponse.json()) as { iata?: string; country?: string }[];
      return Object.fromEntries(lignes.filter((ligne) => ligne.iata && ligne.country).map((ligne) => [ligne.iata!, ligne.country!])) as Record<string, string>;
    },
  });
}

interface CarteLiaisonsProps {
  donnees: GeoJsonObject;
  /** Tous les fichiers de la donnée (pays des aéroports). */
  fichiers: Fichier[];
}

/**
 * Globe des vols : chaque ligne relie deux aéroports, un point lumineux y avance. Choisir un aéroport (liste, recherche ou
 * clic sur le globe) isole ses vols ; survoler une destination allume son trait.
 */
export const CarteLiaisons = ({ donnees, fichiers }: CarteLiaisonsProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const mouvementReduit = useReducedMotion();
  const conteneur = useRef<HTMLDivElement>(null);
  const refCarte = useRef<maplibregl.Map | null>(null);
  const [prete, setPrete] = useState(false);
  const [indisponible, setIndisponible] = useState(false);
  const [choisi, setChoisi] = useState<string | null>(null);
  const [survol, setSurvol] = useState<string | null>(null);

  const { data: pays } = usePays(fichiers);
  const reseau = useMemo(() => {
    const algeriens = pays && Object.keys(pays).filter((code) => pays[code] === "DZ");
    return construireReseau(donnees, undefined, algeriens?.length ? new Set(algeriens) : undefined);
  }, [donnees, pays]);
  const parCode = useMemo(() => new Map(reseau.aeroports.map((aeroport) => [aeroport.code, aeroport])), [reseau]);
  const visibles = useMemo(() => (choisi ? reseau.liaisons.filter(({ a, b }) => a === choisi || b === choisi) : reseau.liaisons), [reseau, choisi]);
  const ville = (code: string) => villeAeroport(parCode.get(code) ?? { code, nom: code }, langue);

  // Textes et données lus par les écouteurs de la carte, créés une seule fois.
  const refTexte = useRef<(genre: "vol" | "aeroport", cle: string) => string>(() => "");
  const formatKm = useMemo(() => new Intl.NumberFormat(localeNombres(langue)), [langue]);
  refTexte.current = (genre, cle) => {
    if (genre === "aeroport") return `${ville(cle)} · ${t("liaisons.destinations", { count: parCode.get(cle)?.destinations ?? 0 })}`;
    const liaison = reseau.liaisons.find((l) => l.cle === cle);
    return liaison ? `${ville(liaison.a)} ↔ ${ville(liaison.b)} · ${formatKm.format(liaison.km)} km` : "";
  };

  useEffect(() => {
    if (!conteneur.current) return;
    let carte: maplibregl.Map;
    try {
      carte = new maplibregl.Map({ container: conteneur.current, style: STYLE_NUIT, center: CENTRE, zoom: 1, minZoom: 0.3, maxZoom: 9, attributionControl: false });
    } catch (erreur) {
      console.error("globe des vols :", erreur);
      setIndisponible(true);
      return;
    }
    refCarte.current = carte;
    carte.scrollZoom.disable();
    carte.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    carte.addControl(new maplibregl.FullscreenControl(), "top-right");
    const couperMolette = () => carte.scrollZoom.disable();
    carte.getCanvasContainer().addEventListener("mouseleave", couperMolette);

    const infobulle = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "popup-infobulle", offset: 12, maxWidth: "none" });
    /** Aéroport d'abord, sinon ligne, sous le doigt ou la souris (marge de quelques pixels). */
    const viser = (point: maplibregl.Point, marge: number) => {
      const zone: [maplibregl.PointLike, maplibregl.PointLike] = [[point.x - marge, point.y - marge], [point.x + marge, point.y + marge]];
      const [aeroport] = carte.getLayer("aeroports") ? carte.queryRenderedFeatures(zone, { layers: ["aeroports", "noms"] }) : [];
      if (aeroport) return { genre: "aeroport" as const, cle: String(aeroport.properties.code) };
      const [vol] = carte.getLayer("vols") ? carte.queryRenderedFeatures(zone, { layers: ["vols"] }) : [];
      return vol ? { genre: "vol" as const, cle: String(vol.properties.cle) } : null;
    };
    carte.on("mousemove", (evenement) => {
      const cible = viser(evenement.point, 3);
      carte.getCanvas().style.cursor = cible ? "pointer" : "";
      setSurvol(cible?.genre === "vol" ? cible.cle : null);
      if (cible) infobulle.setLngLat(evenement.lngLat).setText(refTexte.current(cible.genre, cible.cle)).addTo(carte);
      else infobulle.remove();
    });
    carte.on("mouseout", () => {
      infobulle.remove();
      setSurvol(null);
    });
    carte.on("click", (evenement) => {
      carte.scrollZoom.enable();
      const cible = viser(evenement.point, 8);
      if (cible?.genre === "aeroport") {
        infobulle.remove();
        setChoisi(cible.cle);
      } else if (cible) {
        setSurvol(cible.cle);
        infobulle.setLngLat(evenement.lngLat).setText(refTexte.current("vol", cible.cle)).addTo(carte);
      } else infobulle.remove();
    });
    carte.on("load", () => {
      carte.addSource("vols", { type: "geojson", data: VIDE, lineMetrics: true });
      carte.addSource("aeroports", { type: "geojson", data: VIDE });
      carte.addSource("points", { type: "geojson", data: VIDE });
      carte.addLayer({ id: "halo", type: "line", source: "vols", paint: { "line-color": "#34d399", "line-width": 5, "line-blur": 5, "line-opacity": 0.25 } });
      carte.addLayer({
        id: "vols", type: "line", source: "vols", layout: { "line-cap": "round" },
        paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 1, 1.1, 5, 2], "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, "#6ee7b7", 0.5, "#22d3ee", 1, "#7dd3fc"] },
      });
      carte.addLayer({ id: "survol", type: "line", source: "vols", filter: ["==", ["get", "cle"], ""], layout: { "line-cap": "round" }, paint: { "line-color": "#ffffff", "line-width": 3.5 } });
      carte.addLayer({ id: "points-halo", type: "circle", source: "points", paint: { "circle-radius": 6, "circle-color": "#ecfeff", "circle-blur": 1, "circle-opacity": 0.55 } });
      carte.addLayer({ id: "points", type: "circle", source: "points", paint: { "circle-radius": 1.8, "circle-color": "#ffffff" } });
      carte.addLayer({
        id: "aeroports", type: "circle", source: "aeroports",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["sqrt", ["get", "destinations"]], 1, 3, 8, 7],
          "circle-color": ["case", ["get", "algerien"], "#10b981", "#7dd3fc"],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": ["case", ["get", "choisi"], 3, 1],
        },
      });
      carte.addLayer({
        id: "noms", type: "symbol", source: "aeroports",
        layout: { "icon-image": ["concat", "nom-", ["get", "code"]], "icon-anchor": "bottom", "icon-offset": [0, -6], "icon-padding": 1, "symbol-sort-key": ["get", "ordre"] },
      });
      setPrete(true);
    });
    return () => {
      carte.getCanvasContainer().removeEventListener("mouseleave", couperMolette);
      carte.remove();
      refCarte.current = null;
      setPrete(false);
    };
  }, []);

  // Noms des villes dans la langue du site.
  useEffect(() => {
    const carte = refCarte.current;
    if (!carte || !prete) return;
    let annule = false;
    const poser = (aeroport: Aeroport, drapeau: HTMLImageElement | null) => {
      const image = imageNom(villeAeroport(aeroport, langue), aeroport.algerien, drapeau);
      const id = `nom-${aeroport.code}`;
      if (carte.hasImage(id)) carte.removeImage(id);
      if (image) carte.addImage(id, image, { pixelRatio: 2 });
    };
    for (const aeroport of reseau.aeroports) {
      // Le nom d'abord, le drapeau dès qu'il est chargé. Pas de drapeau en Algérie : le pays est déjà en vert.
      poser(aeroport, null);
      const codeDuPays = aeroport.algerien ? undefined : codePays(pays ?? {}, aeroport.code);
      if (codeDuPays) void chargerDrapeau(codeDuPays).then((drapeau) => !annule && drapeau && refCarte.current === carte && poser(aeroport, drapeau));
    }
    return () => {
      annule = true;
    };
  }, [reseau, langue, prete, pays]);

  // Vols et aéroports affichés, puis cadrage : tout le globe, ou les destinations de l'aéroport choisi.
  const premier = useRef(true);
  useEffect(() => {
    const carte = refCarte.current;
    if (!carte || !prete) return;
    const codes = new Set(visibles.flatMap(({ a, b }) => [a, b]));
    (carte.getSource("vols") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: visibles.map((liaison) => ({ type: "Feature", properties: { cle: liaison.cle }, geometry: { type: "LineString", coordinates: liaison.trace } })),
    });
    (carte.getSource("aeroports") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: reseau.aeroports
        .filter(({ code }) => codes.has(code))
        .map(({ code, position, algerien, destinations }) => ({
          type: "Feature",
          properties: { code, algerien, destinations, choisi: code === choisi, ordre: code === choisi ? -1000 : -destinations },
          geometry: { type: "Point", coordinates: position },
        })),
    });
    const cadre = carte.getContainer();
    // Globe entier : son diamètre occupe presque tout le petit côté du cadre.
    const zoomGlobe = Math.log2((Math.min(cadre.clientWidth, cadre.clientHeight) * 1.2 * Math.PI) / 512) + Math.log2(Math.cos((CENTRE[1] * Math.PI) / 180));
    const duree = mouvementReduit ? 0 : 1600;
    const emprise = choisi ? empriseLiaisons(visibles) : null;
    if (emprise) carte.fitBounds(emprise, { padding: { top: 48, bottom: 32, left: 40, right: 56 }, maxZoom: 5, duration: duree });
    else if (premier.current && !mouvementReduit) {
      // Arrivée : la Terre tourne jusqu'à l'Algérie.
      carte.jumpTo({ center: [CENTRE[0] + 70, 15], zoom: zoomGlobe - 0.4 });
      carte.easeTo({ center: CENTRE, zoom: zoomGlobe, duration: 2400 });
    } else carte.easeTo({ center: CENTRE, zoom: zoomGlobe, duration: duree });
    premier.current = false;
  }, [visibles, reseau, choisi, prete, mouvementReduit]);

  useEffect(() => {
    if (prete) refCarte.current?.setFilter("survol", ["==", ["get", "cle"], survol ?? ""]);
  }, [survol, prete]);

  // Points lumineux le long des vols : arrêtés hors de l'écran, onglet caché, ou « réduire les animations ».
  useEffect(() => {
    const carte = refCarte.current;
    const cadre = conteneur.current;
    if (!carte || !cadre || !prete || mouvementReduit) return;
    const source = carte.getSource("points") as maplibregl.GeoJSONSource;
    let image = 0;
    let dernier = 0;
    const avancer = (temps: number) => {
      image = requestAnimationFrame(avancer);
      if (temps - dernier < 1000 / IMAGES_PAR_SECONDE) return;
      dernier = temps;
      source.setData({
        type: "FeatureCollection",
        features: visibles.map(({ trace, km }, rang) => {
          const trajet = Math.min(Math.max(km * 1.6, 3500), 9000);
          const t = (temps / trajet + rang * 0.618) % 1;
          return { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: pointSurTrace(trace, rang % 2 ? 1 - t : t) } };
        }),
      });
    };
    const observateur = new IntersectionObserver(([entree]) => {
      cancelAnimationFrame(image);
      if (entree.isIntersecting) image = requestAnimationFrame(avancer);
    });
    observateur.observe(cadre);
    return () => {
      observateur.disconnect();
      cancelAnimationFrame(image);
      // La carte peut déjà être détruite (page quittée).
      if (refCarte.current) source.setData(VIDE);
    };
  }, [visibles, prete, mouvementReduit]);

  if (indisponible) return <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t("fiche.carteIndisponible")}</p>;

  return (
    <div>
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border lg:h-[540px] lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="relative h-[360px] md:h-[460px] lg:h-full">
          <div ref={conteneur} className="h-full w-full bg-[radial-gradient(ellipse_at_center,#0c2b3a_0%,#030a14_70%)]" dir="ltr" role="img" aria-label={t("liaisons.titreGlobe")} />
        </div>
        <PanneauAeroports
          aeroports={reseau.aeroports}
          liaisons={reseau.liaisons}
          pays={pays ?? {}}
          choisi={choisi ? parCode.get(choisi) ?? null : null}
          onChoisir={(code) => {
            setSurvol(null);
            setChoisi(code);
          }}
          onSurvol={setSurvol}
        />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{t("liaisons.note")}</p>
    </div>
  );
};

interface PanneauProps {
  aeroports: Aeroport[];
  liaisons: Liaison[];
  pays: Record<string, string>;
  choisi: Aeroport | null;
  onChoisir: (code: string | null) => void;
  onSurvol: (cle: string | null) => void;
}

const simplifier = (texte: string) => texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Liste à côté du globe : les aéroports, puis les destinations de celui qu'on choisit. */
const PanneauAeroports = ({ aeroports, liaisons, pays, choisi, onChoisir, onSurvol }: PanneauProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const [terme, setTerme] = useState("");
  const liste = useRef<HTMLUListElement>(null);
  const nombre = useMemo(() => new Intl.NumberFormat(localeNombres(langue)), [langue]);
  const nomsPays = useMemo(() => new Intl.DisplayNames([langue], { type: "region" }), [langue]);
  const nomsJours = useMemo(() => {
    const format = new Intl.DateTimeFormat(langue, { weekday: "short", timeZone: "UTC" });
    // Le 4 janvier 2026 est un dimanche.
    return Object.fromEntries(JOURS.map((jour, rang) => [jour, format.format(Date.UTC(2026, 0, 4 + rang))]));
  }, [langue]);
  const paysDe = (code: string) => {
    const codeDuPays = codePays(pays, code);
    return codeDuPays ? nomsPays.of(codeDuPays) ?? "" : "";
  };
  const parCode = useMemo(() => new Map(aeroports.map((aeroport) => [aeroport.code, aeroport])), [aeroports]);

  const cle = choisi?.code ?? null;
  useEffect(() => {
    setTerme("");
    liste.current?.scrollTo({ top: 0 });
  }, [cle]);

  const lignes = choisi
    ? liaisons
        .filter(({ a, b }) => a === choisi.code || b === choisi.code)
        .map((liaison) => ({ aeroport: parCode.get(autreBout(liaison, choisi.code))!, liaison }))
        .sort((x, y) => x.liaison.km - y.liaison.km)
    : aeroports.map((aeroport) => ({ aeroport, liaison: null }));
  const cherche = simplifier(terme.trim());
  const affichees = lignes.filter(({ aeroport }) => !cherche || [villeAeroport(aeroport, langue), aeroport.nom, aeroport.code, paysDe(aeroport.code)].some((texte) => simplifier(texte).includes(cherche)));
  const nbPays = Object.keys(pays).length === 0 ? 0 : new Set(aeroports.filter(({ algerien }) => !algerien).map(({ code }) => codePays(pays, code)).filter(Boolean)).size;

  return (
    <div className="flex min-h-0 flex-col border-t bg-white lg:border-s lg:border-t-0 dark:bg-gray-900">
      <div className="border-b p-3">
        <img src="/compagnies/air-algerie.svg" alt="Air Algérie" width={135} height={24} className="mb-2.5 h-6 w-auto dark:box-content dark:rounded-md dark:bg-white dark:px-2 dark:py-1" />
        {choisi ? (
          <div className="flex items-start gap-2">
            <button type="button" onClick={() => onChoisir(null)} aria-label={t("liaisons.retour")} className="-ms-1 rounded-full p-1.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500">
              <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
            </button>
            <Drapeau pays={choisi.algerien ? "DZ" : codePays(pays, choisi.code)} className="mt-1" />
            <div className="min-w-0" aria-live="polite">
              <p className="truncate text-base font-bold leading-tight">{t("liaisons.depuis", { ville: villeAeroport(choisi, langue) })}</p>
              <p className="text-xs text-muted-foreground">
                {t("liaisons.destinations", { count: choisi.destinations })} · {choisi.code}
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="text-base font-bold leading-tight">{t("liaisons.titre")}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {[t("liaisons.liaisons", { count: liaisons.length }), t("liaisons.aeroports", { count: aeroports.length }), nbPays > 0 && t("liaisons.pays", { count: nbPays })].filter(Boolean).join(" · ")}
            </p>
          </>
        )}
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={terme}
            onChange={(evenement) => setTerme(evenement.target.value)}
            placeholder={t("liaisons.rechercher")}
            aria-label={t("liaisons.rechercher")}
            className="!m-0 h-10 w-full !rounded-full !border !border-input !bg-transparent !py-0 !pe-3 !ps-9 text-base focus:!border-emerald-500 focus:!ring-2 focus:!ring-emerald-500/20 md:text-sm"
          />
        </div>
      </div>
      <ul ref={liste} className="max-h-72 min-h-0 flex-1 overflow-y-auto p-1.5 lg:max-h-none" onMouseLeave={() => onSurvol(null)}>
        {affichees.length === 0 && <li className="p-3 text-sm text-muted-foreground">{t("liaisons.aucun")}</li>}
        {affichees.map(({ aeroport, liaison }, rang) => {
          const jours = liaison && choisi ? liaison.jours[choisi.code] : undefined;
          const premierDuMonde = !choisi && !aeroport.algerien && (rang === 0 || affichees[rang - 1].aeroport.algerien);
          return (
            <li key={aeroport.code}>
              {!choisi && (rang === 0 || premierDuMonde) && (
                <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{t(aeroport.algerien ? "liaisons.groupeAlgerie" : "liaisons.groupeMonde")}</p>
              )}
              <button
                type="button"
                onClick={() => onChoisir(aeroport.code)}
                onMouseEnter={() => onSurvol(liaison?.cle ?? null)}
                onFocus={() => onSurvol(liaison?.cle ?? null)}
                className="group flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-start hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <Drapeau pays={aeroport.algerien ? "DZ" : codePays(pays, aeroport.code)} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">{villeAeroport(aeroport, langue)}</span>
                    {liaison?.saisonnier && (
                      <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-px text-[10px] font-semibold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">{t("liaisons.saisonnier")}</span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[choisi || !aeroport.algerien ? paysDe(aeroport.code) : "", !choisi && t("liaisons.destinations", { count: aeroport.destinations }), jours?.length === 7 ? t("liaisons.tousLesJours") : jours?.map((jour) => nomsJours[jour]).join(" ")].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground" dir="ltr">
                  {liaison ? `${nombre.format(liaison.km)} km` : aeroport.code}
                </span>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 rtl:rotate-180" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default CarteLiaisons;

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import maplibregl, { type MapGeoJSONFeature } from "maplibre-gl";
import type { Feature, FeatureCollection, GeoJsonObject, Polygon } from "geojson";
import "maplibre-gl/dist/maplibre-gl.css";
import { useTranslation } from "react-i18next";
import { Globe2, Layers } from "lucide-react";
import { useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Progress } from "@/components/ui/progress";
import { EtatErreur } from "@/components/EtatErreur";
import { useChargementJSON } from "@/hooks/use-chargement-fichier";
import { formaterTaille, localeNombres, nomSansFormat } from "@/lib/fichiers";
import { mesuresCommunes, TEINTES_COMMUNES } from "@/lib/couleurs-communes";
import { estLiaisons } from "@/lib/liaisons";
import { lazyAvecRechargement } from "@/lib/rechargement";
import { calculerEmprise, empriseLocale, type Emprise } from "@/lib/emprise";
import { useLangue } from "@/hooks/use-langue";
import type { Fichier } from "@/lib/types";
import { cn } from "@/lib/utils";
import { champsLisibles, COULEUR_SANS_VALEUR, DEGRADE_VERT } from "@/lib/carte";
import { LegendeCommunes } from "@/components/fiche/LegendeCommunes";
import { useZoneCarte } from "@/components/fiche/ZoneCarte";
import { chargerImageObjet, estImageEntiere, referenceImage, valeursRepetees, type PhotoObjet } from "@/lib/images-objets";
import { FiltreBanques } from "@/components/fiche/FiltreBanques";
import { agencesDe, avecLogosBanques, chargerPastilleBanque, compterBanques, nomBanque, PROPRIETE_BANQUE, PROPRIETE_PRIORITE, urlLogoBanque } from "@/lib/logos-banques";
import type { TFunction } from "i18next";
import { ChargementDataDz } from "@/components/chargement/ChargementDataDz";

// Globe des vols : chargé seulement pour un fichier de liaisons aériennes.
const CarteLiaisons = lazyAvecRechargement(() => import("@/components/fiche/CarteLiaisons"));

// Au-delà de cette taille, le globe ne se charge que si le visiteur le demande.
const SEUIL_GROS_FICHIER = 10 * 1024 * 1024;
const VERT = "#059669";

/** Fond OpenStreetMap en projection globe, avec une atmosphère qui disparaît en zoomant. */
const styleGlobe: maplibregl.StyleSpecification = {
  version: 8,
  projection: { type: "globe" },
  // Polices des étiquettes (nombre de points d'un regroupement).
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sky: {
    "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 1, 5, 1, 7, 0],
  },
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    },
  },
  layers: [
    { id: "fond", type: "background", paint: { "background-color": "#cfe8dc" } },
    { id: "osm", type: "raster", source: "osm" },
  ],
};

/** Contenu de popup construit avec textContent : les propriétés viennent de la source et ne sont jamais interprétées. */
function contenuPopup(proprietes: Record<string, unknown>, langue: string, couche?: { nom: string; couleur: string }): HTMLElement | null {
  const champs = champsLisibles(proprietes, langue);
  if (champs.length === 0 && !couche) return null;
  const conteneur = document.createElement("div");
  conteneur.className = "popup-donnee";

  if (couche) {
    const origine = document.createElement("p");
    origine.className = "popup-donnee__couche";
    origine.textContent = couche.nom;
    origine.style.color = couche.couleur;
    conteneur.appendChild(origine);
  }

  // Agence bancaire : son nom ne dit pas toujours de quelle banque il s'agit (« Agence Constantine »).
  const banque = proprietes[PROPRIETE_BANQUE];
  if (typeof banque === "string") {
    const entete = document.createElement("p");
    entete.className = "popup-donnee__banque";
    entete.dir = "auto";
    const logo = urlLogoBanque(banque);
    if (logo) {
      const image = document.createElement("img");
      image.src = logo;
      image.alt = "";
      image.addEventListener("error", () => image.remove());
      entete.append(image);
    }
    entete.append(nomBanque(banque, langue));
    conteneur.appendChild(entete);
  }

  champs.forEach(([cle, valeur], indice) => {
    const ligne = document.createElement("p");
    ligne.className = indice === 0 ? "popup-donnee__titre" : "popup-donnee__champ";
    ligne.textContent = valeur;
    ligne.title = cle;
    ligne.dir = "auto";
    conteneur.appendChild(ligne);
  });
  return conteneur;
}

// Valeurs Wikidata / Commons répétées dans une couche (erreurs de saisie), calculées une fois par fichier.
const repeteesParDonnees = new WeakMap<object, Set<string>>();
function repeteesDe(donnees: GeoJsonObject | undefined): Set<string> {
  if (!donnees) return new Set();
  let repetees = repeteesParDonnees.get(donnees);
  if (!repetees) {
    const entites = (donnees as FeatureCollection).features ?? [];
    repetees = valeursRepetees(entites.map((entite) => (entite.properties ?? {}) as Record<string, unknown>));
    repeteesParDonnees.set(donnees, repetees);
  }
  return repetees;
}

/** Photo de l'objet en haut de la popup, avec auteur, licence et lien vers sa page Commons (crédit obligatoire). */
function figurePhoto(photo: PhotoObjet, alt: string, t: TFunction): HTMLElement {
  const figure = document.createElement("figure");
  figure.className = estImageEntiere(photo) ? "popup-photo popup-photo--entiere" : "popup-photo";
  const image = document.createElement("img");
  image.src = photo.vignette;
  image.alt = alt;
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";
  image.addEventListener("error", () => figure.remove());
  const legende = document.createElement("figcaption");
  legende.dir = "auto";
  const credits = [photo.auteur, photo.licence, "Wikimedia Commons"].filter(Boolean).join(" · ");
  legende.textContent = t("fiche.photoObjet.credit", { credits });
  legende.title = legende.textContent;
  figure.append(image, legende);
  return figure;
}

// Couleurs des couches superposées, lisibles sur le fond OpenStreetMap.
const COULEURS = ["#059669", "#2563eb", "#d97706", "#db2777", "#7c3aed", "#0891b2"];
// Au-delà, la superposition devient illisible : on propose seulement le choix fichier par fichier.
const MAX_SUPERPOSES = COULEURS.length;

export interface Couche {
  id: string;
  nom: string;
  couleur: string;
  donnees: GeoJsonObject;
  /** Carte des wilayas : surfaces colorées selon la propriété `valeur`, info-bulle `infobulle` au survol. */
  choroplethe?: { min: number; max: number; couleurs?: string[] };
  /** Densité de points chauds : heatmap MapLibre au lieu des points/clusters. */
  heatmap?: boolean;
  /** Carte des banques : vrai si seule une banque est affichée, faux pour toutes ; absent ailleurs. */
  filtree?: boolean;
}

/** Communes colorées par paliers selon une propriété numérique ; `etiquette` : texte au survol. */
export interface Coloration {
  cle: string;
  seuils: number[];
  couleurs: string[];
  etiquette: (proprietes: Record<string, unknown>) => string | null;
}

/** Zone choisie dans la recherche de la carte (wilaya ou commune) : voile autour, contour, cadrage. */
export interface ZoneAffichee {
  cle: string;
  masque: Feature<Polygon>;
  trace: FeatureCollection;
  boite: [number, number, number, number];
  /** Place laissée en haut de la carte pour la pastille de la zone, en pixels. */
  margeHaut: number;
}

// Au-delà, les points sont regroupés (clusters) pour rester lisibles et fluides.
const SEUIL_REGROUPEMENT = 2000;
const EMPRISE_ALGERIE: [number, number, number, number] = [-8.7, 18.9, 12, 37.2];

const nbPoints = (donnees: GeoJsonObject) =>
  "features" in donnees && Array.isArray(donnees.features)
    ? (donnees.features as { geometry?: { type?: string } | null }[]).filter((feature) => feature.geometry?.type === "Point").length
    : 0;

/**
 * Vrai si l'emprise des données recoupe l'Algérie sans s'étendre bien au-delà : on garde alors le cadrage sur
 * l'Algérie. Des données à l'échelle du monde (pays partenaires, plus de 60° de longitude) sont cadrées entières.
 */
const recoupeAlgerie = ([ouest, sud, est, nord]: Emprise) =>
  ouest <= EMPRISE_ALGERIE[2] && est >= EMPRISE_ALGERIE[0] && sud <= EMPRISE_ALGERIE[3] && nord >= EMPRISE_ALGERIE[1] && est - ouest <= 60;

/** Union des emprises des couches, ou null si aucune ne contient de coordonnées. */
function empriseGlobale(couches: Couche[]): Emprise | null {
  const emprises = couches.map((couche) => calculerEmprise(couche.donnees)).filter((e): e is Emprise => e !== null);
  if (emprises.length === 0) return null;
  return emprises.reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
}

/** Cadrage de repos : la ville ou la région des données locales, sinon toute l'Algérie. */
function cadrageRepos(couches: Couche[]): { emprise: Emprise; options: { padding: number; maxZoom?: number } } {
  const entites = couches.flatMap(({ donnees }) =>
    donnees.type === "FeatureCollection" ? (donnees as FeatureCollection).features : donnees.type === "Feature" ? [donnees as Feature] : []
  );
  const locale = empriseLocale({ type: "FeatureCollection", features: entites });
  return locale ? { emprise: locale, options: { padding: 40, maxZoom: 13 } } : { emprise: EMPRISE_ALGERIE, options: { padding: 16 } };
}

interface GlobeProps {
  couches: Couche[];
  /** Classes de hauteur du cadre (fixe dans le visuel de la fiche). */
  hauteur?: string;
  /** Légende ou sélecteurs posés sur la carte (carte des wilayas). */
  enSurimpression?: ReactNode;
  /** « mercator » : carte plane, mieux adaptée à un cadre bas centré sur l'Algérie (le bouton globe reste disponible). */
  projection?: "globe" | "mercator";
  /** Zone à mettre en avant (recherche d'une wilaya ou d'une commune). */
  zone?: ZoneAffichee | null;
  /** Recherche de zone posée en haut de la carte. */
  barreZone?: ReactNode;
  /** Couleurs des communes : appliquées à la première couche sans recharger ses données. */
  coloration?: Coloration | null;
}

/**
 * Carte MapLibre (fond OpenStreetMap, projection globe), cadrée au départ sur l'Algérie, ou sur la ville des données locales.
 * Molette : zoom seulement après un clic sur la carte (la page défile normalement sinon).
 */
export const Globe = ({ couches, hauteur = "h-[30rem]", enSurimpression, projection = "globe", zone = null, barreZone, coloration = null }: GlobeProps) => {
  const { t, i18n } = useTranslation();
  const langue = useLangue();
  const conteneur = useRef<HTMLDivElement>(null);
  const refCarte = useRef<maplibregl.Map | null>(null);
  const calquesActifs = useRef<{ calques: string[]; couches: Map<string, Couche>; regroupements: string[] }>({ calques: [], couches: new Map(), regroupements: [] });
  const refLangue = useRef(langue);
  refLangue.current = langue;
  const premiereArrivee = useRef(true);
  const fichiersCadres = useRef("");
  const refPopup = useRef<maplibregl.Popup | null>(null);
  const [prete, setPrete] = useState(false);
  const [indisponible, setIndisponible] = useState(false);
  const [molette, setMolette] = useState(false);
  const mouvementReduit = useReducedMotion();
  const refZone = useRef<ZoneAffichee | null>(zone);
  refZone.current = zone;
  const zonePrecedente = useRef<string | null>(null);
  const refCouches = useRef(couches);
  refCouches.current = couches;
  const refColoration = useRef<Coloration | null>(coloration);
  refColoration.current = coloration;

  // La carte est créée une seule fois ; changer de fichier ne fait qu'échanger ses couches.
  useEffect(() => {
    if (!conteneur.current) return;
    // Sans WebGL (vieil appareil, accélération matérielle coupée), MapLibre lève une erreur :
    // on affiche un message au lieu de laisser l'erreur faire tomber toute la fiche.
    let carte: maplibregl.Map;
    const depart = cadrageRepos(refCouches.current);
    try {
      carte = new maplibregl.Map({
        container: conteneur.current,
        style: { ...styleGlobe, projection: { type: projection } },
        bounds: depart.emprise,
        fitBoundsOptions: depart.options,
        attributionControl: { compact: true },
        cooperativeGestures: false,
      });
    } catch (erreur) {
      console.error("carte :", erreur);
      setIndisponible(true);
      return;
    }
    carte.scrollZoom.disable();
    carte.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
    carte.addControl(new maplibregl.GlobeControl(), "top-right");
    carte.addControl(new maplibregl.FullscreenControl(), "top-right");

    // Molette activée au premier clic, désactivée quand la souris quitte la carte.
    const activerMolette = () => {
      carte.scrollZoom.enable();
      setMolette(true);
    };
    const couperMolette = () => {
      carte.scrollZoom.disable();
      setMolette(false);
    };
    carte.getCanvasContainer().addEventListener("mouseleave", couperMolette);

    const infobulle = new maplibregl.Popup({ closeButton: false, closeOnClick: false, className: "popup-infobulle", offset: 12 });

    carte.on("click", (evenement) => {
      activerMolette();
      const { calques, couches: parCalque, regroupements } = calquesActifs.current;
      const entite = carte.queryRenderedFeatures(evenement.point, { layers: calques })[0] as MapGeoJSONFeature | undefined;
      if (!entite) return;
      // Regroupement : on zoome dessus.
      if (regroupements.includes(entite.layer.id) && entite.geometry.type === "Point") {
        const source = carte.getSource(entite.source) as maplibregl.GeoJSONSource;
        source.getClusterExpansionZoom(entite.properties.cluster_id).then((zoom) =>
          carte.easeTo({ center: entite.geometry.type === "Point" ? (entite.geometry.coordinates as [number, number]) : evenement.lngLat, zoom })
        );
        return;
      }
      const couche = parCalque.get(entite.layer.id);
      if (couche?.choroplethe) {
        if (typeof entite.properties.infobulle === "string") infobulle.setLngLat(evenement.lngLat).setText(entite.properties.infobulle).addTo(carte);
        return;
      }
      infobulle.remove();
      const contenu = contenuPopup(entite.properties, refLangue.current, new Set(parCalque.values()).size > 1 ? couche : undefined);
      if (!contenu) return;
      const enveloppe = document.createElement("div");
      enveloppe.appendChild(contenu);
      // La popup ne doit jamais être plus large que la carte, sinon elle est coupée sur mobile.
      const popup = new maplibregl.Popup({ maxWidth: `${Math.min(300, carte.getContainer().clientWidth - 32)}px`, className: "popup-globe" })
        .setLngLat(evenement.lngLat)
        .setDOMContent(enveloppe)
        .addTo(carte);
      refPopup.current = popup;
      // Photo Wikidata / Commons de l'objet, ajoutée seulement si elle existe (rien ne bouge sinon).
      const reference = referenceImage(entite.properties, repeteesDe(couche?.donnees));
      if (reference) {
        const titre = contenu.querySelector(".popup-donnee__titre")?.textContent ?? "";
        chargerImageObjet(reference).then((photo) => {
          if (!photo || !popup.isOpen()) return;
          const figure = figurePhoto(photo, titre, i18n.t);
          // Ajoutée une fois l'image prête, puis popup replacée : MapLibre choisit alors le côté où elle tient.
          figure.querySelector("img")?.addEventListener("load", () => {
            if (!popup.isOpen()) return;
            enveloppe.prepend(figure);
            popup.setLngLat(popup.getLngLat());
            // Si la popup dépasse encore (point au bord d'une carte basse), la carte glisse juste ce qu'il faut.
            const cadre = carte.getContainer().getBoundingClientRect();
            const boite = popup.getElement().getBoundingClientRect();
            const decalage = boite.bottom > cadre.bottom ? boite.bottom - cadre.bottom + 12 : boite.top < cadre.top ? boite.top - cadre.top - 12 : 0;
            if (decalage) carte.panBy([0, decalage], { duration: 300 });
          });
        });
      }
    });
    carte.on("mousemove", (evenement) => {
      const { calques, couches: parCalque } = calquesActifs.current;
      const entite = calques.length > 0 ? carte.queryRenderedFeatures(evenement.point, { layers: calques })[0] : undefined;
      carte.getCanvas().style.cursor = entite ? "pointer" : "";
      // Carte des wilayas : « Adrar : 88 jours » au survol.
      // Communes colorées : « Tizi-Rached : 3 min ».
      const etiquette = !entite
        ? null
        : parCalque.get(entite.layer.id)?.choroplethe
          ? typeof entite.properties.infobulle === "string" && entite.properties.infobulle
          : refColoration.current?.etiquette(entite.properties);
      if (etiquette) {
        infobulle.setLngLat(evenement.lngLat).setText(etiquette).addTo(carte);
      } else {
        infobulle.remove();
      }
    });
    carte.on("mouseout", () => infobulle.remove());
    carte.on("load", () => setPrete(true));
    refCarte.current = carte;

    return () => {
      carte.getCanvasContainer().removeEventListener("mouseleave", couperMolette);
      carte.remove();
      refCarte.current = null;
      setPrete(false);
    };
    // La projection est fixée à la création de la carte (le bouton globe permet ensuite d'en changer).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const carte = refCarte.current;
    if (!carte || !prete) return;

    // Le point de la popup ouverte n'est peut-être plus affiché.
    refPopup.current?.remove();
    // Retire les couches précédentes
    const style = carte.getStyle();
    style.layers.filter((calque) => calque.id.startsWith("donnees-")).forEach((calque) => carte.removeLayer(calque.id));
    Object.keys(style.sources).filter((id) => id.startsWith("donnees-")).forEach((id) => carte.removeSource(id));

    const calques: string[] = [];
    const regroupements: string[] = [];
    const parCalque = new Map<string, Couche>();
    couches.forEach((couche, indice) => {
      const source = `donnees-${indice}`;
      const { donnees, banques } = avecLogosBanques(couche.donnees);
      const regrouper = !couche.choroplethe && !couche.heatmap && nbPoints(couche.donnees) > SEUIL_REGROUPEMENT;
      carte.addSource(source, {
        type: "geojson",
        data: donnees as GeoJSON.GeoJSON,
        ...(regrouper ? { cluster: true, clusterRadius: 45, clusterMaxZoom: 12 } : {}),
      });
      const ajouter = (calque: maplibregl.AddLayerObject, cliquable = true) => {
        carte.addLayer(calque);
        if (cliquable) calques.push(calque.id);
        parCalque.set(calque.id, couche);
      };
      const polygones: maplibregl.FilterSpecification = ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]];

      if (couche.choroplethe) {
        const { min, max } = couche.choroplethe;
        const couleurs = couche.choroplethe.couleurs ?? DEGRADE_VERT;
        const pas = (max - min) / (couleurs.length - 1) || 1;
        ajouter({
          id: `${source}-surfaces`, type: "fill", source, filter: polygones,
          paint: {
            "fill-color": [
              "case",
              ["==", ["typeof", ["get", "valeur"]], "number"],
              ["interpolate", ["linear"], ["get", "valeur"], ...couleurs.flatMap((couleur, rang) => [min + rang * pas, couleur])],
              COULEUR_SANS_VALEUR,
            ],
            "fill-opacity": 0.85,
          },
        });
        ajouter({ id: `${source}-contours`, type: "line", source, filter: polygones, paint: { "line-color": "#ffffff", "line-width": 0.8 } }, false);
        return;
      }

      ajouter({
        id: `${source}-surfaces`, type: "fill", source, filter: polygones,
        paint: { "fill-color": couche.couleur, "fill-opacity": couches.length > 1 ? 0.3 : 0.25 },
      });
      ajouter({
        id: `${source}-contours`, type: "line", source,
        filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon", "LineString", "MultiLineString"]]],
        paint: { "line-color": couche.couleur, "line-width": 1.2 },
      });
      if (couche.heatmap) {
        ajouter(
          {
            id: `${source}-chaleur`,
            type: "heatmap",
            source,
            filter: ["in", ["geometry-type"], ["literal", ["Point", "MultiPoint"]]],
            paint: {
              // À petite échelle, les détections sont réparties sur une grande surface :
              // un rayon plus large et des seuils bas rendent les concentrations visibles dès l'ouverture.
              "heatmap-weight": 1,
              "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 0, 2.6, 5, 3.4, 9, 2.4, 13, 1.5],
              "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 0, 28, 5, 58, 9, 46, 13, 30],
              "heatmap-opacity": 0.94,
              "heatmap-color": [
                "interpolate",
                ["linear"],
                ["heatmap-density"],
                0, "rgba(254, 240, 138, 0)",
                0.004, "rgba(254, 240, 138, 0.24)",
                0.015, "rgba(250, 204, 21, 0.48)",
                0.04, "rgba(249, 115, 22, 0.68)",
                0.09, "rgba(220, 38, 38, 0.84)",
                0.2, "rgba(127, 29, 29, 0.94)",
              ],
            },
          },
          false
        );
        return;
      }

      if (regrouper) {
        ajouter({
          id: `${source}-regroupements`, type: "circle", source, filter: ["has", "point_count"],
          paint: {
            "circle-color": couche.couleur,
            "circle-opacity": 0.85,
            "circle-radius": ["step", ["get", "point_count"], 14, 50, 18, 250, 24, 1000, 30],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });
        regroupements.push(`${source}-regroupements`);
        ajouter(
          {
            id: `${source}-nombres`, type: "symbol", source, filter: ["has", "point_count"],
            layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Open Sans Semibold"], "text-size": 12 },
            paint: { "text-color": "#ffffff" },
          },
          false
        );
      }
      ajouter({
        id: `${source}-points`, type: "circle", source,
        filter: regrouper
          ? ["all", ["!", ["has", "point_count"]], ["in", ["geometry-type"], ["literal", ["Point", "MultiPoint"]]]]
          : ["in", ["geometry-type"], ["literal", ["Point", "MultiPoint"]]],
        paint: {
          "circle-color": couche.couleur,
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 2.5, 8, 5, 14, 8],
          "circle-stroke-color": "#ffffff",
          "circle-stroke-width": 1,
        },
      });

      // Logo de la banque sur chaque agence. Vue nationale : les logos qui se chevaucheraient laissent place à leur
      // point ; en zoomant sur une ville, tous apparaissent.
      if (banques.length > 0) {
        ajouter({
          id: `${source}-logos`, type: "symbol", source,
          filter: ["all", ["!", ["has", "point_count"]], ["in", ["get", PROPRIETE_BANQUE], ["literal", banques]]],
          layout: {
            "icon-image": ["concat", "banque-", ["get", PROPRIETE_BANQUE]],
            "icon-size": ["interpolate", ["linear"], ["zoom"], 4, 0.55, 8, 0.75, 13, 1],
            "icon-allow-overlap": ["step", ["zoom"], false, 11, true],
            "icon-padding": 1,
            "symbol-sort-key": ["get", PROPRIETE_PRIORITE],
          },
        });
        for (const banque of banques) {
          chargerPastilleBanque(banque).then((image) => {
            if (image && refCarte.current === carte && !carte.hasImage(`banque-${banque}`)) carte.addImage(`banque-${banque}`, image, { pixelRatio: 2 });
          });
        }
      }
    });
    calquesActifs.current = { calques, couches: parCalque, regroupements };

    // Cadrage : l'Algérie au départ ; on ne recadre que pour des données locales ou ailleurs, ou au changement de fichier.
    const emprise = empriseGlobale(couches);
    const premiere = premiereArrivee.current;
    premiereArrivee.current = false;
    // Mêmes fichiers, seulement filtrés (agences d'une banque) : la vue du visiteur ne bouge pas.
    const affiches = couches.map(({ id }) => id).join("|");
    const memesFichiers = !premiere && affiches === fichiersCadres.current && couches.some(({ filtree }) => filtree !== undefined);
    fichiersCadres.current = affiches;
    if (memesFichiers) return;
    // Une zone est choisie : c'est elle qui fixe le cadrage.
    if (refZone.current) return;
    if (!emprise) return;
    const duree = mouvementReduit || premiere ? 0 : 1200;
    const repos = cadrageRepos(couches);
    if (repos.emprise !== EMPRISE_ALGERIE) {
      carte.fitBounds(repos.emprise, { ...repos.options, duration: duree, essential: false });
      return;
    }
    if (premiere && recoupeAlgerie(emprise)) return;
    // Données à l'échelle du monde (pays partenaires) : planisphère à la largeur du cadre, centré près de l'Algérie.
    // `fitBounds` descendrait sous ce zoom dans un cadre bas et ferait apparaître le monde en double.
    if (emprise[2] - emprise[0] > 180) {
      const largeur = carte.getContainer().clientWidth;
      carte.easeTo({ center: [15, 25], zoom: Math.max(Math.log2(largeur / 512), 0), duration: duree, essential: false });
      return;
    }
    carte.fitBounds(emprise, { padding: 40, maxZoom: 9, duration: duree, essential: false });
  }, [couches, prete, mouvementReduit]);

  // Communes colorées : seule la peinture change, la carte garde ses données et son cadrage.
  useEffect(() => {
    const carte = refCarte.current;
    if (!carte || !prete || !coloration || !carte.getLayer("donnees-0-surfaces")) return;
    const { cle, seuils, couleurs } = coloration;
    carte.setPaintProperty("donnees-0-surfaces", "fill-color", [
      "case",
      ["==", ["typeof", ["get", cle]], "number"],
      ["step", ["get", cle], couleurs[0], ...seuils.flatMap((seuil, rang) => [seuil, couleurs[rang + 1]])],
      COULEUR_SANS_VALEUR,
    ]);
    carte.setPaintProperty("donnees-0-surfaces", "fill-opacity", 0.85);
    carte.setPaintProperty("donnees-0-contours", "line-color", "#ffffff");
    carte.setPaintProperty("donnees-0-contours", "line-width", ["interpolate", ["linear"], ["zoom"], 5, 0.4, 10, 1.2]);
    // Vue nationale : les limites de 1 541 communes blanchiraient tout le Nord.
    carte.setPaintProperty("donnees-0-contours", "line-opacity", ["interpolate", ["linear"], ["zoom"], 4, 0.12, 7, 0.9]);
  }, [coloration, couches, prete]);

  // Zone choisie : voile sombre autour, double contour (blanc puis vert), carte cadrée sur la zone.
  useEffect(() => {
    const carte = refCarte.current;
    if (!carte || !prete) return;
    for (const calque of ["zone-masque", "zone-halo", "zone-contour"]) if (carte.getLayer(calque)) carte.removeLayer(calque);
    for (const source of ["zone-masque", "zone-trace"]) if (carte.getSource(source)) carte.removeSource(source);
    const duree = mouvementReduit ? 0 : 1100;
    const precedente = zonePrecedente.current;
    zonePrecedente.current = zone?.cle ?? null;
    if (!zone) {
      // Zone effacée : retour au cadrage de départ.
      const repos = cadrageRepos(refCouches.current);
      if (precedente) carte.fitBounds(repos.emprise, { ...repos.options, duration: duree, essential: false });
      return;
    }
    // Sous les points : avant le premier calque de données.
    const avant = carte.getStyle().layers.find((calque) => calque.id.startsWith("donnees-"))?.id;
    carte.addSource("zone-masque", { type: "geojson", data: zone.masque });
    carte.addSource("zone-trace", { type: "geojson", data: zone.trace });
    carte.addLayer({ id: "zone-masque", type: "fill", source: "zone-masque", paint: { "fill-color": "#0f172a", "fill-opacity": 0.38 } }, avant);
    carte.addLayer(
      { id: "zone-halo", type: "line", source: "zone-trace", paint: { "line-color": "#ffffff", "line-width": 6, "line-opacity": 0.9, "line-blur": 1 } },
      avant
    );
    carte.addLayer({ id: "zone-contour", type: "line", source: "zone-trace", paint: { "line-color": VERT, "line-width": 2.5 } }, avant);
    carte.fitBounds(zone.boite, { padding: { top: zone.margeHaut, bottom: 24, left: 24, right: 56 }, maxZoom: 12.5, duration: duree, essential: false });
  }, [zone, prete, mouvementReduit]);

  if (indisponible) {
    return (
      <p className={cn("flex items-center justify-center rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground", hauteur)}>
        {t("fiche.carteIndisponible")}
      </p>
    );
  }

  return (
    <div className="relative">
      <div
        ref={conteneur}
        className={cn("rounded-xl overflow-hidden border bg-[radial-gradient(ellipse_at_center,#0f2b22_0%,#030712_75%)]", hauteur)}
        dir="ltr"
      />
      {couches.length > 1 && (
        <ul
          className="absolute bottom-8 start-2 max-w-[60%] space-y-1 rounded-lg bg-white/90 p-2 text-xs shadow-md backdrop-blur dark:bg-gray-900/90"
          aria-label={t("fiche.legende")}
        >
          {couches.map((couche) => (
            <li key={couche.id} className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white" style={{ backgroundColor: couche.couleur }} aria-hidden />
              <span className="truncate font-medium" dir="ltr">
                {couche.nom}
              </span>
            </li>
          ))}
        </ul>
      )}
      {enSurimpression}
      {/* Toujours à gauche, côté opposé aux boutons de la carte (qui restent à droite, même en arabe). */}
      {barreZone && (
        <div className="pointer-events-none absolute left-2 right-12 top-2 z-10 flex justify-start" dir="ltr">
          <div className="contents" dir={i18n.dir()}>
            {barreZone}
          </div>
        </div>
      )}
      {/* Une zone choisie : sa pastille prend cette place. */}
      {!molette && !zone && (
        <p className={cn("pointer-events-none absolute rounded-md", barreZone ? "left-2 top-[4.5rem]" : "start-2 top-2", " bg-white/85 px-2 py-1 text-[11px] text-gray-700 shadow-sm backdrop-blur dark:bg-gray-900/85 dark:text-gray-200 max-sm:hidden")}>
          {t("visuel.aideMolette")}
        </p>
      )}
    </div>
  );
};

const TOUT = "tout";

interface GlobeDonneesProps {
  fichiers: Fichier[];
  projection?: "globe" | "mercator";
  /** Fichier affiché au départ (sinon le principal, sinon le premier). */
  initial?: string;
  hauteur?: string;
  /** Active le sélecteur « concentration / détections », avec la heatmap affichée au départ. */
  heatmapInitiale?: boolean;
  /** Recherche d'une wilaya ou d'une commune sur la carte (visuel de la fiche). */
  rechercheZone?: { unite: string; estimee: boolean };
  /** Slug de la donnée : noms lisibles de certains fichiers (`fiche.nomsFichiers`). */
  slug?: string;
  /** Tous les fichiers de la donnée, GeoJSON ou non (pays des aéroports du globe des vols). */
  tousFichiers?: Fichier[];
}

/** Carte des fichiers GeoJSON d'une fiche : choix du fichier affiché, ou superposition de tous. */
export const GlobeDonnees = ({ fichiers, initial, hauteur = "h-[30rem]", projection, heatmapInitiale = false, rechercheZone, slug = "", tousFichiers = fichiers }: GlobeDonneesProps) => {
  const { t } = useTranslation();
  const langue = useLangue();
  const parDefaut = initial ?? (fichiers.find((fichier) => fichier.principal) ?? fichiers[0])?.id ?? "";
  const [choix, setChoix] = useState(parDefaut);
  const [autorises, setAutorises] = useState<string[]>([]);
  const [modeHeatmap, setModeHeatmap] = useState(heatmapInitiale);
  const [cleMesure, setCleMesure] = useState<string | null>(null);

  const selection = choix === TOUT ? fichiers : fichiers.filter((fichier) => fichier.id === choix);
  const tailleSelection = selection.reduce((somme, fichier) => somme + (fichier.taille_octets ?? 0), 0);
  const demande = tailleSelection <= SEUIL_GROS_FICHIER || autorises.includes(choix);
  const sources = useMemo(() => selection.map((fichier) => ({ url: fichier.url, taille: fichier.taille_octets })), [choix, fichiers]); // eslint-disable-line react-hooks/exhaustive-deps
  const chargement = useChargementJSON<GeoJsonObject>(sources, demande);

  const couches = useMemo<Couche[]>(
    () =>
      chargement.statut === "termine" && chargement.donnees
        ? chargement.donnees.map((donnees, indice) => ({
            id: selection[indice].id,
            nom: nomSansFormat(selection[indice]),
            couleur: choix === TOUT ? COULEURS[fichiers.indexOf(selection[indice]) % COULEURS.length] : VERT,
            donnees,
            heatmap: heatmapInitiale && modeHeatmap && selection.length === 1,
          }))
        : [],
    [chargement.statut, chargement.donnees, modeHeatmap, heatmapInitiale, choix, fichiers] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const vols = couches.length === 1 && estLiaisons(couches[0].donnees);
  const nomFichier = (fichier: Fichier) => t(`fiche.nomsFichiers.${slug}.${nomSansFormat(fichier)}`, { defaultValue: nomSansFormat(fichier) });

  // Carte de communes : couleur selon la mesure choisie (la première au départ).
  const mesures = useMemo(() => (couches.length === 1 ? mesuresCommunes(couches[0].donnees) : []), [couches]);
  const mesure = mesures.find(({ cle }) => cle === cleMesure) ?? mesures[0] ?? null;
  const formater = useMemo(() => {
    const format = new Intl.NumberFormat(localeNombres(langue), { maximumFractionDigits: 1 });
    return (valeur: number) => format.format(valeur);
  }, [langue]);
  const coloration = useMemo<Coloration | null>(
    () =>
      mesure && {
        cle: mesure.cle,
        seuils: mesure.seuils,
        couleurs: TEINTES_COMMUNES[mesure.teinte],
        etiquette: (proprietes) => {
          const nom = (langue === "ar" && proprietes.commune_ar) || proprietes.commune;
          const valeur = proprietes[mesure.cle];
          return nom && typeof valeur === "number" ? `${nom} : ${formater(valeur)} ${t(`carteCommunes.mesures.${mesure.cle}.unite`)}` : null;
        },
      },
    [mesure, langue, formater, t]
  );

  // Carte des banques : toucher un logo ne garde que ses agences.
  const [choixBanque, setChoixBanque] = useState<string | null>(null);
  const banques = useMemo(() => compterBanques(couches.map(({ donnees }) => donnees)), [couches]);
  const banque = banques.some(({ cle }) => cle === choixBanque) ? choixBanque : null;
  const couchesAffichees = useMemo(
    () => (banques.length < 2 ? couches : couches.map((couche) => ({ ...couche, filtree: banque !== null, donnees: banque ? agencesDe(couche.donnees, banque) : couche.donnees }))),
    [couches, banques, banque]
  );

  const zoneCarte = useZoneCarte({ couches: couchesAffichees, unite: rechercheZone?.unite ?? "", estimee: rechercheZone?.estimee ?? false, active: Boolean(rechercheZone) });

  const selecteur = (fichiers.length > 1 || heatmapInitiale || mesures.length > 1) && (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      {fichiers.length > 1 && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Layers className="h-4 w-4 text-muted-foreground" aria-hidden />
          <Select value={choix} onValueChange={setChoix}>
            <SelectTrigger className="h-9 w-auto min-w-[14rem] max-w-full" aria-label={t("fiche.carteChoix")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {fichiers.length <= MAX_SUPERPOSES && <SelectItem value={TOUT}>{t("fiche.toutSuperposer", { count: fichiers.length })}</SelectItem>}
              {fichiers.map((fichier) => (
                <SelectItem key={fichier.id} value={fichier.id}>
                  <span dir="auto">{nomFichier(fichier)}</span>
                  {fichier.taille_octets !== null && <span className="ms-2 text-xs text-muted-foreground">{formaterTaille(fichier.taille_octets, langue)}</span>}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {mesure && mesures.length > 1 && (
        <Select value={mesure.cle} onValueChange={setCleMesure}>
          <SelectTrigger className="h-9 w-auto min-w-[12rem] max-w-full" aria-label={t("visuel.mesure")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {mesures.map(({ cle }) => (
              <SelectItem key={cle} value={cle}>
                {t(`carteCommunes.mesures.${cle}.nom`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {heatmapInitiale && (
        <ToggleGroup
          type="single"
          value={modeHeatmap ? "heatmap" : "points"}
          onValueChange={(valeur) => valeur && setModeHeatmap(valeur === "heatmap")}
          className="rounded-lg bg-muted p-1"
          aria-label={t("visuel.modeCarte")}
        >
          <ToggleGroupItem value="heatmap" size="sm" className="px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
            {t("visuel.concentration")}
          </ToggleGroupItem>
          <ToggleGroupItem value="points" size="sm" className="px-3 data-[state=on]:bg-background data-[state=on]:shadow-sm">
            {t("visuel.detections")}
          </ToggleGroupItem>
        </ToggleGroup>
      )}
    </div>
  );

  const legendeChaleur = heatmapInitiale && modeHeatmap && (
    <div className="absolute bottom-2 start-2 w-56 max-w-[calc(100%-1rem)] rounded-lg bg-white/90 p-2 text-xs shadow-md backdrop-blur dark:bg-gray-900/90">
      <p className="mb-1 font-semibold">{t("visuel.legendeConcentration")}</p>
      <div className="h-2.5 rounded-full" style={{ background: "linear-gradient(to right, #fef08a, #facc15, #f97316, #dc2626, #7f1d1d)" }} aria-hidden />
      <div className="mt-1 flex justify-between text-muted-foreground">
        <span>{t("visuel.faible")}</span>
        <span>{t("visuel.elevee")}</span>
      </div>
      <p className="mt-1 text-[10px] leading-snug text-muted-foreground">{t("visuel.noteConcentration")}</p>
    </div>
  );

  let contenu;
  if (!demande) {
    contenu = (
      <div className={cn("flex flex-col items-center justify-center text-center gap-3 rounded-xl border border-dashed bg-muted/40 p-6", hauteur)}>
        <Globe2 className="h-10 w-10 text-muted-foreground" aria-hidden />
        <p className="text-sm text-muted-foreground max-w-md">{t("fiche.carteGrosFichier", { taille: formaterTaille(tailleSelection, langue) })}</p>
        <Button onClick={() => setAutorises((liste) => [...liste, choix])}>{t("fiche.afficherCarte")}</Button>
      </div>
    );
  } else if (chargement.statut === "erreur") {
    contenu = <EtatErreur message={t("fiche.carteErreur")} />;
  } else if (couches.length === 0) {
    const pourcentage = chargement.octetsTotal ? Math.min(100, Math.round((chargement.octetsCharges / chargement.octetsTotal) * 100)) : null;
    contenu = (
      <ChargementDataDz taille="bloc" className={hauteur} message={t("fiche.carteChargement")}>
        {pourcentage !== null && <Progress value={pourcentage} className="w-full max-w-sm" />}
        {chargement.octetsCharges > 0 && (
          <p className="text-xs text-muted-foreground">
            {chargement.octetsTotal
              ? t("fiche.carteProgression", { charge: formaterTaille(chargement.octetsCharges, langue), total: formaterTaille(chargement.octetsTotal, langue) })
              : formaterTaille(chargement.octetsCharges, langue)}
          </p>
        )}
      </ChargementDataDz>
    );
  } else if (vols) {
    contenu = (
      <Suspense fallback={<ChargementDataDz taille="bloc" className={hauteur} message={t("fiche.carteChargement")} />}>
        <CarteLiaisons donnees={couches[0].donnees} fichiers={tousFichiers} />
      </Suspense>
    );
  } else {
    contenu = (
      <Globe couches={zoneCarte.couches} hauteur={hauteur} projection={projection} enSurimpression={legendeChaleur} zone={zoneCarte.zone} barreZone={zoneCarte.barre} coloration={coloration} />
    );
  }

  return (
    <div>
      {selecteur}
      {banques.length > 1 ? (
        <FiltreBanques banques={banques} choix={banque} onChoix={setChoixBanque} />
      ) : (
        // La place de la rangée est gardée pendant le chargement : la carte ne descend pas d'un coup.
        slug === "banques" && couches.length === 0 && chargement.statut !== "erreur" && <div className="mb-3 h-12 sm:h-24" aria-hidden />
      )}
      {contenu}
      {mesure && <LegendeCommunes mesure={mesure} formater={formater} />}
    </div>
  );
};

export default GlobeDonnees;

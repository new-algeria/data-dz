import { useEffect, useImperativeHandle, useRef, type MutableRefObject } from "react";
import "./base-cesium";
import { BoundingSphere, Cartesian2, Cartesian3, Color, HeadingPitchRange, Math as CesiumMath, Matrix4 } from "@cesium/core";
import {
  Cesium3DTileFeature,
  Cesium3DTileset,
  Cesium3DTileStyle,
  CesiumWidget,
  Credit,
  CreditDisplay,
  EasingFunction,
  ImageryLayer,
  OpenStreetMapImageryProvider,
  Resource,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  Transforms,
  UrlTemplateImageryProvider,
} from "@cesium/engine";
import { conditionsCouleur, conditionsMaquette, GENRES_MAQUETTE, MAQUETTES, SATELLITE, VUES_VILLES, type Fond3D, type Modele3D, type Vue } from "@/lib/batiments-3d";

export interface BatimentChoisi {
  id: string | null;
  /** `null` : hauteur inconnue. */
  hauteur: number | null;
  surface: number | null;
  /** Nom d'un monument, par langue ; `null` pour les autres bâtiments. */
  noms: Record<"fr" | "en" | "ar", string> | null;
}

export interface CommandesScene {
  zoomer: (facteur: number) => void;
  recentrer: () => void;
  effacerChoix: () => void;
}

interface Scene3DProps {
  /** Remplie par la scène : zoom, retour à la vue de départ. */
  commandes: MutableRefObject<CommandesScene | null>;
  modele: Modele3D;
  theme: "light" | "dark";
  fond: Fond3D;
  /** La caméra tourne lentement autour du point regardé. */
  tourner: boolean;
  reduireAnimations: boolean;
  onPret: () => void;
  onErreur: () => void;
  /** Aucune image satellite reçue : la visionneuse revient à la carte. */
  onSatelliteAbsent: () => void;
  onChoix: (batiment: BatimentChoisi | null) => void;
  /** Le visiteur prend la main : la rotation s'arrête. */
  onGeste: () => void;
}

const FOND = { light: "#E8EDF2", dark: "#0B1220" } as const;
const VITESSE_ROTATION = CesiumMath.toRadians(3);
const COULEUR_CHOIX = Color.fromCssColorString("#F59E0B");

/** Réglages de chaque fond : il reste derrière les bâtiments, clair le jour et sombre la nuit. */
const REGLAGES_FOND = {
  carte: { light: { saturation: 0.15, brightness: 1.05, contrast: 0.85 }, dark: { saturation: 0, brightness: 0.22, contrast: 1.25 } },
  satellite: { light: { saturation: 0.9, brightness: 1.05, contrast: 1 }, dark: { saturation: 0.7, brightness: 0.5, contrast: 1 } },
} as const;
/** Tuiles satellite en échec, sans aucune réussite, avant de revenir à la carte. */
const ECHECS_SATELLITE = 4;

/** Adresse du modèle ; privé, il porte la session, que CesiumJS recopie sur chaque tuile et que l'on renouvelle sur un 401. */
async function adresseModele({ url, jeton }: Modele3D): Promise<string | Resource> {
  if (!jeton) return url;
  const entetes = async () => ({ Authorization: `Bearer ${await jeton()}` });
  return new Resource({
    url,
    headers: await entetes(),
    retryAttempts: 1,
    retryCallback: async (tuile, erreur) => {
      if (!tuile || (erreur as { statusCode?: number } | undefined)?.statusCode !== 401) return false;
      tuile.headers = await entetes();
      return true;
    },
  });
}

const styleDe = (ville: string, theme: "light" | "dark") =>
  new Cesium3DTileStyle({ color: { conditions: MAQUETTES.has(ville) ? conditionsMaquette(theme) : conditionsCouleur(theme) } });

const pointRegarde = ({ lon, lat, altitude = 0 }: Vue) => Cartesian3.fromDegrees(lon, lat, altitude);

// Le logo par défaut est celui de Cesium ion, un service que le site n'utilise pas. CesiumJS et le fond de carte sont
// cités en toutes lettres sous la scène (`Visionneuse3D`), lisibles dans les deux thèmes.
CreditDisplay.cesiumCredit = new Credit("");

/** Scène CesiumJS : vue satellite ou carte, et bâtiments colorés selon leur hauteur. Chargée à la demande. */
const Scene3D = ({ commandes, modele, theme, fond, tourner, reduireAnimations, onPret, onErreur, onSatelliteAbsent, onChoix, onGeste }: Scene3DProps) => {
  const conteneur = useRef<HTMLDivElement>(null);
  const widget = useRef<CesiumWidget | null>(null);
  const couches = useRef<Record<Fond3D, ImageryLayer> | null>(null);
  const tileset = useRef<Cesium3DTileset | null>(null);
  const choisi = useRef<Cesium3DTileFeature | null>(null);
  // Les fonctions du parent changent à chaque rendu : la scène, elle, ne doit pas être recréée.
  const rappels = useRef({ onPret, onErreur, onSatelliteAbsent, onChoix, onGeste });
  rappels.current = { onPret, onErreur, onSatelliteAbsent, onChoix, onGeste };
  const premiere = useRef(true);
  const enVol = useRef(false);

  const viser = (ville: string, duree: number) => {
    const scene = widget.current;
    if (!scene || scene.isDestroyed()) return;
    const vue = VUES_VILLES[ville];
    const point = pointRegarde(vue);
    enVol.current = true;
    const arrive = () => (enVol.current = false);
    scene.camera.flyToBoundingSphere(new BoundingSphere(point, 1), {
      duration: duree,
      offset: new HeadingPitchRange(CesiumMath.toRadians(vue.cap), CesiumMath.toRadians(vue.inclinaison), vue.distance),
      easingFunction: EasingFunction.CUBIC_IN_OUT,
      complete: arrive,
      cancel: arrive,
    });
  };

  const effacerChoix = () => {
    const batiment = choisi.current;
    choisi.current = null;
    // Une tuile déchargée emporte ses bâtiments : rien à rétablir.
    if (batiment && !batiment.tileset?.isDestroyed()) {
      try {
        batiment.color = Color.WHITE;
        tileset.current?.makeStyleDirty();
      } catch {
        // Tuile déjà déchargée.
      }
    }
  };

  useImperativeHandle(commandes, () => ({
    zoomer: (facteur) => {
      const scene = widget.current;
      if (!scene) return;
      const hauteur = scene.camera.positionCartographic.height;
      if (facteur > 0) scene.camera.zoomIn(hauteur * facteur);
      else scene.camera.zoomOut(hauteur * -facteur);
      scene.scene.requestRender();
    },
    recentrer: () => viser(modele.ville, reduireAnimations ? 0 : 1.2),
    effacerChoix: () => {
      effacerChoix();
      widget.current?.scene.requestRender();
    },
  }));

  // Création : une fois.
  useEffect(() => {
    if (!conteneur.current) return;
    let scene: CesiumWidget;
    try {
      const satellite = new UrlTemplateImageryProvider({ url: SATELLITE.url, maximumLevel: SATELLITE.niveauMax });
      let echecs = 0;
      satellite.errorEvent.addEventListener(() => {
        if (++echecs === ECHECS_SATELLITE) rappels.current.onSatelliteAbsent();
      });
      // Une couche masquée ne télécharge rien.
      const carte = new ImageryLayer(new OpenStreetMapImageryProvider({ url: "https://tile.openstreetmap.org/", maximumLevel: 19 }), { show: false });
      scene = new CesiumWidget(conteneur.current, {
        baseLayer: carte,
        skyBox: false,
        skyAtmosphere: false,
        creditContainer: document.createElement("div"),
        requestRenderMode: true,
        maximumRenderTimeChange: Infinity,
        msaaSamples: 4,
        showRenderLoopErrors: false,
      });
      couches.current = { carte, satellite: scene.scene.imageryLayers.addImageryProvider(satellite) };
      couches.current.satellite.show = false;
    } catch {
      rappels.current.onErreur(); // WebGL 2 absent ou bloqué
      return;
    }
    widget.current = scene;
    scene.resolutionScale = Math.min(window.devicePixelRatio, 1.5) / window.devicePixelRatio;
    scene.useBrowserRecommendedResolution = false;
    scene.scene.globe.showGroundAtmosphere = false;
    scene.scene.globe.depthTestAgainstTerrain = false;
    scene.scene.fog.enabled = false;
    const controle = scene.scene.screenSpaceCameraController;
    controle.minimumZoomDistance = 60;
    controle.maximumZoomDistance = 60_000;
    // La molette fait défiler la page tant que le visiteur n'a pas cliqué dans la scène (même règle que les cartes).
    controle.enableZoom = false;
    const entrer = () => (controle.enableZoom = true);
    const sortir = () => (controle.enableZoom = false);
    const toile = scene.canvas;
    const geste = () => rappels.current.onGeste();
    toile.addEventListener("pointerdown", entrer);
    toile.addEventListener("pointerdown", geste);
    toile.addEventListener("mouseleave", sortir);

    const evenements = new ScreenSpaceEventHandler(toile);
    evenements.setInputAction(({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
      const objet = scene.scene.pick(position);
      effacerChoix();
      const genre = objet instanceof Cesium3DTileFeature ? GENRES_MAQUETTE[objet.getProperty("genre")] : undefined;
      if (objet instanceof Cesium3DTileFeature && genre !== "sol" && genre !== "mer") {
        choisi.current = objet;
        objet.color = COULEUR_CHOIX;
        const hauteur = Number(objet.getProperty("hauteur"));
        rappels.current.onChoix({
          id: objet.getProperty("id") ?? null,
          hauteur: hauteur > 0 ? hauteur : null,
          surface: Number(objet.getProperty("surface")) || null,
          noms: genre === "monument" ? { fr: objet.getProperty("nom_fr"), en: objet.getProperty("nom_en"), ar: objet.getProperty("nom_ar") } : null,
        });
      } else rappels.current.onChoix(null);
      scene.scene.requestRender();
    }, ScreenSpaceEventType.LEFT_CLICK);

    return () => {
      evenements.destroy();
      toile.removeEventListener("pointerdown", entrer);
      toile.removeEventListener("pointerdown", geste);
      toile.removeEventListener("mouseleave", sortir);
      tileset.current = null;
      choisi.current = null;
      widget.current = null;
      scene.destroy();
    };
  }, []);

  // Ville : nouveau modèle, caméra à sa vue de départ.
  useEffect(() => {
    const scene = widget.current;
    if (!scene) return;
    let annule = false;
    scene.scene.globe.show = !MAQUETTES.has(modele.ville);
    viser(modele.ville, premiere.current || reduireAnimations ? 0 : 2.5);
    premiere.current = false;
    const telephone = window.matchMedia("(max-width: 767px)").matches;
    adresseModele(modele)
      .then((adresse) => Cesium3DTileset.fromUrl(adresse, { maximumScreenSpaceError: telephone ? 24 : 14, cacheBytes: telephone ? 128e6 : 384e6, dynamicScreenSpaceError: true }))
      .then((nouveau) => {
        if (annule || scene.isDestroyed()) return nouveau.destroy();
        scene.scene.primitives.add(nouveau);
        tileset.current = nouveau;
        nouveau.style = styleDe(modele.ville, document.documentElement.classList.contains("dark") ? "dark" : "light");
        const pret = nouveau.initialTilesLoaded.addEventListener(() => {
          pret();
          if (!annule) rappels.current.onPret();
        });
        scene.scene.requestRender();
      })
      .catch(() => !annule && rappels.current.onErreur());
    return () => {
      annule = true;
      choisi.current = null;
      if (tileset.current && !scene.isDestroyed()) scene.scene.primitives.remove(tileset.current);
      tileset.current = null;
    };
    // `reduireAnimations` ne change que le mouvement de caméra, jamais le modèle affiché ; le jeton est relu à chaque besoin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modele.url, modele.ville]);

  // Fond choisi et couleurs du thème.
  useEffect(() => {
    const scene = widget.current;
    if (!scene || !couches.current) return;
    for (const [nom, couche] of Object.entries(couches.current)) couche.show = nom === fond;
    Object.assign(couches.current[fond], REGLAGES_FOND[fond][theme]);
    scene.scene.backgroundColor = Color.fromCssColorString(FOND[theme]);
    scene.scene.globe.baseColor = Color.fromCssColorString(FOND[theme]);
    if (tileset.current) tileset.current.style = styleDe(modele.ville, theme);
    scene.scene.requestRender();
  }, [theme, fond, modele.ville]);

  // Rotation lente ; arrêtée quand la scène ou l'onglet n'est pas à l'écran.
  useEffect(() => {
    const scene = widget.current;
    if (!scene || !tourner || !conteneur.current) return;
    let visible = true;
    const observateur = new IntersectionObserver(([entree]) => (visible = entree.isIntersecting));
    observateur.observe(conteneur.current);
    let precedent = performance.now();
    let repere: Matrix4 | null = null;
    let image = requestAnimationFrame(function avancer(maintenant) {
      const ecart = Math.min(maintenant - precedent, 100) / 1000;
      precedent = maintenant;
      if (visible && !document.hidden && !enVol.current) {
        if (!repere) {
          // Une maquette tourne sur elle-même ; une ville, autour du point au centre de l'écran.
          const centre = MAQUETTES.has(modele.ville)
            ? pointRegarde(VUES_VILLES[modele.ville])
            : scene.camera.pickEllipsoid(new Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2));
          if (centre) repere = Transforms.eastNorthUpToFixedFrame(centre);
        }
        if (repere) {
          scene.camera.lookAtTransform(repere);
          scene.camera.rotateRight(VITESSE_ROTATION * ecart);
          scene.camera.lookAtTransform(Matrix4.IDENTITY);
          scene.scene.requestRender();
        }
      }
      image = requestAnimationFrame(avancer);
    });
    return () => {
      cancelAnimationFrame(image);
      observateur.disconnect();
    };
  }, [tourner, modele.ville]);

  return (
    <div className="absolute inset-0" dir="ltr">
      <div ref={conteneur} className="h-full w-full [&_.cesium-widget]:h-full [&_canvas]:h-full [&_canvas]:w-full [&_canvas]:touch-none" />
    </div>
  );
};

export default Scene3D;

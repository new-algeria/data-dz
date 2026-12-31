import { useEffect, useImperativeHandle, useRef, useState, type MutableRefObject } from "react";
import "./base-cesium";
import { BoundingSphere, Cartesian2, Cartesian3, Cartographic, Color, HeadingPitchRange, Math as CesiumMath, Matrix4 } from "@cesium/core";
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
  ShadowMode,
  Transforms,
  type CustomShader,
} from "@cesium/engine";
import { adresseVoisine, azimutSoleil, conditionsCouleur, conditionsMaquette, GENRES_MAQUETTE, MAQUETTES, PLATRES, suiviAvancement, TEINTE_INCONNUE, TEINTES_HAUTEUR, vueSoleil, VUES_VILLES, type Avancement, type Fond3D, type Modele3D, type Vue } from "@/lib/batiments-3d";
import type { DescriptionSol } from "@/lib/sol-3d";
import type { PositionSoleil } from "@/lib/soleil";
import { CIEL, creerBrume, creerFacades, porteeBrume, soleil, SolImagerie, type LecteurModele } from "./rendu-realiste";
import { couleursSoleil, creerTeinte, creerVolumes, OMBRE, porteeOmbres, reglerMarges, REGLAGES_SOLEIL, voitSoleil } from "./rendu-soleil";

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
  /** Mode « Soleil » : change l'heure sans refaire la scène. */
  eclairer: (position: PositionSoleil) => void;
  /** Le dernier point touché est-il au soleil à chacun de ces moments ? `null` sans point, ou si un autre calcul l'a remplacé. */
  suivreSoleil: (positions: PositionSoleil[]) => Promise<boolean[] | null>;
}

interface Scene3DProps {
  /** Remplie par la scène : zoom, retour à la vue de départ. */
  commandes: MutableRefObject<CommandesScene | null>;
  modele: Modele3D;
  theme: "light" | "dark";
  fond: Fond3D;
  /** Soleil du mode « Soleil » à son ouverture ; ensuite, `commandes.eclairer`. */
  position: MutableRefObject<PositionSoleil>;
  /** La caméra tourne lentement autour du point regardé. */
  tourner: boolean;
  reduireAnimations: boolean;
  /** Tout ce que montre la vue de départ est là, sol compris en mode réaliste. */
  onPret: () => void;
  onAvancement: (avancement: Avancement) => void;
  onErreur: () => void;
  /** Modèle sans sol dessiné : la visionneuse revient à la carte. */
  onRealisteAbsent: () => void;
  onChoix: (batiment: BatimentChoisi | null) => void;
  /** Mode « Soleil » : un point a été touché, dans la rue ou sur un toit ; `null` en dehors de la ville. */
  onPoint: (touche: boolean) => void;
  /** Le visiteur prend la main : la rotation s'arrête. */
  onGeste: () => void;
}

const FOND = { light: "#E8EDF2", dark: "#0B1220" } as const;
const VITESSE_ROTATION = CesiumMath.toRadians(3);
const ATTENTE_SOL_MS = 10_000;
const COULEUR_CHOIX = Color.fromCssColorString("#F59E0B");

/** La carte reste derrière les bâtiments : claire le jour, sombre la nuit. */
const REGLAGES_CARTE = { light: { saturation: 0.15, brightness: 1.05, contrast: 0.85 }, dark: { saturation: 0, brightness: 0.22, contrast: 1.25 } } as const;

/** Fichiers du sol, à côté du modèle. */
const lecteur = ({ url, jeton }: Modele3D): LecteurModele => async (nom) => {
  const reponse = await fetch(adresseVoisine(url, nom), jeton && { headers: { Authorization: `Bearer ${await jeton()}` } });
  if (!reponse.ok) throw new Error(`${nom} : ${reponse.status}`);
  return reponse;
};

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

const styleDe = (ville: string, theme: "light" | "dark", fond: Fond3D) => {
  if (MAQUETTES.has(ville)) return new Cesium3DTileStyle({ color: { conditions: conditionsMaquette(fond === "soleil" ? "light" : theme) } });
  const conditions = fond === "soleil" ? conditionsCouleur(PLATRES, PLATRES[1]) : conditionsCouleur(TEINTES_HAUTEUR[theme], TEINTE_INCONNUE[theme]);
  return new Cesium3DTileStyle({ color: { conditions } });
};

const pointRegarde = ({ lon, lat, altitude = 0 }: Vue) => Cartesian3.fromDegrees(lon, lat, altitude);

// Le logo par défaut est celui de Cesium ion, un service que le site n'utilise pas. CesiumJS et le fond de carte sont
// cités en toutes lettres sous la scène (`Visionneuse3D`), lisibles dans les deux thèmes.
CreditDisplay.cesiumCredit = new Credit("");

/** Scène CesiumJS : la ville sur sa carte, colorée selon les hauteurs, ou en mode réaliste. Chargée à la demande. */
const Scene3D = ({ commandes, modele, theme, fond, position, tourner, reduireAnimations, onPret, onAvancement, onErreur, onRealisteAbsent, onChoix, onPoint, onGeste }: Scene3DProps) => {
  const conteneur = useRef<HTMLDivElement>(null);
  const widget = useRef<CesiumWidget | null>(null);
  const carte = useRef<ImageryLayer | null>(null);
  const tileset = useRef<Cesium3DTileset | null>(null);
  const [charge, setCharge] = useState<Cesium3DTileset | null>(null);
  const choisi = useRef<Cesium3DTileFeature | null>(null);
  // Les fonctions du parent changent à chaque rendu : la scène, elle, ne doit pas être recréée.
  const rappels = useRef({ onPret, onAvancement, onErreur, onRealisteAbsent, onChoix, onPoint, onGeste });
  rappels.current = { onPret, onAvancement, onErreur, onRealisteAbsent, onChoix, onPoint, onGeste };
  const premiere = useRef(true);
  const enVol = useRef(false);
  const fondActuel = useRef(fond);
  fondActuel.current = fond;
  const lumiereSoleil = useRef(Color.WHITE);
  const repere = useRef<HTMLSpanElement>(null);
  const point = useRef<Cartesian3 | null>(null);
  const calcul = useRef(0);
  const batimentsPrets = useRef(false);
  const solPret = useRef(false);
  const attendSol = fond === "realiste" && !MAQUETTES.has(modele.ville);
  const attendSolActuel = useRef(attendSol);
  attendSolActuel.current = attendSol;

  const annoncerPret = () => {
    if (batimentsPrets.current && (solPret.current || !attendSolActuel.current)) rappels.current.onPret();
  };

  const viser = (ville: string, duree: number) => {
    const scene = widget.current;
    if (!scene || scene.isDestroyed()) return;
    const vue = fondActuel.current === "soleil" ? vueSoleil(VUES_VILLES[ville]) : VUES_VILLES[ville];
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

  const eclairer = (nouvelle: PositionSoleil) => {
    const scene = widget.current;
    if (!scene || scene.isDestroyed() || fondActuel.current !== "soleil") return;
    const { ciel, lumiere } = couleursSoleil(nouvelle.hauteur);
    scene.scene.light = soleil(pointRegarde(VUES_VILLES[modele.ville]), nouvelle);
    scene.scene.backgroundColor = scene.scene.globe.baseColor = ciel;
    lumiereSoleil.current = lumiere;
    scene.scene.requestRender();
  };

  /** Le repère suit son point : un élément de la page, que les rayons vers le soleil ne rencontrent pas. */
  const placerRepere = () => {
    const scene = widget.current;
    if (!repere.current || !scene || scene.isDestroyed()) return;
    const ecran = point.current && scene.scene.cartesianToCanvasCoordinates(point.current);
    repere.current.hidden = !ecran;
    if (ecran) repere.current.style.transform = `translate(${ecran.x}px, ${ecran.y}px)`;
  };
  const marquer = (nouveau: Cartesian3 | null) => {
    point.current = nouveau;
    calcul.current++;
    placerRepere();
  };

  const suivreSoleil = async (positions: PositionSoleil[]): Promise<boolean[] | null> => {
    const numero = ++calcul.current;
    const resultat: boolean[] = [];
    for (const position of positions) {
      // Quelques rayons par image : la scène reste fluide.
      if (resultat.length % 6 === 0) await new Promise(requestAnimationFrame);
      const scene = widget.current;
      if (numero !== calcul.current || !scene || scene.isDestroyed() || !point.current) return null;
      resultat.push(voitSoleil(scene.scene, point.current, position));
    }
    widget.current?.scene.requestRender();
    return resultat;
  };

  const effacerChoix = () => {
    const batiment = choisi.current;
    choisi.current = null;
    // Une tuile déchargée emporte ses bâtiments : rien à rétablir.
    if (batiment && !batiment.tileset?.isDestroyed()) {
      try {
        // Sa couleur à lui seul : refaire tout le style effacerait aussi le bâtiment que l'on vient de toucher.
        batiment.color = tileset.current?.style?.color?.evaluateColor(batiment, new Color()) ?? Color.WHITE;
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
      marquer(null);
      widget.current?.scene.requestRender();
    },
    eclairer,
    suivreSoleil,
  }));

  // Création : une fois.
  useEffect(() => {
    if (!conteneur.current) return;
    let scene: CesiumWidget;
    try {
      // Une couche masquée ne télécharge rien.
      carte.current = new ImageryLayer(new OpenStreetMapImageryProvider({ url: "https://tile.openstreetmap.org/", maximumLevel: 19 }), { show: false });
      scene = new CesiumWidget(conteneur.current, {
        baseLayer: carte.current,
        skyBox: false,
        skyAtmosphere: false,
        creditContainer: document.createElement("div"),
        requestRenderMode: true,
        maximumRenderTimeChange: Infinity,
        msaaSamples: 4,
        showRenderLoopErrors: false,
      });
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

    const suivreRepere = scene.scene.postRender.addEventListener(placerRepere);

    const evenements = new ScreenSpaceEventHandler(toile);
    evenements.setInputAction(({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
      const objet = scene.scene.pick(position);
      effacerChoix();
      if (fondActuel.current === "soleil") {
        // Dans la rue, sur un toit ou sur une façade : le point exact, pas le bâtiment entier.
        const touche = scene.scene.pickPosition(position) as Cartesian3 | undefined;
        const trouve = touche && Cartographic.fromCartesian(touche).height < 400 ? touche : null;
        marquer(trouve);
        rappels.current.onPoint(trouve !== null);
        return;
      }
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
      suivreRepere();
      toile.removeEventListener("pointerdown", entrer);
      toile.removeEventListener("pointerdown", geste);
      toile.removeEventListener("mouseleave", sortir);
      tileset.current = null;
      choisi.current = null;
      widget.current = null;
      scene.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ville : nouveau modèle, caméra à sa vue de départ.
  useEffect(() => {
    const scene = widget.current;
    if (!scene) return;
    let annule = false;
    scene.scene.globe.show = !MAQUETTES.has(modele.ville);
    viser(modele.ville, premiere.current || reduireAnimations ? 0 : 2.5);
    premiere.current = false;
    batimentsPrets.current = false;
    const avancer = suiviAvancement();
    rappels.current.onAvancement({ etape: "batiments", part: 0 });
    const telephone = window.matchMedia("(max-width: 767px)").matches;
    adresseModele(modele)
      .then((adresse) => Cesium3DTileset.fromUrl(adresse, { maximumScreenSpaceError: telephone ? 24 : 14, cacheBytes: telephone ? 128e6 : 384e6, dynamicScreenSpaceError: true }))
      .then((nouveau) => {
        if (annule || scene.isDestroyed()) return nouveau.destroy();
        scene.scene.primitives.add(nouveau);
        tileset.current = nouveau;
        setCharge(nouveau);
        const suivre = nouveau.loadProgress.addEventListener((demandes: number, enPreparation: number) => {
          if (!annule) rappels.current.onAvancement({ etape: "batiments", part: avancer(demandes + enPreparation) });
        });
        const pret = nouveau.initialTilesLoaded.addEventListener(() => {
          pret();
          suivre();
          if (annule) return;
          batimentsPrets.current = true;
          annoncerPret();
        });
        scene.scene.requestRender();
      })
      .catch(() => !annule && rappels.current.onErreur());
    return () => {
      annule = true;
      choisi.current = null;
      if (tileset.current && !scene.isDestroyed()) scene.scene.primitives.remove(tileset.current);
      tileset.current = null;
      setCharge(null);
    };
    // `reduireAnimations` ne change que le mouvement de caméra, jamais le modèle affiché ; le jeton est relu à chaque besoin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modele.url, modele.ville]);

  // Mode carte : bâtiments colorés selon leur hauteur, aux couleurs du thème. Sert aussi pendant que le sol réaliste arrive.
  useEffect(() => {
    const scene = widget.current;
    if (!scene || !carte.current) return;
    // En mode réaliste, le thème ne change rien aux couleurs.
    if (charge && !charge.customShader) charge.style = styleDe(modele.ville, theme, fond);
    if (fond === "realiste" && !MAQUETTES.has(modele.ville)) {
      scene.scene.backgroundColor = scene.scene.globe.baseColor = Color.fromCssColorString(CIEL);
      return;
    }
    // Retour à la carte avant la fin du sol : plus rien à attendre.
    if (charge) annoncerPret();
    carte.current.show = !MAQUETTES.has(modele.ville);
    // Le ciel et la lumière suivent l'heure (plus bas), pas le thème.
    if (fond === "soleil") return void Object.assign(carte.current, REGLAGES_SOLEIL);
    Object.assign(carte.current, REGLAGES_CARTE[theme]);
    scene.scene.backgroundColor = Color.fromCssColorString(FOND[theme]);
    scene.scene.globe.baseColor = Color.fromCssColorString(FOND[theme]);
    scene.scene.requestRender();
  }, [theme, fond, modele.ville, charge]);

  // Mode réaliste : sol dessiné, couleurs des toits, soleil, ombres et brume ; tout est retiré en le quittant.
  useEffect(() => {
    const scene = widget.current;
    if (!scene || !charge || fond !== "realiste" || MAQUETTES.has(modele.ville)) return;
    const { imageryLayers, shadowMap, globe } = scene.scene;
    const lire = lecteur(modele);
    const vue = VUES_VILLES[modele.ville];
    let annule = false;
    let sol: ImageryLayer | null = null;
    let facades: CustomShader | null = null;
    let suivre: (() => void)[] = [];
    const lumiere = scene.scene.light;
    const avancer = suiviAvancement();
    const annoncer = (part: number) => batimentsPrets.current && rappels.current.onAvancement({ etape: "sol", part });
    annoncer(0);
    const finir = () => {
      if (annule || solPret.current) return;
      solPret.current = true;
      annoncerPret();
    };
    // Les ombres redessinent la scène plusieurs fois : jamais pendant le chargement, ni sur un téléphone.
    const ombrer = () => {
      if (charge.isDestroyed() || !window.matchMedia("(min-width: 768px) and (pointer: fine)").matches) return;
      charge.shadows = ShadowMode.CAST_ONLY;
      globe.shadows = ShadowMode.RECEIVE_ONLY;
      Object.assign(shadowMap, { enabled: true, softShadows: true, size: 2048, maximumDistance: 6_000, darkness: 0.58, fadingEnabled: false });
      scene.scene.requestRender();
    };
    // Un fichier qui ne répond pas ne doit pas cacher la ville : elle se montre, et le sol se complète ensuite.
    const delai = window.setTimeout(finir, ATTENTE_SOL_MS);
    let images = 0;
    lire("sol.json")
      .then((reponse) => reponse.json() as Promise<DescriptionSol>)
      .then((description) => {
        if (annule || scene.isDestroyed()) return;
        if (carte.current) carte.current.show = false;
        const imagerie = new SolImagerie(description, lire);
        imagerie.precharger(vue.lon, vue.lat);
        sol = imageryLayers.addImageryProvider(imagerie);
        scene.scene.light = soleil(pointRegarde(vue), { azimut: azimutSoleil(vue.cap), hauteur: 46 });
        facades = creerFacades();
        charge.customShader = facades;
        charge.style = new Cesium3DTileStyle({ color: "color('#ffffff')" });
        const brume = creerBrume();
        globe.material = brume;
        suivre = [
          scene.scene.preRender.addEventListener(() => {
            const portee = porteeBrume(scene.camera.positionWC);
            brume.uniforms.portee = portee;
            facades?.setUniform("u_portee", portee);
          }),
          // CesiumJS ne se redessine que pour ses propres requêtes ; les tuiles du sol, dessinées ici, demandent la suite.
          scene.scene.postRender.addEventListener(() => {
            // Juste après l'ajout du sol, CesiumJS n'a pas encore rempli sa file : « tout est chargé » ne veut rien dire.
            if (!globe.tilesLoaded || images < 3) scene.scene.requestRender();
            else {
              if (!shadowMap.enabled) ombrer();
              finir();
            }
            images++;
          }),
          globe.tileLoadProgressEvent.addEventListener((reste: number) => !solPret.current && annoncer(avancer(reste))),
        ];
        scene.scene.requestRender();
      })
      .catch(() => !annule && rappels.current.onRealisteAbsent());
    return () => {
      annule = true;
      solPret.current = false;
      window.clearTimeout(delai);
      if (scene.isDestroyed()) return;
      suivre.forEach((arreter) => arreter());
      globe.material = undefined;
      if (sol) imageryLayers.remove(sol);
      shadowMap.enabled = false;
      scene.scene.light = lumiere;
      if (!charge.isDestroyed()) {
        charge.customShader = undefined;
        charge.shadows = ShadowMode.DISABLED;
      }
      facades?.destroy();
      scene.scene.requestRender();
    };
    // Le modèle change avec `charge` ; son jeton est relu à chaque tuile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fond, charge]);

  // Mode « Soleil » : volumes clairs, ombres de l'heure choisie sur les rues et sur les façades.
  useEffect(() => {
    const scene = widget.current;
    if (!scene || !charge || fond !== "soleil") return;
    const { shadowMap, globe } = scene.scene;
    const lumiere = scene.scene.light;
    const ordinateur = window.matchMedia("(min-width: 768px) and (pointer: fine)").matches;
    const volumes = creerVolumes();
    const teinte = scene.scene.postProcessStages.add(creerTeinte(() => lumiereSoleil.current));
    reglerMarges(shadowMap);
    charge.customShader = volumes;
    charge.shadows = ShadowMode.ENABLED;
    globe.shadows = ShadowMode.RECEIVE_ONLY;
    Object.assign(shadowMap, { enabled: true, softShadows: ordinateur, size: ordinateur ? 2048 : 1024, darkness: OMBRE, fadingEnabled: false });
    // Des ombres nettes : leur précision est partagée sur la distance couverte, limitée à ce que l'on regarde.
    const suivre = scene.scene.preRender.addEventListener(() => {
      shadowMap.maximumDistance = porteeOmbres(scene.camera);
    });
    eclairer(position.current);
    // Les ombres se lisent de près, à l'échelle de la rue.
    viser(modele.ville, reduireAnimations ? 0 : 1.6);
    return () => {
      if (scene.isDestroyed()) return;
      suivre();
      marquer(null);
      shadowMap.enabled = false;
      scene.scene.light = lumiere;
      if (!charge.isDestroyed()) {
        charge.customShader = undefined;
        charge.shadows = ShadowMode.DISABLED;
      }
      volumes.destroy();
      scene.scene.postProcessStages.remove(teinte);
      scene.scene.requestRender();
    };
    // L'heure change par `commandes.eclairer`, sans refaire la scène.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fond, charge]);

  // Rotation lente ; arrêtée quand la scène ou l'onglet n'est pas à l'écran.
  useEffect(() => {
    const scene = widget.current;
    if (!scene || !tourner || !conteneur.current) return;
    let visible = true;
    const observateur = new IntersectionObserver(([entree]) => (visible = entree.isIntersecting));
    observateur.observe(conteneur.current);
    let precedent = performance.now();
    let axe: Matrix4 | null = null;
    let image = requestAnimationFrame(function avancer(maintenant) {
      const ecart = Math.min(maintenant - precedent, 100) / 1000;
      precedent = maintenant;
      if (visible && !document.hidden && !enVol.current) {
        if (!axe) {
          // Une maquette tourne sur elle-même ; une ville, autour du point au centre de l'écran.
          const centre = MAQUETTES.has(modele.ville)
            ? pointRegarde(VUES_VILLES[modele.ville])
            : scene.camera.pickEllipsoid(new Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2));
          if (centre) axe = Transforms.eastNorthUpToFixedFrame(centre);
        }
        if (axe) {
          scene.camera.lookAtTransform(axe);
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
      <span ref={repere} hidden className="pointer-events-none absolute left-0 top-0" aria-hidden>
        <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-amber-400/50 motion-safe:animate-ping" />
        <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full border-[3px] border-white bg-amber-500 shadow-md" />
      </span>
    </div>
  );
};

export default Scene3D;

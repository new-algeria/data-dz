import * as THREE from "three";
import { angleTerre, directionSoleil, positionEspace, RAYON_TERRE_KM, type Lieu, type Suivi, type Vecteur } from "@/lib/orbites";
import geo from "@/lib/satellites-geo.json";
import type { GenreSatellite } from "@/lib/satellites";

/**
 * Le globe des satellites : la Terre ne bouge pas, l'espace (étoiles, orbites, Soleil) tourne autour d'elle, si bien que
 * l'Algérie reste devant nous quand le temps s'accélère. Une unité = le rayon de la Terre : les distances sont vraies,
 * seule la taille des satellites est agrandie pour qu'on les voie.
 */
export interface SatelliteScene {
  suivi: Suivi;
  genre: GenreSatellite;
  couleur: string;
  eteint: boolean;
  /** Bouton posé sur la scène, déplacé avec son satellite. */
  etiquette: HTMLElement;
}

export interface OptionsScene {
  conteneur: HTMLElement;
  satellites: SatelliteScene[];
  reduireAnimations: boolean;
  /** Images allégées et moins de détails. */
  telephone: boolean;
  /** Le visiteur a touché un satellite sur le globe. */
  surChoix: (norad: number) => void;
  /** Quelques fois par seconde : l'instant montré, et s'il est celui du visiteur. */
  surTemps: (instant: number, direct: boolean) => void;
  surPret: () => void;
}

const FOV = 34;
const ACCUEIL = { lon: 8, lat: 20, distance: 3.75 };
const DISTANCE_MIN = 1.7;
const DISTANCE_MAX = 22;
const TOUR = Math.PI * 2;
const RAD = Math.PI / 180;
/** Fenêtre de la carte de l'Algérie dessinée sur le globe : ouest, sud, est, nord. */
const CADRE = [-10, 17, 13, 40] as const;

const sortie = (t: number) => 1 - (1 - t) ** 3;
const doux = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Repère spatial (z = nord, en km) vers celui de three.js (y = nord, en rayons terrestres). */
const versScene = ({ x, y, z }: Vecteur, cible = new THREE.Vector3()) => cible.set(x, z, -y).divideScalar(RAYON_TERRE_KM);
const duLieu = (lon: number, lat: number, rayon = 1) =>
  new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD)).multiplyScalar(rayon);
const versLieu = (v: THREE.Vector3): Lieu => [Math.atan2(-v.z, v.x) / RAD, Math.asin(THREE.MathUtils.clamp(v.y / v.length(), -1, 1)) / RAD];

/** Rouge : l'intérieur du pays ; vert : son contour ; bleu : les chefs-lieux. */
function carteAlgerie(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const [ouest, sud, est, nord] = CADRE;
  const x = (lon: number) => ((lon - ouest) / (est - ouest)) * 1024;
  const y = (lat: number) => ((nord - lat) / (nord - sud)) * 1024;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, 1024, 1024);
  ctx.globalCompositeOperation = "lighter";
  ctx.beginPath();
  geo.contour.forEach(([lon, lat], i) => (i ? ctx.lineTo(x(lon), y(lat)) : ctx.moveTo(x(lon), y(lat))));
  ctx.closePath();
  ctx.fillStyle = "#f00";
  ctx.fill();
  ctx.lineJoin = "round";
  for (const [largeur, couleur] of [[26, "#003000"], [15, "#003800"], [7, "#00a000"]] as const) {
    ctx.lineWidth = largeur;
    ctx.strokeStyle = couleur;
    ctx.stroke();
  }
  for (const [lon, lat] of Object.values(geo.chefsLieux)) {
    const tache = ctx.createRadialGradient(x(lon), y(lat), 0, x(lon), y(lat), 9);
    tache.addColorStop(0, "#0000ff");
    tache.addColorStop(0.35, "#0000a0");
    tache.addColorStop(1, "#000000");
    ctx.fillStyle = tache;
    ctx.fillRect(x(lon) - 9, y(lat) - 9, 18, 18);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

const SOMMETS = /* glsl */ `
varying vec2 vUv; varying vec3 vNormale; varying vec3 vPosition;
void main() {
  vUv = uv; vNormale = normalize(position); vPosition = (modelMatrix * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * vec4(vPosition, 1.0);
}`;

const TERRE = /* glsl */ `
uniform sampler2D jour; uniform sampler2D nuit; uniform sampler2D algerie;
uniform vec3 soleil; uniform float temps; uniform float leve;
varying vec2 vUv; varying vec3 vNormale; varying vec3 vPosition;
void main() {
  vec3 n = normalize(vNormale);
  vec3 vue = normalize(cameraPosition - vPosition);
  float eclat = dot(n, soleil);
  float clair = smoothstep(-0.08, 0.20, eclat);
  vec3 sol = texture2D(jour, vUv).rgb;
  // La mer est bien plus bleue que rouge : elle seule reflète le Soleil.
  float mer = smoothstep(0.004, 0.03, sol.b - sol.r * 1.25);
  vec3 couleur = sol * (0.18 + 1.75 * max(eclat, 0.0)) * clair;
  float reflet = pow(max(dot(reflect(-soleil, n), vue), 0.0), 42.0) * mer * clair;
  couleur += vec3(1.0, 0.86, 0.62) * reflet * 0.55;
  // Bande chaude du lever et du coucher.
  couleur += vec3(0.60, 0.26, 0.08) * 0.03 * exp(-pow((eclat - 0.04) * 13.0, 2.0));
  vec3 obscur = sol * vec3(0.045, 0.075, 0.14) + vec3(0.0016, 0.0036, 0.009);
  float lumieres = texture2D(nuit, vUv).r;
  obscur += vec3(1.0, 0.66, 0.30) * lumieres * 1.7;
  couleur += obscur * (1.0 - clair);
  // L'Algérie : son contour lumineux et ses chefs-lieux, de jour comme de nuit.
  vec2 lieu = vec2(vUv.x * 360.0 - 180.0, vUv.y * 180.0 - 90.0);
  vec2 dans = (lieu - vec2(${CADRE[0].toFixed(1)}, ${CADRE[1].toFixed(1)})) / vec2(${(CADRE[2] - CADRE[0]).toFixed(1)}, ${(CADRE[3] - CADRE[1]).toFixed(1)});
  if (dans.x > 0.0 && dans.x < 1.0 && dans.y > 0.0 && dans.y < 1.0) {
    vec3 pays = texture2D(algerie, dans).rgb;
    float souffle = 0.86 + 0.14 * sin(temps * 1.6);
    couleur = mix(couleur, couleur * vec3(0.30, 0.95, 0.60) + vec3(0.0, 0.055, 0.032), pays.r * mix(0.55, 0.72, clair));
    // En plein jour, une lumière ajoutée au sable clair serait blanche : le contour est alors peint.
    couleur = mix(couleur, vec3(0.0, 0.42, 0.20), min(1.0, pays.g * 2.6) * clair);
    couleur += vec3(0.05, 0.95, 0.52) * pays.g * souffle * mix(1.15, 0.12, clair);
    couleur += mix(vec3(1.0, 0.72, 0.36), vec3(0.75, 1.0, 0.88), clair) * pays.b * mix(1.0, 0.35, clair);
  }
  float bord = pow(1.0 - max(dot(n, vue), 0.0), 3.2);
  couleur += vec3(0.16, 0.42, 1.0) * bord * (0.10 + 0.85 * smoothstep(-0.25, 0.5, eclat));
  gl_FragColor = vec4(couleur * leve, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const AIR = /* glsl */ `
uniform vec3 soleil; uniform float leve;
varying vec3 vNormale; varying vec3 vPosition;
void main() {
  vec3 vue = normalize(cameraPosition - vPosition);
  float halo = pow(clamp(dot(normalize(vNormale), -vue) * 1.35, 0.0, 1.0), 3.4) * 0.62;
  float eclaire = 0.10 + 0.90 * smoothstep(-0.35, 0.55, dot(normalize(vNormale), soleil));
  gl_FragColor = vec4(vec3(0.24, 0.55, 1.0) * halo * eclaire * leve, 1.0);
  #include <colorspace_fragment>
}`;

const TRACE = /* glsl */ `
uniform vec3 couleur; uniform float tete; uniform float force; uniform float fond; uniform float leve;
varying vec2 vUv;
void main() {
  float retard = fract(tete - vUv.x);
  float a = fond + (1.0 - fond) * pow(1.0 - retard, 5.0);
  gl_FragColor = vec4(couleur, a * force * leve);
  #include <colorspace_fragment>
}`;

const FAISCEAU = /* glsl */ `
uniform vec3 couleur; uniform float force; varying vec2 vUv;
void main() {
  gl_FragColor = vec4(couleur, force * (0.05 + 0.30 * pow(vUv.y, 2.4)));
  #include <colorspace_fragment>
}`;

function textureHalo(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const degrade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  degrade.addColorStop(0, "rgba(255,255,255,1)");
  degrade.addColorStop(0.18, "rgba(255,255,255,0.55)");
  degrade.addColorStop(0.45, "rgba(255,255,255,0.13)");
  degrade.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = degrade;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** Cellules bleues d'un panneau solaire. */
function texturePanneau(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#c8d4e6";
  ctx.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 4; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#1c4fae" : "#2461c9";
      ctx.fillRect(i * 16 + 1, j * 16 + 1, 14, 14);
    }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

interface Corps extends SatelliteScene {
  modele: THREE.Group;
  halo: THREE.Sprite;
  trace: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Instant pour lequel le tracé a été calculé. */
  traceLe: number;
  /** Position dans la scène (la Terre fixe). */
  position: THREE.Vector3;
}

interface Vue {
  lon: number;
  lat: number;
  distance: number;
  /** Point regardé. */
  cible: THREE.Vector3;
}

export class SceneSatellites {
  private readonly options: OptionsScene;
  private readonly rendu: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.01, 200);
  /** Tout ce qui ne tourne pas avec la Terre : étoiles et orbites. */
  private readonly espace = new THREE.Group();
  private readonly lumiere = new THREE.DirectionalLight(0xfff4e0, 1.5);
  private readonly astre: THREE.Sprite;
  private readonly corps: Corps[] = [];
  private readonly aLiberer: { dispose: () => void }[] = [];
  private readonly soleil = { value: new THREE.Vector3(1, 0, 0) };
  private readonly temps = { value: 0 };
  private readonly leve = { value: 0 };
  private readonly faisceau: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly cercle: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly repere: THREE.Group;
  private readonly signal: THREE.Points;
  private readonly observateur: ResizeObserver;
  private readonly visibilite: IntersectionObserver;
  private readonly arreter = new AbortController();

  private vue: Vue = { lon: ACCUEIL.lon - 70, lat: 34, distance: 9, cible: new THREE.Vector3() };
  private voulue: Vue = { ...ACCUEIL, cible: new THREE.Vector3() };
  private choisi: number | null = null;
  /** La caméra accompagne le satellite choisi, jusqu'au premier geste du visiteur. */
  private accompagne = false;
  private instant = Date.now();
  private vitesse = 1;
  private voyage: { de: number; vers: number | "maintenant"; debut: number; duree: number } | null = null;
  private direct = true;
  private image = 0;
  private dernier = 0;
  private dernierSignalement = 0;
  private visible = true;
  private pointeurs = new Map<number, { x: number; y: number }>();
  private geste: { x: number; y: number; ecart: number; bouge: boolean } | null = null;
  private hauteur = 1;
  private largeur = 1;

  constructor(options: OptionsScene) {
    this.options = options;
    const { conteneur, telephone } = options;
    this.rendu = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.rendu.setPixelRatio(Math.min(window.devicePixelRatio, telephone ? 1.75 : 2));
    this.rendu.toneMapping = THREE.ACESFilmicToneMapping;
    this.rendu.toneMappingExposure = 1.15;
    this.rendu.setClearColor(0x03060f);
    Object.assign(this.rendu.domElement.style, { display: "block", touchAction: "pan-y", cursor: "grab" });
    conteneur.appendChild(this.rendu.domElement);

    this.scene.add(this.espace, this.lumiere, new THREE.AmbientLight(0xcfdcff, 1.1));
    const halo = this.garder(textureHalo());
    this.astre = new THREE.Sprite(this.garder(new THREE.SpriteMaterial({ map: halo, color: 0xfff0cf, blending: THREE.AdditiveBlending, depthWrite: false })));
    this.astre.scale.setScalar(16);
    this.scene.add(this.astre);
    this.semerEtoiles(telephone ? 1400 : 2600);
    this.poserTerre();
    const panneau = this.garder(texturePanneau());
    for (const satellite of options.satellites) this.corps.push(this.lancer(satellite, halo, panneau));

    this.faisceau = new THREE.Mesh(
      this.garder(new THREE.CylinderGeometry(0, 1, 1, 64, 1, true)),
      this.garder(new THREE.ShaderMaterial({ vertexShader: SOMMETS, fragmentShader: FAISCEAU, uniforms: { couleur: { value: new THREE.Color() }, force: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))
    );
    this.cercle = new THREE.Mesh(this.garder(new THREE.TorusGeometry(1, 0.0035, 6, 128)), this.garder(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, depthWrite: false })));
    this.faisceau.visible = this.cercle.visible = false;
    this.repere = this.fabriquerRepere(halo);
    const points = this.garder(new THREE.BufferGeometry());
    points.setAttribute("position", new THREE.BufferAttribute(new Float32Array(3 * 14), 3));
    this.signal = new THREE.Points(points, this.garder(new THREE.PointsMaterial({ map: halo, size: 0.16, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
    this.signal.visible = false;
    this.signal.frustumCulled = false;
    this.scene.add(this.faisceau, this.cercle, this.repere, this.signal);

    this.observateur = new ResizeObserver(() => this.redimensionner());
    this.observateur.observe(conteneur);
    this.redimensionner();
    this.visibilite = new IntersectionObserver(([entree]) => {
      this.visible = entree.isIntersecting;
      this.relancer();
    });
    this.visibilite.observe(conteneur);
    document.addEventListener("visibilitychange", () => this.relancer(), { signal: this.arreter.signal });
    this.brancherGestes();
  }

  private garder<T extends { dispose: () => void }>(objet: T): T {
    this.aLiberer.push(objet);
    return objet;
  }

  // ---------------------------------------------------------------- Construction

  private semerEtoiles(nombre: number) {
    const positions = new Float32Array(nombre * 3);
    const couleurs = new Float32Array(nombre * 3);
    const v = new THREE.Vector3();
    const teinte = new THREE.Color();
    // Suite reproductible : le ciel est le même à chaque visite.
    let graine = 7;
    const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < nombre; i++) {
      const lon = hasard() * TOUR;
      // Un tiers des étoiles forme une bande, comme la Voie lactée.
      const y = i % 3 ? hasard() * 2 - 1 : (hasard() + hasard() + hasard() - 1.5) * 0.28;
      const r = Math.sqrt(1 - y * y);
      v.set(r * Math.cos(lon), y, r * Math.sin(lon)).applyAxisAngle(new THREE.Vector3(1, 0, 0.3).normalize(), 1.05).multiplyScalar(90);
      v.toArray(positions, i * 3);
      const eclat = 0.22 + 0.78 * hasard() ** 5;
      teinte.setHSL(hasard() < 0.3 ? 0.08 : 0.6, 0.45, 0.8).multiplyScalar(eclat);
      teinte.toArray(couleurs, i * 3);
    }
    const geometrie = this.garder(new THREE.BufferGeometry());
    geometrie.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometrie.setAttribute("color", new THREE.BufferAttribute(couleurs, 3));
    const materiau = this.garder(new THREE.PointsMaterial({ size: 1.7 * this.rendu.getPixelRatio(), sizeAttenuation: false, vertexColors: true, depthWrite: false }));
    this.espace.add(new THREE.Points(geometrie, materiau));
  }

  private poserTerre() {
    const chargeur = new THREE.TextureLoader();
    const lire = (nom: string, couleurs: boolean) =>
      chargeur.loadAsync(`/satellites/${nom}.webp`).then((texture) => {
        if (couleurs) texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(8, this.rendu.capabilities.getMaxAnisotropy());
        return this.garder(texture);
      });
    const noire = this.garder(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
    noire.needsUpdate = true;
    const materiau = this.garder(
      new THREE.ShaderMaterial({
        vertexShader: SOMMETS,
        fragmentShader: TERRE,
        uniforms: { jour: { value: noire }, nuit: { value: noire }, algerie: { value: this.garder(carteAlgerie()) }, soleil: this.soleil, temps: this.temps, leve: this.leve },
      })
    );
    this.scene.add(new THREE.Mesh(this.garder(new THREE.SphereGeometry(1, 128, 96)), materiau));
    const air = this.garder(
      new THREE.ShaderMaterial({ vertexShader: SOMMETS, fragmentShader: AIR, uniforms: { soleil: this.soleil, leve: this.leve }, side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })
    );
    const voile = new THREE.Mesh(this.garder(new THREE.SphereGeometry(1.1, 96, 64)), air);
    this.scene.add(voile);

    const legere = this.options.telephone || this.rendu.capabilities.maxTextureSize < 4096;
    Promise.all([lire(legere ? "terre-jour-2k" : "terre-jour", true), lire("terre-nuit", false)]).then(
      ([jour, nuit]) => {
        if (this.arreter.signal.aborted) return;
        materiau.uniforms.jour.value = jour;
        materiau.uniforms.nuit.value = nuit;
        this.demarrer();
      },
      // Sans les images, le globe reste sombre mais les satellites tournent.
      () => !this.arreter.signal.aborted && this.demarrer()
    );
  }

  /** Modèles simplifiés : un cube pour les petits, un corps et deux ailes pour les autres, une parabole pour les télécoms. */
  private lancer(satellite: SatelliteScene, texture: THREE.Texture, panneau: THREE.Texture): Corps {
    const { genre, couleur, eteint } = satellite;
    const modele = new THREE.Group();
    const or = this.garder(new THREE.MeshStandardMaterial({ color: eteint ? 0x8a94a6 : 0xe8b04a, metalness: 0.35, roughness: 0.42, emissive: eteint ? 0x1c222c : 0x6b4510 }));
    const gris = this.garder(new THREE.MeshStandardMaterial({ color: 0xdfe6f0, metalness: 0.2, roughness: 0.5, emissive: 0x1a2230 }));
    const cellules = this.garder(new THREE.MeshStandardMaterial({ map: panneau, metalness: 0.2, roughness: 0.35, emissive: eteint ? 0x0a0f1a : 0x15429c, side: THREE.DoubleSide }));
    const piece = (geometrie: THREE.BufferGeometry, materiau: THREE.Material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(this.garder(geometrie), materiau);
      mesh.position.set(x, y, z);
      modele.add(mesh);
      return mesh;
    };
    if (genre === "nano") {
      piece(new THREE.BoxGeometry(0.22, 0.6, 0.22), cellules);
    } else {
      const telecom = genre === "telecom";
      piece(new THREE.BoxGeometry(0.3, telecom ? 0.44 : 0.4, 0.3), or);
      const aile = telecom ? 0.62 : 0.42;
      for (const cote of [-1, 1]) {
        piece(new THREE.BoxGeometry(aile, 0.015, 0.26), cellules, cote * (0.2 + aile / 2), 0, 0);
        piece(new THREE.CylinderGeometry(0.012, 0.012, 0.1), gris, cote * 0.17).rotation.z = Math.PI / 2;
      }
      if (telecom) for (const cote of [-1, 1]) piece(new THREE.SphereGeometry(0.16, 24, 12, 0, TOUR, 0, 0.9), gris, 0, -0.3, cote * 0.14);
      // L'objectif, tourné vers la Terre.
      else piece(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 24), gris, 0, -0.27, 0);
    }
    const halo = new THREE.Sprite(this.garder(new THREE.SpriteMaterial({ map: texture, color: couleur, transparent: true, opacity: eteint ? 0.25 : 0.75, blending: THREE.AdditiveBlending, depthWrite: false })));
    const trace = new THREE.Mesh(
      new THREE.BufferGeometry(),
      this.garder(
        new THREE.ShaderMaterial({
          vertexShader: SOMMETS,
          fragmentShader: TRACE,
          uniforms: { couleur: { value: new THREE.Color(couleur) }, tete: { value: 0 }, force: { value: 1 }, fond: { value: 0.1 }, leve: this.leve },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      )
    );
    trace.frustumCulled = false;
    this.espace.add(trace);
    this.scene.add(modele, halo);
    return { ...satellite, modele, halo, trace, traceLe: NaN, position: new THREE.Vector3() };
  }

  private fabriquerRepere(texture: THREE.Texture): THREE.Group {
    const groupe = new THREE.Group();
    const anneau = new THREE.Mesh(this.garder(new THREE.RingGeometry(0.8, 1, 48)), this.garder(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })));
    const point = new THREE.Sprite(this.garder(new THREE.SpriteMaterial({ map: texture, color: 0xffffff, transparent: true, depthWrite: false })));
    point.scale.setScalar(0.03);
    groupe.add(anneau, point);
    groupe.visible = false;
    return groupe;
  }

  // ---------------------------------------------------------------- Commandes

  private demarrer() {
    const { reduireAnimations } = this.options;
    if (reduireAnimations) {
      this.vue = { ...this.voulue, cible: new THREE.Vector3() };
      this.leve.value = 1;
    } else {
      // Arrivée : le dernier tour de chaque satellite, rejoué en quelques secondes jusqu'à maintenant.
      this.voyage = { de: Date.now() - 100 * 60_000, vers: "maintenant", debut: performance.now(), duree: 5200 };
    }
    this.options.surPret();
    this.relancer();
  }

  /** Satellite mis en avant, ou `null` pour tout revoir. Sans position connue, rien n'est mis en avant. */
  choisir(demande: number | null) {
    const norad = this.corps.some((c) => c.suivi.norad === demande) ? demande : null;
    this.choisi = norad;
    this.accompagne = norad !== null;
    if (norad === null) this.voulue = { ...ACCUEIL, cible: new THREE.Vector3() };
    this.relancer();
  }

  /** Marque un lieu et l'amène devant la caméra. */
  montrerLieu(lieu: Lieu | null, approcher = true) {
    this.repere.visible = lieu !== null;
    if (!lieu) return;
    const p = duLieu(lieu[0], lieu[1], 1.003);
    this.repere.position.copy(p);
    this.repere.children[0].lookAt(p.clone().multiplyScalar(2));
    if (approcher) this.voulue = { lon: lieu[0], lat: lieu[1] - 14, distance: 2.7, cible: new THREE.Vector3() };
    this.relancer();
  }

  /** Emmène le temps jusqu'à un instant, ou le ramène au direct. */
  allerA(vers: Date | "maintenant") {
    const cible = vers === "maintenant" ? vers : vers.getTime();
    this.vitesse = 1;
    this.voyage = { de: this.instant, vers: cible, debut: performance.now(), duree: this.options.reduireAnimations ? 0 : 3600 };
    if (vers !== "maintenant") this.accompagne = false;
    this.relancer();
  }

  changerVitesse(vitesse: number) {
    this.vitesse = vitesse;
    this.voyage = null;
    if (vitesse !== 1) this.direct = false;
    this.relancer();
  }

  zoomer(facteur: number) {
    this.voulue.distance = THREE.MathUtils.clamp(this.voulue.distance * facteur, DISTANCE_MIN, DISTANCE_MAX);
    this.relancer();
  }

  detruire() {
    this.arreter.abort();
    cancelAnimationFrame(this.image);
    this.observateur.disconnect();
    this.visibilite.disconnect();
    for (const corps of this.corps) corps.trace.geometry.dispose();
    this.aLiberer.forEach((objet) => objet.dispose());
    this.rendu.dispose();
    this.rendu.forceContextLoss();
    this.rendu.domElement.remove();
  }

  // ---------------------------------------------------------------- Gestes

  private brancherGestes() {
    const toile = this.rendu.domElement;
    const { signal } = this.arreter;
    const milieu = () => {
      const points = [...this.pointeurs.values()];
      const x = points.reduce((s, p) => s + p.x, 0) / points.length;
      const y = points.reduce((s, p) => s + p.y, 0) / points.length;
      return { x, y, ecart: points.length > 1 ? Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) : 0 };
    };
    toile.addEventListener("pointerdown", (e) => {
      toile.setPointerCapture(e.pointerId);
      this.pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.geste = { ...milieu(), bouge: this.pointeurs.size > 1 };
      toile.style.cursor = "grabbing";
    }, { signal });
    toile.addEventListener("pointermove", (e) => {
      if (!this.geste || !this.pointeurs.has(e.pointerId)) return;
      this.pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const ici = milieu();
      const dx = ici.x - this.geste.x;
      const dy = ici.y - this.geste.y;
      if (!this.geste.bouge && Math.hypot(dx, dy) < 6) return;
      this.liberer();
      // Plus on est près, plus le globe tourne lentement sous le doigt.
      const pas = (62 * Math.min(this.voulue.distance - 0.9, 4)) / this.hauteur;
      this.voulue.lon -= dx * pas;
      this.voulue.lat = THREE.MathUtils.clamp(this.voulue.lat + dy * pas, -80, 80);
      if (ici.ecart && this.geste.ecart) this.zoomer(this.geste.ecart / ici.ecart);
      this.geste = { ...ici, bouge: true };
      this.relancer();
    }, { signal });
    const fin = (e: PointerEvent) => {
      if (!this.pointeurs.delete(e.pointerId)) return;
      const clic = e.type === "pointerup" && this.geste && !this.geste.bouge;
      this.geste = this.pointeurs.size ? { ...milieu(), bouge: true } : null;
      toile.style.cursor = "grab";
      if (clic) this.toucher(e);
    };
    toile.addEventListener("pointerup", fin, { signal });
    toile.addEventListener("pointercancel", fin, { signal });
    // La molette seule fait défiler la page.
    toile.addEventListener("wheel", (e) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      this.zoomer(Math.exp(e.deltaY * 0.006));
    }, { signal, passive: false });
    toile.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal });
  }

  /** Le visiteur prend la main : la caméra garde sa place et n'accompagne plus le satellite. */
  private liberer() {
    if (!this.accompagne) return;
    this.accompagne = false;
    this.voulue = { ...this.vue, cible: new THREE.Vector3() };
  }

  private toucher(e: PointerEvent) {
    const boite = this.rendu.domElement.getBoundingClientRect();
    let meilleur: { norad: number; ecart: number } | null = null;
    for (const corps of this.corps) {
      if (this.cachee(corps.position)) continue;
      const p = corps.position.clone().project(this.camera);
      const ecart = Math.hypot(((p.x + 1) / 2) * boite.width - (e.clientX - boite.left), ((1 - p.y) / 2) * boite.height - (e.clientY - boite.top));
      if (ecart < 30 && (!meilleur || ecart < meilleur.ecart)) meilleur = { norad: corps.suivi.norad, ecart };
    }
    if (!meilleur) return;
    this.choisir(meilleur.norad);
    this.options.surChoix(meilleur.norad);
  }

  // ---------------------------------------------------------------- Image par image

  private redimensionner() {
    const { clientWidth, clientHeight } = this.options.conteneur;
    this.largeur = Math.max(1, clientWidth);
    this.hauteur = Math.max(1, clientHeight);
    this.rendu.setSize(this.largeur, this.hauteur);
    this.camera.aspect = this.largeur / this.hauteur;
    this.camera.updateProjectionMatrix();
    this.relancer();
  }

  private relancer() {
    if (this.arreter.signal.aborted || this.image || !this.visible || document.hidden) return;
    this.dernier = performance.now();
    this.image = requestAnimationFrame(this.boucle);
  }

  private readonly boucle = (maintenant: number) => {
    this.image = 0;
    if (!this.visible || document.hidden) return;
    const ecoule = Math.min(100, Math.max(0, maintenant - this.dernier));
    this.dernier = maintenant;
    this.avancer(maintenant, ecoule);
    this.dessiner(ecoule);
    this.image = requestAnimationFrame(this.boucle);
  };

  private avancer(maintenant: number, ecoule: number) {
    const { voyage } = this;
    if (voyage) {
      const t = voyage.duree ? Math.min(1, Math.max(0, (maintenant - voyage.debut) / voyage.duree)) : 1;
      const vers = voyage.vers === "maintenant" ? Date.now() : voyage.vers;
      this.instant = voyage.de + (vers - voyage.de) * (voyage.vers === "maintenant" ? sortie(t) : doux(t));
      this.leve.value = Math.max(this.leve.value, Math.min(1, t * 3));
      this.direct = false;
      if (t === 1) {
        this.direct = voyage.vers === "maintenant";
        this.voyage = null;
      }
    } else if (this.direct) this.instant = Date.now();
    else this.instant += ecoule * this.vitesse;
    if (maintenant - this.dernierSignalement > 250) {
      this.dernierSignalement = maintenant;
      this.options.surTemps(this.instant, this.direct);
    }
  }

  private tracer(corps: Corps) {
    const { suivi } = corps;
    const points: THREE.Vector3[] = [];
    const nombre = suivi.fixe ? 160 : 120;
    for (let i = 0; i < nombre; i++) {
      const p = positionEspace(suivi, new Date(this.instant + (i / nombre) * suivi.periode));
      if (!p) return;
      points.push(versScene(p));
    }
    corps.trace.geometry.dispose();
    corps.trace.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 240, suivi.fixe ? 0.012 : 0.0038, 5, true);
    corps.traceLe = this.instant;
  }

  private dessiner(ecoule: number) {
    const date = new Date(this.instant);
    if (!this.options.reduireAnimations) this.temps.value += ecoule / 1000;
    const rotation = -angleTerre(date);
    this.espace.rotation.y = rotation;
    const soleil = versScene(directionSoleil(date)).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, rotation);
    this.soleil.value.copy(soleil);
    this.lumiere.position.copy(soleil).multiplyScalar(10);
    this.astre.position.copy(soleil).multiplyScalar(80);

    const parPixel = (2 * Math.tan((FOV * RAD) / 2)) / this.hauteur;
    const petit = this.options.telephone ? 0.8 : 1;
    for (const corps of this.corps) {
      const lue = positionEspace(corps.suivi, date);
      if (!lue) continue;
      versScene(lue, corps.position).applyAxisAngle(THREE.Object3D.DEFAULT_UP, rotation);
      const { periode } = corps.suivi;
      if (!(Math.abs(this.instant - corps.traceLe) < periode * 6)) this.tracer(corps);
      const choisi = corps.suivi.norad === this.choisi;
      const efface = this.choisi !== null && !choisi;
      const uniformes = corps.trace.material.uniforms;
      uniformes.tete.value = (((this.instant - corps.traceLe) / periode) % 1 + 1) % 1;
      uniformes.force.value = corps.eteint && !choisi ? 0.35 : efface ? 0.3 : choisi ? 1.15 : 1;
      uniformes.fond.value = choisi ? 0.34 : 0.16;

      // Toujours visibles : leur taille se règle en pixels, pas en kilomètres.
      const eloignement = corps.position.distanceTo(this.camera.position);
      const taille = (choisi ? 58 : corps.eteint ? 20 : 30) * petit * parPixel * eloignement;
      corps.modele.scale.setScalar(taille);
      corps.modele.position.copy(corps.position);
      const haut = corps.position.clone().normalize();
      const suivante = positionEspace(corps.suivi, new Date(this.instant + 1000));
      if (suivante) {
        const avance = versScene(suivante).applyAxisAngle(THREE.Object3D.DEFAULT_UP, rotation).sub(corps.position).normalize();
        const travers = new THREE.Vector3().crossVectors(haut, avance).normalize();
        corps.modele.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(travers, haut, new THREE.Vector3().crossVectors(travers, haut)));
      }
      corps.halo.position.copy(corps.position);
      corps.halo.scale.setScalar(taille * (choisi ? 1.7 : 1.5));
      corps.halo.material.opacity = corps.eteint ? 0.22 : efface ? 0.35 : 0.7;
    }

    this.viser(ecoule);
    this.eclairer();
    if (this.repere.visible) {
      const t = (this.temps.value * 0.7) % 1;
      const anneau = this.repere.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
      anneau.scale.setScalar(0.012 + 0.05 * sortie(t));
      anneau.material.opacity = 1 - t;
    }
    this.rendu.render(this.scene, this.camera);
    this.placerEtiquettes();
  }

  private viser(ecoule: number) {
    const corps = this.corps.find((c) => c.suivi.norad === this.choisi);
    if (this.accompagne && corps) {
      const [lon, lat] = versLieu(corps.position);
      this.voulue = corps.suivi.fixe
        ? { lon: lon + 62, lat: 24, distance: 13.5, cible: corps.position.clone().multiplyScalar(0.42) }
        : { lon: lon + (this.options.telephone ? 5 : 16), lat: THREE.MathUtils.clamp(lat - 24, -75, 75), distance: 2.75, cible: corps.position.clone().multiplyScalar(0.3) };
    }
    const part = this.options.reduireAnimations ? 1 : 1 - Math.exp(-ecoule / (this.geste ? 60 : 420));
    const { vue, voulue } = this;
    // Par le plus court chemin autour du globe.
    vue.lon += ((((voulue.lon - vue.lon) % 360) + 540) % 360 - 180) * part;
    vue.lat += (voulue.lat - vue.lat) * part;
    vue.distance *= (voulue.distance / vue.distance) ** part;
    vue.cible.lerp(voulue.cible, part);
    // Écran étroit : on recule pour que la Terre tienne en largeur.
    const recul = Math.max(1, 1.02 / this.camera.aspect);
    this.camera.position.copy(duLieu(vue.lon, vue.lat, vue.distance * recul)).add(vue.cible);
    this.camera.lookAt(vue.cible);
    this.camera.updateMatrixWorld();
  }

  /** Zone d'où le satellite choisi est dans le ciel ; pour un satellite de télécoms, le signal vers l'Algérie. */
  private eclairer() {
    const corps = this.corps.find((c) => c.suivi.norad === this.choisi);
    this.faisceau.visible = this.cercle.visible = Boolean(corps && !corps.suivi.fixe && !corps.eteint);
    this.signal.visible = Boolean(corps?.suivi.fixe && !corps.eteint);
    if (!corps) return;
    const couleur = new THREE.Color(corps.couleur);
    if (this.signal.visible) {
      const arrivee = duLieu(3, 30);
      const positions = this.signal.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < positions.count; i++) {
        const t = (i / positions.count + this.temps.value * 0.12) % 1;
        positions.setXYZ(i, ...(corps.position.clone().lerp(arrivee, t).toArray() as [number, number, number]));
      }
      positions.needsUpdate = true;
      (this.signal.material as THREE.PointsMaterial).color.copy(couleur);
      return;
    }
    const rayon = corps.position.length();
    // Au moins 10° au-dessus de l'horizon.
    const angle = Math.acos(Math.min(1, Math.cos(10 * RAD) / rayon)) - 10 * RAD;
    const haut = corps.position.clone().normalize();
    const bas = Math.cos(angle);
    const tourne = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, haut);
    this.faisceau.quaternion.copy(tourne);
    this.faisceau.scale.set(Math.sin(angle), rayon - bas, Math.sin(angle));
    this.faisceau.position.copy(haut).multiplyScalar((rayon + bas) / 2);
    this.faisceau.material.uniforms.couleur.value.copy(couleur);
    this.cercle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), haut);
    this.cercle.scale.setScalar(Math.sin(angle) * 1.003);
    this.cercle.position.copy(haut).multiplyScalar(bas * 1.003);
    this.cercle.material.color.copy(couleur);
  }

  /** Vrai si la Terre est entre la caméra et ce point. */
  private cachee(point: THREE.Vector3): boolean {
    const versPoint = point.clone().sub(this.camera.position);
    const longueur = versPoint.length();
    versPoint.divideScalar(longueur);
    const milieu = -this.camera.position.dot(versPoint);
    return milieu > 0 && milieu < longueur && this.camera.position.lengthSq() - milieu * milieu < 0.99;
  }

  private placerEtiquettes() {
    const posees: { x: number; y: number }[] = [];
    // Le satellite choisi garde toujours son nom ; un nom qui en couvrirait un autre s'efface.
    for (const corps of [...this.corps].sort((a, b) => Number(b.suivi.norad === this.choisi) - Number(a.suivi.norad === this.choisi) || Number(a.eteint) - Number(b.eteint))) {
      const p = corps.position.clone().project(this.camera);
      const x = ((p.x + 1) / 2) * this.largeur;
      const y = ((1 - p.y) / 2) * this.hauteur;
      const libre = !posees.some((q) => Math.abs(q.x - x) < 92 && Math.abs(q.y - y) < 26);
      const montree = p.z < 1 && !this.cachee(corps.position) && x > 8 && x < this.largeur - 8 && y > 8 && y < this.hauteur - 8 && libre;
      const { style } = corps.etiquette;
      style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      style.opacity = montree ? "1" : "0";
      style.pointerEvents = montree ? "auto" : "none";
      if (montree) posees.push({ x, y });
    }
  }
}

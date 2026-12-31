/**
 * Sol des villes en 3D, mode « Réaliste » : la teinte vient d'une image Sentinel-2 (10 m par pixel, donc floue de près),
 * les rues, les parcs et la mer des tracés d'OpenStreetMap, dessinés ici à la taille voulue : ils restent nets partout.
 * Les tuiles sont dans le modèle 3D lui-même (`sol.json`, `sol_<z>_<x>_<y>.webp` et `.json`), écrites par
 * `scripts/batiments-3d/sol.py` de l'API.
 */
export interface DescriptionSol {
  version: number;
  /** Unités par côté de tuile. */
  grille: number;
  /** Pixels ajoutés autour de chaque image, pour des joints invisibles. */
  bord_image: number;
  /** Zoom de la vue d'ensemble et zoom du détail. */
  large: number;
  fin: number;
  /** Tuiles de la vue d'ensemble : x0, y0, x1, y1 (compris). */
  cadre: [number, number, number, number];
  /** Tuiles du zoom fin qui existent, « x_y ». */
  fines: string[];
  surfaces: string[];
  lignes: string[];
  annee_images: number;
}

/** Tracés d'une tuile : premier point, puis écarts d'un point au suivant. */
export interface TracesSol {
  /** Surfaces : genre, contour, trous. */
  s: [number, ...number[][]][];
  /** Lignes : genre, points. */
  l: [number, number[]][];
  /** Arbres isolés. */
  a?: number[];
}

/** Couleur (sur la teinte satellite) et opacité de chaque surface, dans l'ordre du dessin. */
export const STYLES_SURFACES: Record<string, [couleur: string, opacite: number]> = {
  parc: ["#7f9659", 0.7],
  bois: ["#5d7544", 0.7],
  sable: ["#e6d6b0", 0.8],
  place: ["#d3c8b6", 0.85],
  terrain: ["#6d9a63", 0.85],
  eau: ["#2b6077", 1],
};

/** Largeur en mètres : l'emprise habituelle de chaque voie, OpenStreetMap ne donnant presque jamais la vraie. */
export const STYLES_LIGNES: Record<string, { largeur: number; couleur: string; trottoir?: boolean; axe?: boolean }> = {
  escalier: { largeur: 2.5, couleur: "#c9beab" },
  pieton: { largeur: 2.6, couleur: "#d0c5b2" },
  rail: { largeur: 3, couleur: "#786a5c" },
  service: { largeur: 4, couleur: "#6b6965" },
  rue: { largeur: 5.5, couleur: "#626160", trottoir: true },
  tertiaire: { largeur: 8, couleur: "#5e5e5e", trottoir: true, axe: true },
  secondaire: { largeur: 9, couleur: "#5b5b5c", trottoir: true, axe: true },
  principale: { largeur: 11, couleur: "#58585a", trottoir: true, axe: true },
  nationale: { largeur: 13, couleur: "#565658", trottoir: true, axe: true },
  autoroute: { largeur: 14, couleur: "#565658", trottoir: true, axe: true },
};
const TROTTOIR = { debord: 3, couleur: "#bfb5a5" };
const AXE = { largeur: 0.25, couleur: "#e6e3da" };
/** Terre claire mêlée à l'image satellite : le flou se voit moins, la teinte du quartier reste. */
const TERRE = { couleur: "#d3c7b4", opacite: 0.42 };
const ARBRE = { rayon: 2.6, couleur: "#5f7a42" };

const EQUATEUR_M = 40_075_016.686;

/** Morceau d'une tuile du modèle à agrandir pour dessiner une tuile demandée par la carte. */
export interface Morceau {
  cle: string;
  /** Côté de la tuile demandée, en part de la tuile du modèle (1, 1/2, 1/4…), et son coin. */
  part: number;
  x: number;
  y: number;
}

/** Du plus détaillé au plus large ; `null` hors du modèle. */
export function morceauDuSol(sol: DescriptionSol, x: number, y: number, niveau: number): Morceau | null {
  for (const z of [sol.fin, sol.large]) {
    if (niveau < z) continue;
    const part = 2 ** (z - niveau);
    const mere = { x: Math.floor(x * part), y: Math.floor(y * part) };
    const [x0, y0, x1, y1] = sol.cadre;
    const existe = z === sol.fin ? sol.fines.includes(`${mere.x}_${mere.y}`) : mere.x >= x0 && mere.x <= x1 && mere.y >= y0 && mere.y <= y1;
    if (existe) return { cle: `sol_${z}_${mere.x}_${mere.y}`, part, x: x * part - mere.x, y: y * part - mere.y };
  }
  return null;
}

/** Fichiers du sol autour d'un point, du plus proche au plus lointain : à demander d'avance, en parallèle. */
export function solAutour(sol: DescriptionSol, lon: number, lat: number, rayon = 1): string[] {
  const n = 2 ** sol.fin;
  const phi = (lat * Math.PI) / 180;
  const x = Math.floor(((lon + 180) / 360) * n);
  const y = Math.floor(((1 - Math.asinh(Math.tan(phi)) / Math.PI) / 2) * n);
  const voisins: { cle: string; ecart: number }[] = [];
  for (let dx = -rayon; dx <= rayon; dx++)
    for (let dy = -rayon; dy <= rayon; dy++) {
      const morceau = morceauDuSol(sol, x + dx, y + dy, sol.fin);
      if (morceau) voisins.push({ cle: morceau.cle, ecart: Math.hypot(dx, dy) });
    }
  return [...new Set(voisins.sort((a, b) => a.ecart - b.ecart).map(({ cle }) => cle))];
}

/** Mètres au sol sur le côté d'une tuile Web Mercator, à sa latitude. */
export function coteTuile(y: number, niveau: number): number {
  const latitude = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 0.5)) / 2 ** niveau)));
  return (EQUATEUR_M * Math.cos(latitude)) / 2 ** niveau;
}

type Contexte = CanvasRenderingContext2D;

function suivre(ctx: Contexte, points: number[]): void {
  let x = 0;
  let y = 0;
  for (let i = 0; i < points.length; i += 2) {
    x += points[i];
    y += points[i + 1];
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/**
 * Dessine une tuile de `cote` pixels. `metres` : côté de cette tuile au sol, dont dépend la largeur des rues.
 */
export function dessinerSol(ctx: Contexte, cote: number, metres: number, sol: DescriptionSol, morceau: Morceau, image: CanvasImageSource & { width: number }, traces: TracesSol): void {
  const utile = image.width - 2 * sol.bord_image;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // L'image entière, agrandie et décalée : le lissage voit les pixels voisins, donc aucune couture entre deux tuiles.
  const pixel = cote / (utile * morceau.part);
  const taille = image.width * pixel;
  ctx.drawImage(image, -morceau.x * utile * pixel - sol.bord_image * pixel, -morceau.y * utile * pixel - sol.bord_image * pixel, taille, taille);
  ctx.globalAlpha = TERRE.opacite;
  ctx.fillStyle = TERRE.couleur;
  ctx.fillRect(0, 0, cote, cote);

  // Repère des tracés : unités de la tuile du modèle.
  const unite = cote / (sol.grille * morceau.part);
  const enUnites = (m: number) => (m * sol.grille * morceau.part) / metres;
  /** Une rue reste visible de loin : jamais moins d'un trait fin. */
  const trait = (m: number) => Math.max(enUnites(m), 0.6 / unite);
  ctx.setTransform(unite, 0, 0, unite, -morceau.x * sol.grille * unite, -morceau.y * sol.grille * unite);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const [nom, [couleur, opacite]] of Object.entries(STYLES_SURFACES)) {
    ctx.beginPath();
    for (const [genre, ...anneaux] of traces.s) {
      if (sol.surfaces[genre] !== nom) continue;
      for (const anneau of anneaux) {
        suivre(ctx, anneau);
        ctx.closePath();
      }
    }
    ctx.globalAlpha = opacite;
    ctx.fillStyle = couleur;
    // Contour et trous tournent en sens opposés (robot) : deux parcs qui se recouvrent ne se creusent pas.
    ctx.fill("nonzero");
  }
  ctx.globalAlpha = 1;

  const tracer = (nom: string, largeur: number, couleur: string) => {
    ctx.beginPath();
    for (const [genre, points] of traces.l) if (sol.lignes[genre] === nom) suivre(ctx, points);
    ctx.lineWidth = largeur;
    ctx.strokeStyle = couleur;
    ctx.stroke();
  };
  const styles = Object.entries(STYLES_LIGNES);
  const pixelsParMetre = cote / metres;
  // D'abord tous les trottoirs, puis les chaussées : les carrefours restent ouverts.
  if (TROTTOIR.debord * pixelsParMetre > 0.7) {
    for (const [nom, style] of styles) if (style.trottoir) tracer(nom, enUnites(style.largeur + TROTTOIR.debord), TROTTOIR.couleur);
  }
  for (const [nom, style] of styles) tracer(nom, trait(style.largeur), style.couleur);
  if (AXE.largeur * pixelsParMetre > 0.25) {
    for (const [nom, style] of styles) if (style.axe) tracer(nom, enUnites(AXE.largeur), AXE.couleur);
  }
  if (traces.a && ARBRE.rayon * pixelsParMetre > 0.8) {
    ctx.beginPath();
    const rayon = enUnites(ARBRE.rayon);
    for (let i = 0; i < traces.a.length; i += 2) {
      ctx.moveTo(traces.a[i] + rayon, traces.a[i + 1]);
      ctx.arc(traces.a[i], traces.a[i + 1], rayon, 0, 2 * Math.PI);
    }
    ctx.fillStyle = ARBRE.couleur;
    ctx.fill();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

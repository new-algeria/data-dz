// Kit média (page /brand) : logos, couleurs, mascotte et images de partage de data-dz, pour la presse et
// les partenaires. Les fichiers sont dans public/media-kit/ (pas public/brand/, qui masquerait la page), préparés par `python3 scripts/kit-media.py` :
// logo horizontal recomposé comme l'en-tête du site (emblème + « data-dz » en Inter Bold), autres fichiers copiés du site.
// Un test vérifie que chaque fichier existe.

/** Dossier public du kit et archive qui le contient en entier. */
export const DOSSIER_MARQUE = "/media-kit";
export const ARCHIVE_MARQUE = "data-dz-kit-media.zip";

/** Fond sur lequel un fichier s'affiche dans la page. */
export type FondMarque = "clair" | "sombre" | "damier" | "photo";

export interface FichierMarque {
  /** Clé des textes `marque.fichiers.<id>` (nom et usage). */
  id: string;
  fichier: string;
  largeur: number;
  hauteur: number;
  fond: FondMarque;
}

/** Logos, du plus utile au plus particulier. */
export const LOGOS: FichierMarque[] = [
  { id: "logo", fichier: "data-dz-logo.png", largeur: 1586, hauteur: 576, fond: "clair" },
  { id: "logoClair", fichier: "data-dz-logo-clair.png", largeur: 1586, hauteur: 576, fond: "sombre" },
  { id: "embleme", fichier: "data-dz-embleme.png", largeur: 512, hauteur: 512, fond: "damier" },
  { id: "emblemeFondBlanc", fichier: "data-dz-embleme-fond-blanc.png", largeur: 512, hauteur: 512, fond: "clair" },
  { id: "api", fichier: "data-dz-api.png", largeur: 256, hauteur: 256, fond: "damier" },
  { id: "djazai", fichier: "data-dz-djazai.png", largeur: 256, hauteur: 256, fond: "damier" },
];

/** Le fennec, mascotte de New Algeria et de data-dz. */
export const MASCOTTE: FichierMarque[] = [
  { id: "fennec", fichier: "fennec.png", largeur: 261, hauteur: 360, fond: "damier" },
  { id: "fennecCodeur", fichier: "fennec-codeur.png", largeur: 544, hauteur: 520, fond: "damier" },
  { id: "fennecDiplome", fichier: "fennec-diplome.png", largeur: 289, hauteur: 320, fond: "damier" },
];

/** Images d'aperçu des réseaux sociaux (1200 × 630). */
export const APERCUS: FichierMarque[] = [
  { id: "apercuSite", fichier: "apercu-data-dz.jpg", largeur: 1200, hauteur: 630, fond: "photo" },
  { id: "apercuApi", fichier: "apercu-api.jpg", largeur: 1200, hauteur: 630, fond: "photo" },
  { id: "apercuDjazai", fichier: "apercu-djazai.jpg", largeur: 1200, hauteur: 630, fond: "photo" },
  { id: "apercuBalade", fichier: "apercu-balade.jpg", largeur: 1200, hauteur: 630, fond: "photo" },
];

/** Stories, post et sticker prêts à publier (sources dans scripts/kit-media/). */
export const RESEAUX: FichierMarque[] = [
  { id: "storyPharmacies", fichier: "story-pharmacies.jpg", largeur: 1080, hauteur: 1920, fond: "clair" },
  { id: "storyEtudes", fichier: "story-etudes.jpg", largeur: 1080, hauteur: 1920, fond: "clair" },
  { id: "storyArabe", fichier: "story-arabe.jpg", largeur: 1080, hauteur: 1920, fond: "clair" },
  { id: "post", fichier: "post-data-dz.jpg", largeur: 1080, hauteur: 1350, fond: "clair" },
  { id: "sticker", fichier: "sticker-data-dz.png", largeur: 842, hauteur: 877, fond: "damier" },
];

export const FICHIERS_MARQUE: FichierMarque[] = [...LOGOS, ...RESEAUX, ...MASCOTTE, ...APERCUS];

export interface VideoMarque {
  /** Clé des textes `marque.fichiers.<id>` (nom et usage). */
  id: string;
  /** VP9 avec transparence : web et réseaux (dans le zip du kit). */
  webm: string;
  /** ProRes 4444 avec transparence : logiciels de montage (hors du zip, trop lourd). */
  mov: string;
  /** Image fixe montrée avant la lecture, ou à la place de la vidéo. */
  affiche: string;
  largeur: number;
  hauteur: number;
  fond: FondMarque;
}

/** Logo animé (3,5 s, fond transparent) : l'emblème apparaît en tournant, glisse à sa place, puis le nom monte lettre par lettre. */
export const VIDEOS: VideoMarque[] = [
  { id: "logoAnime", webm: "data-dz-logo-anime.webm", mov: "data-dz-logo-anime.mov", affiche: "data-dz-logo.png", largeur: 1586, hauteur: 576, fond: "clair" },
  { id: "logoAnimeClair", webm: "data-dz-logo-clair-anime.webm", mov: "data-dz-logo-clair-anime.mov", affiche: "data-dz-logo-clair.png", largeur: 1586, hauteur: 576, fond: "sombre" },
];

/**
 * Le navigateur affiche-t-il la transparence d'une vidéo WebM ? Non pour WebKit (Safari, et tous les navigateurs
 * sur iPhone et iPad) : la page montre alors l'image fixe à la place, le téléchargement reste le même.
 */
export const videoTransparenteLisible = (agent: string) => !(/AppleWebKit/.test(agent) && !/Chrome\/|Chromium\//.test(agent));

export interface CouleurMarque {
  /** Clé des textes `marque.couleurs.<id>`. */
  id: string;
  hex: string;
}

/** Couleurs du logo (celles du nom dans l'en-tête, `Navbar.tsx`), du site (`VERT_DATA_DZ`, `SECTIONS_COLOREES`) et du drapeau. */
export const COULEURS: CouleurMarque[] = [
  { id: "encreLogo", hex: "#111827" },
  { id: "vertDz", hex: "#059669" },
  { id: "vertDzSombre", hex: "#34D399" },
  { id: "vertSite", hex: "#10B981" },
  { id: "violetApi", hex: "#8B5CF6" },
  { id: "bleuDjazai", hex: "#2F80ED" },
  { id: "vertDrapeau", hex: "#006233" },
  { id: "rougeDrapeau", hex: "#D21034" },
];

/** Adresse publique d'un fichier du kit. */
export const urlMarque = (fichier: string) => `${DOSSIER_MARQUE}/${fichier}`;

/** Format affiché à côté du bouton (« PNG », « JPG »). */
export const formatFichier = (fichier: string) => (fichier.split(".").pop() ?? "").toUpperCase();

const canal = (valeur: number) => {
  const c = valeur / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Luminance relative (WCAG) d'une couleur « #RRGGBB ». */
export function luminance(hex: string): number {
  const valeur = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!valeur) throw new Error(`Couleur invalide : ${hex}`);
  const n = parseInt(valeur[1], 16);
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}

/** Rapport de contraste WCAG entre deux couleurs (1 à 21). */
export function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}

/** Encre la plus lisible sur une pastille de couleur : blanc ou presque noir. */
export const encreSur = (hex: string): "#FFFFFF" | "#111827" =>
  contraste(hex, "#FFFFFF") >= contraste(hex, "#111827") ? "#FFFFFF" : "#111827";

/** Couleurs à copier d'un bloc, une par ligne (« Vert data-dz : #15684A »). */
export const listeCouleurs = (nom: (id: string) => string) => COULEURS.map((c) => `${nom(c.id)} : ${c.hex}`).join("\n");

import { lirePhotosCommons, photoSimple, type PhotoWilaya } from "./photos-wilayas";

/**
 * Photo d'un objet d'une donnée (gare, stade, mosquée…) : lue sur Wikidata (propriété P18) à partir de la colonne
 * `wikidata`, ou directement dans Wikimedia Commons (`wikimedia_commons` = « File:… », ou colonne `image` qui pointe
 * vers Commons). Tout est demandé par le navigateur (`origin=*`, sans clé), auteur et licence affichés.
 *
 * Seules les colonnes exactes comptent : `brand:wikidata`, `operator:wikidata`… désignent la marque ou l'exploitant
 * (logos). Une même valeur répétée sur plusieurs objets est une erreur de saisie (ex. tous les commissariats liés
 * à « Sûreté nationale ») : elle est ignorée.
 */

export type PhotoObjet = PhotoWilaya;

export interface ReferenceImage {
  /** Identifiant Wikidata (Q123). */
  wikidata?: string;
  /** Nom du fichier Commons, sans le préfixe « File: ». */
  fichier?: string;
}

const WIKIDATA = "https://www.wikidata.org";
const COMMONS = "https://commons.wikimedia.org";
export const LARGEUR_POPUP = 480;
export const LARGEUR_MINIATURE = 240;
/** Une valeur présente sur autant d'objets (ou plus) n'est pas propre à un objet. */
export const SEUIL_REPETITION = 3;

const MOTIF_QID = /^Q[1-9]\d{0,9}$/;
const MOTIF_FICHIER = /\.(jpe?g|png|webp|gif|tiff?)$/i;
/** Fichier Commons cité directement : aussi les SVG (drapeaux des pays, rendus en PNG par les vignettes de Commons). */
const MOTIF_FICHIER_DIRECT = /\.(jpe?g|png|webp|gif|tiff?|svg)$/i;

export const COLONNES_IMAGES = ["wikidata", "wikimedia_commons", "image"] as const;

const texte = (valeur: unknown): string | null => (typeof valeur === "string" && valeur.trim() ? valeur.trim() : null);

/** Identifiant Wikidata valide (une seule valeur : « Q1;Q2 » est ambigu). */
export function qidValide(valeur: unknown): string | null {
  const v = texte(valeur);
  return v && MOTIF_QID.test(v) ? v : null;
}

/** Nom d'un fichier Commons tiré de « File:X », d'une page Commons ou d'une URL upload.wikimedia.org. Jamais une catégorie. */
export function fichierCommons(valeur: unknown): string | null {
  const v = texte(valeur);
  if (!v) return null;
  let nom: string | null = null;
  const prefixe = /^(?:File|Fichier|Image):(.+)$/i.exec(v);
  if (prefixe) nom = prefixe[1];
  else {
    try {
      const url = new URL(v);
      if (url.hostname === "commons.wikimedia.org") {
        const page = /\/wiki\/(?:File|Fichier):(.+)$/i.exec(url.pathname);
        if (page) nom = decodeURIComponent(page[1]);
      } else if (url.hostname === "upload.wikimedia.org" && url.pathname.includes("/commons/")) {
        // …/commons/a/ab/Nom.jpg ou …/commons/thumb/a/ab/Nom.jpg/320px-Nom.jpg
        const morceaux = url.pathname.split("/");
        const indice = morceaux.indexOf("thumb") >= 0 ? morceaux.indexOf("thumb") + 3 : morceaux.indexOf("commons") + 3;
        nom = morceaux[indice] ? decodeURIComponent(morceaux[indice]) : null;
      }
    } catch {
      return null;
    }
  }
  nom = nom?.replace(/_/g, " ").trim() ?? null;
  return nom && MOTIF_FICHIER_DIRECT.test(nom) && !nom.includes("|") ? nom : null;
}

/** Sous-objets où certaines sources rangent leurs identifiants (GeoAlgeria : `refs: { osm, wikidata }`). */
const SOUS_OBJETS = ["refs"] as const;

/** Objet lu tel quel, ou depuis le texte JSON qu'en fait MapLibre dans les propriétés d'une entité. */
function sousObjet(valeur: unknown): Record<string, unknown> | null {
  if (valeur && typeof valeur === "object" && !Array.isArray(valeur)) return valeur as Record<string, unknown>;
  if (typeof valeur === "string" && valeur.startsWith("{")) {
    try {
      const objet: unknown = JSON.parse(valeur);
      return objet && typeof objet === "object" && !Array.isArray(objet) ? (objet as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
  return null;
}

/** Valeur d'une colonne d'image : à la racine de l'objet, sinon dans `refs`. */
export function champImage(proprietes: Record<string, unknown> | null | undefined, cle: (typeof COLONNES_IMAGES)[number]): string | null {
  if (!proprietes) return null;
  const direct = texte(proprietes[cle]);
  if (direct) return direct;
  for (const nom of SOUS_OBJETS) {
    const v = texte(sousObjet(proprietes[nom])?.[cle]);
    if (v) return v;
  }
  return null;
}

const nomObjet = (ligne: Record<string, unknown>) => texte(ligne.nom_affiche) ?? texte(ligne.nom) ?? texte(ligne.name_fr) ?? texte(ligne.name);

/**
 * Valeurs (wikidata, fichier) portées par au moins `seuil` objets différents : à ignorer. Deux lignes du même nom
 * (point + bâtiment, site sur plusieurs lieux) sont un seul objet.
 */
export function valeursRepetees(lignes: Record<string, unknown>[], seuil = SEUIL_REPETITION): Set<string> {
  const objets = new Map<string, Set<string>>();
  lignes.forEach((ligne, indice) => {
    if (!ligne) return;
    const objet = nomObjet(ligne) ?? `#${indice}`;
    for (const cle of COLONNES_IMAGES) {
      const v = champImage(ligne, cle);
      if (!v) continue;
      if (!objets.has(v)) objets.set(v, new Set());
      objets.get(v)!.add(objet);
    }
  });
  return new Set([...objets].filter(([, noms]) => noms.size >= seuil).map(([v]) => v));
}

/** Une donnée a-t-elle une colonne qui peut porter une photo (à la racine ou dans `refs`) ? */
export const aColonneImage = (lignes: Record<string, unknown>[]) => lignes.some((ligne) => COLONNES_IMAGES.some((cle) => champImage(ligne, cle) !== null));

/** Référence de la photo d'un objet : fichier Commons d'abord (direct), sinon Wikidata. */
export function referenceImage(proprietes: Record<string, unknown> | null | undefined, repetees: Set<string> = new Set()): ReferenceImage | null {
  if (!proprietes) return null;
  const garder = (cle: (typeof COLONNES_IMAGES)[number]) => {
    const v = champImage(proprietes, cle);
    return v && !repetees.has(v) ? v : null;
  };
  const fichier = fichierCommons(garder("wikimedia_commons")) ?? fichierCommons(garder("image"));
  if (fichier) return { fichier };
  const wikidata = qidValide(garder("wikidata"));
  return wikidata ? { wikidata } : null;
}

/** Image vectorielle (drapeau) : affichée entière, jamais rognée. */
export const estImageEntiere = (photo: { fichier: string }) => /\.svg$/i.test(photo.fichier);

export const cleReference = (reference: ReferenceImage) => (reference.fichier ? `F:${reference.fichier}` : `Q:${reference.wikidata}`);

interface ReponseEntites {
  entities?: Record<string, { claims?: Record<string, { mainsnak?: { datavalue?: { value?: unknown } }; rank?: string }[]> }>;
}

/** Fichier de la propriété P18 de chaque entité (rang « preferred » d'abord, jamais « deprecated »). */
export function lireP18(reponse: ReponseEntites): Map<string, string> {
  const resultat = new Map<string, string>();
  for (const [qid, entite] of Object.entries(reponse.entities ?? {})) {
    const declarations = (entite.claims?.P18 ?? []).filter((d) => d.rank !== "deprecated");
    const choisie = declarations.find((d) => d.rank === "preferred") ?? declarations[0];
    const valeur = choisie?.mainsnak?.datavalue?.value;
    if (typeof valeur === "string" && MOTIF_FICHIER.test(valeur)) resultat.set(qid, valeur);
  }
  return resultat;
}

const enLots = <T,>(liste: T[], taille: number) => Array.from({ length: Math.ceil(liste.length / taille) }, (_, i) => liste.slice(i * taille, i * taille + taille));

async function fichiersWikidata(qids: string[]): Promise<Map<string, string>> {
  const resultat = new Map<string, string>();
  for (const lot of enLots(qids, 50)) {
    const parametres = new URLSearchParams({ action: "wbgetentities", format: "json", origin: "*", props: "claims", ids: lot.join("|") });
    const reponse = await fetch(`${WIKIDATA}/w/api.php?${parametres}`);
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    lireP18((await reponse.json()) as ReponseEntites).forEach((fichier, qid) => resultat.set(qid, fichier));
  }
  return resultat;
}

async function photosCommons(fichiers: string[], largeur: number): Promise<Map<string, PhotoObjet>> {
  const resultat = new Map<string, PhotoObjet>();
  for (const lot of enLots(fichiers, 50)) {
    const parametres = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      origin: "*",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      iiurlwidth: String(largeur),
      iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl",
      titles: lot.map((fichier) => `File:${fichier}`).join("|"),
    });
    try {
      const reponse = await fetch(`${COMMONS}/w/api.php?${parametres}`);
      if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
      lirePhotosCommons(await reponse.json(), lot).forEach((photo) => resultat.set(photo.fichier, photo));
    } catch {
      // Commons injoignable (429…) : l'image et le lien vers sa page suffisent à l'attribution.
      lot.forEach((fichier) => resultat.set(fichier, { ...photoSimple(fichier), vignette: urlVignetteObjet(fichier, largeur) }));
    }
  }
  return resultat;
}

export const urlVignetteObjet = (fichier: string, largeur: number) =>
  `${COMMONS}/wiki/Special:FilePath/${encodeURIComponent(fichier.replace(/ /g, "_"))}?width=${largeur}`;

/** Photos de plusieurs objets (clé = `cleReference()`) ; un objet sans photo est absent du résultat. */
export async function chargerImagesObjets(references: ReferenceImage[], largeur = LARGEUR_POPUP): Promise<Map<string, PhotoObjet>> {
  const qids = [...new Set(references.flatMap((r) => (r.fichier || !r.wikidata ? [] : [r.wikidata])))];
  let parQid = new Map<string, string>();
  if (qids.length > 0) {
    try {
      parQid = await fichiersWikidata(qids);
    } catch {
      parQid = new Map(); // Wikidata injoignable : pas de photo, rien ne casse.
    }
  }
  const fichierDe = (r: ReferenceImage) => r.fichier ?? (r.wikidata ? parQid.get(r.wikidata) : undefined);
  const fichiers = [...new Set(references.map(fichierDe).filter((f): f is string => Boolean(f)))];
  const photos = fichiers.length > 0 ? await photosCommons(fichiers, largeur) : new Map<string, PhotoObjet>();
  const resultat = new Map<string, PhotoObjet>();
  for (const reference of references) {
    const fichier = fichierDe(reference);
    const photo = fichier ? photos.get(fichier) : undefined;
    if (photo) resultat.set(cleReference(reference), photo);
  }
  return resultat;
}

// Cache de la visite : un même objet cliqué deux fois ne refait aucune requête.
const cache = new Map<string, Promise<PhotoObjet | null>>();

/** Photo d'un seul objet (popup de la carte), gardée en mémoire pendant la visite. */
export function chargerImageObjet(reference: ReferenceImage, largeur = LARGEUR_POPUP): Promise<PhotoObjet | null> {
  const cle = `${largeur}|${cleReference(reference)}`;
  let promesse = cache.get(cle);
  if (!promesse) {
    promesse = chargerImagesObjets([reference], largeur).then((photos) => photos.get(cleReference(reference)) ?? null);
    cache.set(cle, promesse);
  }
  return promesse;
}


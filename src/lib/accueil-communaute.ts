import { ID_PAGE_PRETE } from "./page-prete";
import { supabase } from "./supabase";

/**
 * « Rejoins N membres. Tu viens de … ? » sous les boutons du hero (migration `20270104000074_accueil_communaute.sql`) :
 * photos de profil de membres tirées au hasard (sans nom ni lien), nombre de membres, logos de quelques écoles.
 * Sans la migration, rien ne s'affiche.
 */
/** École, entreprise ou organisme. */
export interface EcoleAccueil {
  sigle: string | null;
  nom: string;
  logo_url: string;
}

export interface CommunauteAccueil {
  nbMembres: number;
  /** `null` : pas encore connues (page préparée pendant la build, qui ne contient jamais de photo de membre). */
  visages: string[] | null;
  ecoles: EcoleAccueil[];
}

/** Au plus 5 photos et 5 écoles. */
export const MAX_VISAGES = 5;
export const MAX_ECOLES = 5;
/**
 * Entreprises et organismes qui tournent avec les écoles : liste écrite à la main, au choix du responsable. Elle
 * s'adresse au visiteur (« Tu viens de … ? ») et ne dit jamais que des membres en viennent, ni qu'ils sont partenaires.
 * Logos dans `public/`, retirés si une entreprise le demande.
 */
export const ORGANISMES_ACCUEIL: EcoleAccueil[] = [
  { sigle: null, nom: "Yassir", logo_url: "/organismes/yassir-lettres.webp" },
  { sigle: null, nom: "Djezzy", logo_url: "/organismes/djezzy.webp" },
  { sigle: null, nom: "Ooredoo", logo_url: "/organismes/ooredoo.webp" },
  { sigle: null, nom: "Algérie Télécom", logo_url: "/organismes/algerie-telecom.webp" },
  { sigle: null, nom: "Air Algérie", logo_url: "/organismes/air-algerie.webp" },
  { sigle: null, nom: "Sonatrach", logo_url: "/organismes/sonatrach.webp" },
  { sigle: "CRAAG", nom: "Centre de recherche en astronomie, astrophysique et géophysique", logo_url: "/organismes/craag.webp" },
  { sigle: null, nom: "Danone", logo_url: "/organismes/danone.webp" },
  { sigle: "ASAL", nom: "Agence spatiale algérienne", logo_url: "/sources/asal.webp" },
  { sigle: null, nom: "ZTE", logo_url: "/organismes/zte.webp" },
];
/** Cases de logos : les écoles d'abord, puis tout tourne. */
export const NB_CASES = 4;
/** Sous 3 photos, seuls les logos des écoles s'affichent. */
export const MIN_VISAGES = 3;

const estHttps = (valeur: unknown): valeur is string => typeof valeur === "string" && /^https:\/\/\S+$/.test(valeur);

/** Garde ce qui peut s'afficher sans risque : adresses https seulement, 5 au plus, nombre entier positif. */
export function nettoyerCommunaute(brut: unknown): CommunauteAccueil | null {
  if (!brut || typeof brut !== "object") return null;
  const objet = brut as Record<string, unknown>;
  const nbMembres = Number(objet.nb_membres);
  if (!Number.isFinite(nbMembres) || nbMembres <= 0) return null;
  const visages = (Array.isArray(objet.visages) ? objet.visages : []).filter(estHttps).slice(0, MAX_VISAGES);
  const ecoles = (Array.isArray(objet.ecoles) ? objet.ecoles : [])
    .filter((e): e is Record<string, unknown> => !!e && typeof e === "object")
    .filter((e) => estHttps(e.logo_url) && typeof e.nom === "string" && e.nom.trim() !== "")
    .slice(0, MAX_ECOLES)
    .map((e) => ({ sigle: typeof e.sigle === "string" && e.sigle.trim() ? e.sigle.trim() : null, nom: String(e.nom).trim(), logo_url: e.logo_url as string }));
  return { nbMembres: Math.floor(nbMembres), visages, ecoles };
}

/**
 * Photos à montrer : aucune sous `MIN_VISAGES` (une ou deux photos seules font vide). Pas encore connues : des ronds
 * neutres (`null`) gardent leur place.
 */
export const visagesAffiches = (communaute: CommunauteAccueil): (string | null)[] =>
  communaute.visages === null ? Array(MAX_VISAGES).fill(null) : communaute.visages.length >= MIN_VISAGES ? communaute.visages : [];

/** Ce que la page préparée peut contenir : le nombre de membres et les écoles, jamais les photos. */
export const sansPhotos = (communaute: CommunauteAccueil): CommunauteAccueil => ({ ...communaute, visages: null });

/** Relit la ligne écrite dans la page préparée : React l'affiche tout de suite, sans attendre la base. */
export function communautePreparee(): CommunauteAccueil | null {
  if (typeof document === "undefined") return null;
  const json = document.querySelector<HTMLElement>(`#${ID_PAGE_PRETE} [data-communaute]`)?.dataset.communaute;
  try {
    const communaute = json ? nettoyerCommunaute(JSON.parse(json)) : null;
    return communaute && sansPhotos(communaute);
  } catch {
    return null;
  }
}

/** Même forme que la réponse de la base, relue par `nettoyerCommunaute()`. */
export const communauteEnJson = ({ nbMembres, ecoles }: CommunauteAccueil) => JSON.stringify({ nb_membres: nbMembres, ecoles });

/** Ce que montrent les cases (positions dans la liste des logos) et le dernier logo entré. */
export interface Rotation {
  cases: number[];
  dernier: number;
  pas: number;
}

/** Au départ, une case par logo, dans l'ordre : les écoles. */
export const debutRotation = (nbLogos: number): Rotation => {
  const cases = Array.from({ length: Math.min(NB_CASES, nbLogos) }, (_, i) => i);
  return { cases, dernier: cases.length - 1, pas: 0 };
};

/**
 * Un pas : une seule case change, chacune son tour, pour le prochain logo qui n'est pas déjà à l'écran. `lisible`
 * écarte un logo qui n'a pas pu être chargé. Rien à faire tourner : la même rotation.
 */
export function rotationSuivante(rotation: Rotation, nbLogos: number, lisible: (rang: number) => boolean = () => true): Rotation {
  const { cases, dernier, pas } = rotation;
  for (let i = 1; i <= nbLogos; i++) {
    const rang = (dernier + i) % nbLogos;
    if (cases.includes(rang) || !lisible(rang)) continue;
    const suivantes = [...cases];
    suivantes[pas % cases.length] = rang;
    return { cases: suivantes, dernier: rang, pas: pas + 1 };
  }
  return rotation;
}

/** 610 → « 610 » ; 5 605 → « 5,6 k » (fr), « 5.6K » (en). */
export function nombreCompact(valeur: number, langue: string): string {
  const options: Intl.NumberFormatOptions = valeur >= 1000 ? { notation: "compact", maximumFractionDigits: 1 } : {};
  return new Intl.NumberFormat(langue, options).format(valeur);
}

/** Nom court de chaque école ou organisme (sigle, sinon nom), pour les lecteurs d'écran : « ENP, ESI ou USTHB ». */
export function listeEcoles(ecoles: EcoleAccueil[], langue: string): string {
  const noms = ecoles.map((e) => e.sigle ?? e.nom);
  if (noms.length === 0) return "";
  try {
    // Intl.ListFormat n'est pas dans la bibliothèque TypeScript du projet (ES2020).
    const ListFormat = (Intl as unknown as { ListFormat: new (l: string, o: object) => { format: (v: string[]) => string } }).ListFormat;
    return new ListFormat(langue, { type: "disjunction" }).format(noms);
  } catch {
    return noms.join(", ");
  }
}

const fonctionAbsente = (erreur: { code?: string } | null) =>
  erreur?.code === "PGRST202" || erreur?.code === "42883" || erreur?.code === "42P01" || erreur?.code === "PGRST205";

/** Lecture publique (visiteurs compris). `null` sans la migration ou sans membre. */
export async function chargerCommunauteAccueil(): Promise<CommunauteAccueil | null> {
  const { data, error } = await supabase.rpc("accueil_communaute");
  if (error) {
    if (fonctionAbsente(error)) return null;
    throw error;
  }
  return nettoyerCommunaute(data);
}

/**
 * Case « Apparaître sur l'accueil » de /profile : `true` sans ligne (cochée par défaut),
 * `null` sans la migration (la case est alors masquée).
 */
export async function chargerVisibiliteAccueil(utilisateurId: string): Promise<boolean | null> {
  const { data, error } = await supabase
    .from("membres_accueil")
    .select("masque_par_membre")
    .eq("utilisateur_id", utilisateurId)
    .maybeSingle();
  if (error) {
    if (fonctionAbsente(error)) return null;
    throw error;
  }
  return !(data?.masque_par_membre ?? false);
}

export async function enregistrerVisibiliteAccueil(visible: boolean): Promise<void> {
  const { error } = await supabase.rpc("mon_accueil_visible", { p_visible: visible });
  if (error) throw error;
}

/** Équipe : la photo du membre est-elle retirée de l'accueil ? `null` sans la migration. */
export async function chargerRetraitAccueil(utilisateurId: string): Promise<boolean | null> {
  const { data, error } = await supabase
    .from("membres_accueil")
    .select("masque_par_admin")
    .eq("utilisateur_id", utilisateurId)
    .maybeSingle();
  if (error) {
    if (fonctionAbsente(error)) return null;
    throw error;
  }
  return data?.masque_par_admin ?? false;
}

export async function retirerDeLAccueil(utilisateurId: string, retirer: boolean): Promise<void> {
  const { error } = await supabase.rpc("admin_accueil_membre", { p_utilisateur_id: utilisateurId, p_masquer: retirer });
  if (error) throw error;
}

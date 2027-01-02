import { supabase } from "./supabase";

/** Racine de l'API publique (api.data-dz.com). Tout le catalogue et tous les fichiers passent par elle. */
export const URL_API = (import.meta.env.VITE_URL_API ?? "https://api.data-dz.com").replace(/\/+$/, "");

/** Erreur renvoyée par l'API (corps RFC 9457 : `code`, `title`, `status`). */
export class ErreurApi extends Error {
  constructor(
    readonly statut: number,
    readonly code: string,
    message: string,
    /** Précisions de l'API (ex. `{ slug }` pour une source qui existe déjà). */
    readonly details?: unknown
  ) {
    super(message);
  }
}

/** Jeton de la session en cours ; supabase-js le renouvelle lui-même quand il a expiré. */
export async function jetonSession(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Session absente.");
  return data.session.access_token;
}

interface OptionsAppel extends RequestInit {
  /** Joint la session Supabase (routes /v1/admin). */
  authentifie?: boolean;
}

export async function appelerApi<T>(chemin: string, { authentifie, headers, ...init }: OptionsAppel = {}): Promise<T> {
  const entetes = new Headers(headers);
  entetes.set("Accept", "application/json");
  if (authentifie) {
    const { data } = await supabase.auth.getSession();
    if (data.session) entetes.set("Authorization", `Bearer ${data.session.access_token}`);
  }

  const reponse = await fetch(`${URL_API}${chemin}`, { ...init, headers: entetes });
  if (reponse.status === 204) return undefined as T;
  const corps = await reponse.json().catch(() => null);
  if (!reponse.ok) {
    throw new ErreurApi(reponse.status, corps?.code ?? "http_error", corps?.title ?? `HTTP ${reponse.status}`, corps?.details);
  }
  return corps as T;
}

/** Chemin d'une donnée dans l'API ; `apercu` : donnée non publiée, par la route de l'équipe (session obligatoire). */
export const cheminDonnee = (slug: string, apercu = false) => `/v1/${apercu ? "admin/" : ""}datasets/${encodeURIComponent(slug)}`;

/** URL d'une donnée dans l'API (affichée et copiée depuis la fiche). */
export const urlApiDonnee = (slug: string) => `${URL_API}/v1/datasets/${slug}`;

/**
 * Image d'aperçu d'une fiche (1200 × 630, générée par l'API). Les robots des réseaux sociaux ne lancent pas
 * le JavaScript : `vercel.json` leur sert `/v1/datasets/<slug>/share`, qui pointe vers la même image.
 */
export const urlApercu = (slug: string, langue: string, version?: string) =>
  `${urlApiDonnee(slug)}/preview.jpg?lng=${langue}&v=${encodeURIComponent(version ?? "")}`;

/** Vignette du visuel (720 × 300, fond transparent) pour le survol des cartes du catalogue ; `version` renouvelle le cache. */
export const urlVignette = (slug: string, version?: string) =>
  `${urlApiDonnee(slug)}/thumbnail.webp?v=${encodeURIComponent(version ?? "")}`;

/** Lien de téléchargement stable (l'API redirige vers un lien signé qui expire). */
export function urlTelechargement(slug: string, nom: string, format: string, inline = false): string {
  const params = new URLSearchParams({ format, file: nom });
  if (inline) params.set("inline", "1");
  return `${urlApiDonnee(slug)}/download?${params}`;
}

import { appelerApi, ErreurApi, URL_API } from "@/lib/api";
import { routes } from "@/lib/routes";
import { supabase } from "@/lib/supabase";
import { analyserRecherche } from "@/lib/moteur-recherche";

/**
 * Interrupteur pour refermer DjazAI : à `true`, la bulle et la page /djazai affichent « en cours d'amélioration »
 * (`EnTravauxDjazAI`) au lieu de la conversation, sans aucun appel à l'API, sauf pour l'équipe (permission
 * `djazai.illimite`, voir `useDjazaiFerme()`). Refermer aussi l'API : `DJAZAI_ACCES=equipe`.
 */
export const DJAZAI_EN_TRAVAUX: boolean = false;

export type RoleMessageDjazAI = "user" | "assistant";

export interface MessageDjazAI {
  role: RoleMessageDjazAI;
  content: string;
}

export interface SourceDjazAI {
  id: string;
  titre: string;
  url: string;
  image_url?: string | null;
  illustration_url?: string | null;
  formats?: string[];
  source_nom: string | null;
  source_url: string | null;
  mis_a_jour_le: string | null;
  version: string | null;
  licence_code: string | null;
  licence_url: string | null;
}

/** Donnée à montrer en image sous une réponse. */
export interface ImageDjazAI {
  id: string;
  titre: string;
  illustration_url: string | null;
}

export type ModeDjazAI = "directe" | "memoire" | "modele";

export interface QuotaDjazAI {
  is_admin: boolean;
  daily_limit: number | null;
  remaining: number | null;
  resets_at: string | null;
  /** Dépense du mois : renvoyée à l'équipe seulement. */
  budget?: { depense_usd: number; plafond_usd: number } | null;
}

/** Ce que l'API demande en retour pour partager une réponse : sa signature prouve qu'elle n'a pas été modifiée. */
export interface SignaturePartage {
  /** Question à afficher : depuis une fiche, l'API y ajoute le nom de la donnée. */
  question?: string;
  langue: "fr" | "en" | "ar";
  ia: boolean;
  signature: string;
}

export interface CorpsReponseDjazAI {
  answer_markdown: string;
  sources: SourceDjazAI[];
  images?: ImageDjazAI[];
  /** Code de la wilaya citée : la carte de la fiche s'ouvre dessus. */
  zone?: string | null;
  /** `null` : cette réponse ne se partage pas (aucune donnée citée, question avec un email ou un numéro…). */
  partage?: SignaturePartage | null;
}

export interface ReponseDjazAI extends CorpsReponseDjazAI {
  mode?: ModeDjazAI;
  /** Coût de la réponse, renvoyé à l'équipe seulement. */
  cout_usd?: number | null;
  /** `null` pour un visiteur. */
  quota: QuotaDjazAI | null;
}

export async function chargerQuotaDjazAI(): Promise<QuotaDjazAI> {
  return appelerApi<QuotaDjazAI>("/v1/assistant/quota", { authentifie: true });
}

export async function interrogerDjazAI(
  question: string,
  history: MessageDjazAI[],
  datasetSlugs: string[],
  /** Donnée affichée, quand la question est posée depuis sa fiche. */
  fiche?: string
): Promise<ReponseDjazAI> {
  return appelerApi<ReponseDjazAI>("/v1/assistant/query", {
    method: "POST",
    authentifie: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      history: history.slice(-8),
      dataset_slugs: [...new Set(datasetSlugs)].slice(-4),
      dataset: fiche,
    }),
  });
}

/** Visiteur dont la question demande l'IA : l'API ne répond sans compte qu'aux questions simples, calculées sans IA. */
export const demandeConnexion = (erreur: unknown, connecte: boolean) => !connecte && erreur instanceof ErreurApi && erreur.statut === 401;

/** Clé i18n du message à afficher pour une erreur de DjazAI (même texte dans la bulle et sur la page). */
export function cleErreurDjazAI(erreur: unknown): string {
  if (erreur instanceof ErreurApi) {
    if (erreur.code === "assistant_budget_reached") return "ia.budgetAtteint";
    if (erreur.code === "assistant_closed") return "ia.travaux.court";
    if (erreur.code === "assistant_unconfigured") return "ia.erreurConfiguration";
    if (erreur.code === "assistant_daily_limit") return "ia.quotaAtteint";
    if (erreur.code === "assistant_quota_unavailable") return "ia.quotaIndisponible";
    // `assistant_login_required` chez un membre : sa session a expiré, l'API l'a pris pour un visiteur.
    if (erreur.code === "authentication_required" || erreur.code === "assistant_login_required") return "ia.sessionExpiree";
    if (erreur.code === "assistant_capacity" || erreur.code === "rate_limited" || erreur.statut === 429 || erreur.statut === 503) {
      return "ia.erreurLimite";
    }
  }
  return "ia.erreurGenerique";
}

/** Quota après un refus « limite atteinte » de l'API (elle renvoie `remaining` et `resets_at` dans `details`). */
export function quotaApresLimite(courant: QuotaDjazAI | null, erreur: ErreurApi): QuotaDjazAI {
  const details = erreur.details as { remaining?: number; resets_at?: string } | undefined;
  return courant
    ? { ...courant, remaining: details?.remaining ?? 0, resets_at: details?.resets_at ?? courant.resets_at }
    : { is_admin: false, daily_limit: 5, remaining: 0, resets_at: details?.resets_at ?? null };
}

/** Il reste au moins une question aujourd'hui (toujours vrai pour un admin). */
export const peutPoser = (quota: QuotaDjazAI | null) => Boolean(quota && (quota.is_admin || (quota.remaining ?? 0) > 0));

/** Partie d'une réponse à garder dans un message (bulle et page). */
export const contenuReponse = (reponse: ReponseDjazAI, question: string) => ({
  contenu: reponse.answer_markdown,
  sources: reponse.sources,
  images: reponse.images ?? [],
  zone: reponse.zone ?? null,
  mode: reponse.mode,
  cout: reponse.cout_usd ?? null,
  partage: reponse.partage ? { question, ...reponse.partage } : null,
});

// ---------------------------------------------------------------- Réponse immédiate sous la recherche

const MOTS_CHIFFRE = /\b(combien|nombre|population|habitants?|plus|how many|number|most|ch7al|chhal)\b|كم|عدد|شحال|سكان|أكثر|اكثر/i;

/**
 * La recherche ressemble-t-elle à une question simple (« pharmacies oran », « population de Sétif ») ? Évite un appel
 * à chaque frappe : l'API reste seule juge de ce qu'elle sait calculer.
 */
export function peutEtreDirecte(terme: string): boolean {
  const propre = terme.replace(/\s+/g, " ").trim();
  if (propre.length < 6 || propre.length > 160 || !propre.includes(" ")) return false;
  if (/@|\d{6,}/.test(propre.replace(/[\s.-]/g, ""))) return false;
  const analyse = analyserRecherche(propre);
  return MOTS_CHIFFRE.test(propre) || (analyse.wilaya !== null && analyse.mots.length > 0);
}

/** Réponse calculée sans IA, ou `null` si l'API ne sait pas la calculer. */
export async function chargerReponseDirecte(terme: string, langue: string): Promise<CorpsReponseDjazAI | null> {
  const { reponse } = await appelerApi<{ reponse: CorpsReponseDjazAI | null }>(`/v1/assistant/direct?${new URLSearchParams({ q: terme, lng: langue })}`);
  return reponse;
}

/** Conversation de DjazAI avec une question qui part toute seule (état de navigation, jamais l'adresse). */
export const versDjazai = (question: string) => ({ to: `${routes.djazai}#chat`, state: { question } });

// ---------------------------------------------------------------- Partage

export interface APartager extends SignaturePartage {
  question: string;
  answer_markdown: string;
  slugs: string[];
  zone: string | null;
}

export interface ReponsePartagee extends CorpsReponseDjazAI {
  id: string;
  question: string;
  langue: "fr" | "en" | "ar";
  ia: boolean;
  cree_le: string;
}

/** Crée la page publique de la réponse (toujours la même pour la même réponse) et renvoie son identifiant. */
export async function creerPartage(reponse: APartager): Promise<string> {
  const { id } = await appelerApi<{ id: string }>("/v1/assistant/share", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(reponse),
  });
  return id;
}

export const chargerPartage = (id: string) => appelerApi<ReponsePartagee>(`/v1/assistant/shared/${encodeURIComponent(id)}`);

/** Équipe de modération : la page disparaît et son texte est effacé de la base. */
export async function retirerPartage(id: string): Promise<void> {
  const { error } = await supabase.rpc("retirer_partage_djazai", { p_id: id });
  if (error) throw error;
}

/** Image de la réponse : 1200 × 630 pour l'aperçu d'un lien, 1080 × 1350 (`post`) à publier soi-même. */
export const urlImagePartage = (id: string, format: "lien" | "post" = "lien") =>
  `${URL_API}/v1/assistant/shared/${encodeURIComponent(id)}/preview.png${format === "post" ? "?format=post" : ""}`;

/** Chemin d'une page du site écrite en adresse complète dans une réponse (`https://data-dz.com/datasets/…`), sinon `null`. */
export function cheminInterne(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const url = new URL(href);
    return /^(www\.)?data-dz\.com$/.test(url.hostname) ? `${url.pathname}${url.search}${url.hash}` : null;
  } catch {
    return null;
  }
}

/** « 0,0012 $ » : coût d'une réponse, montré à l'équipe. */
export const montantDollars = (montant: number, langue: string, decimales = 2) =>
  `${montant.toLocaleString(langue.startsWith("ar") ? "fr" : langue, { minimumFractionDigits: decimales, maximumFractionDigits: decimales })} $`;

/** Amène la dernière question en haut du fil : la réponse se lit depuis son début, pas depuis ses sources. */
export function defilerVersEchange(fil: HTMLElement | null) {
  const question = fil ? [...fil.querySelectorAll<HTMLElement>('[data-role="user"]')].at(-1) : null;
  if (!fil || !question) return;
  const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const top = fil.scrollTop + question.getBoundingClientRect().top - fil.getBoundingClientRect().top - 12;
  fil.scrollTo({ top, behavior: doux ? "smooth" : "auto" });
}

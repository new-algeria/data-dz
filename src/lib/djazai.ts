import { appelerApi, ErreurApi } from "@/lib/api";

/**
 * DjazAI fermé au public : la bulle et la page /djazai restent, mais affichent « en cours d'amélioration »
 * (`EnTravauxDjazAI`) au lieu de la conversation, sans aucun appel à l'API. L'équipe (permission `djazai.illimite`)
 * peut l'essayer : voir `useDjazaiFerme()`. Pour rouvrir à tous : `false` ici et `DJAZAI_ACCES=membres` sur l'API.
 */
export const DJAZAI_EN_TRAVAUX = true;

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

export interface ReponseDjazAI {
  answer_markdown: string;
  sources: SourceDjazAI[];
  images?: ImageDjazAI[];
  /** Code de la wilaya citée : la carte de la fiche s'ouvre dessus. */
  zone?: string | null;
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
  datasetSlugs: string[]
): Promise<ReponseDjazAI> {
  return appelerApi<ReponseDjazAI>("/v1/assistant/query", {
    method: "POST",
    authentifie: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question,
      history: history.slice(-8),
      dataset_slugs: [...new Set(datasetSlugs)].slice(-4),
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
export const contenuReponse = (reponse: ReponseDjazAI) => ({
  contenu: reponse.answer_markdown,
  sources: reponse.sources,
  images: reponse.images ?? [],
  zone: reponse.zone ?? null,
  mode: reponse.mode,
  cout: reponse.cout_usd ?? null,
});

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

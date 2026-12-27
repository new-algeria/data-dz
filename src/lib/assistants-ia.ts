/**
 * « Pose tes questions dans ton assistant IA » (page /api) : assistants qui acceptent l'adresse du connecteur data-dz
 * (`/mcp` de l'API). Menus et offres relevés sur leurs pages d'aide en décembre 2026 : à revérifier de temps en temps.
 */
import { URL_API } from "./api";

export const URL_CONNECTEUR = `${URL_API}/mcp`;

export interface AssistantIA {
  id: "claude" | "chatgpt" | "mistral" | "perplexity" | "grok" | "gemini" | "cursor";
  nom: string;
  /** Page où coller l'adresse ou, pour `installation`, lien qui ajoute le connecteur. */
  lien: string;
  /** Clé de `pageApi.assistants.offres` : avec quel compte ça marche. */
  offre: "toutes" | "mistral" | "chatgpt" | "payant" | "essayer" | "usa" | "editeur";
  installation?: true;
}

/** Lien d'installation de Cursor : la configuration du serveur, en base64. */
const lienCursor = `https://cursor.com/link/mcp/install?name=data-dz&config=${encodeURIComponent(btoa(JSON.stringify({ url: URL_CONNECTEUR })))}`;

export const ASSISTANTS_IA: AssistantIA[] = [
  { id: "claude", nom: "Claude", lien: "https://claude.ai/customize/connectors", offre: "toutes" },
  { id: "chatgpt", nom: "ChatGPT", lien: "https://chatgpt.com/plugins", offre: "chatgpt" },
  { id: "mistral", nom: "Mistral", lien: "https://chat.mistral.ai", offre: "mistral" },
  { id: "perplexity", nom: "Perplexity", lien: "https://www.perplexity.ai", offre: "payant" },
  { id: "grok", nom: "Grok", lien: "https://grok.com/connectors", offre: "essayer" },
  { id: "gemini", nom: "Gemini", lien: "https://gemini.google.com", offre: "usa" },
  { id: "cursor", nom: "Cursor", lien: lienCursor, offre: "editeur", installation: true },
];

export const NB_ETAPES = 3;
export const NB_QUESTIONS = 3;

// Chemins du site, en anglais. Les noms restent en français dans le code : on écrit routes.connexion,
// jamais "/login" en dur. Les anciennes URL françaises redirigent vers celles-ci (voir App.tsx).

export const routes = {
  accueil: "/",
  catalogue: "/#catalog",
  /** Fiche d'une donnée ; `zone` (code de wilaya) ouvre sa carte sur cette wilaya (`?zone=31`, voir ZoneCarte). */
  donnee: (slug: string, zone?: string | null) => `/datasets/${encodeURIComponent(slug)}${zone ? `?zone=${encodeURIComponent(zone)}` : ""}`,
  membre: (pseudo: string) => `/members/${encodeURIComponent(pseudo)}`,
  profil: "/profile",
  connexion: "/login",
  inscription: "/signup",
  motDePasseOublie: "/forgot-password",
  nouveauMotDePasse: "/reset-password",
  retourAuth: "/auth/callback",
  confidentialite: "/privacy",
  conditions: "/terms",
  proposer: "/submit",
  mesPropositions: "/my-submissions",
  maProposition: (id: string) => `/my-submissions/${id}`,
  moderation: "/moderation",
  moderationProposition: (id: string) => `/moderation/submissions/${id}`,
  moderationDatasets: "/moderation/datasets",
  favoris: "/favorites",
  adminMembres: "/admin/users",
  adminRoles: "/admin/roles",
  adminDonnees: "/admin/datasets",
  adminSynchros: "/admin/sync",
  adminAnalytics: "/admin/analytics",
  api: "/api",
  donneesIA: "/ai-datasets",
  thematiques: "/themes",
  djazai: "/djazai",
  wilayas: "/wilayas",
  /** Balade : galerie 3D des données. */
  balade: "/walk",
  /** Soutenir data-dz (dons sur Ko-fi). */
  soutien: "/support",
  /** Réutilisations : projets open source faits avec les données. */
  reutilisations: "/reuses",
  proposerReutilisation: "/reuses/submit",
  /** Formulaire avec une donnée déjà cochée (?dataset=<slug>). */
  proposerReutilisationAvec: (slug: string) => `/reuses/submit?dataset=${encodeURIComponent(slug)}`,
  modifierReutilisation: (id: string) => `/reuses/submit?edit=${encodeURIComponent(id)}`,
  mesReutilisations: "/my-reuses",
  moderationReutilisations: "/moderation/reuses",
  adminEtablissements: "/admin/schools",
  /** Écoles qui ont des projets publiés, puis la page d'une école (identifiant tiré du sigle, voir `identifiantsEcoles()`). */
  ecoles: "/schools",
  ecole: (identifiant: string) => `/schools/${encodeURIComponent(identifiant)}`,
  /** Formulaire avec l'établissement déjà choisi (?school=<id>). */
  proposerReutilisationEcole: (etablissementId: string) => `/reuses/submit?school=${encodeURIComponent(etablissementId)}`,
  /** Page d'une wilaya : identifiant « 16-alger » (voir `identifiantWilaya()`). */
  wilaya: (identifiant: string) => `/wilayas/${encodeURIComponent(identifiant)}`,
  /** Un thème dans une wilaya : « /wilayas/31-oran/pharmacies » (voir `THEMES_WILAYA`). */
  wilayaTheme: (identifiant: string, theme: string) => `/wilayas/${encodeURIComponent(identifiant)}/${encodeURIComponent(theme)}`,
} as const;

/** Catalogue filtré sur une catégorie. */
export const catalogueParCategorie = (slug: string) => `/?category=${encodeURIComponent(slug)}#catalog`;

/** Paramètre d'URL portant la page où revenir après connexion (« next »). L'ancien « suite » reste lu. */
export const PARAMETRE_SUITE = "next";
export const ANCIEN_PARAMETRE_SUITE = "suite";

/** Ajoute ?next=<page> à un chemin. */
export const avecSuite = (chemin: string, suite: string) => `${chemin}?${PARAMETRE_SUITE}=${encodeURIComponent(suite)}`;

// Chemins du site, en anglais. Les noms restent en français dans le code : on écrit routes.connexion,
// jamais "/login" en dur. Les anciennes URL françaises redirigent vers celles-ci (voir App.tsx).

export const routes = {
  accueil: "/",
  catalogue: "/#catalog",
  /** Fiche d'une donnée ; `zone` (code de wilaya) ouvre sa carte sur cette wilaya (`?zone=31`, voir ZoneCarte). */
  donnee: (slug: string, zone?: string | null) => `/datasets/${encodeURIComponent(slug)}${zone ? `?zone=${encodeURIComponent(zone)}` : ""}`,
  membre: (pseudo: string) => `/members/${encodeURIComponent(pseudo)}`,
  profil: "/profile",
  /** Mon profil avec la fenêtre « Tu fais ou as fait des études ? » ouverte (rappel de la cloche). */
  declarerEcole: "/profile?declare-school=1",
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
  /** Membres filtrés sur une école (domaine de l'email ou école déclarée). */
  adminMembresEcole: (id: string) => `/admin/users?school=${encodeURIComponent(id)}`,
  adminRoles: "/admin/roles",
  adminDonnees: "/admin/datasets",
  /** Prévisualisation privée d’une donnée non publiée. */
  adminDonneeApercu: (slug: string) => `/admin/datasets/${encodeURIComponent(slug)}/preview`,
  adminSynchros: "/admin/sync",
  adminAnalytics: "/admin/analytics",
  adminActivites: "/admin/activity",
  api: "/api",
  donneesIA: "/ai-datasets",
  thematiques: "/themes",
  /** Page d'une thématique : toutes les données d'une catégorie. */
  thematique: (slug: string) => `/themes/${encodeURIComponent(slug)}`,
  djazai: "/djazai",
  /** Réponse de DjazAI partagée par un lien public. */
  reponsePartagee: (id: string) => `/djazai/answers/${encodeURIComponent(id)}`,
  wilayas: "/wilayas",
  /** « Où nettoyer en premier ? » : dépôts signalés sur Twiza, rangés par priorité. */
  nettoyage: "/cleanup",
  /** Balade : galerie 3D des données. */
  balade: "/walk",
  /** Constellation : les données et les liens entre elles (`?dataset=<slug>` en choisit une). Absente des menus. */
  constellation: "/constellation",
  /** Soutenir data-dz (dons sur Ko-fi). */
  soutien: "/support",
  /** Kit média : logos, couleurs, mascotte et textes pour la presse et les partenaires. */
  marque: "/brand",
  /** Réutilisations : projets open source faits avec les données. */
  reutilisations: "/reuses",
  proposerReutilisation: "/reuses/submit",
  /** Formulaire avec une donnée déjà cochée (?dataset=<slug>). */
  proposerReutilisationAvec: (slug: string) => `/reuses/submit?dataset=${encodeURIComponent(slug)}`,
  modifierReutilisation: (id: string) => `/reuses/submit?edit=${encodeURIComponent(id)}`,
  mesReutilisations: "/my-reuses",
  moderationReutilisations: "/moderation/reuses",
  /** L'équipe modifie le projet d'un membre. */
  moderationReutilisation: (id: string) => `/moderation/reuses/${encodeURIComponent(id)}`,
  adminEtablissements: "/admin/schools",
  /** « Ajouter un établissement » prérempli avec un domaine d'email (/admin/users). */
  adminAjouterEcole: (domaine: string) => `/admin/schools?domain=${encodeURIComponent(domaine)}`,
  /** Défis data-dz pour les écoles : le défi en cours (ou le prochain, ou le dernier), puis un défi précis. */
  defis: "/challenges",
  defi: (slug: string) => `/challenges/${encodeURIComponent(slug)}`,
  /** Formulaire d'un projet avec un défi déjà choisi (?challenge=<slug>). */
  participerDefi: (slug: string) => `/reuses/submit?challenge=${encodeURIComponent(slug)}`,
  adminDefis: "/admin/challenges",
  /** Page d'une wilaya : identifiant « 16-alger » (voir `identifiantWilaya()`). */
  wilaya: (identifiant: string) => `/wilayas/${encodeURIComponent(identifiant)}`,
  /** La même page, qui dit que la commune cherchée en fait partie (`?town=nedroma`, voir `src/lib/communes.ts`). */
  wilayaCommune: (identifiant: string, commune: string) => `/wilayas/${encodeURIComponent(identifiant)}?town=${encodeURIComponent(commune)}`,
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

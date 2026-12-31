// Génère dist/sitemap.xml après le build : pages fixes + fiches publiées (lues avec la clé publishable, comme le site).
// Si Supabase est injoignable, le sitemap ne contient que les pages fixes : le build ne doit jamais échouer pour ça.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const URL_SITE = "https://www.data-dz.com";
const PAGES_FIXES = ["/", "/themes", "/wilayas", "/djazai", "/api", "/ai-datasets", "/walk", "/cleanup", "/support", "/brand", "/reuses", "/challenges", "/privacy", "/terms"];
const URL_API = (lireVariable("VITE_URL_API") ?? "https://api.data-dz.com").replace(/\/+$/, "");

/** Lit les variables VITE_* depuis l'environnement (Vercel) ou, en local, depuis .env.local / .env. */
function lireVariable(nom) {
  if (process.env[nom]) return process.env[nom];
  for (const fichier of [".env.local", ".env"]) {
    if (!existsSync(fichier)) continue;
    const ligne = readFileSync(fichier, "utf8")
      .split("\n")
      .find((l) => l.startsWith(`${nom}=`));
    if (ligne) return ligne.slice(nom.length + 1).trim();
  }
  return undefined;
}

async function chargerDonneesPubliees() {
  const url = lireVariable("VITE_SUPABASE_URL");
  const cle = lireVariable("VITE_SUPABASE_PUBLISHABLE_KEY");
  if (!url || !cle) throw new Error("VITE_SUPABASE_URL ou VITE_SUPABASE_PUBLISHABLE_KEY manquant");
  const reponse = await fetch(`${url}/rest/v1/datasets?select=slug,mis_a_jour_le,categorie_slug&statut=eq.publie&order=slug`, {
    headers: { apikey: cle, Authorization: `Bearer ${cle}` },
    signal: AbortSignal.timeout(10_000),
  });
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  return reponse.json();
}

// Pages « Ma wilaya » : même identifiant que identifiantWilaya() (src/lib/wilayas.ts), « 16-alger ».
const slugTexte = (texte) =>
  texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

async function chargerIdentifiantsWilayas() {
  const codes = Array.from({ length: 69 }, (_, i) => String(i + 1).padStart(2, "0"));
  try {
    const reponse = await fetch(`${URL_API}/v1/datasets/divisions-administratives/data?file=wilayas&limit=100`, { signal: AbortSignal.timeout(10_000) });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const noms = new Map((await reponse.json()).data.map((w) => [String(w.code).padStart(2, "0"), String(w.name_fr ?? "")]));
    return codes.map((code) => (slugTexte(noms.get(code) ?? "") ? `${code}-${slugTexte(noms.get(code))}` : code));
  } catch (erreur) {
    // Sans les noms, les URL courtes « /wilayas/16 » mènent aussi à la bonne page.
    console.warn(`⚠️  sitemap : noms des wilayas indisponibles (${erreur.message})`);
    return codes;
  }
}

// Pages « un thème dans une wilaya » (/wilayas/31-oran/pharmacies) : liste partagée avec src/lib/themes-wilaya.ts,
// seulement celles qui comptent au moins SEUIL_INDEXATION lieux (les autres sont en noindex sur le site).
const THEMES_WILAYA = JSON.parse(readFileSync(new URL("../src/lib/themes-wilaya.json", import.meta.url), "utf8"));
const SEUIL_INDEXATION = 5;

async function chargerPagesThemes(identifiants) {
  try {
    const reponse = await fetch(`${URL_API}/v1/wilayas`, { signal: AbortSignal.timeout(30_000) });
    if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
    const { donnees } = await reponse.json();
    const pages = [];
    for (const theme of THEMES_WILAYA) {
      const comptes = donnees.find((d) => d.slug === theme.slug)?.comptes ?? {};
      for (const identifiant of identifiants) {
        const code = identifiant.slice(0, 2);
        if ((comptes[code] ?? 0) >= SEUIL_INDEXATION) pages.push(`/wilayas/${identifiant}/${theme.id}`);
      }
    }
    return pages;
  } catch (erreur) {
    console.warn(`⚠️  sitemap : pages des thèmes par wilaya non incluses (${erreur.message})`);
    return [];
  }
}

const echapper = (texte) => texte.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

let donnees = [];
try {
  donnees = await chargerDonneesPubliees();
} catch (erreur) {
  console.warn(`⚠️  sitemap : fiches non incluses (${erreur.message})`);
}

const wilayas = await chargerIdentifiantsWilayas();
// Une page par thématique (/themes/sante), datée de sa donnée la plus récente.
const thematiques = new Map();
for (const { categorie_slug: slug, mis_a_jour_le: date } of donnees) {
  if (slug && (date ?? "") >= (thematiques.get(slug) ?? "")) thematiques.set(slug, date ?? "");
}

const pagesThemes = await chargerPagesThemes(wilayas);

const entrees = [
  ...PAGES_FIXES.map((chemin) => ({ loc: `${URL_SITE}${chemin}` })),
  ...[...thematiques].map(([slug, date]) => ({ loc: `${URL_SITE}/themes/${encodeURIComponent(slug)}`, lastmod: date.slice(0, 10) || undefined })),
  ...wilayas.map((identifiant) => ({ loc: `${URL_SITE}/wilayas/${identifiant}` })),
  ...pagesThemes.map((chemin) => ({ loc: `${URL_SITE}${chemin}` })),
  ...donnees.map((d) => ({
    loc: `${URL_SITE}/datasets/${encodeURIComponent(d.slug)}`,
    lastmod: d.mis_a_jour_le ? d.mis_a_jour_le.slice(0, 10) : undefined,
  })),
];

// Trois langues : chaque page existe sans paramètre (langue de l'appareil, x-default) et en ?lng=fr|en|ar
// (même règle que src/lib/langues-seo.ts). Chaque entrée liste toutes ses versions (hreflang), comme le demande Google.
const LANGUES = ["fr", "en", "ar"];
const versions = (loc) => [
  ...LANGUES.map((langue) => ({ hreflang: langue, href: `${loc}?lng=${langue}` })),
  { hreflang: "x-default", href: loc },
];
const liens = (loc) =>
  versions(loc)
    .map((v) => `<xhtml:link rel="alternate" hreflang="${v.hreflang}" href="${echapper(v.href)}"/>`)
    .join("");

const lignes = entrees.flatMap((e) =>
  versions(e.loc).map(
    (v) => `  <url><loc>${echapper(v.href)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}${liens(e.loc)}</url>`
  )
);

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${lignes.join("\n")}
</urlset>
`;

writeFileSync("dist/sitemap.xml", xml);
console.log(`✓ sitemap.xml : ${lignes.length} URL (${entrees.length} pages × 4 versions, ${donnees.length} fiches)`);

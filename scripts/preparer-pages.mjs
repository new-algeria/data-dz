// Écrit les pages publiques pendant la build : dist/pages-pretes/<fr|en|ar|defaut>/<chemin>.html.
// Sans cela, le serveur envoie un fichier vide que le JavaScript remplit : Google met des jours à revenir le lire,
// et les robots des IA ne le lisent jamais. Le rendu utilise les vrais composants du site (src/prerendu/entree.tsx).
//
// « defaut » : version anglaise pour les robots qui n'annoncent pas de langue (adresse sans ?lng=, x-default).
// Une page qui échoue n'est pas écrite : vercel.json sert alors index.html, comme avant. La build ne s'arrête jamais ici.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { assembler, fichiersDuModule } from "./assembler-page.mjs";

const DOSSIER = "dist/pages-pretes";
const DOSSIER_SERVEUR = "node_modules/.prerendu";
const LANGUES = ["fr", "en", "ar"];
const fichierDe = (langue, chemin) => `${DOSSIER}/${langue}/${chemin === "/" ? "accueil" : chemin.slice(1)}.html`;

const debut = Date.now();
const coquille = readFileSync("dist/index.html", "utf8");
const manifeste = JSON.parse(readFileSync("dist/.vite/manifest.json", "utf8"));
// Le manifeste ne sert qu'ici : il ne part pas en ligne.
rmSync("dist/.vite", { recursive: true });

// L'accueil passe toujours par ce dossier (vercel.json) : une copie d'index.html au cas où la suite échouerait.
for (const langue of [...LANGUES, "defaut"]) {
  mkdirSync(`${DOSSIER}/${langue}`, { recursive: true });
  writeFileSync(fichierDe(langue, "/"), coquille);
}

try {
  await preparer();
} catch (erreur) {
  console.warn(`⚠️  pages préparées : ${erreur.stack ?? erreur}`);
}
// Le client Supabase garde des minuteurs ouverts.
process.exit(0);

async function preparer() {
  process.env.NODE_ENV = "production";
  await build({
    logLevel: "warn",
    // react-helmet-async est un module CommonJS que Node ne sait pas importer tel quel.
    ssr: { noExternal: ["react-helmet-async"] },
    build: { ssr: "src/prerendu/entree.tsx", outDir: DOSSIER_SERVEUR, emptyOutDir: true, copyPublicDir: false },
  });
  // supabase-js en demande un dès sa création ; Node ne le fournit qu'à partir de la version 22. Rien ne s'y connecte.
  globalThis.WebSocket ??= class {};
  const site = await import(pathToFileURL(resolve(DOSSIER_SERVEUR, "entree.js")).href);
  await site.chargerLangues();
  await site.changerLangue("fr");

  // Données : d'abord ce qui est commun (l'accueil demande tout le catalogue), puis chaque page.
  await site.chargerDonneesDe("/", "fr");
  await site.chargerCommunaute().catch((erreur) => console.warn(`⚠️  ligne des membres non préparée : ${erreur.message ?? erreur}`));
  const catalogue = site.clientRequetes.getQueryData(["catalogue", "", null]);
  if (!catalogue) throw new Error("catalogue injoignable, aucune page préparée");
  const pages = site.pagesAPreparer(catalogue);
  const echecs = new Map();
  await enParallele(pages, 4, async ({ chemin }) => {
    await site.chargerDonneesDe(chemin, "fr").catch((erreur) => echecs.set(chemin, erreur.message ?? String(erreur)));
  });
  const secondesDonnees = Math.round((Date.now() - debut) / 1000);

  let nb = 0;
  let octets = 0;
  const nonIndexees = new Set();
  const ecrire = (langue, chemin, html) => {
    const fichier = fichierDe(langue, chemin);
    mkdirSync(dirname(fichier), { recursive: true });
    writeFileSync(fichier, html);
    nb++;
    octets += Buffer.byteLength(html);
  };

  // Une langue à la fois : i18next n'en connaît qu'une pour tout le rendu.
  for (const langue of LANGUES) {
    await site.changerLangue(langue);
    const textes = manifeste[`src/locales/${langue}/translation.json`]?.file;
    for (const { chemin, module } of pages) {
      if (echecs.has(chemin)) continue;
      const { html, helmet, erreurs } = await site.rendre(chemin, langue);
      if (erreurs.length > 0) {
        echecs.set(chemin, erreurs[0].split("\n").slice(0, 3).join(" "));
        continue;
      }
      // Trop peu de contenu (noindex) : inutile de préparer la page pour les moteurs.
      if (/noindex/.test(helmet.meta.toString())) {
        nonIndexees.add(chemin);
        continue;
      }
      const page = { coquille, html, helmet, langue, ...fichiersDuModule(manifeste, module), textes };
      ecrire(langue, chemin, assembler(page));
      if (langue === "en") ecrire("defaut", chemin, assembler({ ...page, sansLangue: true }));
    }
  }

  for (const [chemin, raison] of echecs) console.warn(`⚠️  page non préparée ${chemin} : ${raison}`);
  console.log(
    `✓ pages préparées : ${nb} fichiers (${pages.length - echecs.size - nonIndexees.size} pages, ${nonIndexees.size} non indexées, ${echecs.size} échecs), ` +
      `${Math.round(octets / 1e6)} Mo, données en ${secondesDonnees} s, total ${Math.round((Date.now() - debut) / 1000)} s`
  );
  if (!existsSync(fichierDe("fr", "/datasets/pharmacies"))) console.warn("⚠️  aucune page « pharmacies » : vérifier l'API");
}

async function enParallele(liste, largeur, tache) {
  const file = [...liste];
  await Promise.all(
    Array.from({ length: largeur }, async () => {
      for (let element = file.shift(); element; element = file.shift()) await tache(element);
    })
  );
}

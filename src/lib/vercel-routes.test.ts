import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { routes } from "./routes";
import { THEMES_WILAYA } from "./themes-wilaya";
import type { ResumeDonnee } from "./types";
import { pagesAPreparer } from "@/prerendu/pages";

interface Condition {
  type: "header" | "query";
  key: string;
  value?: string;
}
/** Règles de vercel.json : une page oubliée répondrait 404 à Google alors qu'elle s'affiche. */
interface Regle {
  src?: string;
  dest?: string;
  status?: number;
  has?: Condition[];
  missing?: Condition[];
  handle?: string;
  continue?: boolean;
  headers?: Record<string, string>;
}
const regles: Regle[] = JSON.parse(readFileSync("vercel.json", "utf8")).routes;

interface Requete {
  /** En-tête Accept-Language ; `null` : absent (Googlebot). */
  langue?: string | null;
  robot?: string;
  /** Fichiers présents dans dist/ (pages préparées pendant la build). */
  fichiers?: string[];
}

/** Suit les règles comme Vercel : `continue` change le chemin et passe à la suite, `handle: filesystem` sert un fichier s'il existe. */
const reponse = (adresse: string, { langue = "fr-FR,fr;q=0.9", robot = "Mozilla/5.0", fichiers = [] }: Requete = {}) => {
  const url = new URL(adresse.replace(/^\/[/\\]+/, (debut) => debut.replace(/./g, "/")), "https://exemple.test");
  let chemin = adresse.split(/[?#]/)[0];
  const entetes: Record<string, string | null> = { "accept-language": langue, "user-agent": robot };
  const vraie = ({ type, key, value }: Condition) => {
    const recue = type === "query" ? url.searchParams.get(key) : entetes[key];
    return recue !== null && recue !== undefined && (value === undefined || new RegExp(`^(?:${value})$`).test(recue));
  };
  for (const regle of regles) {
    if (regle.handle === "filesystem" && fichiers.includes(chemin)) return { statut: 200, fichier: chemin };
    if (!regle.src) continue;
    const trouve = new RegExp(`^${regle.src}$`).exec(chemin);
    if (!trouve || !(regle.has ?? []).every(vraie) || (regle.missing ?? []).some(vraie)) continue;
    const remplacer = (texte?: string) => texte?.replace(/\$(\d)/g, (_, n) => trouve[Number(n)] ?? "");
    if (regle.continue) {
      chemin = remplacer(regle.dest) ?? chemin;
      continue;
    }
    const vers = remplacer(regle.headers?.Location);
    return { statut: regle.status ?? 200, fichier: remplacer(regle.dest), ...(vers ? { vers } : {}) };
  }
  return null;
};

describe("vercel.json", () => {
  const chemins = Object.values(routes).map((route) => (typeof route === "string" ? route : (route as (...args: string[]) => string)("16-alger", "pharmacies")));
  it.each([...new Set(chemins)])("%s répond 200", (chemin) => {
    expect(reponse(chemin)?.statut).toBe(200);
  });

  it("connaît chaque thème et les 69 wilayas", () => {
    for (const theme of THEMES_WILAYA) expect(reponse(routes.wilayaTheme("31-oran", theme.id))?.statut).toBe(200);
    for (let code = 1; code <= 69; code++) expect(reponse(`/wilayas/${String(code).padStart(2, "0")}-x`)?.statut).toBe(200);
  });

  it("chaque chemin écrit dans App.tsx est connu", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    const ecrits = [...app.matchAll(/(?:path="|ancienneUrl\(")(\/[^"]*)"/g)].map((m) => m[1].replace(":wilaya", "16-alger").replace(":theme", "pharmacies").replace(/:\w+/g, "abc"));
    expect(ecrits.length).toBeGreaterThan(15);
    for (const chemin of ecrits) expect([200, 308], chemin).toContain(reponse(chemin)?.statut);
  });

  it.each(["/nimporte", "/llms.txt", "/wilayas/70-x", "/wilayas/31-oran/plages", "/datasets/a/b", "/admin/x"])("%s répond 404", (chemin) => {
    expect(reponse(chemin)?.statut).toBe(404);
  });

  it("redirige pour de bon les anciennes adresses et la barre finale", () => {
    expect(reponse("/donnees/pharmacies")).toMatchObject({ statut: 308, vers: "/datasets/pharmacies" });
    expect(reponse("/confidentialite")).toMatchObject({ statut: 308, vers: "/privacy" });
    expect(reponse("/themes/")).toMatchObject({ statut: 308, vers: "/themes" });
    expect(reponse("/wilayas/31-oran/")).toMatchObject({ statut: 308, vers: "/wilayas/31-oran" });
  });

  it("ne redirige jamais vers un autre site", () => {
    for (const piege of ["//exemple.com/", "/\\exemple.com/", "///exemple.com//"]) expect(reponse(piege)?.vers ?? "").not.toMatch(/^\/[/\\]/);
  });
});

describe("pages préparées pendant la build", () => {
  const catalogue = [{ slug: "pharmacies", categorie_slug: "sante" }] as ResumeDonnee[];
  const pages = pagesAPreparer(catalogue).map(({ chemin }) => chemin);
  const fichierDe = (langue: string, chemin: string) => `/pages-pretes/${langue}/${chemin === "/" ? "accueil" : chemin.slice(1)}.html`;
  const fichiers = ["fr", "en", "ar", "defaut"].flatMap((langue) => pages.map((chemin) => fichierDe(langue, chemin)));

  it("chaque page est servie dans la langue de l'adresse, quelle que soit celle du navigateur", () => {
    for (const chemin of pages) {
      for (const langue of ["fr", "en", "ar"]) {
        for (const navigateur of ["fr-FR", "en-US,en;q=0.5", "ar", null]) {
          expect(reponse(`${chemin}?lng=${langue}`, { langue: navigateur, fichiers }), chemin).toEqual({ statut: 200, fichier: fichierDe(langue, chemin) });
        }
      }
    }
  });

  it("sans ?lng=, suit la langue de l'appareil ; Googlebot, qui n'en annonce pas, reçoit la version par défaut", () => {
    const attendu: [string | null, string][] = [["fr-DZ,fr;q=0.9", "fr"], ["en-GB,en", "en"], ["ar-DZ,ar;q=0.9", "ar"], ["de-DE,de", "fr"], [null, "defaut"]];
    for (const [langue, dossier] of attendu) {
      for (const chemin of ["/", "/datasets/pharmacies", "/wilayas/31-oran/pharmacies"]) {
        expect(reponse(chemin, { langue, fichiers })?.fichier).toBe(fichierDe(dossier, chemin));
      }
    }
  });

  it("une page pas encore préparée (nouvelle donnée, adresse courte) garde index.html", () => {
    for (const chemin of ["/datasets/toute-nouvelle", "/wilayas/31", "/themes/nouveau", "/datasets/toute-nouvelle?lng=ar"]) {
      expect(reponse(chemin, { fichiers })).toEqual({ statut: 200, fichier: "/index.html" });
    }
  });

  it("les deux conditions d'une même adresse ne sont jamais vraies ensemble", () => {
    // Une seule règle doit choisir la langue, sans dépendre de l'ordre dans lequel Vercel les applique.
    const choix = regles.filter((regle) => regle.dest?.startsWith("/pages-pretes/") && regle.src === "/");
    for (const recherche of [null, "fr", "en", "ar"]) {
      for (const langue of [null, "fr-FR", "en-US", "ar", "de"]) {
        const vraie = ({ type, value }: Condition) => {
          const recue = type === "query" ? recherche : langue;
          return recue !== null && (value === undefined || new RegExp(`^(?:${value})$`).test(recue));
        };
        expect(choix.filter((regle) => (regle.has ?? []).every(vraie) && !(regle.missing ?? []).some(vraie))).toHaveLength(1);
      }
    }
  });

  it("les robots des réseaux sociaux gardent l'aperçu de l'API", () => {
    expect(reponse("/datasets/pharmacies?lng=fr", { robot: "WhatsApp/2.0", fichiers })?.fichier).toBe("https://api.data-dz.com/v1/datasets/pharmacies/share");
    expect(reponse("/api", { robot: "Twitterbot/1.0", fichiers })?.fichier).toBe("/partage/api.html");
  });
});

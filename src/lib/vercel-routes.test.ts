import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { routes } from "./routes";
import { THEMES_WILAYA } from "./themes-wilaya";

/** Règles de vercel.json : une page oubliée répondrait 404 à Google alors qu'elle s'affiche. */
interface Regle {
  src?: string;
  dest?: string;
  status?: number;
  has?: unknown;
  continue?: boolean;
  headers?: Record<string, string>;
}
const regles: Regle[] = JSON.parse(readFileSync("vercel.json", "utf8")).routes;
/** Première règle qui répond à un visiteur ordinaire (les règles `has` ne visent que les robots des réseaux sociaux). */
const reponse = (adresse: string) => {
  const chemin = adresse.split(/[?#]/)[0];
  for (const regle of regles) {
    if (!regle.src || regle.has || regle.continue) continue;
    const trouve = new RegExp(`^${regle.src}$`).exec(chemin);
    if (trouve) return { statut: regle.status ?? 200, vers: regle.headers?.Location?.replace(/\$(\d)/g, (_, n) => trouve[Number(n)] ?? "") };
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
    expect(reponse("/donnees/pharmacies")).toEqual({ statut: 308, vers: "/datasets/pharmacies" });
    expect(reponse("/confidentialite")).toEqual({ statut: 308, vers: "/privacy" });
    expect(reponse("/themes/")).toEqual({ statut: 308, vers: "/themes" });
    expect(reponse("/wilayas/31-oran/")).toEqual({ statut: 308, vers: "/wilayas/31-oran" });
  });

  it("ne redirige jamais vers un autre site", () => {
    for (const piege of ["//exemple.com/", "/\\exemple.com/", "///exemple.com//"]) expect(reponse(piege)?.vers ?? "").not.toMatch(/^\/[/\\]/);
  });
});

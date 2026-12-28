import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assembler, fichiersDuModule, liensEnLangue } from "../../scripts/assembler-page.mjs";

const balise = (texte: string) => ({ toString: () => texte });
const helmet = {
  title: balise('<title data-rh="true">Prix : 5 $1 | data-dz</title>'),
  meta: balise('<meta data-rh="true" property="og:url" content="https://www.data-dz.com/api?lng=en"/>'),
  link: balise('<link data-rh="true" rel="canonical" href="https://www.data-dz.com/api?lng=en"/><link data-rh="true" rel="alternate" hrefLang="en" href="https://www.data-dz.com/api?lng=en"/>'),
  script: balise(""),
};
const page = { coquille: readFileSync("index.html", "utf8"), html: '<a href="/themes">Thèmes $&</a>', helmet, langue: "en", styles: ["assets/a.css"], scripts: ["assets/p.js"], textes: "assets/t.js" };

describe("assembler", () => {
  const html = assembler(page);

  it("met la page après #root, avec un seul titre et une seule description", () => {
    expect(html.indexOf('<div id="root"></div>')).toBeGreaterThan(0);
    expect(html.indexOf('<div id="page-prete">')).toBeGreaterThan(html.indexOf('<div id="root"></div>'));
    expect(html.match(/<title/g)).toHaveLength(1);
    expect(html).toContain("Prix : 5 $1 | data-dz");
    expect(html).toContain("Thèmes $&</a>");
    expect(html).not.toContain("<meta name=\"description\" data-rh");
    expect(html).toContain('<html lang="en" dir="ltr" data-page-prete="en">');
    expect(html).toContain('<link rel="stylesheet" crossorigin href="/assets/a.css">');
    expect(assembler({ ...page, langue: "ar" })).toContain('dir="rtl"');
  });

  it("version sans langue : canonique et liens sans ?lng=, versions traduites gardées", () => {
    const defaut = assembler({ ...page, sansLangue: true });
    expect(defaut).toContain('rel="canonical" href="https://www.data-dz.com/api"');
    expect(defaut).toContain('content="https://www.data-dz.com/api"');
    expect(defaut).toContain('hrefLang="en" href="https://www.data-dz.com/api?lng=en"');
    expect(defaut).toContain('<a href="/themes">');
  });

  it("garde la langue dans les liens internes seulement", () => {
    expect(liensEnLangue('<a class="x" href="/themes">', "ar")).toBe('<a class="x" href="/themes?lng=ar">');
    expect(liensEnLangue('<a href="/?category=sante#catalog">', "fr")).toBe('<a href="/?category=sante&amp;lng=fr#catalog">');
    for (const lien of ['<a href="https://geoalgeria.com/x">', '<a href="//exemple.com/">', '<a href="#fichiers">', '<a href="/media-kit/kit.zip">', '<link href="/themes">', '<a href="/api?lng=en">']) {
      expect(liensEnLangue(lien, "fr")).toBe(lien);
    }
  });

  it("joint les styles et scripts de la page et de ses imports", () => {
    const manifeste = {
      "index.html": { file: "assets/index.js", isEntry: true, css: ["assets/index.css"] },
      "src/pages/P.tsx": { file: "assets/P.js", css: ["assets/P.css"], imports: ["index.html", "_commun.js"] },
      "_commun.js": { file: "assets/commun.js", css: ["assets/commun.css"], imports: ["src/pages/P.tsx"] },
    };
    expect(fichiersDuModule(manifeste, "src/pages/P.tsx")).toEqual({ styles: ["assets/P.css", "assets/commun.css"], scripts: ["assets/P.js", "assets/commun.js"] });
    expect(fichiersDuModule(manifeste, null)).toEqual({ styles: [], scripts: [] });
  });
});

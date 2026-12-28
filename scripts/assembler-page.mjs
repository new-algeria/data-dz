// Assemble une page préparée : index.html, le rendu de la page et ses balises (titre, description, hreflang, JSON-LD).
// Fonctions pures, testées par src/prerendu/assembler.test.ts.

/** Styles et scripts d'une page chargée à la demande, d'après le manifeste de Vite. */
export function fichiersDuModule(manifeste, module) {
  const styles = new Set();
  const scripts = new Set();
  const visiter = (cle) => {
    const entree = manifeste[cle];
    if (!entree || entree.isEntry || scripts.has(entree.file)) return;
    scripts.add(entree.file);
    for (const style of entree.css ?? []) styles.add(style);
    for (const suivant of entree.imports ?? []) visiter(suivant);
  };
  if (module) visiter(module);
  return { styles: [...styles], scripts: [...scripts] };
}

/** Liens internes dans la langue de la page : un moteur qui lit la version arabe suit les versions arabes. */
export function liensEnLangue(html, langue) {
  return html.replace(/(<a\b[^>]*?\shref=")(\/(?!\/)[^"#]*)(#[^"]*)?"/g, (entier, debut, chemin, ancre = "") => {
    if (/[?&](amp;)?lng=/.test(chemin) || /\.[a-z0-9]{2,5}$/i.test(chemin)) return entier;
    return `${debut}${chemin}${chemin.includes("?") ? "&amp;" : "?"}lng=${langue}${ancre}"`;
  });
}

export function assembler({ coquille, html, helmet, langue, styles, scripts, textes, sansLangue = false }) {
  let balises = [helmet.title, helmet.meta, helmet.link, helmet.script].map((balise) => balise.toString()).join("\n  ");
  // Adresse sans ?lng= : elle est sa propre canonique (x-default).
  if (sansLangue) {
    balises = balises.replace(/(<link[^>]*rel="canonical"[^>]*href="[^"?]*)\?lng=[a-z]{2}"/, '$1"').replace(/(<meta[^>]*property="og:url"[^>]*content="[^"?]*)\?lng=[a-z]{2}"/, '$1"');
  }
  const ajouts = [
    balises,
    ...styles.map((fichier) => `<link rel="stylesheet" crossorigin href="/${fichier}">`),
    ...[textes, ...scripts].filter(Boolean).map((fichier) => `<link rel="modulepreload" crossorigin href="/${fichier}">`),
  ].join("\n  ");
  const contenu = sansLangue ? html : liensEnLangue(html, langue);

  return remplacer(
    remplacer(
      remplacer(coquille, /<html\b[^>]*>/, `<html lang="${langue}" dir="${langue === "ar" ? "rtl" : "ltr"}" data-page-prete="${langue}">`)
        // Balises générales d'index.html : celles de la page les remplacent.
        .replace(/\s*<meta\b[^>]*\bdata-rh="true"[^>]*>/g, "")
        .replace(/\s*<title>[^<]*<\/title>/, ""),
      /<\/head>/,
      `  ${ajouts}\n</head>`
    ),
    // #root d'abord : document.getElementById() trouve les éléments de React, pas ceux de la page préparée.
    /<div id="root"><\/div>/,
    `<div id="root"></div>\n  <div id="page-prete">${contenu}</div>`
  );
}

/** Remplacement littéral (« $ » compris), qui échoue si index.html a changé de forme. */
function remplacer(texte, motif, remplacement) {
  if (!motif.test(texte)) throw new Error(`index.html : ${motif} introuvable`);
  return texte.replace(motif, () => remplacement);
}

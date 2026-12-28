// Écrit src/components/accueil/globe-fixe.ts : le globe de l'accueil vu de face, en chemins SVG. Il est dans la page
// dès son arrivée ; le globe animé (GlobeAccueil) prend sa place une fois la carte du monde chargée.
// À relancer si le centre, la taille du globe ou world-atlas changent : node scripts/globe-accueil.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { geoGraticule10, geoOrthographic, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const COTE = 1000;
const lire = (nom) => JSON.parse(readFileSync(`node_modules/world-atlas/${nom}.json`, "utf8"));
const projeter = (objet, precision) =>
  geoPath(geoOrthographic().clipAngle(90).precision(precision).rotate([-3, -18]).translate([COTE / 2, COTE / 2]).scale(COTE * 0.42))(objet);

/** Points entiers, en déplacements relatifs, sans les points confondus : cinq fois moins de texte. */
function compacter(chemin) {
  let [x, y] = [0, 0];
  let sortie = "";
  for (const trait of chemin.split(/(?=M)/)) {
    const ferme = trait.endsWith("Z");
    const points = trait.match(/-?[\d.]+(?:e-?\d+)?,-?[\d.]+(?:e-?\d+)?/g).map((point) => point.split(",").map((n) => Math.round(Number(n))));
    const utiles = points.filter((point, i) => i === 0 || point[0] !== points[i - 1][0] || point[1] !== points[i - 1][1]);
    if (utiles.length < (ferme ? 3 : 2)) continue;
    const depart = utiles[0];
    sortie += `M${depart[0]} ${depart[1]}l`;
    [x, y] = depart;
    sortie += utiles.slice(1).map(([a, b]) => { const pas = `${a - x} ${b - y}`; [x, y] = [a, b]; return pas; }).join(" ").replace(/ -/g, "-");
    if (ferme) sortie += "z";
  }
  return sortie;
}

const terres = lire("land-110m");
const pays = lire("countries-110m");
const algerie = feature(pays, pays.objects.countries).features.find((p) => String(p.id) === "012");
const chemins = {
  TERRES_FIXES: compacter(projeter(feature(terres, terres.objects.land), 2)),
  ALGERIE_FIXE: compacter(projeter(algerie, 1)),
  GRATICULE_FIXE: compacter(projeter(geoGraticule10(), 4)),
};
writeFileSync(
  "src/components/accueil/globe-fixe.ts",
  `// Écrit par scripts/globe-accueil.mjs, ne pas modifier à la main. Fond de carte : Natural Earth 1:110m (domaine public).\n\n` +
    Object.entries(chemins).map(([nom, d]) => `export const ${nom} =\n  "${d}";\n`).join("")
);
for (const [nom, d] of Object.entries(chemins)) console.log(nom, d.length);

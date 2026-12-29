/**
 * Communes de la recherche : `node scripts/communes.mjs` écrit `src/lib/communes.json`.
 *
 * Une ligne par commune : [code de wilaya, nom, nom arabe, population estimée en 2025], d'après la donnée
 * « population-communes » de data-dz (noms et découpage : GeoAlgeria, ODbL ; population : WorldPop, CC BY 4.0).
 * Fournies avec le site pour répondre pendant la frappe ; à relancer si le découpage change.
 */
import { writeFileSync } from "node:fs";

const reponse = await fetch("https://api.data-dz.com/v1/datasets/population-communes/download?format=json&file=population-communes-tableau&inline=1", {
  headers: { "User-Agent": "communes-builder/1.0" },
});
if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
const lignes = await reponse.json();
if (lignes.length !== 1541) throw new Error(`${lignes.length} communes au lieu de 1541`);

const communes = lignes
  .map((l) => [l.code_wilaya, l.commune.trim(), l.commune_ar.trim(), l.population_2025])
  .sort((a, b) => a[0].localeCompare(b[0]) || b[3] - a[3]);
if (communes.some(([code, fr, ar, population]) => !/^\d{2}$/.test(code) || !fr || !ar || !(population >= 0))) throw new Error("commune incomplète");

writeFileSync(new URL("../src/lib/communes.json", import.meta.url), `[\n${communes.map((c) => JSON.stringify(c)).join(",\n")}\n]\n`);
console.log(`${communes.length} communes`);

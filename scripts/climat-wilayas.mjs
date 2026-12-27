/**
 * « Le climat d'ici » des pages wilaya : `node scripts/climat-wilayas.mjs` écrit `src/lib/climat-wilayas.json`.
 *
 * Moyennes stables calculées une fois à partir des données publiées sur data-dz, pour ne pas charger 6 fichiers
 * à chaque visite : températures par mois (NASA POWER, 1991–2020, au chef-lieu), pluie par an (CHIRPS, 2001–2020),
 * soleil (Global Solar Atlas, 1994–2018), point culminant (Copernicus DEM), mer en été (NOAA OISST, 2016–2025).
 * À relancer si une de ces données change de méthode, pas à chaque mise à jour.
 */
import { writeFileSync } from "node:fs";

const API = "https://api.data-dz.com/v1/datasets";
const lire = async (chemin) => {
  const reponse = await fetch(`${API}/${chemin}`, { headers: { "User-Agent": "climate-builder/1.0" } });
  if (!reponse.ok) throw new Error(`${chemin} : HTTP ${reponse.status}`);
  return reponse.json();
};
const lignes = async (chemin) => (await lire(chemin)).data;
const moyenne = (valeurs) => valeurs.reduce((somme, v) => somme + v, 0) / valeurs.length;

const [mensuelles, vegetation, sommets, soleil, mer] = await Promise.all([
  lire("temperatures-wilayas/download?format=json&file=temperatures-mensuelles"),
  lire("vegetation-wilayas/download?format=json"),
  lignes("relief-wilayas/data?file=points-culminants&limit=100"),
  lignes("potentiel-solaire-wilayas/data?limit=100"),
  lignes("temperature-mer-algerie/data?limit=1000"),
]);

const codes = [...new Set(mensuelles.map((l) => l.code_wilaya))].sort();
if (codes.length !== 69) throw new Error(`${codes.length} wilayas au lieu de 69`);

const resultat = {};
for (const code of codes) {
  const normales = mensuelles.filter((l) => l.code_wilaya === code && l.annee >= 1991 && l.annee <= 2020);
  const parMois = (champ) =>
    Array.from({ length: 12 }, (_, i) => {
      const valeurs = normales.filter((l) => l.mois === i + 1).map((l) => l[champ]);
      if (valeurs.length !== 30) throw new Error(`${code}, mois ${i + 1} : ${valeurs.length} années au lieu de 30`);
      return Math.round(moyenne(valeurs));
    });
  const pluies = vegetation.filter((l) => l.code_wilaya === code && l.annee >= 2001 && l.annee <= 2020).map((l) => l.pluie_annuelle_mm);
  const sommet = sommets.find((l) => l.code_wilaya === code);
  const mers = mer.filter((l) => l.code_wilaya === code && l.annee >= 2016 && l.annee <= 2025).map((l) => l.temperature_ete_c);
  const production = soleil.find((l) => l.code_wilaya === code)?.production_pv_kwh_kwc_an;
  if (pluies.length !== 20 || !sommet || !production) throw new Error(`${code} : donnée manquante`);
  resultat[code] = {
    jour: parMois("tmax_moy"),
    nuit: parMois("tmin_moy"),
    pluie: Math.round(moyenne(pluies)),
    soleil: Math.round(production),
    sommet: { altitude: sommet.altitude_m, commune: sommet.commune, commune_ar: sommet.resume_ar.split("بلدية ")[1] ?? null },
    mer: mers.length === 10 ? Math.round(moyenne(mers) * 10) / 10 : null,
  };
}

const texte = Object.entries(resultat).map(([code, valeurs]) => `  "${code}": ${JSON.stringify(valeurs)}`);
writeFileSync(new URL("../src/lib/climat-wilayas.json", import.meta.url), `{\n${texte.join(",\n")}\n}\n`);
console.log(`${codes.length} wilayas, dont ${Object.values(resultat).filter((r) => r.mer !== null).length} au bord de la mer`);

#!/usr/bin/env node
/**
 * Outils du workflow « Migrations Supabase » (.github/workflows/migrations.yml).
 *
 *   node scripts/migrations.mjs verifier [<ref de base>]   noms, numéros uniques et, avec une base, aucun fichier existant modifié
 *   node scripts/migrations.mjs jusqua <version>            versions locales jusqu'à <version> incluse (pour « migration repair »)
 *   node scripts/migrations.mjs compter <fichier>           nombre de migrations citées dans la sortie de « db push --dry-run »
 *   node scripts/migrations.mjs erreur <fichier…>           message lisible d'une erreur de la CLI (sortie JSON ou texte)
 */
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const DOSSIER = "supabase/migrations";
const MOTIF_NOM = /^(\d{14})_[a-z0-9_]+\.sql$/;

/**
 * Seuls changements permis sur une migration existante. 20261101000013 : renommée (contenu inchangé) parce qu'elle
 * partageait la version 20261101000012 avec djazai_quota, ce que la CLI refuse.
 */
const CHANGEMENTS_PERMIS = new Set([`${DOSSIER}/20261101000013_ics_storage_mime.sql`]);

/** Problèmes de nommage : nom invalide ou numéro de version partagé (la CLI refuse deux migrations de même version). */
export function problemesNoms(fichiers) {
  const problemes = [];
  const parVersion = new Map();
  for (const fichier of fichiers) {
    const trouve = MOTIF_NOM.exec(fichier);
    if (!trouve) {
      problemes.push(`Nom invalide : ${fichier} (attendu : AAAAMMJJHHMMSS_nom_en_minuscules.sql)`);
      continue;
    }
    parVersion.set(trouve[1], [...(parVersion.get(trouve[1]) ?? []), fichier]);
  }
  for (const [version, liste] of parVersion) {
    if (liste.length > 1) problemes.push(`Version ${version} utilisée plusieurs fois : ${liste.join(", ")}`);
  }
  return problemes;
}

/** Versions locales triées jusqu'à `limite` incluse. */
export function versionsJusqua(fichiers, limite) {
  if (!/^\d{14}$/.test(limite)) throw new Error(`Version invalide : ${limite} (14 chiffres attendus)`);
  return [...new Set(fichiers.map((f) => MOTIF_NOM.exec(f)?.[1]).filter(Boolean))].filter((v) => v <= limite).sort();
}

/** Migrations distinctes citées dans une sortie de la CLI (texte ou JSON). */
export function compterMigrations(sortie) {
  return new Set(sortie.match(/\b\d{14}(?=_[a-z0-9_]+\.sql)/g) ?? []).size;
}

/** Message d'une erreur de la CLI : objet JSON `{ _tag: "Error", error: { code, message, suggestion } }`, sinon dernière ligne utile. */
export function messageErreur(texte) {
  for (const ligne of texte.split("\n").reverse()) {
    if (!ligne.trim().startsWith("{")) continue;
    try {
      const { error } = JSON.parse(ligne);
      if (error?.message) return [error.code, error.message, error.suggestion].filter(Boolean).join(" — ");
    } catch {
      // ligne JSON incomplète : on continue
    }
  }
  const lignes = texte.split("\n").map((l) => l.trim()).filter((l) => l && !/^(WARN|Target|DRY RUN)/.test(l));
  return lignes.at(-1) ?? "aucun message (relancer avec « diagnostic » coché)";
}

const lister = () => readdirSync(DOSSIER).filter((f) => f.endsWith(".sql")).sort();

function principal([commande, argument]) {
  if (commande === "verifier") {
    const problemes = problemesNoms(lister());
    if (argument) {
      // Une migration déjà fusionnée a peut-être déjà tourné en production : on ajoute, on ne modifie pas.
      const modifies = execFileSync("git", ["diff", "--name-only", "--diff-filter=MRD", `${argument}...HEAD`, "--", DOSSIER], { encoding: "utf8" })
        .split("\n")
        .filter((fichier) => fichier && !CHANGEMENTS_PERMIS.has(fichier));
      for (const fichier of modifies) problemes.push(`Migration existante modifiée, renommée ou supprimée : ${fichier} (créer un nouveau fichier à la place)`);
    }
    for (const probleme of problemes) console.error(`::error::${probleme}`);
    if (problemes.length) process.exit(1);
    console.log(`${lister().length} migrations, noms et versions corrects.`);
  } else if (commande === "jusqua") {
    console.log(versionsJusqua(lister(), argument ?? "").join(" "));
  } else if (commande === "compter") {
    console.log(compterMigrations(readFileSync(argument, "utf8")));
  } else if (commande === "erreur") {
    console.log(messageErreur(process.argv.slice(3).map((f) => readFileSync(f, "utf8")).join("\n")));
  } else {
    console.error("Usage : node scripts/migrations.mjs verifier [<base>] | jusqua <version> | compter <fichier>");
    process.exit(2);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) principal(process.argv.slice(2));

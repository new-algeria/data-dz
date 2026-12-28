/**
 * Fichiers fixes de CesiumJS (calculs en arrière-plan, textures) servis depuis `/cesium/`, avec le site.
 * Pris dans `node_modules` : rien à copier dans le dépôt, et toujours la même version que le code.
 */
import { cpSync, createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";

const SOURCE = path.resolve("node_modules/@cesium/engine/Build");
/** Seulement ce que la visionneuse peut demander : ni ciel étoilé, ni étiquettes, ni orientation de la Terre. */
const INUTILES = [/IAU2006_XYS/, /SkyBox/, /maki/, /NaturalEarthII/, /moonSmall/, /waterNormals/];
const TYPES = { ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".jpg": "image/jpeg", ".png": "image/png" };

export const garde = (chemin) => !INUTILES.some((motif) => motif.test(chemin));

export function fichiersCesium() {
  let dossier = null;
  return {
    name: "fichiers-cesium",
    configResolved(config) {
      // Rien pour la build côté serveur (pages préparées) : la visionneuse n'y est jamais affichée.
      dossier = config.command === "build" && !config.build.ssr ? path.resolve(config.root, config.build.outDir) : null;
    },
    configureServer(serveur) {
      serveur.middlewares.use("/cesium", (requete, reponse, suite) => {
        const fichier = path.join(SOURCE, decodeURIComponent((requete.url ?? "").split("?")[0]));
        if (!fichier.startsWith(SOURCE) || !existsSync(fichier) || !statSync(fichier).isFile()) return suite();
        reponse.setHeader("content-type", TYPES[path.extname(fichier)] ?? "application/octet-stream");
        createReadStream(fichier).pipe(reponse);
      });
    },
    writeBundle() {
      if (dossier) cpSync(SOURCE, path.join(dossier, "cesium"), { recursive: true, filter: garde });
    },
  };
}

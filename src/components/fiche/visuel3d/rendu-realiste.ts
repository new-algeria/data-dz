import "./base-cesium";
import { Cartesian3, Cartographic, Color, Math as CesiumMath, Matrix4, Rectangle } from "@cesium/core";
import { CustomShader, DirectionalLight, LightingModel, Material, Transforms, UniformType, UrlTemplateImageryProvider, WebMercatorTilingScheme } from "@cesium/engine";
import { coteTuile, dessinerSol, morceauDuSol, solAutour, type DescriptionSol, type TracesSol } from "@/lib/sol-3d";
import type { PositionSoleil } from "@/lib/soleil";

/** Lit un fichier du modèle (`sol.json`, tuiles du sol) ; joint la session pour un modèle privé. */
export type LecteurModele = (nom: string) => Promise<Response>;

const COTE_TUILE = 512;
const NIVEAU_MAX = 19;
const TUILES_GARDEES = 80;

export const CIEL = "#C4D8E6";
const PORTEE_BRUME = 11_000;
const enVecteur = ({ red, green, blue }: Color) => new Cartesian3(red, green, blue);

/** Couche de sol de CesiumJS : chaque tuile est dessinée dans le navigateur, à la taille demandée. */
export class SolImagerie extends UrlTemplateImageryProvider {
  private readonly sol: DescriptionSol;
  private readonly lire: LecteurModele;
  private readonly tuiles = new Map<string, Promise<[ImageBitmap, TracesSol]>>();

  constructor(sol: DescriptionSol, lire: LecteurModele) {
    const grille = new WebMercatorTilingScheme();
    const [x0, y0, x1, y1] = sol.cadre;
    const coin = (x: number, y: number) => grille.tileXYToRectangle(x, y, sol.large);
    const { west, south, east, north } = Rectangle.union(coin(x0, y0), coin(x1, y1));
    // Un cheveu plus petit : sinon CesiumJS demande aussi les tuiles voisines, qui n'existent pas.
    const bornes = new Rectangle(west + 1e-8, south + 1e-8, east - 1e-8, north - 1e-8);
    super({
      url: "sol/{z}/{x}/{y}", // jamais demandée : `requestImage` est remplacée
      tilingScheme: grille,
      rectangle: bornes,
      minimumLevel: sol.large,
      maximumLevel: NIVEAU_MAX,
      tileWidth: COTE_TUILE,
      tileHeight: COTE_TUILE,
      hasAlphaChannel: false,
      enablePickFeatures: false,
    });
    this.sol = sol;
    this.lire = lire;
  }

  private source(cle: string): Promise<[ImageBitmap, TracesSol]> {
    let source = this.tuiles.get(cle);
    if (source) this.tuiles.delete(cle);
    else {
      source = Promise.all([
        this.lire(`${cle}.webp`).then((reponse) => reponse.blob()).then((image) => createImageBitmap(image)),
        this.lire(`${cle}.json`).then((reponse) => reponse.json() as Promise<TracesSol>),
      ]);
      source.catch(() => this.tuiles.delete(cle));
    }
    // La dernière lue en dernier : on oublie la plus ancienne.
    this.tuiles.set(cle, source);
    if (this.tuiles.size > TUILES_GARDEES) this.tuiles.delete(this.tuiles.keys().next().value!);
    return source;
  }

  /** Demande d'un coup le sol de la vue de départ : CesiumJS, lui, attend chaque niveau avant de demander le suivant. */
  precharger(lon: number, lat: number): void {
    for (const cle of solAutour(this.sol, lon, lat)) this.source(cle).catch(() => {});
  }

  override requestImage(x: number, y: number, niveau: number): Promise<HTMLCanvasElement> {
    return this.dessiner(x, y, niveau);
  }

  private async dessiner(x: number, y: number, niveau: number): Promise<HTMLCanvasElement> {
    const morceau = morceauDuSol(this.sol, x, y, niveau);
    if (!morceau) throw new Error("Tuile hors du modèle.");
    const [image, traces] = await this.source(morceau.cle);
    const toile = document.createElement("canvas");
    toile.width = toile.height = COTE_TUILE;
    dessinerSol(toile.getContext("2d")!, COTE_TUILE, coteTuile(y, niveau), this.sol, morceau, image, traces);
    return toile;
  }
}

/**
 * Bâtiments du mode réaliste. La couleur du toit est relevée par satellite (`toit`). Les murs, eux, sont clairs avec un
 * peu de cette teinte, et leurs fenêtres régulières (`_FACADE` : travées, étages) : une illustration, dite sous la scène.
 */
export const creerFacades = () =>
  new CustomShader({
    lightingModel: LightingModel.UNLIT,
    uniforms: {
      u_ciel: { type: UniformType.VEC3, value: enVecteur(Color.fromCssColorString(CIEL)) },
      u_portee: { type: UniformType.FLOAT, value: PORTEE_BRUME },
    },
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        // Un peu plus dense que le relevé : vu en plein soleil, un toit clair paraîtrait blanc.
        vec3 toit = pow(fsInput.metadata.toit, vec3(1.9));
        toit = clamp(mix(vec3(dot(toit, vec3(0.3, 0.59, 0.11))), toit, 1.12), 0.0, 1.0);
        vec2 repere = fsInput.attributes.facade.zw;
        vec3 position = fsInput.attributes.positionEC;
        vec3 normale = normalize(cross(dFdx(position), dFdy(position)));
        float soleil = max(dot(normale, czm_lightDirectionEC), 0.0);
        vec3 couleur = toit;
        // Le dessin du modèle réserve le blanc pur aux toits.
        if (fsInput.attributes.color_0.r < 0.96) {
          couleur = mix(vec3(0.895, 0.87, 0.815), toit, 0.16);
          vec2 pas = max(fwidth(repere), vec2(1e-4));
          vec2 dans = fract(repere);
          vec2 bord = max(pas, vec2(0.03));
          float fenetre = smoothstep(0.30, 0.30 + bord.x, dans.x) * smoothstep(0.70, 0.70 - bord.x, dans.x)
            * smoothstep(0.27, 0.27 + bord.y, dans.y) * smoothstep(0.76, 0.76 - bord.y, dans.y);
          // Trop loin pour les distinguer : leur teinte moyenne, sans scintillement.
          float loin = smoothstep(0.22, 0.6, max(pas.x, pas.y));
          float murAvecFenetres = step(1e-4, max(pas.x - 1e-4, abs(repere.x)));
          fenetre = mix(fenetre, 0.19, loin) * murAvecFenetres;
          couleur = mix(couleur, vec3(0.28, 0.32, 0.37), fenetre * 0.62);
          couleur *= mix(0.86, 1.0, clamp(repere.y, 0.0, 1.0));
          couleur *= 0.64 + 0.42 * soleil;
        } else couleur *= 0.78 + 0.22 * soleil;
        couleur = mix(couleur, u_ciel, 1.0 - exp(-pow(length(position) / u_portee, 2.0)));
        material.diffuse = czm_gammaCorrect(couleur);
      }`,
  });

/** Vers le soleil, depuis un point de la Terre. */
export function versSoleil(centre: Cartesian3, { azimut, hauteur }: PositionSoleil): Cartesian3 {
  const [a, h] = [CesiumMath.toRadians(azimut), CesiumMath.toRadians(hauteur)];
  const local = new Cartesian3(Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h));
  return Matrix4.multiplyByPointAsVector(Transforms.eastNorthUpToFixedFrame(centre), local, new Cartesian3());
}

/** Lumière du soleil. Le mode réaliste garde un soleil fixe, qui ne dépend ni de l'heure ni de la saison. */
export const soleil = (centre: Cartesian3, position: PositionSoleil): DirectionalLight =>
  new DirectionalLight({ direction: Cartesian3.negate(versSoleil(centre, position), new Cartesian3()) });

/** Brume légère au loin, sur le sol : elle fond le bord du modèle dans le ciel. Les bâtiments ont la même. */
export const creerBrume = () =>
  new Material({
    translucent: false,
    fabric: {
      uniforms: { ciel: Color.fromCssColorString(CIEL), portee: PORTEE_BRUME },
      source: `
        czm_material czm_getMaterial(czm_materialInput entree) {
          czm_material sol = czm_getDefaultMaterial(entree);
          sol.diffuse = ciel.rgb;
          sol.alpha = 1.0 - exp(-pow(length(entree.positionToEyeEC) / portee, 2.0));
          return sol;
        }`,
    },
  });

/** Portée de la brume selon l'altitude : de haut, la ville entière reste lisible. */
export const porteeBrume = (camera: Cartesian3): number => PORTEE_BRUME + 3 * Math.max(0, Cartographic.fromCartesian(camera).height);

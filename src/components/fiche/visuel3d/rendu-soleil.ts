import "./base-cesium";
import { Cartesian3, Color, Ray, type PerspectiveFrustum } from "@cesium/core";
import { CustomShader, LightingModel, PostProcessStage, type Camera, type Scene, type ShadowMap } from "@cesium/engine";
import type { PositionSoleil } from "@/lib/soleil";
import { versSoleil } from "./rendu-realiste";

/** Lumière qui reste à l'ombre. */
export const OMBRE = 0.5;
/** Fond de carte clair, à toute heure : les ombres doivent se lire dessus, et les noms des rues aussi. */
export const REGLAGES_SOLEIL = { saturation: 0.45, brightness: 1.1, contrast: 0.75 } as const;
const CIELS: [hauteur: number, ciel: string, lumiere: string][] = [
  [0, "#E9A27C", "#FFC59A"],
  [8, "#F0CFAE", "#FFDDB8"],
  [22, "#CFE0EA", "#FFF6E8"],
  [90, "#C3DBEC", "#FFFFFF"],
];

/** Couleurs du ciel et de la lumière : orangées quand le soleil est bas. */
export function couleursSoleil(hauteur: number): { ciel: Color; lumiere: Color } {
  const suivant = Math.max(1, CIELS.findIndex(([seuil]) => hauteur <= seuil));
  const [avant, apres] = [CIELS[suivant - 1], CIELS[suivant]];
  const part = Math.min(1, Math.max(0, (hauteur - avant[0]) / (apres[0] - avant[0])));
  const melange = (i: 1 | 2) => Color.lerp(Color.fromCssColorString(avant[i]), Color.fromCssColorString(apres[i]), part, new Color());
  return { ciel: melange(1), lumiere: melange(2) };
}

/** Volumes unis, plus clairs face au soleil ; les ombres portées s'y ajoutent. La couleur vient du style. */
export const creerVolumes = () =>
  new CustomShader({
    lightingModel: LightingModel.UNLIT,
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        vec3 position = fsInput.attributes.positionEC;
        vec3 normale = normalize(cross(dFdx(position), dFdy(position)));
        float face = dot(normale, czm_lightDirectionEC);
        // Une façade tournée à l'opposé du soleil reçoit en plus l'ombre portée : elle part de plus clair, et deux
        // façades à l'ombre restent distinctes l'une de l'autre.
        vec3 monde = czm_inverseViewRotation * normale;
        float ombre = 1.28 + 0.16 * dot(monde, normalize(vec3(0.6, -0.5, 0.4)));
        material.diffuse = czm_gammaCorrect(vec3(1.0)) * mix(ombre, 0.8 + 0.2 * sqrt(max(face, 0.0)), smoothstep(-0.02, 0.06, face));
      }`,
  });

/** Dernière touche : ombres un peu bleues, lumière à la couleur du soleil. */
export const creerTeinte = (lumiere: () => Color) =>
  new PostProcessStage({
    uniforms: { lumiere },
    fragmentShader: `
      uniform sampler2D colorTexture;
      uniform vec4 lumiere;
      in vec2 v_textureCoordinates;
      void main() {
        vec3 couleur = texture(colorTexture, v_textureCoordinates).rgb;
        float clarte = dot(couleur, vec3(0.3, 0.59, 0.11));
        vec3 ombre = couleur * vec3(0.86, 0.97, 1.22) + vec3(0.03, 0.05, 0.1);
        out_FragColor = vec4(mix(ombre, couleur * lumiere.rgb, smoothstep(0.3, 0.78, clarte)), 1.0);
      }`,
  });

const MARGE = 0.0015;
/** Sans cette marge, les murs et les toits éclairés de biais se rayent de leur propre ombre. */
export function reglerMarges(ombres: ShadowMap): void {
  const { _primitiveBias: marge } = ombres as unknown as { _primitiveBias?: { depthBias: number } };
  if (marge) marge.depthBias = MARGE;
}

/** Distance du point le plus lointain à l'écran : inutile de calculer des ombres au-delà. */
export function porteeOmbres({ positionCartographic, pitch, frustum }: Camera): number {
  const haut = pitch + ((frustum as PerspectiveFrustum).fovy ?? 0.6) / 2;
  return Math.min(9_000, Math.max(300, (positionCartographic.height * 1.1) / Math.sin(Math.max(0.08, -haut))));
}

type SceneRayon = Scene & { pickFromRay?: (rayon: Ray, exclus?: unknown[], largeur?: number) => { object?: unknown } | undefined };

/** Ce point voit-il le soleil ? Un rayon part vers lui : le premier bâtiment touché fait de l'ombre. */
export function voitSoleil(scene: Scene, point: Cartesian3, position: PositionSoleil): boolean {
  const direction = versSoleil(point, position);
  // Un peu au-dessus du sol ou du toit, pour ne pas toucher la surface elle-même.
  const normale = Cartesian3.normalize(point, new Cartesian3());
  const depart = Cartesian3.add(point, Cartesian3.multiplyByScalar(normale, 1.2, new Cartesian3()), new Cartesian3());
  return !(scene as SceneRayon).pickFromRay?.(new Ray(depart, direction), [], 0.2)?.object;
}

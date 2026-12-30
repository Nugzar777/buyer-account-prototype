import { DoubleSide, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import type { MeshPhysicalMaterialParameters } from 'three';

export const COLORS = {
  plastic: '#D2672E',
  seal: '#121516',
  lid: '#1D2427',
  carton: '#C9A27A',
  tray: '#3B454A',
  floor: '#262D31',
  cover: '#3D474C',
  accent: '#5FE8C0',
} as const;

export type Paint = 'plastic' | 'seal' | 'lid' | 'carton';
export type PaintSet = Record<Paint, MeshStandardMaterial>;

const NOISE = `
varying vec3 vGrain;
float grainHash(vec3 p) { p = fract(p * .3183 + .1) * 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float grain(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3. - 2. * f);
  vec4 low = vec4(grainHash(i), grainHash(i + vec3(1, 0, 0)), grainHash(i + vec3(0, 1, 0)), grainHash(i + vec3(1, 1, 0)));
  vec4 high = vec4(grainHash(i + vec3(0, 0, 1)), grainHash(i + vec3(1, 0, 1)), grainHash(i + vec3(0, 1, 1)), grainHash(i + vec3(1)));
  vec4 slice = mix(low, high, f.z);
  return mix(mix(slice.x, slice.y, f.x), mix(slice.z, slice.w, f.x), f.y);
}`;

/** Полуматовый материал с лёгкой неровностью блеска: идеально гладкий пластик выглядит игрушкой. */
export function semiMatte(parameters: MeshPhysicalMaterialParameters): MeshPhysicalMaterial {
  const material = new MeshPhysicalMaterial(parameters);
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrain;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGrain = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${NOISE}`)
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor *= .88 + .22 * grain(vGrain * vec3(2.2, 5., 5.));',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.rgb *= .965 + .06 * grain(vGrain * 1.7 + 4.);',
      );
  };
  return material;
}

/** У каждого товара свой набор: при наведении светится только он. */
export function createPaints(): PaintSet {
  return {
    plastic: semiMatte({ color: COLORS.plastic, roughness: 0.4, side: DoubleSide, emissive: '#FF9A4D', emissiveIntensity: 0 }),
    seal: new MeshStandardMaterial({ color: COLORS.seal, roughness: 0.62 }),
    lid: semiMatte({ color: COLORS.lid, roughness: 0.6 }),
    carton: semiMatte({ color: COLORS.carton, roughness: 0.85 }),
  };
}

export function setGlow(paints: PaintSet, glow: number): void {
  paints.plastic.emissiveIntensity = glow * 0.16;
}

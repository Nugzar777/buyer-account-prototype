import { ExtrudeGeometry, Group, Mesh, Path, PlaneGeometry, ShadowMaterial, Shape } from 'three';
import type { TrayLayout } from './layout';
import { COLORS, semiMatte } from './materials';
import { roundedRect, slab } from './shapes';

export const TRAY_HEIGHT = 0.3;
export const FLOOR_HEIGHT = 0.17;

const BEVEL = 0.05;

export interface Tray {
  frame: Mesh;
  floor: Mesh;
  group: Group;
}

/** Поддон: цельная плита с вырезом под каждую позицию и дно под ней. */
export function buildTray({ width, depth, cells }: TrayLayout): Tray {
  const outline = roundedRect(new Shape(), { width, depth }, 0.46);
  for (const cell of cells) outline.holes.push(roundedRect(new Path(), cell, 0.26));
  const plate = new ExtrudeGeometry(outline, {
    depth: TRAY_HEIGHT - BEVEL * 2,
    bevelSize: BEVEL,
    bevelThickness: BEVEL,
    bevelSegments: 4,
    curveSegments: 14,
  })
    .rotateX(Math.PI / 2)
    .translate(0, TRAY_HEIGHT - BEVEL, 0);
  const frame = new Mesh(plate, semiMatte({ color: COLORS.tray, roughness: 0.44, metalness: 0.55 }));
  frame.castShadow = true;
  frame.receiveShadow = true;

  const floor = new Mesh(
    slab(width - 0.1, FLOOR_HEIGHT, depth - 0.1, 0.4),
    semiMatte({ color: COLORS.floor, roughness: 0.62, metalness: 0.35 }),
  );
  floor.position.y = FLOOR_HEIGHT / 2;
  floor.receiveShadow = true;
  return { frame, floor, group: new Group().add(frame, floor) };
}

/** Невидимая плоскость вокруг поддона, на которой видна только его тень. */
export function buildGround(): Mesh {
  const material = new ShadowMaterial({ color: '#02191C', opacity: 0.42 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '( 1.0 - getShadowMask() )',
      'smoothstep( 0.08, 1.0, 1.0 - getShadowMask() )',
    );
  };
  const ground = new Mesh(new PlaneGeometry(120, 80), material);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  ground.renderOrder = -1;
  return ground;
}

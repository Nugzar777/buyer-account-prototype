import {
  Color,
  DoubleSide,
  ExtrudeGeometry,
  GreaterDepth,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  ShaderMaterial,
  Shape,
  Vector2,
} from 'three';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { buildItem } from './item';
import type { Cell } from './layout';
import { COLORS, createPaints, semiMatte, setGlow } from './materials';
import { edgesWithoutDiagonals, roundedRect, SKETCH } from './shapes';
import { FLOOR_HEIGHT, TRAY_HEIGHT } from './tray';

/** Что происходит с позицией, для которой ещё нет точного товара. */
export type OpenState = 'searching' | 'offered' | 'accepted' | 'declined';

const PARTS = ['outline', 'marked', 'arrived', 'seated', 'closed'] as const;
type Progress = Record<(typeof PARTS)[number], number>;

/** Какие части места видны в каждом состоянии: 0 нет, 1 полностью. */
const TARGETS = {
  searching: { outline: 1, marked: 1, arrived: 0, seated: 0, closed: 0 },
  offered: { outline: 0, marked: 1, arrived: 1, seated: 0, closed: 0 },
  accepted: { outline: 0, marked: 0, arrived: 1, seated: 1, closed: 0 },
  declined: { outline: 0, marked: 0, arrived: 0, seated: 0, closed: 1 },
} as const satisfies Record<OpenState, Progress>;

const TRANSITION_SECONDS = 0.4;
const easeOut = (value: number): number => 1 - (1 - value) ** 3;

function extrude(shape: Shape, depth: number): ExtrudeGeometry {
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 14 });
}

type Uniform = { value: number };

function glassMaterial(opacity: Uniform, glow: Uniform): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { color: { value: new Color(COLORS.accent) }, opacity, glow },
    vertexShader: `varying vec3 vNormalView; varying vec3 vEye;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.);
        vNormalView = normalize(normalMatrix * normal);
        vEye = normalize(-view.xyz);
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `uniform vec3 color; uniform float opacity; uniform float glow; varying vec3 vNormalView; varying vec3 vEye;
      void main() {
        float rim = 1. - abs(dot(normalize(vNormalView), normalize(vEye)));
        gl_FragColor = vec4(color, clamp(.05 + .20 * pow(rim, 1.6) + .12 * glow, 0., 1.) * opacity);
        #include <colorspace_fragment>
      }`,
  });
}

function plateMaterial(cell: Cell, opacity: Uniform): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      color: { value: new Color(COLORS.accent) },
      extent: { value: new Vector2(cell.width / 2, cell.depth / 2) },
      opacity,
    },
    vertexShader: 'varying vec2 vPlace; void main() { vPlace = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 color; uniform vec2 extent; uniform float opacity; varying vec2 vPlace;
      void main() {
        vec2 inside = extent - abs(vPlace);
        gl_FragColor = vec4(color, (.10 + .38 * exp(-min(inside.x, inside.y) * 3.2)) * opacity);
        #include <colorspace_fragment>
      }`,
  });
}

/** Место позиции без точного товара: контур, пока ищем; замена над местом, когда предложена; крышка, если отказались. */
export class OpenPlace {
  readonly group = new Group();
  /** Светится и прозрачно, поэтому не отбрасывает затенение. */
  readonly lightOnly = new Group();
  private readonly glassOpacity: Uniform = { value: 1 };
  private readonly glassGlow: Uniform = { value: 0 };
  private readonly plateOpacity: Uniform = { value: 1 };
  private readonly glass = glassMaterial(this.glassOpacity, this.glassGlow);
  private readonly nearLines: LineMaterial;
  private readonly farLines: LineMaterial;
  private readonly halo: MeshStandardMaterial;
  private readonly outline: Group;
  private readonly marks = new Group();
  private readonly replacement: Group;
  private readonly replacementPaints = createPaints();
  private readonly cover: Mesh;
  private progress: Progress;
  private target: Progress;

  constructor(names: { asked: string; replacement: string }, cell: Cell, state: OpenState, thinLines: boolean) {
    this.nearLines = new LineMaterial({ color: COLORS.accent, linewidth: thinLines ? 1 : 1.5, transparent: true });
    this.farLines = new LineMaterial({
      color: COLORS.accent,
      linewidth: 1,
      transparent: true,
      depthFunc: GreaterDepth,
      depthWrite: false,
    });
    this.target = TARGETS[state];
    this.progress = { ...this.target };

    this.outline = this.buildOutline(names.asked, cell);
    this.outline.position.y = FLOOR_HEIGHT;

    const glow = extrude(roundedRect(new Shape(), { width: cell.width + 0.02, depth: cell.depth + 0.02 }, 0.34), 0.03);
    const plate = new Mesh(glow.rotateX(Math.PI / 2), plateMaterial(cell, this.plateOpacity));
    plate.position.y = FLOOR_HEIGHT + 0.008;
    plate.renderOrder = 2;

    this.halo = new MeshStandardMaterial({
      color: COLORS.accent,
      emissive: COLORS.accent,
      emissiveIntensity: 0.75,
      roughness: 0.5,
      transparent: true,
    });
    const ring = roundedRect(new Shape(), { width: cell.width + 0.1, depth: cell.depth + 0.1 }, 0.31);
    ring.holes.push(roundedRect(new Path(), { width: cell.width + 0.005, depth: cell.depth + 0.005 }, 0.262));
    const halo = new Mesh(extrude(ring, 0.02).rotateX(Math.PI / 2), this.halo);
    halo.position.y = TRAY_HEIGHT + 0.012;
    this.marks.add(plate, halo);
    this.lightOnly.add(this.outline, this.marks);

    this.replacement = buildItem(names.replacement, cell, this.replacementPaints);
    this.cover = this.buildCover(cell);
    this.group.add(this.lightOnly, this.replacement, this.cover);
    this.group.position.set(cell.x, 0, cell.z);
  }

  setState(state: OpenState, instantly: boolean): void {
    this.target = TARGETS[state];
    if (instantly) this.progress = { ...this.target };
  }

  /** Возвращает true, пока что-то движется. */
  advance(seconds: number): boolean {
    let moving = false;
    for (const part of PARTS) {
      const [now, target] = [this.progress[part], this.target[part]];
      if (now === target) continue;
      moving = true;
      // Крышка опускается, только когда предложенная замена уже убрана.
      if (part === 'closed' && target > now && this.progress.arrived > 0.05) continue;
      const step = seconds / TRANSITION_SECONDS;
      this.progress[part] = target > now ? Math.min(target, now + step) : Math.max(target, now - step);
    }
    return moving;
  }

  /** born: от 0 до 1, проявление контура после того, как остальные товары встали на места. */
  pose(born: number, glow: number): void {
    const { outline, marked, arrived, seated, closed } = this.progress;
    const outlineOpacity = outline * born;
    this.nearLines.opacity = outlineOpacity * 0.95;
    this.farLines.opacity = outlineOpacity * 0.22;
    this.outline.visible = outlineOpacity > 0.01;
    this.glassOpacity.value = outlineOpacity;
    this.glassGlow.value = glow;

    const markOpacity = marked * born;
    this.plateOpacity.value = markOpacity;
    this.halo.opacity = markOpacity;
    this.marks.visible = markOpacity > 0.01;

    const above = 1 - easeOut(seated);
    this.replacement.visible = arrived > 0.01;
    this.replacement.position.set(
      0.05 * above,
      FLOOR_HEIGHT + (0.62 + (1 - easeOut(arrived)) * 2.4) * above + glow * 0.42 * (1 - above),
      0.34 * above,
    );
    this.replacement.rotation.x = 0.1 * above;
    setGlow(this.replacementPaints, glow);

    this.cover.visible = closed > 0.01;
    this.cover.position.y = TRAY_HEIGHT - 0.015 + (1 - easeOut(closed)) * 2.2;
  }

  private buildCover(cell: Cell): Mesh {
    const shape = roundedRect(new Shape(), { width: cell.width - 0.1, depth: cell.depth - 0.1 }, 0.3);
    const geometry = new ExtrudeGeometry(shape, { depth: 0.05, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 12 });
    const cover = new Mesh(geometry.rotateX(Math.PI / 2), semiMatte({ color: COLORS.cover, roughness: 0.6, metalness: 0.4 }));
    cover.castShadow = true;
    cover.receiveShadow = true;
    return cover;
  }

  /** Контур: редкая сетка того же товара. Невидимая поверхность прячет дальние линии, их видно слабее. */
  private buildOutline(name: string, cell: Cell): Group {
    const hidden = new MeshBasicMaterial({
      colorWrite: false,
      side: DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 2,
      polygonOffsetUnits: 2,
    });
    const outline = buildItem(name, cell, { plastic: hidden, seal: hidden, lid: hidden, carton: hidden }, SKETCH);
    const meshes: Mesh[] = [];
    outline.traverse((object) => {
      if (object instanceof Mesh) meshes.push(object);
    });
    for (const mesh of meshes) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.renderOrder = 3;
      const lines = new LineSegmentsGeometry().setPositions(edgesWithoutDiagonals(mesh.geometry));
      const layers = [new LineSegments2(lines, this.farLines), new LineSegments2(lines, this.nearLines), new Mesh(mesh.geometry, this.glass)];
      layers.forEach((layer, index) => {
        layer.renderOrder = 4 + index;
        mesh.add(layer);
      });
    }
    return outline;
  }
}

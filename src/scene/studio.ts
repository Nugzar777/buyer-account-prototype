import {
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
} from 'three';
import type { Texture, WebGLRenderer } from 'three';
import type { TrayLayout } from './layout';

interface Lamp {
  position: [number, number, number];
  size: [number, number];
  power: number;
  color?: string;
}

const LAMPS: readonly Lamp[] = [
  { position: [-5, 18, -6], size: [22, 16], power: 2.5, color: '#FFF7EC' },
  { position: [9, 16, 8], size: [14, 12], power: 1.1 },
  { position: [0, 5, -20], size: [38, 3], power: 5.5, color: '#F2FBFF' },
  { position: [-20, 6, 3], size: [14, 8], power: 1.6, color: '#FFF1E2' },
  { position: [20, 6, 0], size: [12, 8], power: 1.3, color: '#E2F4FF' },
  { position: [0, 4, 20], size: [34, 6], power: 0.7 },
];

/** Отражения для материалов: студия из светящихся плоскостей, поэтому файл с окружением не нужен. */
export function studioReflections(renderer: WebGLRenderer): Texture {
  const studio = new Scene();
  const walls = new MeshBasicMaterial({ color: new Color('#8FA3A3').multiplyScalar(0.42), side: BackSide });
  studio.add(new Mesh(new BoxGeometry(44, 44, 44), walls));
  for (const { position, size, power, color = '#FFFFFF' } of LAMPS) {
    const glow = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide });
    const lamp = new Mesh(new PlaneGeometry(...size), glow);
    lamp.position.set(...position);
    lamp.lookAt(0, 0, 0);
    studio.add(lamp);
  }
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(studio, 0.05, 0.1, 100);
  generator.dispose();
  return texture;
}

export function studioLights({ width, depth }: TrayLayout, shadowSize: number): Group {
  const reach = Math.max(width, depth) * 0.62;
  const sun = new DirectionalLight('#FFF6EA', 2.3);
  sun.position.set(-6, 14, -5.5);
  sun.target.position.set(0, 0, 0.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, {
    left: -reach * 1.25,
    right: reach * 1.25,
    top: reach * 1.2,
    bottom: -reach * 1.2,
    near: 1,
    far: 34,
  });
  sun.shadow.radius = Math.max(3, (18 * shadowSize) / 4096);
  sun.shadow.blurSamples = 10;
  sun.shadow.bias = -0.002;
  sun.shadow.normalBias = 0.06;

  const fill = new DirectionalLight('#EAF6F4', 0.45);
  fill.position.set(3, 4, 14);
  return new Group().add(sun, sun.target, fill);
}

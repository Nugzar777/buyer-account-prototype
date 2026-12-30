import { PerspectiveCamera, Vector3 } from 'three';
import type { TrayLayout } from './layout';

const YAW = 0.1;
const PITCH = 0.74;
const MARGIN = 0.05;
const TALLEST_ITEM = 1.15;

/** Камера сама находит расстояние, при котором поддон целиком входит в блок любой формы. */
export class TrayCamera {
  readonly camera = new PerspectiveCamera(20, 1, 1, 160);
  private readonly corners: Vector3[];
  private readonly centre = new Vector3(0, 0, 0.3);
  private distance = 30;

  constructor({ width, depth }: TrayLayout) {
    this.corners = [-width / 2, width / 2].flatMap((x) =>
      [-depth / 2, depth / 2].flatMap((z) => [0, TALLEST_ITEM].map((y) => new Vector3(x, y, z))),
    );
  }

  /** x и y от -1 до 1: лёгкий поворот вслед за курсором. */
  aim(x = 0, y = 0): void {
    const yaw = YAW + x * 0.09;
    const pitch = PITCH - y * 0.045;
    this.camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(this.distance)
      .add(this.centre);
    this.camera.lookAt(this.centre);
    this.camera.updateMatrixWorld();
  }

  fit(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    const slope = Math.tan((this.camera.fov * Math.PI) / 360);
    for (let step = 0; step < 14; step++) {
      this.aim();
      const seen = this.corners.map((corner) => corner.clone().project(this.camera));
      const [left, right] = [Math.min(...seen.map((p) => p.x)), Math.max(...seen.map((p) => p.x))];
      const [bottom, top] = [Math.min(...seen.map((p) => p.y)), Math.max(...seen.map((p) => p.y))];
      const reach = this.distance * slope;
      this.centre
        .addScaledVector(new Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion), ((left + right) / 2) * reach * aspect)
        .addScaledVector(new Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion), ((bottom + top) / 2) * reach);
      this.distance *= Math.max((right - left) / 2, (top - bottom) / 2) / (1 - MARGIN);
    }
  }
}

import { BufferGeometry, ExtrudeGeometry, Float32BufferAttribute, LatheGeometry, Shape, Vector2, Vector3 } from 'three';
import type { Path } from 'three';

export type Point = readonly [along: number, radius: number];

/** Подробность сетки: гладкая для товара, редкая для контура ещё не найденного. */
export interface Detail {
  turn: number;
  bevel: number;
  arc: number;
  ring: number;
  branchRing: number;
  fillet: number;
}

export const SMOOTH: Detail = { turn: 72, bevel: 4, arc: 28, ring: 56, branchRing: 96, fillet: 14 };
export const SKETCH: Detail = { turn: 18, bevel: 0, arc: 5, ring: 18, branchRing: 18, fillet: 2 };

const WALL = 0.94;

const towards = (from: Point, to: Point, distance: number): Point => {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return [from[0] + ((to[0] - from[0]) / length) * distance, from[1] + ((to[1] - from[1]) / length) * distance];
};

/** Скругляет углы профиля, чтобы кромки ловили свет. */
function soften(profile: readonly Point[], radius: number, steps: number): readonly Point[] {
  if (steps === 0) return profile;
  return profile.flatMap((corner, index) => {
    const before = profile[index - 1];
    const after = profile[index + 1];
    if (!before || !after) return [corner];
    const reach = Math.min(
      radius,
      Math.hypot(before[0] - corner[0], before[1] - corner[1]) * 0.45,
      Math.hypot(after[0] - corner[0], after[1] - corner[1]) * 0.45,
    );
    const start = towards(corner, before, reach);
    const end = towards(corner, after, reach);
    return Array.from({ length: steps + 1 }, (_, step): Point => {
      const t = step / steps;
      const blend = (axis: 0 | 1): number => (1 - t) ** 2 * start[axis] + 2 * (1 - t) * t * corner[axis] + t ** 2 * end[axis];
      return [blend(0), blend(1)];
    });
  });
}

/** Тело вращения вокруг оси X. */
export function revolve(profile: readonly Point[], detail: Detail, bevel = 0.035): BufferGeometry {
  const points = soften(profile, bevel, detail.bevel).map(([along, radius]) => new Vector2(Math.max(radius, 1e-4), along));
  return new LatheGeometry(points, detail.turn).rotateZ(-Math.PI / 2);
}

export function tube(from: number, to: number, radius: number, detail: Detail): BufferGeometry {
  const inner = radius * WALL;
  const middle = (from + to) / 2;
  return revolve([[middle, inner], [from, inner], [from, radius], [to, radius], [to, inner], [middle, inner]], detail);
}

/** Гладкий конец трубы с заводской фаской. */
export function spigot(from: number, to: number, radius: number, detail: Detail): BufferGeometry {
  const inner = radius * WALL;
  const middle = (from + to) / 2;
  const profile: Point[] = [
    [middle, inner], [from, inner], [from, radius * 0.955], [from + radius * 0.26, radius], [to, radius], [to, inner], [middle, inner],
  ];
  return revolve(profile, detail, 0.02);
}

/** Раструб с валиком под кольцо. Устье в нуле, изделие уходит в минус по X. */
export function socket(radius: number, length: number, detail: Detail): BufferGeometry {
  const lip = radius * 1.015;
  const outer = radius * 1.13;
  const ridge = radius * 1.25;
  if (detail.bevel === 0) {
    return revolve([[-length * 0.4, lip], [0, lip], [0, outer], [-length * 0.3, ridge], [-length * 0.62, outer], [-length - 0.13, radius]], detail);
  }
  const profile: Point[] = [
    [-length * 0.5, lip], [0, lip], [0, outer],
    [-length * 0.16, outer], [-length * 0.21, ridge], [-length * 0.41, ridge], [-length * 0.46, outer],
    [-length, outer], [-length - 0.13, radius * 0.99], [-length - 0.3, radius * 0.985],
    [-length - 0.3, radius * WALL], [-length * 0.5, radius * WALL],
  ];
  return revolve(profile, detail, 0.045);
}

function surface(positions: number[], indices: number[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Треугольники сетки rows × columns, вершины которой идут подряд начиная с first. */
function grid(rows: number, columns: number, first: number, inward = false): number[] {
  const indices: number[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = first + row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(...(inward ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1]));
    }
  }
  return indices;
}

/** Отвод: круглое сечение вдоль дуги, стенка снаружи и внутри. */
export function elbow(radius: number, bendRadius: number, angle: number, detail: Detail): BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const wall of [radius, radius * WALL]) {
    indices.push(...grid(detail.arc, detail.ring, positions.length / 3, wall < radius));
    for (let step = 0; step <= detail.arc; step++) {
      const along = (angle * step) / detail.arc;
      for (let corner = 0; corner <= detail.ring; corner++) {
        const around = (2 * Math.PI * corner) / detail.ring;
        const reach = bendRadius + wall * Math.cos(around);
        positions.push(reach * Math.cos(along), reach * Math.sin(along), wall * Math.sin(around));
      }
    }
  }
  return surface(positions, indices);
}

interface Branch {
  mainRadius: number;
  radius: number;
  direction: Vector3;
  length: number;
  fillet: number;
}

/** Ответвление: начинается точно на линии пересечения с трубой и отходит плавной галтелью. */
export function branch({ mainRadius, radius, direction, length, fillet }: Branch, detail: Detail): BufferGeometry {
  const up = new Vector3(0, 1, 0);
  const side = new Vector3().crossVectors(direction, up);
  const steepness = direction.y ** 2 + direction.z ** 2;
  // Точка на ответвлении и расстояние вдоль него до поверхности основной трубы.
  const meet = (around: number, reach: number): { origin: Vector3; distance: number } => {
    const origin = up.clone().multiplyScalar(reach * Math.cos(around)).addScaledVector(side, reach * Math.sin(around));
    const b = 2 * (origin.y * direction.y + origin.z * direction.z);
    const c = origin.y ** 2 + origin.z ** 2 - mainRadius ** 2;
    return { origin, distance: (-b + Math.sqrt(Math.max(b * b - 4 * steepness * c, 0))) / (2 * steepness) };
  };
  const positions: number[] = [];
  for (let row = 0; row <= detail.fillet + 1; row++) {
    const turn = (Math.min(row / detail.fillet, 1) * Math.PI) / 2;
    const widen = fillet * (1 - Math.sin(turn));
    const lift = fillet * (1 - Math.cos(turn));
    for (let column = 0; column <= detail.branchRing; column++) {
      const { origin, distance } = meet((2 * Math.PI * column) / detail.branchRing, Math.min(radius + widen, mainRadius * 0.995));
      const along = row > detail.fillet ? Math.max(length, distance + fillet) : distance + lift - 0.012;
      positions.push(...origin.addScaledVector(direction, along).toArray());
    }
  }
  const geometry = surface(positions, grid(detail.fillet + 1, detail.branchRing, 0));
  closeSeam(geometry, detail.branchRing);
  return geometry;
}

/** Нормали первой и последней вершины кольца совпадают, иначе на детали виден шов. */
function closeSeam(geometry: BufferGeometry, columns: number): void {
  const normals = geometry.getAttribute('normal');
  for (let first = 0; first < normals.count; first += columns + 1) {
    const last = first + columns;
    const shared = new Vector3().fromBufferAttribute(normals, first).add(new Vector3().fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, shared.x, shared.y, shared.z);
    normals.setXYZ(last, shared.x, shared.y, shared.z);
  }
}

/** Прямоугольник с круглыми углами вокруг точки, по которому тянутся поддон, ячейки и плашки. */
export function roundedRect<T extends Path>(path: T, area: { x?: number; z?: number; width: number; depth: number }, radius: number): T {
  const { x = 0, z = 0, width, depth } = area;
  const [left, right, top, bottom] = [x - width / 2, x + width / 2, z - depth / 2, z + depth / 2];
  path.moveTo(left + radius, top);
  path.lineTo(right - radius, top);
  path.absarc(right - radius, top + radius, radius, -Math.PI / 2, 0);
  path.lineTo(right, bottom - radius);
  path.absarc(right - radius, bottom - radius, radius, 0, Math.PI / 2);
  path.lineTo(left + radius, bottom);
  path.absarc(left + radius, bottom - radius, radius, Math.PI / 2, Math.PI);
  path.lineTo(left, top + radius);
  path.absarc(left + radius, top + radius, radius, Math.PI, Math.PI * 1.5);
  return path;
}

/** Плита со скруглёнными углами и фаской, центр в нуле. */
export function slab(width: number, height: number, depth: number, radius: number): BufferGeometry {
  const bevel = 0.04;
  const thickness = height - bevel * 2;
  const outline = roundedRect(new Shape(), { width, depth }, radius);
  return new ExtrudeGeometry(outline, { depth: thickness, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 8 })
    .translate(0, 0, -thickness / 2)
    .rotateX(-Math.PI / 2);
}

/** Рёбра сетки без диагоналей: пары точек для линий контура. */
export function edgesWithoutDiagonals(source: BufferGeometry): number[] {
  const position = (source.index ? source.toNonIndexed() : source).getAttribute('position');
  const lines: number[] = [];
  for (let first = 0; first < position.count; first += 3) {
    const [a, b, c] = [0, 1, 2].map((offset) => new Vector3().fromBufferAttribute(position, first + offset));
    if (!a || !b || !c) continue;
    const sides = [[a, b], [b, c], [c, a]] as const;
    const lengths = sides.map(([from, to]) => from.distanceTo(to));
    const diagonal = lengths.indexOf(Math.max(...lengths));
    sides.forEach(([from, to], index) => {
      if (index !== diagonal && from.distanceTo(to) > 0.05) lines.push(...from.toArray(), ...to.toArray());
    });
  }
  return lines;
}

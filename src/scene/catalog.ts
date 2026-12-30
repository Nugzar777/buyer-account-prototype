import { CylinderGeometry, TorusGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { Paint } from './materials';
import { branch, elbow, revolve, slab, socket, spigot, tube } from './shapes';
import type { Detail } from './shapes';

/** Часть товара: ось X геометрии поворачивается вдоль along и ставится в точку at. */
export interface Part {
  geometry: BufferGeometry;
  at: Vector3;
  along: Vector3;
  paint: Paint;
}

interface Model {
  /** Сколько места просит на поддоне относительно соседей. */
  space: number;
  /** Поворот на поддоне, радианы. */
  turn: number;
  /** Собран стоя и ложится набок. */
  lying?: boolean;
  parts: (detail: Detail) => Part[];
}

const X = new Vector3(1, 0, 0);
const at = (x = 0, y = 0, z = 0): Vector3 => new Vector3(x, y, z);

const part = (geometry: BufferGeometry, place = at(), along = X, paint: Paint = 'plastic'): Part => ({
  geometry,
  at: place,
  along,
  paint,
});

const seal = (radius: number, mouth: Vector3, along: Vector3): Part =>
  part(new TorusGeometry(radius * 1.055, 0.03, 10, 56).rotateY(Math.PI / 2), mouth.clone().addScaledVector(along, -0.012), along, 'seal');

interface Socket {
  radius: number;
  mouth: Vector3;
  along?: Vector3;
  length?: number;
}

const socketWithSeal = ({ radius, mouth, along = X, length = radius * 1.4 }: Socket, detail: Detail): Part[] => [
  part(socket(radius, length, detail), mouth, along),
  seal(radius, mouth, along),
];

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

function pipe(radius: number, length: number): Model {
  return {
    space: 2.5,
    turn: 0,
    parts: (detail) => [
      part(spigot(-length / 2, length / 2 - radius * 1.3, radius, detail)),
      ...socketWithSeal({ radius, mouth: at(length / 2) }, detail),
    ],
  };
}

function bend(degrees: number): Model {
  const radius = 0.46;
  const steep = degrees > 60;
  const angle = radians(degrees);
  const curve = radius * (steep ? 1.75 : 2.6);
  const end = at(curve * Math.cos(angle), curve * Math.sin(angle));
  return {
    space: 1.35,
    turn: steep ? -0.12 : -1.12,
    lying: true,
    parts: (detail) => [
      part(elbow(radius, curve, angle, detail)),
      ...socketWithSeal({ radius, mouth: at(curve, -radius * 1.45), along: at(0, -1) }, detail),
      part(spigot(-radius * (steep ? 0.95 : 1.1), 0, radius, detail), end, at(Math.sin(angle), -Math.cos(angle))),
    ],
  };
}

function tee(radius: number, branchRadius: number, degrees: number): Model {
  const half = 1.05;
  const direction = at(-Math.cos(radians(degrees)), 0, Math.sin(radians(degrees)));
  const length = radius * 2.75;
  return {
    space: 1.55,
    turn: -0.1,
    parts: (detail) => [
      part(tube(-half, half * 1.05, radius, detail)),
      ...socketWithSeal({ radius, mouth: at(-half - 0.45), along: at(-1) }, detail),
      part(
        branch(
          {
            mainRadius: radius,
            radius: branchRadius === radius ? radius * 0.995 : branchRadius,
            direction,
            length: length - branchRadius * 1.1,
            fillet: radius * 0.2,
          },
          detail,
        ),
      ),
      ...socketWithSeal(
        { radius: branchRadius, mouth: direction.clone().multiplyScalar(length), along: direction, length: branchRadius * 1.3 },
        detail,
      ),
    ],
  };
}

function coupling(): Model {
  const radius = 0.56;
  const half = 0.86;
  const [inner, outer, ridge] = [radius * 1.015, radius * 1.13, radius * 1.25];
  return {
    space: 1.15,
    turn: 0.38,
    parts: (detail) => [
      part(
        revolve(
          [
            [0, inner], [-half, inner], [-half, outer],
            [-half * 0.8, outer], [-half * 0.74, ridge], [-half * 0.48, ridge], [-half * 0.42, outer],
            [half * 0.42, outer], [half * 0.48, ridge], [half * 0.74, ridge], [half * 0.8, outer],
            [half, outer], [half, inner], [0, inner],
          ],
          detail,
          0.045,
        ),
      ),
      seal(radius, at(half), X),
      seal(radius, at(-half), at(-1)),
    ],
  };
}

function plug(): Model {
  const radius = 0.6;
  const facing = at(-0.62, 0, 0.78).normalize();
  return {
    space: 1.15,
    turn: 0,
    parts: (detail) => [
      part(
        revolve(
          [
            [-0.78, 1e-3], [-0.78, radius * 0.93], [-0.62, radius], [-0.02, radius], [-0.02, radius * 1.17],
            [0.16, radius * 1.17], [0.16, radius * 0.9], [0.05, radius * 0.84], [0.05, 1e-3],
          ],
          detail,
          0.04,
        ),
        at(),
        facing,
      ),
      part(slab(0.1, 0.17, radius * 1.62, 0.03), facing.clone().multiplyScalar(0.085), facing),
      seal(radius * 0.955, facing.clone().multiplyScalar(-0.4), facing),
    ],
  };
}

function valve(): Model {
  const radius = 0.46;
  const middle = -0.03;
  const bolts = [-0.42, 0.42].flatMap((x) => [-0.33, 0.33].map((z) => at(middle + x, 0.78, z)));
  return {
    space: 1.5,
    turn: 0.12,
    parts: (detail) => [
      part(spigot(-1.3, 1, radius, detail)),
      part(
        revolve(
          [[-0.75, radius * 0.9], [-0.75, radius], [-0.58, radius * 1.32], [0.52, radius * 1.32], [0.7, radius], [0.7, radius * 0.9]],
          detail,
          0.09,
        ),
      ),
      ...socketWithSeal({ radius, mouth: at(1.28), length: 0.55 }, detail),
      part(slab(0.92, 0.5, 0.74, 0.1), at(middle, 0.36)),
      part(slab(1.12, 0.15, 0.94, 0.12), at(middle, 0.66), X, 'lid'),
      ...bolts.map((bolt) => part(new CylinderGeometry(0.06, 0.06, 0.1, 6), bolt, X, 'lid')),
    ],
  };
}

/** Незнакомый товар лежит в коробке: заявки бывают не только на трубы. */
const box = (): Model => ({
  space: 1.35,
  turn: 0.22,
  parts: () => [part(slab(1.35, 0.95, 1, 0.05), at(0, 0.475), X, 'carton')],
});

/** Модель подбирается по названию товара, других данных о форме в заявке нет. */
export function modelFor(name: string): Model {
  const large = /DN\s?160/.test(name);
  const degrees = Number(/(\d+)°/.exec(name)?.[1] ?? 45);
  if (/труба/i.test(name)) return pipe(large ? 0.56 : 0.44, /, 2 м/.test(name) ? 3.3 : 3.9);
  if (/отвод/i.test(name)) return bend(degrees);
  if (/тройник/i.test(name)) return large ? tee(0.6, 0.42, degrees) : tee(0.44, 0.44, degrees);
  if (/муфта/i.test(name)) return coupling();
  if (/заглушка/i.test(name)) return plug();
  if (/клапан/i.test(name)) return valve();
  return box();
}

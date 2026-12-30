import { Box3, Group, Mesh, Vector3 } from 'three';
import type { Material } from 'three';
import { modelFor } from './catalog';
import type { Cell } from './layout';
import type { Paint } from './materials';
import { SMOOTH } from './shapes';
import type { Detail } from './shapes';

const CLEARANCE = 0.34;
const LARGEST_SCALE = 1.5;

/** Собирает товар по названию и подгоняет под его ячейку: начало координат в центре дна. */
export function buildItem(name: string, cell: Cell, paints: Record<Paint, Material>, detail: Detail = SMOOTH): Group {
  const model = modelFor(name);
  const body = new Group();
  for (const { geometry, at, along, paint } of model.parts(detail)) {
    const mesh = new Mesh(geometry, paints[paint]);
    mesh.position.copy(at);
    mesh.quaternion.setFromUnitVectors(new Vector3(1, 0, 0), along.clone().normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    body.add(mesh);
  }
  if (model.lying) body.rotation.x = Math.PI / 2;

  const item = new Group().add(body);
  const box = new Box3().setFromObject(item);
  const centre = box.getCenter(new Vector3());
  body.position.set(-centre.x, -box.min.y, -centre.z);

  item.rotation.y = model.turn;
  const size = new Box3().setFromObject(item).getSize(new Vector3());
  item.scale.setScalar(Math.min((cell.width - CLEARANCE) / size.x, (cell.depth - CLEARANCE) / size.z, LARGEST_SCALE));
  const placed = new Box3().setFromObject(item).getCenter(new Vector3());
  item.position.set(-placed.x, 0, -placed.z + 0.12);
  return new Group().add(item);
}

import { Mesh, NeutralToneMapping, Plane, Raycaster, Scene, Vector2, Vector3, VSMShadowMap, WebGLRenderer } from 'three';
import type { Group, Material, Object3D } from 'three';
import { TrayCamera } from './camera';
import { modelFor } from './catalog';
import { ContactShadow } from './contact-shadow';
import { buildItem } from './item';
import { layOut } from './layout';
import type { Cell, TrayLayout } from './layout';
import { createPaints, setGlow } from './materials';
import type { PaintSet } from './materials';
import { OpenPlace } from './open-place';
import type { OpenState } from './open-place';
import { studioLights, studioReflections } from './studio';
import { buildGround, buildTray, FLOOR_HEIGHT } from './tray';
import type { Tray } from './tray';

export interface KitItem {
  id: number;
  name: string;
  /** Есть только у позиции без точного товара. */
  replacement?: string;
}

export interface KitOptions {
  canvas: HTMLCanvasElement;
  items: readonly KitItem[];
  state: OpenState;
  /** Сразу показать собранный комплект, без падения товаров. */
  settled: boolean;
  size: Size;
  onFrame: (kit: Kit) => void;
}

export interface Size {
  width: number;
  height: number;
  pixelRatio: number;
}

interface Place {
  id: number;
  cell: Cell;
  glow: number;
  item?: { group: Group; paints: PaintSet };
}

const STAGGER = 0.07;
const DROP_SECONDS = 0.6;
const DROP_HEIGHT = 3.4;
const LIFT = 0.42;
const NARROW = 500;
const ITEM_LEVEL = new Plane(new Vector3(0, 1, 0), -0.55);

const clamp = (value: number): number => Math.min(1, Math.max(0, value));

/** Падение и мягкая посадка: высота от 1 до 0 с небольшим отскоком в конце. */
function drop(progress: number): number {
  const t = clamp(progress);
  if (t < 0.72) return 1 - (t / 0.72) ** 2;
  return Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.105 * (1 - t);
}

/** Поддон растягивается под форму блока: на телефоне он уже, на широком экране шире. */
export const trayAspect = ({ width, height }: Size): number => Math.max(1.3, Math.min(2, (width / height) * 0.95));

/** Комплект заявки: у каждой позиции своё место на поддоне. Рисует кадр, только когда что-то меняется. */
export class Kit {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly layout: TrayLayout;
  private readonly tray: Tray;
  private readonly places: Place[];
  private readonly openPlace: OpenPlace | undefined;
  private readonly view: TrayCamera;
  private readonly aroundTray: ContactShadow;
  private readonly insideTray: ContactShadow;
  private readonly ground = buildGround();
  private readonly raycaster = new Raycaster();
  private readonly look = { x: 0, y: 0, targetX: 0, targetY: 0 };
  private size: Size;
  private time: number;
  private highlighted: number | null = null;
  private request = 0;
  private lastFrame = 0;
  private changed = true;

  constructor(private readonly options: KitOptions) {
    const { canvas, items, size, state, settled } = options;
    this.size = size;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.setClearColor(0, 0);
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = VSMShadowMap;
    this.renderer.shadowMap.autoUpdate = false;

    this.layout = layOut(items.map((item) => modelFor(item.name).space), trayAspect(size));
    this.places = items.flatMap((item, index) => {
      const cell = this.layout.cells[index];
      return cell ? [this.createPlace(item, cell)] : [];
    });
    this.openPlace = this.createOpenPlace(items, state);
    this.tray = buildTray(this.layout);
    this.view = new TrayCamera(this.layout);

    const shadowSize = size.width < NARROW ? 512 : 1024;
    const { width, depth } = this.layout;
    this.aroundTray = new ContactShadow(
      { width: width + 7, depth: depth + 7, height: 0.004, range: 1.1, blur: [1.5, 0.5], color: '#011518', strength: 0.8 },
      shadowSize / 2,
    );
    this.insideTray = new ContactShadow(
      { width, depth, height: FLOOR_HEIGHT + 0.01, range: 0.9, blur: [0.34, 0.12], color: '#05090A', strength: 0.85 },
      shadowSize / 2,
    );
    this.scene.environment = studioReflections(this.renderer);
    this.scene.environmentIntensity = 0.95;
    this.scene.add(studioLights(this.layout, shadowSize), this.ground, this.tray.group, this.aroundTray.mesh, this.insideTray.mesh);
    for (const { item } of this.places) if (item) this.scene.add(item.group);
    if (this.openPlace) this.scene.add(this.openPlace.group);

    this.time = settled ? this.introSeconds : 0;
    this.fit(size);
    this.requestFrame();
    this.aroundTray.bake(this.renderer, this.scene, this.weightless);
  }

  /** Рисует сразу: новый размер очищает холст, и следующий кадр был бы уже после мигания. */
  resize(size: Size): void {
    this.fit(size);
    this.draw(true);
  }

  setState(state: OpenState, instantly: boolean): void {
    this.openPlace?.setState(state, instantly);
    this.changed = true;
    this.requestFrame();
  }

  highlight(id: number | null): void {
    this.highlighted = id;
    this.requestFrame();
  }

  /** Положение курсора над сценой, от -1 до 1. */
  lookAt(x: number, y: number): void {
    this.look.targetX = x;
    this.look.targetY = y;
    this.requestFrame();
  }

  replay(): void {
    this.time = 0;
    this.requestFrame();
  }

  /** Точка на экране: над товаром или у переднего края поддона под ним. */
  project(id: number, anchor: 'above' | 'front'): { x: number; y: number } {
    const cell = this.places.find((place) => place.id === id)?.cell;
    if (!cell) return { x: 0, y: 0 };
    const point =
      anchor === 'above' ? new Vector3(cell.x, FLOOR_HEIGHT + 2.25, cell.z) : new Vector3(cell.x, 0, this.layout.depth / 2 + 0.3);
    point.project(this.view.camera);
    return { x: ((point.x + 1) / 2) * this.size.width, y: ((1 - point.y) / 2) * this.size.height };
  }

  /** Позиция под точкой экрана: ищем ячейку на высоте середины товаров, перебирать их сетки незачем. */
  pick(x: number, y: number): number | null {
    const pointer = new Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2);
    this.raycaster.setFromCamera(pointer, this.view.camera);
    const point = this.raycaster.ray.intersectPlane(ITEM_LEVEL, new Vector3());
    if (!point) return null;
    const near = ({ cell }: Place): boolean =>
      Math.abs(point.x - cell.x) < cell.width / 2 + 0.15 && Math.abs(point.z - cell.z) < cell.depth / 2 + 0.15;
    return this.places.find(near)?.id ?? null;
  }

  dispose(): void {
    cancelAnimationFrame(this.request);
    this.scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      const { geometry, material } = object as Mesh<Mesh['geometry'], Material | Material[]>;
      geometry.dispose();
      for (const one of [material].flat()) one.dispose();
    });
    this.scene.environment?.dispose();
    this.aroundTray.dispose();
    this.insideTray.dispose();
    this.renderer.dispose();
  }

  private fit(size: Size): void {
    this.size = size;
    this.renderer.setPixelRatio(size.pixelRatio);
    this.renderer.setSize(size.width, size.height, false);
    this.view.fit(size.width / size.height);
  }

  private get introSeconds(): number {
    return 1 + this.places.length * STAGGER;
  }

  /** Всё, что не лежит на поддоне и не должно его затенять. */
  private get weightless(): Object3D[] {
    const meshes: Object3D[] = [this.ground, this.aroundTray.mesh, this.insideTray.mesh];
    return this.openPlace ? [...meshes, this.openPlace.lightOnly] : meshes;
  }

  private createPlace({ id, name, replacement }: KitItem, cell: Cell): Place {
    if (replacement) return { id, cell, glow: 0 };
    const paints = createPaints();
    const group = buildItem(name, cell, paints);
    group.position.set(cell.x, FLOOR_HEIGHT, cell.z);
    return { id, cell, glow: 0, item: { group, paints } };
  }

  private createOpenPlace(items: readonly KitItem[], state: OpenState): OpenPlace | undefined {
    const index = items.findIndex((item) => item.replacement);
    const item = items[index];
    const cell = this.layout.cells[index];
    if (!item?.replacement || !cell) return undefined;
    return new OpenPlace({ asked: item.name, replacement: item.replacement }, cell, state, this.size.width < NARROW);
  }

  private requestFrame(): void {
    if (this.request === 0) this.request = requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number): void {
    this.request = 0;
    const seconds = this.lastFrame > 0 ? Math.min((now - this.lastFrame) / 1000, 0.05) : 1 / 60;
    const arriving = this.time < this.introSeconds + 0.3;
    if (arriving) this.time += seconds;
    // Каждый шаг выполняется всегда, поэтому сначала считаем, потом проверяем.
    const steps = [this.openPlace?.advance(seconds) ?? false, this.easeGlow(seconds)];
    const itemsMove = arriving || steps.includes(true);
    const cameraMoves = this.easeLook(seconds);

    this.draw(this.changed || itemsMove);
    this.changed = false;
    const moving = itemsMove || cameraMoves;
    this.lastFrame = moving ? now : 0;
    if (moving) this.requestFrame();
  }

  private easeGlow(seconds: number): boolean {
    let moving = false;
    for (const place of this.places) {
      const target = place.id === this.highlighted ? 1 : 0;
      if (place.glow === target) continue;
      moving = true;
      place.glow += (target - place.glow) * (1 - Math.exp(-seconds * 12));
      if (Math.abs(place.glow - target) < 0.004) place.glow = target;
    }
    return moving;
  }

  private easeLook(seconds: number): boolean {
    const share = 1 - Math.exp(-seconds * 5);
    this.look.x += (this.look.targetX - this.look.x) * share;
    this.look.y += (this.look.targetY - this.look.y) * share;
    return Math.abs(this.look.targetX - this.look.x) + Math.abs(this.look.targetY - this.look.y) > 0.002;
  }

  /** Тени пересчитываются, только если сдвинулся товар, а не камера. */
  private draw(shadowsMoved: boolean): void {
    this.places.forEach(({ item, glow }, index) => {
      if (!item) return;
      const progress = (this.time - 0.12 - index * STAGGER) / DROP_SECONDS;
      item.group.visible = progress > 0.02;
      item.group.position.y = FLOOR_HEIGHT + drop(progress) * DROP_HEIGHT + glow * LIFT;
      setGlow(item.paints, glow);
    });
    const openGlow = this.places.find((place) => !place.item)?.glow ?? 0;
    this.openPlace?.pose(clamp((this.time - this.introSeconds + 0.35) / 0.4), openGlow);
    this.view.aim(this.look.x, this.look.y);
    if (shadowsMoved) {
      this.renderer.shadowMap.needsUpdate = true;
      this.scene.updateMatrixWorld();
      this.insideTray.bake(this.renderer, this.scene, [...this.weightless, this.tray.floor]);
    }
    this.renderer.render(this.scene, this.view.camera);
    this.options.onFrame(this);
  }
}

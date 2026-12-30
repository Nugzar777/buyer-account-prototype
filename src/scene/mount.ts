import { Kit, trayAspect } from './kit';
import type { KitItem, Size } from './kit';
import type { OpenState } from './open-place';

export interface MountOptions {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  /** Подпись у места без точного товара. */
  tag: HTMLElement;
  /** Название товара под курсором. */
  tip: HTMLElement;
  items: readonly KitItem[];
  state: OpenState;
  /** Сразу показать собранный комплект, без падения товаров. */
  settled: boolean;
  /** Посетитель просил меньше движения. */
  calm: boolean;
  onHover: (id: number | null) => void;
  onPick: (id: number) => void;
}

const LABEL_MARGIN = 12;
const REBUILD_AT = 0.18;

const sizeOf = (host: HTMLElement): Size => ({
  width: host.clientWidth,
  height: host.clientHeight,
  pixelRatio: Math.min(devicePixelRatio, 2),
});

/** Связывает сцену со страницей: размер блока, курсор и подписи. */
export class MountedKit {
  private kit: Kit;
  private size: Size;
  private aspect: number;
  private state: OpenState;
  private highlighted: number | null = null;
  private readonly listeners = new AbortController();
  private readonly resizing = new ResizeObserver(() => this.resize());

  /** Бросает ошибку, если WebGL недоступен. */
  constructor(private readonly options: MountOptions) {
    this.state = options.state;
    this.size = sizeOf(options.host);
    this.aspect = trayAspect(this.size);
    this.kit = this.createKit(options.settled);
    this.resizing.observe(options.host);
    this.listen();
  }

  setState(state: OpenState): void {
    this.state = state;
    this.kit.setState(state, this.options.calm);
  }

  highlight(id: number | null): void {
    this.highlighted = id;
    this.kit.highlight(id);
  }

  replay(): void {
    if (!this.options.calm) this.kit.replay();
  }

  dispose(): void {
    this.listeners.abort();
    this.resizing.disconnect();
    this.kit.dispose();
  }

  private createKit(settled: boolean): Kit {
    const { canvas, items } = this.options;
    return new Kit({ canvas, items, state: this.state, settled, size: this.size, onFrame: (kit) => this.placeLabels(kit) });
  }

  private resize(): void {
    const size = sizeOf(this.options.host);
    const unchanged = size.width === this.size.width && size.height === this.size.height;
    if (unchanged || size.width === 0 || size.height === 0) return;
    this.size = size;
    const aspect = trayAspect(this.size);
    if (Math.abs(aspect / this.aspect - 1) <= REBUILD_AT) {
      this.kit.resize(this.size);
      return;
    }
    // Форма поддона подобрана под блок: если блок сильно изменился, раскладываем заново.
    this.kit.dispose();
    this.aspect = aspect;
    this.kit = this.createKit(true);
    this.kit.highlight(this.highlighted);
    this.kit.resize(this.size);
  }

  private placeLabels(kit: Kit): void {
    const { items, tag, tip } = this.options;
    const open = items.find((item) => item.replacement);
    if (open) {
      const front = kit.project(open.id, 'front');
      this.move(tag, front.x, Math.min(this.size.height - tag.offsetHeight - 14, front.y - tag.offsetHeight / 2));
    }
    if (this.highlighted !== null) {
      const above = kit.project(this.highlighted, 'above');
      this.move(tip, above.x, Math.max(8, above.y - tip.offsetHeight));
    }
  }

  /** Ставит подпись по центру над точкой x, но не выпускает её за края сцены. */
  private move(label: HTMLElement, x: number, y: number): void {
    const last = this.size.width - label.offsetWidth - LABEL_MARGIN;
    const left = Math.max(LABEL_MARGIN, Math.min(last, x - label.offsetWidth / 2));
    label.style.transform = `translate(${left.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  private listen(): void {
    const { canvas, calm, onHover, onPick } = this.options;
    const { signal } = this.listeners;
    canvas.addEventListener(
      'pointermove',
      ({ pointerType, offsetX, offsetY }) => {
        if (pointerType === 'touch') return;
        const id = this.kit.pick(offsetX, offsetY);
        canvas.style.cursor = id === null ? 'default' : 'pointer';
        if (id !== this.highlighted) onHover(id);
        if (!calm) this.kit.lookAt((offsetX / this.size.width) * 2 - 1, (offsetY / this.size.height) * 2 - 1);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointerleave',
      () => {
        onHover(null);
        this.kit.lookAt(0, 0);
      },
      { signal },
    );
    canvas.addEventListener(
      'click',
      ({ offsetX, offsetY }) => {
        const id = this.kit.pick(offsetX, offsetY);
        if (id !== null) onPick(id);
      },
      { signal },
    );
  }
}

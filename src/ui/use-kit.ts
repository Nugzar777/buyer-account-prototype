import { useEffect, useEffectEvent, useState } from 'react';
import type { RefObject } from 'react';
import type { MountedKit, MountOptions } from '@/scene/mount';

/** Столько ждём сцену с пустым местом. Позже уже показан снимок, и товары не падают заново на глазах. */
const STILL_AFTER_MS = 800;

type Part = 'host' | 'canvas' | 'tag' | 'tip';
type Refs = { [Name in Part]: RefObject<MountOptions[Name] | null> };
type Options = Omit<MountOptions, Part | 'settled' | 'calm'>;

/** Сцену рисует видеокарта. Если браузер готов рисовать её только процессором, страница бы тормозила: лучше снимок. */
function hasFastWebGL(): boolean {
  const context = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!context) return false;
  const info = context.getExtension('WEBGL_debug_renderer_info');
  const renderer = String(info && context.getParameter(info.UNMASKED_RENDERER_WEBGL));
  context.getExtension('WEBGL_lose_context')?.loseContext();
  return !/swiftshader|llvmpipe|software|basic render/i.test(renderer);
}

/** Загружает three.js отдельно, после текста и счёта. null, пока сцены нет или если она не запустилась. */
export function useKit(refs: Refs, options: Options): MountedKit | null {
  const [kit, setKit] = useState<MountedKit | null>(null);

  const mount = useEffectEvent(async (startedAt: number, signal: AbortSignal): Promise<MountedKit | null> => {
    const scene = await import('@/scene/mount');
    const [host, canvas, tag, tip] = [refs.host.current, refs.canvas.current, refs.tag.current, refs.tip.current];
    if (signal.aborted || !host || !canvas || !tag || !tip) return null;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Браузер может забрать видеокарту у вкладки в фоне: тогда возвращаем снимок.
    canvas.addEventListener('webglcontextlost', () => setKit(null), { signal });
    const settled = calm || performance.now() - startedAt > STILL_AFTER_MS;
    return new scene.MountedKit({ ...options, host, canvas, tag, tip, calm, settled });
  });

  useEffect(() => {
    if (!hasFastWebGL()) return undefined;
    const abort = new AbortController();
    let mounted: MountedKit | null = null;
    mount(performance.now(), abort.signal)
      .then((created) => {
        mounted = created;
        setKit(created);
      })
      .catch(() => {
        // Файл сцены не загрузился или она не запустилась: остаётся снимок того же комплекта.
      });
    return () => {
      abort.abort();
      mounted?.dispose();
    };
  }, []);

  useEffect(() => kit?.setState(options.state), [kit, options.state]);
  return kit;
}

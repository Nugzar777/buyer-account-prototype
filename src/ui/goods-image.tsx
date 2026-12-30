import { REPLACEMENT } from '@/data/replacement';
import type { LastItem } from '@/request/status';

const files = import.meta.glob<string>('../assets/goods/*.webp', { eager: true, import: 'default' });

function fileFor(id: number, lastItem: LastItem): string {
  if (id !== REPLACEMENT.itemId) return String(id);
  return lastItem === 'offered' || lastItem === 'accepted' ? `${id}-replacement` : `${id}-outline`;
}

/** Картинка только повторяет название рядом, поэтому alt пустой. */
export function GoodsImage({ id, lastItem }: { id: number; lastItem: LastItem }) {
  const faded = id === REPLACEMENT.itemId && lastItem === 'declined';
  return (
    <img
      src={files[`../assets/goods/${fileFor(id, lastItem)}.webp`]}
      alt=""
      width={64}
      height={48}
      style={faded ? { filter: 'grayscale(1)', opacity: 0.55 } : undefined}
    />
  );
}

import { expect, test } from 'vitest';
import { layOut } from './layout';

test.each([1, 3, 10, 16])('%i позиций: у каждой своё место внутри поддона, соседи не пересекаются', (count) => {
  const spaces = Array.from({ length: count }, (_, index) => 1 + (index % 3) / 2);
  const { width, depth, cells } = layOut(spaces, 1.8);
  expect(cells).toHaveLength(count);
  for (const [index, cell] of cells.entries()) {
    expect(Math.abs(cell.x) + cell.width / 2).toBeLessThan(width / 2);
    expect(Math.abs(cell.z) + cell.depth / 2).toBeLessThan(depth / 2);
    const overlapping = cells.filter(
      (other, otherIndex) =>
        otherIndex > index &&
        Math.abs(other.x - cell.x) < (other.width + cell.width) / 2 &&
        Math.abs(other.z - cell.z) < (other.depth + cell.depth) / 2,
    );
    expect(overlapping).toEqual([]);
  }
});

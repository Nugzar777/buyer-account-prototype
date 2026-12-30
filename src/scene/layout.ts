export interface Cell {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface TrayLayout {
  width: number;
  depth: number;
  cells: Cell[];
}

const GAP = 0.2;
const EDGE = 0.3;
const CELL_DEPTH = 2.15;
const MAX_ROWS = 6;

const sum = (values: readonly number[]): number => values.reduce((total, value) => total + value, 0);

/** Делит позиции на ряды по порядку: в ряд помещается не больше limit. */
function split(spaces: readonly number[], limit: number): number[][] {
  const rows: number[][] = [[]];
  let used = 0;
  spaces.forEach((space, index) => {
    if (used > 0 && used + space > limit + 1e-6) {
      rows.push([]);
      used = 0;
    }
    rows.at(-1)?.push(index);
    used += space;
  });
  return rows;
}

/** Самый узкий ряд, при котором позиции укладываются в count рядов. */
function narrowestLimit(spaces: readonly number[], count: number): number {
  let low = Math.max(...spaces);
  let high = sum(spaces);
  for (let step = 0; step < 30; step++) {
    const middle = (low + high) / 2;
    if (split(spaces, middle).length <= count) high = middle;
    else low = middle;
  }
  return high;
}

/** Раскладывает позиции рядами в порядке заявки. aspect: желаемое отношение ширины поддона к глубине. */
export function layOut(spaces: readonly number[], aspect: number): TrayLayout {
  const options = Array.from({ length: Math.min(spaces.length, MAX_ROWS) }, (_, index) => {
    const limit = narrowestLimit(spaces, index + 1);
    const rows = split(spaces, limit);
    const width = limit * CELL_DEPTH * 0.8 + GAP * 4;
    const depth = rows.length * (CELL_DEPTH + GAP) + EDGE * 2;
    const miss = Math.log(width / depth / aspect);
    return { rows, width, depth, penalty: miss > 0 ? miss * 1.8 : -miss };
  });
  const { rows, width, depth } = options.reduce((best, option) => (option.penalty < best.penalty ? option : best));

  const cells: Cell[] = [];
  rows.forEach((row, rowIndex) => {
    const free = width - EDGE * 2 - GAP * (row.length - 1);
    const rowSpace = sum(row.map((index) => spaces[index] ?? 0));
    let left = -width / 2 + EDGE;
    for (const index of row) {
      const cellWidth = (free * (spaces[index] ?? 0)) / rowSpace;
      cells.push({
        x: left + cellWidth / 2,
        z: -depth / 2 + EDGE + CELL_DEPTH / 2 + rowIndex * (CELL_DEPTH + GAP),
        width: cellWidth,
        depth: CELL_DEPTH,
      });
      left += cellWidth + GAP;
    }
  });
  return { width, depth, cells };
}

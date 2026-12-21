export interface Carton {
  pairSizes: number[];
  stock: number;
}

export function validMix(sizes: unknown): sizes is number[] {
  return (
    Array.isArray(sizes) &&
    [10, 12].includes(sizes.length) &&
    sizes.every((size) => Number.isInteger(size) && size > 0 && size <= 60) &&
    new Set(sizes).size >= 2
  );
}

export function validCartons(rows: unknown): rows is Carton[] {
  return (
    Array.isArray(rows) &&
    rows.length > 0 &&
    rows.every(
      (row) =>
        row &&
        validMix(row.pairSizes) &&
        Number.isSafeInteger(row.stock) &&
        row.stock >= 0,
    ) &&
    new Set(
      rows.map((row) => [...row.pairSizes].sort((a, b) => a - b).join(",")),
    ).size === rows.length
  );
}

export function cartonLabel(sizes: number[]) {
  const fa = (value: number) => value.toLocaleString("fa-IR");
  const counts = new Map<number, number>();
  for (const size of sizes) counts.set(size, (counts.get(size) ?? 0) + 1);
  const mix = [...counts]
    .sort(([a], [b]) => a - b)
    .map(([size, count]) => fa(size) + "×" + fa(count))
    .join("، ");
  return "کارتن " + fa(sizes.length) + " جفتی (" + mix + ")";
}

export function cartonRows(cartons: Carton[]) {
  return cartons.map(({ pairSizes, stock }) => ({
    size: cartonLabel(pairSizes),
    pairSizes,
    stock,
  }));
}

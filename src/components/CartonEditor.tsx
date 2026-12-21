"use client";
import { Carton, validCartons } from "@/lib/cartons";

export interface CartonDraft {
  mix: string;
  stock: string;
}
export function parseCartons(rows: CartonDraft[] = []): Carton[] {
  const cartons = rows.map((row) => ({
    pairSizes: row.mix
      .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
      .split(/[,،\s]+/)
      .filter(Boolean)
      .map(Number),
    stock: row.stock.trim() ? Number(row.stock) : NaN,
  }));
  if (!validCartons(cartons))
    throw new Error(
      "برای هر رنگ، ترکیب متفاوت ۱۰ یا ۱۲ جفت با حداقل دو سایز و موجودی کارتن را وارد کنید.",
    );
  return cartons;
}
export default function CartonEditor({
  rows = [],
  onChange,
}: {
  rows?: CartonDraft[];
  onChange: (rows: CartonDraft[]) => void;
}) {
  return (
    <fieldset className="my-4 space-y-3 rounded-xl border p-4">
      <legend>کارتن‌های این رنگ</legend>
      {rows.map((row, index) => {
        const update = (patch: Partial<CartonDraft>) =>
          onChange(
            rows.map((value, i) =>
              i === index ? { ...value, ...patch } : value,
            ),
          );
        return (
          <div key={index} className="grid gap-2">
            <label>
              سایز هر جفت با فاصله (۱۰ یا ۱۲ عدد)
              <input
                required
                className="block w-full rounded border p-2"
                value={row.mix}
                onChange={(e) => update({ mix: e.target.value })}
              />
            </label>
            <label>
              موجودی به کارتن{" "}
              <input
                required
                type="number"
                min="0"
                step="1"
                value={row.stock}
                onChange={(e) => update({ stock: e.target.value })}
              />
            </label>
            <button
              type="button"
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            >
              حذف این ترکیب
            </button>
          </div>
        );
      })}
      <button
        className="rounded-lg bg-lime-300 px-4 py-2 text-black"
        type="button"
        onClick={() => onChange([...rows, { mix: "", stock: "0" }])}
      >
        افزودن ترکیب کارتن
      </button>
    </fieldset>
  );
}

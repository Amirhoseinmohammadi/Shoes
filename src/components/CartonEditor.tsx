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
    <fieldset className="my-4 space-y-3 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-4 text-[var(--artman-ink)]">
      <legend className="px-1 text-sm font-bold text-[var(--artman-ink)]">
        کارتن‌های این رنگ
      </legend>
      {rows.map((row, index) => {
        const update = (patch: Partial<CartonDraft>) =>
          onChange(
            rows.map((value, i) =>
              i === index ? { ...value, ...patch } : value,
            ),
          );
        return (
          <div key={index} className="grid gap-2">
            <label className="text-xs font-medium text-[var(--artman-ink)]">
              سایز هر جفت با فاصله (۱۰ یا ۱۲ عدد)
              <input
                required
                className="mt-1 block w-full rounded-lg border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] p-2 text-[var(--artman-ink)]"
                value={row.mix}
                onChange={(e) => update({ mix: e.target.value })}
              />
            </label>
            <label className="text-xs font-medium text-[var(--artman-ink)]">
              موجودی به کارتن{" "}
              <input
                required
                type="number"
                min="0"
                step="1"
                className="rounded-lg border border-[var(--artman-sand-strong)] bg-[var(--artman-soft)] px-2 py-1 text-[var(--artman-ink)]"
                value={row.stock}
                onChange={(e) => update({ stock: e.target.value })}
              />
            </label>
            <button
              type="button"
              className="w-fit text-xs font-semibold text-[var(--artman-status-danger-fg)] hover:underline"
              onClick={() => onChange(rows.filter((_, i) => i !== index))}
            >
              حذف این ترکیب
            </button>
          </div>
        );
      })}
      <button
        className="rounded-lg bg-[var(--artman-btn-bg)] px-4 py-2 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
        type="button"
        onClick={() => onChange([...rows, { mix: "", stock: "0" }])}
      >
        افزودن ترکیب کارتن
      </button>
    </fieldset>
  );
}

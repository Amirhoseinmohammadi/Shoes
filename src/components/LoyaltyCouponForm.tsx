"use client";

import { useId, useState, type FormEvent } from "react";

interface LoyaltyCouponFormProps {
  userId: number;
  successfulOrders: number;
  onIssued?: () => void | Promise<void>;
}

export default function LoyaltyCouponForm({
  userId,
  successfulOrders,
  onIssued,
}: LoyaltyCouponFormProps) {
  const baseId = useId();
  const minOrdersId = `${baseId}-min-orders`;
  const percentId = `${baseId}-percent`;

  const [issuedCode, setIssuedCode] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function issue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true);
    setIssuedCode(null);
    setErrorMessage(null);

    try {
      const result = await fetch("/api/admin/loyalty-coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          userId,
          minOrders: Number(fields.get("minOrders")),
          percent: Number(fields.get("percent")),
        }),
      });
      const data = await result.json().catch(() => null);
      const code: string | undefined = data?.coupon?.code ?? data?.data?.coupon?.code;

      if (result.ok && code) {
        setIssuedCode(code);
        form.reset();
        await onIssued?.();
      } else {
        setErrorMessage(data?.error || "صدور کد انجام نشد");
      }
    } catch {
      setErrorMessage("اتصال به سرور برقرار نشد");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="my-3 min-w-0 rounded-xl border border-gray-200 bg-gray-50/70 p-3 text-xs dark:border-[#34363a] dark:bg-[#101113]">
      <summary className="cursor-pointer font-bold text-gray-800 select-none dark:text-gray-200">
        صدور دستی کد تخفیف سفارش‌های موفق
      </summary>

      {successfulOrders > 0 ? (
        <form onSubmit={issue} className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="min-w-0">
            <label
              htmlFor={minOrdersId}
              className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-[#afb1b8]"
            >
              آستانهٔ سفارش موفق (۱ تا {successfulOrders.toLocaleString("fa-IR")})
            </label>
            <input
              id={minOrdersId}
              className="min-h-9 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
              name="minOrders"
              type="number"
              inputMode="numeric"
              min={1}
              max={successfulOrders}
              defaultValue={successfulOrders}
              required
            />
          </div>

          <div className="min-w-0">
            <label
              htmlFor={percentId}
              className="mb-1 block text-[11px] font-medium text-gray-600 dark:text-[#afb1b8]"
            >
              درصد تخفیف (۱ تا ۹۹)
            </label>
            <input
              id={percentId}
              className="min-h-9 w-full min-w-0 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs text-gray-900 dark:border-[#34363a] dark:bg-[#1c1e21] dark:text-white"
              name="percent"
              type="number"
              inputMode="numeric"
              min={1}
              max={99}
              placeholder="مثلاً ۱۰"
              required
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-9 w-full rounded-lg bg-[#c4fa62] px-3 py-2 text-xs font-bold text-black transition hover:brightness-95 disabled:opacity-50 sm:col-span-2"
          >
            {busy ? "در حال صدور..." : "صدور کد برای این مشتری"}
          </button>
        </form>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-[#afb1b8]">
          پس از اولین سفارش تحویل‌شده امکان صدور دستی کد وجود دارد.
        </p>
      )}

      <output
        aria-live="polite"
        className="mt-2 block text-xs break-words"
      >
        {issuedCode && (
          <span className="inline-flex flex-wrap items-center gap-1.5 rounded-lg border border-lime-500/30 bg-lime-50 px-2.5 py-1 text-lime-900 dark:border-[#c4fa62]/30 dark:bg-[#c4fa62]/10 dark:text-[#c4fa62]">
            <span>کد صادر شد:</span>
            <code dir="ltr" className="font-mono font-bold">
              {issuedCode}
            </code>
          </span>
        )}
        {errorMessage && (
          <span className="inline-block rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 text-red-700 dark:text-red-300">
            {errorMessage}
          </span>
        )}
      </output>
    </details>
  );
}

"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App Client Error:", error);
  }, [error]);

  return (
    <section
      dir="rtl"
      className="flex min-h-[65vh] items-center justify-center bg-[var(--artman-bg)] px-4 py-12 text-[var(--artman-ink)]"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 text-center shadow-[var(--artman-shadow-card)] sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[4px]"
          style={{
            background:
              "linear-gradient(110deg, var(--artman-gold) 0%, var(--artman-gold) 58%, var(--artman-charcoal) 58%, var(--artman-charcoal) 100%)",
          }}
        />

        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)]">
          <AlertTriangle className="h-8 w-8" aria-hidden="true" />
        </div>

        <h1 className="mb-2 text-xl font-extrabold text-[var(--artman-ink)] sm:text-2xl">
          مشکلی در بارگذاری صفحه رخ داد
        </h1>
        <p className="mx-auto mb-7 max-w-md text-sm leading-7 text-[var(--artman-ink-muted)]">
          دریافت اطلاعات این صفحه انجام نشد. لطفاً دوباره تلاش کنید یا به صفحهٔ
          اصلی برگردید.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-3 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>

          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-6 py-3 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-primary-ink)]"
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>صفحهٔ اصلی</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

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
      className="mx-auto flex min-h-[65vh] w-full max-w-[1200px] items-center justify-center px-4 py-12 text-[var(--artman-ink)] sm:px-6 lg:px-8"
    >
      <div className="w-full max-w-lg rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 text-center sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
          <AlertTriangle className="h-8 w-8" aria-hidden="true" />
        </div>

        <h1 className="mb-3 text-xl font-extrabold leading-snug text-[var(--artman-ink)] sm:text-2xl">
          مشکلی در بارگذاری صفحه رخ داد
        </h1>
        <p className="mx-auto mb-8 max-w-md text-sm leading-8 text-[var(--artman-ink-muted)]">
          دریافت اطلاعات این صفحه انجام نشد. لطفاً دوباره تلاش کنید یا به صفحهٔ
          اصلی برگردید.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>تلاش مجدد</span>
          </button>

          <Link
            href="/"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[var(--artman-charcoal)] px-6 py-2.5 text-sm font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>صفحهٔ اصلی</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

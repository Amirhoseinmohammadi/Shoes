import Link from "next/link";
import { ArrowLeft, Compass, Home, PackageSearch } from "lucide-react";

export default function NotFound() {
  return (
    <section
      dir="rtl"
      className="mx-auto flex min-h-[70vh] w-full max-w-[1200px] items-center justify-center px-4 py-12 text-[var(--artman-ink)] sm:px-6 lg:px-8"
    >
      <div className="w-full max-w-lg rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-6 text-center sm:p-10">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]">
          <Compass className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="artman-tabular mb-4 inline-flex items-center rounded-full bg-[var(--artman-btn-bg)] px-3.5 py-1 text-xs font-extrabold tracking-wide text-[var(--artman-btn-fg)]">
          خطای ۴۰۴
        </p>
        <h1 className="mb-3 text-2xl font-extrabold leading-snug text-[var(--artman-ink)] sm:text-3xl">
          این صفحه پیدا نشد
        </h1>
        <p className="mx-auto mb-8 max-w-md text-sm leading-8 text-[var(--artman-ink-muted)]">
          ممکن است نشانی صفحه تغییر کرده باشد یا این محصول دیگر در کاتالوگ فعال
          نباشد. می‌توانید از صفحهٔ اصلی یا فهرست مدل‌ها ادامه دهید.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/products"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-6 py-2.5 text-sm font-extrabold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            <PackageSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>مشاهدهٔ کاتالوگ مدل‌ها</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-[var(--artman-charcoal)] px-6 py-2.5 text-sm font-bold text-[var(--artman-primary-ink)] transition-opacity hover:opacity-90"
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازگشت به صفحهٔ اصلی</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

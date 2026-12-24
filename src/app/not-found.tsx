import Link from "next/link";
import { ArrowLeft, Compass, Home, PackageSearch } from "lucide-react";

export default function NotFound() {
  return (
    <section
      dir="rtl"
      className="flex min-h-[70vh] items-center justify-center bg-[var(--artman-bg)] px-4 py-12 text-[var(--artman-ink)]"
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
          <Compass className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="artman-tabular mb-2 text-sm font-extrabold tracking-widest text-[var(--artman-gold-ink)]">
          خطای ۴۰۴
        </p>
        <h1 className="mb-3 text-2xl font-extrabold text-[var(--artman-ink)] sm:text-3xl">
          این صفحه پیدا نشد
        </h1>
        <p className="mx-auto mb-8 max-w-md text-sm leading-7 text-[var(--artman-ink-muted)]">
          ممکن است نشانی صفحه تغییر کرده باشد یا این محصول دیگر در کاتالوگ فعال
          نباشد. می‌توانید از صفحهٔ اصلی یا فهرست مدل‌ها ادامه دهید.
        </p>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/products"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-6 py-3 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-btn-hover)]"
          >
            <PackageSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>مشاهدهٔ کاتالوگ مدل‌ها</span>
            <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>

          <Link
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-6 py-3 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-charcoal)] hover:bg-[var(--artman-charcoal)] hover:text-[var(--artman-primary-ink)]"
          >
            <Home className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>بازگشت به صفحهٔ اصلی</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

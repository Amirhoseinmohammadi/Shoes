import Link from "next/link";
import { ShieldAlert, ArrowRight, LogIn } from "lucide-react";

export default function AccessDenied() {
  return (
    <div
      dir="rtl"
      className="artman-surface flex min-h-screen items-center justify-center bg-[var(--artman-bg)] px-4 py-10"
    >
      <div className="w-full max-w-[460px] overflow-hidden rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] text-center shadow-[var(--artman-shadow-card)]">
        <div className="artman-gold-bar" aria-hidden="true" />
        <div className="space-y-5 p-6 sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 className="text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
              دسترسی غیرمجاز
            </h1>
            <p className="text-sm leading-relaxed text-[var(--artman-ink-muted)]">
              شما دسترسی لازم برای مشاهده این صفحه را ندارید.
            </p>
            <p className="text-xs leading-relaxed text-[var(--artman-ink-muted)]">
              فقط کاربران مجاز می‌توانند به پنل مدیریت دسترسی داشته باشند.
            </p>
          </div>

          <div className="flex flex-col gap-2.5 pt-2 sm:flex-row sm:justify-center">
            <Link
              href="/"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-5 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
            >
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>بازگشت به فروشگاه</span>
            </Link>
            <Link
              href="/login"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ورود به حساب دیگر</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

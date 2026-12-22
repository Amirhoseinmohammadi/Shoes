"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, PackageCheck, Store } from "lucide-react";

const NAV_ITEMS = [
  { href: "/redesign-preview", label: "نمای کلی", icon: LayoutGrid, exact: true },
  { href: "/redesign-preview/shop", label: "فروشگاه", icon: Store, exact: false },
  {
    href: "/redesign-preview/admin",
    label: "پنل مدیریت",
    icon: PackageCheck,
    exact: false,
  },
];

export default function PreviewShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--artman-ivory)] text-[var(--artman-ink)]">
      {/* Compact notice bar */}
      <div className="border-b border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand)]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs text-[var(--artman-ink-muted)]">
          <span className="font-medium text-[var(--artman-ink)]">
            پیش‌نمایش تعاملی بازطراحی — دادهٔ نمونه
          </span>
          <span>پرداخت خارج از اپ انجام می‌شود</span>
        </div>
      </div>

      {/* Main header */}
      <header className="border-b border-[var(--artman-sand-strong)]/70 bg-[var(--artman-ivory)]/95 backdrop-blur-sm sm:sticky sm:top-0 sm:z-30">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/redesign-preview"
            className="flex min-h-[44px] items-center gap-2.5 rounded-[12px] text-[var(--artman-ink)]"
          >
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-[var(--artman-forest)] text-sm font-bold text-[#FCFAF4]"
              aria-hidden="true"
            >
              آ
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-base font-bold tracking-tight">آرتمان شوز</span>
              <span className="text-[11px] text-[var(--artman-ink-muted)]">
                پخش عمده کفش کارتنی
              </span>
            </span>
          </Link>

          <nav
            aria-label="ناوبری پیش‌نمایش"
            className="flex w-full items-center gap-1.5 sm:w-auto"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
              const active = exact
                ? pathname === href
                : pathname?.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={
                    active
                      ? "flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] bg-[var(--artman-forest)] px-3 py-2 text-xs font-semibold text-[#FCFAF4] transition-colors sm:flex-none sm:px-4 sm:text-sm"
                      : "flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[14px] bg-[var(--artman-sand-soft)] px-3 py-2 text-xs font-medium text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand)] sm:flex-none sm:px-4 sm:text-sm"
                  }
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <div className="w-full flex-1">{children}</div>

      <footer className="mt-8 border-t border-[var(--artman-sand-strong)]/80 bg-[var(--artman-sand-soft)]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-[var(--artman-ink-muted)] sm:flex-row sm:items-center sm:px-6">
          <span>
            آرتمان شوز — نسخهٔ پیش‌نمایش طراحی (بدون اثر روی دیتابیس، سبد خرید یا ورود اصلی)
          </span>
          <span>تمامی مبالغ بر پایهٔ دادهٔ نمونه هستند</span>
        </div>
      </footer>
    </div>
  );
}

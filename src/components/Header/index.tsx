"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, ShoppingBag, Store, User } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useMemo } from "react";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toFaDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

export default function BottomNavigation() {
  const pathname = usePathname();
  const { totalItems } = useCart();

  const navItems = useMemo(
    () => [
      { id: "home", href: "/", icon: Home, label: "خانه", badge: 0, center: false },
      {
        id: "shop",
        href: "/products",
        icon: Store,
        label: "مدل‌ها",
        badge: 0,
        center: false,
      },
      {
        id: "cart",
        href: "/cart",
        icon: ShoppingBag,
        label: "سبد",
        badge: totalItems,
        center: true,
      },
      {
        id: "orders",
        href: "/orders",
        icon: Package,
        label: "سفارش‌ها",
        badge: 0,
        center: false,
      },
      { id: "profile", href: "/profile", icon: User, label: "حساب", badge: 0, center: false },
    ],
    [totalItems],
  );

  return (
    <nav
      className="artman-bottom-nav fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--artman-border)] shadow-[0_-10px_28px_rgba(17,15,19,0.12)] backdrop-blur-lg md:hidden"
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
        backgroundColor: "var(--artman-bottom-nav-bg)",
      }}
      role="navigation"
      aria-label="ناوبری موبایل"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 items-end gap-1 px-2 pt-1.5 pb-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          if (item.center) {
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={false}
                aria-label={`سبد خرید${item.badge > 0 ? ` (${toFaDigits(item.badge)} کارتن)` : ""}`}
                aria-current={isActive ? "page" : undefined}
                className="group relative -mt-4 flex min-h-[58px] flex-col items-center justify-center gap-0.5 transition-transform duration-200 active:scale-[0.95] motion-reduce:transition-none"
              >
                <span
                  className={`relative flex h-12 w-12 items-center justify-center rounded-[18px] border-2 border-[var(--artman-bg)] shadow-[var(--artman-shadow-card)] transition-colors duration-200 ${
                    isActive
                      ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                      : "bg-[var(--artman-charcoal)] text-[var(--artman-gold)]"
                  }`}
                  style={
                    isActive
                      ? undefined
                      : { color: "var(--artman-gold)" }
                  }
                >
                  <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                  {item.badge > 0 && (
                    <span
                      className="artman-tabular artman-badge-pop absolute -top-1.5 -left-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-[var(--artman-bg)] bg-[var(--artman-btn-bg)] px-1 text-[10px] leading-none font-bold text-[var(--artman-btn-fg)]"
                    >
                      {item.badge > 9 ? "۹+" : toFaDigits(item.badge)}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] font-semibold ${
                    isActive
                      ? "text-[var(--artman-ink)]"
                      : "text-[var(--artman-ink-muted)]"
                  }`}
                >
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[16px] px-1 py-1 text-[11px] transition-all duration-200 active:scale-[0.96] motion-reduce:transition-none ${
                isActive
                  ? "font-bold text-[var(--artman-ink)]"
                  : "font-medium text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
              }`}
            >
              <span
                className={`relative flex h-7 w-9 items-center justify-center rounded-full transition-colors duration-200 ${
                  isActive
                    ? "bg-[var(--artman-gold-soft)] text-[var(--artman-gold-ink)]"
                    : ""
                }`}
              >
                <Icon
                  className="h-[19px] w-[19px] shrink-0"
                  style={{ color: isActive ? "var(--artman-gold-ink)" : undefined }}
                  aria-hidden="true"
                />
              </span>
              <span className="max-w-full truncate">{item.label}</span>
              {isActive && (
                <span
                  className="h-1 w-4 rounded-full bg-[var(--artman-gold)]"
                  aria-hidden="true"
                />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

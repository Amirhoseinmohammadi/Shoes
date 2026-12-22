"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, ShoppingBag, Store, User } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useMemo } from "react";

export default function BottomNavigation() {
  const pathname = usePathname();
  const { totalItems } = useCart();

  const navItems = useMemo(
    () => [
      { id: "home", href: "/", icon: Home, label: "خانه", badge: 0 },
      {
        id: "shop",
        href: "/products",
        icon: Store,
        label: "مدل‌ها",
        badge: 0,
      },
      {
        id: "cart",
        href: "/cart",
        icon: ShoppingBag,
        label: "سبد",
        badge: totalItems,
      },
      {
        id: "orders",
        href: "/orders",
        icon: Package,
        label: "سفارش‌ها",
        badge: 0,
      },
      { id: "profile", href: "/profile", icon: User, label: "حساب", badge: 0 },
    ],
    [totalItems],
  );

  return (
    <nav
      className="fixed right-0 bottom-0 left-0 z-40 border-t border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)]/98 shadow-[0_-4px_16px_rgba(32,39,32,0.06)] backdrop-blur-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      role="navigation"
      aria-label="ناوبری موبایل"
    >
      <div className="mx-auto grid max-w-lg grid-cols-5 gap-1 px-2 py-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.id}
              href={item.href}
              prefetch={false}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1 text-[11px] font-medium transition-colors ${
                isActive
                  ? "bg-[var(--artman-forest)] text-[#FCFAF4]"
                  : "text-[var(--artman-ink-muted)] hover:bg-[var(--artman-sand-soft)] hover:text-[var(--artman-ink)]"
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {item.badge > 0 && (
                  <span
                    className={`artman-tabular absolute -top-1.5 -left-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold ${
                      isActive
                        ? "bg-[#FCFAF4] text-[var(--artman-forest)]"
                        : "bg-[var(--artman-forest)] text-[#FCFAF4]"
                    }`}
                  >
                    {item.badge > 9 ? "۹+" : item.badge.toLocaleString("fa-IR")}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

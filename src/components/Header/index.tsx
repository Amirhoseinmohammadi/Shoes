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
      className="artman-bottom-nav fixed right-0 bottom-0 left-0 z-40 shadow-[0_-4px_16px_rgba(17,15,19,0.06)] backdrop-blur-md md:hidden"
      style={{
        paddingBottom: "env(safe-area-inset-bottom)",
        backgroundColor: "rgba(255, 255, 255, 0.98)",
        borderTopColor: "var(--artman-border)",
      }}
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
              className={`relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[14px] px-1 py-1 text-[11px] transition-colors ${
                isActive
                  ? "artman-nav-active font-semibold"
                  : "artman-nav-idle font-medium"
              }`}
              style={
                isActive
                  ? {
                      backgroundColor: "var(--artman-charcoal)",
                      color: "#FFFFFF",
                    }
                  : {
                      color: "var(--artman-ink-muted)",
                    }
              }
            >
              <span className="relative flex items-center justify-center">
                <Icon
                  className="h-5 w-5 shrink-0"
                  style={{
                    color: isActive ? "var(--artman-gold)" : undefined,
                  }}
                  aria-hidden="true"
                />
                {item.badge > 0 && (
                  <span
                    className="artman-badge-gold artman-tabular absolute -top-1.5 -left-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border px-1 text-[10px] font-bold"
                    style={{
                      backgroundColor: "var(--artman-gold)",
                      color: "var(--artman-charcoal)",
                      borderColor: "var(--artman-gold-hover)",
                    }}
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

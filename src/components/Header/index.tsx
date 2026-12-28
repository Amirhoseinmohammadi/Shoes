"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Package, ShoppingBag, Store, User } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useEffect, useMemo, useState } from "react";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toFaDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

export default function BottomNavigation() {
  const pathname = usePathname();
  const { totalItems } = useCart();
  const [cartBump, setCartBump] = useState(false);

  useEffect(() => {
    let rafId = 0;
    const onCartAdded = () => {
      setCartBump(false);
      rafId = window.requestAnimationFrame(() => {
        setCartBump(true);
      });
    };
    window.addEventListener("artman:cart-added", onCartAdded);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("artman:cart-added", onCartAdded);
    };
  }, []);

  const navItems = useMemo(
    () => [
      { id: "home", href: "/", icon: Home, label: "خانه", badge: 0 },
      { id: "shop", href: "/products", icon: Store, label: "مدل‌ها", badge: 0 },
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
      className="artman-floating-nav fixed top-auto right-4 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] left-4 z-40 mx-auto max-w-[460px] rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)]/95 p-1.5 backdrop-blur-md md:hidden"
      role="navigation"
      aria-label="ناوبری موبایل"
    >
      <div className="grid grid-cols-5 items-center gap-1">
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
              aria-label={
                item.badge > 0
                  ? `${item.label} (${toFaDigits(item.badge)} کارتن)`
                  : item.label
              }
              className={`relative flex min-h-[48px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-[22px] px-1 py-1.5 transition-colors duration-200 motion-reduce:transition-none ${
                isActive
                  ? "artman-floating-nav-item-active font-extrabold"
                  : "artman-floating-nav-item-idle font-medium"
              }`}
            >
              <span className="relative inline-flex shrink-0 items-center justify-center">
                <Icon
                  onAnimationEnd={
                    item.id === "cart" ? () => setCartBump(false) : undefined
                  }
                  className={`h-[18px] w-[18px] shrink-0 ${
                    item.id === "cart" && cartBump
                      ? "artman-cart-icon-bump"
                      : ""
                  }`}
                  strokeWidth={isActive ? 2.25 : 1.9}
                  aria-hidden="true"
                />
                {item.badge > 0 && (
                  <span
                    onAnimationEnd={
                      item.id === "cart" ? () => setCartBump(false) : undefined
                    }
                    className={`absolute -top-2 -left-2.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] leading-none font-black tabular-nums ${
                      isActive
                        ? "bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]"
                        : "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                    } ${
                      item.id === "cart" && cartBump
                        ? "artman-cart-badge-bump"
                        : ""
                    }`}
                  >
                    {item.badge > 9 ? "۹+" : toFaDigits(item.badge)}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate text-[10.5px] leading-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

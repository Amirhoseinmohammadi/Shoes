"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  LayoutDashboard,
  LogIn,
  Package,
  ShoppingBag,
  Store,
  User,
} from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";

export default function ArtmanTopBar() {
  const pathname = usePathname();
  const { totalItems } = useCart();
  const { user, isAdmin, isAuthenticated } = useAuth();

  const navLinks = [
    { href: "/", label: "خانه", icon: Home, match: (p: string) => p === "/" },
    {
      href: "/products",
      label: "فروشگاه",
      icon: Store,
      match: (p: string) => p.startsWith("/products"),
    },
    {
      href: "/cart",
      label: "سبد خرید",
      icon: ShoppingBag,
      badge: totalItems,
      match: (p: string) => p.startsWith("/cart"),
    },
    {
      href: "/orders",
      label: "سفارش‌ها",
      icon: Package,
      match: (p: string) => p.startsWith("/orders"),
    },
  ];

  const userDisplay =
    user?.first_name?.trim() ||
    user?.authPhone ||
    user?.authEmail ||
    "حساب کاربری";

  return (
    <header className="border-b border-[var(--artman-sand-strong)]/70 bg-[var(--artman-ivory)]/95 backdrop-blur-sm sm:sticky sm:top-0 sm:z-30">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-[12px] text-[var(--artman-ink)]"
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
          aria-label="ناوبری اصلی"
          className="hidden items-center gap-1.5 md:flex"
        >
          {navLinks.map(({ href, label, icon: Icon, badge, match }) => {
            const active = match(pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={
                  active
                    ? "relative inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] bg-[var(--artman-forest)] px-3.5 py-2 text-sm font-semibold text-[#FCFAF4] transition-colors"
                    : "relative inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] bg-transparent px-3.5 py-2 text-sm font-medium text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
                {typeof badge === "number" && badge > 0 && (
                  <span
                    className={
                      active
                        ? "artman-tabular rounded-full bg-[#FCFAF4] px-1.5 py-0.5 text-[11px] font-bold text-[var(--artman-forest)]"
                        : "artman-tabular rounded-full bg-[var(--artman-forest)] px-1.5 py-0.5 text-[11px] font-bold text-[#FCFAF4]"
                    }
                  >
                    {badge.toLocaleString("fa-IR")}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          {isAdmin && (
            <Link
              href="/admin"
              className={
                pathname.startsWith("/admin")
                  ? "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] bg-[var(--artman-forest)] px-3 py-2 text-xs font-semibold text-[#FCFAF4] sm:text-sm"
                  : "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] border border-[var(--artman-forest-border)] bg-[var(--artman-forest-soft)] px-3 py-2 text-xs font-semibold text-[var(--artman-forest)] transition-colors hover:bg-[var(--artman-forest)] hover:text-[#FCFAF4] sm:text-sm"
              }
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">پنل مدیریت</span>
              <span className="sm:hidden">مدیریت</span>
            </Link>
          )}

          {isAuthenticated ? (
            <Link
              href="/profile"
              className={
                pathname.startsWith("/profile")
                  ? "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] bg-[var(--artman-sand)] px-3 py-2 text-xs font-semibold text-[var(--artman-ink)] sm:text-sm"
                  : "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-3 py-2 text-xs font-medium text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)] sm:text-sm"
              }
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[110px] truncate">{userDisplay}</span>
            </Link>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname === "/login" ? "/" : pathname)}`}
              className="inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] bg-[var(--artman-forest)] px-3.5 py-2 text-xs font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)] sm:text-sm"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ورود</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

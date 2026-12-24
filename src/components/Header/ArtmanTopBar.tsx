"use client";

import { useEffect, useRef, useState } from "react";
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
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";
import { ArtmanScrollProgress } from "@/components/artman/ArtmanMotion";

const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toFaDigits = (n: number) =>
  String(n).replace(/\d/g, (d) => FA_DIGITS[Number(d)]);

export default function ArtmanTopBar() {
  const pathname = usePathname();
  const { totalItems } = useCart();
  const { user, isAdmin, isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [badgePopKey, setBadgePopKey] = useState(0);
  const prevTotalItemsRef = useRef<number>(totalItems);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (totalItems > 0 && totalItems !== prevTotalItemsRef.current) {
      setBadgePopKey((k) => k + 1);
    }
    prevTotalItemsRef.current = totalItems;
  }, [totalItems]);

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
    <header
      className={`relative overflow-x-clip border-b border-[var(--artman-border)] bg-white/92 backdrop-blur-md transition-[shadow,background-color] duration-300 sm:sticky sm:top-0 sm:z-30 ${
        scrolled ? "shadow-[0_8px_28px_rgba(17,15,19,0.07)]" : "shadow-none"
      }`}
      style={{
        backgroundColor: scrolled
          ? "rgba(255, 255, 255, 0.94)"
          : "rgba(255, 255, 255, 0.98)",
        borderBottomColor: scrolled ? "var(--artman-border)" : "rgba(228, 227, 222, 0.65)",
      }}
    >
      <div className="artman-gold-bar artman-gold-sheen" aria-hidden="true" />
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:gap-3 sm:px-6 sm:py-2.5">
        <Link
          href="/"
          className="flex min-h-[44px] min-w-0 shrink-0 items-center gap-2 rounded-[12px] text-[var(--artman-charcoal)]"
          style={{ color: "var(--artman-charcoal)" }}
        >
          <span className="hidden sm:flex sm:items-center">
            <ArtmanLogo
              variant="full"
              decorative
              className="h-10 w-auto shrink-0"
            />
            <span className="sr-only">آرتمان شوز — صفحه اصلی</span>
          </span>
          <span className="flex items-center gap-2 sm:hidden">
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-0.5"
              style={{
                backgroundColor: "var(--artman-soft)",
                borderColor: "var(--artman-border)",
              }}
            >
              <ArtmanLogo variant="mark" decorative className="h-8 w-8" />
            </span>
            <span className="flex flex-col leading-tight">
              <span
                className="text-sm font-bold tracking-tight text-[var(--artman-charcoal)]"
                style={{ color: "var(--artman-charcoal)" }}
              >
                آرتمان شوز
              </span>
              <span
                className="text-[10px] text-[var(--artman-ink-muted)]"
                style={{ color: "var(--artman-ink-muted)" }}
              >
                پخش عمده کارتنی
              </span>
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
                    ? "artman-nav-active relative inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] px-3.5 py-2 text-sm font-semibold transition-colors"
                    : "artman-nav-idle relative inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] px-3.5 py-2 text-sm font-medium transition-colors"
                }
              >
                <span className="relative inline-flex shrink-0">
                  <Icon
                    className="h-4 w-4 shrink-0"
                    style={{
                      color: active ? "var(--artman-gold)" : undefined,
                    }}
                    aria-hidden="true"
                  />
                  {typeof badge === "number" && badge > 0 && (
                    <span
                      key={badgePopKey}
                      className={`artman-badge-gold artman-tabular absolute -top-2 -left-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border px-1 text-[10px] leading-none font-bold shadow-xs ${
                        badgePopKey > 0 ? "artman-badge-pop" : ""
                      }`}
                      style={{
                        backgroundColor: "var(--artman-gold)",
                        color: "var(--artman-charcoal)",
                        borderColor: "var(--artman-gold-hover)",
                      }}
                    >
                      {toFaDigits(badge)}
                    </span>
                  )}
                </span>
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isAdmin && (
            <Link
              href="/admin"
              className={
                pathname.startsWith("/admin")
                  ? "artman-nav-admin-active inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3 sm:text-sm"
                  : "artman-nav-admin inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] px-2.5 py-2 text-xs font-semibold transition-colors sm:px-3 sm:text-sm"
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
                  ? "inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] border px-2.5 py-2 text-xs font-semibold sm:px-3 sm:text-sm"
                  : "artman-btn-outline inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] px-2.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:text-sm"
              }
              style={
                pathname.startsWith("/profile")
                  ? {
                      backgroundColor: "var(--artman-soft)",
                      color: "var(--artman-charcoal)",
                      borderColor: "var(--artman-charcoal)",
                    }
                  : undefined
              }
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="max-w-[78px] truncate sm:max-w-[110px]">
                {userDisplay}
              </span>
            </Link>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname === "/login" ? "/" : pathname)}`}
              className="artman-btn-primary inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-[14px] px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>ورود</span>
            </Link>
          )}
        </div>
      </div>
      <ArtmanScrollProgress />
    </header>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogIn, ShoppingBag, User } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";
import { ThemeToggleButton } from "@/components/Theme/ThemeToggleButton";
import { toFaDigits } from "@/lib/home-catalog";

export default function ArtmanTopBar() {
  const pathname = usePathname() || "/";
  const { totalItems } = useCart();
  const { user, isAdmin, isAuthenticated } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [cartBump, setCartBump] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const isHome = pathname === "/";

  const navLinks = [
    {
      href: isHome ? "#catalog" : "/products",
      label: "کاتالوگ",
      active: pathname.startsWith("/products"),
    },
    {
      href: isHome ? "#purchase-steps" : "/#purchase-steps",
      label: "روند خرید",
      active: false,
    },
    {
      href: "/orders",
      label: "سفارش‌ها",
      active: pathname.startsWith("/orders"),
    },
    {
      href: "#contact-footer",
      label: "تماس",
      active: false,
    },
  ];

  const userDisplay =
    user?.first_name?.trim() ||
    user?.authPhone ||
    user?.authEmail ||
    "حساب کاربری";

  const cartAriaLabel =
    totalItems > 0
      ? `سبد خرید، ${toFaDigits(totalItems)} کارتن`
      : "سبد خرید";

  return (
    <header
      className={`sticky top-0 z-30 w-full border-b bg-[var(--artman-bg)] transition-[border-color,box-shadow,background-color] duration-200 ${
        scrolled
          ? "border-[var(--artman-border)] shadow-[var(--artman-shadow-soft)]"
          : "border-transparent"
      }`}
    >
      <div className="mx-auto flex min-h-[68px] w-full max-w-[1200px] items-center justify-between gap-2 px-3 py-1.5 min-[400px]:px-4 sm:min-h-[82px] sm:gap-4 sm:px-6 lg:px-8">
        {/* Right (RTL start): Official Artman Shoes Logo (~30% larger & single accessible label) */}
        <Link
          href="/"
          className="inline-flex min-h-[44px] shrink-0 items-center rounded-2xl transition-opacity duration-200 hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)]"
        >
          <ArtmanLogo
            variant="full"
            decorative
            className="artman-header-logo h-[52px] w-auto max-w-[168px] object-contain min-[400px]:h-[60px] min-[400px]:max-w-[196px] sm:h-[72px] sm:max-w-none"
          />
          <span className="sr-only">آرتمن شوز</span>
        </Link>

        {/* Center (Desktop md+): Clean minimal navigation links */}
        <nav
          aria-label="ناوبری اصلی"
          className="hidden items-center gap-1 md:flex lg:gap-2"
        >
          {navLinks.map(({ href, label, active }) => {
            const isHash = href.startsWith("#");
            const linkClass = active
              ? "relative inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full bg-[var(--artman-soft)] px-3 text-[14px] font-bold text-[var(--artman-ink)] transition-colors duration-200 after:absolute after:right-3 after:bottom-1.5 after:left-3 after:h-[2.5px] after:rounded-full after:bg-[var(--artman-btn-bg)] lg:px-4 lg:text-[15px]"
              : "relative inline-flex min-h-[44px] items-center whitespace-nowrap rounded-full px-3 text-[14px] font-medium text-[var(--artman-ink-muted)] transition-colors duration-200 hover:bg-[var(--artman-soft)]/70 hover:text-[var(--artman-ink)] lg:px-4 lg:text-[15px]";

            if (isHash) {
              return (
                <a key={href} href={href} className={linkClass}>
                  {label}
                </a>
              );
            }

            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={linkClass}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Left (RTL end): Theme toggle, Admin (if admin), Account, Cart pill */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <ThemeToggleButton variant="compact" />

          {isAdmin && (
            <Link
              href="/admin"
              aria-label="پنل مدیریت"
              aria-current={pathname.startsWith("/admin") ? "page" : undefined}
              className={
                pathname.startsWith("/admin")
                  ? "hidden min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-transparent bg-[var(--artman-btn-bg)] px-2.5 text-[13px] font-bold text-[var(--artman-btn-fg)] transition-colors duration-200 hover:bg-[var(--artman-btn-hover)] sm:inline-flex lg:px-3.5"
                  : "hidden min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-2.5 text-[13px] font-semibold text-[var(--artman-ink)] transition-colors duration-200 hover:border-[var(--artman-gold)] sm:inline-flex lg:px-3.5"
              }
            >
              <LayoutDashboard className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">مدیریت</span>
            </Link>
          )}

          {isAuthenticated ? (
            <Link
              href="/profile"
              aria-label={`حساب کاربری ${userDisplay}`}
              aria-current={pathname.startsWith("/profile") ? "page" : undefined}
              className={
                pathname.startsWith("/profile")
                  ? "inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--artman-charcoal)] bg-[var(--artman-soft)] p-0 text-[13px] font-semibold text-[var(--artman-ink)] transition-colors duration-200 sm:h-auto sm:w-auto sm:min-h-[44px] sm:min-w-[44px] sm:px-3.5"
                  : "inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] p-0 text-[13px] font-medium text-[var(--artman-ink)] transition-colors duration-200 hover:border-[var(--artman-gold)] sm:h-auto sm:w-auto sm:min-h-[44px] sm:min-w-[44px] sm:px-3.5"
              }
            >
              <User className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden max-w-[96px] truncate sm:inline md:hidden lg:inline">
                {userDisplay}
              </span>
            </Link>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(pathname === "/login" ? "/" : pathname)}`}
              aria-label="ورود به حساب کاربری"
              className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] p-0 text-[13px] font-medium text-[var(--artman-ink)] transition-colors duration-200 hover:border-[var(--artman-gold)] sm:h-auto sm:w-auto sm:min-h-[44px] sm:min-w-[44px] sm:px-3.5"
            >
              <LogIn className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline md:hidden lg:inline">ورود</span>
            </Link>
          )}

          <Link
            href="/cart"
            aria-label={cartAriaLabel}
            aria-current={pathname.startsWith("/cart") ? "page" : undefined}
            className="artman-cart-pill artman-pressable relative inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[var(--artman-charcoal)] p-0 text-[13px] font-bold text-[var(--artman-primary-ink)] hover:opacity-90 min-[420px]:h-auto min-[420px]:w-auto min-[420px]:min-h-[44px] min-[420px]:min-w-[44px] min-[420px]:px-4 min-[420px]:py-2 sm:px-5 sm:text-[14px]"
          >
            <ShoppingBag
              onAnimationEnd={() => setCartBump(false)}
              className={`h-4 w-4 shrink-0 text-current min-[420px]:hidden ${
                cartBump ? "artman-cart-icon-bump" : ""
              }`}
              aria-hidden="true"
            />
            <span className="hidden min-[420px]:inline">سبد خرید</span>
            {totalItems > 0 && (
              <span
                onAnimationEnd={() => setCartBump(false)}
                className={`inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-1.5 text-[11px] leading-none font-black text-[var(--artman-btn-fg)] tabular-nums max-[419px]:absolute max-[419px]:-top-1 max-[419px]:-left-1 ${
                  cartBump ? "artman-cart-badge-bump" : ""
                }`}
              >
                {toFaDigits(totalItems)}
              </span>
            )}
          </Link>
        </div>
      </div>
    </header>
  );
}

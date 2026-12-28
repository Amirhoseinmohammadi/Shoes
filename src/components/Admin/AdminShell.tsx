"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  ReceiptText,
  Package,
  Users,
  Send,
  KeyRound,
  Settings,
  Store,
  Menu,
  X,
  RefreshCw,
  PanelRightClose,
  PanelRightOpen,
  ChevronLeft,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useArtmanTheme } from "@/contexts/ThemeContext";
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";
import { SlideSheetMotion } from "@/components/artman/ArtmanMotion";
import { ThemeToggleButton } from "@/components/Theme/ThemeToggleButton";

export type AdminTheme = "light" | "dark";

export const ADMIN_THEME_STORAGE_KEY = "artman-admin-theme";
const ADMIN_SIDEBAR_STORAGE_KEY = "artman-admin-sidebar-collapsed";
export const ADMIN_REFRESH_EVENT = "artman-admin-refresh";

export interface AdminNavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  matchExact?: boolean;
}

export const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  {
    href: "/admin",
    label: "داشبورد",
    shortLabel: "داشبورد",
    icon: LayoutDashboard,
    matchExact: true,
  },
  {
    href: "/admin/orders",
    label: "سفارش‌ها و ارسال",
    shortLabel: "سفارش‌ها",
    icon: ClipboardList,
  },
  {
    href: "/admin/checks",
    label: "بررسی چک‌ها",
    shortLabel: "چک‌ها",
    icon: ReceiptText,
  },
  {
    href: "/admin/products",
    label: "محصولات و موجودی",
    shortLabel: "محصولات",
    icon: Package,
  },
  {
    href: "/admin/users",
    label: "مشتریان و اعتبار",
    shortLabel: "مشتریان",
    icon: Users,
  },
  {
    href: "/admin/notifications/telegram",
    label: "اعلان تلگرام",
    shortLabel: "تلگرام",
    icon: Send,
  },
  {
    href: "/admin/recovery",
    label: "بازیابی حساب",
    shortLabel: "بازیابی",
    icon: KeyRound,
  },
  {
    href: "/admin/settings",
    label: "تنظیمات و شرایط",
    shortLabel: "تنظیمات",
    icon: Settings,
  },
];

function isNavItemActive(pathname: string, item: AdminNavItem): boolean {
  if (item.matchExact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function resolvePageTitle(pathname: string): string {
  if (pathname === "/admin/products/new") return "افزودن محصول جدید";
  if (pathname.startsWith("/admin/products/") && pathname !== "/admin/products") {
    return "ویرایش محصول";
  }
  const matched = ADMIN_NAV_ITEMS.find((item) => isNavItemActive(pathname, item));
  return matched?.label ?? "پنل مدیریت";
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/admin";
  const router = useRouter();
  const { user, isAdmin, loading: authLoading, logout } = useAuth();
  const { resolvedTheme } = useArtmanTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Hydrate persisted admin sidebar state safely on client
  useEffect(() => {
    try {
      const savedCollapsed = window.localStorage.getItem(
        ADMIN_SIDEBAR_STORAGE_KEY,
      );
      if (savedCollapsed === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors in private/sandboxed contexts
    }
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(ADMIN_SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const handleQuickRefresh = useCallback(() => {
    setRefreshing(true);
    try {
      window.dispatchEvent(new CustomEvent(ADMIN_REFRESH_EVENT));
    } catch {
      // ignore
    }
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 650);
  }, [router]);

  const currentTitle = useMemo(() => resolvePageTitle(pathname), [pathname]);

  // Keep auth guard clean: do not render admin chrome for non-admins or while resolving auth
  if (authLoading || !isAdmin) {
    return (
      <div
        dir="rtl"
        data-admin-theme={resolvedTheme}
        className="artman-surface min-h-screen w-full overflow-x-clip bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-colors duration-200"
      >
        {children}
      </div>
    );
  }

  const renderNavLinks = (isRail: boolean, onNavigate?: () => void) => (
    <nav
      aria-label="ناوبری پنل مدیریت"
      className="flex flex-1 flex-col gap-1 overflow-y-auto px-2.5 py-3"
    >
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = isNavItemActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            title={isRail ? item.label : undefined}
            className={`group relative flex min-h-[44px] items-center rounded-[14px] text-sm font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-gold)] ${
              isRail ? "justify-center px-0" : "gap-3 px-3"
            } ${
              active
                ? "border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] font-bold text-[var(--artman-gold-ink)]"
                : "border border-transparent text-[var(--artman-ink-muted)] hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)]"
            }`}
          >
            {active && !isRail && (
              <span
                aria-hidden="true"
                className="absolute inset-y-2.5 right-0 w-[3px] rounded-full bg-[var(--artman-gold)]"
              />
            )}
            <Icon
              className={`h-[19px] w-[19px] shrink-0 transition-colors ${
                active
                  ? "text-[var(--artman-gold-ink)]"
                  : "text-[var(--artman-ink-muted)] group-hover:text-[var(--artman-ink)]"
              }`}
              aria-hidden={true}
            />
            {!isRail && <span className="min-w-0 truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div
      dir="rtl"
      data-admin-theme={resolvedTheme}
      className="artman-surface flex min-h-screen w-full overflow-x-clip bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-colors duration-200"
    >
      {/* Desktop Collapsible RTL Sidebar (240px <-> 72px) */}
      <aside
        aria-label="منوی کناری مدیریت"
        className={`hidden shrink-0 border-l border-[var(--artman-border)] bg-[var(--artman-card)] transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col ${
          collapsed ? "w-[72px]" : "w-[240px]"
        }`}
      >
        {/* Brand Header inside Sidebar */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-[var(--artman-border)] px-3 ${
            collapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          <Link
            href="/admin"
            className={`flex min-w-0 items-center gap-2.5 rounded-[12px] py-1 transition-opacity hover:opacity-85 ${
              collapsed ? "justify-center" : ""
            }`}
            title="پیشخوان آرتمن شوز"
          >
            <ArtmanLogo
              variant="mark"
              decorative
              className="h-9 w-9 shrink-0"
            />
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <div className="truncate text-sm font-bold text-[var(--artman-ink)]">
                  آرتمن شوز
                </div>
                <div className="truncate text-[11px] font-medium text-[var(--artman-ink-muted)]">
                  پنل مدیریت عمده
                </div>
              </div>
            )}
          </Link>
        </div>

        {/* Navigation Links */}
        {renderNavLinks(collapsed)}

        {/* Footer Actions: Back to Store + Collapse Toggle */}
        <div className="shrink-0 space-y-1.5 border-t border-[var(--artman-border)] p-2.5">
          <Link
            href="/"
            title={collapsed ? "بازگشت به فروشگاه" : undefined}
            className={`flex min-h-[44px] items-center rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-sm font-medium text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)] ${
              collapsed ? "justify-center px-0" : "gap-2.5 px-3"
            }`}
          >
            <Store
              className="h-[18px] w-[18px] shrink-0 text-[var(--artman-gold-ink)]"
              aria-hidden="true"
            />
            {!collapsed && <span className="truncate">بازگشت به فروشگاه</span>}
          </Link>

          <button
            type="button"
            onClick={() => void logout()}
            title={collapsed ? "خروج از حساب" : undefined}
            aria-label="خروج از حساب"
            className={`flex min-h-[44px] w-full cursor-pointer items-center rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-sm font-medium text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90 ${
              collapsed ? "justify-center px-0" : "gap-2.5 px-3"
            }`}
          >
            <LogOut
              className="h-[18px] w-[18px] shrink-0"
              aria-hidden="true"
            />
            {!collapsed && <span className="truncate">خروج از حساب</span>}
          </button>

          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "باز کردن منوی کناری" : "جمع کردن منوی کناری"}
            title={collapsed ? "باز کردن منو" : "جمع کردن منو"}
            className={`flex min-h-[40px] w-full cursor-pointer items-center rounded-[12px] text-xs font-medium text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)] ${
              collapsed ? "justify-center px-0" : "justify-between px-3"
            }`}
          >
            {!collapsed && <span className="truncate">جمع کردن منو</span>}
            {collapsed ? (
              <PanelRightOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <PanelRightClose className="h-4 w-4 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over RTL Drawer (< lg) */}
      <SlideSheetMotion
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        side="right"
        ariaLabel="منوی پنل مدیریت"
        className="lg:hidden"
        panelClassName="bg-[var(--artman-card)] text-[var(--artman-ink)] border-l border-[var(--artman-border)] max-w-[min(86vw,300px)]"
      >
        <div
          dir="rtl"
          data-admin-theme={resolvedTheme}
          className="flex h-full flex-col bg-[var(--artman-card)] text-[var(--artman-ink)]"
        >
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--artman-border)] px-4">
            <Link
              href="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex min-w-0 items-center gap-2.5"
            >
              <ArtmanLogo
                variant="mark"
                decorative
                className="h-9 w-9 shrink-0"
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-sm font-bold text-[var(--artman-ink)]">
                  آرتمن شوز
                </div>
                <div className="truncate text-[11px] text-[var(--artman-ink-muted)]">
                  مدیریت عمده‌فروشی
                </div>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="بستن منو"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[12px] text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {renderNavLinks(false, () => setMobileOpen(false))}

          <div className="shrink-0 space-y-2 border-t border-[var(--artman-border)] p-3">
            {user && (
              <div className="flex items-center gap-2.5 rounded-[14px] bg-[var(--artman-soft)] px-3 py-2.5 text-xs">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--artman-btn-bg)] font-bold text-[var(--artman-btn-fg)]">
                  {(user.first_name || "م").slice(0, 1)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-bold text-[var(--artman-ink)]">
                    {user.first_name || "مدیر فروشگاه"}
                  </div>
                  <div className="truncate text-[11px] text-[var(--artman-ink-muted)]">
                    دسترسی مدیر
                  </div>
                </div>
              </div>
            )}

            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 text-sm font-medium text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)]"
            >
              <Store
                className="h-4 w-4 shrink-0 text-[var(--artman-gold-ink)]"
                aria-hidden="true"
              />
              <span>بازگشت به فروشگاه</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                void logout();
              }}
              className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 text-sm font-medium text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>خروج از حساب</span>
            </button>
          </div>
        </div>
      </SlideSheetMotion>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Admin Shell Top Header Bar */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-2 border-b border-[var(--artman-border)] bg-[var(--artman-card)] px-3 sm:px-5 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {/* Mobile Menu Trigger */}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="باز کردن منوی مدیریت"
              aria-expanded={mobileOpen}
              className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Breadcrumb / Page Title */}
            <nav
              aria-label="مسیر صفحه"
              className="flex min-w-0 items-center gap-1.5 text-sm"
            >
              <Link
                href="/admin"
                className="hidden shrink-0 items-center gap-1 text-xs font-medium text-[var(--artman-ink-muted)] transition-colors hover:text-[var(--artman-ink)] sm:inline-flex"
              >
                <span>پنل مدیریت</span>
              </Link>
              <ChevronLeft
                className="hidden h-3.5 w-3.5 shrink-0 text-[var(--artman-ink-muted)] sm:block"
                aria-hidden="true"
              />
              <span className="truncate text-sm font-bold text-[var(--artman-ink)] sm:text-[15px]">
                {currentTitle}
              </span>
            </nav>
          </div>

          {/* Right/End Controls: Quick Refresh + Theme Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleQuickRefresh}
              aria-label="به‌روزرسانی صفحه"
              title="به‌روزرسانی داده‌ها"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-2.5 text-xs font-medium text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-gold-soft)] sm:px-3"
            >
              <RefreshCw
                className={`h-4 w-4 shrink-0 ${refreshing ? "animate-spin" : ""}`}
                aria-hidden="true"
              />
              <span className="hidden md:inline">به‌روزرسانی</span>
            </button>

            <ThemeToggleButton variant="admin" />

            <button
              type="button"
              onClick={() => void logout()}
              aria-label="خروج از حساب"
              title="خروج از حساب"
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-2.5 text-xs font-semibold text-[var(--artman-status-danger-fg)] transition-opacity hover:opacity-90 sm:px-3"
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">خروج</span>
            </button>
          </div>
        </header>

        {/* Active Admin Page Content */}
        <div className="min-w-0 flex-1 overflow-x-clip">{children}</div>
      </div>
    </div>
  );
}

export default AdminShell;

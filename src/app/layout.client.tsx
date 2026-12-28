"use client";

import { ReactNode, Suspense, lazy, useEffect } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { ToastProvider } from "@/contexts/ToastContext";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ArtmanThemeProvider } from "@/contexts/ThemeContext";
import { type ThemeConfig } from "@/lib/theme-system";
import {
  formatTelHref,
  HOME_CONTACT_FALLBACK_PHONE,
  resolveHomeSupportPhone,
  toFaDigits,
} from "@/lib/home-catalog";
import PageTransition from "@/components/Common/PageTransition";
import ThemePaletteApplier from "@/components/ThemePaletteApplier";
import ArtmanTopBar from "@/components/Header/ArtmanTopBar";
import "@/components/Home/home-tokens.css";

const Footer = lazy(() => import("@/components/Footer"));
const BottomNavigation = lazy(() => import("@/components/Header"));

const FooterSkeleton = () => (
  <div className="h-32 animate-pulse rounded-t-[28px] bg-[var(--artman-soft)]" />
);

interface RootLayoutClientProps {
  children: ReactNode;
  initialThemeConfig?: ThemeConfig;
  initialSupportPhone?: string;
}

export default function RootLayoutClient({
  children,
  initialThemeConfig,
  initialSupportPhone,
}: RootLayoutClientProps) {
  const pathname = usePathname();
  const isHomeRoute = pathname === "/";
  const isRedesignPreview = pathname?.startsWith("/redesign-preview") ?? false;
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;
  const isLoginRoute = pathname?.startsWith("/login") ?? false;
  const showBottomNav = !isRedesignPreview && !isAdminRoute && !isLoginRoute;
  const showTopBar = !isRedesignPreview && !isAdminRoute && !isLoginRoute;
  const showFooter = !isRedesignPreview && !isAdminRoute && !isLoginRoute;
  const resolvedPhone = resolveHomeSupportPhone(
    initialSupportPhone ?? HOME_CONTACT_FALLBACK_PHONE,
  );
  const footerTelHref = formatTelHref(resolvedPhone);
  const footerPhoneDisplayFa = toFaDigits(resolvedPhone);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <ArtmanThemeProvider initialConfig={initialThemeConfig}>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <ThemePaletteApplier />
              <div
                className={
                  isHomeRoute
                    ? "artman-surface artman-home-scope flex min-h-screen w-full flex-col overflow-x-clip bg-[var(--artman-bg)] text-[var(--artman-ink)]"
                    : "artman-surface flex min-h-screen w-full flex-col overflow-x-clip bg-[var(--artman-bg)] text-[var(--artman-ink)]"
                }
              >
                {showTopBar && <ArtmanTopBar />}

                <main
                  id="main-content"
                  className={
                    showBottomNav && !showFooter
                      ? "w-full flex-1 pb-[calc(116px+env(safe-area-inset-bottom,0px))] md:pb-0"
                      : "w-full flex-1"
                  }
                >
                  <PageTransition>{children}</PageTransition>
                </main>

                {showFooter && (
                  <Suspense fallback={<FooterSkeleton />}>
                    <Footer
                      telHref={footerTelHref}
                      phoneDisplayFa={footerPhoneDisplayFa}
                    />
                  </Suspense>
                )}

                {showBottomNav && (
                  <Suspense fallback={null}>
                    <BottomNavigation />
                  </Suspense>
                )}
              </div>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </ArtmanThemeProvider>
    </MotionConfig>
  );
}

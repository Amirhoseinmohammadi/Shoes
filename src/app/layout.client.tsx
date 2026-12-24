"use client";

import { ReactNode, Suspense, lazy, useEffect } from "react";
import { usePathname } from "next/navigation";
import { MotionConfig } from "framer-motion";
import { ToastProvider } from "@/contexts/ToastContext";
import { CartProvider } from "@/contexts/CartContext";
import { AuthProvider } from "@/contexts/AuthContext";
import { ArtmanThemeProvider } from "@/contexts/ThemeContext";
import { type ThemeConfig } from "@/lib/theme-system";
import PageTransition from "@/components/Common/PageTransition";
import ThemePaletteApplier from "@/components/ThemePaletteApplier";
import ArtmanTopBar from "@/components/Header/ArtmanTopBar";

const Footer = lazy(() => import("@/components/Footer"));
const BottomNavigation = lazy(() => import("@/components/Header"));

const FooterSkeleton = () => (
  <div className="h-32 animate-pulse bg-[var(--artman-sand-soft)]" />
);

interface RootLayoutClientProps {
  children: ReactNode;
  initialThemeConfig?: ThemeConfig;
}

export default function RootLayoutClient({
  children,
  initialThemeConfig,
}: RootLayoutClientProps) {
  const pathname = usePathname();
  const isRedesignPreview = pathname?.startsWith("/redesign-preview") ?? false;
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;
  const isLoginRoute = pathname?.startsWith("/login") ?? false;
  const showBottomNav = !isRedesignPreview && !isAdminRoute && !isLoginRoute;
  const showTopBar = !isRedesignPreview;
  const showFooter = !isRedesignPreview && !isLoginRoute;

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
              <div className="artman-surface flex min-h-screen w-full flex-col bg-[var(--artman-bg)] text-[var(--artman-ink)]">
                {showTopBar && <ArtmanTopBar />}

                <main
                  id="main-content"
                  className={
                    showBottomNav
                      ? "w-full flex-1 pb-20 md:pb-0"
                      : "w-full flex-1"
                  }
                >
                  <PageTransition>{children}</PageTransition>
                </main>

                {showFooter && (
                  <Suspense fallback={<FooterSkeleton />}>
                    <Footer />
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

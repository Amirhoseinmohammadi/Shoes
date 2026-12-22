"use client";

import { useEffect, useState, Suspense } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/contexts/AuthContext";
import {
  TelegramStatus,
  WelcomeToast,
  HomeLoadingSkeleton,
} from "@/components/Home";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";

const Hero = dynamic(() => import("@/components/Hero"), {
  loading: () => (
    <div className="mx-auto mt-5 h-72 max-w-7xl animate-pulse rounded-[22px] bg-[var(--artman-sand-soft)]" />
  ),
  ssr: true,
});

const Products = dynamic(() => import("@/components/Products"), {
  loading: () => (
    <div className="mx-auto max-w-7xl px-4 py-12">
      <LoadingSkeleton type="productGrid" count={8} />
    </div>
  ),
  ssr: true,
});

export default function Home() {
  const { user, loading } = useAuth();
  const [showWelcome, setShowWelcome] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!loading && user?.id && mounted) {
      const welcomeKey = `welcomeShown_user_${user.id}`;

      if (typeof window !== "undefined" && !localStorage.getItem(welcomeKey)) {
        const showTimer = setTimeout(() => {
          setShowWelcome(true);
          localStorage.setItem(welcomeKey, "true");
        }, 500);

        const hideTimer = setTimeout(() => {
          setShowWelcome(false);
        }, 5500);

        return () => {
          clearTimeout(showTimer);
          clearTimeout(hideTimer);
        };
      }
    }
  }, [user?.id, loading, mounted]);

  if (!mounted) {
    return <HomeLoadingSkeleton />;
  }

  return (
    <div className="min-h-screen w-full bg-[var(--artman-ivory)] text-[var(--artman-ink)]">
      <Suspense
        fallback={
          <div className="mx-auto mt-5 h-72 max-w-7xl animate-pulse rounded-[22px] bg-[var(--artman-sand-soft)]" />
        }
      >
        <Hero />
      </Suspense>

      <TelegramStatus loading={loading} user={user} />

      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl px-4 py-12">
            <LoadingSkeleton type="productGrid" count={8} />
          </div>
        }
      >
        <div id="catalog">
          <Products telegramUser={user} />
        </div>
      </Suspense>

      <WelcomeToast show={showWelcome} userName={user?.first_name} />
    </div>
  );
}

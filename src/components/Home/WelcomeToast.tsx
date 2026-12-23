"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface WelcomeToastProps {
  show: boolean;
  userName?: string;
}

export default function WelcomeToast({ show, userName }: WelcomeToastProps) {
  if (!show) return null;

  return (
    <div
      className="animate-fade-in fixed bottom-24 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 transform rounded-[16px] border border-[var(--artman-gold,#C9AF0F)] bg-[var(--artman-charcoal,#110F13)] px-4 py-3 text-white shadow-xl"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--artman-gold,#C9AF0F)]"
          aria-hidden="true"
        />
        <p className="truncate text-xs font-semibold sm:text-sm">
          خوش آمدید {userName || "کاربر عزیز"} — Artman Shoes
        </p>
      </div>
    </div>
  );
}

export function HomeWelcomeToast() {
  const { user, loading } = useAuth();
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(() => {
    if (loading || !user?.id || typeof window === "undefined") return;
    const welcomeKey = `welcomeShown_user_${user.id}`;
    if (localStorage.getItem(welcomeKey)) return;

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
  }, [user?.id, loading]);

  return <WelcomeToast show={showWelcome} userName={user?.first_name} />;
}

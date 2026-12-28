"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle2, ChevronDown, KeyRound, UserPlus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import OtpAuthForm from "@/components/Auth/OtpAuthForm";
import PasswordAuthForm from "@/components/Auth/PasswordAuthForm";
import ForgotPasswordForm from "@/components/Auth/ForgotPasswordForm";
import RecoveryRequestForm from "@/components/Auth/RecoveryRequestForm";
import { ArtmanLogo } from "@/components/artman/ArtmanLogo";
import { ARTMAN_EASE } from "@/components/artman/ArtmanMotion";
import { ThemeToggleButton } from "@/components/Theme/ThemeToggleButton";
import type { AuthChannel, AuthUser } from "@/types/auth";

interface AuthConfig {
  smsEnabled: boolean;
  emailEnabled: boolean;
  legacyTelegramEnabled: boolean;
}

function sanitizeNextPath(raw: string | null): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\")
  ) {
    return "/";
  }
  return trimmed;
}

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeNextPath(searchParams.get("next"));
  const prefersReduced = useReducedMotion();

  const { user, loading: authLoading, isAuthenticated, setAuthenticatedUser } =
    useAuth();

  const [config, setConfig] = useState<AuthConfig>({
    smsEnabled: false,
    emailEnabled: false,
    legacyTelegramEnabled: false,
  });
  const initialModeParam = searchParams.get("mode");
  const [authMode, setAuthMode] = useState<
    "OTP" | "PASSWORD" | "REGISTER" | "FORGOT"
  >(
    initialModeParam === "forgot"
      ? "FORGOT"
      : initialModeParam === "register"
        ? "REGISTER"
        : "PASSWORD",
  );
  const [forgotInitialPhone, setForgotInitialPhone] = useState("");
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  const [showRecovery, setShowRecovery] = useState(false);
  const [recoverySeed, setRecoverySeed] = useState<{
    channel: AuthChannel;
    identifier: string;
    key: number;
  }>({
    channel: "PHONE",
    identifier: "",
    key: 0,
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const smsEnabled = Boolean(data.smsEnabled);
        const emailEnabled = Boolean(data.emailEnabled);
        setConfig({
          smsEnabled,
          emailEnabled,
          legacyTelegramEnabled: Boolean(data.legacyTelegramEnabled),
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSuccess = (verifiedUser: AuthUser) => {
    setAuthenticatedUser(verifiedUser);
    router.replace(nextPath);
  };

  const handleConflict = (channel: AuthChannel, identifier: string) => {
    setRecoverySeed({ channel, identifier, key: Date.now() });
    setShowRecovery(true);
  };

  if (authLoading) {
    return (
      <div
        dir="rtl"
        className="artman-surface flex min-h-screen items-center justify-center bg-[var(--artman-bg)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-gold)] border-t-[var(--artman-charcoal)]" />
          <p className="text-sm font-medium text-[var(--artman-ink-muted)]">
            در حال بررسی وضعیت ورود...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="artman-surface relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[var(--artman-bg)] px-4 py-8 sm:py-12"
    >
      {/* Subtle studio diagonal backdrop cut — strictly clipped inside viewport */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-36 -left-24 h-80 w-[140%] -rotate-6 bg-gradient-to-l from-[var(--artman-gold)]/12 via-[var(--artman-gold)]/4 to-transparent" />
        <div className="absolute -bottom-32 -right-24 h-72 w-[135%] -rotate-6 border-t border-[var(--artman-border)] bg-[var(--artman-soft)]/55" />
      </div>

      <div className="relative z-10 w-full max-w-[460px] space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 py-2 text-xs font-semibold text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:border-[var(--artman-gold-border)] hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
          >
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>بازگشت به فروشگاه</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--artman-ink)]">
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-[var(--artman-btn-bg)]"
              />
              آرتمن شوز
            </span>
            <ThemeToggleButton variant="compact" />
          </div>
        </div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, ease: ARTMAN_EASE }}
          className="relative overflow-hidden rounded-[28px] border border-[var(--artman-border)] bg-[var(--artman-card)] shadow-[var(--artman-shadow-card)]"
        >
          {/* Business-card diagonal charcoal & gold header bar */}
          <div className="artman-gold-bar" aria-hidden="true" />
          {/* Restrained ambient gold corner glow inside card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -left-16 h-40 w-40 rounded-full bg-[var(--artman-gold)]/10 blur-2xl"
          />

          <div className="relative p-5 sm:p-7">
            {/* Animated vector ArtmanLogo (~800ms line draw) */}
            <div className="mb-5 flex flex-col items-center border-b border-[var(--artman-border)] pb-5">
              <div className="flex w-full items-center justify-center rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-4 py-4">
                <ArtmanLogo
                  variant="full"
                  animateDraw
                  className="h-auto w-full max-w-[235px] sm:max-w-[260px]"
                />
              </div>
              <p className="mt-3 text-xs font-medium text-[var(--artman-ink-muted)]">
                سامانه سفارش عمده و پیگیری کارتن آرتمن شوز
              </p>
            </div>

            {isAuthenticated && user ? (
              <div className="space-y-4 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-[var(--artman-gold)] bg-[var(--artman-inverse-bg)] text-[var(--artman-gold)]">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-[var(--artman-ink)]">
                    شما وارد حساب خود شده‌اید
                  </h1>
                  <p
                    dir="ltr"
                    className="artman-ltr mt-1.5 text-center text-xs font-medium text-[var(--artman-ink-muted)]"
                  >
                    {user.authPhone ||
                      user.authEmail ||
                      `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
                      "مشتری گرامی"}
                  </p>
                </div>
                <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                  <Link
                    href={nextPath !== "/" ? nextPath : "/profile"}
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-full bg-[var(--artman-btn-bg)] px-5 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] transition-colors hover:bg-[var(--artman-btn-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                  >
                    {nextPath !== "/" ? "ادامه مسیر قبلی" : "مشاهده حساب کاربری"}
                  </Link>
                  <Link
                    href="/"
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-full border border-[var(--artman-border)] bg-[var(--artman-ivory-elevated)] px-5 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                  >
                    صفحهٔ اصلی
                  </Link>
                </div>
              </div>
            ) : authMode === "FORGOT" ? (
              <ForgotPasswordForm
                initialPhone={forgotInitialPhone}
                onBackToLogin={(message) => {
                  setAuthMode("PASSWORD");
                  setLoginNotice(message ?? null);
                }}
              />
            ) : (
              <div className="space-y-5">
                <div className="text-center sm:text-right">
                  <h1 className="text-xl font-bold text-[var(--artman-ink)]">
                    {authMode === "REGISTER" ? "ساخت حساب کاربری" : "ورود به حساب کاربری"}
                  </h1>
                  <p className="mt-1 text-xs text-[var(--artman-ink-muted)]">
                    {authMode === "REGISTER"
                      ? "مشخصات خود را وارد کنید تا حساب مشتری عمده ساخته شود."
                      : "با شماره موبایل و رمز عبور یا کد یک‌بارمصرف وارد حساب خود شوید."}
                  </p>
                </div>

                {loginNotice && (
                  <p
                    role="status"
                    className="rounded-[12px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-3 py-2.5 text-xs font-medium text-[var(--artman-status-delivered-fg)]"
                  >
                    {loginNotice}
                  </p>
                )}

                {/* Clean studio pill segmented toggle */}
                <div
                  role="tablist"
                  aria-label="روش ورود"
                  className="grid grid-cols-2 gap-1 rounded-full border border-[var(--artman-border)] bg-[var(--artman-soft)] p-1"
                >
                  {(
                    [
                      {
                        id: "PASSWORD",
                        label: "ورود",
                        icon: KeyRound,
                      },
                      {
                        id: "REGISTER",
                        label: "ثبت‌نام",
                        icon: UserPlus,
                      },
                    ] as const
                  ).map((tab) => {
                    const active =
                      authMode === tab.id ||
                      (authMode === "OTP" && tab.id === "PASSWORD");
                    const Icon = tab.icon;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setAuthMode(tab.id);
                          setLoginNotice(null);
                        }}
                        className={`relative flex min-h-[44px] min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))] ${
                          active
                            ? "text-[var(--artman-btn-fg)]"
                            : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId={
                              prefersReduced ? undefined : "artman-auth-mode-pill"
                            }
                            transition={{ duration: 0.24, ease: ARTMAN_EASE }}
                            aria-hidden="true"
                            className="absolute inset-0 rounded-full bg-[var(--artman-btn-bg)] shadow-[var(--artman-shadow-soft)]"
                          />
                        )}
                        <Icon
                          className={`relative z-10 h-3.5 w-3.5 shrink-0 ${
                            active ? "text-[var(--artman-btn-fg)]" : "opacity-75"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="relative z-10 truncate">
                          {tab.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Auth form content with crisp LTR input support */}
                <div className="min-w-0">
                  {authMode === "OTP" ? (
                    <OtpAuthForm
                      purpose="LOGIN"
                      smsEnabled={config.smsEnabled}
                      emailEnabled={config.emailEnabled}
                      onSuccess={handleSuccess}
                      onConflict={handleConflict}
                    />
                  ) : (
                    <PasswordAuthForm
                      key={authMode}
                      registering={authMode === "REGISTER"}
                      smsEnabled={config.smsEnabled}
                      onSuccess={handleSuccess}
                      onForgotPassword={(phoneValue) => {
                        setForgotInitialPhone(phoneValue);
                        setLoginNotice(null);
                        setAuthMode("FORGOT");
                      }}
                    />
                  )}
                  {(config.smsEnabled || config.emailEnabled) &&
                    authMode !== "REGISTER" && (
                      <button
                        type="button"
                        className="mt-3 inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-4 text-xs font-bold text-[var(--artman-gold-ink)] transition-colors hover:bg-[var(--artman-btn-bg)] hover:text-[var(--artman-btn-fg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                        onClick={() =>
                          setAuthMode(authMode === "OTP" ? "PASSWORD" : "OTP")
                        }
                      >
                        {authMode === "OTP"
                          ? "ورود با رمز عبور"
                          : "ورود با کد یک‌بارمصرف"}
                      </button>
                    )}
                </div>

                <div className="border-t border-[var(--artman-border)] pt-4">
                  <button
                    type="button"
                    aria-expanded={showRecovery}
                    onClick={() => setShowRecovery((prev) => !prev)}
                    className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[14px] px-2 text-right text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-gold-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
                  >
                    <span className="min-w-0 leading-relaxed">
                      حساب قدیمی تلگرام دارید یا دسترسی به آن را از دست داده‌اید؟
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[var(--artman-ink-muted)] transition-transform duration-200 ${
                        showRecovery ? "rotate-180" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {showRecovery && (
                    <div className="mt-3 rounded-[18px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3.5">
                      <RecoveryRequestForm
                        key={recoverySeed.key}
                        defaultChannel={recoverySeed.channel}
                        defaultIdentifier={recoverySeed.identifier}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div
          dir="rtl"
          className="artman-surface flex min-h-screen items-center justify-center bg-[var(--artman-bg)] px-4"
        >
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-[var(--artman-gold)] border-t-[var(--artman-charcoal)]" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}

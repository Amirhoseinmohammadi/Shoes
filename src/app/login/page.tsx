"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import OtpAuthForm from "@/components/Auth/OtpAuthForm";
import PasswordAuthForm from "@/components/Auth/PasswordAuthForm";
import RecoveryRequestForm from "@/components/Auth/RecoveryRequestForm";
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

  const { user, loading: authLoading, isAuthenticated, setAuthenticatedUser } =
    useAuth();

  const [config, setConfig] = useState<AuthConfig>({
    smsEnabled: true,
    emailEnabled: true,
    legacyTelegramEnabled: false,
  });
  const [configLoaded, setConfigLoaded] = useState(false);
  const [authMode, setAuthMode] = useState<"OTP" | "PASSWORD">("PASSWORD");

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
        if (smsEnabled || emailEnabled) {
          setAuthMode("OTP");
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setConfigLoaded(true);
      });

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
        className="flex min-h-screen items-center justify-center bg-[var(--artman-ivory)] px-4"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
          <p className="text-sm text-[var(--artman-ink-muted)]">
            در حال بررسی وضعیت ورود...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[var(--artman-ivory)] px-4 py-8"
    >
      <div className="w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center gap-1 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
          >
            بازگشت به فروشگاه
          </Link>
          <span className="text-xs font-bold text-[var(--artman-forest)]">
            آرتمان شوز
          </span>
        </div>

        <main className="rounded-[20px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-5 shadow-[var(--artman-shadow-card)] sm:p-6">
          {isAuthenticated && user ? (
            <div className="space-y-4 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-forest-soft)] text-xl font-bold text-[var(--artman-forest)]">
                ✓
              </div>
              <div>
                <h1 className="text-lg font-bold text-[var(--artman-ink)]">
                  شما وارد حساب خود شده‌اید
                </h1>
                <p className="mt-1 text-xs text-[var(--artman-ink-muted)]">
                  {user.authPhone ||
                    user.authEmail ||
                    `${user.first_name || ""} ${user.last_name || ""}`.trim() ||
                    "مشتری گرامی"}
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link
                  href={nextPath !== "/" ? nextPath : "/profile"}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-[14px] bg-[var(--artman-forest)] px-4 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
                >
                  {nextPath !== "/" ? "ادامه مسیر قبلی" : "مشاهده پروفایل"}
                </Link>
                <Link
                  href="/"
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory)] px-4 py-2.5 text-sm font-semibold text-[var(--artman-ink)] transition-colors hover:bg-[var(--artman-sand-soft)]"
                >
                  صفحه اصلی
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <h1 className="text-xl font-bold text-[var(--artman-ink)]">
                  ورود یا ثبت‌نام
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--artman-ink-muted)]">
                  {authMode === "PASSWORD"
                    ? "با شماره موبایل و رمز عبور ثبت‌شده وارد حساب کاربری یا پنل مدیریت شوید."
                    : "با شماره موبایل یا ایمیل وارد شوید. اگر هنوز حسابی ندارید، حساب شما به‌صورت خودکار ساخته می‌شود."}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="روش ورود"
                className="grid grid-cols-2 gap-1.5 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === "PASSWORD"}
                  onClick={() => setAuthMode("PASSWORD")}
                  className={`min-h-[40px] cursor-pointer rounded-[11px] px-3 py-1.5 text-xs font-bold transition-colors ${
                    authMode === "PASSWORD"
                      ? "bg-[var(--artman-charcoal)] text-[#FFFFFF]"
                      : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                  }`}
                >
                  رمز عبور
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authMode === "OTP"}
                  onClick={() => setAuthMode("OTP")}
                  className={`min-h-[40px] cursor-pointer rounded-[11px] px-3 py-1.5 text-xs font-bold transition-colors ${
                    authMode === "OTP"
                      ? "bg-[var(--artman-charcoal)] text-[#FFFFFF]"
                      : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                  }`}
                >
                  کد یک‌بارمصرف
                </button>
              </div>

              {authMode === "PASSWORD" ? (
                <PasswordAuthForm onSuccess={handleSuccess} />
              ) : (
                <>
                  {configLoaded && !config.smsEnabled && !config.emailEnabled && (
                    <div className="rounded-[14px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] p-3 text-xs leading-relaxed text-[var(--artman-status-pending-fg)]">
                      در حال حاضر سرویس ارسال پیامک و ایمیل هنوز پیکربندی نشده است.
                      می‌توانید از تب «رمز عبور» یا بخش بازیابی حساب در پایین صفحه
                      استفاده کنید.
                    </div>
                  )}

                  {configLoaded &&
                    config.smsEnabled !== config.emailEnabled && (
                      <p className="rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-3 py-2 text-[11px] text-[var(--artman-ink-muted)]">
                        {!config.smsEnabled
                          ? "توجه: سرویس پیامک موقتاً غیرفعال است؛ لطفاً با ایمیل وارد شوید."
                          : "توجه: سرویس ایمیل موقتاً غیرفعال است؛ لطفاً با شماره موبایل وارد شوید."}
                      </p>
                    )}

                  <OtpAuthForm
                    purpose="LOGIN"
                    smsEnabled={config.smsEnabled}
                    emailEnabled={config.emailEnabled}
                    onSuccess={handleSuccess}
                    onConflict={handleConflict}
                  />
                </>
              )}

              <div className="border-t border-[var(--artman-sand-strong)]/70 pt-4">
                <button
                  type="button"
                  onClick={() => setShowRecovery((prev) => !prev)}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 text-right text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:text-[var(--artman-forest)]"
                >
                  <span>
                    حساب قدیمی تلگرام دارید یا دسترسی به آن را از دست داده‌اید؟
                  </span>
                  <span className="shrink-0 text-sm">
                    {showRecovery ? "−" : "+"}
                  </span>
                </button>

                {showRecovery && (
                  <div className="mt-3">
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
        </main>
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
          className="flex min-h-screen items-center justify-center bg-[var(--artman-ivory)] px-4"
        >
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-[var(--artman-forest)] border-t-transparent" />
        </div>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}

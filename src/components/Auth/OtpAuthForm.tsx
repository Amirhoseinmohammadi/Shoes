"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import type { AuthChannel, AuthUser, OtpPurpose } from "@/types/auth";

export interface OtpSuccessMeta {
  isNewUser: boolean;
  channel: AuthChannel;
  identifier: string;
}

export interface OtpAuthFormProps {
  purpose?: OtpPurpose;
  defaultChannel?: AuthChannel;
  smsEnabled?: boolean;
  emailEnabled?: boolean;
  onSuccess: (user: AuthUser, meta: OtpSuccessMeta) => void;
  onConflict?: (channel: AuthChannel, identifier: string) => void;
  submitLabel?: string;
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function normalizeDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const pIdx = PERSIAN_DIGITS.indexOf(digit);
    if (pIdx >= 0) return String(pIdx);
    return String(ARABIC_DIGITS.indexOf(digit));
  });
}

function normalizeIdentifier(channel: AuthChannel, raw: string): string {
  const trimmed = raw.trim();
  if (channel === "PHONE") {
    return normalizeDigits(trimmed).replace(/[\s\-()]/g, "");
  }
  return trimmed.toLowerCase();
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  const text =
    mins > 0
      ? `${mins}:${String(secs).padStart(2, "0")}`
      : `${secs} ثانیه`;
  return text.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

function isValidClientIdentifier(channel: AuthChannel, value: string): boolean {
  if (channel === "PHONE") {
    return /^(\+98|0098|0)?9\d{9}$/.test(value);
  }
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export default function OtpAuthForm({
  purpose = "LOGIN",
  defaultChannel = "PHONE",
  smsEnabled = true,
  emailEnabled = true,
  onSuccess,
  onConflict,
  submitLabel,
}: OtpAuthFormProps) {
  const resolvedInitialChannel: AuthChannel =
    defaultChannel === "PHONE" && !smsEnabled && emailEnabled
      ? "EMAIL"
      : defaultChannel === "EMAIL" && !emailEnabled && smsEnabled
        ? "PHONE"
        : defaultChannel;

  const [channel, setChannel] = useState<AuthChannel>(resolvedInitialChannel);
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"IDENTIFIER" | "CODE">("IDENTIFIER");
  const [maskedIdentifier, setMaskedIdentifier] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [error, setError] = useState("");
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(
    null,
  );
  const [conflictTriggered, setConflictTriggered] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);

  const identifierInputId = useId();
  const codeInputId = useId();
  const errorId = useId();
  const codeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendTimer]);

  useEffect(() => {
    if (step === "CODE") {
      const id = window.setTimeout(() => codeInputRef.current?.focus(), 0);
      return () => window.clearTimeout(id);
    }
  }, [step]);

  const activeChannelEnabled =
    channel === "PHONE" ? smsEnabled : emailEnabled;

  const handleChannelChange = (next: AuthChannel) => {
    if (loading || next === channel) return;
    setChannel(next);
    setIdentifier("");
    setCode("");
    setStep("IDENTIFIER");
    setError("");
    setInfoMessage("");
    setConflictTriggered(false);
    setRemainingAttempts(null);
  };

  const requestOtp = async (isResend = false) => {
    const normalized = normalizeIdentifier(channel, identifier);
    setError("");
    setInfoMessage("");
    setConflictTriggered(false);
    setRemainingAttempts(null);

    if (!activeChannelEnabled) {
      setError(
        channel === "PHONE"
          ? "ورود با پیامک در حال حاضر فعال نیست. لطفاً از ایمیل استفاده کنید."
          : "ورود با ایمیل در حال حاضر فعال نیست. لطفاً از شماره موبایل استفاده کنید.",
      );
      return;
    }

    if (!normalized) {
      setError(
        channel === "PHONE"
          ? "شماره موبایل را وارد کنید"
          : "نشانی ایمیل را وارد کنید",
      );
      return;
    }

    if (!isValidClientIdentifier(channel, normalized)) {
      setError(
        channel === "PHONE"
          ? "شماره موبایل معتبر نیست (مثال: 09123456789)"
          : "نشانی ایمیل معتبر نیست",
      );
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel,
          identifier: normalized,
          purpose,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data?.code === "IDENTIFIER_CONFLICT") {
        setConflictTriggered(true);
        setError(
          data.error ||
            "این شماره یا ایمیل قبلاً به حساب دیگری متصل شده است.",
        );
        return;
      }

      if (res.status === 429) {
        const retrySec = Number(data?.retryAfterSeconds ?? 0);
        if (Number.isFinite(retrySec) && retrySec > 0) {
          setResendTimer(Math.ceil(retrySec));
        }
        setError(
          data?.error ||
            "تعداد درخواست‌ها زیاد بوده است. لطفاً کمی صبر کنید و دوباره تلاش کنید.",
        );
        return;
      }

      if (res.status === 503) {
        setError(
          data?.error ||
            "سرویس ارسال کد موقتاً در دسترس نیست. لطفاً روش دیگری را امتحان کنید.",
        );
        return;
      }

      if (!res.ok || !data?.success) {
        setError(data?.error || "خطا در ارسال کد تأیید");
        return;
      }

      setIdentifier(normalized);
      setMaskedIdentifier(data.maskedIdentifier || normalized);
      setResendTimer(Number(data.resendAfterSeconds ?? 60));
      setInfoMessage(
        data.message ||
          (isResend
            ? "کد تأیید جدید ارسال شد."
            : "کد ۶ رقمی تأیید ارسال شد."),
      );
      setCode("");
      setStep("CODE");
    } catch {
      setError("خطای ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const handleIdentifierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    void requestOtp(false);
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;

    const normalized = normalizeIdentifier(channel, identifier);
    const cleanedCode = normalizeDigits(code).replace(/\D/g, "");

    setError("");
    setConflictTriggered(false);
    setRemainingAttempts(null);

    if (cleanedCode.length !== 6) {
      setError("کد تأیید باید دقیقاً ۶ رقم باشد");
      codeInputRef.current?.focus();
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel,
          identifier: normalized,
          code: cleanedCode,
          purpose,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data?.code === "IDENTIFIER_CONFLICT") {
        setConflictTriggered(true);
        setError(
          data.error ||
            "این شماره یا ایمیل قبلاً به حساب دیگری متصل شده است.",
        );
        return;
      }

      if (res.status === 429) {
        setError(
          data?.error ||
            "تعداد تلاش‌های ناموفق به حداکثر رسید. لطفاً کد جدید دریافت کنید.",
        );
        return;
      }

      if (!res.ok || !data?.success || !data?.user) {
        if (typeof data?.remainingAttempts === "number") {
          setRemainingAttempts(data.remainingAttempts);
        }
        setError(data?.error || "کد وارد‌شده معتبر نیست");
        return;
      }

      onSuccess(data.user as AuthUser, {
        isNewUser: Boolean(data.isNewUser),
        channel,
        identifier: normalized,
      });
    } catch {
      setError("خطای ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const normalizedForConflict = normalizeIdentifier(channel, identifier);

  return (
    <div dir="rtl" className="w-full min-w-0 space-y-4">
      {/* Channel tabs */}
      <div
        role="tablist"
        aria-label="انتخاب روش تأیید"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={channel === "PHONE"}
          disabled={loading}
          onClick={() => handleChannelChange("PHONE")}
          className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${
            channel === "PHONE"
              ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] shadow-sm"
              : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
          } disabled:opacity-50`}
        >
          <span>شماره موبایل</span>
          {!smsEnabled && (
            <span className="rounded bg-[var(--artman-status-warning-bg)] px-1 py-0.5 text-[10px] font-medium text-[var(--artman-status-warning-fg)]">
              غیرفعال
            </span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channel === "EMAIL"}
          disabled={loading}
          onClick={() => handleChannelChange("EMAIL")}
          className={`flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-bold transition ${
            channel === "EMAIL"
              ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)] shadow-sm"
              : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
          } disabled:opacity-50`}
        >
          <span>ایمیل</span>
          {!emailEnabled && (
            <span className="rounded bg-[var(--artman-status-warning-bg)] px-1 py-0.5 text-[10px] font-medium text-[var(--artman-status-warning-fg)]">
              غیرفعال
            </span>
          )}
        </button>
      </div>

      {!activeChannelEnabled && (
        <div className="rounded-xl border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] p-3 text-xs leading-relaxed text-[var(--artman-status-warning-fg)]">
          {channel === "PHONE"
            ? "ارسال پیامک در این محیط هنوز فعال نشده است."
            : "ارسال ایمیل در این محیط هنوز فعال نشده است."}
        </div>
      )}

      {step === "IDENTIFIER" ? (
        <form onSubmit={handleIdentifierSubmit} noValidate className="space-y-3">
          <div>
            <label
              htmlFor={identifierInputId}
              className="mb-1.5 block text-xs font-bold text-[var(--artman-ink)]"
            >
              {channel === "PHONE" ? "شماره موبایل" : "نشانی ایمیل"}
            </label>
            <input
              id={identifierInputId}
              type={channel === "PHONE" ? "tel" : "email"}
              inputMode={channel === "PHONE" ? "tel" : "email"}
              autoComplete={channel === "PHONE" ? "tel" : "email"}
              dir="ltr"
              value={identifier}
              disabled={loading}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (error) setError("");
                if (conflictTriggered) setConflictTriggered(false);
              }}
              placeholder={
                channel === "PHONE" ? "09123456789" : "you@example.com"
              }
              className="box-border min-h-11 w-full min-w-0 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-3.5 py-2.5 text-right text-sm text-[var(--artman-ink)] outline-none placeholder:text-[var(--artman-ink-muted)]/60 focus:border-[var(--artman-charcoal)] focus:ring-2 focus:ring-[var(--artman-gold)]/35 disabled:opacity-50"
            />
            {channel === "PHONE" && (
              <p className="mt-1 text-[11px] text-[var(--artman-ink-muted)]">
                می‌توانید با ۰۹، +۹۸ یا ارقام فارسی وارد کنید.
              </p>
            )}
          </div>

          {error && (
            <div
              id={errorId}
              role="alert"
              className="space-y-2 rounded-xl border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs leading-relaxed text-[var(--artman-status-danger-fg)]"
            >
              <p>{error}</p>
              {conflictTriggered && onConflict && (
                <button
                  type="button"
                  onClick={() => onConflict(channel, normalizedForConflict)}
                  className="inline-flex min-h-9 items-center rounded-lg border border-[var(--artman-status-danger-border)] bg-[var(--artman-card)] px-3 py-1.5 text-xs font-bold text-[var(--artman-status-danger-fg)] transition hover:bg-[var(--artman-soft)]"
                >
                  ثبت درخواست بررسی و بازیابی حساب
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !activeChannelEnabled}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[16px] bg-[var(--artman-btn-bg)] px-4 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition hover:bg-[var(--artman-btn-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                در حال ارسال کد...
              </>
            ) : (
              submitLabel ||
              (purpose === "LINK" ? "ارسال کد تأیید اتصال" : "دریافت کد تأیید")
            )}
          </button>
        </form>
      ) : (
        <form onSubmit={handleVerifySubmit} noValidate className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs">
            <div className="min-w-0">
              <p className="text-[var(--artman-ink-muted)]">
                کد ۶ رقمی ارسال شد به:
              </p>
              <p
                dir="ltr"
                className="mt-0.5 truncate text-right font-mono text-sm font-bold text-[var(--artman-ink)]"
              >
                {maskedIdentifier || identifier}
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setStep("IDENTIFIER");
                setCode("");
                setError("");
                setInfoMessage("");
                setRemainingAttempts(null);
              }}
              className="shrink-0 rounded-lg border border-[var(--artman-border)] bg-[var(--artman-card)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--artman-ink)] transition hover:border-[var(--artman-gold)] hover:bg-[var(--artman-soft)] disabled:opacity-50"
            >
              ویرایش
            </button>
          </div>

          {infoMessage && (
            <p className="rounded-xl border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-3 py-2 text-xs text-[var(--artman-status-delivered-fg)]">
              {infoMessage}
            </p>
          )}

          <div>
            <label
              htmlFor={codeInputId}
              className="mb-1.5 block text-xs font-bold text-[var(--artman-ink)]"
            >
              کد تأیید ۶ رقمی
            </label>
            <input
              ref={codeInputRef}
              id={codeInputId}
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              maxLength={6}
              value={code}
              disabled={loading}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => {
                const digits = normalizeDigits(e.target.value)
                  .replace(/\D/g, "")
                  .slice(0, 6);
                setCode(digits);
                if (error) setError("");
              }}
              placeholder="------"
              className="box-border min-h-12 w-full min-w-0 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-card)] px-4 py-2.5 text-center font-mono text-xl font-bold tracking-[0.4em] text-[var(--artman-ink)] outline-none placeholder:tracking-normal placeholder:text-[var(--artman-ink-muted)]/60 focus:border-[var(--artman-charcoal)] focus:ring-2 focus:ring-[var(--artman-gold)]/35 disabled:opacity-50"
            />
          </div>

          {error && (
            <div
              id={errorId}
              role="alert"
              className="space-y-2 rounded-xl border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs leading-relaxed text-[var(--artman-status-danger-fg)]"
            >
              <p>
                {error}
                {typeof remainingAttempts === "number" && (
                  <span className="mt-1 block font-semibold">
                    تعداد تلاش باقی‌مانده:{" "}
                    {remainingAttempts.toLocaleString("fa-IR")}
                  </span>
                )}
              </p>
              {conflictTriggered && onConflict && (
                <button
                  type="button"
                  onClick={() => onConflict(channel, normalizedForConflict)}
                  className="inline-flex min-h-9 items-center rounded-lg border border-[var(--artman-status-danger-border)] bg-[var(--artman-card)] px-3 py-1.5 text-xs font-bold text-[var(--artman-status-danger-fg)] transition hover:bg-[var(--artman-soft)]"
                >
                  ثبت درخواست بررسی و بازیابی حساب
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || code.length !== 6}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[16px] bg-[var(--artman-btn-bg)] px-4 py-2.5 text-sm font-bold text-[var(--artman-btn-fg)] shadow-[var(--artman-shadow-soft)] transition hover:bg-[var(--artman-btn-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                در حال بررسی کد...
              </>
            ) : purpose === "LINK" ? (
              "تأیید و اتصال"
            ) : (
              "تأیید و ورود"
            )}
          </button>

          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="text-[var(--artman-ink-muted)]">
              کد را دریافت نکردید؟
            </span>
            <button
              type="button"
              disabled={loading || resendTimer > 0}
              onClick={() => void requestOtp(true)}
              className="font-bold text-[var(--artman-gold-ink)] transition hover:underline disabled:cursor-not-allowed disabled:text-[var(--artman-ink-muted)]/50 disabled:no-underline"
            >
              {resendTimer > 0
                ? `ارسال مجدد تا ${formatCountdown(resendTimer)}`
                : "ارسال مجدد کد"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

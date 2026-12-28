"use client";

import React, { useEffect, useState } from "react";
import { Eye, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";
import OtpSixDigitInput, { normalizeOtpDigits } from "./OtpSixDigitInput";
import type { AuthChannel } from "@/types/auth";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${safe} ثانیه`.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

interface SecurityPasswordSectionProps {
  hasPassword: boolean;
  authPhone?: string | null;
  phoneVerified?: boolean;
  authEmail?: string | null;
  emailVerified?: boolean;
  smsEnabled: boolean;
  emailEnabled: boolean;
  onPasswordUpdated: () => Promise<void> | void;
}

export default function SecurityPasswordSection({
  hasPassword,
  authPhone,
  phoneVerified,
  authEmail,
  emailVerified,
  smsEnabled,
  emailEnabled,
  onPasswordUpdated,
}: SecurityPasswordSectionProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  // Re-auth OTP flow for legacy passwordless users
  const [setupStep, setSetupStep] = useState<"IDLE" | "OTP" | "SET">("IDLE");
  const [otpCode, setOtpCode] = useState("");
  const [otpTimer, setOtpTimer] = useState(0);
  const [resetToken, setResetToken] = useState("");
  const [maskedTarget, setMaskedTarget] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);

  const reauthChannel: AuthChannel | null =
    phoneVerified && authPhone
      ? "PHONE"
      : emailVerified && authEmail
        ? "EMAIL"
        : null;
  const reauthIdentifier =
    reauthChannel === "PHONE" ? authPhone : reauthChannel === "EMAIL" ? authEmail : null;
  const reauthProviderEnabled =
    reauthChannel === "PHONE"
      ? smsEnabled
      : reauthChannel === "EMAIL"
        ? emailEnabled
        : false;

  useEffect(() => {
    if (otpTimer <= 0) return;
    const id = window.setInterval(() => {
      setOtpTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [otpTimer]);

  const clearFieldErr = (key: string) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (feedback) setFeedback(null);
  };

  const requestReauthOtp = async () => {
    if (!reauthChannel || !reauthIdentifier || otpBusy) return;
    setFeedback(null);
    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/password/reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel: reauthChannel,
          identifier: reauthIdentifier,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 429) {
        const retrySec = Number(data?.retryAfterSeconds ?? 0);
        if (Number.isFinite(retrySec) && retrySec > 0) {
          setOtpTimer(Math.ceil(retrySec));
        }
        setFeedback({
          ok: false,
          message: data?.error || "لطفاً کمی بعد دوباره تلاش کنید.",
        });
        return;
      }
      if (!res.ok || !data?.success) {
        setFeedback({
          ok: false,
          message: data?.error || "ارسال کد تأیید انجام نشد.",
        });
        return;
      }
      setMaskedTarget(data.maskedIdentifier || reauthIdentifier);
      setOtpTimer(Number(data.resendAfterSeconds ?? 60));
      setOtpCode("");
      setSetupStep("OTP");
      setFeedback({
        ok: true,
        message:
          reauthChannel === "PHONE"
            ? "کد ۶ رقمی تأیید به شماره موبایل تأییدشدهٔ شما پیامک شد."
            : "کد ۶ رقمی تأیید به ایمیل تأییدشدهٔ شما ارسال شد.",
      });
    } catch {
      setFeedback({
        ok: false,
        message: "خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.",
      });
    } finally {
      setOtpBusy(false);
    }
  };

  const verifyReauthOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reauthChannel || !reauthIdentifier || otpBusy) return;
    setFeedback(null);
    const cleaned = normalizeOtpDigits(otpCode);
    if (cleaned.length !== 6) {
      setFeedback({ ok: false, message: "کد تأیید باید دقیقاً ۶ رقم باشد." });
      return;
    }

    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/password/reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel: reauthChannel,
          identifier: reauthIdentifier,
          code: cleaned,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.resetToken) {
        setFeedback({
          ok: false,
          message: data?.error || "کد تأیید نادرست یا منقضی شده است.",
        });
        return;
      }
      setResetToken(data.resetToken);
      setSetupStep("SET");
      setNewPassword("");
      setConfirmPassword("");
      setFieldErrors({});
      setFeedback({
        ok: true,
        message: "هویت شما تأیید شد. اکنون رمز عبور اولیه خود را وارد کنید.",
      });
    } catch {
      setFeedback({
        ok: false,
        message: "خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.",
      });
    } finally {
      setOtpBusy(false);
    }
  };

  const validateNewPasswords = (): Record<string, string> => {
    const errs: Record<string, string> = {};
    if (!newPassword) {
      errs.newPassword = "لطفاً رمز عبور جدید را وارد کنید.";
    } else if (newPassword.length < 8 || newPassword.trim().length < 8) {
      errs.newPassword = "رمز عبور باید حداقل ۸ کاراکتر باشد.";
    } else if (getUtf8ByteLength(newPassword) > 72) {
      errs.newPassword = "طول رمز عبور بیش از حد مجاز است (حداکثر ۷۲ بایت).";
    }
    if (!confirmPassword) {
      errs.confirmPassword = "لطفاً تکرار رمز عبور جدید را وارد کنید.";
    } else if (confirmPassword !== newPassword) {
      errs.confirmPassword = "رمز عبور جدید و تکرار آن یکسان نیستند.";
    }
    return errs;
  };

  const handleChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    const errs = validateNewPasswords();
    if (hasPassword && !currentPassword) {
      errs.currentPassword = "لطفاً رمز عبور فعلی را وارد کنید.";
    }
    if (hasPassword && currentPassword && newPassword === currentPassword) {
      errs.newPassword = "رمز عبور جدید نباید با رمز عبور فعلی یکسان باشد.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/password/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(
          hasPassword
            ? { currentPassword, newPassword, confirmPassword }
            : { resetToken, newPassword, confirmPassword },
        ),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (data?.fieldErrors && typeof data.fieldErrors === "object") {
          setFieldErrors(data.fieldErrors);
        }
        setFeedback({
          ok: false,
          message: data?.error || "ذخیره رمز عبور انجام نشد.",
        });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setResetToken("");
      setSetupStep("IDLE");
      setFieldErrors({});
      setFeedback({
        ok: true,
        message:
          data?.message ||
          "رمز عبور شما با موفقیت ذخیره شد و نشست‌های قبلی باطل شدند.",
      });
      await onPasswordUpdated();
    } catch {
      setFeedback({
        ok: false,
        message: "خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderPasswordField = ({
    id,
    label,
    value,
    onChange,
    show,
    toggleShow,
    autoComplete,
    placeholder,
    errorText,
  }: {
    id: string;
    label: string;
    value: string;
    onChange: (v: string) => void;
    show: boolean;
    toggleShow: () => void;
    autoComplete: string;
    placeholder: string;
    errorText?: string;
  }) => (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-semibold text-[var(--artman-ink)]"
      >
        {label}
      </label>
      <div className="relative">
        <Lock
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
          aria-hidden="true"
        />
        <input
          id={id}
          type={show ? "text" : "password"}
          autoComplete={autoComplete}
          dir="ltr"
          placeholder={placeholder}
          value={value}
          disabled={submitting}
          aria-invalid={Boolean(errorText)}
          onChange={(e) => onChange(e.target.value)}
          className={`artman-ltr min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-ivory-elevated)] py-2 pr-9 pl-11 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
            errorText
              ? "border-[var(--artman-status-danger-border)]"
              : "border-[var(--artman-border)] focus:border-[var(--artman-charcoal)]"
          }`}
        />
        <button
          type="button"
          onClick={toggleShow}
          aria-label={show ? `مخفی کردن ${label}` : `نمایش ${label}`}
          className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)]"
        >
          {show ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {errorText && (
        <p
          role="alert"
          className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
        >
          {errorText}
        </p>
      )}
    </div>
  );

  return (
    <section
      aria-labelledby="security-password-title"
      className="min-w-0 space-y-3.5 rounded-[24px] border border-[var(--artman-border)] bg-[var(--artman-card)] p-5 shadow-[var(--artman-shadow-soft)]"
    >
      <div className="flex items-center gap-2.5">
        <span
          aria-hidden="true"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--artman-soft)] text-[var(--artman-ink)]"
        >
          <KeyRound size={18} />
        </span>
        <div className="min-w-0">
          <h3
            id="security-password-title"
            className="text-sm font-bold text-[var(--artman-ink)]"
          >
            امنیت و رمز عبور
          </h3>
          <p className="text-[11px] text-[var(--artman-ink-muted)]">
            {hasPassword
              ? "با تغییر رمز عبور، تمامی نشست‌های قبلی در دستگاه‌های دیگر بسته می‌شوند."
              : "برای این حساب هنوز رمز عبور تعیین نشده است."}
          </p>
        </div>
      </div>

      {hasPassword ? (
        <form onSubmit={handleChangeSubmit} noValidate className="space-y-3">
          {renderPasswordField({
            id: "profile-current-password",
            label: "رمز عبور فعلی",
            value: currentPassword,
            onChange: (v) => {
              setCurrentPassword(v);
              clearFieldErr("currentPassword");
            },
            show: showCurrent,
            toggleShow: () => setShowCurrent((s) => !s),
            autoComplete: "current-password",
            placeholder: "••••••••",
            errorText: fieldErrors.currentPassword,
          })}
          {renderPasswordField({
            id: "profile-new-password",
            label: "رمز عبور جدید",
            value: newPassword,
            onChange: (v) => {
              setNewPassword(v);
              clearFieldErr("newPassword");
            },
            show: showNew,
            toggleShow: () => setShowNew((s) => !s),
            autoComplete: "new-password",
            placeholder: "حداقل ۸ کاراکتر",
            errorText: fieldErrors.newPassword,
          })}
          {renderPasswordField({
            id: "profile-confirm-password",
            label: "تکرار رمز عبور جدید",
            value: confirmPassword,
            onChange: (v) => {
              setConfirmPassword(v);
              clearFieldErr("confirmPassword");
            },
            show: showConfirm,
            toggleShow: () => setShowConfirm((s) => !s),
            autoComplete: "new-password",
            placeholder: "تکرار رمز عبور جدید",
            errorText: fieldErrors.confirmPassword,
          })}

          {feedback && (
            <p
              role={feedback.ok ? "status" : "alert"}
              className={`rounded-[12px] border px-3 py-2 text-xs font-medium ${
                feedback.ok
                  ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                  : "border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]"
              }`}
            >
              {feedback.message}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="artman-btn-primary inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-2.5 text-sm font-bold transition-colors disabled:opacity-60"
          >
            {submitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                در حال ذخیره تغییرات...
              </>
            ) : (
              "ذخیره تغییرات"
            )}
          </button>
        </form>
      ) : (
        <div className="space-y-3">
          {!reauthChannel ? (
            <div className="rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3 text-xs leading-relaxed text-[var(--artman-ink)]">
              برای تعیین رمز عبور اولیه با امنیت کامل، ابتدا یک شماره موبایل یا
              ایمیل را در بخش «راه‌های تماس ورود» تأیید کنید تا احراز هویت مجدد
              انجام شود.
            </div>
          ) : setupStep === "IDLE" ? (
            <div className="space-y-2.5">
              <div className="rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs leading-relaxed text-[var(--artman-ink-muted)]">
                حساب قدیمی شما فاقد رمز عبور است. برای تعیین رمز اولیه، ابتدا
                کد تأیید یک‌بارمصرف به{" "}
                <strong
                  dir="ltr"
                  className="artman-ltr font-mono text-[var(--artman-ink)]"
                >
                  {reauthIdentifier}
                </strong>{" "}
                ارسال می‌شود.
              </div>
              {!reauthProviderEnabled && (
                <p className="rounded-[12px] border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] px-3 py-2 text-xs text-[var(--artman-status-warning-fg)]">
                  سرویس ارسال کد تأیید در حال حاضر فعال نیست. لطفاً از طریق بخش
                  «درخواست‌های بازیابی» یا پشتیبانی اقدام کنید.
                </p>
              )}
              <button
                type="button"
                disabled={otpBusy || !reauthProviderEnabled}
                onClick={() => void requestReauthOtp()}
                className="artman-btn-primary inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-2.5 text-xs font-bold disabled:opacity-50"
              >
                {otpBusy
                  ? "در حال ارسال کد..."
                  : "ارسال کد تأیید برای تعیین رمز عبور"}
              </button>
            </div>
          ) : setupStep === "OTP" ? (
            <form onSubmit={verifyReauthOtp} noValidate className="space-y-3">
              <p className="text-xs text-[var(--artman-ink-muted)]">
                کد ۶ رقمی ارسال‌شده به{" "}
                <strong dir="ltr" className="artman-ltr font-mono text-[var(--artman-ink)]">
                  {maskedTarget || reauthIdentifier}
                </strong>{" "}
                را وارد کنید:
              </p>
              <OtpSixDigitInput
                value={otpCode}
                onChange={setOtpCode}
                disabled={otpBusy}
                idPrefix="profile-reauth-otp"
              />
              <button
                type="submit"
                disabled={otpBusy || normalizeOtpDigits(otpCode).length !== 6}
                className="artman-btn-primary inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-2.5 text-xs font-bold disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>{otpBusy ? "در حال بررسی..." : "تأیید کد و ادامه"}</span>
              </button>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={otpBusy || otpTimer > 0}
                  onClick={() => void requestReauthOtp()}
                  className="cursor-pointer font-semibold text-[var(--artman-gold-ink)] disabled:cursor-not-allowed disabled:text-[var(--artman-ink-muted)]"
                >
                  {otpTimer > 0
                    ? `ارسال مجدد تا ${formatCountdown(otpTimer)}`
                    : "ارسال مجدد کد"}
                </button>
                <button
                  type="button"
                  onClick={() => setSetupStep("IDLE")}
                  className="cursor-pointer text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
                >
                  انصراف
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleChangeSubmit} noValidate className="space-y-3">
              {renderPasswordField({
                id: "profile-initial-password",
                label: "رمز عبور جدید",
                value: newPassword,
                onChange: (v) => {
                  setNewPassword(v);
                  clearFieldErr("newPassword");
                },
                show: showNew,
                toggleShow: () => setShowNew((s) => !s),
                autoComplete: "new-password",
                placeholder: "حداقل ۸ کاراکتر",
                errorText: fieldErrors.newPassword,
              })}
              {renderPasswordField({
                id: "profile-initial-confirm-password",
                label: "تکرار رمز عبور جدید",
                value: confirmPassword,
                onChange: (v) => {
                  setConfirmPassword(v);
                  clearFieldErr("confirmPassword");
                },
                show: showConfirm,
                toggleShow: () => setShowConfirm((s) => !s),
                autoComplete: "new-password",
                placeholder: "تکرار رمز عبور جدید",
                errorText: fieldErrors.confirmPassword,
              })}
              <button
                type="submit"
                disabled={submitting}
                className="artman-btn-primary inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-2.5 text-sm font-bold disabled:opacity-60"
              >
                {submitting ? "در حال ذخیره..." : "ذخیره تغییرات"}
              </button>
            </form>
          )}

          {feedback && (
            <p
              role={feedback.ok ? "status" : "alert"}
              className={`rounded-[12px] border px-3 py-2 text-xs font-medium ${
                feedback.ok
                  ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                  : "border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]"
              }`}
            >
              {feedback.message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

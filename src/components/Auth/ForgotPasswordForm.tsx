"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Phone,
  ShieldCheck,
} from "lucide-react";
import OtpSixDigitInput, { normalizeOtpDigits } from "./OtpSixDigitInput";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function toAsciiDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const pIdx = PERSIAN_DIGITS.indexOf(digit);
    if (pIdx >= 0) return String(pIdx);
    const aIdx = ARABIC_DIGITS.indexOf(digit);
    return aIdx >= 0 ? String(aIdx) : digit;
  });
}

function normalizePhoneClient(raw: string): string {
  const cleaned = toAsciiDigits(raw).trim().replace(/[\s\-_().]/g, "");
  if (cleaned.startsWith("+98")) return "0" + cleaned.slice(3);
  if (cleaned.startsWith("0098")) return "0" + cleaned.slice(4);
  if (cleaned.startsWith("98") && cleaned.length === 12) {
    return "0" + cleaned.slice(2);
  }
  if (cleaned.startsWith("9") && cleaned.length === 10) return "0" + cleaned;
  return cleaned;
}

function isValidIranPhone(raw: string): boolean {
  return /^09\d{9}$/.test(normalizePhoneClient(raw));
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const text = `${safe} ثانیه`;
  return text.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

interface ForgotPasswordFormProps {
  initialPhone?: string;
  onBackToLogin: (message?: string) => void;
}

type ResetStep = "PHONE" | "CODE" | "PASSWORD" | "DONE";

export default function ForgotPasswordForm({
  initialPhone = "",
  onBackToLogin,
}: ForgotPasswordFormProps) {
  const [step, setStep] = useState<ResetStep>("PHONE");
  const [phone, setPhone] = useState(initialPhone);
  const [maskedPhone, setMaskedPhone] = useState("");
  const [code, setCode] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (resendTimer <= 0) return;
    const id = window.setInterval(() => {
      setResendTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [resendTimer]);

  const requestResetCode = async (isResend = false) => {
    if (loading) return;
    setError(null);
    setInfo(null);
    setFieldErrors({});

    const normalized = normalizePhoneClient(phone);
    if (!phone.trim()) {
      setFieldErrors({ phone: "لطفاً شماره موبایل را وارد کنید." });
      return;
    }
    if (!isValidIranPhone(normalized)) {
      setFieldErrors({
        phone: "شماره موبایل ایران معتبر نیست (مثال: 09123456789).",
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/reset/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: normalized }),
      });
      const data = await res.json().catch(() => null);

      if (res.status === 429) {
        const retrySec = Number(data?.retryAfterSeconds ?? 0);
        if (Number.isFinite(retrySec) && retrySec > 0) {
          setResendTimer(Math.ceil(retrySec));
        }
        setError(
          data?.error ||
            "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی صبر کنید.",
        );
        return;
      }

      if (!res.ok || !data?.success) {
        setError(data?.error || "ارسال کد تأیید انجام نشد. دوباره تلاش کنید.");
        return;
      }

      setPhone(normalized);
      setMaskedPhone(data.maskedIdentifier || normalized);
      setResendTimer(Number(data.resendAfterSeconds ?? 60));
      setCode("");
      setInfo(
        isResend
          ? "در صورت معتبر و تأییدشده بودن شماره، کد جدید ارسال شد."
          : data.message ||
              "اگر این شماره موبایل تأییدشده باشد، کد ۶ رقمی بازیابی ارسال خواهد شد.",
      );
      setStep("CODE");
    } catch {
      setError("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setInfo(null);

    const cleanedCode = normalizeOtpDigits(code);
    if (cleanedCode.length !== 6) {
      setError("کد تأیید باید دقیقاً ۶ رقم باشد.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/reset/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: normalizePhoneClient(phone),
          code: cleanedCode,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success || !data?.resetToken) {
        setError(data?.error || "کد وارد‌شده نادرست یا منقضی شده است.");
        return;
      }

      setResetToken(data.resetToken);
      setNewPassword("");
      setConfirmPassword("");
      setFieldErrors({});
      setStep("PASSWORD");
    } catch {
      setError("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setFieldErrors({});

    const nextFieldErrors: Record<string, string> = {};
    if (!newPassword) {
      nextFieldErrors.newPassword = "لطفاً رمز عبور جدید را وارد کنید.";
    } else if (newPassword.length < 8 || newPassword.trim().length < 8) {
      nextFieldErrors.newPassword = "رمز عبور باید حداقل ۸ کاراکتر باشد.";
    } else if (getUtf8ByteLength(newPassword) > 72) {
      nextFieldErrors.newPassword =
        "طول رمز عبور بیش از حد مجاز است (حداکثر ۷۲ بایت).";
    }

    if (!confirmPassword) {
      nextFieldErrors.confirmPassword = "لطفاً تکرار رمز عبور جدید را وارد کنید.";
    } else if (confirmPassword !== newPassword) {
      nextFieldErrors.confirmPassword = "رمز عبور جدید و تکرار آن یکسان نیستند.";
    }

    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/password/reset/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resetToken,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        if (data?.fieldErrors && typeof data.fieldErrors === "object") {
          setFieldErrors(data.fieldErrors);
        }
        setError(data?.error || "ذخیره رمز عبور جدید انجام نشد.");
        if (
          data?.code === "TOKEN_EXPIRED" ||
          data?.code === "TOKEN_INVALID" ||
          data?.code === "TOKEN_USED"
        ) {
          setResetToken("");
          setStep("PHONE");
        }
        return;
      }

      setResetToken("");
      setStep("DONE");
    } catch {
      setError("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* Compact Step Indicator */}
      {step !== "DONE" && (
        <div
          aria-label="مراحل بازیابی رمز عبور"
          className="flex items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-2 text-[11px] font-semibold"
        >
          {(
            [
              { id: "PHONE", label: "۱. شماره موبایل" },
              { id: "CODE", label: "۲. تأیید کد" },
              { id: "PASSWORD", label: "۳. رمز جدید" },
            ] as const
          ).map((item, idx) => {
            const stepOrder = ["PHONE", "CODE", "PASSWORD"].indexOf(step);
            const active = item.id === step;
            const passed = idx < stepOrder;
            return (
              <span
                key={item.id}
                className={`truncate transition-colors ${
                  active
                    ? "font-bold text-[var(--artman-gold-ink)]"
                    : passed
                      ? "text-[var(--artman-status-delivered-fg)]"
                      : "text-[var(--artman-ink-muted)]"
                }`}
              >
                {item.label}
              </span>
            );
          })}
        </div>
      )}

      {step === "PHONE" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void requestResetCode(false);
          }}
          noValidate
          className="space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-[var(--artman-ink)]">
              بازیابی رمز عبور
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--artman-ink-muted)]">
              شماره موبایل تأییدشدهٔ حساب خود را وارد کنید تا کد تأیید ۶ رقمی
              برای شما پیامک شود.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-phone"
              className="block text-sm font-medium text-[var(--artman-ink)]"
            >
              شماره موبایل
            </label>
            <div className="relative">
              <Phone
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <input
                id="reset-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                dir="ltr"
                placeholder="09123456789"
                value={phone}
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.phone)}
                aria-describedby={fieldErrors.phone ? "reset-phone-err" : undefined}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (fieldErrors.phone) {
                    setFieldErrors((prev) => ({ ...prev, phone: "" }));
                  }
                  if (error) setError(null);
                }}
                className={`artman-ltr artman-tabular min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-card)] py-2.5 pr-10 pl-3.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                  fieldErrors.phone
                    ? "border-[var(--artman-status-danger-border)]"
                    : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
                }`}
              />
            </div>
            {fieldErrors.phone && (
              <p
                id="reset-phone-err"
                role="alert"
                className="text-xs font-medium text-[var(--artman-status-danger-fg)]"
              >
                {fieldErrors.phone}
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                در حال ارسال کد...
              </>
            ) : (
              "ارسال کد تأیید"
            )}
          </button>

          <button
            type="button"
            onClick={() => onBackToLogin()}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-4 text-xs font-semibold text-[var(--artman-ink)] transition-colors hover:border-[var(--artman-gold-border)]"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>بازگشت به صفحه ورود</span>
          </button>
        </form>
      )}

      {step === "CODE" && (
        <form onSubmit={handleVerifyCode} noValidate className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3 text-xs">
            <div className="min-w-0">
              <p className="text-[var(--artman-ink-muted)]">
                کد بازیابی ۶ رقمی برای شماره زیر ارسال شد:
              </p>
              <p
                dir="ltr"
                className="artman-ltr mt-0.5 truncate font-mono text-sm font-bold text-[var(--artman-ink)]"
              >
                {maskedPhone || phone}
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setStep("PHONE");
                setCode("");
                setError(null);
                setInfo(null);
              }}
              className="shrink-0 cursor-pointer rounded-lg border border-[var(--artman-border)] bg-[var(--artman-card)] px-2.5 py-1.5 text-[11px] font-bold text-[var(--artman-ink)] transition hover:border-[var(--artman-gold)] disabled:opacity-50"
            >
              ویرایش شماره موبایل
            </button>
          </div>

          {info && (
            <p
              role="status"
              className="rounded-[12px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-3 py-2 text-xs leading-relaxed text-[var(--artman-status-delivered-fg)]"
            >
              {info}
            </p>
          )}

          <div className="space-y-2">
            <label
              htmlFor="reset-otp-0"
              className="block text-sm font-medium text-[var(--artman-ink)]"
            >
              کد تأیید پیامکی
            </label>
            <OtpSixDigitInput
              value={code}
              onChange={(next) => {
                setCode(next);
                if (error) setError(null);
              }}
              disabled={loading}
              hasError={Boolean(error)}
              idPrefix="reset-otp"
              ariaDescribedBy={error ? "reset-otp-err" : undefined}
            />
          </div>

          {error && (
            <p
              id="reset-otp-err"
              role="alert"
              className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || normalizeOtpDigits(code).length !== 6}
            className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                در حال بررسی کد...
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                <span>تأیید کد</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[var(--artman-ink-muted)]">
              کد را دریافت نکردید؟
            </span>
            <button
              type="button"
              disabled={loading || resendTimer > 0}
              onClick={() => void requestResetCode(true)}
              className="cursor-pointer font-bold text-[var(--artman-gold-ink)] transition hover:underline disabled:cursor-not-allowed disabled:text-[var(--artman-ink-muted)] disabled:no-underline"
            >
              {resendTimer > 0
                ? `ارسال مجدد تا ${formatCountdown(resendTimer)}`
                : "ارسال مجدد کد"}
            </button>
          </div>
        </form>
      )}

      {step === "PASSWORD" && (
        <form onSubmit={handleConfirmPassword} noValidate className="space-y-4">
          <div>
            <h2 className="text-base font-bold text-[var(--artman-ink)]">
              تعیین رمز عبور جدید
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--artman-ink-muted)]">
              رمز عبور جدید حداقل باید ۸ کاراکتر باشد. پس از ذخیره، تمامی نشست‌های
              قبلی شما بسته می‌شوند.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-new-password"
              className="block text-sm font-medium text-[var(--artman-ink)]"
            >
              رمز عبور جدید
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <input
                id="reset-new-password"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                dir="ltr"
                placeholder="حداقل ۸ کاراکتر"
                value={newPassword}
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.newPassword)}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (fieldErrors.newPassword) {
                    setFieldErrors((prev) => ({ ...prev, newPassword: "" }));
                  }
                  if (error) setError(null);
                }}
                className={`artman-ltr min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-card)] py-2.5 pr-10 pl-11 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                  fieldErrors.newPassword
                    ? "border-[var(--artman-status-danger-border)]"
                    : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((s) => !s)}
                aria-label={
                  showNewPassword ? "مخفی کردن رمز عبور جدید" : "نمایش رمز عبور جدید"
                }
                className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)]"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.newPassword && (
              <p
                role="alert"
                className="text-xs font-medium text-[var(--artman-status-danger-fg)]"
              >
                {fieldErrors.newPassword}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="reset-confirm-password"
              className="block text-sm font-medium text-[var(--artman-ink)]"
            >
              تکرار رمز عبور جدید
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <input
                id="reset-confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                dir="ltr"
                placeholder="تکرار رمز عبور جدید"
                value={confirmPassword}
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (fieldErrors.confirmPassword) {
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: "",
                    }));
                  }
                  if (error) setError(null);
                }}
                className={`artman-ltr min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-card)] py-2.5 pr-10 pl-11 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                  fieldErrors.confirmPassword
                    ? "border-[var(--artman-status-danger-border)]"
                    : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((s) => !s)}
                aria-label={
                  showConfirmPassword
                    ? "مخفی کردن تکرار رمز عبور جدید"
                    : "نمایش تکرار رمز عبور جدید"
                }
                className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)]"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p
                role="alert"
                className="text-xs font-medium text-[var(--artman-status-danger-fg)]"
              >
                {fieldErrors.confirmPassword}
              </p>
            )}
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                در حال ذخیره...
              </>
            ) : (
              "ذخیره رمز عبور جدید"
            )}
          </button>
        </form>
      )}

      {step === "DONE" && (
        <div className="space-y-4 py-2 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[var(--artman-ink)]">
              رمز عبور شما با موفقیت تغییر کرد
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--artman-ink-muted)]">
              تمامی نشست‌های قبلی باطل شدند. اکنون با رمز عبور جدید وارد حساب
              خود شوید.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onBackToLogin(
                "رمز عبور شما با موفقیت تغییر کرد. با رمز جدید وارد شوید.",
              )
            }
            className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[14px] px-4 py-3 text-sm font-bold transition-colors"
          >
            ورود با رمز عبور جدید
          </button>
        </div>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import OtpSixDigitInput, { normalizeOtpDigits } from "./OtpSixDigitInput";
import type { AuthUser } from "@/types/auth";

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

function isValidEmailClient(raw: string): boolean {
  const cleaned = toAsciiDigits(raw).trim().toLowerCase();
  if (!cleaned || cleaned.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  return `${safe} ثانیه`.replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

interface PasswordAuthFormProps {
  registering: boolean;
  smsEnabled?: boolean;
  onSuccess: (user: AuthUser) => void;
  onForgotPassword?: (phone: string) => void;
}

export default function PasswordAuthForm({
  registering,
  smsEnabled = false,
  onSuccess,
  onForgotPassword,
}: PasswordAuthFormProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Post-registration inline SMS phone verification state (when SMS is enabled)
  const [verifyUser, setVerifyUser] = useState<AuthUser | null>(null);
  const [otpSent, setOtpSent] = useState(false);
  const [maskedPhone, setMaskedPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpTimer, setOtpTimer] = useState(0);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  useEffect(() => {
    if (otpTimer <= 0) return;
    const id = window.setInterval(() => {
      setOtpTimer((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [otpTimer]);

  const clearFieldError = (field: string) => {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (error) setError(null);
  };

  const sendSignupVerificationSms = async (targetPhone: string) => {
    setOtpBusy(true);
    setOtpError(null);
    setOtpInfo(null);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: targetPhone,
          purpose: "LINK",
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 429) {
        const retrySec = Number(data?.retryAfterSeconds ?? 0);
        if (Number.isFinite(retrySec) && retrySec > 0) {
          setOtpTimer(Math.ceil(retrySec));
        }
        setOtpError(data?.error || "لطفاً کمی بعد دوباره تلاش کنید.");
        return;
      }
      if (!res.ok || !data?.success) {
        setOtpError(
          data?.error || "ارسال کد تأیید انجام نشد. می‌توانید بعداً از حساب کاربری تأیید کنید.",
        );
        return;
      }
      setOtpSent(true);
      setMaskedPhone(data.maskedIdentifier || targetPhone);
      setOtpTimer(Number(data.resendAfterSeconds ?? 60));
      setOtpCode("");
      setOtpInfo("کد ۶ رقمی تأیید به شماره موبایل شما پیامک شد.");
    } catch {
      setOtpError("خطا در ارتباط با سرور. می‌توانید بعداً از حساب کاربری تأیید کنید.");
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifySignupPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyUser || otpBusy) return;
    setOtpError(null);
    const cleaned = normalizeOtpDigits(otpCode);
    if (cleaned.length !== 6) {
      setOtpError("کد تأیید باید دقیقاً ۶ رقم باشد.");
      return;
    }

    setOtpBusy(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel: "PHONE",
          identifier: verifyUser.authPhone || normalizePhoneClient(phone),
          code: cleaned,
          purpose: "LINK",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data?.user) {
        setOtpError(data?.error || "کد وارد‌شده نادرست یا منقضی شده است.");
        return;
      }
      onSuccess(data.user as AuthUser);
    } catch {
      setOtpError("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setOtpBusy(false);
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    const normalizedPhone = normalizePhoneClient(phone);

    if (registering) {
      const fn = firstName.trim().replace(/\s+/g, " ");
      const ln = lastName.trim().replace(/\s+/g, " ");
      if (!fn) {
        nextErrors.firstName = "لطفاً نام خود را وارد کنید.";
      } else if (fn.length < 2) {
        nextErrors.firstName = "نام باید حداقل ۲ کاراکتر باشد.";
      }

      if (!ln) {
        nextErrors.lastName = "لطفاً نام خانوادگی خود را وارد کنید.";
      } else if (ln.length < 2) {
        nextErrors.lastName = "نام خانوادگی باید حداقل ۲ کاراکتر باشد.";
      }

      if (!phone.trim()) {
        nextErrors.phone = "لطفاً شماره موبایل را وارد کنید.";
      } else if (!isValidIranPhone(normalizedPhone)) {
        nextErrors.phone = "شماره موبایل ایران معتبر نیست (مثال: 09123456789).";
      }

      if (email.trim() && !isValidEmailClient(email)) {
        nextErrors.email = "نشانی ایمیل معتبر نیست.";
      }

      if (!password) {
        nextErrors.password = "لطفاً رمز عبور را وارد کنید.";
      } else if (password.length < 8 || password.trim().length < 8) {
        nextErrors.password = "رمز عبور باید حداقل ۸ کاراکتر باشد.";
      } else if (getUtf8ByteLength(password) > 72) {
        nextErrors.password = "طول رمز عبور بیش از حد مجاز است (حداکثر ۷۲ بایت).";
      }

      if (!confirmPassword) {
        nextErrors.confirmPassword = "لطفاً تکرار رمز عبور را وارد کنید.";
      } else if (confirmPassword !== password) {
        nextErrors.confirmPassword = "رمز عبور و تکرار آن یکسان نیستند.";
      }
    } else {
      if (!phone.trim()) {
        nextErrors.phone = "لطفاً شماره موبایل را وارد کنید.";
      } else if (!isValidIranPhone(normalizedPhone)) {
        nextErrors.phone = "شماره موبایل ایران معتبر نیست (مثال: 09123456789).";
      }
      if (!password) {
        nextErrors.password = "لطفاً رمز عبور را وارد کنید.";
      }
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!validateForm()) return;

    const normalizedPhone = normalizePhoneClient(phone);
    setSubmitting(true);
    try {
      const payload = registering
        ? {
            action: "register",
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            phone: normalizedPhone,
            ...(email.trim() ? { email: toAsciiDigits(email).trim().toLowerCase() } : {}),
            password,
            confirmPassword,
          }
        : {
            action: "login",
            phone: normalizedPhone,
            password,
          };

      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success || !data?.user) {
        if (data?.fieldErrors && typeof data.fieldErrors === "object") {
          setFieldErrors(data.fieldErrors);
        }
        setError(
          data?.error ||
            (registering
              ? "ثبت‌نام انجام نشد. اطلاعات وارد‌شده را بررسی کنید."
              : "شماره موبایل یا رمز عبور اشتباه است."),
        );
        return;
      }

      const createdOrLoggedInUser = data.user as AuthUser;
      const shouldVerifyPhone =
        registering &&
        Boolean(data.requiresPhoneVerification ?? smsEnabled) &&
        Boolean(createdOrLoggedInUser.authPhone) &&
        !createdOrLoggedInUser.phoneVerified;

      if (shouldVerifyPhone) {
        setVerifyUser(createdOrLoggedInUser);
        await sendSignupVerificationSms(createdOrLoggedInUser.authPhone!);
        return;
      }

      onSuccess(createdOrLoggedInUser);
    } catch {
      setError("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  };

  // Inline post-registration phone ownership verification view
  if (verifyUser) {
    return (
      <div dir="rtl" className="space-y-4">
        <div className="rounded-[16px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] p-3.5 text-xs leading-relaxed text-[var(--artman-status-delivered-fg)]">
          <div className="mb-1 flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>حساب کاربری شما ساخته شد و وارد شدید</span>
          </div>
          <p>
            برای فعال شدن بازیابی رمز عبور پیامکی، مالکیت شماره موبایل{" "}
            <strong dir="ltr" className="artman-ltr font-mono">
              {maskedPhone || verifyUser.authPhone}
            </strong>{" "}
            را با کد پیامکی تأیید کنید.
          </p>
        </div>

        {otpInfo && (
          <p
            role="status"
            className="rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3 py-2 text-xs text-[var(--artman-ink)]"
          >
            {otpInfo}
          </p>
        )}

        <form onSubmit={handleVerifySignupPhone} noValidate className="space-y-3">
          <label
            htmlFor="signup-otp-0"
            className="block text-sm font-medium text-[var(--artman-ink)]"
          >
            کد تأیید ۶ رقمی پیامکی
          </label>
          <OtpSixDigitInput
            value={otpCode}
            onChange={(next) => {
              setOtpCode(next);
              if (otpError) setOtpError(null);
            }}
            disabled={otpBusy}
            hasError={Boolean(otpError)}
            idPrefix="signup-otp"
          />

          {otpError && (
            <p
              role="alert"
              className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-3 py-2 text-xs font-medium text-[var(--artman-status-danger-fg)]"
            >
              {otpError}
            </p>
          )}

          {otpSent ? (
            <button
              type="submit"
              disabled={otpBusy || normalizeOtpDigits(otpCode).length !== 6}
              className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
            >
              {otpBusy ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
                  در حال بررسی...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>تأیید شماره و ادامه</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              disabled={otpBusy || !verifyUser.authPhone}
              onClick={() =>
                verifyUser.authPhone &&
                void sendSignupVerificationSms(verifyUser.authPhone)
              }
              className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
            >
              {otpBusy ? "در حال ارسال..." : "ارسال کد تأیید پیامکی"}
            </button>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
            <button
              type="button"
              disabled={otpBusy || otpTimer > 0 || !verifyUser.authPhone}
              onClick={() =>
                verifyUser.authPhone &&
                void sendSignupVerificationSms(verifyUser.authPhone)
              }
              className="cursor-pointer font-semibold text-[var(--artman-gold-ink)] hover:underline disabled:cursor-not-allowed disabled:text-[var(--artman-ink-muted)] disabled:no-underline"
            >
              {otpTimer > 0
                ? `ارسال مجدد تا ${formatCountdown(otpTimer)}`
                : "ارسال مجدد کد"}
            </button>
            <button
              type="button"
              disabled={otpBusy}
              onClick={() => onSuccess(verifyUser)}
              className="cursor-pointer font-medium text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)] hover:underline"
            >
              تأیید بعدی از حساب کاربری
            </button>
          </div>
        </form>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
      {registering && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="register-first-name"
              className="block text-xs font-semibold text-[var(--artman-ink)]"
            >
              نام <span className="text-[var(--artman-status-danger-fg)]">*</span>
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <input
                id="register-first-name"
                name="firstName"
                type="text"
                autoComplete="given-name"
                placeholder="نام"
                value={firstName}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.firstName)}
                aria-describedby={
                  fieldErrors.firstName ? "register-first-name-err" : undefined
                }
                onChange={(e) => {
                  setFirstName(e.target.value);
                  clearFieldError("firstName");
                }}
                className={`min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-white)] py-2 pr-9 pl-3 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                  fieldErrors.firstName
                    ? "border-[var(--artman-status-danger-border)]"
                    : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
                }`}
                required
              />
            </div>
            {fieldErrors.firstName && (
              <p
                id="register-first-name-err"
                role="alert"
                className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
              >
                {fieldErrors.firstName}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="register-last-name"
              className="block text-xs font-semibold text-[var(--artman-ink)]"
            >
              نام خانوادگی{" "}
              <span className="text-[var(--artman-status-danger-fg)]">*</span>
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
                aria-hidden="true"
              />
              <input
                id="register-last-name"
                name="lastName"
                type="text"
                autoComplete="family-name"
                placeholder="نام خانوادگی"
                value={lastName}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.lastName)}
                aria-describedby={
                  fieldErrors.lastName ? "register-last-name-err" : undefined
                }
                onChange={(e) => {
                  setLastName(e.target.value);
                  clearFieldError("lastName");
                }}
                className={`min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-white)] py-2 pr-9 pl-3 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                  fieldErrors.lastName
                    ? "border-[var(--artman-status-danger-border)]"
                    : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
                }`}
                required
              />
            </div>
            {fieldErrors.lastName && (
              <p
                id="register-last-name-err"
                role="alert"
                className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
              >
                {fieldErrors.lastName}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="space-y-1">
        <label
          htmlFor="password-login-phone"
          className="block text-xs font-semibold text-[var(--artman-ink)]"
        >
          شماره موبایل{" "}
          {registering && (
            <span className="text-[var(--artman-status-danger-fg)]">*</span>
          )}
        </label>
        <div className="relative">
          <Phone
            className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
            aria-hidden="true"
          />
          <input
            id="password-login-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder="09123456789"
            value={phone}
            disabled={submitting}
            aria-invalid={Boolean(fieldErrors.phone)}
            aria-describedby={
              fieldErrors.phone ? "password-login-phone-err" : undefined
            }
            onChange={(e) => {
              setPhone(e.target.value);
              clearFieldError("phone");
            }}
            className={`artman-ltr artman-tabular min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-white)] py-2 pr-10 pl-3.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
              fieldErrors.phone
                ? "border-[var(--artman-status-danger-border)]"
                : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
            }`}
            required
          />
        </div>
        {fieldErrors.phone && (
          <p
            id="password-login-phone-err"
            role="alert"
            className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
          >
            {fieldErrors.phone}
          </p>
        )}
      </div>

      {registering && (
        <div className="space-y-1">
          <label
            htmlFor="register-email"
            className="block text-xs font-semibold text-[var(--artman-ink)]"
          >
            ایمیل{" "}
            <span className="text-[11px] font-normal text-[var(--artman-ink-muted)]">
              (اختیاری)
            </span>
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
              aria-hidden="true"
            />
            <input
              id="register-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              dir="ltr"
              placeholder="name@example.com"
              value={email}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? "register-email-err" : undefined
              }
              onChange={(e) => {
                setEmail(e.target.value);
                clearFieldError("email");
              }}
              className={`artman-ltr min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-white)] py-2 pr-10 pl-3.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                fieldErrors.email
                  ? "border-[var(--artman-status-danger-border)]"
                  : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
              }`}
            />
          </div>
          {fieldErrors.email && (
            <p
              id="register-email-err"
              role="alert"
              className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
            >
              {fieldErrors.email}
            </p>
          )}
        </div>
      )}

      <div className="space-y-1">
        <label
          htmlFor="password-login-secret"
          className="block text-xs font-semibold text-[var(--artman-ink)]"
        >
          رمز عبور{" "}
          {registering && (
            <span className="text-[var(--artman-status-danger-fg)]">*</span>
          )}
        </label>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
            aria-hidden="true"
          />
          <input
            id="password-login-secret"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"}
            dir="ltr"
            placeholder={registering ? "حداقل ۸ کاراکتر" : "••••••••"}
            value={password}
            disabled={submitting}
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby={
              fieldErrors.password ? "password-login-secret-err" : undefined
            }
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError("password");
            }}
            className={`artman-ltr min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-white)] py-2 pr-10 pl-11 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
              fieldErrors.password
                ? "border-[var(--artman-status-danger-border)]"
                : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
            }`}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
            className="absolute top-1/2 left-1.5 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-[var(--artman-ink-muted)] transition-colors hover:bg-[var(--artman-soft)] hover:text-[var(--artman-ink)]"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {fieldErrors.password && (
          <p
            id="password-login-secret-err"
            role="alert"
            className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
          >
            {fieldErrors.password}
          </p>
        )}
        {!registering && onForgotPassword && (
          <div className="flex justify-start pt-0.5">
            <button
              type="button"
              onClick={() => onForgotPassword(normalizePhoneClient(phone))}
              className="cursor-pointer text-xs font-semibold text-[var(--artman-gold-ink)] transition-colors hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--artman-focus-ring,var(--artman-gold))]"
            >
              رمز عبور خود را فراموش کرده‌اید؟
            </button>
          </div>
        )}
      </div>

      {registering && (
        <div className="space-y-1">
          <label
            htmlFor="register-confirm-password"
            className="block text-xs font-semibold text-[var(--artman-ink)]"
          >
            تکرار رمز عبور{" "}
            <span className="text-[var(--artman-status-danger-fg)]">*</span>
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-[var(--artman-ink-muted)]"
              aria-hidden="true"
            />
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? "text" : "password"}
              autoComplete="new-password"
              dir="ltr"
              placeholder="تکرار رمز عبور"
              value={confirmPassword}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.confirmPassword)}
              aria-describedby={
                fieldErrors.confirmPassword
                  ? "register-confirm-password-err"
                  : undefined
              }
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearFieldError("confirmPassword");
              }}
              className={`artman-ltr min-h-[44px] w-full rounded-[14px] border bg-[var(--artman-white)] py-2 pr-10 pl-11 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 disabled:opacity-50 ${
                fieldErrors.confirmPassword
                  ? "border-[var(--artman-status-danger-border)]"
                  : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
              }`}
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword((s) => !s)}
              aria-label={
                showConfirmPassword
                  ? "مخفی کردن تکرار رمز عبور"
                  : "نمایش تکرار رمز عبور"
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
              id="register-confirm-password-err"
              role="alert"
              className="text-[11px] font-medium text-[var(--artman-status-danger-fg)]"
            >
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>
      )}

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
        disabled={submitting}
        className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
      >
        {submitting ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[var(--artman-btn-fg)] border-t-transparent" />
            در حال بررسی...
          </>
        ) : registering ? (
          "ثبت‌نام و ورود"
        ) : (
          "ورود به حساب"
        )}
      </button>
    </form>
  );
}

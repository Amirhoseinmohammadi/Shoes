"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock, Phone } from "lucide-react";
import type { AuthUser } from "@/types/auth";

interface PasswordAuthFormProps {
  registering: boolean;
  onSuccess: (user: AuthUser) => void;
}

export default function PasswordAuthForm({
  registering,
  onSuccess,
}: PasswordAuthFormProps) {
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!phone.trim() || !password) {
      setError("شماره موبایل و رمز عبور را وارد کنید.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phone.trim(),
          password,
          action: registering ? "register" : "login",
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success || !data?.user) {
        setError(data?.error || "شماره موبایل یا رمز عبور اشتباه است.");
        return;
      }

      onSuccess(data.user as AuthUser);
    } catch {
      setError("خطا در ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <label
          htmlFor="password-login-phone"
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
            id="password-login-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder="09123456789"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="artman-ltr artman-tabular min-h-[44px] w-full rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] py-2.5 pr-10 pl-3.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 hover:border-[var(--artman-ink-muted)]"
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="password-login-secret"
          className="block text-sm font-medium text-[var(--artman-ink)]"
        >
          رمز عبور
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
            placeholder={registering ? "حداقل ۸ نویسه" : "••••••••"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="artman-ltr min-h-[44px] w-full rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] py-2.5 pr-10 pl-11 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/70 hover:border-[var(--artman-ink-muted)]"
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
        disabled={submitting}
        className="artman-btn-primary inline-flex min-h-[48px] w-full cursor-pointer items-center justify-center rounded-[14px] px-4 py-3 text-sm font-bold transition-colors disabled:opacity-60"
      >
        {submitting
          ? "در حال بررسی..."
          : registering
            ? "ثبت‌نام و ورود"
            : "ورود با رمز عبور"}
      </button>
    </form>
  );
}

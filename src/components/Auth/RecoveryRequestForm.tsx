"use client";

import React, { useId, useState } from "react";
import type { AuthChannel } from "@/types/auth";

export interface RecoveryRequestFormProps {
  defaultChannel?: AuthChannel;
  defaultIdentifier?: string;
  onSubmitted?: (request?: Record<string, unknown>) => void;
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

export default function RecoveryRequestForm({
  defaultChannel = "PHONE",
  defaultIdentifier = "",
  onSubmitted,
}: RecoveryRequestFormProps) {
  const [channel, setChannel] = useState<AuthChannel>(defaultChannel);
  const [identifier, setIdentifier] = useState(defaultIdentifier);
  const [claimedName, setClaimedName] = useState("");
  const [claimedTelegram, setClaimedTelegram] = useState("");
  const [lastOrderRef, setLastOrderRef] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const identifierId = useId();
  const nameId = useId();
  const telegramId = useId();
  const orderId = useId();
  const noteId = useId();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const normalizedIdentifier =
      channel === "PHONE"
        ? normalizeDigits(identifier.trim()).replace(/[\s\-()]/g, "")
        : identifier.trim().toLowerCase();

    setError("");
    setSuccessMessage("");

    if (!normalizedIdentifier) {
      setError(
        channel === "PHONE"
          ? "شماره موبایل را وارد کنید"
          : "نشانی ایمیل را وارد کنید",
      );
      return;
    }

    try {
      setSubmitting(true);
      const res = await fetch("/api/auth/recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          channel,
          identifier: normalizedIdentifier,
          claimedName: claimedName.trim() || undefined,
          claimedTelegram: claimedTelegram.trim() || undefined,
          lastOrderRef: lastOrderRef.trim() || undefined,
          note: note.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data?.success) {
        setError(data?.error || "ثبت درخواست بازیابی ناموفق بود");
        return;
      }

      setSuccessMessage(
        data.message ||
          "درخواست شما ثبت شد و پس از بررسی دستی توسط مدیریت نتیجه اعلام می‌شود.",
      );
      setClaimedName("");
      setClaimedTelegram("");
      setLastOrderRef("");
      setNote("");
      onSubmitted?.(data.request);
    } catch {
      setError("خطای ارتباط با سرور. لطفاً دوباره تلاش کنید.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      dir="rtl"
      onSubmit={handleSubmit}
      noValidate
      className="w-full min-w-0 space-y-3 rounded-2xl border border-[var(--artman-border)] bg-[var(--artman-soft)] p-4"
    >
      <p className="rounded-xl border border-[var(--artman-status-warning-border)] bg-[var(--artman-status-warning-bg)] p-2.5 text-xs leading-relaxed text-[var(--artman-status-warning-fg)]">
        بررسی درخواست‌های بازیابی و انتقال حساب قدیمی به‌صورت دستی توسط تیم
        مدیریت انجام می‌شود و هیچ ادغام خودکاری صورت نمی‌گیرد.
      </p>

      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] p-1">
        {(["PHONE", "EMAIL"] as const).map((ch) => (
          <button
            key={ch}
            type="button"
            disabled={submitting}
            onClick={() => setChannel(ch)}
            className={`min-h-9 rounded-lg px-2 py-1.5 text-xs font-bold transition ${
              channel === ch
                ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                : "text-[var(--artman-ink-muted)] hover:text-[var(--artman-ink)]"
            }`}
          >
            {ch === "PHONE" ? "شماره موبایل" : "ایمیل"}
          </button>
        ))}
      </div>

      <div>
        <label
          htmlFor={identifierId}
          className="mb-1 block text-xs font-bold text-[var(--artman-ink)]"
        >
          {channel === "PHONE" ? "شماره موبایل مورد نظر *" : "ایمیل مورد نظر *"}
        </label>
        <input
          id={identifierId}
          type={channel === "PHONE" ? "tel" : "email"}
          dir="ltr"
          value={identifier}
          disabled={submitting}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder={channel === "PHONE" ? "09123456789" : "you@example.com"}
          className="box-border min-h-10 w-full rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-2 text-right text-xs text-[var(--artman-ink)] outline-none focus:border-[var(--artman-gold)]"
        />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor={nameId}
            className="mb-1 block text-xs font-semibold text-[var(--artman-ink-muted)]"
          >
            نام و نام خانوادگی (اختیاری)
          </label>
          <input
            id={nameId}
            type="text"
            value={claimedName}
            disabled={submitting}
            onChange={(e) => setClaimedName(e.target.value)}
            placeholder="نام ثبت‌شده در سفارش‌ها"
            className="box-border min-h-10 w-full rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-2 text-xs text-[var(--artman-ink)] outline-none focus:border-[var(--artman-gold)]"
          />
        </div>
        <div>
          <label
            htmlFor={telegramId}
            className="mb-1 block text-xs font-semibold text-[var(--artman-ink-muted)]"
          >
            نام کاربری قبلی تلگرام (اختیاری)
          </label>
          <input
            id={telegramId}
            type="text"
            dir="ltr"
            value={claimedTelegram}
            disabled={submitting}
            onChange={(e) => setClaimedTelegram(e.target.value)}
            placeholder="@username"
            className="box-border min-h-10 w-full rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-2 text-right text-xs text-[var(--artman-ink)] outline-none focus:border-[var(--artman-gold)]"
          />
        </div>
      </div>

      <div>
        <label
          htmlFor={orderId}
          className="mb-1 block text-xs font-semibold text-[var(--artman-ink-muted)]"
        >
          شماره یا کد پیگیری آخرین سفارش (اختیاری)
        </label>
        <input
          id={orderId}
          type="text"
          dir="ltr"
          value={lastOrderRef}
          disabled={submitting}
          onChange={(e) => setLastOrderRef(e.target.value)}
          placeholder="مثلاً ORD-1234"
          className="box-border min-h-10 w-full rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-2 text-right font-mono text-xs text-[var(--artman-ink)] outline-none focus:border-[var(--artman-gold)]"
        />
      </div>

      <div>
        <label
          htmlFor={noteId}
          className="mb-1 block text-xs font-semibold text-[var(--artman-ink-muted)]"
        >
          توضیحات تکمیلی (اختیاری)
        </label>
        <textarea
          id={noteId}
          rows={2}
          value={note}
          disabled={submitting}
          onChange={(e) => setNote(e.target.value)}
          placeholder="هر جزئیاتی که به تأیید مالکیت حساب کمک می‌کند..."
          className="box-border w-full rounded-xl border border-[var(--artman-border)] bg-[var(--artman-card)] px-3 py-2 text-xs leading-relaxed text-[var(--artman-ink)] outline-none focus:border-[var(--artman-gold)]"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-2.5 text-xs text-[var(--artman-status-danger-fg)]"
        >
          {error}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] p-2.5 text-xs leading-relaxed text-[var(--artman-status-delivered-fg)]"
        >
          {successMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="flex min-h-10 w-full items-center justify-center rounded-[14px] border border-[var(--artman-charcoal)] bg-[var(--artman-charcoal)] px-4 py-2 text-xs font-bold text-[var(--artman-primary-ink)] transition hover:bg-[var(--artman-charcoal-soft)] disabled:opacity-50"
      >
        {submitting ? "در حال ثبت درخواست..." : "ثبت درخواست بازیابی"}
      </button>
    </form>
  );
}

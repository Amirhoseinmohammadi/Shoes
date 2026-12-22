import Link from "next/link";
import React from "react";
import { AuthUser } from "@/types/auth";

interface TelegramStatusProps {
  isTelegram?: boolean;
  loading: boolean;
  user: AuthUser | null;
}

export default function TelegramStatus({
  loading,
  user,
}: TelegramStatusProps) {
  if (loading || user?.id) {
    return null;
  }

  return (
    <div className="mx-auto mt-5 max-w-7xl px-4 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[var(--artman-sand-strong)]/80 bg-[var(--artman-ivory-elevated)] p-4 shadow-[var(--artman-shadow-soft)]">
        <div className="min-w-0">
          <p className="text-sm font-bold text-[var(--artman-ink)]">
            ثبت سفارش عمده با حساب شخصی
          </p>
          <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)]">
            محصولات را آزادانه بررسی کنید و هنگام ثبت سفارش با موبایل یا ایمیل وارد شوید.
          </p>
        </div>
        <Link
          href="/login"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[var(--artman-forest)] px-5 py-2.5 text-xs font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)] sm:text-sm"
        >
          ورود / ثبت‌نام
        </Link>
      </div>
    </div>
  );
}

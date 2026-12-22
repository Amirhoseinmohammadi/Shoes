import React from "react";
import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

interface AccessDeniedProps {
  title?: string;
  message?: string;
  backHref?: string;
  backLabel?: string;
}

export default function AccessDenied({
  title = "دسترسی غیرمجاز",
  message = "شما اجازه دسترسی به این بخش را ندارید. لطفاً با حساب کاربری مدیر وارد شوید.",
  backHref = "/",
  backLabel = "بازگشت به صفحه اصلی",
}: AccessDeniedProps) {
  return (
    <div
      dir="rtl"
      className="flex min-h-[60vh] flex-col items-center justify-center bg-[var(--artman-ivory)] px-4 py-12 text-center"
    >
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[18px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]">
        <ShieldAlert className="h-8 w-8" aria-hidden="true" />
      </div>
      <h2 className="mb-2 text-2xl font-bold text-[var(--artman-ink)]">
        {title}
      </h2>
      <p className="mb-7 max-w-md text-sm leading-7 text-[var(--artman-ink-muted)]">
        {message}
      </p>
      <Link
        href={backHref}
        className="inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[var(--artman-forest)] px-6 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
      >
        <span>{backLabel}</span>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

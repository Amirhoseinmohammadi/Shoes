import React from "react";
import Link from "next/link";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({
  icon,
  title,
  description,
  actionHref,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[18px] border border-dashed border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] p-8 text-center">
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--artman-sand)] text-[var(--artman-ink-muted)]">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-[var(--artman-ink)]">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm text-[var(--artman-ink-muted)]">
          {description}
        </p>
      )}
      {actionHref && actionLabel && (
        <Link
          href={actionHref}
          className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-[14px] bg-[var(--artman-forest)] px-5 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
        >
          {actionLabel}
        </Link>
      )}
      {!actionHref && onAction && actionLabel && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-[14px] bg-[var(--artman-forest)] px-5 py-2.5 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

"use client";

import React, { useState } from "react";
import { ImageOff } from "lucide-react";
import type { OrderStatus } from "@/types/order";

export const CARRIER_OPTIONS = [
  "پست پیشتاز",
  "تیپاکس",
  "باربری وطن",
  "چاپار",
  "ماهکس",
] as const;

export const COLOR_SWATCH_MAP: Record<string, string> = {
  سفید: "#F5F2EB",
  مشکی: "#110F13",
  "مشکی-کرم": "#594F41",
  کرم: "#D8CBB8",
  آبی: "#4A6FA5",
  قرمز: "#B94A48",
  صورتی: "#D99AA9",
  سبز: "#2F6B55",
  طوسی: "#8E928C",
  بنفش: "#8C75A6",
  قهوه_ای: "#7B5233",
  "قهوه‌ای": "#7B5233",
  سرمه‌ای: "#273C5E",
  شنی: "#D5CBB8",
  زرد: "#C9AF0F",
  طلایی: "#B7A11A",
};

export function formatFaNumber(value: number): string {
  return value.toLocaleString("fa-IR");
}

export function formatToman(value: number): string {
  return `${formatFaNumber(value)} تومان`;
}

export function formatMillionsLabel(value: number): string {
  if (value > 0 && value % 1_000_000 === 0) {
    return `${formatFaNumber(value / 1_000_000)} میلیون تومان`;
  }
  if (value > 0 && value % 100_000 === 0) {
    const millions = value / 1_000_000;
    return `${millions.toLocaleString("fa-IR", { maximumFractionDigits: 1 })} میلیون تومان`;
  }
  return formatToman(value);
}

export function getSizeCounts(
  pairSizes: number[],
): Array<{ size: number; count: number }> {
  const map = new Map<number, number>();
  for (const size of pairSizes) {
    map.set(size, (map.get(size) ?? 0) + 1);
  }
  return [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([size, count]) => ({ size, count }));
}

export function getCartonRangeText(pairSizes: number[]): string {
  const counts = getSizeCounts(pairSizes);
  if (counts.length === 0) return "نامشخص";
  const first = formatFaNumber(counts[0].size);
  const last = formatFaNumber(counts[counts.length - 1].size);
  return `سایز ${first} تا ${last}`;
}

export function getCartonSummaryText(
  cartonCount: number,
  totalPairs: number,
): string {
  return `${formatFaNumber(cartonCount)} کارتن، ${formatFaNumber(totalPairs)} جفت`;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; bg: string; fg: string; border: string; dot: string }
> = {
  PENDING: {
    label: "در انتظار بررسی",
    bg: "var(--artman-status-pending-bg)",
    fg: "var(--artman-status-pending-fg)",
    border: "var(--artman-status-pending-border)",
    dot: "var(--artman-status-pending-fg)",
  },
  CONFIRMED: {
    label: "تأییدشده",
    bg: "var(--artman-status-confirmed-bg)",
    fg: "var(--artman-status-confirmed-fg)",
    border: "var(--artman-status-confirmed-border)",
    dot: "var(--artman-status-confirmed-fg)",
  },
  PROCESSING: {
    label: "در حال آماده‌سازی",
    bg: "var(--artman-status-processing-bg)",
    fg: "var(--artman-status-processing-fg)",
    border: "var(--artman-status-processing-border)",
    dot: "var(--artman-status-processing-fg)",
  },
  SHIPPED: {
    label: "ارسال‌شده",
    bg: "var(--artman-status-shipped-bg)",
    fg: "var(--artman-status-shipped-fg)",
    border: "var(--artman-status-shipped-border)",
    dot: "var(--artman-status-shipped-fg)",
  },
  DELIVERED: {
    label: "تحویل‌شده",
    bg: "var(--artman-status-delivered-bg)",
    fg: "var(--artman-status-delivered-fg)",
    border: "var(--artman-status-delivered-border)",
    dot: "var(--artman-status-delivered-fg)",
  },
  CANCELLED: {
    label: "لغوشده",
    bg: "var(--artman-status-danger-bg)",
    fg: "var(--artman-status-danger-fg)",
    border: "var(--artman-status-danger-border)",
    dot: "var(--artman-status-danger-fg)",
  },
};

type ButtonVariant =
  | "primary"
  | "dark"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";
type ButtonSize = "md" | "lg" | "icon";

export interface ArtmanButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
}

export function ArtmanButton({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  type = "button",
  ...props
}: ArtmanButtonProps) {
  const variantClasses: Record<ButtonVariant, string> = {
    primary: "artman-btn-primary",
    dark: "artman-btn-dark",
    secondary: "artman-btn-secondary",
    outline: "artman-btn-outline",
    ghost: "artman-btn-ghost",
    danger: "artman-btn-danger",
  };

  const sizeClasses: Record<ButtonSize, string> = {
    md: "min-h-[44px] px-4 py-2.5 text-sm font-medium rounded-[16px]",
    lg: "min-h-[50px] px-6 py-3 text-base font-semibold rounded-[18px]",
    icon: "min-h-[44px] min-w-[44px] p-2.5 rounded-[16px]",
  };

  return (
    <button
      type={type}
      className={cx(
        "inline-flex cursor-pointer items-center justify-center gap-2 transition-[background-color,border-color,color,transform,box-shadow] duration-200 active:scale-[0.97] motion-reduce:transform-none disabled:cursor-not-allowed",
        variantClasses[variant],
        sizeClasses[size],
        fullWidth && "w-full",
        className,
      )}
      {...props}
    />
  );
}

export function ArtmanCard({
  tone = "ivory",
  className,
  children,
}: {
  tone?: "ivory" | "sand" | "soft" | "forest";
  className?: string;
  children: React.ReactNode;
}) {
  const toneClasses = {
    ivory:
      "bg-[var(--artman-white)] border border-[var(--artman-border)] shadow-[var(--artman-shadow-soft)]",
    sand: "bg-[var(--artman-sand)] border border-[var(--artman-sand-strong)]",
    soft: "bg-[var(--artman-soft)] border border-[var(--artman-border)]",
    forest:
      "bg-[var(--artman-gold-soft)] border border-[var(--artman-gold-border)]",
  };

  return (
    <div className={cx("rounded-[20px] p-4 sm:p-5", toneClasses[tone], className)}>
      {children}
    </div>
  );
}

export function ArtmanBadge({
  status,
  label,
  tone,
  className,
}: {
  status?: OrderStatus;
  label?: string;
  tone?: "forest" | "gold" | "dark" | "sand" | "danger" | "pending";
  className?: string;
}) {
  if (status) {
    const meta = ORDER_STATUS_META[status] ?? {
      label: status,
      bg: "var(--artman-sand)",
      fg: "var(--artman-ink)",
      border: "var(--artman-sand-strong)",
      dot: "var(--artman-ink-muted)",
    };
    return (
      <span
        className={cx(
          "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium",
          className,
        )}
        style={{
          backgroundColor: meta.bg,
          color: meta.fg,
          borderColor: meta.border,
        }}
      >
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: meta.dot }}
          aria-hidden="true"
        />
        {label ?? meta.label}
      </span>
    );
  }

  const toneStyle = {
    forest: {
      bg: "var(--artman-gold-soft)",
      fg: "var(--artman-gold-ink)",
      border: "var(--artman-gold-border)",
    },
    gold: {
      bg: "var(--artman-btn-bg)",
      fg: "var(--artman-btn-fg)",
      border: "var(--artman-btn-hover)",
    },
    dark: {
      bg: "var(--artman-charcoal)",
      fg: "var(--artman-primary-ink)",
      border: "var(--artman-charcoal)",
    },
    sand: {
      bg: "var(--artman-soft)",
      fg: "var(--artman-ink)",
      border: "var(--artman-border)",
    },
    danger: {
      bg: "var(--artman-status-danger-bg)",
      fg: "var(--artman-status-danger-fg)",
      border: "var(--artman-status-danger-border)",
    },
    pending: {
      bg: "var(--artman-status-pending-bg)",
      fg: "var(--artman-status-pending-fg)",
      border: "var(--artman-status-pending-border)",
    },
  }[tone ?? "sand"];

  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium",
        className,
      )}
      style={{
        backgroundColor: toneStyle.bg,
        color: toneStyle.fg,
        borderColor: toneStyle.border,
      }}
    >
      {label}
    </span>
  );
}

export interface ArtmanInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  ltr?: boolean;
}

export function ArtmanInput({
  label,
  hint,
  error,
  ltr = false,
  id,
  className,
  ...props
}: ArtmanInputProps) {
  const inputId = id ?? props.name;
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="text-sm font-medium text-[var(--artman-ink)]"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        dir={ltr ? "ltr" : props.dir}
        className={cx(
          "min-h-[44px] w-full min-w-0 rounded-[14px] border bg-[var(--artman-ivory-elevated)] px-3.5 py-2.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80",
          error
            ? "border-[var(--artman-status-danger-fg)]"
            : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]",
          ltr && "artman-ltr artman-tabular",
          className,
        )}
        {...props}
      />
      {error ? (
        <p
          className="text-xs font-medium text-[var(--artman-status-danger-fg)]"
          role="alert"
        >
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-[var(--artman-ink-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export interface ArtmanSelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export function ArtmanSelect({
  label,
  error,
  id,
  className,
  children,
  ...props
}: ArtmanSelectProps) {
  const selectId = id ?? props.name;
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="text-sm font-medium text-[var(--artman-ink)]"
        >
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cx("artman-select", error && "is-invalid", className)}
        {...props}
      >
        {children}
      </select>
      {error && (
        <p
          className="text-xs font-medium text-[var(--artman-status-danger-fg)]"
          role="alert"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function ProductImage({
  src,
  alt,
  aspectClass = "aspect-[4/3]",
  className,
  imgClassName,
  fit = "contain",
  viewTransitionName,
  badge,
  priority = false,
}: {
  src: string | null | undefined;
  alt: string;
  aspectClass?: string;
  className?: string;
  imgClassName?: string;
  fit?: "contain" | "cover";
  viewTransitionName?: string;
  badge?: React.ReactNode;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={cx(
        "relative w-full overflow-hidden rounded-[18px] bg-[var(--artman-media-bg)]",
        aspectClass,
        className,
      )}
      style={
        viewTransitionName
          ? ({ viewTransitionName } as React.CSSProperties)
          : undefined
      }
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          width={960}
          height={720}
          loading={priority ? "eager" : "lazy"}
          decoding={priority ? "sync" : "async"}
          fetchPriority={priority ? "high" : "auto"}
          onError={() => setFailed(true)}
          className={cx(
            "h-full w-full transition-transform duration-300 motion-reduce:transition-none",
            fit === "contain"
              ? "object-contain object-center"
              : "object-cover object-center",
            imgClassName,
          )}
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[var(--artman-media-bg)] px-3 pt-8 pb-3 text-center text-[var(--artman-ink-muted)] sm:pt-6">
          <ImageOff
            className="h-6 w-6 opacity-70 sm:h-7 sm:w-7"
            aria-hidden="true"
          />
          <span className="text-[11px] font-medium sm:text-xs">
            تصویر این مدل ثبت نشده
          </span>
        </div>
      )}
      {badge && <div className="absolute top-2.5 right-2.5 z-10">{badge}</div>}
    </div>
  );
}

export function SizeMixTable({
  pairSizes,
  capacity,
  compact = false,
  className,
}: {
  pairSizes: number[];
  capacity: number;
  compact?: boolean;
  className?: string;
}) {
  const rows = getSizeCounts(pairSizes);

  return (
    <div className={cx("w-full min-w-0", className)}>
      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-[var(--artman-ink-muted)]">
        <span className="font-medium text-[var(--artman-ink)]">
          ترکیب سایز کارتن {formatFaNumber(capacity)} جفتی
        </span>
        <span className="artman-tabular whitespace-nowrap">
          جمع: {formatFaNumber(pairSizes.length)} جفت
        </span>
      </div>
      <div className="artman-scroll-x rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)]">
        <table className="artman-tabular w-full border-collapse text-center text-xs">
          <thead>
            <tr className="bg-[var(--artman-sand-soft)] text-[var(--artman-ink-muted)]">
              <th
                scope="row"
                className={cx(
                  "whitespace-nowrap border-l border-[var(--artman-sand-strong)] font-medium",
                  compact ? "px-1.5 py-1.5" : "px-2.5 py-2",
                )}
              >
                سایز
              </th>
              {rows.map(({ size }) => (
                <th
                  key={`s-${size}`}
                  scope="col"
                  className={cx(
                    "border-l border-[var(--artman-sand-strong)]/60 font-semibold text-[var(--artman-ink)] last:border-l-0",
                    compact
                      ? "min-w-[30px] px-1 py-1.5"
                      : "min-w-[36px] px-2.5 py-2",
                  )}
                >
                  {formatFaNumber(size)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-[var(--artman-sand-strong)]/70">
              <th
                scope="row"
                className={cx(
                  "whitespace-nowrap border-l border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)]/50 font-medium text-[var(--artman-ink-muted)]",
                  compact ? "px-1.5 py-1.5" : "px-2.5 py-2",
                )}
              >
                تعداد جفت
              </th>
              {rows.map(({ size, count }) => (
                <td
                  key={`c-${size}`}
                  className={cx(
                    "border-l border-[var(--artman-sand-strong)]/60 font-semibold text-[var(--artman-forest)] last:border-l-0",
                    compact ? "px-1 py-1.5" : "px-2.5 py-2",
                  )}
                >
                  {formatFaNumber(count)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function PriceBlock({
  pairPrice,
  capacity,
  cartonCount = 1,
  emphasizeCarton = true,
  className,
}: {
  pairPrice: number;
  capacity: number;
  cartonCount?: number;
  emphasizeCarton?: boolean;
  className?: string;
}) {
  const cartonPrice = pairPrice * capacity;
  const totalPrice = cartonPrice * cartonCount;

  return (
    <div className={cx("artman-tabular flex flex-col gap-0.5", className)}>
      <div className="flex flex-wrap items-baseline gap-1.5">
        <span
          className={cx(
            "font-bold text-[var(--artman-ink)]",
            emphasizeCarton ? "text-base sm:text-lg" : "text-sm sm:text-base",
          )}
        >
          {formatToman(cartonCount > 1 ? totalPrice : cartonPrice)}
        </span>
        <span className="text-xs text-[var(--artman-ink-muted)]">
          {cartonCount > 1
            ? `(${getCartonSummaryText(cartonCount, cartonCount * capacity)})`
            : `هر کارتن ${formatFaNumber(capacity)} جفتی`}
        </span>
      </div>
      <span className="text-xs text-[var(--artman-ink-muted)]">
        هر جفت {formatToman(pairPrice)}
      </span>
    </div>
  );
}

export function CartonSummaryLine({
  cartonCount,
  totalPairs,
  className,
}: {
  cartonCount: number;
  totalPairs: number;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "artman-tabular inline-flex items-center gap-1.5 font-semibold text-[var(--artman-ink)]",
        className,
      )}
    >
      {getCartonSummaryText(cartonCount, totalPairs)}
    </span>
  );
}

export function ArtmanEmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "flex flex-col items-center justify-center gap-3 rounded-[18px] border border-dashed border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] px-6 py-10 text-center",
        className,
      )}
    >
      {icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--artman-sand)] text-[var(--artman-ink-muted)]">
          {icon}
        </div>
      )}
      <p className="text-base font-semibold text-[var(--artman-ink)]">{title}</p>
      {description && (
        <p className="max-w-md text-sm text-[var(--artman-ink-muted)]">
          {description}
        </p>
      )}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

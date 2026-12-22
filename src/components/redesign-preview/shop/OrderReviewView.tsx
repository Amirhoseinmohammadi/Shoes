"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import {
  CartItem,
  SETTLEMENT_LABELS,
  SettlementMethod,
  formatFaNumber,
  formatMillionsLabel,
  formatToman,
  getCartonSummaryText,
} from "../mock-data";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  ArtmanInput,
  ArtmanSelect,
  EmptyState,
  ProductImage,
  SizeMixTable,
} from "../ui";
import { getCartTotals } from "./cart-storage";

interface RecipientFormState {
  recipientName: string;
  shopName: string;
  phone: string;
  city: string;
  address: string;
  settlementMethod: SettlementMethod;
  note: string;
}

type FormErrors = Partial<Record<keyof RecipientFormState, string>>;

interface SubmittedOrder {
  trackingCode: string;
  recipientName: string;
  shopName: string;
  city: string;
  phone: string;
  settlementMethod: SettlementMethod;
  totalCartons: number;
  totalPairs: number;
  totalAmount: number;
  itemCount: number;
}

const INITIAL_FORM: RecipientFormState = {
  recipientName: "",
  shopName: "",
  phone: "",
  city: "",
  address: "",
  settlementMethod: "OFF_APP_CASH",
  note: "",
};

interface OrderReviewViewProps {
  cartItems: CartItem[];
  onUpdateCartonCount: (key: string, nextCount: number) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onBrowseCatalog: () => void;
  onOpenProduct: (productId: string) => void;
}

export function OrderReviewView({
  cartItems,
  onUpdateCartonCount,
  onRemoveItem,
  onClearCart,
  onBrowseCatalog,
  onOpenProduct,
}: OrderReviewViewProps) {
  const [form, setForm] = useState<RecipientFormState>(INITIAL_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitted, setSubmitted] = useState<SubmittedOrder | null>(null);

  const totals = getCartTotals(cartItems);

  function updateField<K extends keyof RecipientFormState>(
    field: K,
    value: RecipientFormState[K],
  ) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  }

  function validate(): FormErrors {
    const next: FormErrors = {};
    if (!form.recipientName.trim()) {
      next.recipientName = "لطفاً نام گیرنده را وارد کنید.";
    }
    if (!form.shopName.trim()) {
      next.shopName = "لطفاً نام فروشگاه را وارد کنید.";
    }
    const cleanPhone = form.phone.replace(/\s|-/g, "");
    if (!cleanPhone) {
      next.phone = "لطفاً شماره تماس را وارد کنید.";
    } else if (!/^0\d{10}$/.test(cleanPhone)) {
      next.phone = "شماره تماس معتبر با پیش‌شماره ۰ وارد کنید (۱۱ رقم).";
    }
    if (!form.city.trim()) {
      next.city = "لطفاً شهر مقصد را وارد کنید.";
    }
    if (form.address.trim().length < 6) {
      next.address = "لطفاً نشانی کامل ارسال را وارد کنید.";
    }
    return next;
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSubmitted({
      trackingCode: "ART-94310",
      recipientName: form.recipientName.trim(),
      shopName: form.shopName.trim(),
      city: form.city.trim(),
      phone: form.phone.trim(),
      settlementMethod: form.settlementMethod,
      totalCartons: totals.totalCartons,
      totalPairs: totals.totalPairs,
      totalAmount: totals.totalAmount,
      itemCount: cartItems.length,
    });
    onClearCart();
  }

  function handleStartNewOrder() {
    setSubmitted(null);
    setForm(INITIAL_FORM);
    setErrors({});
    onClearCart();
    onBrowseCatalog();
  }

  /* ---------- Submitted Confirmation State ---------- */
  if (submitted) {
    return (
      <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-4">
        <ArtmanCard tone="forest" className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--artman-forest)] text-[#FCFAF4]">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-1">
              <ArtmanBadge label="سفارش نمونه ثبت شد" tone="forest" />
              <h1 className="text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
                سفارش شما با موفقیت ثبت شد
              </h1>
              <p className="text-sm text-[var(--artman-ink-muted)]">
                کد پیگیری نمونه برای بررسی جریان فروشگاه و پنل مدیریت صادر شد.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-[16px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] p-4 sm:grid-cols-2">
            <div className="space-y-0.5">
              <span className="text-xs text-[var(--artman-ink-muted)]">کد پیگیری نمونه</span>
              <p className="artman-ltr artman-tabular text-right text-lg font-bold text-[var(--artman-forest)]">
                {submitted.trackingCode}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-xs text-[var(--artman-ink-muted)]">تعداد کارتن و جفت</span>
              <p className="artman-tabular text-base font-bold text-[var(--artman-ink)]">
                {getCartonSummaryText(submitted.totalCartons, submitted.totalPairs)}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-xs text-[var(--artman-ink-muted)]">مبلغ کل قبل از تخفیف</span>
              <p className="artman-tabular text-base font-bold text-[var(--artman-ink)]">
                {formatToman(submitted.totalAmount)}
              </p>
              <p className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                {formatMillionsLabel(submitted.totalAmount)}
              </p>
            </div>
            <div className="space-y-0.5">
              <span className="text-xs text-[var(--artman-ink-muted)]">گیرنده / فروشگاه</span>
              <p className="text-sm font-semibold text-[var(--artman-ink)]">
                {submitted.recipientName} — {submitted.shopName}
              </p>
              <p className="artman-tabular text-xs text-[var(--artman-ink-muted)]">
                {submitted.city} •{" "}
                <span className="artman-ltr inline-block">{submitted.phone}</span>
              </p>
            </div>
          </div>

          <div className="rounded-[14px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] px-4 py-3 text-xs font-medium text-[var(--artman-status-pending-fg)] sm:text-sm">
            پرداخت خارج از اپ انجام می‌شود. روش تسویه انتخاب‌شده:{" "}
            {SETTLEMENT_LABELS[submitted.settlementMethod]}
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <Link
              href="/redesign-preview/admin"
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-forest)] px-5 py-3 text-sm font-semibold text-[#FCFAF4] transition-colors hover:bg-[var(--artman-forest-hover)]"
            >
              <span>مشاهده در پیش‌نمایش پنل مدیریت</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </Link>
            <ArtmanButton
              variant="outline"
              size="lg"
              onClick={handleStartNewOrder}
              className="flex-1"
            >
              شروع سفارش جدید
            </ArtmanButton>
          </div>
        </ArtmanCard>
      </div>
    );
  }

  /* ---------- Empty Cart State ---------- */
  if (cartItems.length === 0) {
    return (
      <div className="mx-auto flex w-full max-w-2xl min-w-0 flex-col gap-4">
        <EmptyState
          icon={<ShoppingBag className="h-6 w-6" aria-hidden="true" />}
          title="سبد سفارش شما خالی است"
          description="برای شروع، یکی از مدل‌های موجود را انتخاب کنید و رنگ و تعداد کارتن مورد نظرتان را به سفارش بیفزایید."
          action={
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <ArtmanButton variant="primary" onClick={onBrowseCatalog}>
                بازگشت به فهرست مدل‌ها
              </ArtmanButton>
              <ArtmanButton variant="outline" onClick={() => onOpenProduct("jordan")}>
                مشاهده جردن (کارتن ۱۲ جفتی)
              </ArtmanButton>
            </div>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-4 lg:gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h1 className="text-xl font-bold text-[var(--artman-ink)] sm:text-2xl">
            مرور و ثبت سفارش عمده
          </h1>
          <p className="artman-tabular text-xs text-[var(--artman-ink-muted)] sm:text-sm">
            {getCartonSummaryText(totals.totalCartons, totals.totalPairs)} در سبد سفارش
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseCatalog}
          className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[12px] px-2 text-sm font-medium text-[var(--artman-forest)] hover:bg-[var(--artman-forest-soft)]"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>افزودن مدل دیگر</span>
        </button>
      </div>

      {/* Main Split: Cart Items + Recipient Form / Summary */}
      <div className="grid w-full min-w-0 grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)] lg:items-start">
        {/* Right Column (RTL Start): Cart Items List */}
        <section className="flex w-full min-w-0 flex-col gap-3" aria-label="اقلام سفارش">
          {cartItems.map((item) => {
            const linePairs = item.cartonCount * item.capacity;
            const lineTotal = item.cartonCount * item.cartonPrice;

            return (
              <ArtmanCard key={item.key} tone="ivory" className="space-y-3.5">
                <div className="flex min-w-0 items-start gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item.productId)}
                    aria-label={`مشاهده ${item.productName}`}
                    className="w-20 shrink-0 cursor-pointer overflow-hidden rounded-[14px] border border-[var(--artman-sand-strong)] sm:w-24"
                  >
                    <ProductImage
                      key={item.image ?? `cart-empty-${item.key}`}
                      src={item.image}
                      alt={`${item.productName} - ${item.color}`}
                      aspectClass="aspect-[4/3]"
                      className="rounded-none"
                    />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--artman-forest)]">
                          {item.brand}
                        </p>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(item.productId)}
                          className="cursor-pointer break-words text-right text-sm font-bold text-[var(--artman-ink)] hover:text-[var(--artman-forest)] sm:text-base"
                        >
                          {item.productName}
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={`حذف ${item.productName} رنگ ${item.color}`}
                        onClick={() => onRemoveItem(item.key)}
                        className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[12px] text-[var(--artman-status-danger-fg)] hover:bg-[var(--artman-status-danger-bg)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--artman-ink-muted)]">
                      <ArtmanBadge label={`رنگ ${item.color}`} tone="sand" />
                      <ArtmanBadge
                        label={`کارتن ${formatFaNumber(item.capacity)} جفتی`}
                        tone="sand"
                      />
                    </div>
                  </div>
                </div>

                {/* Compact Size Mix */}
                <SizeMixTable
                  pairSizes={item.pairSizes}
                  capacity={item.capacity}
                  compact
                />

                {/* Stepper + Line Price */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--artman-sand-soft)] pt-3">
                  <div className="flex flex-col gap-1">
                    <div className="inline-flex items-center gap-1 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-sand-soft)] p-1">
                      <button
                        type="button"
                        aria-label={`کاهش کارتن ${item.productName}`}
                        disabled={item.cartonCount <= 1}
                        onClick={() =>
                          onUpdateCartonCount(item.key, Math.max(1, item.cartonCount - 1))
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Minus className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <span className="artman-tabular min-w-[40px] text-center text-sm font-bold text-[var(--artman-ink)]">
                        {formatFaNumber(item.cartonCount)}
                      </span>
                      <button
                        type="button"
                        aria-label={`افزایش کارتن ${item.productName}`}
                        disabled={item.cartonCount >= item.maxStock}
                        onClick={() =>
                          onUpdateCartonCount(
                            item.key,
                            Math.min(item.maxStock, item.cartonCount + 1),
                          )
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[10px] bg-[var(--artman-ivory-elevated)] text-[var(--artman-ink)] hover:bg-[var(--artman-sand)] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
                      سقف موجودی: {formatFaNumber(item.maxStock)} کارتن
                    </span>
                  </div>

                  <div className="artman-tabular text-left">
                    <p className="text-base font-bold text-[var(--artman-ink)]">
                      {formatToman(lineTotal)}
                    </p>
                    <p className="text-xs text-[var(--artman-ink-muted)]">
                      {getCartonSummaryText(item.cartonCount, linePairs)} • هر جفت{" "}
                      {formatToman(item.pairPrice)}
                    </p>
                  </div>
                </div>
              </ArtmanCard>
            );
          })}
        </section>

        {/* Left Column (RTL End): Prominent Summary + Recipient Form */}
        <section className="flex w-full min-w-0 flex-col gap-4 lg:sticky lg:top-20">
          {/* Prominent Order Summary Card */}
          <ArtmanCard tone="forest" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--artman-ink)]">جمع‌بندی سفارش</h2>
              <ArtmanBadge label="پیش از تخفیف" tone="sand" />
            </div>

            <div className="artman-tabular space-y-2 rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-ivory-elevated)] p-3.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-[var(--artman-ink-muted)]">تعداد کل</span>
                <span className="font-bold text-[var(--artman-ink)]">
                  {getCartonSummaryText(totals.totalCartons, totals.totalPairs)}
                </span>
              </div>
              <div className="flex items-start justify-between gap-2 border-t border-[var(--artman-sand-soft)] pt-2">
                <span className="text-sm font-medium text-[var(--artman-ink-muted)]">
                  مبلغ قابل پرداخت
                </span>
                <div className="text-left">
                  <p className="text-lg font-bold text-[var(--artman-forest)]">
                    {formatToman(totals.totalAmount)}
                  </p>
                  <p className="text-xs font-semibold text-[var(--artman-ink-muted)]">
                    {formatMillionsLabel(totals.totalAmount)}
                  </p>
                </div>
              </div>
            </div>

            <p className="rounded-[12px] border border-[var(--artman-status-pending-border)] bg-[var(--artman-status-pending-bg)] px-3 py-2 text-xs font-semibold text-[var(--artman-status-pending-fg)]">
              پرداخت خارج از اپ انجام می‌شود.
            </p>
          </ArtmanCard>

          {/* Recipient Form */}
          <ArtmanCard tone="ivory">
            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
              <div className="space-y-0.5">
                <h2 className="text-base font-bold text-[var(--artman-ink)]">
                  اطلاعات گیرنده و ارسال
                </h2>
                <p className="text-xs text-[var(--artman-ink-muted)]">
                  اطلاعات این فرم نمونه است و در سرور ذخیره نمی‌شود.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ArtmanInput
                  label="نام گیرنده"
                  name="recipientName"
                  placeholder="مثلاً: رضا مرادی"
                  value={form.recipientName}
                  onChange={(e) => updateField("recipientName", e.target.value)}
                  error={errors.recipientName}
                  required
                />
                <ArtmanInput
                  label="نام فروشگاه"
                  name="shopName"
                  placeholder="مثلاً: کفش مرکزی"
                  value={form.shopName}
                  onChange={(e) => updateField("shopName", e.target.value)}
                  error={errors.shopName}
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <ArtmanInput
                  label="شماره تماس"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  ltr
                  placeholder="09123456789"
                  value={form.phone}
                  onChange={(e) => updateField("phone", e.target.value)}
                  error={errors.phone}
                  required
                />
                <ArtmanInput
                  label="شهر"
                  name="city"
                  placeholder="مثلاً: مشهد"
                  value={form.city}
                  onChange={(e) => updateField("city", e.target.value)}
                  error={errors.city}
                  required
                />
              </div>

              <div className="flex w-full min-w-0 flex-col gap-1.5">
                <label
                  htmlFor="order-address"
                  className="text-sm font-medium text-[var(--artman-ink)]"
                >
                  نشانی کامل
                </label>
                <textarea
                  id="order-address"
                  name="address"
                  rows={2}
                  placeholder="خیابان، پاساژ، طبقه، پلاک..."
                  value={form.address}
                  onChange={(e) => updateField("address", e.target.value)}
                  className={`min-h-[76px] w-full min-w-0 rounded-[14px] border bg-[var(--artman-ivory-elevated)] px-3.5 py-2.5 text-sm text-[var(--artman-ink)] placeholder:text-[var(--artman-ink-muted)]/80 ${
                    errors.address
                      ? "border-[var(--artman-status-danger-fg)]"
                      : "border-[var(--artman-sand-strong)] hover:border-[var(--artman-ink-muted)]"
                  }`}
                />
                {errors.address && (
                  <p
                    className="text-xs font-medium text-[var(--artman-status-danger-fg)]"
                    role="alert"
                  >
                    {errors.address}
                  </p>
                )}
              </div>

              <ArtmanSelect
                label="روش تسویه"
                name="settlementMethod"
                value={form.settlementMethod}
                onChange={(e) =>
                  updateField("settlementMethod", e.target.value as SettlementMethod)
                }
              >
                {(Object.keys(SETTLEMENT_LABELS) as SettlementMethod[]).map((method) => (
                  <option key={method} value={method}>
                    {SETTLEMENT_LABELS[method]}
                  </option>
                ))}
              </ArtmanSelect>

              <ArtmanInput
                label="یادداشت اختیاری"
                name="note"
                placeholder="مثلاً: تحویل به باربری تا ساعت ۱۷"
                value={form.note}
                onChange={(e) => updateField("note", e.target.value)}
              />

              <div className="pt-1">
                <ArtmanButton type="submit" variant="primary" size="lg" fullWidth>
                  ثبت سفارش
                </ArtmanButton>
              </div>
            </form>
          </ArtmanCard>
        </section>
      </div>
    </div>
  );
}

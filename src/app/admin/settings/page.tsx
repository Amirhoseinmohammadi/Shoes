"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  ArtmanInput,
} from "@/components/artman/ui";
import ThemeCustomizer from "@/components/Admin/ThemeCustomizer";
import {
  DEFAULT_THEME_CONFIG,
  sanitizeThemeConfig,
  type ThemeConfig,
} from "@/lib/theme-system";
import {
  ArrowRightIcon,
  ArrowLeftIcon,
  Cog6ToothIcon,
  BuildingStorefrontIcon,
  BellAlertIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  BanknotesIcon,
  PaperAirplaneIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

export default function AdminSettingsPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [storeName, setStoreName] = useState("Artman Shoes");
  const [supportPhone, setSupportPhone] = useState("09120000000");
  const [shippingFee, setShippingFee] = useState("0");
  const [telegramBot, setTelegramBot] = useState("");
  const [orderNotifications, setOrderNotifications] = useState(true);

  const [cashTermsEnabled, setCashTermsEnabled] = useState(true);
  const [cashTermsLabel, setCashTermsLabel] = useState("پرداخت نقدی");
  const [cashTermsDescription, setCashTermsDescription] = useState(
    "تسویه نقدی به‌صورت هماهنگی خارج از سایت (کارت‌به‌کارت/واریز پس از تأیید سفارش) انجام می‌شود.",
  );
  const [checkTermsEnabled, setCheckTermsEnabled] = useState(true);
  const [checkTermsLabel, setCheckTermsLabel] = useState("پرداخت چکی");
  const [checkTermsDescription, setCheckTermsDescription] = useState(
    "هماهنگی، بررسی و تحویل فیزیکی چک پس از ثبت سفارش و خارج از سایت انجام می‌شود.",
  );

  const [themeConfig, setThemeConfig] =
    useState<ThemeConfig>(DEFAULT_THEME_CONFIG);
  const [hasPreviousPalette, setHasPreviousPalette] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/admin/settings", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const s = data?.settings ?? data?.data?.settings;
        if (s) {
          setStoreName(s.storeName ?? "Artman Shoes");
          setSupportPhone(s.supportPhone ?? "09120000000");
          setShippingFee(String(s.shippingFee ?? 0));
          setTelegramBot(s.telegramBot ?? "");
          setOrderNotifications(Boolean(s.orderNotifications));
          if (typeof s.cashTermsEnabled === "boolean") {
            setCashTermsEnabled(s.cashTermsEnabled);
          }
          if (s.cashTermsLabel) setCashTermsLabel(s.cashTermsLabel);
          if (typeof s.cashTermsDescription === "string") {
            setCashTermsDescription(s.cashTermsDescription);
          }
          if (typeof s.checkTermsEnabled === "boolean") {
            setCheckTermsEnabled(s.checkTermsEnabled);
          }
          if (s.checkTermsLabel) setCheckTermsLabel(s.checkTermsLabel);
          if (typeof s.checkTermsDescription === "string") {
            setCheckTermsDescription(s.checkTermsDescription);
          }
          const loadedTheme = sanitizeThemeConfig(
            s.previewThemeConfig ??
              s.themeConfig ??
              s.previewPalette ??
              s.publishedPalette,
          );
          if (loadedTheme) {
            setThemeConfig(loadedTheme);
          }
          setHasPreviousPalette(
            Boolean(s.previousThemeConfig ?? s.previousPalette),
          );
        }
      })
      .finally(() => setLoading(false));
  }, [isAdmin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cashTermsEnabled && !checkTermsEnabled) {
      toast.error("حداقل یکی از شرایط تسویه نقدی یا چکی باید فعال بماند.");
      return;
    }
    try {
      setSaving(true);
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "SAVE_GENERAL",
          storeName,
          supportPhone,
          shippingFee: Number(shippingFee),
          telegramBot,
          orderNotifications,
          cashTermsEnabled,
          cashTermsLabel,
          cashTermsDescription,
          checkTermsEnabled,
          checkTermsLabel,
          checkTermsDescription,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در ذخیره تنظیمات");
        return;
      }
      const saved = data?.settings ?? data?.data?.settings;
      if (saved) {
        setStoreName(saved.storeName ?? storeName);
        setSupportPhone(saved.supportPhone ?? supportPhone);
        setShippingFee(String(saved.shippingFee ?? shippingFee));
        setTelegramBot(saved.telegramBot ?? "");
        setOrderNotifications(Boolean(saved.orderNotifications));
        if (typeof saved.cashTermsEnabled === "boolean") {
          setCashTermsEnabled(saved.cashTermsEnabled);
        }
        if (saved.cashTermsLabel) setCashTermsLabel(saved.cashTermsLabel);
        if (typeof saved.cashTermsDescription === "string") {
          setCashTermsDescription(saved.cashTermsDescription);
        }
        if (typeof saved.checkTermsEnabled === "boolean") {
          setCheckTermsEnabled(saved.checkTermsEnabled);
        }
        if (saved.checkTermsLabel) setCheckTermsLabel(saved.checkTermsLabel);
        if (typeof saved.checkTermsDescription === "string") {
          setCheckTermsDescription(saved.checkTermsDescription);
        }
      }
      toast.success("تنظیمات فروشگاه و شرایط تسویه ذخیره شد");
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || (isAdmin && loading)) {
    return (
      <div className="min-h-[60vh] bg-[var(--artman-bg)] px-4 py-12">
        <div className="mx-auto max-w-4xl">
          <LoadingSkeleton type="card" count={3} />
        </div>
      </div>
    );
  }

  if (!isAdmin) return <AccessDenied />;

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-bg)] py-6 text-[var(--artman-ink)] sm:py-8"
    >
      <div className="mx-auto w-full max-w-4xl px-3 sm:px-5">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              aria-label="بازگشت به داشبورد"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-card)] text-[var(--artman-ink)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-soft)]"
            >
              <ArrowRightIcon className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-lg font-bold text-[var(--artman-ink)] sm:text-2xl">
                <Cog6ToothIcon
                  className="h-6 w-6 shrink-0 text-[var(--artman-gold-ink)] sm:h-7 sm:w-7"
                  aria-hidden="true"
                />
                <span className="truncate">تنظیمات و ظاهر فروشگاه</span>
              </h1>
              <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
                پیکربندی عمومی، شرایط تسویه نقدی/چکی و تنظیمات ظاهری آرتمن شوز
              </p>
            </div>
          </div>
          <a
            href="#appearance"
            className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-[12px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-3.5 py-2 text-xs font-bold text-[var(--artman-gold-ink)] transition-colors hover:border-[var(--artman-gold)]"
          >
            <span>رفتن به تنظیمات ظاهری</span>
          </a>
        </header>

        <div className="artman-gold-bar mb-6 rounded-full" aria-hidden="true" />

        {/* Prominent link card to Telegram notifications page */}
        <Link
          href="/admin/notifications/telegram"
          className="artman-diagonal-cut group mb-6 flex flex-col justify-between gap-4 overflow-hidden rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] p-5 text-[var(--artman-inverse-fg)] shadow-[var(--artman-shadow-card)] transition-transform hover:-translate-y-0.5 sm:flex-row sm:items-center"
        >
          <div className="relative z-[2] min-w-0 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--artman-btn-bg)] px-3 py-1 text-xs font-bold text-[var(--artman-btn-fg)]">
              <PaperAirplaneIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>اعلان سفارش‌ها ← تلگرام</span>
            </div>
            <h2 className="text-base font-bold text-[var(--artman-inverse-fg)]">
              مدیریت اتصال اپراتور، گروه و گزارش ارسال اعلان‌ها
            </h2>
            <p className="text-xs leading-6 opacity-80">
              تولید کد اتصال یک‌بارمصرف، تأیید مقصد، ارسال پیام آزمایشی و تلاش
              مجدد امن اعلان سفارش‌ها در صفحهٔ اختصاصی تلگرام انجام می‌شود.
            </p>
          </div>
          <span className="relative z-[2] inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-[14px] bg-[var(--artman-btn-bg)] px-4 py-2 text-xs font-bold text-[var(--artman-btn-fg)] transition-colors group-hover:bg-[var(--artman-btn-hover)] sm:text-sm">
            <span>ورود به مدیریت تلگرام</span>
            <ArrowLeftIcon
              className="h-4 w-4 transition-transform group-hover:-translate-x-1"
              aria-hidden="true"
            />
          </span>
        </Link>

        <form onSubmit={handleSave} className="space-y-6">
          {/* General Store Info */}
          <ArtmanCard tone="ivory" className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--artman-border)] pb-3">
              <BuildingStorefrontIcon
                className="h-5 w-5 text-[var(--artman-gold-ink)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                اطلاعات پایه فروشگاه
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <ArtmanInput
                id="store-name"
                label="نام فروشگاه"
                type="text"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
              />
              <ArtmanInput
                id="support-phone"
                label="شماره تماس پشتیبانی"
                type="text"
                ltr
                value={supportPhone}
                onChange={(e) => setSupportPhone(e.target.value)}
              />
              <ArtmanInput
                id="shipping-fee"
                label="هزینه ارسال پیش‌فرض (تومان)"
                type="number"
                min="0"
                ltr
                value={shippingFee}
                onChange={(e) => setShippingFee(e.target.value)}
              />
              <ArtmanInput
                id="telegram-bot-handle"
                label="نام کاربری ربات تلگرام (اختیاری)"
                hint="فقط برای نمایش یا ساخت لینک اتصال؛ توکن و مقصد واقعی از سرور/صفحه تلگرام مدیریت می‌شود."
                type="text"
                ltr
                placeholder="@your_bot"
                value={telegramBot}
                onChange={(e) => setTelegramBot(e.target.value)}
              />
            </div>
          </ArtmanCard>

          {/* Cash & Check Payment Terms */}
          <ArtmanCard tone="ivory" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
              <div className="flex items-center gap-2">
                <BanknotesIcon
                  className="h-5 w-5 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                  شرایط تسویه در ثبت سفارش (نقدی و چکی)
                </h2>
              </div>
              <ArtmanBadge tone="forest" label="فقط سفارش‌های آینده" />
            </div>

            <div className="flex items-start gap-2 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3.5 text-xs leading-6 text-[var(--artman-charcoal)]">
              <InformationCircleIcon
                className="mt-0.5 h-5 w-5 shrink-0 text-[var(--artman-gold-ink)]"
                aria-hidden="true"
              />
              <span>
                پرداخت آنلاین در سایت انجام نمی‌شود؛ تسویه نقدی و هماهنگی/تحویل
                چک خارج از سایت انجام خواهد شد. تغییرات این بخش فقط روی
                سفارش‌های آینده اثر می‌گذارد و متن ثبت‌شده در سفارش‌های قبلی
                به‌صورت ثابت در همان سفارش ذخیره می‌ماند.
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Cash Terms */}
              <div
                className={`space-y-3 rounded-[16px] border p-4 ${
                  cashTermsEnabled
                    ? "border-[var(--artman-gold-border)] bg-[var(--artman-white)]"
                    : "border-[var(--artman-border)] bg-[var(--artman-soft)] opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-[var(--artman-charcoal)]">
                    تسویه نقدی
                  </span>
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={cashTermsEnabled}
                      onChange={(e) => {
                        if (!e.target.checked && !checkTermsEnabled) {
                          toast.error(
                            "حداقل یکی از شرایط تسویه نقدی یا چکی باید فعال بماند.",
                          );
                          return;
                        }
                        setCashTermsEnabled(e.target.checked);
                      }}
                      className="h-5 w-5 rounded accent-[var(--artman-charcoal)]"
                    />
                    <span>{cashTermsEnabled ? "فعال" : "غیرفعال"}</span>
                  </label>
                </div>

                <ArtmanInput
                  id="cash-terms-label"
                  label="عنوان گزینه نقدی"
                  type="text"
                  maxLength={60}
                  value={cashTermsLabel}
                  onChange={(e) => setCashTermsLabel(e.target.value)}
                />

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="cash-terms-desc"
                    className="text-sm font-medium text-[var(--artman-charcoal)]"
                  >
                    توضیح شرایط نقدی
                  </label>
                  <textarea
                    id="cash-terms-desc"
                    rows={3}
                    maxLength={400}
                    value={cashTermsDescription}
                    onChange={(e) => setCashTermsDescription(e.target.value)}
                    className="min-h-[84px] w-full rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3.5 py-2.5 text-sm leading-6 text-[var(--artman-charcoal)] hover:border-[var(--artman-ink-muted)]"
                  />
                </div>
              </div>

              {/* Check Terms */}
              <div
                className={`space-y-3 rounded-[16px] border p-4 ${
                  checkTermsEnabled
                    ? "border-[var(--artman-gold-border)] bg-[var(--artman-white)]"
                    : "border-[var(--artman-border)] bg-[var(--artman-soft)] opacity-80"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold text-[var(--artman-charcoal)]">
                    تسویه چکی
                  </span>
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-xs font-medium">
                    <input
                      type="checkbox"
                      checked={checkTermsEnabled}
                      onChange={(e) => {
                        if (!e.target.checked && !cashTermsEnabled) {
                          toast.error(
                            "حداقل یکی از شرایط تسویه نقدی یا چکی باید فعال بماند.",
                          );
                          return;
                        }
                        setCheckTermsEnabled(e.target.checked);
                      }}
                      className="h-5 w-5 rounded accent-[var(--artman-charcoal)]"
                    />
                    <span>{checkTermsEnabled ? "فعال" : "غیرفعال"}</span>
                  </label>
                </div>

                <ArtmanInput
                  id="check-terms-label"
                  label="عنوان گزینه چکی"
                  type="text"
                  maxLength={60}
                  value={checkTermsLabel}
                  onChange={(e) => setCheckTermsLabel(e.target.value)}
                />

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="check-terms-desc"
                    className="text-sm font-medium text-[var(--artman-charcoal)]"
                  >
                    توضیح شرایط چکی
                  </label>
                  <textarea
                    id="check-terms-desc"
                    rows={3}
                    maxLength={400}
                    value={checkTermsDescription}
                    onChange={(e) => setCheckTermsDescription(e.target.value)}
                    className="min-h-[84px] w-full rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3.5 py-2.5 text-sm leading-6 text-[var(--artman-charcoal)] hover:border-[var(--artman-ink-muted)]"
                  />
                </div>
              </div>
            </div>
          </ArtmanCard>

          {/* Notifications & Security */}
          <ArtmanCard tone="ivory" className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[var(--artman-border)] pb-3">
              <BellAlertIcon
                className="h-5 w-5 text-[var(--artman-gold-ink)]"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                اطلاع‌رسانی و امنیت
              </h2>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 py-1">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-[var(--artman-charcoal)]">
                  ارسال اعلان اختیاری سفارش به تلگرام
                </div>
                <div className="mt-0.5 text-xs leading-5 text-[var(--artman-ink-muted)]">
                  ثبت سفارش و فرآیند خرید هرگز به تلگرام وابسته نیست. برای
                  اتصال اپراتور یا گروه از صفحهٔ{" "}
                  <Link
                    href="/admin/notifications/telegram"
                    className="font-semibold text-[var(--artman-gold-ink)] underline underline-offset-4"
                  >
                    اعلان سفارش‌ها ← تلگرام
                  </Link>{" "}
                  استفاده کنید.
                </div>
              </div>
              <input
                type="checkbox"
                checked={orderNotifications}
                onChange={(e) => setOrderNotifications(e.target.checked)}
                aria-label="ارسال اعلان اختیاری سفارش به تلگرام"
                className="h-5 w-5 shrink-0 accent-[var(--artman-charcoal)]"
              />
            </div>

            <div className="flex items-start gap-2 rounded-[14px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] p-3.5 text-xs leading-6 text-[var(--artman-status-delivered-fg)]">
              <ShieldCheckIcon
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />
              <span>
                اطلاعات اتصال تلگرام و سرویس‌های ارسال پیامک و ایمیل به‌صورت
                امن فقط روی سرور مدیریت می‌شوند و در مرورگر یا پایگاه داده ذخیره
                نمی‌شوند.
              </span>
            </div>

            <div className="flex justify-end pt-1">
              <ArtmanButton
                type="submit"
                variant="primary"
                disabled={saving}
                className="w-full font-bold sm:w-auto"
              >
                <CheckCircleIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  {saving ? "در حال ذخیره..." : "ذخیره تنظیمات فروشگاه"}
                </span>
              </ArtmanButton>
            </div>
          </ArtmanCard>
        </form>

        {/* Appearance & Theme Customizer */}
        <section id="appearance" className="mt-6 scroll-mt-24">
          <ThemeCustomizer
            initialThemeConfig={themeConfig}
            initialHasPrevious={hasPreviousPalette}
            onThemeUpdated={(saved, nextHasPrev) => {
              setThemeConfig(saved);
              setHasPreviousPalette(nextHasPrev);
            }}
          />
        </section>
      </div>
    </div>
  );
}

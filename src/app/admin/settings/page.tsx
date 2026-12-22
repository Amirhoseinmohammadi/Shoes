"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import { DEFAULT_PALETTE, type SitePalette } from "@/lib/pricing";
import { applyPaletteToRoot } from "@/components/ThemePaletteApplier";
import {
  ArrowRightIcon,
  Cog6ToothIcon,
  BuildingStorefrontIcon,
  BellAlertIcon,
  ShieldCheckIcon,
  CheckCircleIcon,
  SwatchIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

export default function AdminSettingsPage() {
  const { isAdmin, loading: authLoading } = useAuth();
  const [storeName, setStoreName] = useState("Artmanshoes");
  const [supportPhone, setSupportPhone] = useState("09120000000");
  const [shippingFee, setShippingFee] = useState("0");
  const [telegramBot, setTelegramBot] = useState("@IranStepsBot");
  const [orderNotifications, setOrderNotifications] = useState(true);
  const [publishedPalette, setPublishedPalette] =
    useState<SitePalette>(DEFAULT_PALETTE);
  const [draftPalette, setDraftPalette] =
    useState<SitePalette>(DEFAULT_PALETTE);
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
          setStoreName(s.storeName ?? "Artmanshoes");
          setSupportPhone(s.supportPhone ?? "09120000000");
          setShippingFee(String(s.shippingFee ?? 0));
          setTelegramBot(s.telegramBot ?? "@IranStepsBot");
          setOrderNotifications(Boolean(s.orderNotifications));
          if (s.publishedPalette) {
            setPublishedPalette(s.publishedPalette);
            setDraftPalette(s.previewPalette ?? s.publishedPalette);
          }
          setHasPreviousPalette(Boolean(s.previousPalette));
        }
      })
      .finally(() => setLoading(false));
  }, [isAdmin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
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
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در ذخیره تنظیمات");
        return;
      }
      toast.success("تنظیمات فروشگاه ذخیره شد");
    } finally {
      setSaving(false);
    }
  };

  const handlePaletteAction = async (
    action:
      | "PREVIEW_PALETTE"
      | "PUBLISH_PALETTE"
      | "ROLLBACK_PALETTE"
      | "RESET_PALETTE",
  ) => {
    try {
      setSaving(true);
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action,
          palette: draftPalette,
        }),
      });
      const data = await res.json();
      const s = data?.settings ?? data?.data?.settings;
      if (!res.ok || !data?.success || !s) {
        toast.error(data?.error || "خطا در عملیات پالت");
        return;
      }
      if (s.publishedPalette) {
        setPublishedPalette(s.publishedPalette);
        if (action !== "PREVIEW_PALETTE") {
          setDraftPalette(s.publishedPalette);
          applyPaletteToRoot(s.publishedPalette);
        }
      }
      setHasPreviousPalette(Boolean(s.previousPalette));
      toast.success(
        action === "PREVIEW_PALETTE"
          ? "پالت پیش‌نمایش ذخیره شد (بدون تغییر فروشگاه عمومی)"
          : action === "PUBLISH_PALETTE"
            ? "پالت جدید منتشر شد"
            : action === "ROLLBACK_PALETTE"
              ? "پالت قبلی بازگردانی شد"
              : "پالت پیش‌فرض بازنشانی شد",
      );
    } finally {
      setSaving(false);
    }
  };

  if (authLoading || (isAdmin && loading)) {
    return (
      <div className="container mx-auto px-4 py-12">
        <LoadingSkeleton type="card" count={3} />
      </div>
    );
  }

  if (!isAdmin) return <AccessDenied />;

  return (
    <div dir="rtl" className="min-h-screen bg-gray-50/50 py-8 dark:bg-[#101113]">
      <div className="container mx-auto max-w-4xl px-4">
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              aria-label="بازگشت به داشبورد"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-gray-700 shadow-sm dark:bg-[#1c1e21] dark:text-gray-200"
            >
              <ArrowRightIcon className="h-5 w-5" />
            </Link>
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-white">
                <Cog6ToothIcon className="h-7 w-7 text-lime-500" />
                تنظیمات و پالت رنگ فروشگاه
              </h1>
              <p className="mt-0.5 text-sm text-gray-500 dark:text-[#afb1b8]">
                پیکربندی عمومی، پیش‌نمایش، انتشار و بازگردانی پالت سایت
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
            <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3 dark:border-[#34363a]">
              <BuildingStorefrontIcon className="h-5 w-5 text-lime-500" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                اطلاعات پایه فروشگاه
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">
                  نام فروشگاه
                </label>
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm dark:border-[#34363a] dark:bg-[#141518] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">
                  شماره تماس پشتیبانی
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={supportPhone}
                  onChange={(e) => setSupportPhone(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm dark:border-[#34363a] dark:bg-[#141518] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">
                  هزینه ارسال پیش‌فرض (تومان)
                </label>
                <input
                  type="number"
                  min="0"
                  value={shippingFee}
                  onChange={(e) => setShippingFee(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm dark:border-[#34363a] dark:bg-[#141518] dark:text-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-gray-700 dark:text-gray-300">
                  آیدی ربات تلگرام (اعلان اختیاری)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={telegramBot}
                  onChange={(e) => setTelegramBot(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm dark:border-[#34363a] dark:bg-[#141518] dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
            <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3 dark:border-[#34363a]">
              <BellAlertIcon className="h-5 w-5 text-amber-500" />
              <h2 className="text-base font-bold text-gray-900 dark:text-white">
                اطلاع‌رسانی و امنیت
              </h2>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3 py-2">
                <div>
                  <div className="text-sm font-semibold text-gray-900 dark:text-white">
                    ارسال اعلان اختیاری سفارش به ربات تلگرام
                  </div>
                  <div className="text-xs text-gray-500 dark:text-[#afb1b8]">
                    اعلان‌های تلگرام فقط هشدارهای خارجی اختیاری هستند؛ ثبت سفارش
                    و فرآیند خرید هرگز به تلگرام وابسته نیست.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={orderNotifications}
                  onChange={(e) => setOrderNotifications(e.target.checked)}
                  className="h-5 w-5 shrink-0 accent-lime-400"
                />
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
                <ShieldCheckIcon className="h-5 w-5 shrink-0" />
                <span>
                  توکن اعلان تلگرام و تنظیمات ارائه‌دهندگان پیامک و ایمیل (OTP)
                  به‌صورت امن فقط در متغیرهای محیطی سرور (.env) مدیریت می‌شوند و
                  در مرورگر یا پایگاه داده ذخیره نمی‌شوند.
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-lime-300 px-6 py-2.5 text-sm font-bold text-black transition hover:brightness-95 disabled:opacity-50"
              >
                <CheckCircleIcon className="h-5 w-5" />
                <span>{saving ? "در حال ذخیره..." : "ذخیره تنظیمات پایه"}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Palette Editor with Isolated Preview, Publish, and Rollback (A07) */}
        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
          <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3 dark:border-[#34363a]">
            <SwatchIcon className="h-5 w-5 text-lime-500" />
            <h2 className="text-base font-bold text-gray-900 dark:text-white">
              تنظیم پالت رنگ سایت (پیش‌نمایش ایزوله و انتشار)
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {(
              [
                { key: "accent", label: "رنگ تأکید (دکمه‌ها)" },
                { key: "bg", label: "پس‌زمینه اصلی" },
                { key: "card", label: "سطح کارت‌ها" },
                { key: "line", label: "حاشیه و خطوط" },
              ] as const
            ).map((field) => (
              <label key={field.key} className="block text-xs">
                <span className="mb-1.5 block font-semibold text-gray-700 dark:text-gray-300">
                  {field.label}
                </span>
                <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 p-2 dark:border-[#34363a] dark:bg-[#141518]">
                  <input
                    type="color"
                    value={draftPalette[field.key]}
                    onChange={(e) =>
                      setDraftPalette((p) => ({
                        ...p,
                        [field.key]: e.target.value,
                      }))
                    }
                    className="h-8 w-10 cursor-pointer border-0 bg-transparent p-0"
                  />
                  <span className="font-mono text-xs dark:text-white" dir="ltr">
                    {draftPalette[field.key]}
                  </span>
                </div>
              </label>
            ))}
          </div>

          {/* Isolated Preview Card (does not change public storefront until published) */}
          <div
            className="mt-5 rounded-2xl p-4"
            style={{
              backgroundColor: draftPalette.bg,
              border: `1px solid ${draftPalette.line}`,
            }}
          >
            <div
              className="rounded-xl p-4"
              style={{
                backgroundColor: draftPalette.card,
                border: `1px solid ${draftPalette.line}`,
              }}
            >
              <p className="text-xs text-white/75">
                پیش‌نمایش ایزوله (پالت فعلی فروشگاه عمومی:{" "}
                <span dir="ltr" className="font-mono">
                  {publishedPalette.accent}
                </span>
                )
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span
                  className="rounded-xl px-4 py-2 text-xs font-bold text-[#111111]"
                  style={{ backgroundColor: draftPalette.accent }}
                >
                  دکمهٔ اصلی نمونه
                </span>
                <span
                  className="rounded-xl px-3 py-2 text-xs font-semibold"
                  style={{
                    border: `1px solid ${draftPalette.accent}`,
                    color: draftPalette.accent,
                  }}
                >
                  حالت انتخاب‌شده
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => handlePaletteAction("PREVIEW_PALETTE")}
              className="rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold text-gray-800 dark:border-[#34363a] dark:bg-[#141518] dark:text-white"
            >
              ذخیره پیش‌نمایش
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handlePaletteAction("PUBLISH_PALETTE")}
              className="rounded-xl bg-lime-300 px-4 py-2 text-xs font-bold text-black"
            >
              انتشار پالت روی فروشگاه
            </button>
            {hasPreviousPalette && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handlePaletteAction("ROLLBACK_PALETTE")}
                className="rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2 text-xs font-bold text-amber-700 dark:text-amber-300"
              >
                بازگردانی پالت قبلی
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => handlePaletteAction("RESET_PALETTE")}
              className="rounded-xl border border-gray-300 px-4 py-2 text-xs font-medium text-gray-600 dark:border-[#34363a] dark:text-[#afb1b8]"
            >
              بازنشانی به تیره/لیمویی
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

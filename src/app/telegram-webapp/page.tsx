"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/api-client";
import { useAuth } from "@/contexts/AuthContext";

/**
 * مسیر اختیاری مهاجرت کاربران قدیمی تلگرام.
 * تنها زمانی فعال است که LEGACY_TELEGRAM_AUTH_ENABLED=true باشد.
 */
export default function TelegramWebApp() {
  const router = useRouter();
  const { setAuthenticatedUser } = useAuth();
  const [status, setStatus] = useState<"loading" | "disabled" | "missing" | "done" | "error">("loading");
  const [message, setMessage] = useState("در حال بررسی امکان انتقال نشست قدیمی...");

  useEffect(() => {
    const run = async () => {
      try {
        const cfg = await fetch("/api/auth/config").then((r) => r.json()).catch(() => null);
        if (!cfg?.legacyTelegramEnabled) {
          setStatus("disabled");
          setMessage("ورود مستقیم از تلگرام غیرفعال شده است. لطفاً با شماره موبایل یا ایمیل وارد شوید.");
          return;
        }

        const tg = (window as unknown as { Telegram?: { WebApp?: { initData?: string; ready?: () => void; expand?: () => void } } }).Telegram?.WebApp;
        if (!tg?.initData) {
          setStatus("missing");
          setMessage("اطلاعات نشست تلگرام در دسترس نیست. لطفاً از طریق ورود وب با موبایل یا ایمیل ادامه دهید.");
          return;
        }

        tg.ready?.();
        tg.expand?.();

        const response = await apiClient.telegram.validateInit(tg.initData);
        if (response.success && response.user) {
          setAuthenticatedUser(response.user);
          setStatus("done");
          setMessage("نشست قدیمی شما با موفقیت بازیابی شد. اکنون می‌توانید شماره موبایل یا ایمیل خود را در پروفایل متصل کنید.");
        } else {
          setStatus("error");
          setMessage("اعتبارسنجی نشست تلگرام ناموفق بود.");
        }
      } catch {
        setStatus("error");
        setMessage("ورود از طریق تلگرام در دسترس نیست. لطفاً از صفحه ورود استفاده کنید.");
      }
    };

    run();
  }, [setAuthenticatedUser]);

  return (
    <main dir="rtl" className="flex min-h-[70vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm dark:border-[#34363a] dark:bg-[#1c1e21]">
        <h1 className="mb-3 text-lg font-bold text-gray-900 dark:text-white">
          انتقال حساب قدیمی تلگرام
        </h1>
        <p className="mb-5 text-sm leading-relaxed text-gray-600 dark:text-[#afb1b8]">
          {message}
        </p>

        {status === "done" ? (
          <button
            type="button"
            onClick={() => router.push("/profile")}
            className="w-full rounded-xl bg-[#c4fa62] px-5 py-3 text-sm font-bold text-[#111111]"
          >
            رفتن به پروفایل برای اتصال موبایل یا ایمیل
          </button>
        ) : status === "loading" ? (
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-4 border-lime-400 border-t-transparent" />
        ) : (
          <Link
            href="/login"
            className="inline-block w-full rounded-xl bg-[#c4fa62] px-5 py-3 text-sm font-bold text-[#111111]"
          >
            رفتن به صفحه ورود / ثبت‌نام
          </Link>
        )}
      </div>
    </main>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import AccessDenied from "@/components/Common/AccessDenied";
import LoadingSkeleton from "@/components/Common/LoadingSkeleton";
import {
  ArtmanBadge,
  ArtmanButton,
  ArtmanCard,
  formatFaNumber,
  formatToman,
} from "@/components/artman/ui";
import {
  PAYMENT_METHOD_LABEL,
  type PaymentMethod,
  type TelegramDestinationStatus,
  type TelegramDestinationType,
  type TelegramNotificationStatus,
} from "@/types/order";
import {
  ArrowRightIcon,
  ArrowPathIcon,
  PaperAirplaneIcon,
  ShieldCheckIcon,
  UserPlusIcon,
  UserGroupIcon,
  ClipboardDocumentIcon,
  CheckIcon,
  XMarkIcon,
  ExclamationTriangleIcon,
  BellAlertIcon,
  LinkSlashIcon,
  TrashIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowTopRightOnSquareIcon,
  ArrowRightCircleIcon,
} from "@heroicons/react/24/outline";
import toast from "react-hot-toast";

interface TelegramConfig {
  tokenConfigured: boolean;
  webhookEnabled: boolean;
  webhookSecretConfigured: boolean;
  realSendEnabled: boolean;
  usingCustomApiBase: boolean;
  botUsername: string | null;
}

interface TelegramDestinationItem {
  id: number;
  type: TelegramDestinationType;
  displayName: string;
  username: string | null;
  chatIdMasked: string;
  status: TelegramDestinationStatus;
  isActive: boolean;
  approvedAt: string | null;
  approvedByLabel: string | null;
  lastTestAt: string | null;
  lastTestStatus: string | null;
  lastTestError: string | null;
  createdAt: string;
  updatedAt: string;
}

interface TelegramPairingCodeSummary {
  id: number;
  type: TelegramDestinationType;
  codePrefix: string;
  status: string;
  expiresAt: string;
  consumedAt: string | null;
  createdByLabel: string | null;
  resultingDestinationId: number | null;
  createdAt: string;
}

interface ActivePairingSession {
  id: number;
  type: TelegramDestinationType;
  code: string;
  command: string;
  deepLink: string | null;
  expiresAt: string;
  botUsername: string | null;
}

interface NotificationRow {
  id: number;
  orderId: number;
  status: TelegramNotificationStatus;
  destinationId: number | null;
  destinationNameSnapshot: string | null;
  destinationTypeSnapshot: TelegramDestinationType | null;
  reassignedFromName: string | null;
  reassignedAt: string | null;
  reassignedByLabel?: string | null;
  totalCartons: number | null;
  totalPairs: number | null;
  telegramMessageId: string | null;
  attemptCount: number;
  lastAttemptAt: string | null;
  sentAt: string | null;
  lastErrorCode: string | null;
  lastError: string | null;
  createdAt: string;
  order: {
    id: number;
    trackingCode: string | null;
    customerName: string;
    total: number;
    paymentMethod: PaymentMethod;
    paymentTermLabel: string | null;
    status: string;
  };
}

const NOTIF_STATUS_META: Record<
  TelegramNotificationStatus,
  { label: string; bg: string; fg: string; border: string }
> = {
  PENDING: {
    label: "در صف",
    bg: "#edf2f7",
    fg: "#1e3a5f",
    border: "#cbd5e1",
  },
  SENDING: {
    label: "در حال ارسال",
    bg: "#f1f0ec",
    fg: "#2b282e",
    border: "#d0cfc8",
  },
  DEFERRED: {
    label: "معوق",
    bg: "#fbf7df",
    fg: "#725e00",
    border: "#e3d47e",
  },
  SENT: {
    label: "ارسال‌شده و تأییدشده",
    bg: "#e7f3e8",
    fg: "#1d4b23",
    border: "#b7d4ba",
  },
  FAILED: {
    label: "ناموفق",
    bg: "#fbe9e7",
    fg: "#8b1e16",
    border: "#e6b8b3",
  },
  UNKNOWN: {
    label: "نتیجه نامعلوم",
    bg: "#fbe9e7",
    fg: "#8b1e16",
    border: "#e6b8b3",
  },
};

const PAIRING_STATUS_LABEL: Record<string, string> = {
  PENDING: "در انتظار ارسال دستور",
  USED: "مصرف‌شده (مقصد ثبت شد)",
  EXPIRED: "منقضی‌شده",
  CANCELLED: "لغوشده",
};

function formatCountdown(expiresAtIso: string, nowMs: number): string {
  const diffSec = Math.max(
    0,
    Math.floor((new Date(expiresAtIso).getTime() - nowMs) / 1000),
  );
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
    .replace(/\d/g, (d) => String.fromCharCode(1776 + Number(d)));
}

function formatDateTimeFa(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("fa-IR");
  } catch {
    return "—";
  }
}

export default function AdminTelegramNotificationsPage() {
  const { isAdmin, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [orderNotifications, setOrderNotifications] = useState(true);
  const [togglingEnabled, setTogglingEnabled] = useState(false);
  const [config, setConfig] = useState<TelegramConfig | null>(null);
  const [destinations, setDestinations] = useState<TelegramDestinationItem[]>(
    [],
  );
  const [pairingCodes, setPairingCodes] = useState<
    TelegramPairingCodeSummary[]
  >([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);

  const [creatingPairingType, setCreatingPairingType] =
    useState<TelegramDestinationType | null>(null);
  const [activePairing, setActivePairing] =
    useState<ActivePairingSession | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [busyDestId, setBusyDestId] = useState<number | null>(null);
  const [testingDestId, setTestingDestId] = useState<number | null>(null);
  const [confirmDisconnectId, setConfirmDisconnectId] = useState<number | null>(
    null,
  );
  const [confirmDeleteDestId, setConfirmDeleteDestId] = useState<number | null>(
    null,
  );

  const [busyNotifId, setBusyNotifId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<{
    notifId: number;
    kind: "REASSIGN" | "UNKNOWN_RETRY" | "UNKNOWN_REASSIGN";
  } | null>(null);

  const activePairingIdRef = useRef<number | null>(null);
  useEffect(() => {
    activePairingIdRef.current = activePairing?.id ?? null;
  }, [activePairing]);

  const fetchStatus = useCallback(async (opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    try {
      if (!silent) {
        setRefreshing(true);
        setError(null);
      }
      const res = await fetch("/api/admin/telegram", {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        if (!silent) {
          setError(data?.error || "خطا در دریافت وضعیت اعلان‌های تلگرام");
        }
        return;
      }

      setOrderNotifications(Boolean(data.orderNotifications));
      setConfig(data.config ?? null);
      const nextDestinations: TelegramDestinationItem[] = Array.isArray(
        data.destinations,
      )
        ? data.destinations
        : [];
      const nextPairings: TelegramPairingCodeSummary[] = Array.isArray(
        data.pairingCodes,
      )
        ? data.pairingCodes
        : [];
      const nextNotifs: NotificationRow[] = Array.isArray(data.notifications)
        ? data.notifications
        : [];

      setDestinations(nextDestinations);
      setPairingCodes(nextPairings);
      setNotifications(nextNotifs);

      // If the active pairing session just got consumed, celebrate and clear polling
      if (activePairingIdRef.current !== null) {
        const matched = nextPairings.find(
          (p) => p.id === activePairingIdRef.current,
        );
        if (matched && matched.status === "USED") {
          toast.success(
            "مقصد جدید تلگرام شناسایی شد و در صف تأیید مدیر قرار گرفت.",
          );
          setActivePairing(null);
        } else if (
          matched &&
          (matched.status === "EXPIRED" || matched.status === "CANCELLED")
        ) {
          setActivePairing(null);
        }
      }
    } catch {
      if (!silent) {
        setError("اتصال به سرور برای دریافت وضعیت تلگرام برقرار نشد.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchStatus();
    }
  }, [isAdmin, fetchStatus]);

  // Live 1s countdown & 5s auto-poll while fresh pairing card is open
  const isPairingLive =
    activePairing !== null &&
    new Date(activePairing.expiresAt).getTime() > nowMs;

  useEffect(() => {
    if (!activePairing) return;
    const tick = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(tick);
  }, [activePairing]);

  useEffect(() => {
    if (!isAdmin || !isPairingLive) return;
    const poll = window.setInterval(() => {
      fetchStatus({ silent: true });
    }, 5000);
    return () => window.clearInterval(poll);
  }, [isAdmin, isPairingLive, fetchStatus]);

  const pendingDestinations = useMemo(
    () => destinations.filter((d) => d.status === "PENDING_APPROVAL"),
    [destinations],
  );
  const approvedDestinations = useMemo(
    () => destinations.filter((d) => d.status === "APPROVED"),
    [destinations],
  );
  const inactiveDestinations = useMemo(
    () =>
      destinations.filter(
        (d) => d.status === "REJECTED" || d.status === "DISCONNECTED",
      ),
    [destinations],
  );
  const activeDestination = useMemo(
    () => approvedDestinations.find((d) => d.isActive) ?? null,
    [approvedDestinations],
  );

  const handleToggleOrderNotifications = async () => {
    const nextVal = !orderNotifications;
    try {
      setTogglingEnabled(true);
      const res = await fetch("/api/admin/telegram", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ orderNotifications: nextVal }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در تغییر وضعیت اعلان‌ها");
        return;
      }
      setOrderNotifications(Boolean(data.orderNotifications));
      toast.success(
        nextVal
          ? "اعلان سفارش‌ها به تلگرام فعال شد"
          : "اعلان سفارش‌ها به تلگرام متوقف شد",
      );
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setTogglingEnabled(false);
    }
  };

  const handleStartPairing = async (type: TelegramDestinationType) => {
    try {
      setCreatingPairingType(type);
      const res = await fetch("/api/admin/telegram/pairing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ type }),
      });
      const data = await res.json().catch(() => null);
      const pairing = data?.pairing ?? data?.data?.pairing;
      if (!res.ok || !data?.success || !pairing) {
        toast.error(data?.error || "خطا در تولید کد اتصال");
        return;
      }
      setNowMs(Date.now());
      setActivePairing({
        id: pairing.id,
        type: pairing.type,
        code: pairing.code,
        command: pairing.command,
        deepLink: pairing.deepLink ?? null,
        expiresAt: pairing.expiresAt,
        botUsername: pairing.botUsername ?? null,
      });
      toast.success(
        type === "PRIVATE"
          ? "کد اتصال یک‌بارمصرف اپراتور صادر شد"
          : "کد اتصال یک‌بارمصرف گروه صادر شد",
      );
      fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setCreatingPairingType(null);
    }
  };

  const handleCancelPairing = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/telegram/pairing/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در لغو کد اتصال");
        return;
      }
      if (activePairing?.id === id) {
        setActivePairing(null);
      }
      toast.success("کد اتصال لغو شد");
      fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      setCopiedKey(key);
      toast.success("کپی شد");
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 2000);
    } catch {
      toast.error("امکان کپی خودکار نبود؛ متن را دستی انتخاب کنید.");
    }
  };

  const handleDestinationAction = async (
    destId: number,
    action: "APPROVE" | "ACTIVATE" | "DEACTIVATE" | "REJECT" | "DISCONNECT",
    activate?: boolean,
  ) => {
    try {
      setBusyDestId(destId);
      const res = await fetch(`/api/admin/telegram/destinations/${destId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, ...(activate ? { activate: true } : {}) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در به‌روزرسانی مقصد");
        return;
      }
      setConfirmDisconnectId(null);
      const messages: Record<typeof action, string> = {
        APPROVE: activate
          ? "مقصد تأیید و برای سفارش‌های بعدی فعال شد"
          : "مقصد تأیید شد",
        ACTIVATE: "مقصد برای سفارش‌های بعدی فعال شد",
        DEACTIVATE: "مقصد غیرفعال شد",
        REJECT: "درخواست مقصد رد شد",
        DISCONNECT: "اتصال مقصد قطع شد",
      };
      toast.success(messages[action]);
      await fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setBusyDestId(null);
    }
  };

  const handleDeleteDestination = async (destId: number) => {
    try {
      setBusyDestId(destId);
      const res = await fetch(`/api/admin/telegram/destinations/${destId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در حذف مقصد");
        return;
      }
      setConfirmDeleteDestId(null);
      toast.success("مقصد حذف شد (سابقهٔ اعلان‌های قبلی محفوظ ماند)");
      await fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setBusyDestId(null);
    }
  };

  const handleTestDestination = async (destId: number) => {
    try {
      setTestingDestId(destId);
      const res = await fetch(
        `/api/admin/telegram/destinations/${destId}/test`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در ارسال پیام آزمایشی");
        return;
      }
      if (data.status === "SENT") {
        toast.success("پیام آزمایشی ارسال و توسط تلگرام تأیید شد");
      } else if (data.status === "UNKNOWN") {
        toast.error(
          data.error ||
            "نتیجه پیام آزمایشی نامعلوم است؛ لطفاً تلگرام را بررسی کنید.",
        );
      } else {
        toast.error(data.error || "ارسال پیام آزمایشی ناموفق بود");
      }
      await fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setTestingDestId(null);
    }
  };

  const handleRetryNotification = async (
    notifId: number,
    confirmUnknownRetry = false,
  ) => {
    try {
      setBusyNotifId(notifId);
      const res = await fetch(
        `/api/admin/telegram/notifications/${notifId}/retry`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ confirmUnknownRetry }),
        },
      );
      const data = await res.json().catch(() => null);
      if (res.status === 409) {
        setConfirmAction({ notifId, kind: "UNKNOWN_RETRY" });
        toast.error(
          data?.error ||
            "نتیجه قبلی نامعلوم است؛ لطفاً ارسال مجدد را صراحتاً تأیید کنید.",
        );
        return;
      }
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در تلاش مجدد ارسال اعلان");
        return;
      }
      setConfirmAction(null);
      if (data.alreadySent) {
        toast.success("این اعلان قبلاً تأیید شده و دوباره ارسال نشد.");
      } else if (data.status === "SENT") {
        toast.success("اعلان با موفقیت ارسال و تأیید شد.");
      } else if (data.status === "UNKNOWN") {
        toast.error(
          "نتیجه ارسال نامعلوم است؛ قبل از تلاش دوباره، تلگرام را بررسی کنید.",
        );
      } else if (data.status === "DEFERRED") {
        toast("اعلان در حالت معوق باقی ماند (مقصد یا تنظیمات ارسال آماده نیست).");
      } else {
        toast.error("ارسال اعلان ناموفق بود؛ جزئیات خطا را بررسی کنید.");
      }
      await fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setBusyNotifId(null);
    }
  };

  const handleReassignNotification = async (
    notifId: number,
    confirmUnknownReassign = false,
  ) => {
    if (!activeDestination) {
      toast.error("هیچ مقصد فعالی برای انتقال وجود ندارد.");
      return;
    }
    try {
      setBusyNotifId(notifId);
      const res = await fetch(
        `/api/admin/telegram/notifications/${notifId}/reassign`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            destinationId: activeDestination.id,
            confirmUnknownReassign,
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (res.status === 409 && !confirmUnknownReassign) {
        setConfirmAction({ notifId, kind: "UNKNOWN_REASSIGN" });
        toast.error(data?.error || "انتقال این اعلان نیازمند تأیید صریح است.");
        return;
      }
      if (!res.ok || !data?.success) {
        toast.error(data?.error || "خطا در انتقال اعلان به مقصد فعال");
        return;
      }
      setConfirmAction(null);
      toast.success(
        `اعلان به «${activeDestination.displayName}» منتقل شد؛ برای ارسال دکمه تلاش مجدد را بزنید.`,
      );
      await fetchStatus({ silent: true });
    } catch {
      toast.error("خطا در ارتباط با سرور");
    } finally {
      setBusyNotifId(null);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] bg-[var(--artman-white)] px-4 py-12">
        <div className="mx-auto max-w-[1280px]">
          <LoadingSkeleton type="card" count={4} />
        </div>
      </div>
    );
  }

  if (!isAdmin) return <AccessDenied />;

  return (
    <div
      dir="rtl"
      className="min-h-screen overflow-x-clip bg-[var(--artman-white)] py-6 text-[var(--artman-charcoal)] sm:py-8"
    >
      <div className="mx-auto w-full max-w-[1280px] px-3 sm:px-5 lg:px-6">
        {/* Page Header */}
        <header className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/admin"
              aria-label="بازگشت به داشبورد"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] text-[var(--artman-charcoal)] shadow-[var(--artman-shadow-soft)] transition-colors hover:bg-[var(--artman-soft)]"
            >
              <ArrowRightIcon className="h-5 w-5" aria-hidden="true" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-lg font-bold text-[var(--artman-charcoal)] sm:text-2xl">
                <PaperAirplaneIcon
                  className="h-6 w-6 shrink-0 text-[var(--artman-gold-ink)]"
                  aria-hidden="true"
                />
                <span className="truncate">اعلان سفارش‌ها ← تلگرام</span>
              </h1>
              <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)] sm:text-sm">
                اتصال امن اپراتور یا گروه، تأیید مقصد و پیگیری وضعیت ارسال اعلان
                سفارش‌ها
              </p>
            </div>
          </div>

          <ArtmanButton
            variant="outline"
            onClick={() => fetchStatus()}
            disabled={refreshing || loading}
            className="text-xs sm:text-sm"
          >
            <ArrowPathIcon
              className={`h-4 w-4 shrink-0 ${refreshing ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>به‌روزرسانی</span>
          </ArtmanButton>
        </header>

        <div className="artman-gold-bar mb-6 rounded-full" aria-hidden="true" />

        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-4 py-3 text-xs font-medium text-[var(--artman-status-danger-fg)] sm:text-sm"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchStatus()}
              className="min-h-[36px] cursor-pointer font-semibold underline underline-offset-4"
            >
              تلاش مجدد
            </button>
          </div>
        )}

        {/* Server Config Banner (Read-only — zero token input!) */}
        <section aria-label="وضعیت پیکربندی سرور" className="mb-6">
          <div className="artman-diagonal-cut overflow-hidden rounded-[20px] border border-[var(--artman-border)] bg-[var(--artman-inverse-bg)] p-5 text-[var(--artman-inverse-fg)] shadow-[var(--artman-shadow-card)] sm:p-6">
            <div className="relative z-[2] flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full bg-[var(--artman-btn-bg)] px-3 py-1 text-xs font-bold text-[var(--artman-btn-fg)]">
                  <ShieldCheckIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>پیکربندی امن سرور (فقط خواندنی)</span>
                </div>
                <p className="max-w-2xl text-xs leading-6 opacity-85 sm:text-sm">
                  توکن ربات تلگرام فقط در متغیرهای محیطی سرور (.env) نگهداری
                  می‌شود و هرگز در این صفحه یا پایگاه داده وارد و ذخیره
                  نمی‌شود. ثبت سفارش مشتریان هیچ وابستگی به تلگرام ندارد.
                </p>

                {config && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                        config.tokenConfigured
                          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                          : "bg-red-500/20 text-red-200 ring-1 ring-red-400/40"
                      }`}
                    >
                      توکن سرور:{" "}
                      {config.tokenConfigured ? "تنظیم‌شده" : "تنظیم‌نشده"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                        config.webhookEnabled
                          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                          : "bg-white/10 text-[var(--artman-inverse-fg)]/85 ring-1 ring-white/20"
                      }`}
                    >
                      وب‌هوک: {config.webhookEnabled ? "فعال" : "غیرفعال"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                        config.webhookSecretConfigured
                          ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/40"
                          : "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/40"
                      }`}
                    >
                      سکرت وب‌هوک:{" "}
                      {config.webhookSecretConfigured
                        ? "تنظیم‌شده"
                        : "تنظیم‌نشده"}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-medium ${
                        config.realSendEnabled
                          ? "bg-[var(--artman-btn-bg)] text-[var(--artman-btn-fg)]"
                          : "bg-white/10 text-[var(--artman-inverse-fg)]/85 ring-1 ring-white/20"
                      }`}
                    >
                      ارسال واقعی:{" "}
                      {config.realSendEnabled ? "فعال" : "غیرفعال (امن)"}
                    </span>
                    {config.usingCustomApiBase && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 font-medium text-amber-100 ring-1 ring-amber-400/40">
                        نشانی سرویس سفارشی
                      </span>
                    )}
                    {config.botUsername && (
                      <span
                        dir="ltr"
                        className="artman-ltr inline-flex items-center rounded-full bg-white/10 px-3 py-1 font-mono text-[11px] text-[var(--artman-inverse-fg)] ring-1 ring-white/20"
                      >
                        @{config.botUsername}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Global toggle for orderNotifications */}
              <div className="shrink-0 rounded-[16px] border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--artman-inverse-fg)]">
                      <BellAlertIcon
                        className="h-4 w-4 shrink-0 text-[var(--artman-gold)]"
                        aria-hidden="true"
                      />
                      <span>ارسال اعلان سفارش‌ها</span>
                    </div>
                    <p className="mt-0.5 text-[11px] opacity-80">
                      {orderNotifications
                        ? "فعال برای مقصد تأییدشدهٔ فعلی"
                        : "متوقف (سفارش‌ها به‌صورت معوق ثبت می‌شوند)"}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={orderNotifications}
                    aria-label="فعال‌سازی ارسال اعلان سفارش‌ها به تلگرام"
                    disabled={togglingEnabled || loading}
                    onClick={handleToggleOrderNotifications}
                    className={`relative inline-flex h-11 w-[76px] shrink-0 cursor-pointer items-center rounded-full border p-1 transition-colors disabled:opacity-50 ${
                      orderNotifications
                        ? "border-[var(--artman-btn-bg)] bg-[var(--artman-btn-bg)]"
                        : "border-white/30 bg-white/20"
                    }`}
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full bg-[var(--artman-inverse-bg)] text-[10px] font-bold text-[var(--artman-inverse-fg)] shadow transition-transform ${
                        orderNotifications ? "translate-x-0" : "-translate-x-9"
                      }`}
                    >
                      {orderNotifications ? "✓" : "×"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {loading ? (
          <LoadingSkeleton type="card" count={3} />
        ) : (
          <div className="space-y-6">
            {/* Pairing Actions */}
            <section aria-label="اتصال مقصد جدید">
              <ArtmanCard tone="ivory" className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--artman-border)] pb-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                      افزودن مقصد جدید (کد اتصال یک‌بارمصرف)
                    </h2>
                    <p className="mt-1 text-xs leading-6 text-[var(--artman-ink-muted)]">
                      برای جلوگیری از ارسال اشتباه سفارش، هیچ مقصدی به‌طور خودکار
                      فعال نمی‌شود؛ پس از اجرای دستور در تلگرام، مقصد در صف تأیید
                      مدیر ظاهر می‌شود.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <ArtmanButton
                      variant="primary"
                      disabled={creatingPairingType !== null}
                      onClick={() => handleStartPairing("PRIVATE")}
                      className="text-xs sm:text-sm"
                    >
                      <UserPlusIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {creatingPairingType === "PRIVATE"
                          ? "در حال ساخت کد..."
                          : "اتصال اپراتور"}
                      </span>
                    </ArtmanButton>

                    <ArtmanButton
                      variant="dark"
                      disabled={creatingPairingType !== null}
                      onClick={() => handleStartPairing("GROUP")}
                      className="text-xs sm:text-sm"
                    >
                      <UserGroupIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>
                        {creatingPairingType === "GROUP"
                          ? "در حال ساخت کد..."
                          : "اتصال گروه"}
                      </span>
                    </ArtmanButton>
                  </div>
                </div>

                {/* Live Fresh Pairing Card */}
                {activePairing && (
                  <div className="rounded-[16px] border-2 border-[var(--artman-gold)] bg-[var(--artman-gold-soft)] p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <ArtmanBadge
                            tone="gold"
                            label={
                              activePairing.type === "PRIVATE"
                                ? "اتصال اپراتور (خصوصی)"
                                : "اتصال گروه"
                            }
                          />
                          <span className="artman-tabular inline-flex items-center gap-1 rounded-full border border-[var(--artman-gold-border)] bg-[var(--artman-white)] px-2.5 py-0.5 text-xs font-bold text-[var(--artman-charcoal)]">
                            <ClockIcon
                              className="h-3.5 w-3.5 text-[var(--artman-gold-ink)]"
                              aria-hidden="true"
                            />
                            {isPairingLive
                              ? `اعتبار باقی‌مانده: ${formatCountdown(activePairing.expiresAt, nowMs)}`
                              : "منقضی شده"}
                          </span>
                        </div>

                        <p className="text-xs leading-6 text-[var(--artman-charcoal)] sm:text-sm">
                          {activePairing.type === "PRIVATE"
                            ? "اپراتور باید لینک زیر را در تلگرام باز کند و دکمه Start را بزند (یا دستور یک‌بارمصرف را برای ربات ارسال کند)."
                            : "ربات را به گروه مورد نظر اضافه کنید و دقیقاً دستور یک‌بارمصرف زیر را داخل گروه ارسال کنید."}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCancelPairing(activePairing.id)}
                        className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-[12px] border border-[var(--artman-sand-strong)] bg-[var(--artman-white)] px-3 py-2 text-xs font-semibold text-[var(--artman-status-danger-fg)] hover:bg-[var(--artman-status-danger-bg)]"
                      >
                        <XMarkIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>لغو کد</span>
                      </button>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                      {/* Copyable Command */}
                      <div className="min-w-0 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-white)] p-3">
                        <div className="mb-1.5 text-[11px] font-semibold text-[var(--artman-ink-muted)]">
                          دستور یک‌بارمصرف تلگرام
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <code
                            dir="ltr"
                            className="artman-ltr min-w-0 flex-1 break-all rounded-[10px] bg-[var(--artman-soft)] px-2.5 py-2 font-mono text-xs font-bold text-[var(--artman-charcoal)]"
                          >
                            {activePairing.command}
                          </code>
                          <ArtmanButton
                            variant="outline"
                            onClick={() =>
                              handleCopy(activePairing.command, "command")
                            }
                            className="shrink-0 text-xs"
                          >
                            {copiedKey === "command" ? (
                              <CheckIcon className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                            ) : (
                              <ClipboardDocumentIcon className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>{copiedKey === "command" ? "کپی شد" : "کپی دستور"}</span>
                          </ArtmanButton>
                        </div>
                      </div>

                      {/* Deep Link (for PRIVATE) */}
                      {activePairing.type === "PRIVATE" && (
                        <div className="min-w-0 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-white)] p-3">
                          <div className="mb-1.5 text-[11px] font-semibold text-[var(--artman-ink-muted)]">
                            لینک مستقیم شروع در تلگرام
                          </div>
                          {activePairing.deepLink ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={activePairing.deepLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-[12px] bg-[var(--artman-gold)] px-4 py-2 text-xs font-bold text-[var(--artman-charcoal)] transition-colors hover:bg-[var(--artman-gold-hover)]"
                              >
                                <ArrowTopRightOnSquareIcon
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>باز کردن لینک و زدن Start</span>
                              </a>
                              <ArtmanButton
                                variant="outline"
                                onClick={() =>
                                  handleCopy(activePairing.deepLink!, "deepLink")
                                }
                                className="shrink-0 text-xs"
                              >
                                {copiedKey === "deepLink" ? (
                                  <CheckIcon className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                                ) : (
                                  <ClipboardDocumentIcon className="h-4 w-4" aria-hidden="true" />
                                )}
                                <span>کپی لینک</span>
                              </ArtmanButton>
                            </div>
                          ) : (
                            <p className="text-xs leading-5 text-[var(--artman-ink-muted)]">
                              نام کاربری ربات روی سرور تنظیم نشده است؛ از دستور
                              کپی‌شده در چت با ربات استفاده کنید.
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--artman-gold-ink)]">
                      <span className="inline-flex items-center gap-2 font-medium">
                        {isPairingLive && (
                          <span
                            className="h-2 w-2 animate-pulse rounded-full bg-[var(--artman-gold-ink)]"
                            aria-hidden="true"
                          />
                        )}
                        {isPairingLive
                          ? "در انتظار شناسایی مقصد در تلگرام… به‌صورت خودکار هر ۵ ثانیه بررسی می‌شود."
                          : "زمان اعتبار این کد پایان یافت؛ لطفاً کد جدید تولید کنید."}
                      </span>
                      <span className="artman-tabular text-[11px] text-[var(--artman-ink-muted)]">
                        انقضا: {formatDateTimeFa(activePairing.expiresAt)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Recent pairing codes log (compact) */}
                {pairingCodes.length > 0 && (
                  <div className="pt-1">
                    <div className="mb-2 text-xs font-semibold text-[var(--artman-ink-muted)]">
                      آخرین کدهای اتصال صادرشده
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {pairingCodes.slice(0, 6).map((pc) => (
                        <div
                          key={pc.id}
                          className="flex min-w-0 items-center justify-between gap-2 rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                dir="ltr"
                                className="artman-ltr font-mono font-semibold text-[var(--artman-charcoal)]"
                              >
                                {pc.codePrefix}
                              </span>
                              <span className="text-[11px] text-[var(--artman-ink-muted)]">
                                ({pc.type === "PRIVATE" ? "خصوصی" : "گروه"})
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[var(--artman-ink-muted)]">
                              {PAIRING_STATUS_LABEL[pc.status] ?? pc.status}
                            </div>
                          </div>
                          {pc.status === "PENDING" && (
                            <button
                              type="button"
                              onClick={() => handleCancelPairing(pc.id)}
                              className="min-h-[36px] shrink-0 cursor-pointer rounded-[10px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] px-2.5 text-[11px] font-semibold text-[var(--artman-status-danger-fg)]"
                            >
                              لغو
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </ArtmanCard>
            </section>

            {/* Pending Approval Destinations */}
            <section aria-label="مقصدهای در انتظار تأیید مدیر">
              <ArtmanCard tone={pendingDestinations.length > 0 ? "forest" : "ivory"}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
                  <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                    مقصدهای در انتظار تأیید مدیر
                  </h2>
                  <ArtmanBadge
                    tone={pendingDestinations.length > 0 ? "gold" : "sand"}
                    label={`${formatFaNumber(pendingDestinations.length)} مقصد در صف`}
                  />
                </div>

                {pendingDestinations.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[var(--artman-ink-muted)]">
                    در حال حاضر مقصدی در انتظار تأیید نیست. از دکمه‌های بالا برای
                    اتصال اپراتور یا گروه جدید استفاده کنید.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pendingDestinations.map((dest) => {
                      const busy = busyDestId === dest.id;
                      return (
                        <div
                          key={dest.id}
                          className="flex flex-col gap-3 rounded-[16px] border border-[var(--artman-gold-border)] bg-[var(--artman-white)] p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-bold text-[var(--artman-charcoal)]">
                                {dest.displayName}
                              </span>
                              <ArtmanBadge
                                tone="sand"
                                label={
                                  dest.type === "PRIVATE" ? "خصوصی" : "گروه"
                                }
                              />
                              <ArtmanBadge tone="pending" label="در انتظار تأیید" />
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--artman-ink-muted)]">
                              {dest.username && (
                                <span>
                                  <span dir="ltr" className="artman-ltr font-mono text-[var(--artman-charcoal)]">
                                    @{dest.username}
                                  </span>{" "}
                                  (فقط نمایشی)
                                </span>
                              )}
                              <span>
                                شناسه عددی:{" "}
                                <span
                                  dir="ltr"
                                  className="artman-ltr artman-tabular font-mono font-semibold text-[var(--artman-charcoal)]"
                                >
                                  {dest.chatIdMasked}
                                </span>
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <ArtmanButton
                              variant="primary"
                              disabled={busy}
                              onClick={() =>
                                handleDestinationAction(dest.id, "APPROVE", true)
                              }
                              className="text-xs"
                            >
                              تأیید و فعال‌سازی
                            </ArtmanButton>
                            <ArtmanButton
                              variant="outline"
                              disabled={busy}
                              onClick={() =>
                                handleDestinationAction(dest.id, "APPROVE", false)
                              }
                              className="text-xs"
                            >
                              تأیید مقصد
                            </ArtmanButton>
                            <ArtmanButton
                              variant="danger"
                              disabled={busy}
                              onClick={() =>
                                handleDestinationAction(dest.id, "REJECT")
                              }
                              className="text-xs"
                            >
                              رد
                            </ArtmanButton>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ArtmanCard>
            </section>

            {/* Approved Destinations */}
            <section aria-label="مقصدهای تأییدشده">
              <ArtmanCard tone="ivory" className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                      مقصدهای تأییدشده
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-[var(--artman-gold-ink)]">
                      تغییر مقصد فقط روی سفارش‌های بعدی اثر می‌کند.
                    </p>
                  </div>
                  <ArtmanBadge
                    tone={activeDestination ? "dark" : "pending"}
                    label={
                      activeDestination
                        ? `فعال: ${activeDestination.displayName}`
                        : "مقصد فعالی انتخاب نشده"
                    }
                  />
                </div>

                {approvedDestinations.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--artman-ink-muted)]">
                    هنوز مقصد تأییدشده‌ای ثبت نشده است.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {approvedDestinations.map((dest) => {
                      const busy = busyDestId === dest.id;
                      const testing = testingDestId === dest.id;
                      const confirmingDisconnect =
                        confirmDisconnectId === dest.id;
                      return (
                        <div
                          key={dest.id}
                          className={`flex min-w-0 flex-col overflow-hidden rounded-[18px] border ${
                            dest.isActive
                              ? "border-[var(--artman-charcoal)] shadow-[var(--artman-shadow-card)]"
                              : "border-[var(--artman-sand-strong)]"
                          } bg-[var(--artman-white)]`}
                        >
                          {/* Card Header — Charcoal + Gold highlight for the single active destination */}
                          <div
                            className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${
                              dest.isActive
                                ? "bg-[var(--artman-inverse-bg)] text-[var(--artman-inverse-fg)]"
                                : "border-b border-[var(--artman-border)] bg-[var(--artman-soft)] text-[var(--artman-ink)]"
                            }`}
                          >
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-bold">
                                {dest.displayName}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                                  dest.isActive
                                    ? "bg-white/15 text-[var(--artman-inverse-fg)]"
                                    : "bg-[var(--artman-card)] text-[var(--artman-ink-muted)] ring-1 ring-[var(--artman-sand-strong)]"
                                }`}
                              >
                                {dest.type === "PRIVATE" ? "خصوصی" : "گروه"}
                              </span>
                            </div>

                            {dest.isActive ? (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--artman-gold)] px-3 py-1 text-xs font-bold text-[var(--artman-charcoal)]">
                                <CheckCircleIcon
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span>مقصد فعال</span>
                              </span>
                            ) : (
                              <ArtmanBadge tone="sand" label="تأییدشده (ذخیره)" />
                            )}
                          </div>

                          <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                            <div className="space-y-2 text-xs text-[var(--artman-ink-muted)]">
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                {dest.username && (
                                  <span>
                                    <span
                                      dir="ltr"
                                      className="artman-ltr font-mono text-[var(--artman-charcoal)]"
                                    >
                                      @{dest.username}
                                    </span>{" "}
                                    (فقط نمایشی)
                                  </span>
                                )}
                                <span>
                                  شناسه عددی:{" "}
                                  <span
                                    dir="ltr"
                                    className="artman-ltr artman-tabular font-mono font-semibold text-[var(--artman-charcoal)]"
                                  >
                                    {dest.chatIdMasked}
                                  </span>
                                </span>
                              </div>
                              {dest.approvedAt && (
                                <div className="artman-tabular">
                                  تأییدشده در: {formatDateTimeFa(dest.approvedAt)}
                                  {dest.approvedByLabel
                                    ? ` · ${dest.approvedByLabel}`
                                    : ""}
                                </div>
                              )}

                              {/* Last test status */}
                              {dest.lastTestAt && (
                                <div
                                  className={`rounded-[12px] border px-3 py-2 text-xs ${
                                    dest.lastTestStatus === "SENT"
                                      ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] text-[var(--artman-status-delivered-fg)]"
                                      : "border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] text-[var(--artman-status-danger-fg)]"
                                  }`}
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-1 font-semibold">
                                    <span>
                                      آخرین پیام آزمایشی:{" "}
                                      {dest.lastTestStatus === "SENT"
                                        ? "موفق (تأییدشده)"
                                        : dest.lastTestStatus === "UNKNOWN"
                                          ? "نتیجه نامعلوم"
                                          : "ناموفق"}
                                    </span>
                                    <span className="artman-tabular text-[11px] font-normal">
                                      {formatDateTimeFa(dest.lastTestAt)}
                                    </span>
                                  </div>
                                  {dest.lastTestError && (
                                    <p className="mt-1 break-words text-[11px]">
                                      {dest.lastTestError}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            {confirmingDisconnect ? (
                              <div className="rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs text-[var(--artman-status-danger-fg)]">
                                <p className="font-semibold">
                                  اتصال این مقصد قطع شود؟ سفارش‌های قبلی محفوظ
                                  می‌مانند.
                                </p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <ArtmanButton
                                    variant="danger"
                                    disabled={busy}
                                    onClick={() =>
                                      handleDestinationAction(
                                        dest.id,
                                        "DISCONNECT",
                                      )
                                    }
                                    className="text-xs"
                                  >
                                    تأیید قطع اتصال
                                  </ArtmanButton>
                                  <ArtmanButton
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() => setConfirmDisconnectId(null)}
                                    className="text-xs"
                                  >
                                    انصراف
                                  </ArtmanButton>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--artman-border)] pt-3">
                                {!dest.isActive ? (
                                  <ArtmanButton
                                    variant="primary"
                                    disabled={busy}
                                    onClick={() =>
                                      handleDestinationAction(
                                        dest.id,
                                        "ACTIVATE",
                                      )
                                    }
                                    className="text-xs"
                                  >
                                    فعال‌سازی برای سفارش‌های بعدی
                                  </ArtmanButton>
                                ) : (
                                  <ArtmanButton
                                    variant="outline"
                                    disabled={busy}
                                    onClick={() =>
                                      handleDestinationAction(
                                        dest.id,
                                        "DEACTIVATE",
                                      )
                                    }
                                    className="text-xs"
                                  >
                                    غیرفعال‌سازی
                                  </ArtmanButton>
                                )}

                                <ArtmanButton
                                  variant="dark"
                                  disabled={testing || busy}
                                  onClick={() => handleTestDestination(dest.id)}
                                  className="text-xs"
                                >
                                  <PaperAirplaneIcon
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {testing
                                      ? "در حال ارسال..."
                                      : "ارسال پیام آزمایشی"}
                                  </span>
                                </ArtmanButton>

                                <ArtmanButton
                                  variant="danger"
                                  disabled={busy}
                                  onClick={() =>
                                    setConfirmDisconnectId(dest.id)
                                  }
                                  className="text-xs"
                                >
                                  <LinkSlashIcon
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>قطع اتصال</span>
                                </ArtmanButton>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Rejected / Disconnected archive */}
                {inactiveDestinations.length > 0 && (
                  <details className="rounded-[14px] border border-[var(--artman-border)] bg-[var(--artman-soft)] p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--artman-ink-muted)]">
                      مقصدهای ردشده یا قطع‌شده (
                      {formatFaNumber(inactiveDestinations.length)})
                    </summary>
                    <div className="mt-3 space-y-2">
                      {inactiveDestinations.map((dest) => {
                        const busy = busyDestId === dest.id;
                        const confirmingDelete = confirmDeleteDestId === dest.id;
                        return (
                          <div
                            key={dest.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-white)] p-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-[var(--artman-charcoal)]">
                                  {dest.displayName}
                                </span>
                                <span className="text-[var(--artman-ink-muted)]">
                                  {dest.status === "REJECTED"
                                    ? "ردشده"
                                    : "قطع‌شده"}
                                </span>
                                <span
                                  dir="ltr"
                                  className="artman-ltr artman-tabular font-mono text-[11px] text-[var(--artman-ink-muted)]"
                                >
                                  {dest.chatIdMasked}
                                </span>
                              </div>
                            </div>
                            {confirmingDelete ? (
                              <div className="flex items-center gap-2">
                                <ArtmanButton
                                  variant="danger"
                                  disabled={busy}
                                  onClick={() => handleDeleteDestination(dest.id)}
                                  className="text-xs"
                                >
                                  تأیید حذف
                                </ArtmanButton>
                                <ArtmanButton
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => setConfirmDeleteDestId(null)}
                                  className="text-xs"
                                >
                                  انصراف
                                </ArtmanButton>
                              </div>
                            ) : (
                              <ArtmanButton
                                variant="outline"
                                disabled={busy}
                                onClick={() => setConfirmDeleteDestId(dest.id)}
                                className="text-xs text-[var(--artman-status-danger-fg)]"
                              >
                                <TrashIcon className="h-4 w-4" aria-hidden="true" />
                                <span>حذف</span>
                              </ArtmanButton>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </details>
                )}
              </ArtmanCard>
            </section>

            {/* Notifications Log */}
            <section aria-label="گزارش اعلان سفارش‌ها">
              <ArtmanCard tone="ivory" className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--artman-border)] pb-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[var(--artman-charcoal)]">
                      گزارش اعلان سفارش‌ها
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--artman-ink-muted)]">
                      اعلان‌های تأییدشده هرگز دوباره ارسال نمی‌شوند. برای اعلان‌های
                      معوق/ناموفق امکان تلاش مجدد یا انتقال صریح به مقصد فعال وجود
                      دارد.
                    </p>
                  </div>
                  <ArtmanBadge
                    tone="sand"
                    label={`${formatFaNumber(notifications.length)} رکورد`}
                  />
                </div>

                {notifications.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[var(--artman-ink-muted)]">
                    هنوز اعلان سفارشی در این فهرست ثبت نشده است.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {notifications.map((n) => {
                      const meta =
                        NOTIF_STATUS_META[n.status] ??
                        NOTIF_STATUS_META.PENDING;
                      const busy = busyNotifId === n.id;
                      const canReassign =
                        activeDestination !== null &&
                        n.destinationId !== activeDestination.id &&
                        n.status !== "SENT" &&
                        n.status !== "SENDING";
                      const activeConfirm =
                        confirmAction?.notifId === n.id ? confirmAction : null;

                      return (
                        <article
                          key={n.id}
                          className={`min-w-0 rounded-[16px] border p-4 ${
                            n.status === "UNKNOWN"
                              ? "border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)]/40"
                              : n.status === "SENT"
                                ? "border-[var(--artman-status-delivered-border)] bg-[var(--artman-white)]"
                                : "border-[var(--artman-border)] bg-[var(--artman-white)]"
                          }`}
                        >
                          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                            {/* Info */}
                            <div className="min-w-0 flex-1 space-y-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/admin/orders?orderId=${n.orderId}`}
                                  className="artman-tabular inline-flex min-h-[32px] items-center gap-1 rounded-[10px] bg-[var(--artman-inverse-bg)] px-2.5 py-1 text-xs font-bold text-[var(--artman-inverse-fg)] hover:opacity-90"
                                >
                                  <span>#{formatFaNumber(n.orderId)}</span>
                                  {n.order?.trackingCode && (
                                    <span
                                      dir="ltr"
                                      className="artman-ltr font-mono text-[11px] text-[var(--artman-gold)]"
                                    >
                                      {n.order.trackingCode}
                                    </span>
                                  )}
                                </Link>

                                <span
                                  className="inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold"
                                  style={{
                                    backgroundColor: meta.bg,
                                    color: meta.fg,
                                    borderColor: meta.border,
                                  }}
                                >
                                  {meta.label}
                                </span>

                                <span className="text-sm font-bold text-[var(--artman-charcoal)]">
                                  {n.order?.customerName ?? "—"}
                                </span>
                              </div>

                              <div className="artman-tabular flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--artman-ink-muted)]">
                                {n.order && (
                                  <span>
                                    مبلغ:{" "}
                                    <strong className="text-[var(--artman-charcoal)]">
                                      {formatToman(n.order.total)}
                                    </strong>
                                    {" · "}
                                    {n.order.paymentTermLabel ||
                                      PAYMENT_METHOD_LABEL[
                                        n.order.paymentMethod
                                      ] ||
                                      n.order.paymentMethod}
                                  </span>
                                )}
                                {(n.totalCartons !== null ||
                                  n.totalPairs !== null) && (
                                  <span>
                                    اقلام:{" "}
                                    <strong className="text-[var(--artman-charcoal)]">
                                      {formatFaNumber(n.totalCartons ?? 0)}{" "}
                                      کارتن،{" "}
                                      {formatFaNumber(n.totalPairs ?? 0)} جفت
                                    </strong>
                                  </span>
                                )}
                                <span>
                                  مقصد:{" "}
                                  <strong className="text-[var(--artman-charcoal)]">
                                    {n.destinationNameSnapshot || "بدون مقصد"}
                                  </strong>
                                  {n.destinationTypeSnapshot
                                    ? ` (${n.destinationTypeSnapshot === "PRIVATE" ? "خصوصی" : "گروه"})`
                                    : ""}
                                </span>
                              </div>

                              {n.reassignedFromName && (
                                <div className="inline-flex flex-wrap items-center gap-1 rounded-[10px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--artman-gold-ink)]">
                                  <ArrowRightCircleIcon
                                    className="h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    منتقل‌شده از «{n.reassignedFromName}»
                                    {n.reassignedAt
                                      ? ` در ${formatDateTimeFa(n.reassignedAt)}`
                                      : ""}
                                  </span>
                                </div>
                              )}

                              <div className="artman-tabular flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[var(--artman-ink-muted)]">
                                <span>
                                  تعداد تلاش: {formatFaNumber(n.attemptCount)}
                                </span>
                                {n.sentAt && (
                                  <span>
                                    زمان تأیید ارسال: {formatDateTimeFa(n.sentAt)}
                                  </span>
                                )}
                                {!n.sentAt && n.lastAttemptAt && (
                                  <span>
                                    آخرین تلاش:{" "}
                                    {formatDateTimeFa(n.lastAttemptAt)}
                                  </span>
                                )}
                                {n.telegramMessageId && (
                                  <span>
                                    شناسه پیام:{" "}
                                    <span
                                      dir="ltr"
                                      className="artman-ltr font-mono font-semibold text-[var(--artman-charcoal)]"
                                    >
                                      {n.telegramMessageId}
                                    </span>
                                  </span>
                                )}
                              </div>

                              {n.lastError && (
                                <p className="break-words rounded-[10px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-2 text-xs leading-5 text-[var(--artman-charcoal)]">
                                  {n.lastErrorCode && (
                                    <span
                                      dir="ltr"
                                      className="artman-ltr ml-2 inline-block rounded bg-[var(--artman-inverse-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--artman-inverse-fg)]"
                                    >
                                      {n.lastErrorCode}
                                    </span>
                                  )}
                                  {n.lastError}
                                </p>
                              )}

                              {/* Explicit warning banner for UNKNOWN status */}
                              {n.status === "UNKNOWN" && (
                                <div
                                  role="alert"
                                  className="flex items-start gap-2 rounded-[12px] border border-[var(--artman-status-danger-border)] bg-[var(--artman-status-danger-bg)] p-3 text-xs font-medium text-[var(--artman-status-danger-fg)]"
                                >
                                  <ExclamationTriangleIcon
                                    className="mt-0.5 h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    ممکن است پیام قبلاً تحویل شده باشد؛ ابتدا
                                    تلگرام را بررسی کنید.
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
                              {n.status === "SENT" && (
                                <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[12px] border border-[var(--artman-status-delivered-border)] bg-[var(--artman-status-delivered-bg)] px-3 py-2 text-xs font-bold text-[var(--artman-status-delivered-fg)]">
                                  <CheckCircleIcon
                                    className="h-4 w-4 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>تأییدشده — ارسال مجدد انجام نمی‌شود</span>
                                </div>
                              )}

                              {(n.status === "PENDING" ||
                                n.status === "SENDING") && (
                                <div className="inline-flex min-h-[40px] items-center rounded-[12px] border border-[var(--artman-border)] bg-[var(--artman-soft)] px-3 py-2 text-xs font-medium text-[var(--artman-ink-muted)]">
                                  {meta.label}…
                                </div>
                              )}

                              {(n.status === "DEFERRED" ||
                                n.status === "FAILED") &&
                                !activeConfirm && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <ArtmanButton
                                      variant="primary"
                                      disabled={busy}
                                      onClick={() =>
                                        handleRetryNotification(n.id, false)
                                      }
                                      className="text-xs"
                                    >
                                      <ArrowPathIcon
                                        className={`h-4 w-4 shrink-0 ${busy ? "animate-spin" : ""}`}
                                        aria-hidden="true"
                                      />
                                      <span>تلاش مجدد</span>
                                    </ArtmanButton>

                                    {canReassign && (
                                      <ArtmanButton
                                        variant="outline"
                                        disabled={busy}
                                        onClick={() =>
                                          setConfirmAction({
                                            notifId: n.id,
                                            kind: "REASSIGN",
                                          })
                                        }
                                        className="text-xs"
                                      >
                                        انتقال به مقصد فعال
                                      </ArtmanButton>
                                    )}
                                  </div>
                                )}

                              {n.status === "UNKNOWN" && !activeConfirm && (
                                <div className="flex flex-wrap items-center gap-2">
                                  <ArtmanButton
                                    variant="danger"
                                    disabled={busy}
                                    onClick={() =>
                                      setConfirmAction({
                                        notifId: n.id,
                                        kind: "UNKNOWN_RETRY",
                                      })
                                    }
                                    className="text-xs"
                                  >
                                    تلاش مجدد (نیازمند تأیید)
                                  </ArtmanButton>

                                  {canReassign && (
                                    <ArtmanButton
                                      variant="outline"
                                      disabled={busy}
                                      onClick={() =>
                                        setConfirmAction({
                                          notifId: n.id,
                                          kind: "UNKNOWN_REASSIGN",
                                        })
                                      }
                                      className="text-xs"
                                    >
                                      انتقال به مقصد فعال
                                    </ArtmanButton>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Inline explicit confirmation boxes */}
                          {activeConfirm && (
                            <div className="mt-3 rounded-[14px] border border-[var(--artman-gold-border)] bg-[var(--artman-gold-soft)] p-3.5 text-xs text-[var(--artman-charcoal)]">
                              {activeConfirm.kind === "REASSIGN" &&
                                activeDestination && (
                                  <p className="font-semibold">
                                    این اعلان از «
                                    {n.destinationNameSnapshot || "بدون مقصد"}»
                                    به مقصد فعال «
                                    {activeDestination.displayName}» منتقل شود؟
                                  </p>
                                )}
                              {activeConfirm.kind === "UNKNOWN_RETRY" && (
                                <p className="font-semibold text-[var(--artman-status-danger-fg)]">
                                  تلگرام را بررسی کرده‌ام و مطمئن هستم پیام قبلاً
                                  تحویل نشده است؛ اجازهٔ ارسال مجدد می‌دهم.
                                </p>
                              )}
                              {activeConfirm.kind === "UNKNOWN_REASSIGN" &&
                                activeDestination && (
                                  <p className="font-semibold text-[var(--artman-status-danger-fg)]">
                                    تلگرام را بررسی کرده‌ام و با مسئولیت مدیر،
                                    انتقال این اعلان نامعلوم به مقصد فعال «
                                    {activeDestination.displayName}» را تأیید
                                    می‌کنم.
                                  </p>
                                )}

                              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                                {activeConfirm.kind === "REASSIGN" && (
                                  <ArtmanButton
                                    variant="primary"
                                    disabled={busy}
                                    onClick={() =>
                                      handleReassignNotification(n.id, false)
                                    }
                                    className="text-xs"
                                  >
                                    تأیید انتقال به مقصد فعال
                                  </ArtmanButton>
                                )}
                                {activeConfirm.kind === "UNKNOWN_RETRY" && (
                                  <ArtmanButton
                                    variant="danger"
                                    disabled={busy}
                                    onClick={() =>
                                      handleRetryNotification(n.id, true)
                                    }
                                    className="text-xs"
                                  >
                                    تأیید قطعی و ارسال مجدد
                                  </ArtmanButton>
                                )}
                                {activeConfirm.kind === "UNKNOWN_REASSIGN" && (
                                  <ArtmanButton
                                    variant="danger"
                                    disabled={busy}
                                    onClick={() =>
                                      handleReassignNotification(n.id, true)
                                    }
                                    className="text-xs"
                                  >
                                    تأیید قطعی انتقال
                                  </ArtmanButton>
                                )}
                                <ArtmanButton
                                  variant="outline"
                                  disabled={busy}
                                  onClick={() => setConfirmAction(null)}
                                  className="text-xs"
                                >
                                  انصراف
                                </ArtmanButton>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </ArtmanCard>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
